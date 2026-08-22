// Runs with bun.

interface FishRealtimeSocket {
  send: (data: string) => void;
  close: () => void;
}

interface FishRealtimeSocketHandlers {
  onOpen: () => void;
  onMessage: (data: string) => void;
  onClose: () => void;
  onError: (error: Error) => void;
}

interface FishRealtimeConnectInput {
  url: string;
  handlers: FishRealtimeSocketHandlers;
}

interface FishRealtimeVoiceCallbacks {
  onAudio: (audio: Uint8Array) => void;
  onClearAudio: (reason?: string) => void;
  onTranscript?: (role: string, text: string, isFinal: boolean) => void;
  onEvent?: (event: { direction: string; type: string }) => void;
  onResponseDone?: (outcome: FishRealtimeResponseOutcome) => void;
  onReady?: () => void;
  onError?: (error: Error) => void;
  onClose?: (reason: string) => void;
}

interface FishRealtimeVoiceConfig {
  apiKey: string;
  model: string;
  speakerVoice: string;
}

interface CreateFishRealtimeBridgeInput {
  config: FishRealtimeVoiceConfig;
  callbacks: FishRealtimeVoiceCallbacks;
  connectSocket?: (input: FishRealtimeConnectInput) => FishRealtimeSocket;
}

interface FishVadState {
  speaking: boolean;
  voicedSamples: number;
  silentSamples: number;
  pendingSamples: number;
}

interface FishRealtimeAudioFormat {
  encoding: "pcm16";
  sampleRateHz: 24000;
  channels: 1;
}

interface FishRealtimeVoiceProvider {
  id: string;
  label: string;
  aliases: string[];
  defaultModel: string;
  capabilities: {
    transports: string[];
    inputAudioFormats: FishRealtimeAudioFormat[];
    outputAudioFormats: FishRealtimeAudioFormat[];
    supportsBargeIn: boolean;
    handlesInputAudioBargeIn: boolean;
    supportsToolCalls: boolean;
    supportsActivationNameGating: boolean;
    supportsSessionResumption: boolean;
  };
  isConfigured: (ctx: { providerConfig: Record<string, unknown> }) => boolean;
  createBridge: (req: FishRealtimeBridgeRequest) => FishRealtimeBridge;
}

interface FishRealtimeBridgeRequest {
  providerConfig: Record<string, unknown>;
  onAudio: (audio: Uint8Array) => void;
  onClearAudio: (reason?: string) => void;
  onTranscript?: (role: string, text: string, isFinal: boolean) => void;
  onEvent?: (event: { direction: string; type: string }) => void;
  onResponseDone?: (outcome: FishRealtimeResponseOutcome) => void;
  onReady?: () => void;
  onError?: (error: Error) => void;
  onClose?: (reason: string) => void;
}

interface FishRealtimeBridge {
  connect: () => Promise<void>;
  sendAudio: (audio: Uint8Array) => void;
  setMediaTimestamp: (ts: number) => void;
  sendUserMessage?: (text: string) => void;
  handleBargeIn?: () => void;
  submitToolResult: () => void;
  acknowledgeMark: () => void;
  close: () => void;
  isConnected: () => boolean;
}

interface FishRealtimeResponseOutcome {
  status: "completed" | "cancelled" | "failed";
  responseId?: string;
  message?: string;
}

interface FishRealtimeBridgeState {
  socket: FishRealtimeSocket | undefined;
  connected: boolean;
  opened: boolean;
  vad: FishVadState;
}

