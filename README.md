# 🎵 Zusic — Discord Music Bot

A high-quality Discord music bot powered by **Lavalink v4**, built with **Node.js + discord.js v14** and deployable on **Railway**.

> Inspired by [bongo-devs/lavamusic](https://github.com/bongo-devs/lavamusic), rewritten for clean Railway deployment using Shoukaku as the Lavalink client.

---

## ✨ Features

- 🎶 **High-quality audio** via Lavalink v4 (YouTube, SoundCloud, Bandcamp, Twitch, Vimeo, HTTP)
- 🔊 **Slash commands** — `/play`, `/queue`, `/pause`, `/resume`, `/skip`, `/stop`, `/leave`, `/volume`, `/loop`, `/shuffle`, `/remove`, `/nowplaying`, `/help`
- 📜 **Bound text & voice channels** — restrict music commands to one text channel and one voice channel per guild via `/setchannel-music` and `/setchannel-musicplay`
- 🎛️ **Interactive now-playing embed** with Pause / Resume / Skip / Stop / Queue buttons
- 🔁 **Loop modes** — off, track, queue
- 🔀 **Queue shuffle & track removal**
- 🧠 **Per-guild config** stored in SQLite (persists across Railway restarts via mounted volume)
- 🤖 **Auto-leave** when alone in voice channel (30s grace period)
- 💾 **Crash-safe** — `unhandledRejection` handler logs and continues; Railway auto-restarts on hard crashes
- ☁️ **Railway-ready** — `nixpacks.toml` + `railway.json` for the bot, `lavalink/Dockerfile` for the Lavalink service

---

## 📁 Project Structure

```
zusic-bot/
├── src/
│   ├── index.js                  # Entry point — boots the bot
│   ├── deploy-commands.js        # Registers slash commands with Discord
│   ├── commands/
│   │   ├── setchannel-music.js   # /setchannel-music — bind text channel
│   │   ├── setchannel-musicplay.js # /setchannel-musicplay — bind voice channel
│   │   ├── play.js               # /play <query>
│   │   ├── queue.js              # /queue [query]
│   │   ├── pause.js              # /pause
│   │   ├── resume.js             # /resume
│   │   ├── skip.js               # /skip
│   │   ├── stop.js               # /stop
│   │   ├── leave.js              # /leave
│   │   ├── volume.js             # /volume <0-200>
│   │   ├── loop.js               # /loop <off|track|queue>
│   │   ├── shuffle.js            # /shuffle
│   │   ├── remove.js             # /remove <position>
│   │   ├── nowplaying.js         # /nowplaying
│   │   └── help.js               # /help
│   ├── events/
│   │   ├── ready.js              # Bot ready + slash command registration
│   │   ├── interactionCreate.js  # Routes slash commands & button clicks
│   │   ├── voiceStateUpdate.js   # Auto-leave when alone
│   │   ├── guildCreate.js        # Log when added to a new guild
│   │   └── guildDelete.js        # Cleanup when removed from a guild
│   ├── handlers/
│   │   ├── commandHandler.js     # Loads all commands from src/commands
│   │   └── eventHandler.js       # Loads all events from src/events
│   ├── services/
│   │   ├── lavalink.js           # Shoukaku wrapper (Lavalink client)
│   │   └── playerManager.js      # Queue, loop, now-playing embed lifecycle
│   ├── utils/
│   │   ├── database.js           # SQLite per-guild config
│   │   ├── embeds.js             # Reusable embed builders
│   │   └── logger.js             # Pretty console logger
│   └── structures/               # (Reserved for future class structures)
├── data/                         # SQLite DB lives here (runtime)
├── lavalink/                     # Separate Railway service for Lavalink
│   ├── Dockerfile                # Container for Lavalink on Railway
│   └── application.yml           # Lavalink config
├── .env.example                  # Copy to .env and fill in
├── .gitignore
├── nixpacks.toml                 # Railway build config for the bot
├── railway.json                  # Railway service config for the bot
├── package.json
└── README.md
```

---

## 🚀 Deployment Guide (Railway)

You will deploy **TWO Railway services** in the same Railway project:

1. **`zusic-lavalink`** — the Lavalink node (Java) — built from `lavalink/Dockerfile`
2. **`zusic-bot`** — the Node.js Discord bot — built from repo root via `nixpacks.toml`

### Step 1 — Create a Discord bot

1. Go to https://discord.com/developers/applications
2. Click **New Application** → name it `Zusic`
3. Go to **Bot** tab → **Add Bot** → copy the **token**
4. Go to **General Information** → copy the **Application ID**
5. Under **OAuth2 → URL Generator**, select:
   - Scopes: `bot`, `applications.commands`
   - Bot permissions: `Connect`, `Speak`, `Send Messages`, `Embed Links`, `Read Message History`, `Use Voice Activity`, `View Channels`
6. Open the generated URL and add Zusic to your server

### Step 2 — Deploy Lavalink on Railway

1. Create a new Railway project: https://railway.app/new
2. **New service → GitHub Repo** (or deploy from this directory if you forked it)
3. When Railway asks you to pick a root directory, choose **`lavalink/`**
4. Railway will detect `Dockerfile` and build the Lavalink image
5. Go to **Settings → Networking → Generate Domain** — you get something like `zusic-lavalink-production.up.railway.app`
6. Go to **Variables** and add:
   - `LAVALINK_PASSWORD` = a strong password of your choice, e.g. `zusic_super_secret_2026`
7. Note the **public domain** (without `https://`) and the **password** — you'll need them in Step 3

> The Lavalink container always binds to `$PORT` (auto-injected by Railway). The bot connects on port **443** over **wss://** (secure WebSocket).

### Step 3 — Deploy the Bot on Railway

1. In the same Railway project: **New service → GitHub Repo**
2. Set the **root directory** to the repo root (where `package.json` lives)
3. Railway will detect `nixpacks.toml` and build the bot
4. Go to **Variables** and add ALL of these:

   | Variable | Value |
   |---|---|
   | `TOKEN` | Your Discord bot token |
   | `CLIENT_ID` | Your Discord application ID |
   | `LAVALINK_HOST` | `zusic-lavalink-production.up.railway.app` (your Lavalink public domain, no `https://`) |
   | `LAVALINK_PORT` | `443` |
   | `LAVALINK_PASSWORD` | Same password as you set on the Lavalink service |
   | `LAVALINK_SECURE` | `true` |
   | `EMBED_COLOR` | `0x9146FF` (optional) |
   | `NODE_ENV` | `production` |

5. (Optional) Add a persistent volume mounted at `/app/data` so SQLite survives restarts:
   - **Settings → Volumes → Add Volume** → mount path: `/app/data`
6. Click **Deploy**. Watch the logs — you should see:
   ```
   [INFO] Lavalink node "zusic-lavalink" ready
   [OK]   Logged in as Zusic#1234
   [INFO] Serving 1 guild(s)
   [OK]   Registered 13 commands globally
   ```

### Step 4 — Use the bot

```
/setchannel-music channel:#music-commands
/setchannel-musicplay channel:🎧 Music Lounge
/play query:Never Gonna Give You Up
/queue query:Lo-fi hip hop
```

---

## 🛠️ Local Development

```bash
# 1. Clone
git clone <your-repo-url> zusic-bot
cd zusic-bot

# 2. Install dependencies
npm install

# 3. Configure
cp .env.example .env
# Edit .env with your bot token, client ID, and Lavalink connection info

# 4. (Optional) Register commands in dev mode
# Set DEV_GUILD_IDS=your-test-guild-id in .env for instant slash command updates
npm run register

# 5. Run the bot
npm run dev    # auto-restarts on file changes
# or
npm start
```

> **Tip:** For local dev, you can run Lavalink via Docker:
> ```bash
> docker run -d --name lavalink -p 2333:2333 \
>   -v $(pwd)/lavalink/application.yml:/opt/Lavalink/application.yml \
>   ghcr.io/lavalink-devs/lavalink:4.0.8
> ```
> Then set `LAVALINK_HOST=127.0.0.1`, `LAVALINK_PORT=2333`, `LAVALINK_SECURE=false` in `.env`.

---

## 📜 Commands Reference

| Command | Description |
|---|---|
| `/setchannel-music <channel>` | Set the text channel where music commands can be used (Manage Server required) |
| `/setchannel-musicplay <channel>` or `<channel_id>` | Set the voice channel Zusic joins to play music |
| `/play <query>` | Play a song or add it to the queue (supports URLs and search queries) |
| `/queue [query]` | Add to queue, or view the current queue if no query is provided |
| `/pause` | Pause the current track |
| `/resume` | Resume the paused track |
| `/skip` | Skip to the next track |
| `/stop` | Stop playback and clear the queue |
| `/leave` | Force the bot to leave the voice channel |
| `/volume <0-200>` | Set playback volume |
| `/loop <off\|track\|queue>` | Set loop mode |
| `/shuffle` | Shuffle the queue |
| `/remove <position>` | Remove a track from the queue at the given position |
| `/nowplaying` | Re-render the now-playing embed with controls |
| `/help` | Show all commands |

### Button Controls (on Now Playing embed)

- ⏸️ **Pause** — pauses playback
- ▶️ **Resume** — resumes playback
- ⏭️ **Skip** — skips current track
- ⏹️ **Stop** — stops and clears queue
- 📜 **Queue** — shows the current queue

---

## 🔧 Tech Stack

- **Runtime:** Node.js 20 LTS
- **Discord:** discord.js v14
- **Lavalink client:** Shoukaku v4
- **Lavalink server:** Lavalink v4 (ghcr.io/lavalink-devs/lavalink:4.0.8)
- **Database:** better-sqlite3 (per-guild config)
- **Build:** Railway Nixpacks
- **Hosting:** Railway.com

---

## ⚠️ Troubleshooting

### "No Lavalink node is available"
- Check that the Lavalink service on Railway is **running** (check its logs)
- Verify `LAVALINK_HOST`, `LAVALINK_PORT`, `LAVALINK_PASSWORD`, `LAVALINK_SECURE` match the Lavalink service
- The bot uses `wss://` (secure) when `LAVALINK_SECURE=true` and `ws://` when `false`. Railway always serves HTTPS/WSS on port 443.

### Slash commands not appearing
- Global commands can take up to 1 hour to propagate. For dev, set `DEV_GUILD_IDS=<guild-id>` in `.env` and restart the bot — commands appear instantly in those guilds.

### Bot joins voice but no audio
- Verify the Lavalink node can reach YouTube (it can on Railway by default)
- Check Lavalink logs for `Track exception` messages
- Make sure the voice channel has proper permissions (`Connect`, `Speak`) for the bot

### "Failed to install dependencies"
- `better-sqlite3` requires native compilation. The `nixpacks.toml` already installs `python3`, `make`, `g++` and `ffmpeg-full` for you. If you still hit issues, ensure your Railway service has at least 1GB of RAM during build.

### Bot restarts constantly
- Check Railway logs for the error. The bot exits on `uncaughtException` after a 1.5s delay so Railway's restart policy kicks in cleanly. Frequent restarts usually mean a bad env var or unreachable Lavalink.

---

## 📜 License

MIT — do whatever you want with this code.

## 🙏 Credits

- [Lavalink](https://github.com/lavalink-devs/Lavalink) — the audio backend
- [Shoukaku](https://github.com/Deivu/Shoukaku) — the Lavalink client
- [discord.js](https://discord.js.org/) — the Discord API wrapper
- [lavamusic](https://github.com/bongo-devs/lavamusic) — original inspiration
