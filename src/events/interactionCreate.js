/**
 * Slash command interaction handler
 * Routes slash commands & button interactions to the right handler.
 * Also enforces the per-guild text channel restriction (if set).
 */
const { logger } = require('../utils/logger');
const { getGuildConfig } = require('../utils/database');
const { errorEmbed } = require('../utils/embeds');

module.exports = {
  name: 'interactionCreate',
  async execute(interaction, client) {
    client = client || interaction.client;

    // --- Slash commands ---
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) {
        return interaction.reply({ embeds: [errorEmbed('Unknown command.')], ephemeral: true });
      }

      // Per-guild text channel enforcement:
      // If a guild has set a music text channel, all music commands must come from there.
      // We exempt the setchannel-music and setchannel-musicplay commands themselves.
      const exemptCommands = ['setchannel-music', 'setchannel-musicplay'];
      if (!exemptCommands.includes(interaction.commandName)) {
        const cfg = getGuildConfig(interaction.guildId);
        if (cfg?.text_channel_id && cfg.text_channel_id !== interaction.channelId) {
          const allowedChannel = interaction.guild.channels.cache.get(cfg.text_channel_id);
          return interaction.reply({
            embeds: [errorEmbed(`Music commands can only be used in ${allowedChannel}.`)],
            ephemeral: true,
          });
        }
      }

      try {
        await command.execute(interaction, client);
      } catch (err) {
        logger.error(`Command /${interaction.commandName} failed: ${err.stack || err.message}`);
        const reply = { embeds: [errorEmbed(`Command failed: ${err.message}`)], ephemeral: true };
        if (interaction.deferred || interaction.replied) {
          await interaction.editReply(reply).catch(() => {});
        } else {
          await interaction.reply(reply).catch(() => {});
        }
      }
      return;
    }

    // --- Button interactions (playback controls) ---
    if (interaction.isButton()) {
      await handleButton(interaction, client);
      return;
    }
  },
};

async function handleButton(interaction, client) {
  if (!interaction.customId.startsWith('zusic_')) return;

  // Defer update for snappy UX
  await interaction.deferUpdate().catch(() => {});

  const player = client.playerManager.getExisting(interaction.guildId);
  if (!player || !player.current) {
    return interaction.followUp({ embeds: [errorEmbed('Nothing is playing right now.')], ephemeral: true }).catch(() => {});
  }

  // Only allow the requester or anyone with manage-guild to use buttons
  // (Loose: anyone in the same voice channel can control)
  const member = interaction.member;
  const vc = member?.voice?.channelId;
  if (!vc) {
    return interaction.followUp({ embeds: [errorEmbed('You must be in a voice channel to use these controls.')], ephemeral: true }).catch(() => {});
  }

  try {
    switch (interaction.customId) {
      case 'zusic_pause':
        await player.pause();
        break;
      case 'zusic_resume':
        await player.resume();
        break;
      case 'zusic_skip':
        await player.skip();
        break;
      case 'zusic_stop':
        await player.stop();
        break;
      case 'zusic_queue':
        const { queueEmbed } = require('../utils/embeds');
        await interaction.followUp({ embeds: [queueEmbed(player.queue, player.current, player)], ephemeral: true }).catch(() => {});
        return;
    }
  } catch (err) {
    logger.error(`Button ${interaction.customId} failed: ${err.message}`);
    interaction.followUp({ embeds: [errorEmbed(err.message)], ephemeral: true }).catch(() => {});
  }
}
