// Runs with bun.

import {
  buildFishAudioAppend,
  buildFishAudioClear,
  buildFishAudioCommit,
  buildFishRealtimeUrl,
  buildFishRealtimeVoiceProvider,
  buildFishResponseCancel,
  buildFishSessionUpdate,
  buildFishSpeakText,
  createFishRealtimeBridge,
  parseExactPlaybackText,
  pcm16Rms,
  readFishErrorMessage,
  readFishOutputAudio,
  readFishResponseOutcome,
  readFishTranscript,
  stepFishVad,
} from "./fish-realtime-voice.ts";

interface MockSocketCapture {
  onOpen: () => void;
  onMessage: (data: string) => void;
}

function loudPcm(samples: number): Uint8Array {
  const bytes: Uint8Array = new Uint8Array(samples * 2);
  bytes.forEach((_: number, index: number) => {
    if (index % 2 === 0) {
      bytes[index] = 0;
      bytes[index + 1] = 16;
    }
  });
  return bytes;
}

function quietPcm(samples: number): Uint8Array {
  return new Uint8Array(samples * 2);
}

function openImmediately(capture: MockSocketCapture): void {
  capture.onOpen();
}

test("parses the OpenClaw exact-speech playback envelope", () => {
  expect(
    parseExactPlaybackText(
      'Internal OpenClaw voice playback result.\nDo not call openclaw_agent_consult or any other tool for this message.\nSpeak this exact OpenClaw answer to the Discord voice channel, without adding, removing, or rephrasing words.\nAnswer: "こんにちは"',
    ),
  ).toBe("こんにちは");
});

test("returns ordinary spoken text when the envelope is absent", () => {
  expect(parseExactPlaybackText("  今行く  ")).toBe("今行く");
});

test("commits after enough voiced samples then silence", () => {
  const started: ReturnType<typeof stepFishVad> = stepFishVad(
    { speaking: false, voicedSamples: 0, silentSamples: 0, pendingSamples: 0 },
    loudPcm(4000),
  );
  expect(started.speechStarted).toBe(true);
  expect(started.commit).toBe(false);
  const committed: ReturnType<typeof stepFishVad> = stepFishVad(started.next, quietPcm(8000));
  expect(committed.commit).toBe(true);
  expect(committed.next.speaking).toBe(false);
});

test("does not commit a too-short burst", () => {
  const started: ReturnType<typeof stepFishVad> = stepFishVad(
    { speaking: false, voicedSamples: 0, silentSamples: 0, pendingSamples: 0 },
    loudPcm(200),
  );
  const afterSilence: ReturnType<typeof stepFishVad> = stepFishVad(started.next, quietPcm(8000));
  expect(afterSilence.commit).toBe(false);
});

test("reads Fish transcription and output audio events", () => {
  expect(
    readFishTranscript({
      type: "conversation.item.input_audio_transcription.delta",
      delta: "天",
    }),
  ).toStrictEqual({ text: "天", isFinal: false });
  expect(
    readFishTranscript({
      type: "conversation.item.input_audio_transcription.completed",
      transcript: "天気どう",
    }),
  ).toStrictEqual({ text: "天気どう", isFinal: true });
  expect(
    readFishOutputAudio({
      type: "response.output_audio.delta",
      delta: Buffer.from([1, 2, 3, 4]).toString("base64"),
    }),
  ).toStrictEqual(Uint8Array.from([1, 2, 3, 4]));
});

test("reads Fish response outcomes and error messages", () => {
  expect(
    readFishResponseOutcome({
      type: "response.done",
      response: { id: "resp_1", status: "completed" },
    }),
  ).toStrictEqual({ status: "completed", responseId: "resp_1" });
  expect(readFishResponseOutcome({ type: "response.cancelled" })).toStrictEqual({
    status: "cancelled",
  });
  expect(
    readFishResponseOutcome({
      type: "response.done",
      response: { id: "resp_2", status: "failed" },
      error: { message: "tts failed" },
    }),
  ).toStrictEqual({ status: "failed", responseId: "resp_2", message: "tts failed" });
  expect(readFishErrorMessage({ error: { message: "unsupported_turn_detection" } })).toBe(
    "unsupported_turn_detection",
  );
  expect(readFishErrorMessage({})).toBe("Fish realtime error");
});

