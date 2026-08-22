// Runs with bun.

import {
  expandXStatusPrompt,
  extractXStatusUrls,
  formatXStatusContext,
  loadXStatusContext,
  normalizePbsMediaUrl,
  parseXStatusHtml,
} from "./expand-x-status.ts";

const SAMPLE_HTML: string = `<!DOCTYPE html><html><head><title>えねこす@C108(日)東7K23b on X / X</title><meta property="og:title" content="えねこす@C108(日)東7K23b on X / X"/><meta property="og:description" content="えねこす@C108(日)東7K23b (@enekos_trickcal) on X"/><meta property="og:image" content="https://pbs.twimg.com/media/HP9oW48bQAAz7oX.jpg:large"/></head></html>`;

test("extracts an i/status x.com URL", () => {
  expect(extractXStatusUrls("https://x.com/i/status/2089503502834049306")).toStrictEqual([
    "https://x.com/i/status/2089503502834049306",
  ]);
});

test("extracts a username status URL and ignores other text", () => {
  expect(
    extractXStatusUrls("見て https://x.com/enekos_trickcal/status/2089503502834049306 これ"),
  ).toStrictEqual(["https://x.com/enekos_trickcal/status/2089503502834049306"]);
});

test("parses Open Graph image and text from the fetched x.com HTML", () => {
  expect(parseXStatusHtml(SAMPLE_HTML)).toStrictEqual({
    author: "えねこす@C108(日)東7K23b on X / X",
    text: "えねこす@C108(日)東7K23b (@enekos_trickcal) on X",
    imageUrls: ["https://pbs.twimg.com/media/HP9oW48bQAAz7oX?format=jpg&name=large"],
  });
});

test("formats fetched X post context with image URLs", () => {
  expect(
    formatXStatusContext([
      {
        statusId: "2089503502834049306",
        url: "https://x.com/i/status/2089503502834049306",
        author: "えねこす@C108(日)東7K23b on X / X",
        text: "えねこす@C108(日)東7K23b (@enekos_trickcal) on X",
        imageUrls: ["https://pbs.twimg.com/media/HP9oW48bQAAz7oX?format=jpg&name=large"],
      },
    ]),
  ).toStrictEqual(
    "X post fetched from the URL in the user message.\nURL: https://x.com/i/status/2089503502834049306\nAuthor: えねこす@C108(日)東7K23b on X / X\nText: えねこす@C108(日)東7K23b (@enekos_trickcal) on X\nImages:\n- https://pbs.twimg.com/media/HP9oW48bQAAz7oX?format=jpg&name=large\nCall the image tool once per listed URL. Use each URL exactly as written. Do not strip the query string or file extension.",
  );
});

test("loads X status context through the injected fetcher", async () => {
  expect(
    await loadXStatusContext("https://x.com/i/status/2089503502834049306", async () => SAMPLE_HTML),
  ).toStrictEqual(
    "X post fetched from the URL in the user message.\nURL: https://x.com/i/status/2089503502834049306\nAuthor: えねこす@C108(日)東7K23b on X / X\nText: えねこす@C108(日)東7K23b (@enekos_trickcal) on X\nImages:\n- https://pbs.twimg.com/media/HP9oW48bQAAz7oX?format=jpg&name=large\nCall the image tool once per listed URL. Use each URL exactly as written. Do not strip the query string or file extension.",
  );
});

test("returns undefined when the prompt has no X status URL", async () => {
  expect(await loadXStatusContext("こんにちは", async () => SAMPLE_HTML)).toBeUndefined();
});

test("expands a prompt that is only an x.com status URL", async () => {
  expect(
    await expandXStatusPrompt(
      {
        prompt: "https://x.com/i/status/2089503502834049306",
      },
      async () => SAMPLE_HTML,
    ),
  ).toStrictEqual({
    appendContext:
      "X post fetched from the URL in the user message.\nURL: https://x.com/i/status/2089503502834049306\nAuthor: えねこす@C108(日)東7K23b on X / X\nText: えねこす@C108(日)東7K23b (@enekos_trickcal) on X\nImages:\n- https://pbs.twimg.com/media/HP9oW48bQAAz7oX?format=jpg&name=large\nCall the image tool once per listed URL. Use each URL exactly as written. Do not strip the query string or file extension.",
  });
});

test("normalizes pbs.twimg.com media URLs to the query form that fetches", () => {
  expect(normalizePbsMediaUrl("https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm")).toBe(
    "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
  );
  expect(normalizePbsMediaUrl("https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large")).toBe(
    "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
  );
  expect(
    normalizePbsMediaUrl("https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.png?format=png&name=orig"),
  ).toBe("https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=png&name=large");
  expect(normalizePbsMediaUrl("https://example.com/photo.jpg")).toBe(undefined);
});

test("collapses pbs media variants from HTML into one fetchable URL", () => {
  expect(
    parseXStatusHtml(
      '<meta property="og:image" content="https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large"/><img src="https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm"/>',
    ).imageUrls,
  ).toStrictEqual(["https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large"]);
});

test("skips a status URL when the fetch fails", async () => {
  expect(
    await loadXStatusContext("https://x.com/i/status/2089503502834049306", async () => {
      throw new Error("network down");
    }),
  ).toBeUndefined();
});
