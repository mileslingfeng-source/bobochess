export type BgmScene = 'lobby' | 'match';

export type SeasonBgmId = 's1_cynicmusic' | 's2_junkala';

export interface BgmTrackMeta {
  id: string;
  title: string;
  composer: string;
  license: 'CC0 1.0';
  url: string;
  baseVolume: number;
}

/**
 * Active Season Match BGM selector:
 * Change this single constant at the start of each new season to rotate the in-match soundtrack!
 * - S1 (Current): 's1_cynicmusic' -> cynicmusic - Battle Theme A (CC0)
 * - S2 (Reserve): 's2_junkala'    -> Juhani Junkala - Determined Pursuit (CC0)
 */
export const ACTIVE_SEASON_BGM_ID: SeasonBgmId = 's1_cynicmusic';

export const LOBBY_BGM_TRACK: BgmTrackMeta = {
  id: 'lobby_joth',
  title: 'Fantasy Orchestral Theme',
  composer: 'Joth (OpenGameArt)',
  license: 'CC0 1.0',
  url: '/assets/audio/bgm_lobby.mp3',
  baseVolume: 0.24,
};

export const SEASON_MATCH_BGM_CATALOG: Record<SeasonBgmId, BgmTrackMeta> = {
  s1_cynicmusic: {
    id: 's1_cynicmusic',
    title: 'Battle Theme A',
    composer: 'cynicmusic (OpenGameArt)',
    license: 'CC0 1.0',
    url: '/assets/audio/bgm_match_s1.mp3',
    baseVolume: 0.22,
  },
  s2_junkala: {
    id: 's2_junkala',
    title: 'Determined Pursuit',
    composer: 'Juhani Junkala (OpenGameArt)',
    license: 'CC0 1.0',
    url: '/assets/audio/bgm_match_s2.mp3',
    baseVolume: 0.22,
  },
};

export function getBgmTrackForScene(
  scene: BgmScene,
  seasonId: SeasonBgmId = ACTIVE_SEASON_BGM_ID,
): BgmTrackMeta {
  if (scene === 'lobby') return LOBBY_BGM_TRACK;
  return SEASON_MATCH_BGM_CATALOG[seasonId] ?? SEASON_MATCH_BGM_CATALOG.s1_cynicmusic;
}
