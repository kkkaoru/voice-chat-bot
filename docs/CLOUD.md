# Production host: cloud only

Personal machines are **banned from production**: this Mac, a home mini PC,
a leftover laptop, a Pi, or a NAS. Those stay local-dev only.

Oracle Cloud signup was rejected. Hourly-only products are a bad fit for
leave-it-on. Prices below are **tax-included monthly equivalents for 24/7**.
Yen for USD uses ≈¥150.

**RAM:** 2GB is the *floor* for **OpenClaw only** (API STT/TTS, no local
Whisper). OS + Docker + the 1.7GB OpenClaw image leave little headroom;
expect swap if two bots speak at once. **4GB** if you run Hermes as well,
or local Whisper. Hermes' image alone is **3.9GB on disk**. Indigo 2GB's
**40GB disk** is also tight after Docker + logs.

## Recommendation

**WebARENA Indigo Linux 4GB** (NTTPC, Tokyo) — leave it running.

Setup is done in-repo / over SSH, so a one-click Docker image (シンVPS) does
not lower *ongoing* cost. Indigo wins operations: 80GB disk, 4 vCPU, cancel or
rebuild any day, OpenStack-style API + `deploy/cloud-init.yaml`. Shin’s
3-month prepaid lock and 50GB disk add later toil (disk-full, cannot shrink).

| Item | Choice |
| --- | --- |
| Plan | 2 vCPU / 2GB / 40GB SSD |
| Monthly | **¥814 cap** |
| Disk | Tight. OpenClaw only |
| Both stacks | Indigo **4GB** — **¥1,630/month**, 80GB |
| Signup | Card, ¥500 coupon, no minimum term |
| Catch | Stopped instances still bill. 100Mbps on 2GB |

Firewall: SSH from your IP only. Do not publish 18789 / 8642 / 8643.

Runner-up (Tokyo node): **Vultr Cloud Compute 2GB Tokyo ≈¥1,500** ($10 + JP 10% tax ≈¥1,650).

### Indigo 2GB vs Vultr Tokyo 2GB

| | WebARENA Indigo 2GB | Vultr Cloud Compute 2GB Tokyo |
| --- | --- | --- |
| Monthly leave-on | **¥814 cap** | **$10 ≈ ¥1,500–1,650** |
| vCPU | **2** | 1 |
| RAM | 2GB | 2GB |
| Disk | 40GB SSD (tight) | **55GB SSD** |
| NIC | **100Mbps** shared | **1Gbps**, 2TB transfer |
| Region | Tokyo | Tokyo (HND) |
| Voice geo | same (Japan) | same (Japan) |
| Billing | hourly + monthly cap; **stopped still bills** | hourly, monthly cap; typical leave-on = list price |
| Support | no phone/chat/mail | email |
| Pay | JP card + SMS | card / JCB / PayPal; JP consumption tax |
| SLA | none | none on this tier |
| Both stacks | buy **4GB ¥1,630** (80GB, 500Mbps) | buy **4GB $20 ≈ ¥3,000** |

**Containers:** Shin VPS is easier to start — official Ubuntu 24.04 **Docker /
Coolify / Dokku** app images and a browser reinstall. Indigo is Ubuntu only;
install Docker yourself (or `deploy/cloud-init.yaml`). After Docker exists,
this repo is the same `docker compose` on both.

Discord voice uses little bandwidth; 100Mbps is enough. The gap is **price and disk**, not ping.
Indigo 40GB is enough for OpenClaw alone if you prune images. Vultr is the
safer 2GB disk and nicer panel. For both stacks, Indigo 4GB is cheaper than
Vultr 4GB.

Hetzner CX22 (≈¥700, 4GB) is **not** a runner-up for this bot. The box is
fast enough (2 shared vCPU / 4GB), but it only exists in the EU/US. Japan
→ Falkenstein is typically **220–280 ms**. Discord voice UDP for a JP room
would add that on the bot path, so replies feel late. Use Hetzner only if
the humans are in Europe.

## All cloud options (monthly, 24/7)

### Japan — VPS / IaaS