test("builds a Fish websocket URL without logging the key in the model path", () => {
  expect(
    buildFishRealtimeUrl({
      apiKey: "fish-test-key",
      model: "fish-audio/s2.1-pro-free",
      speakerVoice: "voice-1",
    }),
  ).toBe(
    "wss://api.fish.audio/compat/v1/realtime?model=fish-audio%2Fs2.1-pro-free&api_key=fish-test-key",
  );
  expect(buildFishSessionUpdate("voice-1")).toBe(
    '{"type":"session.update","session":{"turn_detection":null,"output_modalities":["audio"],"voice":"voice-1","audio":{"input":{"format":{"type":"audio/pcm","rate":24000}},"output":{"format":{"type":"audio/pcm","rate":24000},"voice":"voice-1"}}}}',
  );
  expect(JSON.parse(buildFishAudioAppend(Uint8Array.from([9, 8])))).toStrictEqual({
    type: "input_audio_buffer.append",
    audio: "CQg=",
  });
  expect(buildFishAudioCommit()).toBe('{"type":"input_audio_buffer.commit"}');
  expect(buildFishAudioClear()).toBe('{"type":"input_audio_buffer.clear"}');
  expect(buildFishResponseCancel()).toBe('{"type":"response.cancel"}');
  expect(buildFishSpeakText("はい")).toStrictEqual([
    '{"type":"conversation.item.create","item":{"type":"message","role":"user","content":[{"type":"input_text","text":"はい"}]}}',
    '{"type":"response.create"}',
  ]);
});

test("registers a Talk-compatible Fish realtime provider", () => {
  const provider = buildFishRealtimeVoiceProvider();
  expect(provider.id).toBe("fish-realtime");
  expect(provider.aliases).toStrictEqual(["fish"]);
  expect(provider.defaultModel).toBe("fish-audio/s2.1-pro-free");
  expect(provider.capabilities).toStrictEqual({
    transports: ["gateway-relay"],
    inputAudioFormats: [{ encoding: "pcm16", sampleRateHz: 24000, channels: 1 }],
    outputAudioFormats: [{ encoding: "pcm16", sampleRateHz: 24000, channels: 1 }],
    supportsBargeIn: true,
    handlesInputAudioBargeIn: false,
    supportsToolCalls: false,
    supportsActivationNameGating: false,
    supportsSessionResumption: false,
  });
  expect(provider.isConfigured({ providerConfig: { apiKey: "fish-test-key" } })).toBe(true);
});

