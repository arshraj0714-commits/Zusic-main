/**
 * /resume
 * Resumes playback if paused.
 */
const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('resume')
    .setDescription('Resume playback if paused'),
  async execute(interaction, client) {
    const player = client.playerManager.getExisting(interaction.guildId);
    if (!player || !player.current) {
      return interaction.reply({ embeds: [errorEmbed('Nothing is playing right now.')], ephemeral: true });
    }
    if (!player.paused) {
      return interaction.reply({ embeds: [errorEmbed('Playback is not paused.')], ephemeral: true });
    }
    await player.resume();
    return interaction.reply({ embeds: [successEmbed('▶️ Playback resumed.')] });
  },
};
