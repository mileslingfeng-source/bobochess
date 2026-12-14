/**
 * Concrete-silhouette, RPG-authentic item icon generator for BoboChess (《星穹弈境》).
 * Learns from AAA auto-battler icon design standards (instant readability at 36x36px,
 * unmistakable physical silhouette + color coding) while remaining 100% original.
 *
 * Focuses on exact physical objects: ChainVest = metal chainmail chestplate armor,
 * BFSword = golden-steel broadsword, RecurveBow = recurve hunting bow,
 * GiantsBelt = heavy leather buckle belt, TearOfTheGoddess = blue crystal teardrop, etc.
 */
import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.DASHSCOPE_API_KEY;
if (!API_KEY) {
  console.error('Missing env DASHSCOPE_API_KEY');
  process.exit(1);
}

const OUT_DIR = path.resolve('public/images/tft-items');
const PROGRESS_FILE = path.resolve('.tmp-art-progress/accurate_items_v2.json');
fs.mkdirSync(path.dirname(PROGRESS_FILE), { recursive: true });

const progress = fs.existsSync(PROGRESS_FILE)
  ? JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'))
  : { done: {} };

const STYLE =
  '2D stylized hand-painted RPG game inventory icon, clean bold recognizable object silhouette, dramatic rim lighting, centered single physical item filling 80% of frame, dark slate vignette background, crisp readability at small 36px size, no text, no watermark, no border, no abstract magic circle';

/**
 * Hand-crafted concrete physical visual descriptions for core components, consumables,
 * and iconic completed items so every icon matches its Chinese name 100% at a glance!
 */
const CONCRETE_PROMPTS = {
  // === 10 Core Components ===
  'TFT_Item_BFSword.png': 'classic gleaming silver and gold medieval broadsword greatsword angled diagonally, sharp metallic blade and crossguard hilt',
  'TFT_Item_RecurveBow.png': 'curved wooden and golden recurve hunting bow with taut glowing bowstring, angled diagonally',
  'TFT_Item_NeedlesslyLargeRod.png': 'ornate wooden-and-gold mage wand staff topped with a glowing bright purple amethyst crystal orb',
  'TFT_Item_TearOfTheGoddess.png': 'luminous translucent sapphire blue crystal water teardrop gemstone suspended upright with soft cyan glow',
  'TFT_Item_ChainVest.png': 'medieval silver steel interlocking metal chainmail chestplate armor vest torso on dark background, unmistakable iron chainmail shirt',
  'TFT_Item_NegatronCloak.png': 'flowing dark teal and violet enchanted magic-resist hooded cloak mantle with silver clasp',
  'TFT_Item_GiantsBelt.png': 'thick rugged brown leather warrior belt with a massive heavy bronze and gold square metal buckle',
  'TFT_Item_SparringGloves.png': 'pair of sturdy brown leather and brass-studded fingerless fighting brawler gloves',
  'TFT_Item_Spatula.png': 'gleaming solid gold magical kitchen spatula with ornate filigree handle',
  'TFT_Item_FryingPan.png': 'gleaming golden magical cast-iron frying pan skillet with glowing rune rim',

  // === 3 Consumables ===
  'TFT_Consumable_ItemRemover.png': 'gleaming U-shaped horseshoe silver-and-blue glowing arcane magnet pulling sparks',
  'TFT_Consumable_ItemReroller.png': 'glowing golden blacksmith forging hammer striking a miniature glowing rune anvil with orange sparks',
  'TFT_Consumable_NeekosHelp.png': 'luminous crystalline teal-and-gold holographic hero mirror prism shard radiating starlight',

  // === Iconic Completed Items (unmistakable silhouettes) ===
  'TFT_Item_InfinityEdge.png': 'blazing golden-orange serrated critical greatsword with fiery energy edge angled diagonally',
  'TFT_Item_Bloodthirster.png': 'menacing crimson-red glowing curved vampiric broadsword dripping ruby energy',
  'TFT_Item_Deathblade.png': 'heavy jagged crimson-and-obsidian executioner greatsword with glowing red runes',
  'TFT_Item_MadredsBloodrazor.png': 'twin-edged silver and emerald giant-slayer war blade with golden guard',
  'TFT_Item_HextechGunblade.png': 'steampunk brass-and-blue glowing pistol-sword hybrid gunblade weapon',
  'TFT_Item_SpearOfShojin.png': 'long gleaming golden-and-cyan winged dragon spear polearm angled diagonally',
  'TFT_Item_GuardianAngel.png': 'sleek dark-violet shadow ninja katana blade wrapped in glowing night mist',
  'TFT_Item_SteraksGage.png': 'massive bronze and red-glowing armored titan gauntlet fist',
  'TFT_Item_GuinsoosRageblade.png': 'fiery dual-curved orange-and-gold berserker scimitar sword radiating heat sparks',
  'TFT_Item_StatikkShiv.png': 'crisp silver-and-electric-blue lightning dagger crackling with bright cyan electricity bolts',
  'TFT_Item_TitansResolve.png': 'heavy golden-and-steel armored war chestplate with glowing yellow core emblem',
  'TFT_Item_RunaansHurricane.png': 'ornate golden twin-wing wind crossbow shooting glowing cyan energy bolts',
  'TFT_Item_Leviathan.png': 'wicked glowing violet-and-gold monster fang curved dagger',
  'TFT_Item_LastWhisper.png': 'sleek icy-blue and silver piercing longbow with glowing white arrow',
  'TFT_Item_RedBuff.png': 'glowing fiery red-orange ember heart crest surrounded by bright flame wisps',
  'TFT_Item_RabadonsDeathcap.png': 'iconic tall pointed dark-purple archmage wizard hat with ornate golden trim and glowing violet gem',
  'TFT_Item_ArchangelsStaff.png': 'tall radiant golden-and-sapphire celestial archangel staff topped with glowing blue wings and orb',
  'TFT_Item_Crownguard.png': 'ornate royal golden crown inlaid with glowing sapphire and turquoise shield gems',
  'TFT_Item_IonicSpark.png': 'crackling violet-and-blue electric lightning prism rod discharging bright sparks',
  'TFT_Item_Morellonomicon.png': 'ancient dark-green and gold cursed spellbook grimoire glowing with eerie emerald flame',
  'TFT_Item_JeweledGauntlet.png': 'luxurious golden metal wizard gauntlet inlaid with glowing rainbow-purple magic gemstones',
  'TFT_Item_BlueBuff.png': 'luminous glowing deep-blue sapphire mana crest orb surrounded by swirling cyan water energy',
  'TFT_Item_FrozenHeart.png': 'icy blue crystal-and-silver knight tower shield with frost spikes',
  'TFT_Item_AdaptiveHelm.png': 'sleek iridescent violet-and-teal futuristic arcane knight helmet visor',
  'TFT_Item_Redemption.png': 'radiant golden-and-emerald healing chalice crystal emblem glowing with warm green light',
  'TFT_Item_UnstableConcoction.png': 'glowing golden-and-silver armored justice gauntlet holding scales of light',
  'TFT_Item_BrambleVest.png': 'heavy dark-steel spiked thorn chestplate armor vest covered in sharp metallic spikes',
  'TFT_Item_GargoyleStoneplate.png': 'heavy carved stone-and-gold winged gargoyle breastplate shield armor',
  'TFT_Item_RapidFireCannon.png': 'burning golden-orange fiery medieval cape cloak radiating bright sun flames',
  'TFT_Item_NightHarvester.png': 'heavy dark-iron armored heart breastplate glowing with warm amber shield aura',
  'TFT_Item_DragonsClaw.png': 'curved sharp metallic golden-and-emerald dragon talon claw gauntlet',
  'TFT_Item_SpectralGauntlet.png': 'misty twilight-violet spectral hooded shroud cloak with glowing silver trim',
  'TFT_Item_Quicksilver.png': 'gleaming liquid-silver metallic sash ribbon belt shimmering with bright white sheen',
  'TFT_Item_WarmogsArmor.png': 'heavy emerald-green glowing vitality plate chestplate armor with bright green life core',
  'TFT_Item_PowerGauntlet.png': 'heavy spiked iron-and-amber flail war mace glowing with orange energy',
  'TFT_Item_ThiefsGloves.png': 'pair of sleek dark-purple rogue thief gloves with golden lockpick accents and mischievous glow',
  'TFT_Item_ForceOfNature.png': 'majestic radiant golden tactician royal crown inlaid with glowing blue gems',
  'TFT_Item_TacticiansRing.png': 'ornate golden-and-emerald royal signet crown ring with glowing crest',
  'TFT_Item_TacticiansScepter.png': 'royal golden tactician scepter topped with glowing sapphire crystal crown',
};

