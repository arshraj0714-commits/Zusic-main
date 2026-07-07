/**
 * /leave
 * Forces the bot to leave the voice channel and clear all state.
 */
const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leave')
    .setDescription('Force the bot to leave the voice channel'),
  async execute(interaction, client) {
    const player = client.playerManager.getExisting(interaction.guildId);
    if (!player) {
      return interaction.reply({ embeds: [errorEmbed('I\'m not in a voice channel.')], ephemeral: true });
    }
    await client.playerManager.destroy(interaction.guildId);
    return interaction.reply({ embeds: [successEmbed('👋 Left the voice channel.')] });
  },
};
