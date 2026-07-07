/**
 * /loop <mode>
 * Sets loop mode: off, track, or queue.
 */
const { SlashCommandBuilder } = require('discord.js');
const { successEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('loop')
    .setDescription('Set the loop mode for playback')
    .addStringOption((opt) =>
      opt
        .setName('mode')
        .setDescription('Loop mode')
        .setRequired(true)
        .addChoices(
          { name: 'Off', value: 'off' },
          { name: 'Track', value: 'track' },
          { name: 'Queue', value: 'queue' },
        ),
    ),
  async execute(interaction, client) {
    const mode = interaction.options.getString('mode');
    const player = client.playerManager.getExisting(interaction.guildId);
    if (!player) {
      return interaction.reply({ embeds: [errorEmbed('Nothing is playing right now.')], ephemeral: true });
    }
    player.loop = mode;
    return interaction.reply({
      embeds: [successEmbed(`🔁 Loop mode set to **${mode}**.`)],
    });
  },
};
