/**
 * /setchannel-music <channel>
 * Sets the text channel where music commands can be used in this guild.
 */
const { SlashCommandBuilder, ChannelType } = require('discord.js');
const { upsertGuildConfig, getGuildConfig } = require('../utils/database');
const { successEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setchannel-music')
    .setDescription('Set the text channel where music commands can be used')
    .addChannelOption((opt) =>
      opt
        .setName('channel')
        .setDescription('The text channel to bind for music commands')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true),
    ),
  async execute(interaction, client) {
    if (!interaction.memberPermissions?.has('ManageGuild')) {
      return interaction.reply({ embeds: [errorEmbed('You need **Manage Server** permission to use this command.')], ephemeral: true });
    }
    const channel = interaction.options.getChannel('channel');
    upsertGuildConfig(interaction.guildId, { text_channel_id: channel.id });

    const cfg = getGuildConfig(interaction.guildId);
    const lines = [
      `✅ Music commands will now only work in ${channel}.`,
      ``,
      `**Current configuration:**`,
      `• Text channel: ${cfg.text_channel_id ? `<#${cfg.text_channel_id}>` : 'Not set'}`,
      `• Voice channel: ${cfg.voice_channel_id ? `<#${cfg.voice_channel_id}>` : 'Not set'}`,
      `• Default volume: ${cfg.volume}%`,
    ];
    return interaction.reply({ embeds: [successEmbed(lines.join('\n'), '🎵 Music Text Channel Set')] });
  },
};
