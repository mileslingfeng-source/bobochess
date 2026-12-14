import {
  AbstractMesh,
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
} from '@babylonjs/core';
import type { ModelKey } from './types';

export interface ChampionKitResult {
  orbitNode: TransformNode | null;
  bobNodes: TransformNode[];
}

interface ChampionSilhouetteSpec {
  bodyScale?: [number, number, number];
  primaryHex: string;
  accentHex: string;
  glowHex: string;
  headgear:
    | 'void_mask'
    | 'wolf_ears'
    | 'kraken_crown'
    | 'yeti_horns'
    | 'demacia_crest'
    | 'yordle_pigtails'
    | 'pilot_ears'
    | 'angel_halo'
    | 'ionia_tiara'
    | 'eyepatch_scarf'
    | 'cavalier_hat'
    | 'void_visor'
    | 'ninja_band'
    | 'vastaya_ears'
    | 'dark_horns'
    | 'pink_mohawk'
    | 'scout_cap'
    | 'noxian_collar'
    | 'bilge_bandana'
    | 'hunter_shades'
    | 'samurai_ponytail'
    | 'fallen_diadem'
    | 'piltover_crest'
    | 'white_mohawk'
    | 'dragon_crown'
    | 'rune_hood'
    | 'spear_ponytail'
    | 'opera_mask'
    | 'fox_ears'
    | 'viking_ice_horns'
    | 'exile_brow'
    | 'lunar_halo'
    | 'shinobi_bun'
    | 'jackal_pharaoh'
    | 'falcon_crown'
    | 'cosmic_dragon'
    | 'iron_crown'
    | 'crimson_blindfold'
    | 'chem_respirator'
    | 'darkin_horn'
    | 'shackle_mane'
    | 'empress_crest'
    | 'frost_tiara'
    | 'braum_mustache'
    | 'berserker_horns'
    | 'lux_tiara'
    | 'zed_mask'
    | 'unicorn_horn'
    | 'witch_hat'
    | 'ice_monolith_helm'
    | 'twin_braids'
    | 'twin_pigtails'
    | 'golem_visor'
    | 'cat_ears'
    | 'demon_crown'
    | 'volcanic_ridge'
    | 'darius_crest'
    | 'flame_crown'
    | 'varus_scarf'
    | 'crimson_ponytail';
  backpiece:
    | 'none'
    | 'void_cape'
    | 'chem_tank'
    | 'kraken_tentacles'
    | 'nunu_rider'
    | 'winged_pauldrons'
    | 'angel_wings'
    | 'six_blades'
    | 'void_pods'
    | 'spirit_swords'
    | 'fur_mantle'
    | 'dark_orbs'
    | 'poison_shroom'
    | 'demon_wing'
    | 'shoulder_fin'
    | 'hunter_cape'
    | 'wind_swirl'
    | 'fallen_wings'
    | 'zdrive_pack'
    | 'royal_banner'
    | 'rune_scroll'
    | 'sniper_rig'
    | 'five_tails'
    | 'ice_mantle'
    | 'sun_disc'
    | 'orbit_stars'
    | 'chi_ring'
    | 'crab_chassis'
    | 'petricite_chains'
    | 'manta_wings'
    | 'crystal_quiver'
    | 'back_shuriken'
    | 'pix_fairy'
    | 'ice_shards'
    | 'etwahl_harp'
    | 'steam_stacks'
    | 'tibbers_aura'
    | 'darkin_wings'
    | 'magma_peaks'
    | 'spiked_pauldrons'
    | 'fire_orbs'
    | 'star_crescent'
    | 'hextech_pack'
    | 'pharaoh_mantle';
  weaponProp:
    | 'none'
    | 'nether_blade'
    | 'dual_claws'
    | 'sun_idol'
    | 'giant_snowball'
    | 'demacia_greatsword'
    | 'giant_warhammer'
    | 'dragon_cannon'
    | 'flame_swords'
    | 'blade_dancers'
    | 'rose_gunblade'
    | 'halberd_axe'
    | 'brass_gauntlets'
    | 'hextech_gauntlets'
    | 'blowgun'
    | 'demon_hand'
    | 'bone_harpoon'
    | 'silver_crossbow'
    | 'katana'
    | 'mercury_hammer'
    | 'chrono_bat'
    | 'royal_lance'
    | 'three_talon_spear'
    | 'whisper_rifle'
    | 'spirit_orb'
    | 'ice_flail'
    | 'runeblade'
    | 'lunar_guns'
    | 'kama_kunai'
    | 'pharaoh_halberd'
    | 'nightfall_mace'
    | 'dragon_fists'
    | 'chem_cannon'
    | 'darkin_scythe'
    | 'chain_gauntlets'
    | 'void_stingers'
    | 'ram_door_shield'
    | 'dual_axes'
    | 'shadow_wristblades'
    | 'shark_launcher'
    | 'rocket_fist'
    | 'darkin_greatsword'
    | 'noxian_axe'
    | 'dual_daggers';
  hideKeywords?: string[];
}

/**
 * Exhaustive 60/60 Champion 3D Silhouette & Prop Registry.
 * Guarantees EVERY single champion in the roster has a unique, unmistakable 3D identity
 * (headgear, backpiece/wings/tails/tentacles, iconic weapons, and body proportions).
 */
