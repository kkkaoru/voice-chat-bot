// Runs with bun.

interface XStatusPage {
  author: string;
  text: string;
  imageUrls: string[];
}

interface XStatusFetchResult {
  statusId: string;
  url: string;
  author: string;
  text: string;
  imageUrls: string[];
}

interface PromptBuildEvent {
  prompt: string;
}

const STATUS_PATTERN: RegExp =
  /https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/(?:i|[^/\s]+)\/status\/(\d+)/gi;
const STATUS_ID_PATTERN: RegExp = /\/status\/(\d+)/;
const OG_IMAGE_PATTERN: RegExp =
  /property=["']og:image["'][^>]*content=["']([^"']+)["']|content=["']([^"']+)["'][^>]*property=["']og:image["']/i;
const OG_TITLE_PATTERN: RegExp =
  /property=["']og:title["'][^>]*content=["']([^"']+)["']|content=["']([^"']+)["'][^>]*property=["']og:title["']/i;
const OG_DESCRIPTION_PATTERN: RegExp =
  /property=["']og:description["'][^>]*content=["']([^"']+)["']|content=["']([^"']+)["'][^>]*property=["']og:description["']/i;
const PBS_MEDIA_PATTERN: RegExp =
  /https:\/\/pbs\.twimg\.com\/media\/[A-Za-z0-9_-]+(?:\.[a-zA-Z0-9]+)?(?::(?:large|orig|small|thumb))?(?:\?[^"'<\s]*)?/g;
const PBS_MEDIA_PARTS: RegExp =
  /^https:\/\/pbs\.twimg\.com\/media\/([A-Za-z0-9_-]+)(?:\.([a-zA-Z0-9]+))?(?::(?:large|orig|small|thumb))?(?:\?([^"'<\s]*))?$/;
const PBS_FORMAT_PATTERN: RegExp = /(?:^|&)format=([a-zA-Z0-9]+)/;
const PBS_DEFAULT_FORMAT: string = "jpg";
const PBS_LARGE_NAME: string = "large";
const FETCH_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml",
};

export type { PromptBuildEvent, XStatusFetchResult, XStatusPage };

export function extractXStatusUrls(text: string): string[] {
  return uniqueStrings([...text.matchAll(STATUS_PATTERN)].map((match: string[]) => match[0] ?? ""));
}

export function parseXStatusHtml(html: string): XStatusPage {
  const ogImage: string = firstGroup(html, OG_IMAGE_PATTERN);
  const pbsImages: string[] = uniqueStrings(html.match(PBS_MEDIA_PATTERN) ?? []);
  return {
    author: firstGroup(html, OG_TITLE_PATTERN),
    text: firstGroup(html, OG_DESCRIPTION_PATTERN),
    imageUrls: uniqueStrings(
      [ogImage, ...pbsImages].map(canonicalizeImageUrl).filter((url: string) => url.length > 0),
    ),
  };
}

export function normalizePbsMediaUrl(url: string): string | undefined {
  const match: RegExpMatchArray | null = url.match(PBS_MEDIA_PARTS);
  if (match === null) {
    return undefined;
  }
  const mediaId: string | undefined = match[1];
  if (mediaId === undefined) {
    return undefined;
  }
  const format: string = mediaFormat(match[2], match[3]);
  return `https://pbs.twimg.com/media/${mediaId}?format=${format}&name=${PBS_LARGE_NAME}`;
}

export function formatXStatusContext(results: XStatusFetchResult[]): string {
  return results.map(formatOneStatus).join("\n\n");
}

export async function loadXStatusContext(
  text: string,
  fetcher: (url: string) => Promise<string>,
): Promise<string | undefined> {
  const urls: string[] = extractXStatusUrls(text);
  return urls.length === 0 ? undefined : formatLoadedStatuses(urls, fetcher);
}

export async function expandXStatusPrompt(
  event: PromptBuildEvent,
  fetcher: (url: string) => Promise<string>,
): Promise<{ appendContext: string } | undefined> {
  const context: string | undefined = await loadXStatusContext(event.prompt, fetcher);
  return context === undefined ? undefined : { appendContext: context };
}

export async function fetchXStatusHtml(url: string): Promise<string> {
  const response: Response = await fetch(url, {
    headers: FETCH_HEADERS,
    redirect: "follow",
  });
  if (!response.ok) {
    throw new Error(`X status fetch failed: ${response.status}`);
  }
  return response.text();
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.filter((value: string) => value.length > 0))];
}

function firstGroup(html: string, pattern: RegExp): string {
  const match: RegExpMatchArray | null = html.match(pattern);
  return decodeHtml(match?.[1] ?? match?.[2] ?? "");
}

function decodeHtml(value: string): string {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

function formatOneStatus(result: XStatusFetchResult): string {
  const images: string =
    result.imageUrls.length === 0
      ? "Images: none"
      : `Images:\n${result.imageUrls.map((url: string) => `- ${url}`).join("\n")}`;
  return [
    "X post fetched from the URL in the user message.",
    `URL: ${result.url}`,
    `Author: ${result.author}`,
    `Text: ${result.text}`,
    images,
    "Call the image tool once per listed URL. Use each URL exactly as written. Do not strip the query string or file extension.",
  ].join("\n");
}

function canonicalizeImageUrl(url: string): string {
  return normalizePbsMediaUrl(url) ?? url;
}

function mediaFormat(extension: string | undefined, query: string | undefined): string {
  const fromQuery: string | undefined = query?.match(PBS_FORMAT_PATTERN)?.[1];
  if (fromQuery !== undefined && fromQuery.length > 0) {
    return fromQuery;
  }
  return extension !== undefined && extension.length > 0 ? extension : PBS_DEFAULT_FORMAT;
}

async function formatLoadedStatuses(
  urls: string[],
  fetcher: (url: string) => Promise<string>,
): Promise<string | undefined> {
  const pages: Array<XStatusFetchResult | undefined> = await Promise.all(
    urls.map((url: string) => loadOneStatus(url, fetcher)),
  );
  const loaded: XStatusFetchResult[] = pages.filter(isLoadedStatus);
  return loaded.length === 0 ? undefined : formatXStatusContext(loaded);
}

async function loadOneStatus(
  url: string,
  fetcher: (url: string) => Promise<string>,
): Promise<XStatusFetchResult | undefined> {
  try {
    const page: XStatusPage = parseXStatusHtml(await fetcher(url));
    return pageHasContent(page)
      ? {
          statusId: statusIdFromUrl(url),
          url,
          author: page.author,
          text: page.text,
          imageUrls: page.imageUrls,
        }
      : undefined;
  } catch (error: unknown) {
    console.error("Failed to fetch X status URL", url, error);
    return undefined;
  }
}

function pageHasContent(page: XStatusPage): boolean {
  return page.author.length > 0 || page.text.length > 0 || page.imageUrls.length > 0;
}

function isLoadedStatus(value: XStatusFetchResult | undefined): value is XStatusFetchResult {
  return value !== undefined;
}

function statusIdFromUrl(url: string): string {
  return url.match(STATUS_ID_PATTERN)?.[1] ?? "";
}
