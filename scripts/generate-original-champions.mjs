/**
 * Bespoke 62-Champion Splash-Art Generator for 《BoboChess · 星穹弈境》
 *
 * ZERO shared template suffix! ZERO generic fallback!
 * Every single champion has an individually crafted, lore-grounded prompt specifying:
 *   - True species / race (Dragon, Void Empress, Werewolf, Yordle, Yeti, Jackal God,
 *     Falcon Emperor, Automaton, Spider-Cyborg, Darkin Demon, Mountain Golem, Revenant, Humans)
 *   - Authentic hair color, age, build, facial expression, armor/attire & signature weapon
 *   - Unique dynamic camera angle & motion-capture action pose (never static front-facing mugshots)
 *   - Distinct world environment, weather, color palette & cinematic lighting
 *   - Escalating visual tension from 1-2 cost grounded action -> 3-4 cost dramatic battle -> 5-cost god-tier spectacle
 *
 * Usage (PowerShell):
 *   $env:DASHSCOPE_API_KEY = "<key>"
 *   node scripts/generate-original-champions.mjs --sample        # Generate 3 diverse samples first!
 *   node scripts/generate-original-champions.mjs --all           # Generate all 62 champions (resumable)
 *   node scripts/generate-original-champions.mjs --only aatrox,teemo
 */
import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.DASHSCOPE_API_KEY;
if (!API_KEY) {
  console.error('Missing env DASHSCOPE_API_KEY.');
  process.exit(1);
}

