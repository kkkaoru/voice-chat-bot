// Runs with bun.

type GatewayMode = "serve" | "prepare";

const SERVE_MODE: GatewayMode = "serve";
const PREPARE_MODE: GatewayMode = "prepare";

export type { GatewayMode };

export function parseMode(value: string | undefined): GatewayMode {
  if (value === SERVE_MODE) {
    return SERVE_MODE;
  }
  if (value === PREPARE_MODE) {
    return PREPARE_MODE;
  }
  throw new Error("Usage: bun src/main.ts serve|prepare");
}
