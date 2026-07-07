/**
 * Guild Create Event
 * Fires when the bot joins a new guild.
 */
const { logger } = require('../utils/logger');

module.exports = {
  name: 'guildCreate',
  once: false,
  async execute(guild) {
    logger.success(`Joined guild: ${guild.name} (${guild.id}) — ${guild.memberCount} members`);
  },
};
