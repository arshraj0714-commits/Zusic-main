/**
 * /pause
 * Pauses the current track.
 */
const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pause')
    .setDescription('Pause the current track'),
  async execute(interaction, client) {
    const player = client.playerManager.getExisting(interaction.guildId);
    if (!player || !player.current) {
      return interaction.reply({ embeds: [errorEmbed('Nothing is playing right now.')], ephemeral: true });
    }
    if (player.paused) {
      return interaction.reply({ embeds: [errorEmbed('Playback is already paused. Use `/resume` to continue.')], ephemeral: true });
    }
    await player.pause();
    return interaction.reply({ embeds: [successEmbed('⏸️ Playback paused.')] });
  },
};
