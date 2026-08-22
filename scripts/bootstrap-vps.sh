#!/bin/sh
set -eu

REPO_ROOT=/opt/voice-chat-bot
OPENCLAW_HOME=/home/openclaw
WORKSPACE_PREFIX=${OPENCLAW_HOME}/.openclaw/workspace
SERVICE_SRC=${REPO_ROOT}/deploy/openclaw-gateway.service

wait_for_dpkg() {
  i=1
  while [ "${i}" -le 60 ]; do
    if ! fuser /var/lib/dpkg/lock-frontend >/dev/null 2>&1 \
      && ! fuser /var/lib/dpkg/lock >/dev/null 2>&1 \
      && ! fuser /var/lib/apt/lists/lock >/dev/null 2>&1 \
      && ! fuser /var/cache/apt/archives/lock >/dev/null 2>&1; then
      echo "dpkg_free i=${i}"
      return 0
    fi
    echo "dpkg_busy i=${i}"
    i=$((i + 1))
    sleep 10
  done
  echo "dpkg lock still held" >&2
  return 1
}

export DEBIAN_FRONTEND=noninteractive
wait_for_dpkg
apt-get update -y
apt-get install -y ca-certificates curl git gnupg python3 build-essential ffmpeg unzip

if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash
  wait_for_dpkg
  apt-get install -y nodejs
fi

node -v
npm -v

if ! command -v bun >/dev/null 2>&1; then
  curl -fsSL https://bun.sh/install | bash
  if [ -x /root/.bun/bin/bun ]; then
    install -m 0755 /root/.bun/bin/bun /usr/local/bin/bun
  fi
fi
bun --version

id openclaw >/dev/null 2>&1 || useradd --system --create-home --home-dir "${OPENCLAW_HOME}" --shell /usr/sbin/nologin openclaw
install -d -m 0755 /var/tmp/openclaw-compile-cache
chown openclaw:openclaw /var/tmp/openclaw-compile-cache

npm install -g openclaw@2026.7.2-beta.7 --allow-scripts openclaw
if [ -L /usr/bin/openclaw ]; then
  target=$(readlink /usr/bin/openclaw)
  if [ "${target}" = /usr/bin/openclaw ] || [ "${target}" = openclaw ]; then
    rm -f /usr/bin/openclaw
  fi
fi
if [ ! -e /usr/bin/openclaw ] && [ -x /usr/lib/node_modules/openclaw/openclaw.mjs ]; then
  ln -sfn /usr/lib/node_modules/openclaw/openclaw.mjs /usr/bin/openclaw
fi
command -v openclaw
openclaw --version
sudo -u openclaw -H openclaw plugins install @openclaw/groq-provider || true
sudo -u openclaw -H openclaw plugins install @openclaw/fish-audio-speech@2026.7.2-beta.7 || true

install -d -m 0755 "${REPO_ROOT}"
cd "${REPO_ROOT}"
if [ ! -f .env ]; then
  printf 'OPENCLAW_WORKSPACE_PREFIX=%s\n' "${WORKSPACE_PREFIX}" > .env
fi
if ! grep -q '^OPENCLAW_WORKSPACE_PREFIX=' .env; then
  printf 'OPENCLAW_WORKSPACE_PREFIX=%s\n' "${WORKSPACE_PREFIX}" >> .env
fi
chown root:openclaw .env
chmod 640 .env

bun install --frozen-lockfile
OPENCLAW_WORKSPACE_PREFIX=${WORKSPACE_PREFIX} bun src/main.ts prepare
bun src/patch-discord-stt-tts-barge-in.ts /home/openclaw/.openclaw/npm
bun src/patch-discord-stt-tts-barge-in.ts /usr/lib/node_modules/openclaw

install -d -m 0755 "${WORKSPACE_PREFIX}"
cp -a config/bots/hana "${WORKSPACE_PREFIX}/"
cp -a config/bots/sora "${WORKSPACE_PREFIX}/"
install -d -m 0755 "${OPENCLAW_HOME}/.openclaw"
cp deploy/runtime/openclaw.json "${OPENCLAW_HOME}/.openclaw/openclaw.json"
chown -R openclaw:openclaw "${OPENCLAW_HOME}"

if [ -f "${SERVICE_SRC}" ]; then
  install -m 0644 "${SERVICE_SRC}" /etc/systemd/system/openclaw-gateway.service
  install -m 0644 "${REPO_ROOT}/deploy/openclaw-voice-join-brief.service" /etc/systemd/system/openclaw-voice-join-brief.service
  systemctl daemon-reload
  systemctl enable openclaw-gateway.service
  systemctl enable openclaw-voice-join-brief.service
  systemctl restart openclaw-gateway.service
  systemctl restart openclaw-voice-join-brief.service
  systemctl --no-pager --full status openclaw-gateway.service
fi

echo "native openclaw bootstrap complete"
