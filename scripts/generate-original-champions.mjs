/**
 * Resumable batch generator for 62 original BoboChess (《星穹弈境》) hero portraits
 * via Alibaba Cloud DashScope (wanx2.1-t2i-plus).
 *
 * Usage (PowerShell):
 *   $env:DASHSCOPE_API_KEY = "<your-key>"
 *   node scripts/generate-original-champions.mjs
 *
 * Safely tracks completed keys in `.tmp-art-progress/champions.json` so it can be
 * interrupted and resumed anytime without regenerating finished portraits.
 */
import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.DASHSCOPE_API_KEY;
if (!API_KEY) {
  console.error('Missing env DASHSCOPE_API_KEY. Set it before running.');
  process.exit(1);
}

const OUT_DIR = path.resolve('public/assets/champions');
const PROGRESS_FILE = path.resolve('.tmp-art-progress/champions.json');
fs.mkdirSync(path.dirname(PROGRESS_FILE), { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const progress = fs.existsSync(PROGRESS_FILE)
  ? JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'))
  : { done: {} };

// Scan existing champion filenames in public/assets/champions
const files = fs
  .readdirSync(OUT_DIR)
  .filter((f) => /\.(jpg|jpeg|png)$/i.test(f))
  .sort();

const STYLE_SUFFIX =
  'high fantasy game character portrait bust, celestial gold and astral blue accents, dramatic studio rim lighting, crisp stylized 2.5D painted game icon art, centered face and shoulders, dark starry obsidian background, no text, no watermark, no border, no logo';

const ARCHETYPE_HINTS = {
  ashe: 'frost elf female archer with glowing crystalline ice bow and silver hair',
  tank: 'colossal bearded frost knight holding a massive rune-etched ice tower shield',
  warrior: 'fierce viking berserker warrior wielding dual lightning-forged battle axes',
  mage: 'radiant celestial light sorceress holding a golden prism staff, glowing eyes',
  assassin: 'masked shadow ninja assassin with glowing crimson energy twin blades',
  malphite: 'ancient living obsidian and sapphire crystal mountain golem guardian',
  darius: 'imposing crimson iron-armored imperial general wielding a giant heavy war axe',
  brand: 'elemental fire mage engulfed in swirling molten amber flames',
  varus: 'dark astral archer with violet corrupted energy bow and glowing eyes',
  katarina: 'agile crimson-haired blade dancer assassin holding twin enchanted daggers',
  soraka: 'serene astral healer priestess with crescent golden crown and starry staff',
  lulu: 'whimsical tiny star-fae enchantress with oversized wizard hat and glowing fairy',
  lissandra: 'regal ancient ice empress wearing a jagged dark frost crown covering her eyes',
  jinx: 'energetic rebel cannon girl with long neon blue braids and golden star rocket launcher',
  sona: 'ethereal celestial musician maiden floating beside a glowing golden astral harp',
  blitzcrank: 'friendly brass-and-steel steampunk clockwork golem with glowing blue core',
  annie: 'young fire-wielding prodigy girl summoning glowing magma embers, dark cute cloak',
  aatrox: 'towering fallen celestial warlord with dark crimson wings and colossal greatsword',
  fizz: 'playful deep-sea astral trickster amphibian warrior holding a glowing sapphire trident',
  veigar: 'mysterious tiny dark-star archmage with glowing yellow eyes under a giant pointed hat',
};

function buildPrompt(key) {
  const hint =
    ARCHETYPE_HINTS[key] ||
    `unique original celestial fantasy RPG hero "${key}" with distinctive arcane armor and glowing elemental weapon`;
  return `${hint}, ${STYLE_SUFFIX}`;
}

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
    if (res.ok && data?.output?.task_id) {
      return data.output.task_id;
    }
    if (res.status === 429 || String(data?.code || '').includes('Throttling')) {
      const waitMs = attempt * 4000;
      console.log(`  [RateLimit] waiting ${waitMs / 1000}s before retry ${attempt}/6...`);
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    throw new Error(`Create task failed: ${JSON.stringify(data)}`);
  }
  throw new Error('Rate limit persisted after 6 retries');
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
      if (!url) throw new Error('Succeeded without image URL');
      return url;
    }
    if (status === 'FAILED' || status === 'CANCELED') {
      throw new Error(`Task ${taskId} ${status}: ${JSON.stringify(data)}`);
    }
  }
  throw new Error(`Task ${taskId} timed out`);
}

async function downloadVerified(url, outPath) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50;
  if (!isJpg && !isPng) throw new Error('Downloaded file failed JPEG/PNG magic byte check');
  fs.writeFileSync(outPath, buf);
}

const pending = files.filter((f) => !progress.done[f]);
console.log(`Total champions: ${files.length}, already regenerated: ${files.length - pending.length}, pending: ${pending.length}`);

const CONCURRENCY = 1;
let cursor = 0;

async function worker(id) {
  while (cursor < pending.length) {
    const file = pending[cursor++];
    const key = path.parse(file).name;
    const outPath = path.join(OUT_DIR, file);
    try {
      console.log(`[W${id}] (${cursor}/${pending.length}) Generating ${file}...`);
      const taskId = await createTask(buildPrompt(key));
      const url = await pollTask(taskId);
      await downloadVerified(url, outPath);
      progress.done[file] = new Date().toISOString();
      fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2));
      console.log(`[W${id}] OK -> ${file}`);
      await new Promise((r) => setTimeout(r, 1200));
    } catch (err) {
      console.error(`[W${id}] ERR ${file}:`, err.message);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i + 1)));
console.log('Batch complete!');
