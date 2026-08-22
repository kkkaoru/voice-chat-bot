// Runs with bun.

interface FileReaderLike {
  readFile: (path: string) => Promise<Uint8Array>;
}

interface GroqResponseLike {
  ok: boolean;
  text: () => Promise<string>;
}

interface GroqFetchInit {
  method: string;
  headers: {
    Authorization: string;
  };
  body: FormData;
}

interface GroqFetchLike {
  (url: string, init: GroqFetchInit): Promise<GroqResponseLike>;
}

interface ProcessEnvLike {
  [name: string]: string | undefined;
}

interface WriteStreamLike {
  write: (chunk: string) => boolean;
}

interface SpeechGateLog {
  error: (message: string) => void;
}

interface TranscribeSpokenWavInput {
  wavBytes: Uint8Array;
  wavPath: string;
  groqApiKey: string;
  fetchImpl: GroqFetchLike;
  log: SpeechGateLog;
}

interface RunSpeechGatedSttInput {
  wavPath: string;
  env: ProcessEnvLike;
  fetchImpl: GroqFetchLike;
  reader: FileReaderLike;
  log: SpeechGateLog;
}

interface RunCliInput {
  argv: string[];
  env: ProcessEnvLike;
  fetchImpl: GroqFetchLike;
  reader: FileReaderLike;
  stdout: WriteStreamLike;
  log: SpeechGateLog;
}

interface WavChunk {
  offset: number;
  size: number;
}

interface WritePcm16WavInput {
  samples: Int16Array;
  sampleRate: number;
}

const GROQ_TRANSCRIBE_URL: string = "https://api.groq.com/openai/v1/audio/transcriptions";
const GROQ_STT_MODEL: string = "whisper-large-v3-turbo";
const GROQ_STT_LANGUAGE: string = "ja";
const GROQ_TEMPERATURE: string = "0";
const GROQ_RESPONSE_FORMAT: string = "text";
const GROQ_KEY_NAME: string = "GROQ_API_KEY";
const EMPTY_TRANSCRIPT: string = "";
const MIN_SPEECH_RMS: number = 80;
const MIN_SPEECH_ABS: number = 80;
const TARGET_SAMPLE_RATE: number = 16000;
const RIFF_TAG: string = "RIFF";
const WAVE_TAG: string = "WAVE";
const DATA_TAG: string = "data";
const FMT_TAG: string = "fmt ";
const PCM_BYTES_PER_SAMPLE: number = 2;
const WAV_HEADER_MIN: number = 12;
const WAV_HEADER_SIZE: number = 44;
const WAV_FMT_SIZE: number = 16;
const CHUNK_HEADER_SIZE: number = 8;
const FIRST_CHUNK_OFFSET: number = 12;
const FMT_CHANNELS_OFFSET: number = 2;
const FMT_SAMPLE_RATE_OFFSET: number = 4;
const MONO_CHANNELS: number = 1;
const HTTP_POST: string = "POST";
const SPEECH_GATE_LOG_PREFIX: string = "speech-gated-stt:";
const FILLER_MARKS: RegExp = /[\s、。！？,.!?]/g;
const FILLER_PHRASES: string[] = [
  "えっと",
  "えーと",
  "うーん",
  "あー",
  "えー",
  "あの",
  "うん",
  "んー",
  "はぁ",
];

export type { FileReaderLike, GroqFetchLike, ProcessEnvLike, RunSpeechGatedSttInput };

export function pcm16Rms(samples: Int16Array): number {
  return samples.length === 0
    ? 0
    : Math.sqrt(
        samples.reduce((sum: number, sample: number) => sum + sample * sample, 0) / samples.length,
      );
}

export function hasSpokenAudio(samples: Int16Array): boolean {
  return pcm16Rms(samples) >= MIN_SPEECH_RMS;
}

export function trimSpokenPcm(samples: Int16Array): Int16Array {
  const listed: number[] = Array.from(samples);
  const start: number = listed.findIndex((sample: number) => Math.abs(sample) >= MIN_SPEECH_ABS);
  const end: number = listed.findLastIndex((sample: number) => Math.abs(sample) >= MIN_SPEECH_ABS);
  return start === -1 || end === -1
    ? new Int16Array()
    : Int16Array.from(listed.slice(start, end + 1));
}

export function downmixToMono(samples: Int16Array, channels: number): Int16Array {
  return channels <= MONO_CHANNELS
    ? samples
    : Int16Array.from({ length: Math.floor(samples.length / channels) }, (_unused, index) => {
        const start: number = index * channels;
        const frame: number[] = Array.from(
          { length: channels },
          (_channelUnused, channel) => samples[start + channel] ?? 0,
        );
        return Math.round(
          frame.reduce((sum: number, sample: number) => sum + sample, 0) / channels,
        );
      });
}

