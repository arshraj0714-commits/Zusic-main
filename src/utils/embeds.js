/**
 * Embed builder helpers for music playback & status messages.
 */
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const ms = require('ms');

const EMBED_COLOR = parseInt(process.env.EMBED_COLOR || '0x9146FF', 16);

function formatTime(ms) {
  if (!ms || isNaN(ms)) return '00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function progressBar(current, total, length = 20) {
  if (!total) return `${'▬'.repeat(length)}`;
  const progress = Math.min(Math.floor((current / total) * length), length);
  return '▶'.repeat(0) + '▬'.repeat(progress) + '🔵' + '▬'.repeat(Math.max(0, length - progress - 1));
}

/**
 * The "Now Playing" embed with playback controls
 */
function nowPlayingEmbed(track, player) {
  const position = player?.position || 0;
  const duration = track?.info?.length || 0;

  const embed = new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setAuthor({ name: 'Now Playing', iconURL: 'https://i.imgur.com/4P5KkqM.png' })
    .setTitle(track.info.title || 'Unknown track')
    .setURL(track.info.uri || null)
    .setThumbnail(track.info.artworkUrl || null)
    .addFields(
      { name: 'Artist',   value: track.info.author || 'Unknown', inline: true },
      { name: 'Duration', value: formatTime(duration), inline: true },
      { name: 'Source',   value: sourceLabel(track.info.sourceName), inline: true },
      { name: 'Progress', value: `${formatTime(position)} ${progressBar(position, duration)} ${formatTime(duration)}` },
      { name: 'Requested by', value: track.info.requester || 'Unknown', inline: true },
    )
    .setFooter({ text: 'Zusic • Use buttons below to control playback' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('zusic_pause').setLabel('Pause').setStyle(ButtonStyle.Secondary).setEmoji('⏸️'),
    new ButtonBuilder().setCustomId('zusic_resume').setLabel('Resume').setStyle(ButtonStyle.Success).setEmoji('▶️'),
    new ButtonBuilder().setCustomId('zusic_skip').setLabel('Skip').setStyle(ButtonStyle.Primary).setEmoji('⏭️'),
    new ButtonBuilder().setCustomId('zusic_stop').setLabel('Stop').setStyle(ButtonStyle.Danger).setEmoji('⏹️'),
    new ButtonBuilder().setCustomId('zusic_queue').setLabel('Queue').setStyle(ButtonStyle.Secondary).setEmoji('📜'),
  );

  return { embeds: [embed], components: [row] };
}

/**
 * "Added to queue" embed
 */
function addedToQueueEmbed(track, position) {
  const embed = new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setAuthor({ name: 'Added to Queue', iconURL: 'https://i.imgur.com/4P5KkqM.png' })
    .setTitle(track.info.title || 'Unknown track')
    .setURL(track.info.uri || null)
    .setThumbnail(track.info.artworkUrl || null)
    .addFields(
      { name: 'Artist',  value: track.info.author || 'Unknown', inline: true },
      { name: 'Duration',value: formatTime(track.info.length || 0), inline: true },
      { name: 'Position',value: `#${position}`, inline: true },
      { name: 'Requested by', value: track.info.requester || 'Unknown', inline: true },
    )
    .setFooter({ text: 'Zusic' })
    .setTimestamp();
  return embed;
}

/**
 * "Track ended" embed
 */
function trackEndedEmbed(track) {
  return new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setDescription(`✅ Finished playing **[${track.info.title}](${track.info.uri || ''})**`)
    .setFooter({ text: 'Zusic' })
    .setTimestamp();
}

/**
 * Queue listing embed
 */
function queueEmbed(tracks, currentTrack, player) {
  const embed = new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setAuthor({ name: 'Zusic Queue', iconURL: 'https://i.imgur.com/4P5KkqM.png' })
    .setTimestamp();

  if (currentTrack) {
    embed.addFields({
      name: '🎵 Now Playing',
      value: `**[${currentTrack.info.title}](${currentTrack.info.uri || ''})**\nby ${currentTrack.info.author || 'Unknown'} • ${formatTime(currentTrack.info.length || 0)}`,
    });
  }

  if (tracks.length === 0) {
    embed.setDescription('The queue is empty. Use `/play` or `/queue` to add tracks!');
  } else {
    const upcoming = tracks.slice(0, 15).map((t, i) => {
      const title = t.info.title.length > 60 ? t.info.title.slice(0, 57) + '...' : t.info.title;
      return `**${i + 1}.** [${title}](${t.info.uri || ''}) • \`${formatTime(t.info.length || 0)}\``;
    }).join('\n');
    embed.addFields({
      name: `📜 Up Next (${tracks.length} track${tracks.length === 1 ? '' : 's'})`,
      value: upcoming,
    });
    if (tracks.length > 15) {
      embed.setFooter({ text: `...and ${tracks.length - 15} more tracks` });
    }
  }

  if (player) {
    embed.addFields(
      { name: 'Loop',    value: player.loop || 'off', inline: true },
      { name: 'Volume',  value: `${player.volume}%`, inline: true },
    );
  }

  return embed;
}

/**
 * Generic error embed
 */
function errorEmbed(message) {
  return new EmbedBuilder()
    .setColor(0xED4245)
    .setTitle('❌ Error')
    .setDescription(message)
    .setFooter({ text: 'Zusic' })
    .setTimestamp();
}

/**
 * Generic success embed
 */
function successEmbed(message, title = '✅ Success') {
  return new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle(title)
    .setDescription(message)
    .setFooter({ text: 'Zusic' })
    .setTimestamp();
}

/**
 * Generic info embed
 */
function infoEmbed(message, title = 'ℹ️ Info') {
  return new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setTitle(title)
    .setDescription(message)
    .setFooter({ text: 'Zusic' })
    .setTimestamp();
}

function sourceLabel(sourceName) {
  const map = {
    youtube: 'YouTube',
    ytmusic: 'YouTube Music',
    soundcloud: 'SoundCloud',
    bandcamp: 'Bandcamp',
    twitch: 'Twitch',
    vimeo: 'Vimeo',
    http: 'HTTP',
    spotify: 'Spotify',
  };
  return map[sourceName] || sourceName || 'Unknown';
}

module.exports = {
  formatTime,
  progressBar,
  nowPlayingEmbed,
  addedToQueueEmbed,
  trackEndedEmbed,
  queueEmbed,
  errorEmbed,
  successEmbed,
  infoEmbed,
  EMBED_COLOR,
};
