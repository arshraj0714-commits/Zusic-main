/**
 * /nowplaying
 * Shows the currently playing track and re-renders the embed with controls.
 */
const { SlashCommandBuilder } = require('discord.js');
const { nowPlayingEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nowplaying')
    .setDescription('Show the currently playing track'),
  async execute(interaction, client) {
    const player = client.playerManager.getExisting(interaction.guildId);
    if (!player || !player.current) {
      return interaction.reply({ embeds: [errorEmbed('Nothing is playing right now.')], ephemeral: true });
    }
    return interaction.reply(nowPlayingEmbed(player.current, player.shoukakuPlayer));
  },
};
