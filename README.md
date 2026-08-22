# voice-chat-bot

Discord ボイスチャンネルで複数人と複数 AI が会話する個人用ボット。

OpenClaw と Hermes Agent の **両方** を、別プロセスとしてデプロイできます。同じ Bot トークンを同時接続はできません。

## コマンド

| 人が打ちたいもの | OpenClaw | Hermes |
| --- | --- | --- |
| 入室 | `/vc join` | `/voice join` |
| 退室 | `/vc leave` | `/voice leave` |
| 状態 | `/vc status` | `/voice status` |

このリポジトリのポリシー層は `/join` `/leave` を上の native コマンドへマップします。

## 競馬イベント登録

ユーザーは Discord で次を実行できます。日付は JST の当日以降、主催は
`JRA` / `NAR` / `Banei` のいずれかが必須です。レース番号は任意で、未指定なら
その主催の全レース、指定時は複数をカンマ区切りにします。

```text
/race-event 2026-08-23 JRA
/race-event 2026-08-23 NAR 1,5,12
/race-event 2026-08-23 Banei 10,11,12
```

ボットには `register_race_events` ツールが提供されます。PC-KEIBA MCP の開催情報を
プラグイン内で処理して Discord Scheduled Event を直接作るため、大量のレース JSON を
通常会話のコンテキストへ入れません。同じイベントは再作成せずスキップします。

## 起動（トークン前でもプロセスは待ち状態で生きる）

```sh
bun install
bun src/main.ts serve
```

トークンが無い環境では `token not provided in this environment` と出して待ちます。クラッシュループにはしません。

トークンを入れたあと:

```sh
cp .env.example .env
# Discord / API キーは .env.example
./scripts/start-openclaw.sh
./scripts/start-hermes.sh
# または両方
./scripts/start-all.sh
./scripts/stop.sh
```

## ボットごとの記憶・キャラ・声

- `config/bots/hana/`
- `IDENTITY.md` / `SOUL.md` / `MEMORY.md` / `voice.json`
- `MEMORY.md` と `memory/` はボリュームとして永続化されます

許可リストは `config/fleet.json` の `allowlist`。空なら誰の発話も処理しません。

詳細: [docs/STACK.md](docs/STACK.md) / [docs/CLOUD.md](docs/CLOUD.md)

本番はクラウドのみ。運用しやすい方を選ぶと **WebARENA Indigo 4GB（月額上限 1,630円）**。セットアップはエージェントが SSH で行う。 [docs/CLOUD.md](docs/CLOUD.md)。