const OUT_DIR = path.resolve('public/assets/champions');
const PROGRESS_FILE = path.resolve('.tmp-art-progress/champions_v3_bespoke.json');
fs.mkdirSync(path.dirname(PROGRESS_FILE), { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const progress = fs.existsSync(PROGRESS_FILE)
  ? JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'))
  : { done: {} };

/**
 * 62 100% Bespoke Champion Art-Direction Prompts (ZERO template repetition!)
 */
export const BESPOKE_CHAMPION_PROMPTS = {
  // ========================== 1-COST (13) ==========================
  tank:
    'Dynamic low-angle splash art of a massive broad-shouldered northern barbarian shield-bearer with a thick braided chestnut-brown beard, fur-lined steel pauldrons, slamming a colossal frost-crusted rune tower shield into cracking glacier ice, snowstorm particles flying across camera, cold steel-blue and warm hearth-amber rim light, gritty hand-painted AAA game splash art, no text, no watermark',
  soraka:
    'Ethereal upward-tilted fantasy illustration of a serene horned celestial priestess with warm olive-lavender skin, a curved golden crescent horn on her forehead, flowing pearlescent robes, raising a crescent moon staff that showers golden healing stardust over a misty twilight mountain peak, soft painterly brushwork, luminous teal and gold twilight sky, no text, no watermark',
  malphite:
    'Colossal non-humanoid living volcanic mountain golem beast, jagged basalt crag head with glowing molten-orange eyes and mossy granite shoulders, smashing forward like an avalanche through crumbling obsidian cliffs, dramatic worm-eye camera angle emphasizing gigantic scale, billowing volcanic ash and magma sparks, dark epic concept art, no text, no watermark',
  annie:
    'Atmospheric cinematic splash art of a mischievous young dark-haired gothic girl with twin auburn-brown bangs and glowing amber eyes, holding a smoldering fireball in her palm while the towering shadowy silhouette of a burning magma bear looms behind her in a dark ash-filled forest clearing, fiery orange underlighting, stylized painted fantasy illustration, no text, no watermark',
  garen:
    'Heroic dynamic three-quarter action shot of a noble square-jawed paladin knight with short dark brown hair, gleaming white-and-cobalt royal plate armor with gold lion pauldrons, mid-swing with a massive broadsword trailing golden justice light beams, sunlit grand white marble citadel courtyard with fluttering blue banners, crisp painted RPG splash art, no text, no watermark',
  poppy:
    'Energetic action illustration of a stout tiny blue-furred fantasy dwarf-yordle warrior girl with bright golden twin pigtails, fierce determined grin, armored gauntlets, vaulting mid-air while swinging an enormous ornate golden warhammer twice her own height, flying pebbles and sunlit golden shockwave in a sunlit meadow fortress, vibrant expressive 3D-painted game art, no text, no watermark',
  tristana:
    'Playful high-energy dutch-angle splash art of a petite blue-skinned furry-eared yordle gunner girl with brass aviator goggles pushed onto her spiky hair, grinning wildly as she rides the explosive recoil blast of an oversized bronze dragon-mouth hand cannon in mid-air, bright orange muzzle flash and cartoon-crisp smoke clouds over a coastal fort, lively stylized painted art, no text, no watermark',
  kayle:
    'Majestic backlit fantasy splash art of a fierce armored winged archangel warrior woman with six blazing golden feathered wings spread wide, ornate gilded steel helm framing intense glowing eyes, brandishing twin flaming celestial swords downward from storm clouds pierced by golden sunbeams, dramatic chiaroscuro oil-painted game art, no text, no watermark',
  warwick:
    'Ferocious non-humanoid cyber-alchemical werewolf monster, snarling blood-stained lupine jaws, matted dark grey fur, glowing toxic-emerald glass chem-tanks and brass pipes bolted into its hunched back, lunging straight toward the viewer with razor steel claws in a rain-drenched neon-green industrial alley at night, gritty horror-fantasy splash art, no text, no watermark',
  kassadin:
    'Ominous sci-fantasy action portrait of a mysterious rift-walking sentinel wearing an ornate brass-and-obsidian breathing respirator mask and dark tattered violet cloak, igniting a crackling magenta-violet void energy blade from his gauntlet while stepping out of a tearing dimensional portal, harsh violet backlight and swirling space-dust, painterly concept art, no text, no watermark',
  illaoi:
    'Powerful dramatic low-angle portrait of a tall muscular bronze-skinned island priestess with thick dark braided hair and gold tribal ornaments, hoisting a heavy carved jade-and-gold kraken idol as giant translucent glowing emerald spectral tentacles erupt from crashing ocean waves behind her, stormy sea spray and dramatic teal lighting, bold brushstroke RPG art, no text, no watermark',
  irelia:
    'Graceful mid-motion freeze-frame splash art of an agile Eastern warrior woman with flowing jet-black hair and crimson-and-silver silk battle attire, leaping backward through swirling pink cherry blossoms while telekinetically commanding a fan of six floating razor-sharp metallic blades, crisp dynamic composition, warm sunset mountain temple backdrop, painterly game illustration, no text, no watermark',
  samira:
    'Stylish high-octane action shot of a confident tanned desert mercenary woman with wild dark curly brown hair, a black leather eyepatch, crimson scarf and brass-studded jacket, spinning mid-air while firing twin ornate flintlock pistols with blazing muzzle flashes and flying sparks in a sun-baked canyon bazaar, kinetic comic-painted splash art, no text, no watermark',

  // ========================== 2-COST (13) ==========================
  ashe:
    'Dramatic side-angle winter action splash art of a sharp-eyed frost-realm huntress with long braided silver-white hair and dark navy fur-trimmed hooded cloak, drawing a gleaming translucent crystal ice longbow charged with a freezing frost arrow, windswept snow cliffs and aurora borealis in the twilight sky, crisp detailed fantasy painting, no text, no watermark',
  darius:
    'Brutal intimidating low-angle battlefield splash art of a scarred broad-shouldered imperial warlord with slicked-back black hair and a grey temple streak, clad in heavy jagged gunmetal-and-crimson plate armor, raising a massive notched double-headed executioner battle axe overhead amidst burning war banners and drifting embers, gritty realistic fantasy painting, no text, no watermark',
  lulu:
    'Whimsical enchanting fantasy illustration of a tiny mischievous lavender-haired yordle fae-witch wearing an oversized crooked purple velvet wizard hat adorned with stars, giggling as she waves a gnarled spiral wand beside a glowing neon-pink pixie butterfly in a bioluminescent twilight mushroom glade, rich storybook painterly colors, no text, no watermark',
  blitzcrank:
    'Dynamic action art of a chunky friendly yellow-brass and riveted-iron steampunk clockwork robot golem, glowing cyan optic eyes and crackling electric furnace chest, launching its massive extendable pneumatic iron fist forward on a sparking chain inside a steam-filled underground foundry, warm copper and electric-blue lighting, stylized 3D-painted game art, no text, no watermark',
  kled:
    'Chaotic hilarious action splash art of a wild-eyed grizzled furry yordle cavalry veteran with huge white muttonchops and a battered iron helmet, maniacally screaming while charging forward on a panicked feathered desert raptor lizard mount, swinging a jagged halberd across dusty red canyon badlands, high-energy expressive painted illustration, no text, no watermark',
  kaisa:
    'Sleek dynamic aerial combat shot of a nimble dark-violet-haired huntress clad in a glossy living symbiotic obsidian-and-magenta carapace suit with twin hovering shoulder plasma pods, banking sharply in mid-air while firing a volley of glowing purple homing missiles down into a cavernous void chasm, crisp neon-magenta rim lighting, AAA game splash art, no text, no watermark',
  shen:
    'Stoic atmospheric martial-arts illustration of a disciplined masked twilight ninja guardian in deep indigo-and-steel samurai-styled armor, unsheathing a glowing translucent spirit-blue katana across his chest while standing motionless in a misty bamboo valley under a pale crescent moon, calm balanced composition, refined painterly style, no text, no watermark',
  sett:
    'Cocky swaggering low-angle arena splash art of a muscular shirtless half-beast brawler with fiery reddish-orange messy hair, pointed furry badger-like ears, a lavish white fur-collared vest draped over his shoulders, slamming his brass-knuckled fists together as golden-orange shockwave heat radiates around him in a roaring underground fighting pit, bold vibrant painted art, no text, no watermark',
  syndra:
    'Menacing levitating fantasy splash art of a regal dark sorceress wearing a horned obsidian-and-silver crown framing violet eyes, floating effortlessly above shattered floating ruins while three crackling dark-violet gravitational energy spheres orbit her outstretched hands, intense purple lightning and dramatic high-contrast shadows, polished dark-fantasy painting, no text, no watermark',
  vi:
    'Explosive kinetic motion-capture frame of a tough streetwise enforcer woman with spiky neon-pink asymmetrical hair, a cheek tattoo and brass pilot goggles, lunging forward with a fierce smirk to throw a devastating punch with her colossal glowing blue-gold hydraulic hextech power gauntlets, shattering stone debris in a brass-and-steam cityscape, vibrant painterly art, no text, no watermark',
  teemo:
    'Charming mischievous forest action scene of an adorable small fluffy brown-furred yordle scout wearing a green ranger cap with a red feather and brass goggles, crouching behind a giant glowing purple-spotted toxic mushroom while aiming a bamboo blowdart tube through sunlit emerald forest foliage, warm dappled sunlight, rich storybook fantasy painting, no text, no watermark',
  swain:
    'Sinister aristocratic dark-fantasy portrait of a stern silver-haired imperial grand general in a heavy black-and-crimson fur-mantled military coat, extending a monstrous glowing blood-red demonic claw hand as shadowy six-eyed ravens swirl from a crimson arcane mist inside a grand gothic war hall, moody dramatic chiaroscuro painting, no text, no watermark',
  pyke:
    'Eerie horror-fantasy action art of a bald drowned spectral pirate assassin with glowing sea-green sunken eyes, a jagged shark-tooth bandana covering his jaw, lunging out of swirling ghostly teal fog with a serrated bone harpoon dagger dripping with spectral brine on a rotting midnight ship deck, haunting bioluminescent cyan lighting, gritty painterly concept art, no text, no watermark',

  // ========================== 3-COST (13) ==========================
  warrior:
    'Fierce blood-pumping combat freeze-frame of a roaring muscular frost-land berserker warrior with wild fiery red hair, braided red beard and a horned iron helmet, leaping through blazing lightning strikes while swinging twin glowing storm-forged battle axes, snow and sparks flying violently across a rocky frozen fjord, raw dynamic painted splash art, no text, no watermark',
  varus:
    'Dramatic moody fantasy action art of a tragic corrupted archer with windswept dark indigo-black hair, bare torso streaked with pulsing dark-violet demonic veins, pulling back a living sinuous crimson-and-purple cursed bow aimed off-camera as dark blight tendrils coil around the arrow in a ruined moonlit temple, haunting violet-crimson lighting, detailed painted art, no text, no watermark',
  sona:
    'Luminous graceful fantasy illustration of a serene twin-tailed azure-blue-haired celestial musician maiden in flowing royal-blue and gold silk gown, floating serenely with eyes softly closed as her fingers glide over an ornate hovering golden-jade zither instrument, cascading golden musical light ribbons swirling in a starlit marble amphitheater, poetic painterly art, no text, no watermark',
  katarina:
    'Razor-sharp dynamic mid-spin action frame of a deadly crimson-haired assassin woman with a vertical scar over her left eye, clad in sleek black leather and dark iron corset armor, whirling in a lethal storm of glowing red steel daggers with motion-blur slash arcs inside a rain-lashed gothic courtyard at night, intense kinetic splash art, no text, no watermark',
  vayne:
    'Noir gothic-fantasy action shot of a sleek dark-haired monster hunter woman with red-tinted dark glasses, black-and-burgundy leather coat and flowing crimson cape, tumbling mid-roll under a full moon while firing a heavy silver-bolted wrist crossbow into a misty haunted graveyard, cool moonlight and sharp silver reflections, cinematic painted art, no text, no watermark',
  yasuo:
    'Iconic windswept Eastern samurai splash art of a rugged wandering swordsman with a high spiky dark-brown ponytail, tattered blue scarf and single shoulder pauldrons, mid-draw in a swirling cyclone of wind blades and autumn leaves along a misty mountain ridge at golden dusk, dramatic motion-blur brushwork, AAA game splash art, no text, no watermark',
  morgana:
    'Haunting gothic-fantasy portrait of a sorrowful dark-haired fallen angel sorceress with six chained tattered black-and-violet feathered wings, glowing amethyst eyes and dark gothic gown, casting blazing purple soul-shackle chains from her palms amid drifting dark feathers in a ruined cathedral, moody violet backlight, rich oil-painted style, no text, no watermark',
  nunu:
    'Heartwarming dynamic winter adventure art of a cheerful fur-hooded tundra boy with rosy cheeks riding happily atop the shoulders of a gigantic shaggy snow-white four-armed friendly yeti monster with big antlers, tumbling downhill behind a colossal magical snowball across a bright sunlit alpine mountain pass, lively Disney-meets-RPG painterly art, no text, no watermark',
  jayce:
    'Heroic steampunk-fantasy action splash art of a handsome square-jawed inventor champion with neatly swept dark brown hair, tailored white-and-burgundy gilded academy coat, firing a blinding blue-gold lightning blast from his transforming brass mercury cannon-hammer on a grand sunlit clockwork bridge overlooking a steampunk metropolis, crisp painted concept art, no text, no watermark',
  ekko:
    'High-energy urban sci-fantasy freeze-frame of a nimble young Black street-genius time-runner with a distinctive white-tipped mohawk and hourglass face paint, vaulting mid-air with a glowing cyan clockwork sword-bat as ghostly afterimage trails of his past self shimmer behind him in a neon-lit industrial undercity, dynamic tilted camera, vibrant painted art, no text, no watermark',
  jarvan:
    'Commanding heroic battlefield splash art of a royal armored prince clad in gleaming ornate gold-and-cobalt dragonscale plate armor and horned golden crown-helm, plunging downward from the sky with his massive gilded lance to shatter the ground into a crater of flying boulders and golden shockwaves, epic sunlit warfield backdrop, AAA fantasy painting, no text, no watermark',
  ryze:
    'Intense arcane action portrait of a muscular blue-skinned ancient bald rune mage with a rugged white beard and glowing cyan tattoos etched across his torso, carrying an enormous bound arcane scroll on his back while slamming both hands together to unleash blazing blue-violet runic lightning rings in a crumbling ancient library, dramatic dynamic lighting, gritty fantasy painting, no text, no watermark',
  xinzhao:
    'Dynamic martial-arts action splash art of a fierce noble spearman with long dark ponytail, gleaming royal-blue and silver lamellar armor with a flowing white cape, thrusting a three-taloned silver war spear straight toward the camera in a crescent flash of wind and blue sparks on a sunlit stone battlefield, intense foreshortened perspective, crisp painted art, no text, no watermark',

  // ========================== 4-COST (12) ==========================
  mage:
    'Radiant cinematic action splash art of a bright blonde-haired light-magic sorceress in gleaming silver-white and gold battle breastplate, leaning forward with intense focus as she channels a blinding prismatic rainbow-gold laser beam from her crystalline star-staff, shattering darkness across a grand sunlit crystal hall, dazzling volumetric light rays, AAA painted game art, no text, no watermark',
  lissandra:
    'Chilling monumental dark-fantasy splash art of a towering ancient ice-witch empress whose eyes are sealed beneath a jagged black-iron antlered frost crown, clad in sculpted glacial blue-black ice robes, raising her hands as colossal black-ice spires erupt from a frozen abyssal cavern, haunting icy-cyan underlighting and swirling frost mist, epic high-detail painting, no text, no watermark',
  assassin:
    'Lethal high-contrast stealth action shot of a ruthless masked shadow-ninja master in gunmetal-and-crimson spiked samurai armor with glowing red visor slits, emerging from a pitch-black smoke shadow alongside two sinister shadowy clones, crossing glowing crimson wrist-blades in a moonlit pagoda courtyard, dramatic crimson-and-obsidian lighting, AAA splash art, no text, no watermark',
  jinx:
    'Explosive manic high-energy splash art of a wild skinny chaos-punk girl with insanely long neon-blue twin braids flying everywhere, maniacal wide grin, glowing magenta eyes, perched sideways on a giant shark-faced rocket launcher firing a grinning neon-pink missile across a chaotic neon-lit bridge exploding with colorful graffiti smoke and sparks, hyper-dynamic painted art, no text, no watermark',
  jhin:
    'Theatrical haunting cinematic splash art of a slender masked virtuoso sniper in an asymmetrical porcelain white-and-gold theater mask and flowing ivory-crimson opera cloak, kneeling gracefully in a spotlight of falling red rose petals while aiming an ornate golden-ivory sniper rifle directly through a cloud of crimson theatrical smoke, dramatic baroque lighting, masterpiece painted art, no text, no watermark',
  ahri:
    'Alluring dynamic fantasy splash art of a graceful nine-tailed fox-spirit woman with sleek jet-black hair, fluffy black-tipped fox ears, golden amber eyes and nine billowing snow-white mystical tails fanning out behind her, spinning mid-air in a moonlit blossom forest while hurling a radiant luminous cyan-pink spirit orb, magical glowing wisps, lush AAA painted art, no text, no watermark',
  sejuani:
    'Fierce monumental winter war-charge splash art of a battle-hardened frost tribe war-mother in horned iron-and-fur battle armor, riding astride a colossal tusked armored dire-boar beast charging relentlessly through a raging blizzard while whirling a massive jagged true-ice flail overhead, flying ice shards and dramatic stormy lighting, gritty epic fantasy painting, no text, no watermark',
  riven:
    'Dramatic heroic action freeze-frame of a scarred battle-worn exiled swordswoman with cropped tousled white-silver hair and rugged green-and-bronze shoulder armor, leaping diagonally through wind-blown dust as her shattered runic greatsword reforges itself in blazing emerald-green arcane energy flames, fierce determined gaze, kinetic AAA splash art, no text, no watermark',
  aphelios:
    'Atmospheric moody moonlit splash art of a silent pale dark-haired lunar assassin with teal-indigo ceremonial robes and glowing silver moon-markings under his eyes, standing atop a misty mountain cliff under a massive glowing full moon while five translucent ethereal spirit-moon firearms float and manifest in silver-blue mist around him, poetic high-contrast painting, no text, no watermark',
  akali:
    'Ultra-dynamic stealth combat splash art of an athletic hooded ninja assassin woman with high dark-green ponytail, black cloth face mask, intricate green dragon back-tattoo, mid-leap out of a swirling jade-green smoke shroud while slashing simultaneously with a curved kama sickle and kunai blade, glowing emerald trails in a rainy twilight village, kinetic AAA game art, no text, no watermark',
  nasus:
    'Monumental mythic splash art of a colossal jackal-headed ancient desert god-pharaoh with gleaming obsidian-black fur, towering golden Egyptian nemes headdress and burnished sun-gold battle armor, gripping an enormous glowing golden crescent halberd while ascending amid a raging golden sandstorm and colossal desert pyramids under a blazing sun, epic god-tier fantasy painting, no text, no watermark',
  azir:
    'Majestic imperial god-king splash art of a towering golden-armored falcon-headed Sun Emperor with a regal avian golden mask, plumed sun-crest crown and floating gilded sun-staff, levitating proudly before a colossal blazing golden Sun Disc as shimmering golden sand-warriors materialize from swirling desert dunes below, breathtaking warm golden god-rays, AAA fantasy painting, no text, no watermark',

  // ========================== 5-COST LEGENDARIES (11) ==========================
  aatrox:
    'Apocalyptic god-tier dark-fantasy splash art of a towering crimson-and-obsidian horned Darkin demon warlord with jagged tattered bat-like demonic wings unfurled across a blood-red solar eclipse sky, roaring in fury as he swings a colossal living pulsating crimson greatsword downward, shattering a war-torn mountain battlefield in molten red shockwaves, extreme worm-eye camera, masterpiece AAA game painting, no text, no watermark',
  brand:
    'Cataclysmic elemental splash art of a terrifying living inferno spirit forged of cracked blackened volcanic obsidian skin with roaring incandescent orange-yellow magma blazing from within his chest and eyes, arms thrown wide as towering pillars of wildfire and swirling firestorms consume a ruined fortress around him, intense blinding heat-glow lighting, epic AAA fantasy painting, no text, no watermark',
  aurelion_sol:
    'Awe-inspiring cosmic god-tier splash art of a colossal celestial Eastern-meets-cosmic star-forging dragon with a glowing golden-crown snout, shimmering deep-indigo star-nebula scales and a tail dissolving into swirling galaxies, coiling majestically through outer space while casually cradling a blazing miniature supernova star in its clawed forepaws as meteors rain below, breathtaking epic fantasy masterpiece, no text, no watermark',
  mordekaiser:
    'Overwhelming dread-inducing dark-fantasy splash art of a titanic hollow haunted iron-plate undead warlord standing twelve feet tall in jagged black-steel spiked armor and a horned iron crown-helm with blinding ghostly emerald-green flames burning inside the empty visor, slamming a gargantuan spiked iron mace down to crack open the spectral green Realm of Death, extreme low-angle epic painting, no text, no watermark',
  leesin:
    'Breathtaking peak-action martial-arts splash art of a shredded shirtless blindfolded warrior monk with a blazing crimson cloth blindfold, dark braided topknot and glowing golden dragon tattoos across his chest, frozen mid-air executing an earth-shattering roundhouse dragon kick surrounded by a roaring translucent golden spirit-dragon aura atop storm-swept mountain peaks, explosive kinetic AAA masterpiece, no text, no watermark',
  urgot:
    'Terrifying heavy-metal sci-fantasy splash art of a monstrous hulking bald chem-baron cyborg juggernaut with a menacing metal respirator jaw-mask, glowing toxic-green furnace ribs, six massive spider-like mechanical shotgun legs stomping through sparks and a huge spinning rotary cannon arm firing chains and green fire inside an underground zaunite pit, gritty dark AAA concept art, no text, no watermark',
  kayn:
    'Electrifying split-duality dark-fantasy splash art of a fierce dark-haired shadow-reaper assassin whose left arm and eye are overtaken by pulsing crimson-black demonic corruption, leaping straight out of a shadowy wall while sweeping a massive living red-eyed demonic battle scythe in a swirling vortex of black shadows and blood-red energy slashes, dramatic dutch-angle AAA splash art, no text, no watermark',
  sylas:
    'Explosive rebellious action splash art of a muscular shirtless escaped prisoner-mage with wild tousled dark-brown hair, fierce defiant snarl, heavy broken petricite iron shackles bolted to his wrists, whipping two massive glowing violet-and-gold stolen-magic chains outward to shatter marble pillars in a dazzling storm of stolen arcane lightning, kinetic low-angle AAA painting, no text, no watermark',
  belveth:
    'Eldritch awe-inspiring cosmic-horror splash art of a gigantic non-humanoid Void Manta-Ray Empress unfurling colossal translucent lavender-and-magenta wing-fins lined with glowing golden-violet eyes, hovering ominously over a crumbling sunken violet ocean city while swarms of purple void-remora creatures surge from a swirling magenta abyss, breathtaking otherworldly AAA painting, no text, no watermark',
  fizz:
    'Exhilarating high-tension ocean-fantasy splash art of a mischievous nimble turquoise amphibious sea-trickster creature with sweeping head-fins, playful fierce grin and gleaming golden eyes, vaulting acrobatically off the tip of a glowing golden-bronze trident as a colossal armored deep-sea megashark bursts vertically out of crashing turquoise tidal waves behind him, dramatic sunlit sea spray, vibrant AAA splash art, no text, no watermark',
  veigar:
    'Epic dark-whimsical cosmic splash art of a tiny sinister shadowy yordle archmage whose face is pitch-black shadow with two blazing glowing yellow eyes beneath a gigantic crooked gold-trimmed midnight-blue wizard hat, perched atop floating dark-matter rocks while both armored gauntlets conjure a cataclysmic storm of blazing violet-and-gold dark-star meteors raining across the cosmos, dramatic AAA painted art, no text, no watermark',
};

const ALL_KEYS = Object.keys(BESPOKE_CHAMPION_PROMPTS);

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
          input: {
            prompt,
            negative_prompt:
              'text, watermark, signature, logo, frame, border, blurry, deformed, duplicate faces, generic identical white hair anime portrait, flat plain background, lowres',
          },
          parameters: { size: '768*768', n: 1 },
        }),
      },
    );
    const data = await res.json();
    if (res.ok && data?.output?.task_id) {
      return data.output.task_id;
    }
    if (res.status === 429 || String(data?.code || '').includes('Throttling')) {
      const waitMs = attempt * 4000;
      console.log(`  [RateLimit] waiting ${waitMs / 1000}s before retry ${attempt}/6...`);
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    throw new Error(`DashScope create failed (${res.status}): ${JSON.stringify(data)}`);
  }
  throw new Error('DashScope create failed after 6 retries');
}

