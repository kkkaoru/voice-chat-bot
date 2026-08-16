// Runs with bun.

import {
  isRecord,
  readRequiredBoolean,
  readRequiredString,
  readStringArray,
} from "./json-guard.ts";

test("accepts plain objects", () => {
  expect(isRecord({ id: "hana" })).toBe(true);
});

test("rejects arrays", () => {
  expect(isRecord(["hana"])).toBe(false);
});

test("rejects null", () => {
  expect(isRecord(null)).toBe(false);
});

test("reads required strings", () => {
  expect(readRequiredString({ id: "hana" }, "id")).toBe("hana");
});

test("rejects missing strings", () => {
  expect(() => {
    readRequiredString({ id: "hana" }, "name");
  }).toThrow("Expected non-empty string at name");
});

test("rejects empty strings", () => {
  expect(() => {
    readRequiredString({ id: "" }, "id");
  }).toThrow("Expected non-empty string at id");
});

test("reads required booleans", () => {
  expect(readRequiredBoolean({ requireMention: false }, "requireMention")).toBe(false);
});

test("rejects missing booleans", () => {
  expect(() => {
    readRequiredBoolean({ requireMention: false }, "enabled");
  }).toThrow("Expected boolean at enabled");
});

test("reads string arrays", () => {
  expect(readStringArray({ userIds: ["111", "222"] }, "userIds")).toStrictEqual(["111", "222"]);
});

test("rejects non-array string arrays", () => {
  expect(() => {
    readStringArray({ userIds: "111" }, "userIds");
  }).toThrow("Expected string array at userIds");
});

test("rejects empty entries in string arrays", () => {
  expect(() => {
    readStringArray({ userIds: ["111", ""] }, "userIds");
  }).toThrow("Expected non-empty string at userIds[1]");
});