test("waits for websocket open before session.update, then commits and speaks", async () => {
  const sent: string[] = [];
  const transcripts: Array<{ role: string; text: string; isFinal: boolean }> = [];
  const audioOut: Uint8Array[] = [];
  const outcomes: Array<{ status: string }> = [];
  const capture: MockSocketCapture = {
    onOpen: () => undefined,
    onMessage: () => undefined,
  };
  const bridge = createFishRealtimeBridge({
    config: {
      apiKey: "fish-test-key",
      model: "fish-audio/s2.1-pro-free",
      speakerVoice: "voice-1",
    },
    callbacks: {
      onAudio: (audio: Uint8Array) => {
        audioOut.push(audio);
      },
      onClearAudio: () => undefined,
      onTranscript: (role: string, text: string, isFinal: boolean) => {
        transcripts.push({ role, text, isFinal });
      },
      onResponseDone: (outcome) => {
        outcomes.push({ status: outcome.status });
      },
    },
    connectSocket: (input) => {
      capture.onOpen = input.handlers.onOpen;
      capture.onMessage = input.handlers.onMessage;
      return {
        send: (data: string) => {
          sent.push(data);
        },
        close: () => undefined,
      };
    },
  });
  const pending: Promise<void> = bridge.connect();
  expect(sent).toStrictEqual([]);
  expect(bridge.isConnected()).toBe(false);
  openImmediately(capture);
  await pending;
  expect(bridge.isConnected()).toBe(true);
  expect(sent[0]).toBe(
    '{"type":"session.update","session":{"turn_detection":null,"output_modalities":["audio"],"voice":"voice-1","audio":{"input":{"format":{"type":"audio/pcm","rate":24000}},"output":{"format":{"type":"audio/pcm","rate":24000},"voice":"voice-1"}}}}',
  );
  bridge.sendAudio(loudPcm(4000));
  bridge.sendAudio(quietPcm(8000));
  expect(sent[sent.length - 1]).toBe('{"type":"input_audio_buffer.commit"}');
  capture.onMessage(
    JSON.stringify({
      type: "conversation.item.input_audio_transcription.completed",
      transcript: "天気どう",
    }),
  );
  expect(transcripts).toStrictEqual([{ role: "user", text: "天気どう", isFinal: true }]);
  bridge.sendUserMessage?.(
    'Internal OpenClaw voice playback result.\nDo not call openclaw_agent_consult or any other tool for this message.\nSpeak this exact OpenClaw answer to the Discord voice channel, without adding, removing, or rephrasing words.\nAnswer: "了解したよ"',
  );
  expect(sent[sent.length - 2]).toBe(
    '{"type":"conversation.item.create","item":{"type":"message","role":"user","content":[{"type":"input_text","text":"了解したよ"}]}}',
  );
  expect(sent[sent.length - 1]).toBe('{"type":"response.create"}');
  capture.onMessage(
    JSON.stringify({
      type: "response.output_audio.delta",
      delta: Buffer.from([9, 8, 7, 6]).toString("base64"),
    }),
  );
  expect(audioOut).toStrictEqual([Uint8Array.from([9, 8, 7, 6])]);
  capture.onMessage(
    JSON.stringify({
      type: "response.done",
      response: { id: "resp_tts", status: "completed" },
    }),
  );
  expect(outcomes).toStrictEqual([{ status: "completed" }]);
  bridge.handleBargeIn?.();
  expect(sent[sent.length - 2]).toBe('{"type":"response.cancel"}');
  expect(sent[sent.length - 1]).toBe('{"type":"input_audio_buffer.clear"}');
  bridge.close();
  expect(bridge.isConnected()).toBe(false);
});

test("treats empty PCM as unspoken", () => {
  expect(pcm16Rms(new Int16Array())).toBe(0);
});

test("does not parse a playback envelope without a JSON answer", () => {
  expect(parseExactPlaybackText("Internal OpenClaw voice playback result.\nAnswer: not-json")).toBe(
    undefined,
  );
  expect(parseExactPlaybackText("Internal OpenClaw voice playback result.")).toBe(undefined);
  expect(parseExactPlaybackText("   ")).toBe(undefined);
});

test("ignores quiet frames before speech starts", () => {
  const idle: ReturnType<typeof stepFishVad> = stepFishVad(
    { speaking: false, voicedSamples: 0, silentSamples: 0, pendingSamples: 0 },
    quietPcm(1000),
  );
  expect(idle.commit).toBe(false);
  expect(idle.speechStarted).toBe(false);
});

test("ignores empty Fish transcription and non-audio events", () => {
  expect(
    readFishTranscript({
      type: "conversation.item.input_audio_transcription.delta",
      delta: "",
    }),
  ).toBe(undefined);
  expect(
    readFishTranscript({
      type: "conversation.item.input_audio_transcription.completed",
      transcript: "",
    }),
  ).toBe(undefined);
  expect(readFishTranscript({ type: "session.updated" })).toBe(undefined);
  expect(readFishOutputAudio({ type: "response.done" })).toBe(undefined);
  expect(readFishOutputAudio({ type: "response.output_audio.delta", delta: "" })).toBe(undefined);
  expect(readFishResponseOutcome({ type: "session.updated" })).toBe(undefined);
  expect(readFishErrorMessage({ error: "plain-error" })).toBe("plain-error");
});

