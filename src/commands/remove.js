/**
 * /remove <position>
 * Removes a track from the queue at the given position (1-indexed).
 */
const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('remove')
    .setDescription('Remove a track from the queue')
    .addIntegerOption((opt) =>
      opt
        .setName('position')
        .setDescription('Position of the track in the queue (1 = first)')
        .setMinValue(1)
        .setRequired(true),
    ),
  async execute(interaction, client) {
    const pos = interaction.options.getInteger('position');
    const player = client.playerManager.getExisting(interaction.guildId);
    if (!player || player.queue.length === 0) {
      return interaction.reply({ embeds: [errorEmbed('The queue is empty.')], ephemeral: true });
    }
    try {
      const removed = player.removeTrack(pos);
      return interaction.reply({ embeds: [successEmbed(`🗑️ Removed **${removed.info.title}** from position #${pos}.`)] });
    } catch (err) {
      return interaction.reply({ embeds: [errorEmbed(err.message)], ephemeral: true });
    }
  },
};
