import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { buildFishRealtimeVoiceProvider } from "../../src/fish-realtime-voice.ts";

interface RealtimeVoicePluginApi {
  registerRealtimeVoiceProvider?: (provider: unknown) => void;
}

export default definePluginEntry({
  id: "fish-realtime-voice",
  name: "Fish Audio realtime STT and TTS for Discord voice",
  register(api: RealtimeVoicePluginApi) {
    if (api.registerRealtimeVoiceProvider === undefined) {
      console.error("Fish realtime voice: registerRealtimeVoiceProvider is unavailable");
      return;
    }
    api.registerRealtimeVoiceProvider(buildFishRealtimeVoiceProvider());
  },
});
