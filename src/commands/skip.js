/**
 * /skip
 * Skips the current track and plays the next one in the queue.
 */
const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed, infoEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Skip the current track'),
  async execute(interaction, client) {
    const player = client.playerManager.getExisting(interaction.guildId);
    if (!player || !player.current) {
      return interaction.reply({ embeds: [errorEmbed('Nothing is playing right now.')], ephemeral: true });
    }
    const title = player.current.info.title;
    await player.skip();
    return interaction.reply({ embeds: [infoEmbed(`⏭️ Skipped **${title}**.`)] });
  },
};
