/**
 * Applies 100% original BoboChess (《星穹弈境》) worldview naming across source files
 * while preserving all internal IDs/keys for zero-regression save & engine compatibility.
 */
import fs from 'node:fs';
import path from 'node:path';

const TARGET_FILES = [
  'index.html',
  'src/game/units.ts',
  'src/shared/data/champions60.ts',
  'src/shared/data/synergies.ts',
  'src/shared/data/items.ts',
  'src/shared/data/augments.ts',
  'src/shared/data/liveOpsCatalog.ts',
  'src/shared/data/championSkins.ts',
  'src/shared/data/littleLegends.ts',
  'src/shared/data/carouselPlan.ts',
  'src/shared/data/stages.ts',
  'src/game/CombatEngine.ts',
  'src/game/ArenaBuilder.ts',
  'src/game/CarouselSystem.ts',
  'src/game/SoundSystem.ts',
  'src/App.tsx',
  'src/official/OfficialSiteApp.tsx',
  'src/admin/AdminApp.tsx',
  'src/ui/LobbyFlowOverlay.tsx',
  'src/ui/LobbyOverlay.tsx',
  'src/ui/LobbyLiveOpsPanels.tsx',
  'src/ui/MatchToolsModals.tsx',
  'src/ui/MatchSummaryModal.tsx',
  'src/ui/InMatchPanels.tsx',
  'src/ui/ItemIconArt.tsx',
  'src/ui/StarlightVaultModal.tsx',
  'src/ui/AuthPortalModal.tsx',
  'src/ui/ProfileCenterModal.tsx',
  'src/ui/SocialFriendsModal.tsx',
  'src/ui/TftExtrasModal.tsx',
  'src/ui/FirstVisitPreloader.tsx',
  'server/index.ts',
  'server/liveOpsStore.ts',
];

