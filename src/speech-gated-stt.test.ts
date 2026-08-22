// Runs with bun.

import {
  downmixToMono,
  downsampleTo16k,
  hasSpokenAudio,
  isFillerTranscript,
  pcm16Rms,
  prepareSpeechWav,
  readWavPcm16,
  runCli,
  runSpeechGatedStt,
  transcribeSpokenWav,
  trimSpokenPcm,
  writePcm16MonoWav,
} from "./speech-gated-stt.ts";

const SILENT_WAV: Uint8Array = new Uint8Array([
  82, 73, 70, 70, 44, 0, 0, 0, 87, 65, 86, 69, 102, 109, 116, 32, 16, 0, 0, 0, 1, 0, 1, 0, 128, 62,
  0, 0, 0, 125, 0, 0, 2, 0, 16, 0, 100, 97, 116, 97, 16, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0,
]);

const SPEECH_WAV: Uint8Array = new Uint8Array([
  82, 73, 70, 70, 44, 0, 0, 0, 87, 65, 86, 69, 102, 109, 116, 32, 16, 0, 0, 0, 1, 0, 1, 0, 128, 62,
  0, 0, 0, 125, 0, 0, 2, 0, 16, 0, 100, 97, 116, 97, 16, 0, 0, 0, 16, 39, 16, 39, 16, 39, 16, 39,
  16, 39, 16, 39, 16, 39, 16, 39,
]);

interface SpeechGateLog {
  error: (message: string) => void;
}

const IGNORE_LOG: SpeechGateLog = {
  error: () => undefined,
};

