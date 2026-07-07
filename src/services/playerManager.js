/**
 * Player Manager
 *
 * Wraps Shoukaku players with a queue, loop state, and per-guild state.
 * Also handles the "now playing" embed lifecycle with button controls.
 *
 * State per guild:
 *   - queue: Array of Track objects (Shoukaku v4 Track: { encoded, info })
 *   - current: Currently playing Track
 *   - loop: 'off' | 'track' | 'queue'
 *   - volume: 0-200 (will be sent to Lavalink as a percentage 0-1000)
 *   - nowPlayingMessage: the Discord message with controls
 */
const { logger } = require('../utils/logger');
const { nowPlayingEmbed, trackEndedEmbed, queueEmbed, errorEmbed } = require('../utils/embeds');
const { getGuildConfig } = require('../utils/database');

class PlayerManager {
  constructor(client) {
    this.client = client;
    /** @type {Map<string, GuildPlayer>} */
    this.players = new Map();
  }

  /**
   * Get or create a GuildPlayer for a guild
   */
  async get(guildId, voiceChannelId, textChannel) {
    let gp = this.players.get(guildId);
    if (!gp) {
      const shoukakuPlayer = await this.client.shoukaku.getPlayer(guildId, voiceChannelId);
      const config = getGuildConfig(guildId);
      gp = new GuildPlayer(this.client, guildId, shoukakuPlayer, textChannel);
      gp.volume = config?.volume ?? 80;
      this.players.set(guildId, gp);
      this.attachShoukakuEvents(gp);
      // Apply saved volume immediately
      try {
        await shoukakuPlayer.setGlobalVolume(gp.volume);
      } catch (e) {
        logger.warn(`Failed to set initial volume: ${e.message}`);
      }
    }
    return gp;
  }

  /**
   * Get existing GuildPlayer without creating
   */
  getExisting(guildId) {
    return this.players.get(guildId);
  }

  /**
   * Attach event listeners to the Shoukaku player
   */
  attachShoukakuEvents(gp) {
    const player = gp.shoukakuPlayer;

    player.on('start', () => {
      logger.info(`[${gp.guildId}] Started: ${gp.current?.info?.title || 'unknown'}`);
      gp.sendNowPlaying();
    });

    player.on('end', (data) => {
      // reasons: 'finished' | 'loadFailed' | 'stopped' | 'replaced' | 'cleanup'
      if (data?.reason === 'replaced' || data?.reason === 'cleanup') return;
      gp.handleTrackEnd(data?.reason);
    });

    player.on('exception', (err) => {
      const msg = err?.exception?.message || err?.data?.message || err?.message || 'unknown error';
      logger.error(`[${gp.guildId}] Track exception: ${msg}`);
      gp.textChannel?.send({ embeds: [errorEmbed(`Track error: ${msg}`)] }).catch(() => {});
    });

    player.on('stuck', (data) => {
      logger.warn(`[${gp.guildId}] Track stuck (threshold ${data?.thresholdMs}ms), retrying...`);
      try { player.stopTrack(); } catch {}
    });

    // Voice connection closed event (Shoukaku v4 emits this on the player itself)
    player.on('closed', (data) => {
      logger.warn(`[${gp.guildId}] Voice websocket closed: code=${data?.code} byRemote=${data?.byRemote} reason=${data?.reason}`);
      this.destroy(gp.guildId);
    });

    player.on('resumed', () => logger.info(`[${gp.guildId}] Player resumed`));
  }

  /**
   * Destroy a player
   */
  async destroy(guildId) {
    const gp = this.players.get(guildId);
    if (gp) {
      await gp.cleanup();
      this.players.delete(guildId);
    }
    await this.client.shoukaku.destroyPlayer(guildId);
  }
}

class GuildPlayer {
  constructor(client, guildId, shoukakuPlayer, textChannel) {
    this.client = client;
    this.guildId = guildId;
    this.shoukakuPlayer = shoukakuPlayer;
    this.textChannel = textChannel;
    this.queue = [];
    this.current = null;
    this.loop = 'off'; // 'off' | 'track' | 'queue'
    this.volume = 80;
    this.nowPlayingMessage = null;
    this.paused = false;
    this._aloneTimer = null;
  }

  /**
   * Play a track (resolves search query if needed)
   * @param {string} query - Song name or URL
   * @param {string} requester - Discord user ID of the requester
   * @param {object} options - { insertFront: boolean }
   */
  async play(query, requester, options = {}) {
    const result = await this.client.shoukaku.search(query);
    if (!result.tracks || result.tracks.length === 0) {
      throw new Error(`No tracks found for: \`${query}\``);
    }

    // Tag requester on each track (mutates info)
    const tracksWithTag = result.tracks.map((t) => {
      t.info = t.info || {};
      t.info.requester = `<@${requester}>`;
      t.info.requesterId = requester;
      return t;
    });

    const isPlaylist = result.isPlaylist;
    const wasEmptyQueue = !this.current && this.queue.length === 0 && !this.shoukakuPlayer.track;

    if (isPlaylist) {
      this.queue.push(...tracksWithTag);
    } else if (options.insertFront) {
      this.queue.unshift(tracksWithTag[0]);
    } else {
      this.queue.push(tracksWithTag[0]);
    }

    if (wasEmptyQueue) {
      await this.playNext();
    }

    return {
      track: tracksWithTag[0],
      isPlaylist,
      count: tracksWithTag.length,
      position: this.queue.length,
    };
  }

