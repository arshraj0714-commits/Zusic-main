/**
 * Voice State Update Event
 * Used for:
 *  - Auto-cleanup when bot is alone in voice channel
 *  - Auto-cleanup when bot is disconnected externally
 */
const { logger } = require('../utils/logger');

module.exports = {
  name: 'voiceStateUpdate',
  async execute(oldState, newState, client) {
    client = client || oldState?.client || newState?.client;

    // --- Case 1: The bot itself was disconnected ---
    const botId = client.user.id;
    if (oldState?.id === botId && oldState?.channelId && !newState?.channelId) {
      // Bot was kicked from voice channel
      logger.info(`[${oldState.guild.id}] Bot was disconnected from voice`);
      await client.playerManager.destroy(oldState.guild.id);
      return;
    }

    // --- Case 2: Bot moved between channels (rare) ---
    if (oldState?.id === botId && newState?.id === botId && oldState.channelId !== newState.channelId) {
      logger.info(`[${oldState.guild.id}] Bot moved from ${oldState.channelId} to ${newState.channelId}`);
    }

    // --- Case 3: Auto-leave if bot is alone in voice channel ---
    const guild = newState?.guild || oldState?.guild;
    if (!guild) return;
    const player = client.playerManager.getExisting(guild.id);
    if (!player) return;

    const botVoiceState = guild.members.me?.voice;
    if (!botVoiceState?.channelId) return;

    const channel = guild.channels.cache.get(botVoiceState.channelId);
    if (!channel) return;

    const humans = channel.members.filter((m) => !m.user.bot);
    if (humans.size === 0) {
      // Bot is alone; wait 30s before leaving to avoid flapping
      if (player._aloneTimer) clearTimeout(player._aloneTimer);
      player._aloneTimer = setTimeout(async () => {
        const stillAlone = channel.members.filter((m) => !m.user.bot).size === 0;
        if (stillAlone) {
          logger.info(`[${guild.id}] Bot is alone, leaving voice channel`);
          await client.playerManager.destroy(guild.id);
        }
        player._aloneTimer = null;
      }, 30_000);
    } else if (player._aloneTimer) {
      clearTimeout(player._aloneTimer);
      player._aloneTimer = null;
    }
  },
};
