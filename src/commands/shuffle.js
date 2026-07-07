/**
 * /shuffle
 * Shuffles the current queue.
 */
const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('shuffle')
    .setDescription('Shuffle the current queue'),
  async execute(interaction, client) {
    const player = client.playerManager.getExisting(interaction.guildId);
    if (!player || player.queue.length === 0) {
      return interaction.reply({ embeds: [errorEmbed('The queue is empty.')], ephemeral: true });
    }
    player.shuffle();
    return interaction.reply({ embeds: [successEmbed(`🔀 Shuffled ${player.queue.length} tracks.`)] });
  },
};
