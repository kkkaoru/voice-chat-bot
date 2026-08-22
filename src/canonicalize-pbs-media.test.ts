// Runs with bun.

import {
  imageFetchRequest,
  pbsMediaParamsChanged,
  rewritePbsMediaBeforeToolCall,
  rewritePbsMediaParams,
  rewritePbsMediaValue,
} from "./canonicalize-pbs-media.ts";

test("rewrites a bare pbs media path string", () => {
  expect(
    rewritePbsMediaParams({
      path: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm",
    }),
  ).toStrictEqual({
    path: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
  });
});

test("rewrites a paths array of bare pbs media URLs", () => {
  expect(
    rewritePbsMediaParams({
      paths: [
        "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm",
        "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large",
      ],
    }),
  ).toStrictEqual({
    paths: [
      "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
      "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
    ],
  });
});

test("rewrites a nested image.url pbs media string", () => {
  expect(
    rewritePbsMediaParams({
      image: {
        url: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm",
      },
    }),
  ).toStrictEqual({
    image: {
      url: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
    },
  });
});

test("rewrites a Discord colon-large pbs media URL to the query form", () => {
  expect(rewritePbsMediaValue("https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm.jpg:large")).toBe(
    "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
  );
});

test("leaves a Discord CDN URL unchanged", () => {
  expect(rewritePbsMediaValue("https://cdn.discordapp.com/attachments/1/2/image.png")).toBe(
    "https://cdn.discordapp.com/attachments/1/2/image.png",
  );
});

test("leaves an unrelated example.com URL unchanged", () => {
  expect(rewritePbsMediaValue("https://example.com/photo.jpg")).toBe(
    "https://example.com/photo.jpg",
  );
});

test("leaves non-string values unchanged", () => {
  expect(rewritePbsMediaValue(3)).toBe(3);
  expect(rewritePbsMediaValue(true)).toBe(true);
  expect(rewritePbsMediaValue(null)).toBe(null);
});

test("detects rewritten pbs media params", () => {
  expect(
    pbsMediaParamsChanged(
      {
        path: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm",
      },
      {
        path: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
      },
    ),
  ).toBe(true);
});

test("does not treat identical params as changed", () => {
  expect(
    pbsMediaParamsChanged(
      {
        path: "https://cdn.discordapp.com/attachments/1/2/image.png",
      },
      {
        path: "https://cdn.discordapp.com/attachments/1/2/image.png",
      },
    ),
  ).toBe(false);
});

test("returns rewritten before_tool_call params for a pbs media URL", () => {
  expect(
    rewritePbsMediaBeforeToolCall({
      path: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm",
    }),
  ).toStrictEqual({
    params: {
      path: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
    },
  });
});

test("returns undefined before_tool_call params when nothing changes", () => {
  expect(
    rewritePbsMediaBeforeToolCall({
      path: "https://example.com/photo.jpg",
    }),
  ).toBe(undefined);
});

test("returns undefined before_tool_call params for a non-object payload", () => {
  expect(rewritePbsMediaBeforeToolCall("https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm")).toBe(
    undefined,
  );
});

test("builds a public pbs image fetch without Discord authorization", () => {
  expect(imageFetchRequest("https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm", "tok")).toStrictEqual({
    url: "https://pbs.twimg.com/media/HQD1Xqcb0AAsxcm?format=jpg&name=large",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "image/*",
    },
  });
});

test("keeps Discord CDN authorization on attachment fetches", () => {
  expect(
    imageFetchRequest("https://cdn.discordapp.com/attachments/1/2/image.png", "tok"),
  ).toStrictEqual({
    url: "https://cdn.discordapp.com/attachments/1/2/image.png",
    headers: {
      Authorization: "Bot tok",
    },
  });
});

test("keeps Discord media CDN authorization", () => {
  expect(
    imageFetchRequest("https://media.discordapp.net/attachments/1/2/image.png", "tok"),
  ).toStrictEqual({
    url: "https://media.discordapp.net/attachments/1/2/image.png",
    headers: {
      Authorization: "Bot tok",
    },
  });
});

test("uses public image headers for an invalid URL", () => {
  expect(imageFetchRequest("not-a-url", "tok")).toStrictEqual({
    url: "not-a-url",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "image/*",
    },
  });
});
