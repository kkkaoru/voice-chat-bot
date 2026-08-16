# Stack choice

Both stacks are first-class. This repo deploys them as separate processes so you can run OpenClaw, Hermes, or both.

## What Hermes can do

Hermes Agent **does** join Discord voice channels. Official commands:

- `/voice join` (also `/voice channel`) — join the voice channel you are in
- `/voice leave` — leave
- `/voice status` — show the connected channel

After join it listens per speaker, transcribes (local Whisper / Groq / OpenAI), runs the agent, and speaks TTS back. `DISCORD_ALLOWED_USERS` fail-closes inbound audio. Edge TTS and local Whisper can run with no STT/TTS API key.

## Why OpenClaw is still the better multi-bot host

OpenClaw runs **multiple Discord App accounts in one gateway**, with per-agent workspaces (`IDENTITY.md` / `SOUL.md` / `MEMORY.md`) and native `/vc join|leave|status`. Multi-human rooms get wake-name gating. One process, two (or more) bot identities.

Hermes treats extra Discord Apps as **separate profiles/containers**. Official Discord docs mark bot-to-bot / multi-profile auto-reply as unsupported (`DISCORD_ALLOW_BOTS=none`). That is fine: this repo gives Hermes one container per bot (`hermes-hana`, `hermes-sora`) instead of one process.

## How this repo uses both

| Need | Use |
| --- | --- |
| Two personas in one process | OpenClaw (`/vc join`) |
| Free local STT + Edge TTS | Hermes (`/voice join`) |
| Both in the same VC | Four Discord Apps (two per stack). Same token cannot login twice. |

This repo maps `/join` and `/leave` onto each stack's native command. Do not reuse a token across stacks at the same time.
