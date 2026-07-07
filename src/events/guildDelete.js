/**
 * Guild Delete Event
 * Fires when the bot is removed from a guild.
 * Cleans up the guild's config and player.
 */
const { logger } = require('../utils/logger');
const { deleteGuildConfig } = require('../utils/database');

module.exports = {
  name: 'guildDelete',
  once: false,
  async execute(guild, client) {
    logger.warn(`Removed from guild: ${guild.name} (${guild.id})`);
    await client.playerManager.destroy(guild.id).catch(() => {});
    deleteGuildConfig(guild.id);
  },
};
