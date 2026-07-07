/**
 * /play <query>
 * Plays a song or adds it to the queue if something is already playing.
 * Joins the bound voice channel (set via /setchannel-musicplay),
 * or the user's current voice channel if no bound channel is set.
 */
const { SlashCommandBuilder } = require('discord.js');
const { getGuildConfig } = require('../utils/database');
const { addedToQueueEmbed, errorEmbed, infoEmbed } = require('../utils/embeds');
const { logger } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Play a song or add it to the queue')
    .addStringOption((opt) =>
      opt
        .setName('query')
        .setDescription('Song name, artist, or URL (YouTube, SoundCloud, etc.)')
        .setRequired(true)
        .setAutocomplete(false),
    ),
  async execute(interaction, client) {
    await interaction.deferReply();

    const query = interaction.options.getString('query');
    const guildId = interaction.guildId;
    const cfg = getGuildConfig(guildId);

    // --- Resolve voice channel ---
    let voiceChannelId;
    if (cfg?.voice_channel_id) {
      voiceChannelId = cfg.voice_channel_id;
    } else if (interaction.member?.voice?.channelId) {
      voiceChannelId = interaction.member.voice.channelId;
    } else {
      return interaction.editReply({
        embeds: [errorEmbed('No voice channel is set. Use `/setchannel-musicplay` first, or join a voice channel yourself.')],
      });
    }

    // Verify the bot can join the channel
    const voiceChannel = await interaction.guild.channels.fetch(voiceChannelId).catch(() => null);
    if (!voiceChannel || !voiceChannel.isVoiceBased?.()) {
      return interaction.editReply({
        embeds: [errorEmbed('The configured voice channel is invalid. Use `/setchannel-musicplay` to set a new one.')],
      });
    }
    const me = interaction.guild.members.me;
    const permissions = voiceChannel.permissionsFor(me);
    if (!permissions?.has(['Connect', 'Speak'])) {
      return interaction.editReply({
        embeds: [errorEmbed('I lack `Connect` or `Speak` permission in the voice channel.')],
      });
    }

    // --- Get or create player ---
    let player;
    try {
      player = await client.playerManager.get(guildId, voiceChannelId, interaction.channel);
    } catch (err) {
      logger.error(`Player creation failed: ${err.message}`);
      return interaction.editReply({
        embeds: [errorEmbed(`Failed to connect to voice channel: ${err.message}`)],
      });
    }

    // --- Search & queue ---
    try {
      const result = await player.play(query, interaction.user.id);
      if (result.isPlaylist) {
        return interaction.editReply({
          embeds: [infoEmbed(`Added **${result.count} tracks** to the queue from playlist.`, '📜 Playlist Added')],
        });
      }
      // If currently playing, show "Added to queue" — otherwise "Now Playing" embed is sent automatically
      if (player.current && player.current.info.requesterId !== interaction.user.id) {
        return interaction.editReply({
          embeds: [addedToQueueEmbed(result.track, result.position)],
        });
      }
      // If the just-requested track is now playing, just acknowledge it
      return interaction.editReply({
        embeds: [infoEmbed(`🎵 Now playing **[${result.track.info.title}](${result.track.info.uri || ''})**`)],
      });
    } catch (err) {
      logger.error(`Play failed: ${err.message}`);
      return interaction.editReply({ embeds: [errorEmbed(err.message)] });
    }
  },
};
