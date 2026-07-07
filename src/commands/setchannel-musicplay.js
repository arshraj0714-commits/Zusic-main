/**
 * /setchannel-musicplay <channel>
 * Sets the voice channel where the bot will join to play music.
 *
 * Users can specify either:
 *  - A voice channel object (selectable via the Discord UI), OR
 *  - A voice channel ID (string), in case the channel isn't in the select list
 */
const { SlashCommandBuilder, ChannelType } = require('discord.js');
const { upsertGuildConfig, getGuildConfig } = require('../utils/database');
const { successEmbed, errorEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setchannel-musicplay')
    .setDescription('Set the voice channel where Zusic will play music')
    .addChannelOption((opt) =>
      opt
        .setName('channel')
        .setDescription('A voice channel (click to select from list)')
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
        .setRequired(false),
    )
    .addStringOption((opt) =>
      opt
        .setName('channel_id')
        .setDescription('Or paste a voice channel ID directly')
        .setRequired(false),
    ),
  async execute(interaction, client) {
    if (!interaction.memberPermissions?.has('ManageGuild')) {
      return interaction.reply({ embeds: [errorEmbed('You need **Manage Server** permission to use this command.')], ephemeral: true });
    }

    const channel = interaction.options.getChannel('channel');
    const channelIdStr = interaction.options.getString('channel_id');

    if (!channel && !channelIdStr) {
      return interaction.reply({ embeds: [errorEmbed('Please provide either a channel or a channel ID.')], ephemeral: true });
    }

    let voiceChannel = channel;
    if (!voiceChannel && channelIdStr) {
      voiceChannel = await interaction.guild.channels.fetch(channelIdStr).catch(() => null);
      if (!voiceChannel) {
        return interaction.reply({ embeds: [errorEmbed(`Could not find a channel with ID \`${channelIdStr}\`.`)], ephemeral: true });
      }
      if (voiceChannel.type !== ChannelType.GuildVoice && voiceChannel.type !== ChannelType.GuildStageVoice) {
        return interaction.reply({ embeds: [errorEmbed(`Channel <#${voiceChannel.id}> is not a voice channel.`)], ephemeral: true });
      }
    }

    upsertGuildConfig(interaction.guildId, { voice_channel_id: voiceChannel.id });

    const cfg = getGuildConfig(interaction.guildId);
    const lines = [
      `✅ Zusic will now play music in ${voiceChannel}.`,
      ``,
      `**Current configuration:**`,
      `• Text channel: ${cfg.text_channel_id ? `<#${cfg.text_channel_id}>` : 'Not set'}`,
      `• Voice channel: ${cfg.voice_channel_id ? `<#${cfg.voice_channel_id}>` : 'Not set'}`,
      `• Default volume: ${cfg.volume}%`,
      ``,
      `Use \`/play <song name>\` to start playing!`,
    ];
    return interaction.reply({ embeds: [successEmbed(lines.join('\n'), '🔊 Music Voice Channel Set')] });
  },
};