const FISH_REALTIME_PROVIDER_ID: string = "fish-realtime";
const FISH_REALTIME_LABEL: string = "Fish Audio realtime STT and TTS";
const FISH_REALTIME_DEFAULT_MODEL: string = "fish-audio/s2.1-pro-free";
const FISH_REALTIME_WS_BASE: string = "wss://api.fish.audio/compat/v1/realtime";
const GATEWAY_RELAY: string = "gateway-relay";
const MIN_SPEECH_RMS: number = 40;
const SAMPLE_RATE_HZ: number = 24_000;
const SILENCE_MS: number = 200;
const MIN_SPEECH_MS: number = 80;
const SILENCE_SAMPLES: number = Math.floor((SAMPLE_RATE_HZ * SILENCE_MS) / 1000);
const MIN_SPEECH_SAMPLES: number = Math.floor((SAMPLE_RATE_HZ * MIN_SPEECH_MS) / 1000);
const EXACT_ANSWER_LABEL: string = "Answer: ";
const INTERNAL_PLAYBACK_MARKER: string = "Internal OpenClaw voice playback result.";
const BYTES_PER_SAMPLE: number = 2;
const FISH_PCM16_24KHZ = {
  encoding: "pcm16",
  sampleRateHz: 24000,
  channels: 1,
} satisfies FishRealtimeAudioFormat;
const EMPTY_VAD: FishVadState = {
  speaking: false,
  voicedSamples: 0,
  silentSamples: 0,
  pendingSamples: 0,
};

export type {
  CreateFishRealtimeBridgeInput,
  FishRealtimeAudioFormat,
  FishRealtimeBridge,
  FishRealtimeConnectInput,
  FishRealtimeResponseOutcome,
  FishRealtimeSocket,
  FishRealtimeVoiceConfig,
  FishRealtimeVoiceProvider,
  FishVadState,
};

export function pcm16Rms(samples: Int16Array): number {
  return samples.length === 0
    ? 0
    : Math.sqrt(
        samples.reduce((sum: number, sample: number) => sum + sample * sample, 0) / samples.length,
      );
}

export function isSpokenPcm16(bytes: Uint8Array): boolean {
  return pcm16Rms(pcm16FromBytes(bytes)) >= MIN_SPEECH_RMS;
}

export function parseExactPlaybackText(text: string): string | undefined {
  if (!text.includes(INTERNAL_PLAYBACK_MARKER)) {
    return presentText(text);
  }
  return readJsonStringAfterLabel(text, EXACT_ANSWER_LABEL);
}

export function stepFishVad(
  state: FishVadState,
  bytes: Uint8Array,
): {
  next: FishVadState;
  commit: boolean;
  speechStarted: boolean;
} {
  const samples: number = Math.floor(bytes.byteLength / BYTES_PER_SAMPLE);
  const spoken: boolean = isSpokenPcm16(bytes);
  if (spoken) {
    return {
      next: {
        speaking: true,
        voicedSamples: state.voicedSamples + samples,
        silentSamples: 0,
        pendingSamples: state.pendingSamples + samples,
      },
      commit: false,
      speechStarted: !state.speaking,
    };
  }
  if (state.pendingSamples < MIN_SPEECH_SAMPLES) {
    return { next: state, commit: false, speechStarted: false };
  }
  const silentSamples: number = state.silentSamples + samples;
  const longSilence: boolean = silentSamples >= SILENCE_SAMPLES;
  return {
    next: longSilence
      ? { speaking: false, voicedSamples: 0, silentSamples: 0, pendingSamples: 0 }
      : {
          speaking: true,
          voicedSamples: state.voicedSamples,
          silentSamples,
          pendingSamples: state.pendingSamples,
        },
    commit: longSilence,
    speechStarted: false,
  };
}

export function readFishTranscript(event: Record<string, unknown>):
  | {
      text: string;
      isFinal: boolean;
    }
  | undefined {
  const type: unknown = event["type"];
  if (type === "conversation.item.input_audio_transcription.delta") {
    const delta: unknown = event["delta"];
    return typeof delta === "string" && delta.length > 0
      ? { text: delta, isFinal: false }
      : undefined;
  }
  if (type === "conversation.item.input_audio_transcription.completed") {
    const transcript: unknown = event["transcript"];
    return typeof transcript === "string" && transcript.length > 0
      ? { text: transcript, isFinal: true }
      : undefined;
  }
  return undefined;
}

export function readFishOutputAudio(event: Record<string, unknown>): Uint8Array | undefined {
  if (event["type"] !== "response.output_audio.delta") {
    return undefined;
  }
  const delta: unknown = event["delta"];
  return typeof delta === "string" && delta.length > 0 ? decodeBase64(delta) : undefined;
}