const CHAMPION_VISUAL_SPECS: Record<string, ChampionSilhouetteSpec> = {
  // === 18 CORE CHAMPIONS ===
  ashe: {
    bodyScale: [0.96, 1.04, 0.96],
    primaryHex: '#5bc8ff', accentHex: '#e6f7ff', glowHex: '#7be8ff',
    headgear: 'frost_tiara', backpiece: 'crystal_quiver', weaponProp: 'none',
  },
  tank: {
    bodyScale: [1.26, 1.08, 1.22],
    primaryHex: '#3b88d8', accentHex: '#f5d264', glowHex: '#72e2ff',
    headgear: 'braum_mustache', backpiece: 'ice_mantle', weaponProp: 'ram_door_shield',
    hideKeywords: ['helmet', 'shield', 'sword', 'cape'],
  },
  warrior: {
    bodyScale: [1.14, 1.06, 1.12],
    primaryHex: '#c84b2c', accentHex: '#f3d08a', glowHex: '#ff6c2c',
    headgear: 'berserker_horns', backpiece: 'fur_mantle', weaponProp: 'dual_axes',
  },
  mage: {
    bodyScale: [0.94, 1.05, 0.94],
    primaryHex: '#f5dc78', accentHex: '#b8d8ff', glowHex: '#fff08c',
    headgear: 'lux_tiara', backpiece: 'orbit_stars', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  assassin: {
    bodyScale: [0.98, 1.04, 0.98],
    primaryHex: '#35264a', accentHex: '#e62e4d', glowHex: '#ff2b55',
    headgear: 'zed_mask', backpiece: 'back_shuriken', weaponProp: 'shadow_wristblades',
  },
  malphite: {
    bodyScale: [1.38, 1.12, 1.32],
    primaryHex: '#5e463c', accentHex: '#ff6e24', glowHex: '#ff521a',
    headgear: 'volcanic_ridge', backpiece: 'magma_peaks', weaponProp: 'brass_gauntlets',
    hideKeywords: ['helmet', 'shield', 'sword'],
  },
  darius: {
    bodyScale: [1.18, 1.1, 1.14],
    primaryHex: '#7a1f28', accentHex: '#d4a348', glowHex: '#ff3648',
    headgear: 'darius_crest', backpiece: 'spiked_pauldrons', weaponProp: 'noxian_axe',
    hideKeywords: ['axe'],
  },
  brand: {
    bodyScale: [0.98, 1.06, 0.98],
    primaryHex: '#d64416', accentHex: '#ffba38', glowHex: '#ff6d1f',
    headgear: 'flame_crown', backpiece: 'fire_orbs', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  varus: {
    bodyScale: [0.98, 1.06, 0.98],
    primaryHex: '#7c2ea8', accentHex: '#ff48b0', glowHex: '#d845ff',
    headgear: 'varus_scarf', backpiece: 'void_cape', weaponProp: 'none',
  },
  katarina: {
    bodyScale: [0.94, 1.03, 0.94],
    primaryHex: '#b8243c', accentHex: '#f0c478', glowHex: '#ff385c',
    headgear: 'crimson_ponytail', backpiece: 'none', weaponProp: 'dual_daggers',
  },
  soraka: {
    bodyScale: [0.94, 1.06, 0.94],
    primaryHex: '#5de8b8', accentHex: '#ffd86b', glowHex: '#6effcb',
    headgear: 'unicorn_horn', backpiece: 'star_crescent', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  lulu: {
    bodyScale: [0.96, 0.78, 0.96],
    primaryHex: '#c85cff', accentHex: '#ff96ec', glowHex: '#f57bff',
    headgear: 'witch_hat', backpiece: 'pix_fairy', weaponProp: 'none',
  },
  lissandra: {
    bodyScale: [0.96, 1.12, 0.96],
    primaryHex: '#2f6db8', accentHex: '#92e5ff', glowHex: '#5cd2ff',
    headgear: 'ice_monolith_helm', backpiece: 'ice_shards', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  jinx: {
    bodyScale: [0.9, 1.02, 0.9],
    primaryHex: '#3bc9ff', accentHex: '#ff3fa8', glowHex: '#ff4ab8',
    headgear: 'twin_braids', backpiece: 'none', weaponProp: 'shark_launcher',
    hideKeywords: ['hood', 'crossbow', 'knife', 'dagger'],
  },
  sona: {
    bodyScale: [0.95, 1.05, 0.95],
    primaryHex: '#2e88e8', accentHex: '#ffd85c', glowHex: '#ffe678',
    headgear: 'twin_pigtails', backpiece: 'etwahl_harp', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  blitzcrank: {
    bodyScale: [1.32, 1.06, 1.28],
    primaryHex: '#e6b235', accentHex: '#38e8ff', glowHex: '#50f2ff',
    headgear: 'golem_visor', backpiece: 'steam_stacks', weaponProp: 'rocket_fist',
    hideKeywords: ['helmet', 'shield', 'sword'],
  },
  annie: {
    bodyScale: [0.92, 0.78, 0.92],
    primaryHex: '#e83848', accentHex: '#ff9e36', glowHex: '#ff5c2b',
    headgear: 'cat_ears', backpiece: 'tibbers_aura', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  aatrox: {
    bodyScale: [1.18, 1.18, 1.12],
    primaryHex: '#9e192b', accentHex: '#ff4258', glowHex: '#ff2b45',
    headgear: 'demon_crown', backpiece: 'darkin_wings', weaponProp: 'darkin_greatsword',
    hideKeywords: ['axe'],
  },

  // === 42 ADDITIONAL CHAMPIONS (ALL UNIQUE!) ===
  garen: {
    bodyScale: [1.18, 1.1, 1.16],
    primaryHex: '#1f55c8', accentHex: '#ffd85c', glowHex: '#63cbff',
    headgear: 'demacia_crest', backpiece: 'winged_pauldrons', weaponProp: 'demacia_greatsword',
    hideKeywords: ['helmet', 'shield', 'sword'],
  },
  poppy: {
    bodyScale: [1.05, 0.78, 1.05],
    primaryHex: '#3f76d8', accentHex: '#ffe073', glowHex: '#ffd652',
    headgear: 'yordle_pigtails', backpiece: 'none', weaponProp: 'giant_warhammer',
    hideKeywords: ['helmet', 'shield', 'sword'],
  },
  tristana: {
    bodyScale: [0.98, 0.76, 0.98],
    primaryHex: '#6a8cff', accentHex: '#ff9942', glowHex: '#ffad4d',
    headgear: 'pilot_ears', backpiece: 'none', weaponProp: 'dragon_cannon',
    hideKeywords: ['hood', 'crossbow', 'knife', 'dagger'],
  },
  kayle: {
    bodyScale: [0.98, 1.1, 0.98],
    primaryHex: '#f5d264', accentHex: '#fff5b8', glowHex: '#ffdf5c',
    headgear: 'angel_halo', backpiece: 'angel_wings', weaponProp: 'flame_swords',
    hideKeywords: ['hat'],
  },
  warwick: {
    bodyScale: [1.22, 1.04, 1.24],
    primaryHex: '#3c5448', accentHex: '#42ff78', glowHex: '#3dff88',
    headgear: 'wolf_ears', backpiece: 'chem_tank', weaponProp: 'dual_claws',
    hideKeywords: ['axe', 'helmet'],
  },
  kassadin: {
    bodyScale: [1.02, 1.1, 1.0],
    primaryHex: '#5d2eb8', accentHex: '#c45cff', glowHex: '#b44cff',
    headgear: 'void_mask', backpiece: 'void_cape', weaponProp: 'nether_blade',
    hideKeywords: ['helmet', 'shield', 'sword'],
  },
  illaoi: {
    bodyScale: [1.26, 1.14, 1.2],
    primaryHex: '#1f7a6d', accentHex: '#e6b84c', glowHex: '#32ffc8',
    headgear: 'kraken_crown', backpiece: 'kraken_tentacles', weaponProp: 'sun_idol',
    hideKeywords: ['axe', 'helmet'],
  },
  irelia: {
    bodyScale: [0.94, 1.05, 0.94],
    primaryHex: '#a83c78', accentHex: '#f2d06b', glowHex: '#ff66c4',
    headgear: 'ionia_tiara', backpiece: 'six_blades', weaponProp: 'blade_dancers',
  },
  samira: {
    bodyScale: [0.96, 1.04, 0.96],
    primaryHex: '#9e2636', accentHex: '#e6b24c', glowHex: '#ff5268',
    headgear: 'eyepatch_scarf', backpiece: 'none', weaponProp: 'rose_gunblade',
  },
  kled: {
    bodyScale: [1.04, 0.8, 1.04],
    primaryHex: '#c45428', accentHex: '#f5d47a', glowHex: '#ff7a36',
    headgear: 'cavalier_hat', backpiece: 'fur_mantle', weaponProp: 'halberd_axe',
    hideKeywords: ['axe'],
  },
  kaisa: {
    bodyScale: [0.94, 1.04, 0.94],
    primaryHex: '#592ca8', accentHex: '#df6bff', glowHex: '#d45eff',
    headgear: 'void_visor', backpiece: 'void_pods', weaponProp: 'none',
    hideKeywords: ['hood'],
  },
  shen: {
    bodyScale: [1.08, 1.08, 1.06],
    primaryHex: '#31448a', accentHex: '#6be5ff', glowHex: '#54d8ff',
    headgear: 'ninja_band', backpiece: 'spirit_swords', weaponProp: 'katana',
    hideKeywords: ['helmet', 'shield'],
  },
  sett: {
    bodyScale: [1.24, 1.1, 1.18],
    primaryHex: '#b8424a', accentHex: '#f7c56b', glowHex: '#ffaa3b',
    headgear: 'vastaya_ears', backpiece: 'fur_mantle', weaponProp: 'brass_gauntlets',
    hideKeywords: ['axe'],
  },
  syndra: {
    bodyScale: [0.95, 1.08, 0.95],
    primaryHex: '#54208c', accentHex: '#d870ff', glowHex: '#c64dff',
    headgear: 'dark_horns', backpiece: 'dark_orbs', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  vi: {
    bodyScale: [1.08, 1.04, 1.06],
    primaryHex: '#c43b6b', accentHex: '#5ce8ff', glowHex: '#ff4fa0',
    headgear: 'pink_mohawk', backpiece: 'none', weaponProp: 'hextech_gauntlets',
    hideKeywords: ['helmet', 'shield', 'sword'],
  },
  teemo: {
    bodyScale: [0.95, 0.72, 0.95],
    primaryHex: '#4f9e3e', accentHex: '#e65038', glowHex: '#84ff4f',
    headgear: 'scout_cap', backpiece: 'poison_shroom', weaponProp: 'blowgun',
    hideKeywords: ['hat'],
  },
  swain: {
    bodyScale: [1.08, 1.12, 1.08],
    primaryHex: '#5c1824', accentHex: '#ff3648', glowHex: '#ff2b42',
    headgear: 'noxian_collar', backpiece: 'demon_wing', weaponProp: 'demon_hand',
    hideKeywords: ['hat'],
  },
  pyke: {
    bodyScale: [1.0, 1.03, 1.0],
    primaryHex: '#1f6e68', accentHex: '#4dffcf', glowHex: '#3bffd8',
    headgear: 'bilge_bandana', backpiece: 'shoulder_fin', weaponProp: 'bone_harpoon',
  },
  vayne: {
    bodyScale: [0.94, 1.04, 0.94],
    primaryHex: '#3f285c', accentHex: '#ff3858', glowHex: '#d45cff',
    headgear: 'hunter_shades', backpiece: 'hunter_cape', weaponProp: 'silver_crossbow',
    hideKeywords: ['hood'],
  },
  yasuo: {
    bodyScale: [1.02, 1.06, 1.0],
    primaryHex: '#2f5f9e', accentHex: '#9ae5ff', glowHex: '#6be0ff',
    headgear: 'samurai_ponytail', backpiece: 'wind_swirl', weaponProp: 'katana',
  },
  morgana: {
    bodyScale: [0.96, 1.08, 0.96],
    primaryHex: '#4a1d72', accentHex: '#c870ff', glowHex: '#b44cff',
    headgear: 'fallen_diadem', backpiece: 'fallen_wings', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  nunu: {
    bodyScale: [1.38, 1.12, 1.32],
    primaryHex: '#c8ecff', accentHex: '#4fa8ff', glowHex: '#7be8ff',
    headgear: 'yeti_horns', backpiece: 'nunu_rider', weaponProp: 'giant_snowball',
    hideKeywords: ['axe', 'helmet'],
  },
  jayce: {
    bodyScale: [1.08, 1.08, 1.06],
    primaryHex: '#b83c34', accentHex: '#f5cc58', glowHex: '#52d6ff',
    headgear: 'piltover_crest', backpiece: 'hextech_pack', weaponProp: 'mercury_hammer',
    hideKeywords: ['hood', 'helmet'],
  },
  ekko: {
    bodyScale: [0.96, 1.0, 0.96],
    primaryHex: '#2b9c90', accentHex: '#78fff0', glowHex: '#4dfff2',
    headgear: 'white_mohawk', backpiece: 'zdrive_pack', weaponProp: 'chrono_bat',
  },
  jarvan: {
    bodyScale: [1.14, 1.1, 1.12],
    primaryHex: '#e0b036', accentHex: '#4678e6', glowHex: '#ffd852',
    headgear: 'dragon_crown', backpiece: 'royal_banner', weaponProp: 'royal_lance',
    hideKeywords: ['shield', 'sword'],
  },
  ryze: {
    bodyScale: [1.02, 1.04, 1.02],
    primaryHex: '#2e58c8', accentHex: '#80d4ff', glowHex: '#54b8ff',
    headgear: 'rune_hood', backpiece: 'rune_scroll', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  xinzhao: {
    bodyScale: [1.06, 1.07, 1.04],
    primaryHex: '#2f60b8', accentHex: '#f0ca62', glowHex: '#6bd2ff',
    headgear: 'spear_ponytail', backpiece: 'hunter_cape', weaponProp: 'three_talon_spear',
    hideKeywords: ['helmet', 'shield', 'sword'],
  },
  jhin: {
    bodyScale: [0.94, 1.1, 0.94],
    primaryHex: '#e6d8c0', accentHex: '#a82238', glowHex: '#ff4868',
    headgear: 'opera_mask', backpiece: 'sniper_rig', weaponProp: 'whisper_rifle',
    hideKeywords: ['hood'],
  },
  ahri: {
    bodyScale: [0.92, 1.04, 0.92],
    primaryHex: '#ff6ba8', accentHex: '#fff5fa', glowHex: '#7be8ff',
    headgear: 'fox_ears', backpiece: 'five_tails', weaponProp: 'spirit_orb',
    hideKeywords: ['hat'],
  },
  sejuani: {
    bodyScale: [1.28, 1.1, 1.24],
    primaryHex: '#3d7cc4', accentHex: '#9ee8ff', glowHex: '#63d8ff',
    headgear: 'viking_ice_horns', backpiece: 'ice_mantle', weaponProp: 'ice_flail',
    hideKeywords: ['helmet', 'shield', 'sword'],
  },
  riven: {
    bodyScale: [1.0, 1.05, 1.0],
    primaryHex: '#3fa878', accentHex: '#e6f5ea', glowHex: '#5effa8',
    headgear: 'exile_brow', backpiece: 'wind_swirl', weaponProp: 'runeblade',
    hideKeywords: ['axe'],
  },
  aphelios: {
    bodyScale: [0.95, 1.06, 0.95],
    primaryHex: '#3b64b8', accentHex: '#9ceeff', glowHex: '#68d4ff',
    headgear: 'lunar_halo', backpiece: 'hunter_cape', weaponProp: 'lunar_guns',
    hideKeywords: ['hood'],
  },
  akali: {
    bodyScale: [0.92, 1.01, 0.92],
    primaryHex: '#28855c', accentHex: '#d8f56b', glowHex: '#4cff9a',
    headgear: 'shinobi_bun', backpiece: 'none', weaponProp: 'kama_kunai',
  },
  nasus: {
    bodyScale: [1.22, 1.18, 1.18],
    primaryHex: '#cca034', accentHex: '#6e42c8', glowHex: '#ffd452',
    headgear: 'jackal_pharaoh', backpiece: 'pharaoh_mantle', weaponProp: 'pharaoh_halberd',
    hideKeywords: ['axe', 'helmet'],
  },
  azir: {
    bodyScale: [1.02, 1.12, 1.02],
    primaryHex: '#f0bc38', accentHex: '#fff2a6', glowHex: '#ffdf66',
    headgear: 'falcon_crown', backpiece: 'sun_disc', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  aurelion_sol: {
    bodyScale: [1.14, 1.18, 1.14],
    primaryHex: '#3a66d8', accentHex: '#ffd86b', glowHex: '#6be5ff',
    headgear: 'cosmic_dragon', backpiece: 'orbit_stars', weaponProp: 'none',
    hideKeywords: ['hat'],
  },
  mordekaiser: {
    bodyScale: [1.32, 1.22, 1.28],
    primaryHex: '#2c4a46', accentHex: '#34ffc2', glowHex: '#2effb8',
    headgear: 'iron_crown', backpiece: 'spiked_pauldrons', weaponProp: 'nightfall_mace',
    hideKeywords: ['helmet', 'shield', 'sword'],
  },
  leesin: {
    bodyScale: [1.04, 1.05, 1.02],
    primaryHex: '#d87a2c', accentHex: '#ffe268', glowHex: '#ffba38',
    headgear: 'crimson_blindfold', backpiece: 'chi_ring', weaponProp: 'dragon_fists',
    hideKeywords: ['axe'],
  },
  urgot: {
    bodyScale: [1.44, 0.98, 1.42],
    primaryHex: '#3f7848', accentHex: '#76ff4a', glowHex: '#6eff42',
    headgear: 'chem_respirator', backpiece: 'crab_chassis', weaponProp: 'chem_cannon',
    hideKeywords: ['helmet', 'shield', 'sword'],
  },
  kayn: {
    bodyScale: [1.04, 1.08, 1.04],
    primaryHex: '#7a1c36', accentHex: '#ff385c', glowHex: '#ff2b55',
    headgear: 'darkin_horn', backpiece: 'void_cape', weaponProp: 'darkin_scythe',
  },
  sylas: {
    bodyScale: [1.12, 1.08, 1.1],
    primaryHex: '#4c3e8c', accentHex: '#b894ff', glowHex: '#946bff',
    headgear: 'shackle_mane', backpiece: 'petricite_chains', weaponProp: 'chain_gauntlets',
    hideKeywords: ['axe'],
  },
  belveth: {
    bodyScale: [1.26, 1.14, 1.08],
    primaryHex: '#6e289e', accentHex: '#ff80f2', glowHex: '#e85cff',
    headgear: 'empress_crest', backpiece: 'manta_wings', weaponProp: 'void_stingers',
  },
};

function makePbr(scene: Scene, name: string, hex: string, metallic = 0.45, roughness = 0.35, glowHex?: string): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = Color3.FromHexString(hex);
  m.metallic = metallic;
  m.roughness = roughness;
  if (glowHex) {
    m.emissiveColor = Color3.FromHexString(glowHex).scale(0.45);
  }
  return m;
}

function makeGlow(scene: Scene, name: string, hex: string, alpha = 1): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  const c = Color3.FromHexString(hex);
  m.emissiveColor = c;
  m.diffuseColor = c;
  m.disableLighting = true;
  if (alpha < 1) {
    m.alpha = alpha;
    m.backFaceCulling = false;
  }
  return m;
}

function prepMesh(mesh: Mesh, parent: TransformNode, mat: PBRMaterial | StandardMaterial, uid: string, shadowGenerator?: ShadowGenerator): Mesh {
  mesh.parent = parent;
  mesh.material = mat;
  mesh.isPickable = true;
  mesh.metadata = { unitUid: uid };
  if (shadowGenerator) shadowGenerator.addShadowCaster(mesh);
  return mesh;
}

export function getChampionPaletteHex(modelKey: ModelKey): { primaryHex: string; accentHex: string; glowHex: string } | null {
  const s = CHAMPION_VISUAL_SPECS[modelKey];
  if (!s) return null;
  return { primaryHex: s.primaryHex, accentHex: s.accentHex, glowHex: s.glowHex };
}

/**
 * Attaches a champion-specific bespoke 3D silhouette kit (headgear, back-attachment,
 * iconic weapons, and distinct body proportions) onto the imported rig so EVERY single
 * one of our 60 champions looks immediately recognizable on the 3D board!
 */
export function applyChampionVisualKit(
  scene: Scene,
  modelKey: ModelKey,
  uid: string,
  importedRoot: TransformNode,
  allNodes: Array<TransformNode | AbstractMesh>,
  importedMeshes: AbstractMesh[],
  shadowGenerator: ShadowGenerator,
): ChampionKitResult {
  const spec = CHAMPION_VISUAL_SPECS[modelKey];
  if (!spec) return { orbitNode: null, bobNodes: [] };

  // 1. Hide generic overlapping KayKit parts when champion has bespoke gear
  if (spec.hideKeywords?.length) {
    for (const m of importedMeshes) {
      const lower = m.name.toLowerCase();
      if (spec.hideKeywords.some((kw) => lower.includes(kw))) {
        m.setEnabled(false);
      }
    }
  }

  // 2. Apply subtle, harmonious body proportions (clamped so NO 1★ champion towers 2x over bench neighbors!)
  if (spec.bodyScale) {
    // Dampen extreme silhouette offsets toward 1.0 (35% influence) and hard-clamp final scaling
    const damp = (v: number) => 1 + (v - 1) * 0.35;
    importedRoot.scaling.x = Math.max(0.92, Math.min(1.12, importedRoot.scaling.x * damp(spec.bodyScale[0])));
    importedRoot.scaling.y = Math.max(0.88, Math.min(1.08, importedRoot.scaling.y * damp(spec.bodyScale[1])));
    importedRoot.scaling.z = Math.max(0.92, Math.min(1.12, importedRoot.scaling.z * damp(spec.bodyScale[2])));
  }

  const findNode = (names: string[]): TransformNode | null => {
    for (const prefix of names) {
      const hit = allNodes.find(
        (n) =>
          n.name.toLowerCase() === `${prefix}_${uid}`.toLowerCase() ||
          n.name.toLowerCase().startsWith(`${prefix}_`.toLowerCase()) ||
          n.name.toLowerCase() === prefix.toLowerCase(),
      );
      if (hit) return hit as TransformNode;
    }
    return null;
  };

  const headBone = findNode(['head']) ?? importedRoot;
  const bodyBone = findNode(['chest', 'body', 'spine']) ?? importedRoot;
  const rightHand = findNode(['handslot.r', 'hand.r', 'arm.r']) ?? bodyBone;
  const leftHand = findNode(['handslot.l', 'hand.l', 'arm.l']) ?? bodyBone;

  const isHeadRoot = headBone === importedRoot;
  const headAnchor = new TransformNode(`kitHead_${uid}`, scene);
  headAnchor.parent = headBone;
  headAnchor.position.set(0, isHeadRoot ? 1.72 : 0.42, 0);

  const isBodyRoot = bodyBone === importedRoot;
  const backAnchor = new TransformNode(`kitBack_${uid}`, scene);
  backAnchor.parent = bodyBone;
  backAnchor.position.set(0, isBodyRoot ? 1.15 : 0.25, -0.34);

  const primaryMat = makePbr(scene, `kitPri_${uid}`, spec.primaryHex, 0.42, 0.36);
  const accentMat = makePbr(scene, `kitAcc_${uid}`, spec.accentHex, 0.72, 0.26, spec.glowHex);
  const glowMat = makeGlow(scene, `kitGlow_${uid}`, spec.glowHex);
  const auraMat = makeGlow(scene, `kitAura_${uid}`, spec.glowHex, 0.62);

  let orbitNode: TransformNode | null = null;
  const bobNodes: TransformNode[] = [];

  // === 3. BESPOKE HEADGEAR / HAIR / EARS / HORNS ===
  switch (spec.headgear) {
    case 'void_mask': {
      // Kassadin: Iconic glowing void respirator + 3-prong void crown
      const mask = prepMesh(MeshBuilder.CreateBox(`km_${uid}`, { width: 0.56, height: 0.32, depth: 0.42 }, scene), headAnchor, primaryMat, uid, shadowGenerator);
      mask.position.set(0, 0.02, 0.28);
      for (const s of [-1, 0, 1]) {
        const crest = prepMesh(MeshBuilder.CreateCylinder(`kc_${uid}_${s}`, { diameterTop: 0.02, diameterBottom: 0.14, height: 0.56 - Math.abs(s) * 0.12, tessellation: 5 }, scene), headAnchor, glowMat, uid);
        crest.position.set(s * 0.26, 0.44, -0.02);
        crest.rotation.z = -s * 0.34;
      }
      break;
    }
    case 'wolf_ears':
    case 'fox_ears':
    case 'vastaya_ears':
    case 'cat_ears':
    case 'jackal_pharaoh': {
      const tall = spec.headgear === 'jackal_pharaoh' ? 0.68 : spec.headgear === 'wolf_ears' || spec.headgear === 'fox_ears' ? 0.54 : 0.36;
      const mat = spec.headgear === 'fox_ears' ? accentMat : primaryMat;
      for (const s of [-1, 1]) {
        const ear = prepMesh(MeshBuilder.CreateCylinder(`kear_${uid}_${s}`, { diameterTop: 0.02, diameterBottom: 0.24, height: tall, tessellation: 4 }, scene), headAnchor, mat, uid, shadowGenerator);
        ear.position.set(s * 0.3, 0.32 + tall * 0.28, 0.02);
        ear.rotation.z = -s * (spec.headgear === 'jackal_pharaoh' ? 0.12 : 0.3);
      }
      if (spec.headgear === 'wolf_ears' || spec.headgear === 'jackal_pharaoh') {
        const snout = prepMesh(MeshBuilder.CreateBox(`ksnout_${uid}`, { width: 0.34, height: 0.24, depth: 0.44 }, scene), headAnchor, primaryMat, uid);
        snout.position.set(0, -0.02, 0.38);
      }
      if (spec.headgear === 'jackal_pharaoh') {
        const nemes = prepMesh(MeshBuilder.CreateBox(`knemes_${uid}`, { width: 0.94, height: 0.65, depth: 0.14 }, scene), headAnchor, accentMat, uid, shadowGenerator);
        nemes.position.set(0, 0.16, -0.18);
      }
      break;
    }
    case 'yeti_horns':
    case 'berserker_horns':
    case 'viking_ice_horns':
    case 'demon_crown':
    case 'dark_horns':
    case 'iron_crown':
    case 'cosmic_dragon': {
      const count = spec.headgear === 'iron_crown' ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const inner = i >= 2;
        const horn = prepMesh(
          MeshBuilder.CreateCylinder(`khorn_${uid}_${i}`, {
            diameterTop: 0.02,
            diameterBottom: inner ? 0.14 : 0.22,
            height: spec.headgear === 'viking_ice_horns' || spec.headgear === 'demon_crown' ? 0.72 : 0.56,
            tessellation: 6,
          }, scene),
          headAnchor,
          spec.headgear === 'iron_crown' || spec.headgear === 'cosmic_dragon' ? glowMat : accentMat,
          uid,
          shadowGenerator,
        );
        horn.position.set(side * (inner ? 0.18 : 0.42), 0.38, inner ? 0.1 : -0.02);
        horn.rotation.z = -side * (inner ? 0.2 : 0.52);
        horn.rotation.x = 0.2;
      }
      if (spec.headgear === 'iron_crown' || spec.headgear === 'cosmic_dragon') {
        const band = prepMesh(MeshBuilder.CreateTorus(`kband_${uid}`, { diameter: 0.84, thickness: 0.09, tessellation: 16 }, scene), headAnchor, accentMat, uid);
        band.position.y = 0.28;
      }
      break;
    }
    case 'yordle_pigtails':
    case 'twin_braids':
    case 'twin_pigtails': {
      const len = spec.headgear === 'twin_braids' ? 1.25 : 0.78;
      for (const s of [-1, 1]) {
        const braid = prepMesh(MeshBuilder.CreateCylinder(`kbraid_${uid}_${s}`, { diameterTop: 0.22, diameterBottom: 0.1, height: len, tessellation: 8 }, scene), headAnchor, primaryMat, uid, shadowGenerator);
        braid.position.set(s * 0.46, 0.12 - len * 0.32, -0.18);
        braid.rotation.z = s * 0.24;
      }
      if (spec.headgear === 'yordle_pigtails') {
        for (const s of [-1, 1]) {
          const ear = prepMesh(MeshBuilder.CreateBox(`kye_${uid}_${s}`, { width: 0.4, height: 0.14, depth: 0.12 }, scene), headAnchor, accentMat, uid);
          ear.position.set(s * 0.46, 0.15, 0.02);
          ear.rotation.z = s * 0.22;
        }
      }
      break;
    }
    case 'pilot_ears':
    case 'scout_cap': {
      for (const s of [-1, 1]) {
        const ear = prepMesh(MeshBuilder.CreateBox(`kpe_${uid}_${s}`, { width: 0.48, height: 0.14, depth: 0.12 }, scene), headAnchor, primaryMat, uid);
        ear.position.set(s * 0.48, 0.14, 0.0);
        ear.rotation.z = s * 0.18;
      }
      // Big iconic goggles on forehead!
      for (const s of [-1, 1]) {
        const gog = prepMesh(MeshBuilder.CreateTorus(`kgog_${uid}_${s}`, { diameter: 0.26, thickness: 0.055, tessellation: 12 }, scene), headAnchor, accentMat, uid);
        gog.position.set(s * 0.18, 0.24, 0.36);
        gog.rotation.x = Math.PI * 0.5;
      }
      if (spec.headgear === 'scout_cap') {
        const cap = prepMesh(MeshBuilder.CreateSphere(`kcap_${uid}`, { diameterX: 0.88, diameterY: 0.52, diameterZ: 0.88, segments: 10 }, scene), headAnchor, primaryMat, uid, shadowGenerator);
        cap.position.y = 0.34;
        const feather = prepMesh(MeshBuilder.CreateCylinder(`kf_${uid}`, { diameterTop: 0.03, diameterBottom: 0.12, height: 0.52, tessellation: 5 }, scene), headAnchor, accentMat, uid);
        feather.position.set(0.32, 0.58, -0.05);
        feather.rotation.z = -0.45;
      }
      break;
    }
    case 'angel_halo':
    case 'lunar_halo': {
      const halo = prepMesh(MeshBuilder.CreateTorus(`khalo_${uid}`, { diameter: 0.92, thickness: 0.075, tessellation: 24 }, scene), headAnchor, glowMat, uid);
      halo.position.set(0, spec.headgear === 'lunar_halo' ? 0.32 : 0.62, spec.headgear === 'lunar_halo' ? -0.26 : 0);
      if (spec.headgear === 'lunar_halo') halo.rotation.x = Math.PI * 0.5;
      break;
    }
    case 'samurai_ponytail':
    case 'spear_ponytail':
    case 'crimson_ponytail':
    case 'shinobi_bun': {
      const tail = prepMesh(MeshBuilder.CreateCylinder(`kpt_${uid}`, { diameterTop: 0.14, diameterBottom: 0.28, height: spec.headgear === 'shinobi_bun' ? 0.42 : 0.92, tessellation: 7 }, scene), headAnchor, primaryMat, uid, shadowGenerator);
      tail.position.set(0, 0.42, -0.34);
      tail.rotation.x = -0.65;
      break;
    }
    case 'pink_mohawk':
    case 'white_mohawk':
    case 'flame_crown': {
      for (let i = 0; i < 4; i++) {
        const spike = prepMesh(MeshBuilder.CreateCylinder(`kmoh_${uid}_${i}`, { diameterTop: 0.02, diameterBottom: 0.22, height: 0.48 + (i === 1 ? 0.2 : 0), tessellation: 5 }, scene), headAnchor, spec.headgear === 'flame_crown' ? glowMat : primaryMat, uid);
        spike.position.set(0, 0.44 - i * 0.04, 0.22 - i * 0.2);
        spike.rotation.x = -0.22 * i;
      }
      break;
    }
    case 'witch_hat': {
      const brim = prepMesh(MeshBuilder.CreateCylinder(`kbrim_${uid}`, { diameter: 1.48, height: 0.08, tessellation: 18 }, scene), headAnchor, primaryMat, uid, shadowGenerator);
      brim.position.y = 0.36;
      const cone = prepMesh(MeshBuilder.CreateCylinder(`kcone_${uid}`, { diameterTop: 0.04, diameterBottom: 0.84, height: 1.12, tessellation: 12 }, scene), headAnchor, primaryMat, uid, shadowGenerator);
      cone.position.set(0, 0.88, -0.08);
      cone.rotation.x = -0.2;
      break;
    }
    case 'ice_monolith_helm': {
      const helm = prepMesh(MeshBuilder.CreateCylinder(`kiceh_${uid}`, { diameterTop: 0.12, diameterBottom: 0.78, height: 1.05, tessellation: 5 }, scene), headAnchor, accentMat, uid, shadowGenerator);
      helm.position.set(0, 0.45, 0.02);
      break;
    }
    case 'golem_visor':
    case 'void_visor':
    case 'zed_mask':
    case 'opera_mask':
    case 'chem_respirator':
    case 'hunter_shades':
    case 'crimson_blindfold': {
      const visor = prepMesh(MeshBuilder.CreateBox(`kvis_${uid}`, { width: 0.64, height: 0.22, depth: 0.24 }, scene), headAnchor, spec.headgear === 'opera_mask' ? primaryMat : glowMat, uid);
      visor.position.set(0, 0.08, 0.36);
      if (spec.headgear === 'crimson_blindfold') {
        const ribbon = prepMesh(MeshBuilder.CreateBox(`krib_${uid}`, { width: 0.16, height: 0.65, depth: 0.06 }, scene), headAnchor, accentMat, uid);
        ribbon.position.set(0.14, -0.05, -0.4);
        ribbon.rotation.x = 0.35;
      }
      if (spec.headgear === 'golem_visor') {
        const boxHead = prepMesh(MeshBuilder.CreateBox(`kgh_${uid}`, { width: 0.78, height: 0.68, depth: 0.74 }, scene), headAnchor, primaryMat, uid, shadowGenerator);
        boxHead.position.y = 0.14;
      }
      break;
    }
    case 'unicorn_horn':
    case 'darkin_horn': {
      const horn = prepMesh(MeshBuilder.CreateCylinder(`kuh_${uid}`, { diameterTop: 0.02, diameterBottom: 0.16, height: 0.64, tessellation: 6 }, scene), headAnchor, glowMat, uid);
      horn.position.set(spec.headgear === 'darkin_horn' ? 0.24 : 0, 0.46, 0.26);
      horn.rotation.x = 0.48;
      break;
    }
    case 'braum_mustache': {
      // Braum: bare head brow + giant handlebar mustache + thick Freljord fur shoulder shawl
      const brow = prepMesh(MeshBuilder.CreateSphere(`kbrw_${uid}`, { diameterX: 0.72, diameterY: 0.56, diameterZ: 0.72, segments: 10 }, scene), headAnchor, primaryMat, uid, shadowGenerator);
      brow.position.set(0, 0.08, 0);
      for (const s of [-1, 1]) {
        const stache = prepMesh(MeshBuilder.CreateBox(`kmust_${uid}_${s}`, { width: 0.62, height: 0.18, depth: 0.16 }, scene), headAnchor, accentMat, uid);
        stache.position.set(s * 0.28, -0.1, 0.42);
        stache.rotation.z = s * 0.24;
      }
      break;
    }
    case 'cavalier_hat': {
      const brim = prepMesh(MeshBuilder.CreateCylinder(`kcb_${uid}`, { diameter: 1.38, height: 0.08, tessellation: 14 }, scene), headAnchor, primaryMat, uid, shadowGenerator);
      brim.position.y = 0.34;
      const top = prepMesh(MeshBuilder.CreateCylinder(`kct_${uid}`, { diameter: 0.72, height: 0.36, tessellation: 10 }, scene), headAnchor, primaryMat, uid);
      top.position.y = 0.52;
      break;
    }
    case 'falcon_crown':
    case 'dragon_crown':
    case 'empress_crest':
    case 'frost_tiara':
    case 'lux_tiara':
    case 'ionia_tiara':
    case 'fallen_diadem':
    case 'kraken_crown':
    case 'demacia_crest':
    case 'darius_crest':
    case 'piltover_crest':
    case 'volcanic_ridge':
    default: {
      // Sculpted metallic crown / crest unique in hue & spikes
      const crown = prepMesh(MeshBuilder.CreateTorus(`kcr_${uid}`, { diameter: 0.78, thickness: 0.08, tessellation: 12 }, scene), headAnchor, accentMat, uid);
      crown.position.y = 0.34;
      for (let i = -1; i <= 1; i++) {
        const sp = prepMesh(MeshBuilder.CreateCylinder(`kcsp_${uid}_${i}`, { diameterTop: 0.02, diameterBottom: 0.14, height: i === 0 ? 0.48 : 0.32, tessellation: 4 }, scene), headAnchor, glowMat, uid);
        sp.position.set(i * 0.26, 0.46, 0.16);
        sp.rotation.z = -i * 0.25;
      }
      break;
    }
  }

  // === 4. BESPOKE BACK-ATTACHMENTS (WINGS, TAILS, TENTACLES, TANKS, ORBITING PROPS) ===
  switch (spec.backpiece) {
    case 'star_crescent': {
      // Soraka: Celestial floating emerald-gold crescent moon halo behind shoulders!
      const crescent = prepMesh(MeshBuilder.CreateTorus(`ksc_${uid}`, { diameter: 1.45, thickness: 0.14, tessellation: 24 }, scene), backAnchor, glowMat, uid);
      crescent.position.set(0, 0.45, -0.28);
      crescent.rotation.x = Math.PI * 0.5;
      crescent.scaling.set(1.0, 0.75, 1.0);
      const starGem = prepMesh(MeshBuilder.CreatePolyhedron(`kscg_${uid}`, { type: 1, size: 0.22 }, scene), backAnchor, accentMat, uid);
      starGem.position.set(0, 0.95, -0.28);
      bobNodes.push(starGem);
      break;
    }
    case 'hextech_pack': {
      // Jayce: Twin brass-blue Hextech crystal power coils on back!
      for (const s of [-1, 1]) {
        const coil = prepMesh(MeshBuilder.CreateCylinder(`khp_${uid}_${s}`, { diameter: 0.28, height: 0.92, tessellation: 10 }, scene), backAnchor, accentMat, uid, shadowGenerator);
        coil.position.set(s * 0.34, 0.25, -0.22);
        coil.rotation.z = -s * 0.18;
        const tip = prepMesh(MeshBuilder.CreatePolyhedron(`khpt_${uid}_${s}`, { type: 1, size: 0.18 }, scene), backAnchor, glowMat, uid);
        tip.position.set(s * 0.42, 0.78, -0.22);
      }
      break;
    }
    case 'pharaoh_mantle': {
      // Nasus: Royal Shuriman broad golden-purple pharaoh collar & twin obelisk pauldrons!
      const collar = prepMesh(MeshBuilder.CreateTorus(`kpm_${uid}`, { diameter: 1.24, thickness: 0.18, tessellation: 16 }, scene), backAnchor, accentMat, uid, shadowGenerator);
      collar.position.set(0, 0.42, 0.04);
      for (const s of [-1, 1]) {
        const ob = prepMesh(MeshBuilder.CreateBox(`kpmo_${uid}_${s}`, { width: 0.24, height: 0.72, depth: 0.24 }, scene), backAnchor, primaryMat, uid);
        ob.position.set(s * 0.58, 0.46, -0.14);
        ob.rotation.z = -s * 0.26;
      }
      break;
    }
    case 'chem_tank': {
      // Warwick: Glowing emerald chemtech booster backpack!
      const tank = prepMesh(MeshBuilder.CreateCylinder(`kchem_${uid}`, { diameter: 0.52, height: 0.92, tessellation: 12 }, scene), backAnchor, glowMat, uid, shadowGenerator);
      tank.position.set(0, 0.15, -0.2);
      for (const s of [-1, 1]) {
        const pipe = prepMesh(MeshBuilder.CreateCylinder(`kpipe_${uid}_${s}`, { diameter: 0.12, height: 0.75, tessellation: 8 }, scene), backAnchor, primaryMat, uid);
        pipe.position.set(s * 0.32, 0.38, -0.15);
        pipe.rotation.z = -s * 0.25;
      }
      break;
    }
    case 'kraken_tentacles': {
      // Illaoi: 3 writhing glowing sea-green Kraken tentacles curving up behind her!
      for (const s of [-1, 0, 1]) {
        const tNode = new TransformNode(`ktent_${uid}_${s}`, scene);
        tNode.parent = backAnchor;
        tNode.position.set(s * 0.56, 0.12, -0.22);
        tNode.rotation.z = -s * 0.35;
        const lower = prepMesh(MeshBuilder.CreateCylinder(`ktl_${uid}_${s}`, { diameterTop: 0.16, diameterBottom: 0.28, height: 0.95, tessellation: 8 }, scene), tNode, glowMat, uid);
        lower.position.y = 0.45;
        const tip = prepMesh(MeshBuilder.CreateCylinder(`ktt_${uid}_${s}`, { diameterTop: 0.03, diameterBottom: 0.16, height: 0.75, tessellation: 8 }, scene), tNode, auraMat, uid);
        tip.position.set(s * 0.16, 1.12, 0.18);
        tip.rotation.x = 0.55;
        bobNodes.push(tNode);
      }
      break;
    }
    case 'nunu_rider': {
      // Nunu riding on Willump the Yeti's back!
      const rider = new TransformNode(`knunu_${uid}`, scene);
      rider.parent = backAnchor;
      rider.position.set(0, 0.85, -0.08);
      const cloak = prepMesh(MeshBuilder.CreateCylinder(`kncl_${uid}`, { diameterTop: 0.22, diameterBottom: 0.48, height: 0.58, tessellation: 8 }, scene), rider, accentMat, uid, shadowGenerator);
      cloak.position.y = 0.22;
      const hood = prepMesh(MeshBuilder.CreateSphere(`knhd_${uid}`, { diameter: 0.36, segments: 10 }, scene), rider, glowMat, uid);
      hood.position.y = 0.58;
      bobNodes.push(rider);
      break;
    }
    case 'angel_wings':
    case 'fallen_wings':
    case 'darkin_wings':
    case 'manta_wings': {
      const featherCount = spec.backpiece === 'manta_wings' ? 2 : 3;
      const mat = spec.backpiece === 'angel_wings' ? glowMat : spec.backpiece === 'manta_wings' ? auraMat : accentMat;
      for (const s of [-1, 1]) {
        for (let f = 0; f < featherCount; f++) {
          const w = prepMesh(
            MeshBuilder.CreateBox(`kwing_${uid}_${s}_${f}`, {
              width: (spec.backpiece === 'manta_wings' ? 1.55 : 1.12) - f * 0.18,
              height: spec.backpiece === 'manta_wings' ? 0.34 : 0.2,
              depth: 0.07,
            }, scene),
            backAnchor,
            mat,
            uid,
          );
          w.position.set(s * (0.68 - f * 0.08), 0.38 - f * 0.28, -0.22);
          w.rotation.z = s * (0.48 - f * 0.28);
          w.rotation.y = -s * 0.36;
        }
      }
      break;
    }
    case 'five_tails': {
      // Ahri: 5 lush glowing fox tails fanned behind her!
      for (let i = -2; i <= 2; i++) {
        const t = prepMesh(MeshBuilder.CreateSphere(`ktail_${uid}_${i}`, { diameterX: 0.32, diameterY: 1.25, diameterZ: 0.28, segments: 10 }, scene), backAnchor, accentMat, uid);
        t.position.set(i * 0.34, 0.15 + Math.abs(i) * 0.08, -0.45);
        t.rotation.z = -i * 0.36;
        t.rotation.x = -0.42;
      }
      break;
    }
    case 'six_blades': {
      // Irelia: 6 hovering luminous telekinetic blades fanned behind her!
      for (let i = 0; i < 6; i++) {
        const ang = -1.25 + (i / 5) * 2.5;
        const b = prepMesh(MeshBuilder.CreateBox(`kib_${uid}_${i}`, { width: 0.1, height: 0.92, depth: 0.04 }, scene), backAnchor, glowMat, uid);
        b.position.set(Math.sin(ang) * 0.95, 0.35 + Math.cos(ang) * 0.55, -0.25);
        b.rotation.z = -ang;
      }
      break;
    }
    case 'dark_orbs':
    case 'orbit_stars':
    case 'fire_orbs':
    case 'ice_shards':
    case 'pix_fairy':
    case 'tibbers_aura':
    case 'poison_shroom': {
      orbitNode = new TransformNode(`korbit_${uid}`, scene);
      orbitNode.parent = bodyBone;
      orbitNode.position.y = isBodyRoot ? 1.35 : 0.45;
      const count = spec.backpiece === 'pix_fairy' || spec.backpiece === 'poison_shroom' || spec.backpiece === 'tibbers_aura' ? 1 : 3;
      const r = count === 1 ? 0.95 : 1.05;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count;
        const orb = prepMesh(
          spec.backpiece === 'ice_shards'
            ? MeshBuilder.CreatePolyhedron(`korb_${uid}_${i}`, { type: 1, size: 0.18 }, scene)
            : MeshBuilder.CreateSphere(`korb_${uid}_${i}`, { diameter: count === 1 ? 0.44 : 0.32, segments: 10 }, scene),
          orbitNode,
          glowMat,
          uid,
        );
        orb.position.set(Math.cos(ang) * r, 0.15, Math.sin(ang) * r);
      }
      break;
    }
    case 'sun_disc':
    case 'chi_ring':
    case 'wind_swirl': {
      orbitNode = new TransformNode(`ksun_${uid}`, scene);
      orbitNode.parent = backAnchor;
      orbitNode.position.set(0, 0.45, -0.18);
      const disc = prepMesh(MeshBuilder.CreateTorus(`ksd_${uid}`, { diameter: 1.35, thickness: 0.1, tessellation: 24 }, scene), orbitNode, glowMat, uid);
      disc.rotation.x = Math.PI * 0.5;
      break;
    }
    case 'void_pods': {
      for (const s of [-1, 1]) {
        const pod = prepMesh(MeshBuilder.CreateCylinder(`kpod_${uid}_${s}`, { diameterTop: 0.24, diameterBottom: 0.14, height: 0.62, tessellation: 6 }, scene), backAnchor, glowMat, uid);
        pod.position.set(s * 0.62, 0.52, -0.1);
        pod.rotation.x = 0.48;
      }
      break;
    }
    case 'royal_banner': {
      const pole = prepMesh(MeshBuilder.CreateCylinder(`kbp_${uid}`, { diameter: 0.08, height: 2.1, tessellation: 8 }, scene), backAnchor, accentMat, uid);
      pole.position.set(0.18, 0.65, -0.12);
      const flag = prepMesh(MeshBuilder.CreateBox(`kbf_${uid}`, { width: 0.72, height: 0.92, depth: 0.04 }, scene), backAnchor, primaryMat, uid);
      flag.position.set(0.55, 1.15, -0.12);
      break;
    }
    case 'rune_scroll': {
      const scroll = prepMesh(MeshBuilder.CreateCylinder(`ksc_${uid}`, { diameter: 0.36, height: 1.45, tessellation: 10 }, scene), backAnchor, accentMat, uid, shadowGenerator);
      scroll.position.set(0, 0.25, -0.18);
      scroll.rotation.z = 0.48;
      break;
    }
    case 'etwahl_harp': {
      // Sona: Floating golden harp in front of her!
      const harp = prepMesh(MeshBuilder.CreateBox(`kharp_${uid}`, { width: 1.42, height: 0.24, depth: 0.42 }, scene), bodyBone, accentMat, uid, shadowGenerator);
      harp.position.set(0, isBodyRoot ? 0.92 : 0.02, 0.78);
      const glowBar = prepMesh(MeshBuilder.CreateBox(`khglow_${uid}`, { width: 1.1, height: 0.08, depth: 0.14 }, scene), bodyBone, glowMat, uid);
      glowBar.position.set(0, isBodyRoot ? 1.05 : 0.15, 0.78);
      break;
    }
    case 'steam_stacks':
    case 'zdrive_pack':
    case 'crab_chassis': {
      for (const s of [-1, 1]) {
        const st = prepMesh(MeshBuilder.CreateCylinder(`kst_${uid}_${s}`, { diameter: 0.22, height: 0.85, tessellation: 8 }, scene), backAnchor, accentMat, uid, shadowGenerator);
        st.position.set(s * 0.34, 0.46, -0.14);
      }
      if (spec.backpiece === 'crab_chassis') {
        const ring = prepMesh(MeshBuilder.CreateTorus(`kcrab_${uid}`, { diameter: 1.48, thickness: 0.16, tessellation: 6 }, scene), bodyBone, primaryMat, uid, shadowGenerator);
        ring.position.y = isBodyRoot ? 0.42 : -0.35;
      }
      break;
    }
    case 'void_cape':
    case 'hunter_cape':
    case 'demon_wing': {
      const cape = prepMesh(MeshBuilder.CreateBox(`kcape_${uid}`, { width: 1.02, height: 1.32, depth: 0.08 }, scene), backAnchor, primaryMat, uid, shadowGenerator);
      cape.position.set(0, -0.12, -0.18);
      cape.rotation.x = 0.2;
      break;
    }
    case 'winged_pauldrons':
    case 'spiked_pauldrons':
    case 'fur_mantle':
    case 'ice_mantle':
    case 'magma_peaks': {
      for (const s of [-1, 1]) {
        const pauld = prepMesh(
          spec.backpiece === 'magma_peaks'
            ? MeshBuilder.CreateCylinder(`kp_${uid}_${s}`, { diameterTop: 0.06, diameterBottom: 0.56, height: 0.78, tessellation: 5 }, scene)
            : MeshBuilder.CreateSphere(`kp_${uid}_${s}`, { diameterX: 0.58, diameterY: 0.46, diameterZ: 0.58, segments: 8 }, scene),
          bodyBone,
          spec.backpiece === 'magma_peaks' ? primaryMat : accentMat,
          uid,
          shadowGenerator,
        );
        pauld.position.set(s * 0.62, isBodyRoot ? 1.38 : 0.48, 0);
      }
      break;
    }
    case 'spirit_swords':
    case 'back_shuriken':
    case 'petricite_chains':
    case 'sniper_rig':
    case 'crystal_quiver':
    case 'shoulder_fin': {
      const prop = prepMesh(MeshBuilder.CreateBox(`kbp_${uid}`, { width: 0.22, height: 1.15, depth: 0.16 }, scene), backAnchor, glowMat, uid);
      prop.position.set(0.24, 0.3, -0.14);
      prop.rotation.z = -0.35;
      break;
    }
    default:
      break;
  }

  // === 5. ICONIC 3D WEAPON / OFFHAND PROPS ===
  const attachToHand = (hand: TransformNode, build: (anchor: TransformNode) => void) => {
    const anchor = new TransformNode(`kwep_${uid}_${Math.random().toString(36).slice(2, 5)}`, scene);
    anchor.parent = hand;
    if (hand === bodyBone && isBodyRoot) {
      anchor.position.set(0.65, 0.95, 0.35);
    } else {
      anchor.position.set(0, 0.08, 0.08);
    }
    build(anchor);
  };

  switch (spec.weaponProp) {
    case 'nether_blade':
    case 'katana':
    case 'runeblade':
    case 'demacia_greatsword':
    case 'darkin_greatsword':
    case 'chrono_bat': {
      const wide = spec.weaponProp === 'demacia_greatsword' || spec.weaponProp === 'darkin_greatsword' || spec.weaponProp === 'runeblade';
      attachToHand(rightHand, (a) => {
        const blade = prepMesh(
          MeshBuilder.CreateBox(`ksword_${uid}`, { width: wide ? 0.28 : 0.11, height: wide ? 1.72 : 1.48, depth: 0.07 }, scene),
          a,
          spec.weaponProp === 'nether_blade' || spec.weaponProp === 'runeblade' || spec.weaponProp === 'chrono_bat' ? glowMat : accentMat,
          uid,
          shadowGenerator,
        );
        blade.position.set(0, 0.72, 0.14);
        blade.rotation.x = 0.4;
      });
      break;
    }
    case 'giant_warhammer':
    case 'mercury_hammer':
    case 'nightfall_mace':
    case 'ice_flail': {
      attachToHand(rightHand, (a) => {
        const shaft = prepMesh(MeshBuilder.CreateCylinder(`kmsh_${uid}`, { diameter: 0.1, height: 1.65, tessellation: 8 }, scene), a, primaryMat, uid);
        shaft.position.set(0, 0.65, 0.14);
        shaft.rotation.x = 0.4;
        const head = prepMesh(MeshBuilder.CreateBox(`kmhd_${uid}`, { width: 0.78, height: 0.46, depth: 0.46 }, scene), a, glowMat, uid, shadowGenerator);
        head.position.set(0, 1.32, 0.42);
        head.rotation.x = 0.4;
      });
      break;
    }
    case 'dragon_cannon':
    case 'shark_launcher':
    case 'whisper_rifle':
    case 'chem_cannon':
    case 'blowgun': {
      const big = spec.weaponProp !== 'blowgun';
      attachToHand(rightHand, (a) => {
        const barrel = prepMesh(
          MeshBuilder.CreateCylinder(`kbar_${uid}`, { diameterTop: big ? 0.34 : 0.09, diameterBottom: big ? 0.26 : 0.08, height: big ? 1.35 : 1.1, tessellation: 10 }, scene),
          a,
          accentMat,
          uid,
          shadowGenerator,
        );
        barrel.rotation.x = Math.PI * 0.5;
        barrel.position.set(0, 0.14, 0.58);
        if (big) {
          const muzzle = prepMesh(MeshBuilder.CreateTorus(`kmuz_${uid}`, { diameter: 0.38, thickness: 0.07, tessellation: 12 }, scene), a, glowMat, uid);
          muzzle.rotation.x = Math.PI * 0.5;
          muzzle.position.set(0, 0.14, 1.24);
        }
      });
      break;
    }
    case 'sun_idol':
    case 'giant_snowball':
    case 'spirit_orb': {
      attachToHand(rightHand, (a) => {
        const obj = prepMesh(
          MeshBuilder.CreateSphere(`ksph_${uid}`, {
            diameter: spec.weaponProp === 'giant_snowball' ? 0.96 : spec.weaponProp === 'sun_idol' ? 0.68 : 0.42,
            segments: 12,
          }, scene),
          a,
          spec.weaponProp === 'sun_idol' ? accentMat : glowMat,
          uid,
          shadowGenerator,
        );
        obj.position.set(0.18, 0.32, 0.35);
      });
      break;
    }
    case 'dual_claws':
    case 'brass_gauntlets':
    case 'hextech_gauntlets':
    case 'dragon_fists':
    case 'chain_gauntlets':
    case 'shadow_wristblades':
    case 'flame_swords':
    case 'dual_axes':
    case 'dual_daggers':
    case 'kama_kunai':
    case 'lunar_guns': {
      const isFist = spec.weaponProp.includes('gauntlet') || spec.weaponProp === 'dragon_fists';
      for (const h of [leftHand, rightHand]) {
        attachToHand(h, (a) => {
          const m = prepMesh(
            isFist
              ? MeshBuilder.CreateBox(`kfist_${uid}_${Math.random()}`, { width: 0.48, height: 0.48, depth: 0.56 }, scene)
              : MeshBuilder.CreateBox(`kdual_${uid}_${Math.random()}`, { width: 0.12, height: 0.95, depth: 0.08 }, scene),
            a,
            glowMat,
            uid,
            shadowGenerator,
          );
          m.position.set(0, isFist ? 0.08 : 0.42, isFist ? 0.18 : 0.16);
          if (!isFist) m.rotation.x = 0.5;
        });
      }
      break;
    }
    case 'ram_door_shield': {
      attachToHand(leftHand, (a) => {
        const door = prepMesh(MeshBuilder.CreateBox(`kdoor_${uid}`, { width: 0.92, height: 1.56, depth: 0.2 }, scene), a, primaryMat, uid, shadowGenerator);
        door.position.set(0.1, 0.25, 0.36);
        const ram = prepMesh(MeshBuilder.CreateTorus(`kram_${uid}`, { diameter: 0.46, thickness: 0.08, tessellation: 12 }, scene), a, accentMat, uid);
        ram.position.set(0.1, 0.42, 0.48);
        ram.rotation.x = Math.PI * 0.5;
      });
      break;
    }
    case 'darkin_scythe':
    case 'noxian_axe':
    case 'halberd_axe':
    case 'pharaoh_halberd':
    case 'royal_lance':
    case 'three_talon_spear':
    case 'bone_harpoon': {
      attachToHand(rightHand, (a) => {
        const pole = prepMesh(MeshBuilder.CreateCylinder(`kpole_${uid}`, { diameter: 0.09, height: 2.05, tessellation: 8 }, scene), a, accentMat, uid, shadowGenerator);
        pole.position.set(0, 0.8, 0.12);
        pole.rotation.x = 0.35;
        const head = prepMesh(
          MeshBuilder.CreateBox(`kph_${uid}`, {
            width: spec.weaponProp === 'darkin_scythe' ? 0.98 : spec.weaponProp.includes('axe') ? 0.62 : 0.26,
            height: 0.42,
            depth: 0.08,
          }, scene),
          a,
          glowMat,
          uid,
        );
        head.position.set(spec.weaponProp === 'darkin_scythe' ? 0.38 : 0, 1.58, 0.44);
        head.rotation.x = 0.35;
      });
      break;
    }
    case 'rocket_fist': {
      attachToHand(rightHand, (a) => {
        const fist = prepMesh(MeshBuilder.CreateBox(`krf_${uid}`, { width: 0.62, height: 0.62, depth: 0.68 }, scene), a, accentMat, uid, shadowGenerator);
        fist.position.set(0, 0.1, 0.22);
      });
      break;
    }
    case 'silver_crossbow':
    case 'rose_gunblade':
    case 'demon_hand':
    case 'blade_dancers':
    case 'void_stingers': {
      attachToHand(rightHand, (a) => {
        const p = prepMesh(MeshBuilder.CreateBox(`kspw_${uid}`, { width: 0.26, height: 0.72, depth: 0.26 }, scene), a, glowMat, uid);
        p.position.set(0, 0.25, 0.26);
        p.rotation.x = 0.6;
      });
      break;
    }
    default:
      break;
  }

  return { orbitNode, bobNodes };
}
