// Runs with bun.

interface VoiceCommandMapping {
  slash: string;
  native: string;
  stack: VoiceStack;
}

type VoiceStack = "openclaw" | "hermes";

interface MapVoiceCommandInput {
  slash: string;
  stack: VoiceStack;
}

const JOIN_SLASH: string = "/join";
const LEAVE_SLASH: string = "/leave";
const STATUS_SLASH: string = "/status";
const OPENCLAW_JOIN: string = "/vc join";
const OPENCLAW_LEAVE: string = "/vc leave";
const OPENCLAW_STATUS: string = "/vc status";
const HERMES_JOIN: string = "/voice join";
const HERMES_LEAVE: string = "/voice leave";
const HERMES_STATUS: string = "/voice status";
const OPENCLAW_STACK: VoiceStack = "openclaw";
const HERMES_STACK: VoiceStack = "hermes";

const OPENCLAW_COMMANDS: Map<string, string> = new Map([
  [JOIN_SLASH, OPENCLAW_JOIN],
  [LEAVE_SLASH, OPENCLAW_LEAVE],
  [STATUS_SLASH, OPENCLAW_STATUS],
  [OPENCLAW_JOIN, OPENCLAW_JOIN],
  [OPENCLAW_LEAVE, OPENCLAW_LEAVE],
  [OPENCLAW_STATUS, OPENCLAW_STATUS],
]);

const HERMES_COMMANDS: Map<string, string> = new Map([
  [JOIN_SLASH, HERMES_JOIN],
  [LEAVE_SLASH, HERMES_LEAVE],
  [STATUS_SLASH, HERMES_STATUS],
  [HERMES_JOIN, HERMES_JOIN],
  [HERMES_LEAVE, HERMES_LEAVE],
  [HERMES_STATUS, HERMES_STATUS],
]);

const COMMANDS_BY_STACK: Map<VoiceStack, Map<string, string>> = new Map([
  [OPENCLAW_STACK, OPENCLAW_COMMANDS],
  [HERMES_STACK, HERMES_COMMANDS],
]);

export type { MapVoiceCommandInput, VoiceCommandMapping, VoiceStack };

export function listVoiceCommandMappings(): VoiceCommandMapping[] {
  return [
    { slash: JOIN_SLASH, native: OPENCLAW_JOIN, stack: OPENCLAW_STACK },
    { slash: LEAVE_SLASH, native: OPENCLAW_LEAVE, stack: OPENCLAW_STACK },
    { slash: STATUS_SLASH, native: OPENCLAW_STATUS, stack: OPENCLAW_STACK },
    { slash: JOIN_SLASH, native: HERMES_JOIN, stack: HERMES_STACK },
    { slash: LEAVE_SLASH, native: HERMES_LEAVE, stack: HERMES_STACK },
    { slash: STATUS_SLASH, native: HERMES_STATUS, stack: HERMES_STACK },
  ];
}

export function mapVoiceCommand(input: MapVoiceCommandInput): string | null {
  const table: Map<string, string> | undefined = COMMANDS_BY_STACK.get(input.stack);
  if (table === undefined) {
    return null;
  }
  const mapped: string | undefined = table.get(input.slash);
  return mapped === undefined ? null : mapped;
}