export function downsampleTo16k(samples: Int16Array, sampleRate: number): Int16Array {
  return sampleRate <= TARGET_SAMPLE_RATE || sampleRate % TARGET_SAMPLE_RATE !== 0
    ? samples
    : Int16Array.from(
        { length: Math.floor(samples.length / (sampleRate / TARGET_SAMPLE_RATE)) },
        (_unused: undefined, index: number) =>
          samples[index * (sampleRate / TARGET_SAMPLE_RATE)] ?? 0,
      );
}

export function isFillerTranscript(text: string): boolean {
  return (
    FILLER_PHRASES.reduce(
      (acc: string, phrase: string) => acc.split(phrase).join(""),
      text.replace(FILLER_MARKS, ""),
    ).length === 0
  );
}

export function writePcm16MonoWav(input: WritePcm16WavInput): Uint8Array {
  const dataBytes: number = input.samples.length * PCM_BYTES_PER_SAMPLE;
  const bytes: Uint8Array = new Uint8Array(WAV_HEADER_SIZE + dataBytes);
  const view: DataView = new DataView(bytes.buffer);
  bytes.set([82, 73, 70, 70], 0);
  view.setUint32(4, 36 + dataBytes, true);
  bytes.set([87, 65, 86, 69, 102, 109, 116, 32], 8);
  view.setUint32(16, WAV_FMT_SIZE, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, input.sampleRate, true);
  view.setUint32(28, input.sampleRate * PCM_BYTES_PER_SAMPLE, true);
  view.setUint16(32, PCM_BYTES_PER_SAMPLE, true);
  view.setUint16(34, 16, true);
  bytes.set([100, 97, 116, 97], 36);
  view.setUint32(40, dataBytes, true);
  new Int16Array(bytes.buffer, WAV_HEADER_SIZE, input.samples.length).set(input.samples);
  return bytes;
}

export function readWavSampleRate(bytes: Uint8Array): number {
  const fmt: WavChunk | undefined = findChunk(bytes, FMT_TAG, FIRST_CHUNK_OFFSET);
  return fmt === undefined
    ? TARGET_SAMPLE_RATE
    : new DataView(
        bytes.buffer,
        bytes.byteOffset + fmt.offset + FMT_SAMPLE_RATE_OFFSET,
        4,
      ).getUint32(0, true);
}

export function readWavChannels(bytes: Uint8Array): number {
  const fmt: WavChunk | undefined = findChunk(bytes, FMT_TAG, FIRST_CHUNK_OFFSET);
  return fmt === undefined
    ? MONO_CHANNELS
    : new DataView(bytes.buffer, bytes.byteOffset + fmt.offset + FMT_CHANNELS_OFFSET, 2).getUint16(
        0,
        true,
      );
}

export function readWavPcm16(bytes: Uint8Array): Int16Array {
  if (bytes.length < WAV_HEADER_MIN) {
    return new Int16Array();
  }
  if (asciiAt(bytes, 0, 4) !== RIFF_TAG || asciiAt(bytes, 8, 4) !== WAVE_TAG) {
    return new Int16Array();
  }
  const data: WavChunk | undefined = findChunk(bytes, DATA_TAG, FIRST_CHUNK_OFFSET);
  if (data === undefined || data.size < PCM_BYTES_PER_SAMPLE) {
    return new Int16Array();
  }
  const evenSize: number = data.size - (data.size % PCM_BYTES_PER_SAMPLE);
  return new Int16Array(
    bytes.buffer,
    bytes.byteOffset + data.offset,
    evenSize / PCM_BYTES_PER_SAMPLE,
  );
}

export function prepareSpeechWav(bytes: Uint8Array): Uint8Array | undefined {
  const samples: Int16Array = downmixToMono(readWavPcm16(bytes), readWavChannels(bytes));
  if (!hasSpokenAudio(samples)) {
    return undefined;
  }
  const trimmed: Int16Array = trimSpokenPcm(samples);
  if (trimmed.length === 0) {
    return undefined;
  }
  const sampleRate: number = readWavSampleRate(bytes);
  const compact: Int16Array = downsampleTo16k(trimmed, sampleRate);
  return compact.length === 0
    ? undefined
    : writePcm16MonoWav({
        samples: compact,
        sampleRate:
          sampleRate > TARGET_SAMPLE_RATE && sampleRate % TARGET_SAMPLE_RATE === 0
            ? TARGET_SAMPLE_RATE
            : sampleRate,
      });
}