test("creates a bridge from the registered provider without opening a socket", () => {
  const cleared: string[] = [];
  const provider = buildFishRealtimeVoiceProvider();
  process.env["FISH_REALTIME_TEST_KEY"] = "from-ref";
  expect(
    provider.isConfigured({
      providerConfig: { apiKey: { id: "FISH_REALTIME_TEST_KEY" } },
    }),
  ).toBe(true);
  delete process.env["FISH_REALTIME_TEST_KEY"];
  const bridge = provider.createBridge({
    providerConfig: {
      apiKey: "fish-test-key",
      model: "fish-audio/s2.1-pro-free",
      voice: "voice-1",
    },
    onAudio: () => undefined,
    onClearAudio: (reason?: string) => {
      if (reason !== undefined) {
        cleared.push(reason);
      }
    },
    onTranscript: () => undefined,
    onEvent: () => undefined,
    onResponseDone: () => undefined,
    onReady: () => undefined,
    onError: () => undefined,
    onClose: () => undefined,
  });
  expect(bridge.isConnected()).toBe(false);
  bridge.setMediaTimestamp(1);
  bridge.submitToolResult();
  bridge.acknowledgeMark();
  bridge.sendAudio(loudPcm(4000));
  bridge.sendUserMessage?.("");
  bridge.handleBargeIn?.();
  expect(cleared).toStrictEqual(["barge-in"]);
});

test("rejects a websocket that closes or errors before open", async () => {
  const closedCapture: MockSocketCapture = {
    onOpen: () => undefined,
    onMessage: () => undefined,
  };
  const closedHandlers: { onClose: () => void } = { onClose: () => undefined };
  const closedBridge = createFishRealtimeBridge({
    config: {
      apiKey: "fish-test-key",
      model: "fish-audio/s2.1-pro-free",
      speakerVoice: "voice-1",
    },
    callbacks: {
      onAudio: () => undefined,
      onClearAudio: () => undefined,
      onClose: () => undefined,
    },
    connectSocket: (input) => {
      closedCapture.onOpen = input.handlers.onOpen;
      closedCapture.onMessage = input.handlers.onMessage;
      closedHandlers.onClose = input.handlers.onClose;
      return {
        send: () => undefined,
        close: () => undefined,
      };
    },
  });
  const closedPending: Promise<void> = closedBridge.connect();
  closedHandlers.onClose();
  await expect(closedPending).rejects.toThrow("Fish realtime websocket closed before open");

  const errorHandlers: { onError: (error: Error) => void } = {
    onError: () => undefined,
  };
  const errorBridge = createFishRealtimeBridge({
    config: {
      apiKey: "fish-test-key",
      model: "fish-audio/s2.1-pro-free",
      speakerVoice: "voice-1",
    },
    callbacks: {
      onAudio: () => undefined,
      onClearAudio: () => undefined,
      onError: () => undefined,
    },
    connectSocket: (input) => {
      errorHandlers.onError = input.handlers.onError;
      return {
        send: () => undefined,
        close: () => undefined,
      };
    },
  });
  const errorPending: Promise<void> = errorBridge.connect();
  errorHandlers.onError(new Error("Fish realtime websocket error"));
  await expect(errorPending).rejects.toThrow("Fish realtime websocket error");
});

test("drops invalid Fish events and reports Fish error events", async () => {
  const errors: string[] = [];
  const capture: MockSocketCapture = {
    onOpen: () => undefined,
    onMessage: () => undefined,
  };
  const extra: { onError: (error: Error) => void } = {
    onError: () => undefined,
  };
  const bridge = createFishRealtimeBridge({
    config: {
      apiKey: "fish-test-key",
      model: "fish-audio/s2.1-pro-free",
      speakerVoice: "voice-1",
    },
    callbacks: {
      onAudio: () => undefined,
      onClearAudio: () => undefined,
      onError: (error: Error) => {
        errors.push(error.message);
      },
    },
    connectSocket: (input) => {
      capture.onOpen = input.handlers.onOpen;
      capture.onMessage = input.handlers.onMessage;
      extra.onError = input.handlers.onError;
      return {
        send: () => undefined,
        close: () => undefined,
      };
    },
  });
  const pending: Promise<void> = bridge.connect();
  openImmediately(capture);
  await pending;
  capture.onOpen();
  capture.onMessage("not-json");
  capture.onMessage("[1]");
  capture.onMessage(
    JSON.stringify({ type: "error", error: { message: "unsupported_turn_detection" } }),
  );
  extra.onError(new Error("Fish realtime websocket error"));
  bridge.sendAudio(new Uint8Array([1]));
  expect(errors).toStrictEqual(["unsupported_turn_detection", "Fish realtime websocket error"]);
  bridge.close();
});
