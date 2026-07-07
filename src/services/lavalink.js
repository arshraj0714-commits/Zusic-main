/**
 * Lavalink service using Shoukaku v4
 *
 * Shoukaku v4 API (verified against shoukaku@4.0.1):
 *
 *   shoukaku.joinVoiceChannel({ guildId, shardId, channelId, deaf, mute }) -> Promise<Player>
 *   shoukaku.leaveVoiceChannel(guildId) -> Promise<void>
 *   shoukaku.getIdealNode({}) -> Node
 *   node.rest.resolve(identifier) -> LavalinkResponse | undefined
 *
 *   LavalinkResponse is one of:
 *     { loadType: 'track',    data: Track }
 *     { loadType: 'playlist', data: Playlist }   // Playlist has .tracks: Track[]
 *     { loadType: 'search',   data: Track[] }
 *     { loadType: 'empty',    data: {} }
 *     { loadType: 'error',    data: Exception }
 *
 *   Track:
 *     { encoded: string, info: { identifier, isSeekable, author, length,
 *                                position, title, uri, artworkUrl, sourceName, isStream } }
 *
 *   player.playTrack({ track: { encoded: '...' } }, noReplace = false)
 *   player.stopTrack()
 *   player.setPaused(true|false)
 *   player.setGlobalVolume(0-1000)
 *
 *   Player events (Shoukaku v4):
 *     'start'      -> TrackStartEvent { track }
 *     'end'        -> TrackEndEvent { track, reason }
 *     'exception'  -> TrackExceptionEvent
 *     'stuck'      -> TrackStuckEvent { thresholdMs }
 *     'closed'     -> WebSocketClosedEvent { code, byRemote, reason }
 *
 *   Shoukaku-level events pass the node NAME as a STRING (not the node object!):
 *     'ready'       -> [name: string, lavalinkResume: boolean, libraryResume: boolean]
 *     'error'       -> [name: string, error: Error]
 *     'close'       -> [name: string, code: number, reason: string]
 *     'disconnect'  -> [name: string, count: number]
 *     'debug'       -> [name: string, info: string]
 *
 *   Node State enum:
 *     0 = CONNECTING, 1 = CONNECTED, 2 = DISCONNECTING, 3 = DISCONNECTED
 */
const { Shoukaku, Connectors, Constants } = require('shoukaku');
const { State } = Constants;
const { logger } = require('../utils/logger');

class ShoukakuImplementation extends Shoukaku {
  constructor(client, nodes, options) {
    super(new Connectors.DiscordJS(client), nodes, options);
    this.client = client;
  }

  /**
   * Get the best available Lavalink node
   */
  getBestNode() {
    // Use Shoukaku's built-in ideal node resolver if available
    try {
      const ideal = this.getIdealNode({});
      if (ideal) return ideal;
    } catch {}
    // Fallback: pick the first connected node
    const connected = [...this.nodes.values()].filter((n) => n.state === State.CONNECTED);
    if (connected.length === 0) return null;
    return connected.sort((a, b) => a.penalties - b.penalties)[0];
  }

  /**
   * Get or create a player for a guild.
   *
   * In Shoukaku v4, joinVoiceChannel lives on the Shoukaku instance itself
   * (NOT on the Node), and it auto-selects the ideal node.
   */
  async getPlayer(guildId, voiceChannelId) {
    let player = this.players.get(guildId);
    if (!player) {
      if (!voiceChannelId) throw new Error('No voice channel provided and no existing player.');

      // Make sure at least one node is connected
      const node = this.getBestNode();
      if (!node) {
        throw new Error('No Lavalink node is available. Is Lavalink running and reachable?');
      }

      const guild = this.client.guilds.cache.get(guildId);
      const shardId = guild?.shardId ?? 0;

      // ✅ Shoukaku v4: joinVoiceChannel is on the Shoukaku instance (this),
      //    NOT on the node. This is what was wrong before.
      player = await this.joinVoiceChannel({
        guildId,
        shardId,
        channelId: voiceChannelId,
        deaf: true,
      });
    }
    return player;
  }

  /**
   * Destroy a player (leave voice channel)
   */
  async destroyPlayer(guildId) {
    const player = this.players.get(guildId);
    if (player) {
      try { await player.stopTrack(); } catch {}
      try { await player.connection?.disconnect(); } catch {}
      this.players.delete(guildId);
      logger.info(`Destroyed player for guild ${guildId}`);
    }
    // Use Shoukaku's leaveVoiceChannel to ensure full cleanup
    try { await this.leaveVoiceChannel(guildId); } catch {}
  }

  /**
   * Search for tracks using Lavalink.
   * @param {string} query - Search query or URL
   * @returns {Promise<{type: string, tracks: Array, isPlaylist: boolean}>}
   */
  async search(query) {
    const node = this.getBestNode();
    if (!node) throw new Error('No Lavalink node available');

    const isUrl = /^https?:\/\//i.test(query);
    const searchQuery = isUrl ? query : `ytsearch:${query}`;

    const result = await node.rest.resolve(searchQuery);
    if (!result) return { type: 'empty', tracks: [], isPlaylist: false };

    switch (result.loadType) {
      case 'track':
        return { type: 'track', tracks: [result.data], isPlaylist: false };
      case 'playlist':
        return { type: 'playlist', tracks: result.data?.tracks || [], isPlaylist: true };
      case 'search':
        return { type: 'search', tracks: result.data || [], isPlaylist: false };
      case 'empty':
        return { type: 'empty', tracks: [], isPlaylist: false };
      case 'error': {
        const errMsg = result.data?.message || 'Lavalink search error';
        throw new Error(`Lavalink search error: ${errMsg}`);
      }
      default:
        // Fallback for older Lavalink v3 responses
        return {
          type: result.loadType || 'unknown',
          tracks: result.tracks || [],
          isPlaylist: !!(result.playlistInfo?.name),
        };
    }
  }
}

module.exports = { ShoukakuImplementation };