export function readFishResponseOutcome(
  event: Record<string, unknown>,
): FishRealtimeResponseOutcome | undefined {
  const type: unknown = event["type"];
  if (type === "response.cancelled") {
    return { status: "cancelled", ...optionalResponseId(event) };
  }
  if (type !== "response.done") {
    return undefined;
  }
  const response: Record<string, unknown> | undefined = isRecord(event["response"])
    ? event["response"]
    : undefined;
  const status: unknown = response?.["status"];
  if (status === "cancelled") {
    return { status: "cancelled", ...optionalResponseId(response) };
  }
  if (status === "failed" || status === "incomplete") {
    return {
      status: "failed",
      ...optionalResponseId(response),
      message: readFishErrorMessage(event),
    };
  }
  return { status: "completed", ...optionalResponseId(response ?? event) };
}

export function readFishErrorMessage(event: Record<string, unknown>): string {
  const errorValue: unknown = event["error"];
  if (typeof errorValue === "string" && errorValue.length > 0) {
    return errorValue;
  }
  if (isRecord(errorValue)) {
    const message: unknown = errorValue["message"];
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return "Fish realtime error";
}

export function buildFishRealtimeUrl(config: FishRealtimeVoiceConfig): string {
  const params: URLSearchParams = new URLSearchParams({
    model: config.model,
    api_key: config.apiKey,
  });
  return `${FISH_REALTIME_WS_BASE}?${params.toString()}`;
}

export function buildFishSessionUpdate(speakerVoice: string): string {
  return JSON.stringify({
    type: "session.update",
    session: {
      turn_detection: null,
      output_modalities: ["audio"],
      voice: speakerVoice,
      audio: {
        input: {
          format: { type: "audio/pcm", rate: SAMPLE_RATE_HZ },
        },
        output: {
          format: { type: "audio/pcm", rate: SAMPLE_RATE_HZ },
          voice: speakerVoice,
        },
      },
    },
  });
}

export function buildFishAudioAppend(audio: Uint8Array): string {
  return JSON.stringify({
    type: "input_audio_buffer.append",
    audio: encodeBase64(audio),
  });
}

export function buildFishAudioCommit(): string {
  return JSON.stringify({ type: "input_audio_buffer.commit" });
}

export function buildFishAudioClear(): string {
  return JSON.stringify({ type: "input_audio_buffer.clear" });
}

export function buildFishResponseCancel(): string {
  return JSON.stringify({ type: "response.cancel" });
}

export function buildFishSpeakText(text: string): string[] {
  return [
    JSON.stringify({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text }],
      },
    }),
    JSON.stringify({ type: "response.create" }),
  ];
}

export function buildFishRealtimeVoiceProvider(): FishRealtimeVoiceProvider {
  return {
    id: FISH_REALTIME_PROVIDER_ID,
    label: FISH_REALTIME_LABEL,
    aliases: ["fish"],
    defaultModel: FISH_REALTIME_DEFAULT_MODEL,
    capabilities: {
      transports: [GATEWAY_RELAY],
      inputAudioFormats: [FISH_PCM16_24KHZ],
      outputAudioFormats: [FISH_PCM16_24KHZ],
      supportsBargeIn: true,
      handlesInputAudioBargeIn: false,
      supportsToolCalls: false,
      supportsActivationNameGating: false,
      supportsSessionResumption: false,
    },
    isConfigured: (ctx: { providerConfig: Record<string, unknown> }) =>
      resolveFishApiKey(ctx.providerConfig).length > 0,
    createBridge: (req: FishRealtimeBridgeRequest) =>
      createFishRealtimeBridge({
        config: {
          apiKey: resolveFishApiKey(req.providerConfig),
          model: readConfigString(req.providerConfig, "model") ?? FISH_REALTIME_DEFAULT_MODEL,
          speakerVoice:
            readConfigString(req.providerConfig, "voice") ??
            readConfigString(req.providerConfig, "speakerVoice") ??
            "",
        },
        callbacks: fishRealtimeCallbacks(req),
      }),
  };
}

