import type { Scene, ShadowGenerator } from '@babylonjs/core';
import type { LoadedCharacterView } from '../CharacterView';
import type { ModelKey, Team } from '../types';
import { createSculptContext, wrapBespokeChampionRig, type BespokeChampionRig, type SculptContext } from './sculptKit';
import {
  buildAnnieRig,
  buildBraumRig,
  buildGarenRig,
  buildMalphiteRig,
  buildPoppyRig,
  buildSorakaRig,
  buildTristanaRig,
} from './tier1WaveA';
import {
  buildIllaoiRig,
  buildIreliaRig,
  buildKassadinRig,
  buildKayleRig,
  buildSamiraRig,
  buildWarwickRig,
} from './tier1WaveB';
import {
  buildAsheRig,
  buildBlitzcrankRig,
  buildDariusRig,
  buildKaisaRig,
  buildKledRig,
  buildLuluRig,
  buildPykeRig,
  buildSettRig,
  buildShenRig,
  buildSwainRig,
  buildSyndraRig,
  buildTeemoRig,
  buildViRig,
} from './tier2Champions';
import {
  buildEkkoRig,
  buildJarvanRig,
  buildJayceRig,
  buildKatarinaRig,
  buildMorganaRig,
  buildNunuRig,
  buildOlafRig,
  buildRyzeRig,
  buildSonaRig,
  buildVarusRig,
  buildVayneRig,
  buildXinZhaoRig,
  buildYasuoRig,
} from './tier3Champions';
import {
  buildAhriRig,
  buildAkaliRig,
  buildApheliosRig,
  buildAzirRig,
  buildJhinRig,
  buildJinxRig,
  buildLissandraRig,
  buildLuxRig,
  buildNasusRig,
  buildRivenRig,
  buildSejuaniRig,
  buildZedRig,
} from './tier4Champions';
import {
  buildAatroxRig,
  buildAurelionSolRig,
  buildBelvethRig,
  buildBrandRig,
  buildFizzRig,
  buildKaynRig,
  buildLeeSinRig,
  buildMordekaiserRig,
  buildSylasRig,
  buildUrgotRig,
  buildVeigarRig,
} from './tier5Champions';

export type Tier1BespokeModelKey =
  | 'garen'
  | 'tank'
  | 'malphite'
  | 'soraka'
  | 'annie'
  | 'poppy'
  | 'tristana'
  | 'kayle'
  | 'warwick'
  | 'kassadin'
  | 'illaoi'
  | 'irelia'
  | 'samira';

export type AllBespokeModelKey =
  | Tier1BespokeModelKey
  // 2-Cost (13)
  | 'ashe'
  | 'darius'
  | 'lulu'
  | 'blitzcrank'
  | 'kled'
  | 'kaisa'
  | 'shen'
  | 'sett'
  | 'syndra'
  | 'vi'
  | 'teemo'
  | 'swain'
  | 'pyke'
  // 3-Cost (13)
  | 'warrior'
  | 'varus'
  | 'sona'
  | 'katarina'
  | 'vayne'
  | 'yasuo'
  | 'morgana'
  | 'nunu'
  | 'jayce'
  | 'ekko'
  | 'jarvan'
  | 'ryze'
  | 'xinzhao'
  // 4-Cost (12)
  | 'mage'
  | 'lissandra'
  | 'assassin'
  | 'jinx'
  | 'jhin'
  | 'ahri'
  | 'sejuani'
  | 'riven'
  | 'aphelios'
  | 'akali'
  | 'nasus'
  | 'azir'
  // 5-Cost (9)
  | 'aatrox'
  | 'brand'
  | 'aurelion_sol'
  | 'mordekaiser'
  | 'leesin'
  | 'urgot'
  | 'kayn'
  | 'sylas'
  | 'belveth'
  // Hidden 5-Cost Yordle Exclusives (2)
  | 'fizz'
  | 'veigar';

const TIER1_BUILDERS: Record<Tier1BespokeModelKey, (ctx: SculptContext) => BespokeChampionRig> = {
  garen: buildGarenRig,
  tank: buildBraumRig,
  malphite: buildMalphiteRig,
  soraka: buildSorakaRig,
  annie: buildAnnieRig,
  poppy: buildPoppyRig,
  tristana: buildTristanaRig,
  kayle: buildKayleRig,
  warwick: buildWarwickRig,
  kassadin: buildKassadinRig,
  illaoi: buildIllaoiRig,
  irelia: buildIreliaRig,
  samira: buildSamiraRig,
};

