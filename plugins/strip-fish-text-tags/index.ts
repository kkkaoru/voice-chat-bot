import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { rewriteTextWithoutFishTags } from "../../src/strip-fish-emotion-tags.ts";

export default definePluginEntry({
  id: "strip-fish-text-tags",
  name: "Strip Fish emotion tags from Discord text",
  register(api) {
    api.on("message_sending", (event) => rewriteTextWithoutFishTags(event));
  },
});
