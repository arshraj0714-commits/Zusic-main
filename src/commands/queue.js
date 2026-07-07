/**
 * /queue <query>
 * Adds a song to the queue without interrupting playback.
 * (Same as /play when something is already playing, but explicitly for queueing.)
 *
 * Also works without a query to just display the current queue.
 */
const { SlashCommandBuilder } = require('discord.js');
const { getGuildConfig } = require('../utils/database');
const { addedToQueueEmbed, queueEmbed, errorEmbed, infoEmbed } = require('../utils/embeds');
const { logger } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Add a song to the queue, or view the current queue')
    .addStringOption((opt) =>
      opt
        .setName('query')
        .setDescription('Song name, artist, or URL to add to the queue')
        .setRequired(false),
    ),
  async execute(interaction, client) {
    const query = interaction.options.getString('query');

    // --- No query: show current queue ---
    if (!query) {
      const player = client.playerManager.getExisting(interaction.guildId);
      if (!player || (!player.current && player.queue.length === 0)) {
        return interaction.reply({ embeds: [queueEmbed([], null, null)] });
      }
      return interaction.reply({ embeds: [queueEmbed(player.queue, player.current, player)] });
    }

    await interaction.deferReply();

    const cfg = getGuildConfig(interaction.guildId);
    let voiceChannelId = cfg?.voice_channel_id || interaction.member?.voice?.channelId;
    if (!voiceChannelId) {
      return interaction.editReply({
        embeds: [errorEmbed('No voice channel is set. Use `/setchannel-musicplay` first, or join a voice channel yourself.')],
      });
    }

    let player = client.playerManager.getExisting(interaction.guildId);
    if (!player) {
      try {
        player = await client.playerManager.get(interaction.guildId, voiceChannelId, interaction.channel);
      } catch (err) {
        return interaction.editReply({ embeds: [errorEmbed(`Failed to connect to voice channel: ${err.message}`)] });
      }
    }

    try {
      const result = await player.play(query, interaction.user.id);
      if (result.isPlaylist) {
        return interaction.editReply({
          embeds: [infoEmbed(`Added **${result.count} tracks** to the queue from playlist.`, '📜 Playlist Added')],
        });
      }
      return interaction.editReply({
        embeds: [addedToQueueEmbed(result.track, result.position)],
      });
    } catch (err) {
      logger.error(`Queue add failed: ${err.message}`);
      return interaction.editReply({ embeds: [errorEmbed(err.message)] });
    }
  },
};