async function pollTask(taskId) {
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 2500));
    const res = await fetch(`https://dashscope.aliyuncs.com/api/v1/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${API_KEY}` },
    });
    const data = await res.json();
    const status = data?.output?.task_status;
    if (status === 'SUCCEEDED') {
      const url = data?.output?.results?.[0]?.url;
      if (!url) throw new Error(`No image URL in result: ${JSON.stringify(data)}`);
      return url;
    }
    if (status === 'FAILED' || status === 'CANCELED') {
      throw new Error(`Task ${taskId} ${status}: ${JSON.stringify(data)}`);
    }
  }
  throw new Error(`Task ${taskId} timed out`);
}

async function downloadImage(url, destPath) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
}

async function processOne(key) {
  const prompt = BESPOKE_CHAMPION_PROMPTS[key];
  if (!prompt) throw new Error(`Unknown champion key: ${key}`);
  const outPath = path.join(OUT_DIR, `${key}.jpg`);
  const taskId = await createTask(prompt);
  const url = await pollTask(taskId);
  await downloadImage(url, outPath);
  progress.done[key] = { at: new Date().toISOString(), taskId };
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2));
  console.log(`[OK] ${key}.jpg (${Object.keys(progress.done).length}/${ALL_KEYS.length})`);
}

async function main() {
  const args = process.argv.slice(2);
  let targetKeys = [];
  if (args.includes('--sample')) {
    targetKeys = ['aurelion_sol', 'warwick', 'teemo'];
  } else if (args.includes('--only')) {
    const idx = args.indexOf('--only');
    targetKeys = (args[idx + 1] || '').split(',').map((s) => s.trim()).filter(Boolean);
  } else if (args.includes('--all')) {
    targetKeys = ALL_KEYS.filter((k) => !progress.done[k]);
  } else {
    console.log(`Total bespoke champion prompts defined: ${ALL_KEYS.length}`);
    console.log('Usage: --sample | --all | --only k1,k2');
    return;
  }

  console.log(`Generating ${targetKeys.length} bespoke champion portraits (${Object.keys(progress.done).length}/${ALL_KEYS.length} already done)...`);
  let failed = 0;
  for (const key of targetKeys) {
    try {
      await processOne(key);
      await new Promise((r) => setTimeout(r, 1200));
    } catch (err) {
      failed++;
      console.error(`[FAIL] ${key}:`, err.message);
      if (String(err.message).includes('Arrearage') || String(err.message).includes('InvalidApiKey')) {
        console.error('Stopping early due to account billing/auth error.');
        break;
      }
    }
  }
  console.log(`Done! Completed=${Object.keys(progress.done).length}/${ALL_KEYS.length}, Failed=${failed}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
