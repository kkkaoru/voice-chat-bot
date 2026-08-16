// Runs with bun.

import { hasAllowlistEntries } from "./allowlist.ts";
import type { BotProfile } from "./bot-profile.ts";
import type { VoiceStack } from "./commands.ts";
import type { LoadedFleet } from "./fleet.ts";

interface ProcessEnv {
  [key: string]: string | undefined;
}

interface StackReadyState {
  stack: VoiceStack;
  status: "ready-waiting-for-tokens" | "ready-launching";
  message: string;
  missingTokenEnvs: string[];
}

interface ReadyState {
  status: "ready-waiting-for-tokens" | "ready-launching";
  message: string;
  botCount: number;
  allowlistClosed: boolean;
  stacks: StackReadyState[];
}

interface EvaluateReadyInput {
  fleet: LoadedFleet;
  env: ProcessEnv;
}

const WAITING_MESSAGE: string = "token not provided in this environment";
const LAUNCHING_MESSAGE: string = "Discord tokens present; launching stack";
const OPENCLAW_STACK: VoiceStack = "openclaw";
const HERMES_STACK: VoiceStack = "hermes";

export type { EvaluateReadyInput, ProcessEnv, ReadyState, StackReadyState };

export function evaluateReadyState(input: EvaluateReadyInput): ReadyState {
  const stacks: StackReadyState[] = [
    evaluateStack({
      stack: OPENCLAW_STACK,
      bots: input.fleet.bots,
      env: input.env,
    }),
    evaluateStack({
      stack: HERMES_STACK,
      bots: input.fleet.bots,
      env: input.env,
    }),
  ];
  const waiting: boolean = stacks.every(
    (stackState: StackReadyState) => stackState.status === "ready-waiting-for-tokens",
  );
  return {
    status: waiting ? "ready-waiting-for-tokens" : "ready-launching",
    message: waiting ? WAITING_MESSAGE : LAUNCHING_MESSAGE,
    botCount: input.fleet.bots.length,
    allowlistClosed: !hasAllowlistEntries(input.fleet.allowlist),
    stacks,
  };
}

interface EvaluateStackInput {
  stack: VoiceStack;
  bots: BotProfile[];
  env: ProcessEnv;
}

function evaluateStack(input: EvaluateStackInput): StackReadyState {
  const missingTokenEnvs: string[] = input.bots
    .map((bot: BotProfile) =>
      input.stack === OPENCLAW_STACK ? bot.stacks.openclaw.tokenEnv : bot.stacks.hermes.tokenEnv,
    )
    .filter((name: string) => {
      const value: string | undefined = input.env[name];
      return value === undefined || value.length === 0;
    });
  const waiting: boolean = missingTokenEnvs.length > 0;
  return {
    stack: input.stack,
    status: waiting ? "ready-waiting-for-tokens" : "ready-launching",
    message: waiting ? WAITING_MESSAGE : LAUNCHING_MESSAGE,
    missingTokenEnvs,
  };
}
