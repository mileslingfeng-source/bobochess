export interface PlayerAvatarOption {
  id: string;
  label: string;
  imageUrl: string;
  ringColor: string;
  category: 'default' | 'little_legend' | 'custom';
}

/**
 * Authentic Default Player Strategist Avatars (ZERO Champion Portrait Reuse!).
 * Players can pick from Default Celestial Strategist Crests, their Owned Little Legends' 3D Portraits,
 * or upload a Custom Avatar ("+").
 */
export const PLAYER_AVATARS: PlayerAvatarOption[] = [
  {
    id: 'av_starter_crest',
    label: '星穹初始徽章',
    imageUrl: '/assets/images/avatar-starter-crest.jpg',
    ringColor: '#60a5fa',
    category: 'default',
  },
  {
    id: 'av_celestial_egg',
    label: '星穹召唤印记',
    imageUrl: '/assets/images/summon-pack-box.jpg',
    ringColor: '#fbbf24',
    category: 'default',
  },
  {
    id: 'av_citadel_dawn',
    label: '星穹圣殿极光',
    imageUrl: '/assets/images/official-hero.jpg',
    ringColor: '#38bdf8',
    category: 'default',
  },
];

export const DEFAULT_AVATAR_ID = PLAYER_AVATARS[0].id;

export function getPlayerAvatar(
  avatarId?: string,
  customAvatarUrl?: string,
  littleLegendPortraitUrl?: string,
): PlayerAvatarOption {
  if (avatarId === 'custom' && customAvatarUrl) {
    return {
      id: 'custom',
      label: '自定义头像',
      imageUrl: customAvatarUrl,
      ringColor: '#ffd866',
      category: 'custom',
    };
  }
  if (avatarId && avatarId.startsWith('ll_') && littleLegendPortraitUrl) {
    return {
      id: avatarId,
      label: '小小英雄头像',
      imageUrl: littleLegendPortraitUrl,
      ringColor: '#c084fc',
      category: 'little_legend',
    };
  }
  return PLAYER_AVATARS.find((a) => a.id === avatarId) ?? PLAYER_AVATARS[0];
}
