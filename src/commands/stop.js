/**
 * /stop
 * Stops playback, clears the queue, and leaves the voice channel.
 */
const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Stop playback and clear the queue'),
  async execute(interaction, client) {
    const player = client.playerManager.getExisting(interaction.guildId);
    if (!player) {
      return interaction.reply({ embeds: [errorEmbed('Nothing is playing right now.')], ephemeral: true });
    }
    await player.stop();
    return interaction.reply({ embeds: [successEmbed('Playback stopped and queue cleared. 👋')] });
  },
};