export function createFishRealtimeBridge(input: CreateFishRealtimeBridgeInput): FishRealtimeBridge {
  const state: FishRealtimeBridgeState = {
    socket: undefined,
    connected: false,
    opened: false,
    vad: EMPTY_VAD,
  };
  const connectSocket: (input: FishRealtimeConnectInput) => FishRealtimeSocket =
    input.connectSocket ?? connectFishWebSocket;
  return {
    connect: () => connectFishBridge(input.config, input.callbacks, connectSocket, state),
    sendAudio: (audio: Uint8Array) => sendFishAudio(audio, input.callbacks, state),
    setMediaTimestamp: () => undefined,
    sendUserMessage: (text: string) => speakFishText(text, state.socket),
    handleBargeIn: () => interruptFishPlayback(input.callbacks, state),
    submitToolResult: () => undefined,
    acknowledgeMark: () => undefined,
    close: () => {
      state.socket?.close();
      state.connected = false;
    },
    isConnected: () => state.connected,
  };
}

function fishRealtimeCallbacks(req: FishRealtimeBridgeRequest): FishRealtimeVoiceCallbacks {
  return {
    onAudio: req.onAudio,
    onClearAudio: req.onClearAudio,
    ...(req.onTranscript === undefined ? {} : { onTranscript: req.onTranscript }),
    ...(req.onEvent === undefined ? {} : { onEvent: req.onEvent }),
    ...(req.onResponseDone === undefined ? {} : { onResponseDone: req.onResponseDone }),
    ...(req.onReady === undefined ? {} : { onReady: req.onReady }),
    ...(req.onError === undefined ? {} : { onError: req.onError }),
    ...(req.onClose === undefined ? {} : { onClose: req.onClose }),
  };
}

function connectFishBridge(
  config: FishRealtimeVoiceConfig,
  callbacks: FishRealtimeVoiceCallbacks,
  connectSocket: (input: FishRealtimeConnectInput) => FishRealtimeSocket,
  state: FishRealtimeBridgeState,
): Promise<void> {
  return new Promise((resolve: () => void, reject: (error: Error) => void) => {
    state.opened = false;
    state.connected = false;
    state.socket = connectSocket({
      url: buildFishRealtimeUrl(config),
      handlers: {
        onOpen: () => {
          if (state.opened) {
            return;
          }
          state.opened = true;
          state.connected = true;
          state.socket?.send(buildFishSessionUpdate(config.speakerVoice));
          callbacks.onReady?.();
          resolve();
        },
        onMessage: (data: string) => handleFishMessage(data, callbacks),
        onClose: () => {
          state.connected = false;
          callbacks.onClose?.("completed");
          if (!state.opened) {
            state.opened = true;
            reject(new Error("Fish realtime websocket closed before open"));
          }
        },
        onError: (error: Error) => {
          callbacks.onError?.(error);
          if (!state.opened) {
            state.opened = true;
            reject(error);
            return;
          }
        },
      },
    });
  });
}

function sendFishAudio(
  audio: Uint8Array,
  callbacks: FishRealtimeVoiceCallbacks,
  state: FishRealtimeBridgeState,
): void {
  if (!state.connected || state.socket === undefined || audio.byteLength < BYTES_PER_SAMPLE) {
    return;
  }
  const stepped: {
    next: FishVadState;
    commit: boolean;
    speechStarted: boolean;
  } = stepFishVad(state.vad, audio);
  state.vad = stepped.next;
  if (stepped.speechStarted) {
    callbacks.onEvent?.({ direction: "server", type: "input_audio_buffer.speech_started" });
  }
  state.socket.send(buildFishAudioAppend(audio));
  if (!stepped.commit) {
    return;
  }
  state.socket.send(buildFishAudioCommit());
  callbacks.onEvent?.({ direction: "client", type: "input_audio_buffer.commit" });
}

function speakFishText(text: string, socket: FishRealtimeSocket | undefined): void {
  const spoken: string | undefined = parseExactPlaybackText(text);
  if (socket === undefined || spoken === undefined) {
    return;
  }
  buildFishSpeakText(spoken).map((payload: string) => socket.send(payload));
}

