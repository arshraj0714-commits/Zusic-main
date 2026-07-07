/**
 * Ready Event
 * Fires when the Discord client is fully logged in.
 */
const { logger } = require('../utils/logger');
const { registerGlobalCommands } = require('../deploy-commands');

module.exports = {
  name: 'ready',
  once: true,
  async execute(client) {
    logger.success(`Logged in as ${client.user.tag}`);
    logger.info(`Serving ${client.guilds.cache.size} guild(s)`);

    // Set bot presence
    client.user.setPresence({
      activities: [{ name: '/play | Zusic', type: 2 /* LISTENING */ }],
      status: 'online',
    });

    // Register slash commands globally (idempotent)
    try {
      await registerGlobalCommands(client);
    } catch (err) {
      logger.error(`Slash command registration failed: ${err.message}`);
    }
  },
};