export async function transcribeSpokenWav(input: TranscribeSpokenWavInput): Promise<string> {
  const samples: Int16Array = readWavPcm16(input.wavBytes);
  const rms: number = Math.round(pcm16Rms(samples));
  const prepared: Uint8Array | undefined = prepareSpeechWav(input.wavBytes);
  if (prepared === undefined) {
    input.log.error(`${SPEECH_GATE_LOG_PREFIX} skip silent wav=${input.wavPath} rms=${rms}`);
    return EMPTY_TRANSCRIPT;
  }
  input.log.error(
    `${SPEECH_GATE_LOG_PREFIX} groq wav=${input.wavPath} rms=${rms} bytes=${prepared.length}`,
  );
  const form: FormData = new FormData();
  const wavBuffer: ArrayBuffer = new ArrayBuffer(prepared.byteLength);
  new Uint8Array(wavBuffer).set(prepared);
  form.append("file", new File([wavBuffer], "speech.wav", { type: "audio/wav" }));
  form.append("model", GROQ_STT_MODEL);
  form.append("language", GROQ_STT_LANGUAGE);
  form.append("temperature", GROQ_TEMPERATURE);
  form.append("response_format", GROQ_RESPONSE_FORMAT);
  const response: GroqResponseLike = await input.fetchImpl(GROQ_TRANSCRIBE_URL, {
    method: HTTP_POST,
    headers: {
      Authorization: `Bearer ${input.groqApiKey}`,
    },
    body: form,
  });
  if (!response.ok) {
    input.log.error(`${SPEECH_GATE_LOG_PREFIX} groq failed wav=${input.wavPath}`);
    throw new Error("Groq speech-to-text request failed");
  }
  const transcript: string = (await response.text()).trim();
  if (isFillerTranscript(transcript)) {
    input.log.error(`${SPEECH_GATE_LOG_PREFIX} skip filler wav=${input.wavPath}`);
    return EMPTY_TRANSCRIPT;
  }
  input.log.error(
    `${SPEECH_GATE_LOG_PREFIX} transcript wav=${input.wavPath} chars=${transcript.length}`,
  );
  return transcript;
}

export async function runSpeechGatedStt(input: RunSpeechGatedSttInput): Promise<string> {
  const groqApiKey: string | undefined = input.env[GROQ_KEY_NAME];
  if (groqApiKey === undefined || groqApiKey.length === 0) {
    input.log.error(`${SPEECH_GATE_LOG_PREFIX} missing GROQ_API_KEY wav=${input.wavPath}`);
    throw new Error("GROQ_API_KEY is missing");
  }
  return transcribeSpokenWav({
    wavBytes: await input.reader.readFile(input.wavPath),
    wavPath: input.wavPath,
    groqApiKey,
    fetchImpl: input.fetchImpl,
    log: input.log,
  });
}

export async function runCli(input: RunCliInput): Promise<void> {
  const wavPath: string | undefined = input.argv[2];
  if (wavPath === undefined) {
    input.log.error(`${SPEECH_GATE_LOG_PREFIX} missing wav path`);
    throw new Error("usage: bun src/speech-gated-stt.ts <wav-path>");
  }
  input.log.error(`${SPEECH_GATE_LOG_PREFIX} start wav=${wavPath}`);
  const transcript: string = await runSpeechGatedStt({
    wavPath,
    env: input.env,
    fetchImpl: input.fetchImpl,
    reader: input.reader,
    log: input.log,
  });
  input.stdout.write(`${transcript}\n`);
}

function asciiAt(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.slice(offset, offset + length));
}

function findChunk(bytes: Uint8Array, tag: string, offset: number): WavChunk | undefined {
  if (offset + CHUNK_HEADER_SIZE > bytes.length) {
    return undefined;
  }
  const size: number = new DataView(bytes.buffer, bytes.byteOffset + offset + 4, 4).getUint32(
    0,
    true,
  );
  return asciiAt(bytes, offset, 4) === tag
    ? { offset: offset + CHUNK_HEADER_SIZE, size }
    : findChunk(bytes, tag, offset + CHUNK_HEADER_SIZE + size + (size % 2));
}

if (import.meta.main) {
  await runCli({
    argv: process.argv,
    env: process.env,
    fetchImpl: (url: string, init: GroqFetchInit) => fetch(url, init),
    reader: {
      readFile: async (path: string) => new Uint8Array(await Bun.file(path).bytes()),
    },
    stdout: process.stdout,
    log: console,
  });
}