const ALL_BESPOKE_BUILDERS: Record<AllBespokeModelKey, (ctx: SculptContext) => BespokeChampionRig> = {
  ...TIER1_BUILDERS,
  // 2-Cost (13)
  ashe: buildAsheRig,
  darius: buildDariusRig,
  lulu: buildLuluRig,
  blitzcrank: buildBlitzcrankRig,
  kled: buildKledRig,
  kaisa: buildKaisaRig,
  shen: buildShenRig,
  sett: buildSettRig,
  syndra: buildSyndraRig,
  vi: buildViRig,
  teemo: buildTeemoRig,
  swain: buildSwainRig,
  pyke: buildPykeRig,
  // 3-Cost (13)
  warrior: buildOlafRig,
  varus: buildVarusRig,
  sona: buildSonaRig,
  katarina: buildKatarinaRig,
  vayne: buildVayneRig,
  yasuo: buildYasuoRig,
  morgana: buildMorganaRig,
  nunu: buildNunuRig,
  jayce: buildJayceRig,
  ekko: buildEkkoRig,
  jarvan: buildJarvanRig,
  ryze: buildRyzeRig,
  xinzhao: buildXinZhaoRig,
  // 4-Cost (12)
  mage: buildLuxRig,
  lissandra: buildLissandraRig,
  assassin: buildZedRig,
  jinx: buildJinxRig,
  jhin: buildJhinRig,
  ahri: buildAhriRig,
  sejuani: buildSejuaniRig,
  riven: buildRivenRig,
  aphelios: buildApheliosRig,
  akali: buildAkaliRig,
  nasus: buildNasusRig,
  azir: buildAzirRig,
  // 5-Cost (9)
  aatrox: buildAatroxRig,
  brand: buildBrandRig,
  aurelion_sol: buildAurelionSolRig,
  mordekaiser: buildMordekaiserRig,
  leesin: buildLeeSinRig,
  urgot: buildUrgotRig,
  kayn: buildKaynRig,
  sylas: buildSylasRig,
  belveth: buildBelvethRig,
  fizz: buildFizzRig,
  veigar: buildVeigarRig,
};

export const TIER1_BESPOKE_MODEL_KEYS: readonly Tier1BespokeModelKey[] = Object.keys(
  TIER1_BUILDERS,
) as Tier1BespokeModelKey[];

export const ALL_BESPOKE_MODEL_KEYS: readonly AllBespokeModelKey[] = Object.keys(
  ALL_BESPOKE_BUILDERS,
) as AllBespokeModelKey[];

export function isTier1BespokeChampion(key: ModelKey): key is Tier1BespokeModelKey {
  return Object.prototype.hasOwnProperty.call(TIER1_BUILDERS, key);
}

export function isBespokeChampion(key: ModelKey): key is AllBespokeModelKey {
  return Object.prototype.hasOwnProperty.call(ALL_BESPOKE_BUILDERS, key);
}

/**
 * Instantiates a studio-sculpted, articulated 3D model for ANY of the 60 playable champions.
 * ZERO KayKit base mesh reuse — every single hero has unique stylized LoL-inspired anatomy,
 * iconic headgear, weapons, combat animation & natural floor lay-down death posture!
 */
export function createBespokeChampionView(
  scene: Scene,
  modelKey: AllBespokeModelKey,
  uid: string,
  team: Team,
  shadowGenerator: ShadowGenerator,
): LoadedCharacterView {
  const ctx = createSculptContext(scene, uid);
  const rig = ALL_BESPOKE_BUILDERS[modelKey](ctx);
  return wrapBespokeChampionRig(scene, uid, team, shadowGenerator, ctx, rig, modelKey);
}

export function createTier1BespokeChampionView(
  scene: Scene,
  modelKey: Tier1BespokeModelKey,
  uid: string,
  team: Team,
  shadowGenerator: ShadowGenerator,
): LoadedCharacterView {
  return createBespokeChampionView(scene, modelKey, uid, team, shadowGenerator);
}
