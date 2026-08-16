// Runs with bun.

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readRequiredString(record: Record<string, unknown>, key: string): string {
  const value: unknown = record[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Expected non-empty string at ${key}`);
  }
  return value;
}

export function readRequiredBoolean(record: Record<string, unknown>, key: string): boolean {
  const value: unknown = record[key];
  if (typeof value !== "boolean") {
    throw new Error(`Expected boolean at ${key}`);
  }
  return value;
}

export function readStringArray(record: Record<string, unknown>, key: string): string[] {
  const value: unknown = record[key];
  if (!Array.isArray(value)) {
    throw new Error(`Expected string array at ${key}`);
  }
  return value.map((entry: unknown, index: number) => {
    if (typeof entry !== "string" || entry.length === 0) {
      throw new Error(`Expected non-empty string at ${key}[${String(index)}]`);
    }
    return entry;
  });
}
