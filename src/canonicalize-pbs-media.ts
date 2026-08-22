// Runs with bun.

import { normalizePbsMediaUrl } from "./expand-x-status.ts";

interface ImageFetchRequest {
  url: string;
  headers: Record<string, string>;
}

interface BeforeToolCallRewrite {
  params: Record<string, unknown>;
}

const DISCORD_CDN_HOST: string = "cdn.discordapp.com";
const DISCORD_MEDIA_HOST: string = "media.discordapp.net";
const BOT_AUTHORIZATION_PREFIX: string = "Bot ";
const IMAGE_ACCEPT: string = "image/*";
const BROWSER_USER_AGENT: string =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export type { BeforeToolCallRewrite, ImageFetchRequest };

export function rewritePbsMediaValue(value: unknown): unknown {
  return typeof value === "string" ? rewritePbsMediaString(value) : rewritePbsMediaContainer(value);
}

export function rewritePbsMediaParams(params: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(params).map(([key, nested]: [string, unknown]) => [
      key,
      rewritePbsMediaValue(nested),
    ]),
  );
}

export function pbsMediaParamsChanged(
  original: Record<string, unknown>,
  rewritten: Record<string, unknown>,
): boolean {
  return JSON.stringify(original) !== JSON.stringify(rewritten);
}

export function rewritePbsMediaBeforeToolCall(params: unknown): BeforeToolCallRewrite | undefined {
  if (!isRecord(params)) {
    return undefined;
  }
  const rewritten: Record<string, unknown> = rewritePbsMediaParams(params);
  return pbsMediaParamsChanged(params, rewritten) ? { params: rewritten } : undefined;
}

export function imageFetchRequest(url: string, discordToken: string): ImageFetchRequest {
  const canonical: string = normalizePbsMediaUrl(url) ?? url;
  return {
    url: canonical,
    headers: imageFetchHeaders(canonical, discordToken),
  };
}

function rewritePbsMediaString(value: string): string {
  const rewritten: string | undefined = normalizePbsMediaUrl(value);
  return rewritten === undefined ? value : rewritten;
}

function rewritePbsMediaContainer(value: unknown): unknown {
  return Array.isArray(value)
    ? value.map((entry: unknown) => rewritePbsMediaValue(entry))
    : rewritePbsMediaObject(value);
}

function rewritePbsMediaObject(value: unknown): unknown {
  return isRecord(value) ? rewritePbsMediaParams(value) : value;
}

function imageFetchHeaders(url: string, discordToken: string): Record<string, string> {
  return isDiscordCdnUrl(url) ? discordAuthorizationHeaders(discordToken) : publicImageHeaders();
}

function discordAuthorizationHeaders(discordToken: string): Record<string, string> {
  return {
    Authorization: `${BOT_AUTHORIZATION_PREFIX}${discordToken}`,
  };
}

function publicImageHeaders(): Record<string, string> {
  return {
    "User-Agent": BROWSER_USER_AGENT,
    Accept: IMAGE_ACCEPT,
  };
}

function isDiscordCdnUrl(url: string): boolean {
  const host: string | undefined = hostnameOf(url);
  return host === DISCORD_CDN_HOST || host === DISCORD_MEDIA_HOST;
}

function hostnameOf(url: string): string | undefined {
  try {
    return new URL(url).hostname;
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
