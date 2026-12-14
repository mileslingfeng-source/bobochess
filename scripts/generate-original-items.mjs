/**
 * Resumable batch generator for 76 original BoboChess (《星穹弈境》) item & relic icons
 * via Alibaba Cloud DashScope (wanx2.1-t2i-plus).
 *
 * After generating all 76 icons into `public/images/tft-items/`, run:
 *   python scripts/build-item-atlas.py
 * to repack the single WebP sprite atlas `src/assets/tft-items-atlas.webp`.
 */
import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.DASHSCOPE_API_KEY;
if (!API_KEY) {
  console.error('Missing env DASHSCOPE_API_KEY. Set it before running.');
  process.exit(1);
}

const OUT_DIR = path.resolve('public/images/tft-items');
const PROGRESS_FILE = path.resolve('.tmp-art-progress/items.json');
fs.mkdirSync(path.dirname(PROGRESS_FILE), { recursive: true });

const progress = fs.existsSync(PROGRESS_FILE)
  ? JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'))
  : { done: {} };

const files = fs
  .readdirSync(OUT_DIR)
  .filter((f) => /\.png$/i.test(f))
  .sort();

const STYLE_SUFFIX =
  'high fantasy RPG game equipment icon, celestial gold and astral sapphire glow, crisp stylized 2.5D hand-painted game inventory icon, centered single object, dark navy obsidian vignette background, ultra sharp silhouette, no text, no letters, no watermark, no frame';

function buildPrompt(fileName) {
  const cleanName = path
    .parse(fileName)
    .name.replace(/[-_]+/g, ' ')
    .replace(/\b(tft|lol|item|emblem)\b/gi, '')
    .trim();
  const isEmblem = /emblem/i.test(fileName);
  const subject = isEmblem
    ? `ornate glowing golden celestial crest badge emblem representing ${cleanName}`
    : `enchanted legendary fantasy artifact gear item: ${cleanName}`;
  return `${subject}, ${STYLE_SUFFIX}`;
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
console.log(`Total items: ${files.length}, already regenerated: ${files.length - pending.length}, pending: ${pending.length}`);

const CONCURRENCY = 1;
let cursor = 0;

async function worker(id) {
  while (cursor < pending.length) {
    const file = pending[cursor++];
    const outPath = path.join(OUT_DIR, file);
    try {
      console.log(`[W${id}] (${cursor}/${pending.length}) Generating ${file}...`);
      const taskId = await createTask(buildPrompt(file));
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
console.log('Item icon batch complete!');