test("treats zeroed PCM as unspoken audio", () => {
  expect(pcm16Rms(new Int16Array([0, 0, 0, 0, 0, 0, 0, 0]))).toBe(0);
  expect(hasSpokenAudio(new Int16Array([0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false);
});

test("treats loud PCM as spoken audio", () => {
  expect(
    hasSpokenAudio(new Int16Array([10000, 10000, 10000, 10000, 10000, 10000, 10000, 10000])),
  ).toBe(true);
});

test("treats quiet Discord-level PCM as spoken audio", () => {
  expect(hasSpokenAudio(new Int16Array([80, 80, 80, 80, 80, 80, 80, 80]))).toBe(true);
});

test("reads PCM from a silent WAV and a speech WAV", () => {
  expect(readWavPcm16(SILENT_WAV)).toStrictEqual(new Int16Array([0, 0, 0, 0, 0, 0, 0, 0]));
  expect(readWavPcm16(SPEECH_WAV)).toStrictEqual(
    new Int16Array([10000, 10000, 10000, 10000, 10000, 10000, 10000, 10000]),
  );
  expect(readWavPcm16(new Uint8Array([1, 2, 3]))).toStrictEqual(new Int16Array([]));
});

test("does not call Groq when the WAV has no speech", async () => {
  const calls: string[] = [];
  const transcript: string = await transcribeSpokenWav({
    wavBytes: SILENT_WAV,
    wavPath: "/tmp/silent.wav",
    groqApiKey: "gsk_test",
    log: IGNORE_LOG,
    fetchImpl: async () => {
      calls.push("groq");
      return {
        ok: true,
        text: async () => "should-not-run",
      };
    },
  });
  expect(transcript).toBe("");
  expect(calls).toStrictEqual([]);
});

test("calls Groq only when the WAV has speech", async () => {
  const calls: string[] = [];
  const transcript: string = await transcribeSpokenWav({
    wavBytes: SPEECH_WAV,
    wavPath: "/tmp/speech.wav",
    groqApiKey: "gsk_test",
    log: IGNORE_LOG,
    fetchImpl: async () => {
      calls.push("groq");
      return {
        ok: true,
        text: async () => "こんにちは\n",
      };
    },
  });
  expect(transcript).toBe("こんにちは");
  expect(calls).toStrictEqual(["groq"]);
});

test("runSpeechGatedStt reads the WAV through the injected reader", async () => {
  const transcript: string = await runSpeechGatedStt({
    wavPath: "/tmp/silent.wav",
    env: { GROQ_API_KEY: "gsk_test" },
    fetchImpl: async () => {
      throw new Error("Groq must not run for silence");
    },
    reader: {
      readFile: async () => SILENT_WAV,
    },
    log: IGNORE_LOG,
  });
  expect(transcript).toBe("");
});

test("runSpeechGatedStt rejects a missing Groq key", async () => {
  await expect(
    runSpeechGatedStt({
      wavPath: "/tmp/speech.wav",
      env: {},
      fetchImpl: async () => {
        throw new Error("Groq must not run without a key");
      },
      reader: {
        readFile: async () => SPEECH_WAV,
      },
      log: IGNORE_LOG,
    }),
  ).rejects.toThrow("GROQ_API_KEY is missing");
});

test("readWavPcm16 rejects a non-WAVE RIFF file and a WAVE without data", () => {
  expect(readWavPcm16(new Uint8Array([82, 73, 70, 70, 4, 0, 0, 0, 78, 79, 84, 87]))).toStrictEqual(
    new Int16Array([]),
  );
  expect(
    readWavPcm16(
      new Uint8Array([
        82, 73, 70, 70, 28, 0, 0, 0, 87, 65, 86, 69, 102, 109, 116, 32, 16, 0, 0, 0, 1, 0, 1, 0,
        128, 62, 0, 0, 0, 125, 0, 0, 2, 0, 16, 0,
      ]),
    ),
  ).toStrictEqual(new Int16Array([]));
});

test("runSpeechGatedStt rejects an empty Groq key", async () => {
  await expect(
    runSpeechGatedStt({
      wavPath: "/tmp/speech.wav",
      env: { GROQ_API_KEY: "" },
      fetchImpl: async () => {
        throw new Error("Groq must not run without a key");
      },
      reader: {
        readFile: async () => SPEECH_WAV,
      },
      log: IGNORE_LOG,
    }),
  ).rejects.toThrow("GROQ_API_KEY is missing");
});

test("runCli writes an empty transcript for silence", async () => {
  const chunks: string[] = [];
  await runCli({
    argv: ["bun", "src/speech-gated-stt.ts", "/tmp/silent.wav"],
    env: { GROQ_API_KEY: "gsk_test" },
    fetchImpl: async () => {
      throw new Error("Groq must not run for silence");
    },
    reader: {
      readFile: async () => SILENT_WAV,
    },
    stdout: {
      write: (chunk: string) => {
        chunks.push(chunk);
        return true;
      },
    },
    log: IGNORE_LOG,
  });
  expect(chunks).toStrictEqual(["\n"]);
});

test("runCli logs a silent skip so journalctl can follow the gate", async () => {
  const logs: string[] = [];
  await runCli({
    argv: ["bun", "src/speech-gated-stt.ts", "/tmp/silent.wav"],
    env: { GROQ_API_KEY: "gsk_test" },
    fetchImpl: async () => {
      throw new Error("Groq must not run for silence");
    },
    reader: {
      readFile: async () => SILENT_WAV,
    },
    stdout: {
      write: () => true,
    },
    log: {
      error: (message: string) => {
        logs.push(message);
      },
    },
  });
  expect(logs).toStrictEqual([
    "speech-gated-stt: start wav=/tmp/silent.wav",
    "speech-gated-stt: skip silent wav=/tmp/silent.wav rms=0",
  ]);
});

test("runCli rejects a missing wav path", async () => {
  await expect(
    runCli({
      argv: ["bun", "src/speech-gated-stt.ts"],
      env: { GROQ_API_KEY: "gsk_test" },
      fetchImpl: async () => {
        throw new Error("Groq must not run");
      },
      reader: {
        readFile: async () => SILENT_WAV,
      },
      stdout: {
        write: () => true,
      },
      log: IGNORE_LOG,
    }),
  ).rejects.toThrow("usage: bun src/speech-gated-stt.ts <wav-path>");
});

test("trims leading and trailing quiet PCM", () => {
  expect(trimSpokenPcm(new Int16Array([0, 0, 10000, 10000, 0]))).toStrictEqual(
    new Int16Array([10000, 10000]),
  );
});

test("downsamples 48kHz PCM to 16kHz", () => {
  expect(downsampleTo16k(new Int16Array([1, 2, 3, 4, 5, 6]), 48000)).toStrictEqual(
    new Int16Array([1, 4]),
  );
});

test("downmixes stereo PCM to mono before Groq", () => {
  expect(downmixToMono(new Int16Array([1000, 3000, 2000, 4000]), 2)).toStrictEqual(
    new Int16Array([2000, 3000]),
  );
});

test("treats Japanese filler-only transcripts as unspoken", () => {
  expect(isFillerTranscript("えー")).toBe(true);
  expect(isFillerTranscript("えー、あの")).toBe(true);
  expect(isFillerTranscript("こんにちは")).toBe(false);
});

test("prepareSpeechWav shrinks a padded spoken clip before Groq", () => {
  const padded: Uint8Array = writePcm16MonoWav({
    samples: new Int16Array([0, 0, 10000, 10000, 10000, 10000, 0, 0]),
    sampleRate: 16000,
  });
  const prepared: Uint8Array | undefined = prepareSpeechWav(padded);
  if (prepared === undefined) {
    throw new Error("spoken clip should prepare");
  }
  expect(prepared.length).toBe(52);
});

test("drops a Groq filler transcript so the LLM turn does not start", async () => {
  const transcript: string = await transcribeSpokenWav({
    wavBytes: SPEECH_WAV,
    wavPath: "/tmp/speech.wav",
    groqApiKey: "gsk_test",
    log: IGNORE_LOG,
    fetchImpl: async () => ({
      ok: true,
      text: async () => "えー\n",
    }),
  });
  expect(transcript).toBe("");
});

test("transcribeSpokenWav throws when Groq returns an error", async () => {
  await expect(
    transcribeSpokenWav({
      wavBytes: SPEECH_WAV,
      wavPath: "/tmp/speech.wav",
      groqApiKey: "gsk_test",
      log: IGNORE_LOG,
      fetchImpl: async () => ({
        ok: false,
        text: async () => "no",
      }),
    }),
  ).rejects.toThrow("Groq speech-to-text request failed");
});
