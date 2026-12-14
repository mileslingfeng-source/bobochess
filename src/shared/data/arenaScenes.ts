import type { ArenaThemeId } from '../../game/ArenaBuilder';

export interface ArenaSceneDef {
  id: ArenaThemeId;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  priceVouchers: number;
  tagline: string;
  bgImage: string;
  palette: {
    skyTop: string;
    skyMid: string;
    skyGlow: string;
    boardFill: string;
    boardStroke: string;
    accentA: string;
    accentB: string;
  };
}

export const ARENA_SCENES: ArenaSceneDef[] = [
  {
    id: 'starlight',
    name: '星穹极光圣殿',
    rarity: 'rare',
    priceVouchers: 0,
    tagline: '初始默认 · 极光悬空圣殿',
    bgImage: '/assets/images/arenas/world_starlight_v2.jpg',
    palette: {
      skyTop: '#071124',
      skyMid: '#122952',
      skyGlow: '#38bdf8',
      boardFill: '#0e1d36',
      boardStroke: '#e5b95c',
      accentA: '#38bdf8',
      accentB: '#fbbf24',
    },
  },
  {
    id: 'cyber',
    name: '霓虹赛博幻境',
    rarity: 'epic',
    priceVouchers: 380,
    tagline: '幻紫霓虹光柱 · 未来都市天台',
    bgImage: '/assets/images/arenas/arena_map_cyber_v5.jpg',
    palette: {
      skyTop: '#120624',
      skyMid: '#2b0d4c',
      skyGlow: '#e879f9',
      boardFill: '#180c2e',
      boardStroke: '#22d3ee',
      accentA: '#f472b6',
      accentB: '#22d3ee',
    },
  },
  {
    id: 'emerald',
    name: '翡翠精灵圣林',
    rarity: 'epic',
    priceVouchers: 380,
    tagline: '古树萤光林地 · 翡翠晶柱环绕',
    bgImage: '/assets/images/arenas/arena_map_emerald_v5.jpg',
    palette: {
      skyTop: '#041a13',
      skyMid: '#0b3828',
      skyGlow: '#34d399',
      boardFill: '#0b261c',
      boardStroke: '#d4b44e',
      accentA: '#34d399',
      accentB: '#bef264',
    },
  },
  {
    id: 'sakura',
    name: '绯樱温泉庭院',
    rarity: 'epic',
    priceVouchers: 480,
    tagline: '夜樱飞舞庭院 · 柔粉灯笼暖光',
    bgImage: '/assets/images/arenas/arena_map_sakura_v5.jpg',
    palette: {
      skyTop: '#240b1c',
      skyMid: '#4c1839',
      skyGlow: '#f9a8d4',
      boardFill: '#291222',
      boardStroke: '#f5b971',
      accentA: '#f472b6',
      accentB: '#fde68a',
    },
  },
  {
    id: 'volcano',
    name: '熔火巨龙圣域',
    rarity: 'legendary',
    priceVouchers: 580,
    tagline: '黑曜石炎龙祭坛 · 炽热岩浆火柱',
    bgImage: '/assets/images/arenas/arena_map_volcano_v5.jpg',
    palette: {
      skyTop: '#1f0704',
      skyMid: '#4a120a',
      skyGlow: '#fb923c',
      boardFill: '#240d0a',
      boardStroke: '#f59e0b',
      accentA: '#f97316',
      accentB: '#facc15',
    },
  },
  {
    id: 'atlantis',
    name: '深海亚特兰蒂斯',
    rarity: 'legendary',
    priceVouchers: 680,
    tagline: '海底珍珠穹顶 · 碧蓝极光水幕',
    bgImage: '/assets/images/arenas/arena_map_atlantis_v5.jpg',
    palette: {
      skyTop: '#031526',
      skyMid: '#093452',
      skyGlow: '#2dd4bf',
      boardFill: '#082538',
      boardStroke: '#7dd3fc',
      accentA: '#2dd4bf',
      accentB: '#67e8f9',
    },
  },
  {
    id: 'pirate',
    name: '黑帆海盗战舰',
    rarity: 'epic',
    priceVouchers: 480,
    tagline: '落日木质战舰甲板 · 蔚蓝加勒比海浪',
    bgImage: '/assets/images/arenas/arena_map_pirate_v5.jpg',
    palette: {
      skyTop: '#1c1008',
      skyMid: '#472612',
      skyGlow: '#fbbf24',
      boardFill: '#29170c',
      boardStroke: '#f59e0b',
      accentA: '#fbbf24',
      accentB: '#38bdf8',
    },
  },
  {
    id: 'spaceship',
    name: '星际巡洋舰桥',
    rarity: 'legendary',
    priceVouchers: 580,
    tagline: '深空星云舰桥 · 钛合金星舰甲板',
    bgImage: '/assets/images/arenas/arena_map_spaceship_v5.jpg',
    palette: {
      skyTop: '#060a1e',
      skyMid: '#122147',
      skyGlow: '#38bdf8',
      boardFill: '#0c1429',
      boardStroke: '#38bdf8',
      accentA: '#38bdf8',
      accentB: '#c084fc',
    },
  },
  {
    id: 'celestial',
    name: '云巅仙宫玉台',
    rarity: 'legendary',
    priceVouchers: 680,
    tagline: '东方蓬莱云海仙阙 · 青玉石纹玉台',
    bgImage: '/assets/images/arenas/arena_map_celestial_v5.jpg',
    palette: {
      skyTop: '#0f1d24',
      skyMid: '#1f3e45',
      skyGlow: '#5eead4',
      boardFill: '#152b2e',
      boardStroke: '#fcd34d',
      accentA: '#5eead4',
      accentB: '#fde047',
    },
  },
  {
    id: 'skycity',
    name: '天空浮岛之城',
    rarity: 'epic',
    priceVouchers: 480,
    tagline: '浮空风车与云海飞艇 · 晴空草坪白石',
    bgImage: '/assets/images/arenas/arena_map_skycity_v5.jpg',
    palette: {
      skyTop: '#0d2238',
      skyMid: '#1e4d73',
      skyGlow: '#7dd3fc',
      boardFill: '#1c3329',
      boardStroke: '#fde68a',
      accentA: '#7dd3fc',
      accentB: '#86efac',
    },
  },
  {
    id: 'undead',
    name: '暗影亡灵圣殿',
    rarity: 'epic',
    priceVouchers: 480,
    tagline: '哥特冥河尖塔 · 幽绿魂火古墓暗岩',
    bgImage: '/assets/images/arenas/arena_map_undead_v5.jpg',
    palette: {
      skyTop: '#051212',
      skyMid: '#0d2b26',
      skyGlow: '#34d399',
      boardFill: '#0a1c1a',
      boardStroke: '#34d399',
      accentA: '#34d399',
      accentB: '#6ee7b7',
    },
  },
  {
    id: 'castle',
    name: '溪畔古堡城墙',
    rarity: 'rare',
    priceVouchers: 380,
    tagline: '护城溪流与中世纪石堡 · 柔和青石草地',
    bgImage: '/assets/images/arenas/arena_map_castle_v5.jpg',
    palette: {
      skyTop: '#101d16',
      skyMid: '#233b28',
      skyGlow: '#bef264',
      boardFill: '#1b2b1e',
      boardStroke: '#e5b95c',
      accentA: '#86efac',
      accentB: '#fbbf24',
    },
  },
];

export const ARENA_SCENE_MAP: Record<string, ArenaSceneDef> = Object.fromEntries(
  ARENA_SCENES.map((a) => [a.id, a]),
);