  /**
   * Play the next track in the queue
   */
  async playNext() {
    if (this.loop === 'track' && this.current) {
      this.queue.unshift(this.current);
    }

    const next = this.queue.shift();
    if (!next) {
      this.current = null;
      try { await this.shoukakuPlayer.stopTrack(); } catch {}
      await this.cleanupNowPlaying();
      return;
    }

    if (this.loop === 'queue' && this.current) {
      this.queue.push(this.current);
    }

    this.current = next;
    this.paused = false;

    try {
      // Shoukaku v4 playTrack API:
      //   playTrack({ track: { encoded: '...' }, ...otherOptions }, noReplace = false)
      await this.shoukakuPlayer.playTrack(
        { track: { encoded: next.encoded } },
        false,
      );
    } catch (err) {
      logger.error(`Failed to play track: ${err.message}`);
      this.textChannel?.send({ embeds: [errorEmbed(`Failed to play: ${err.message}`)] }).catch(() => {});
      // Skip to next track on error
      setTimeout(() => this.playNext(), 1500);
    }
  }

  /**
   * Handle a track ending
   */
  async handleTrackEnd(reason) {
    if (reason === 'stopped') {
      // Stop command was issued; do not advance queue
      this.current = null;
      await this.cleanupNowPlaying();
      return;
    }

    if (this.current && this.nowPlayingMessage) {
      try {
        await this.nowPlayingMessage.edit({ embeds: [trackEndedEmbed(this.current)], components: [] });
      } catch {}
    }
    this.current = null;
    this.nowPlayingMessage = null;
    await this.playNext();
  }

  /**
   * Send the now playing embed
   */
  async sendNowPlaying() {
    if (!this.current) return;

    // Cleanup previous now playing message
    await this.cleanupNowPlaying();

    const payload = nowPlayingEmbed(this.current, this.shoukakuPlayer);
    try {
      const config = getGuildConfig(this.guildId);
      let channel = this.textChannel;
      if (config?.text_channel_id) {
        const bound = await this.client.channels.fetch(config.text_channel_id).catch(() => null);
        if (bound) channel = bound;
      }
      if (!channel) return;

      const msg = await channel.send(payload);
      this.nowPlayingMessage = msg;
    } catch (err) {
      logger.error(`Failed to send now playing: ${err.message}`);
    }
  }

  /**
   * Pause playback
   */
  async pause() {
    if (!this.shoukakuPlayer.track) throw new Error('Nothing is playing.');
    await this.shoukakuPlayer.setPaused(true);
    this.paused = true;
    await this.updateNowPlaying();
  }

  /**
   * Resume playback
   */
  async resume() {
    if (!this.shoukakuPlayer.track) throw new Error('Nothing is playing.');
    await this.shoukakuPlayer.setPaused(false);
    this.paused = false;
    await this.updateNowPlaying();
  }

  /**
   * Stop playback and clear queue
   */
  async stop() {
    this.queue = [];
    this.current = null;
    this.loop = 'off';
    try { await this.shoukakuPlayer.stopTrack(); } catch {}
    await this.cleanupNowPlaying();
  }

  /**
   * Skip current track
   */
  async skip() {
    // stopTrack() will fire the 'end' event with reason='finished' which triggers playNext
    try { await this.shoukakuPlayer.stopTrack(); } catch {}
  }

  /**
   * Set volume (0-200). Lavalink accepts 0-1000 internally; we use 0-200% UI.
   */
  async setVolume(vol) {
    this.volume = Math.min(Math.max(vol, 0), 200);
    try {
      await this.shoukakuPlayer.setGlobalVolume(this.volume);
    } catch (e) {
      logger.warn(`setGlobalVolume failed: ${e.message}`);
    }
    return this.volume;
  }

  /**
   * Shuffle queue
   */
  shuffle() {
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
    }
  }

  /**
   * Remove a track from queue by 1-indexed position
   */
  removeTrack(position) {
    if (position < 1 || position > this.queue.length) throw new Error('Invalid position');
    const removed = this.queue.splice(position - 1, 1)[0];
    return removed;
  }

  /**
   * Update the now playing embed (e.g. when paused/resumed)
   */
  async updateNowPlaying() {
    if (!this.nowPlayingMessage || !this.current) return;
    try {
      const payload = nowPlayingEmbed(this.current, this.shoukakuPlayer);
      await this.nowPlayingMessage.edit(payload);
    } catch {}
  }

  /**
   * Clean up the now playing message (remove buttons)
   */
  async cleanupNowPlaying() {
    if (this.nowPlayingMessage) {
      try {
        await this.nowPlayingMessage.edit({ components: [] }).catch(() => {});
      } catch {}
      this.nowPlayingMessage = null;
    }
  }

  /**
   * Full cleanup when destroying player
   */
  async cleanup() {
    if (this._aloneTimer) {
      clearTimeout(this._aloneTimer);
      this._aloneTimer = null;
    }
    await this.cleanupNowPlaying();
    try { await this.shoukakuPlayer.stopTrack(); } catch {}
  }
}

function createPlayerManager(client) {
  return new PlayerManager(client);
}

module.exports = { createPlayerManager, PlayerManager, GuildPlayer };
