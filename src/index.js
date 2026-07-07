/**
 * Zusic Discord Music Bot - Entry Point
 * Initializes the bot, loads commands & events, and connects to Discord + Lavalink.
 */

require('dotenv').config();

const { Client, GatewayIntentBits, Partials, Options } = require('discord.js');
const { logger } = require('./utils/logger');

const { ShoukakuImplementation } = require('./services/lavalink');
const { loadCommands } = require('./handlers/commandHandler');
const { loadEvents } = require('./handlers/eventHandler');
const { initDatabase } = require('./utils/database');
const { createPlayerManager } = require('./services/playerManager');

// Validate required env vars
const requiredEnv = ['TOKEN', 'CLIENT_ID', 'LAVALINK_HOST', 'LAVALINK_PASSWORD'];
for (const key of requiredEnv) {
  if (!process.env[key] || process.env[key].startsWith('your_')) {
    logger.error(`Missing or unconfigured env var: ${key}`);
    logger.error('Edit your .env file (see .env.example) and restart the bot.');
    process.exit(1);
  }
}

// Initialize SQLite DB for per-guild config
initDatabase();

// Build the Discord client
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel],
  shards: 'auto',
  // Cache sweepers to keep memory low on Railway
  makeCache: Options.cacheWithLimits({
    ...Options.DefaultMakeCacheSettings,
    ReactionManager: 0,
    GuildBanManager: 0,
    GuildInviteManager: 0,
    GuildStickerManager: 0,
    PresenceManager: 0,
    StageInstanceManager: 0,
    ThreadManager: 0,
    ThreadMemberManager: 0,
  }),
});

// --- Initialize Shoukaku (Lavalink client) ---
const LavalinkNodes = [
  {
    name: 'zusic-lavalink',
    url: `${process.env.LAVALINK_HOST}:${process.env.LAVALINK_PORT || 443}`,
    auth: process.env.LAVALINK_PASSWORD,
    secure: (process.env.LAVALINK_SECURE || 'true').toLowerCase() === 'true',
  },
];

const shoukakuOptions = {
  resume: true,
  resumeKey: 'zusic',
  resumeTimeout: 30,
  reconnectTries: Infinity,
  restTimeout: 30000,
  moveOnDisconnect: false,
  userAgent: 'Zusic/v1.0.0 (https://github.com/zusic-bot)',
  structures: {},
  nodeResolver: (nodes) => {
    const connected = [...nodes.values()].filter((n) => n.state === 1 /* CONNECTED */);
    return connected.sort((a, b) => a.penalties - b.penalties)[0];
  },
};

client.shoukaku = new ShoukakuImplementation(client, LavalinkNodes, shoukakuOptions);

// --- Initialize Player Manager ---
client.playerManager = createPlayerManager(client);

// Shoukaku events
client.shoukaku.on('ready', (node) => logger.success(`Lavalink node "${node.name}" ready`));
client.shoukaku.on('error', (node, error) => logger.error(`Lavalink error on "${node.name}": ${error?.message || error}`));
client.shoukaku.on('close', (node, code, reason) => logger.warn(`Lavalink "${node.name}" closed: code=${code} reason=${reason || 'none'}`));
client.shoukaku.on('disconnect', (node, count) => logger.warn(`Lavalink "${node.name}" disconnected ${count} times`));
client.shoukaku.on('debug', (node, info) => {
  if (process.env.NODE_ENV !== 'production') logger.debug(`[Lavalink:${node.name}] ${info}`);
});

// --- Load commands & events ---
client.commands = loadCommands(client);
loadEvents(client);

// Process-level handlers (don't crash Railway container)
process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled Rejection: ${reason}`);
});
process.on('uncaughtException', (err) => {
  logger.error(`Uncaught Exception: ${err.stack || err}`);
  // Exit so Railway's restart policy kicks in cleanly
  setTimeout(() => process.exit(1), 1500);
});
process.on('SIGTERM', () => {
  logger.warn('SIGTERM received, shutting down...');
  client.destroy();
  process.exit(0);
});
process.on('SIGINT', () => {
  logger.warn('SIGINT received, shutting down...');
  client.destroy();
  process.exit(0);
});

// Login
(async () => {
  try {
    await client.login(process.env.TOKEN);
  } catch (err) {
    logger.error(`Failed to login: ${err.message}`);
    process.exit(1);
  }
})();
