/**
 * /volume <0-200>
 * Sets the playback volume.
 */
const { SlashCommandBuilder } = require('discord.js');
const { upsertGuildConfig } = require('../utils/database');
const { successEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Set the playback volume (0-200)')
    .addIntegerOption((opt) =>
      opt
        .setName('level')
        .setDescription('Volume level from 0 to 200')
        .setMinValue(0)
        .setMaxValue(200)
        .setRequired(true),
    ),
  async execute(interaction, client) {
    const level = interaction.options.getInteger('level');
    const player = client.playerManager.getExisting(interaction.guildId);
    if (!player) {
      return interaction.reply({ embeds: [errorEmbed('Nothing is playing right now.')], ephemeral: true });
    }
    const newVol = await player.setVolume(level);
    upsertGuildConfig(interaction.guildId, { volume: newVol });
    return interaction.reply({ embeds: [successEmbed(`🔊 Volume set to **${newVol}%**.`)] });
  },
};
