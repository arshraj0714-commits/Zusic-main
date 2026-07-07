/**
 * Command Loader
 * Loads all slash commands from src/commands/*.js
 */
const fs = require('fs');
const path = require('path');
const { logger } = require('../utils/logger');

function loadCommands(client) {
  const commands = new Map();
  const commandsDir = path.join(__dirname, '..', 'commands');

  if (!fs.existsSync(commandsDir)) {
    logger.warn(`Commands directory not found: ${commandsDir}`);
    return commands;
  }

  const files = fs.readdirSync(commandsDir).filter((f) => f.endsWith('.js'));
  for (const file of files) {
    try {
      const cmd = require(path.join(commandsDir, file));
      if (!cmd.data || !cmd.execute) {
        logger.warn(`Skipping ${file}: missing data or execute`);
        continue;
      }
      commands.set(cmd.data.name, cmd);
      logger.info(`Loaded command: /${cmd.data.name}`);
    } catch (err) {
      logger.error(`Failed to load ${file}: ${err.message}`);
    }
  }
  logger.success(`Loaded ${commands.size} commands`);
  return commands;
}

module.exports = { loadCommands };
