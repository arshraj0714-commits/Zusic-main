/**
 * Slash command registration script.
 *
 * Called automatically by the ready event, but can also be run manually:
 *   node src/deploy-commands.js
 */
const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { logger } = require('./utils/logger');

function collectCommands() {
  const commands = [];
  const dir = path.join(__dirname, 'commands');
  if (!fs.existsSync(dir)) return commands;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    try {
      const cmd = require(path.join(dir, file));
      if (cmd.data) commands.push(cmd.data.toJSON());
    } catch (err) {
      logger.error(`Failed to load ${file}: ${err.message}`);
    }
  }
  return commands;
}

async function registerGlobalCommands(client) {
  const commands = collectCommands();
  const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

  // Accept both GUILD_IDS and DEV_GUILD_IDS for convenience
  const devGuildIds = (process.env.GUILD_IDS || process.env.DEV_GUILD_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (devGuildIds.length > 0) {
    // Register to specific guilds (instant) for dev mode
    for (const guildId of devGuildIds) {
      try {
        await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, guildId), { body: commands });
        logger.success(`Registered ${commands.length} commands to guild ${guildId}`);
      } catch (err) {
        logger.error(`Guild command registration failed for ${guildId}: ${err.message}`);
      }
    }
    return;
  }

  // Global registration (takes up to 1 hour to propagate)
  try {
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
    logger.success(`Registered ${commands.length} commands globally`);
  } catch (err) {
    logger.error(`Global command registration failed: ${err.message}`);
  }
}

// Standalone execution
if (require.main === module) {
  require('dotenv').config();
  if (!process.env.TOKEN || !process.env.CLIENT_ID) {
    logger.error('Missing TOKEN or CLIENT_ID in .env');
    process.exit(1);
  }
  registerGlobalCommands({}).then(() => process.exit(0));
}

module.exports = { registerGlobalCommands, collectCommands };