const targets = Object.keys(CONCRETE_PROMPTS).filter(
  (f) => fs.existsSync(path.join(OUT_DIR, f)) && !progress.done[f],
);

async function createTask(prompt) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch(
      'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          'Content-Type': 'application/json',
          'X-DashScope-Async': 'enable',
        },
        body: JSON.stringify({
          model: 'wanx2.1-t2i-plus',
          input: { prompt },
          parameters: { size: '768*768', n: 1 },
        }),
      },
    );
    const data = await res.json();
    if (res.ok && data?.output?.task_id) return data.output.task_id;
    if (res.status === 429 || String(data?.code || '').includes('Throttling')) {
      await new Promise((r) => setTimeout(r, attempt * 4000));
      continue;
    }
    throw new Error(`Create task failed: ${JSON.stringify(data)}`);
  }
  throw new Error('Rate limit persisted');
}

async function pollTask(taskId) {
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 2500));
    const res = await fetch(`https://dashscope.aliyuncs.com/api/v1/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${API_KEY}` },
    });
    const data = await res.json();
    const st = data?.output?.task_status;
    if (st === 'SUCCEEDED') return data.output.results[0].url;
    if (st === 'FAILED' || st === 'CANCELED') throw new Error(`Task ${st}: ${JSON.stringify(data)}`);
  }
  throw new Error('Timeout');
}

async function downloadVerified(url, outPath) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!(buf[0] === 0xff && buf[1] === 0xd8) && !(buf[0] === 0x89 && buf[1] === 0x50)) {
    throw new Error('Invalid image magic bytes');
  }
  fs.writeFileSync(outPath, buf);
}

console.log(`Accurate silhouette redraw: ${targets.length} core items pending (of ${Object.keys(CONCRETE_PROMPTS).length})`);
let idx = 0;
for (const file of targets) {
  idx++;
  try {
    console.log(`(${idx}/${targets.length}) Generating ${file}...`);
    const taskId = await createTask(`${CONCRETE_PROMPTS[file]}, ${STYLE}`);
    const url = await pollTask(taskId);
    await downloadVerified(url, path.join(OUT_DIR, file));
    progress.done[file] = new Date().toISOString();
    fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2));
    console.log(`OK -> ${file}`);
    await new Promise((r) => setTimeout(r, 1200));
  } catch (err) {
    console.error(`ERR ${file}:`, err.message);
  }
}
console.log('Accurate item icon redraw complete!');
