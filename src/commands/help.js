/**
 * /help
 * Lists all available commands.
 */
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { EMBED_COLOR } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show all Zusic commands'),
  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setColor(EMBED_COLOR)
      .setTitle('🎵 Zusic — Commands')
      .setDescription('A high-quality Discord music bot powered by Lavalink.')
      .addFields(
        { name: 'Setup',  value: '`/setchannel-music` — Bind the text channel for music commands\n`/setchannel-musicplay` — Bind the voice channel where Zusic plays' },
        { name: 'Playback', value: '`/play <query>` — Play or queue a song\n`/queue [query]` — Add to queue or view queue\n`/pause` — Pause\n`/resume` — Resume\n`/skip` — Skip current track\n`/stop` — Stop and clear queue\n`/leave` — Force leave voice channel' },
        { name: 'Queue',  value: '`/nowplaying` — Show current track\n`/shuffle` — Shuffle queue\n`/remove <position>` — Remove a track\n`/loop <mode>` — Loop off / track / queue\n`/volume <0-200>` — Set volume' },
        { name: 'Other',  value: '`/help` — Show this message' },
      )
      .setFooter({ text: 'Zusic • Made with ❤️' })
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  },
};