| Host | Monthly | Spec | Notes |
| --- | ---: | --- | --- |
| **WebARENA Indigo 2GB** | **¥814** | 2vCPU / 2GB / 40GB | Best JP leave-it-on price (monthly cap) |
| **WebARENA Indigo 4GB** | **¥1,630** | 4vCPU / 4GB / 80GB | Both stacks |
| シンVPS 大容量メモリ 4GB | ¥1,300 (3-month min prepaid) | 3c / 4GB / 50GB | Cheaper than Indigo 4GB if you stay ≥3 months. No scale-down. Confirm Sept 2026 price change |
| シンVPS 2GB | ¥750 | 2c / 2GB / 50GB | 3-month min, prepaid |
| ConoHa 2GB まとめトク | ¥1,259 renew (campaign first month lower) | 3c / 2GB / 100GB | Monthly prepaid. Do not use hourly |
| ConoHa 4GB まとめトク | ¥2,189 renew | 4c / 4GB / 100GB | Both stacks |
| さくらのVPS 2G 石狩 | ¥1,738 (¥1,594 annual) | 3c / 2GB / 100GB | 2-week trial, 3-month min |
| さくらのVPS 4G 石狩 | ¥3,520 (¥3,227 annual) | 4c / 4GB / 200GB | Both stacks |
| お名前.com VPS 2GB | ¥1,446 | 3c / 2GB / 200GB | Large disk |
| Xserver VPS 2GB | ~¥1,496 renew | 3c / 2GB NVMe | New 2GB signups paused (2026-08) |
| Xserver VPS 4GB | ~¥2,200 renew | 4c / 4GB | If 2GB is closed |
| カゴヤ CLOUD VPS | ¥550+ at 1GB | 1GB floor is common | Skip 1GB; check 2GB before buying |
| さくらのクラウド | usually > VPS | IaaS, hourly/daily | More knobs, not cheaper |
| ニフクラ (FJcloud-V) | thousands of yen | e2-small2 class | Enterprise pricing |
| IDCF クラウド | thousands of yen | IaaS | Enterprise |
| IIJ GIO P2 | min 10 VMs | Private cloud | Not for one bot |
| AWS Lightsail 2GB Tokyo | ≈¥1,500 ($10) | 2GB | Simplest hyperscaler |
| AWS Lightsail 4GB Tokyo | ≈¥3,000 ($20) | 4GB | |
| AWS t4g.small Tokyo | ≈¥1,800–2,200 + EBS | 2vCPU / 2GB ARM | Easy to overspend on disk/transfer |
| AWS t4g.medium Tokyo | ≈¥3,500–4,500 + EBS | 2vCPU / 4GB | Both stacks |
| GCP e2-small asia-northeast1 | ≈¥2,400 | 2GB | e2-micro 1GB is too small |
| Azure B2s Japan East | ≈¥3,000+ | 2GB-class | More expensive than Lightsail |
| Vultr Cloud Compute 2GB Tokyo | ≈¥1,500 ($10) | 1vCPU / 2GB / 55GB | Tokyo NRT |
| Vultr Cloud Compute 4GB Tokyo | ≈¥3,000 ($20) | 2vCPU / 4GB | |
| Linode / Akamai 2GB Tokyo | ≈¥1,800 ($12) | 1vCPU / 2GB | Tokyo available |
| DigitalOcean Basic 2GB | ≈¥1,800 ($12) | 1vCPU / 2GB | Check if SGP/not NRT |

### Outside Japan — VPS / IaaS

| Host | Monthly | Spec | Notes |
| --- | ---: | --- | --- |
| Hetzner CX22 | ≈¥700 (€4.35 + VAT) | 2vCPU / 4GB | Cheap and CPU-fine. **EU only — too far for JP Discord voice** |
| Hetzner CX32 | ≈¥1,000 | 4vCPU / 8GB | Overkill |
| OVHcloud VPS-1 | ≈¥700 ($4.54) | 2vCore / **4GB** | EU/CA. Confirm region |
| Scaleway DEV1-S | ≈¥600–800 | 2GB class | Paris/Amsterdam |
| Contabo VPS S | ≈¥800–1,200 | often 4GB+ | Crowded nodes; fine for a bot |
| Netcup VPS | ≈¥500–900 | auction pricing | DE |
| Kamatera | custom | Tokyo option | Pricier, hourly+monthly |
| IBM Cloud | high | — | Skip |
| Alibaba / Tencent / Huawei Cloud | varies | Tokyo/Shanghai | Extra account friction |

### Hyperscaler-shaped but not a raw VM

| Host | Monthly | Why it is or is not a candidate |
| --- | ---: | --- |
| AWS ECS/Fargate | high | Possible but costlier than Lightsail |
| GCP Compute + MIG | high | Same as a VM plus extras |
| Azure Container Instances | high | No cheap always-on UDP story |
| Cloudflare Workers / Containers | n/a | **No Discord voice UDP** |
| Fly.io shared-cpu | $5–20+ | Can run Docker; voice UDP is painful; easy to hit $20 |
| Railway | $5+ usage | Sleeps or bills more if always-on |
| Render | $7+ | Same |
| Google Cloud Run / AWS Lambda | n/a | No long-lived Discord gateway + voice UDP |

### Bare metal / dedicated (cloud-provider, not home)

| Host | Monthly | Notes |
| --- | ---: | --- |
| Hetzner Auction / AX | ¥2,000+ | Overkill |
| OVH Rise / Scale | ¥3,000+ | Overkill |
| Vultr Bare Metal Tokyo | $120+ | Overkill |
| さくらの専用サーバ | ¥5,000+ | Overkill |
| JP colo / housing | ¥5,000+ | Overkill |

## Banned from production

- This Mac, any home PC, mini PC, Pi, NAS, or “leave it on my desk”
- Oracle Cloud (signup already rejected)
- ConoHa **hourly** (and any pure hourly product without a hard monthly cap)
- 512MB / 1GB plans
- Shared レンタルサーバー
- Serverless as the voice host

## After you have a cloud VM

```sh
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 git
git clone <this-repo>
cp .env.example .env
# paste tokens + fill config/fleet.json allowlist
./scripts/start-openclaw.sh
```

`deploy/cloud-init.yaml` installs Docker if the panel accepts user-data.
It does not create the account.
