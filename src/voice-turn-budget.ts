// Runs with bun.

interface VoiceTurnBudget {
  captureSilenceGraceMs: number;
  voiceModel: string;
  historyLimit: number;
}

const POST_SPEECH_GRACE_MS: number = 400;
const VOICE_LLM: string = "ollama-cloud/deepseek-v4-flash";
const VOICE_HISTORY_LIMIT: number = 6;

export type { VoiceTurnBudget };

export function voiceTurnBudget(): VoiceTurnBudget {
  return {
    captureSilenceGraceMs: POST_SPEECH_GRACE_MS,
    voiceModel: VOICE_LLM,
    historyLimit: VOICE_HISTORY_LIMIT,
  };
}