function interruptFishPlayback(
  callbacks: FishRealtimeVoiceCallbacks,
  state: FishRealtimeBridgeState,
): void {
  if (state.connected && state.socket !== undefined) {
    state.socket.send(buildFishResponseCancel());
    state.socket.send(buildFishAudioClear());
  }
  callbacks.onClearAudio("barge-in");
  state.vad = EMPTY_VAD;
}

function handleFishMessage(data: string, callbacks: FishRealtimeVoiceCallbacks): void {
  const event: Record<string, unknown> | undefined = parseJsonRecord(data);
  if (event === undefined) {
    return;
  }
  const type: unknown = event["type"];
  if (typeof type === "string") {
    callbacks.onEvent?.({ direction: "server", type });
  }
  if (type === "error") {
    callbacks.onError?.(new Error(readFishErrorMessage(event)));
    return;
  }
  const transcript: { text: string; isFinal: boolean } | undefined = readFishTranscript(event);
  if (transcript !== undefined) {
    callbacks.onTranscript?.("user", transcript.text, transcript.isFinal);
  }
  const audio: Uint8Array | undefined = readFishOutputAudio(event);
  if (audio !== undefined) {
    callbacks.onAudio(audio);
  }
  const outcome: FishRealtimeResponseOutcome | undefined = readFishResponseOutcome(event);
  if (outcome !== undefined) {
    callbacks.onResponseDone?.(outcome);
  }
}

function connectFishWebSocket(input: FishRealtimeConnectInput): FishRealtimeSocket {
  const socket: WebSocket = new WebSocket(input.url);
  socket.addEventListener("open", () => input.handlers.onOpen());
  socket.addEventListener("message", (event: MessageEvent<string>) => {
    if (typeof event.data === "string") {
      input.handlers.onMessage(event.data);
    }
  });
  socket.addEventListener("close", () => input.handlers.onClose());
  socket.addEventListener("error", () =>
    input.handlers.onError(new Error("Fish realtime websocket error")),
  );
  return {
    send: (data: string) => socket.send(data),
    close: () => socket.close(),
  };
}

function pcm16FromBytes(bytes: Uint8Array): Int16Array {
  return new Int16Array(
    bytes.buffer,
    bytes.byteOffset,
    Math.floor(bytes.byteLength / BYTES_PER_SAMPLE),
  );
}

function readJsonStringAfterLabel(text: string, label: string): string | undefined {
  const labelIndex: number = text.indexOf(label);
  if (labelIndex < 0) {
    return undefined;
  }
  const match: RegExpMatchArray | null = text
    .slice(labelIndex + label.length)
    .match(/^\s*("(?:\\.|[^"\\])*")/);
  if (match === null || match[1] === undefined) {
    return undefined;
  }
  const parsed: unknown = tryParseJson(match[1]);
  return typeof parsed === "string" ? parsed : undefined;
}

function tryParseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function parseJsonRecord(text: string): Record<string, unknown> | undefined {
  const parsed: unknown = tryParseJson(text);
  return isRecord(parsed) ? parsed : undefined;
}

function resolveFishApiKey(config: Record<string, unknown>): string {
  const direct: string | undefined = readConfigString(config, "apiKey");
  if (direct !== undefined) {
    return direct;
  }
  const raw: unknown = config["apiKey"];
  if (isRecord(raw)) {
    const envName: unknown = raw["id"];
    if (typeof envName === "string" && envName.length > 0) {
      const fromRef: string | undefined = process.env[envName];
      if (fromRef !== undefined && fromRef.length > 0) {
        return fromRef;
      }
    }
  }
  return process.env["FISH_AUDIO_API_KEY"] ?? process.env["FISH_API_KEY"] ?? "";
}

function readConfigString(config: Record<string, unknown>, key: string): string | undefined {
  const value: unknown = config[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function presentText(text: string): string | undefined {
  const trimmed: string = text.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

function optionalResponseId(
  event: Record<string, unknown> | undefined,
): { responseId: string } | Record<string, never> {
  const responseId: unknown = event?.["responseId"] ?? event?.["id"];
  return typeof responseId === "string" && responseId.length > 0 ? { responseId } : {};
}

function encodeBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

function decodeBase64(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, "base64"));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