// Ordered longest-first so compound terms replace cleanly before substrings
const REPLACEMENTS = [
  // Brand & platform terms
  ['《金铲铲之战》', '《星穹弈境》'],
  ['金铲铲之战', '星穹弈境'],
  ['金铲铲3D自走棋', 'BoboChess 星穹3D自走棋'],
  ['云顶之弈', '星穹弈境'],
  ['League of Legends', 'BoboChess'],
  ['金铲铲冠冕', '星穹铸铲冠冕'],
  ['金锅铲冠冕', '星穹秘釜冠冕'],
  ['金锅锅冠冕', '星穹双釜冠冕'],
  ['金铲铲', '星穹铸铲'],
  ['金锅锅', '星穹秘釜'],

  // Traits & regions
  ['约德尔人纹章', '星灵秘族纹章'],
  ['约德尔人', '星灵秘族'],
  ['约德尔', '星灵'],
  ['德玛西亚纹章', '圣穹光庭纹章'],
  ['德玛西亚', '圣穹光庭'],
  ['弗雷尔卓德纹章', '极霜北境纹章'],
  ['弗雷尔卓德', '极霜北境'],
  ['诺克萨斯断头台', '赤铁断穹斩'],
  ['诺克萨斯纹章', '赤铁帝国纹章'],
  ['诺克萨斯', '赤铁帝国'],
  ['艾欧尼亚纹章', '绯樱灵域纹章'],
  ['艾欧尼亚', '绯樱灵域'],
  ['巨神峰纹章', '星陨圣峰纹章'],
  ['巨神峰', '星陨圣峰'],
  ['皮尔特沃夫纹章', '机巧城邦纹章'],
  ['皮尔特沃夫', '机巧城邦'],
  ['暗影岛纹章', '幽冥古境纹章'],
  ['暗影岛', '幽冥古境'],
  ['恕瑞玛纹章', '鎏金沙海纹章'],
  ['恕瑞玛沙兵', '沙海灵兵'],
  ['恕瑞玛', '鎏金沙海'],
  ['祖安纹章', '深渊炼城纹章'],
  ['祖安', '深渊炼城'],
  ['暗裔纹章', '星蚀古神纹章'],
  ['大灭·暗裔利刃', '星蚀破穹之刃'],
  ['暗裔', '星蚀古神'],

  // Summons & PvE Bosses
  ['虚空纳什男爵', '裂隙星蚀巨兽'],
  ['至尊纳什男爵', '至尊星蚀巨兽'],
  ['纳什男爵', '星蚀巨兽'],
  ['峡谷先锋', '裂隙冲锋巨兽'],
  ['海克斯霸王龙', '机巧星穹巨龙'],
  ['烈焰提伯斯', '烈焰熔熊'],
  ['提伯斯之怒', '熔熊降世'],
  ['提伯斯', '熔岩巨熊'],

  // Iconic Riot-specific item names
  ['斯特拉克的挑战护手', '泰坦挑战护手'],
  ['鬼索的狂暴之刃', '星穹狂暴之刃'],
  ['鬼索的清算', '圣辉狂暴之刃'],
  ['斯塔提克电刃', '星弧电刃'],
  ['卢安娜的飓风', '星风连弩'],
  ['纳什之牙', '星蚀之牙'],
  ['灭世者的死亡之帽', '星穹大魔导帽'],
  ['拉巴顿的飞升之帽', '圣穹大魔导帽'],
  ['莫雷洛秘典', '烬炎秘典'],
  ['中娅悖论', '时停沙漏'],
  ['希拉娜之矛', '圣辉星矛'],
  ['朔极之矛', '星极之矛'],
  ['海克斯科技枪刃', '机巧虹吸枪刃'],
  ['次级妮蔻', '次级星灵镜像'],
  ['高级妮蔻', '星灵镜像'],
  ['妮蔻', '星灵镜像'],

  // 62 Champions (multi-char names first)
  ['卡特琳娜', '绯刃·卡琳'],
  ['崔丝塔娜', '星炮·翠丝'],
  ['艾瑞莉娅', '舞刃·瑞娅'],
  ['嘉文四世', '光枪·嘉文'],
  ['厄斐琉斯', '月器·斐斯'],
  ['莫德凯撒', '冥铠·凯撒'],
  ['卑尔维斯', '蚀后·维斯'],
  ['亚托克斯', '蚀剑·阿托'],
  ['索拉卡', '星愈·露娜'],
  ['墨菲特', '岩泰·莫格'],
  ['德莱厄斯', '铁斧·达伦'],
  ['布里茨', '磁傀·布利'],
  ['奥拉夫', '狂斧·雷奥'],
  ['韦鲁斯', '蚀箭·维洛'],
  ['拉克丝', '辉光·莱丝'],
  ['丽桑卓', '冰后·丽莎'],
  ['金克丝', '星爆·金丝'],
  ['布兰德', '烬炎·布莱'],
  ['沃里克', '幽狼·沃克'],
  ['卡萨丁', '裂隙·卡萨'],
  ['俄洛伊', '潮祭·洛伊'],
  ['莎弥拉', '沙玫·弥拉'],
  ['辛德拉', '暗球·辛拉'],
  ['斯维因', '鸦王·斯维'],
  ['莫甘娜', '堕羽·莫娜'],
  ['瑟庄妮', '霜骑·塞妮'],
  ['阿卡丽', '离影·卡莉'],
  ['内瑟斯', '沙尊·瑟斯'],
  ['阿兹尔', '沙皇·阿泽'],
  ['厄加特', '机蝎·加特'],
  ['塞拉斯', '锁链·塞拉'],
  ['布隆', '霜盾·博格'],
  ['安妮', '焰灵·安娜'],
  ['艾希', '凛弓·雪薇'],
  ['璐璐', '奇灵·露露'],
  ['娑娜', '琴灵·素音'],
  ['菲兹', '潮灵·菲泽'],
  ['维迦', '星魔·维格'],
  ['盖伦', '圣剑·加伦'],
  ['波比', '星锤·波妮'],
  ['凯尔', '炽翼·凯琳'],
  ['克烈', '狂骑·克雷'],
  ['卡莎', '星狩·卡汐'],
  ['瑟提', '霸拳·瑟顿'],
  ['提莫', '灵斥·提米'],
  ['派克', '潜渊·派洛'],
  ['薇恩', '银弩·薇妮'],
  ['亚索', '疾风·凌羽'],
  ['努努', '雪骑·诺诺'],
  ['杰斯', '机锤·杰克'],
  ['艾克', '时影·艾伦'],
  ['瑞兹', '符师·瑞恩'],
  ['赵信', '龙枪·云信'],
  ['阿狸', '九尾·灵狐'],
  ['锐雯', '断剑·瑞雯'],
  ['索尔', '星龙·奥瑞'],
  ['李青', '武僧·青风'],
  ['凯隐', '镰影·凯恩'],
];

// Single-character champion names replaced ONLY in exact quoted name fields
const EXACT_QUOTED = [
  ["name: '劫'", "name: '影主·玄夜'"],
  ["name: '慎'", "name: '暮刃·玄慎'"],
  ["name: '蔚'", "name: '机拳·薇拉'"],
  ["name: '烬'", "name: '戏命·玄烬'"],
];

let changedFiles = 0;
let totalSubs = 0;

for (const rel of TARGET_FILES) {
  const full = path.resolve(rel);
  if (!fs.existsSync(full)) continue;
  let content = fs.readFileSync(full, 'utf8');
  const before = content;
  for (const [from, to] of REPLACEMENTS) {
    if (content.includes(from)) {
      const parts = content.split(from);
      totalSubs += parts.length - 1;
      content = parts.join(to);
    }
  }
  for (const [from, to] of EXACT_QUOTED) {
    if (content.includes(from)) {
      const parts = content.split(from);
      totalSubs += parts.length - 1;
      content = parts.join(to);
    }
  }
  if (content !== before) {
    fs.writeFileSync(full, content, 'utf8');
    changedFiles++;
    console.log(`[UPDATED] ${rel}`);
  }
}
console.log(`Done: ${changedFiles} files updated, ${totalSubs} replacements applied.`);
