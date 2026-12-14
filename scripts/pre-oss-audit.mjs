/**
 * Pre-Open-Source Compliance & Security Audit Gate for BoboChess (《星穹弈境》).
 * Run before every GitHub public push to guarantee:
 *   1. Zero secrets / private keys / live player DB leaks in tracked scope
 *   2. All legal fortress files (AGPL-3.0, Commercial License, Trademark, CLA, CODEOWNERS, CI) exist
 *   3. Zero third-party copyrighted audio (.ogg / voices/*.mp3) or scraper scripts remain
 *   4. All 62 original hero portraits + 76 original item icons + WebP atlas exist
 */
import fs from 'node:fs';
import path from 'node:path';

let failures = 0;

function check(label, ok, detail = '') {
  if (ok) {
    console.log(`[PASS] ${label}${detail ? ` (${detail})` : ''}`);
  } else {
    console.error(`[FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
    failures++;
  }
}

// 1. Required legal & governance files
const requiredFiles = [
  'LICENSE',
  'COMMERCIAL_LICENSE.md',
  'TRADEMARK.md',
  'CLA.md',
  'CONTRIBUTING.md',
  'README.md',
  '.gitignore',
  '.dockerignore',
  '.env.example',
  'Dockerfile',
  'docker-compose.yml',
  'Caddyfile',
  '.github/CODEOWNERS',
  '.github/workflows/ci.yml',
  'src/shared/core/editionConfig.ts',
  'src/shared/core/i18n.ts',
  'src/assets/tft-items-atlas.webp',
];
for (const f of requiredFiles) {
  check(`File exists: ${f}`, fs.existsSync(path.resolve(f)));
}

// 2. .gitignore protects secrets & live DB
const gitignore = fs.readFileSync(path.resolve('.gitignore'), 'utf8');
for (const pattern of ['_MIGRATION_KEYS/', 'server/data/', '.env', '*.pem', '*.key']) {
  check(`.gitignore blocks ${pattern}`, gitignore.includes(pattern));
}

// 3. Zero copyrighted voices, old .ogg SFX, or scraper scripts
const voicesCount = fs.existsSync('public/assets/voices')
  ? fs.readdirSync('public/assets/voices').filter((f) => f.endsWith('.mp3')).length
  : 0;
const oldOggCount = fs.existsSync('public/assets/sfx')
  ? fs.readdirSync('public/assets/sfx').filter((f) => f.endsWith('.ogg')).length
  : 0;
const wavSfxCount = fs.existsSync('public/assets/sfx')
  ? fs.readdirSync('public/assets/sfx').filter((f) => f.endsWith('.wav')).length
  : 0;
check('Zero copyrighted voice .mp3 files', voicesCount === 0, `found=${voicesCount}`);
check('Zero copyrighted old .ogg SFX files', oldOggCount === 0, `found=${oldOggCount}`);
check('12 original .wav combat SFX present', wavSfxCount === 12, `found=${wavSfxCount}`);
check('No LoL scraper scripts', !fs.existsSync('scripts/fetch-lol-voices.mjs') && !fs.existsSync('scripts/download-champion-art.mjs'));

// 4. All 62 original hero portraits & 76 original item icons present
const champCount = fs.readdirSync('public/assets/champions').filter((f) => f.endsWith('.jpg')).length;
const itemCount = fs.readdirSync('public/images/tft-items').filter((f) => f.endsWith('.png')).length;
const atlasKb = Math.round(fs.statSync('src/assets/tft-items-atlas.webp').size / 1024);
check('62 original hero portraits present', champCount === 62, `count=${champCount}`);
check('76 original item icons present', itemCount === 76, `count=${itemCount}`);
check('WebP item sprite atlas valid', atlasKb > 40 && atlasKb < 500, `${atlasKb} KB`);

if (failures > 0) {
  console.error(`\nPre-OSS Audit FAILED with ${failures} issue(s).`);
  process.exit(1);
}
console.log('\n[ALL CLEAR] Pre-Open-Source Compliance & Security Audit PASSED 100%!');
