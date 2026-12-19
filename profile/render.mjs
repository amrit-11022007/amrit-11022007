import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const dataPath = path.join(__dirname, 'data', 'github.json');
const cardsDir = path.join(__dirname, 'cards');
const readmePath = path.join(rootDir, 'README.md');

const FONT_REGULAR_PATH = path.join(
  rootDir,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const FONT_BOLD_PATH = path.join(
  rootDir,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);

const config = JSON.parse(await readFile(configPath, 'utf8'));
const fontRegularBuf = await readFile(FONT_REGULAR_PATH);
const fontBoldBuf = await readFile(FONT_BOLD_PATH);

// Load real GitHub data if available; otherwise mark sample mode.
let ghData = null;
let isSample = false;
if (existsSync(dataPath)) {
  ghData = JSON.parse(await readFile(dataPath, 'utf8'));
} else {
  isSample = true;
  ghData = buildSampleData();
}

function seededRand(seed) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSampleData() {
  const rand = seededRand(`${config.username}-sample-calendar`);
  const today = new Date('2026-12-19T00:00:00Z');
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 364);
  // Align start back to Sunday
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());

  const weeks = [];
  let total = 0;
  let dayIdx = 0;
  let cur = new Date(start);

  while (cur <= today) {
    const contributionDays = [];
    for (let w = 0; w < 7 && cur <= today; w++) {
      const iso = cur.toISOString().slice(0, 10);
      // Create a natural-looking pattern with one clear sample streak
      const inLongStreak = dayIdx >= 188 && dayIdx <= 215;
      const inCurrentStreak = dayIdx >= Math.floor((today - start) / 86400000) - 4;
      const r = rand();
      let count = 0;
      if (inLongStreak) {
        count = 2 + Math.floor(r * 7);
      } else if (inCurrentStreak) {
        count = 1 + Math.floor(r * 5);
      } else if (r > 0.42) {
        count = r > 0.88 ? 8 + Math.floor(r * 6) : 1 + Math.floor(r * 5);
      }
      let level = 0;
      if (count >= 9) level = 4;
      else if (count >= 6) level = 3;
      else if (count >= 3) level = 2;
      else if (count >= 1) level = 1;

      contributionDays.push({ date: iso, contributionCount: count, level, weekday: w });
      total += count;
      cur.setUTCDate(cur.getUTCDate() + 1);
      dayIdx++;
    }
    weeks.push({ contributionDays });
  }

  return {
    username: config.username,
    stats: {
      commits: 412,
      prs: 28,
      issues: 14,
      stars: 19,
      repos: 16,
      followers: 24,
    },
    calendar: {
      totalContributions: total,
      weeks,
    },
    languages: {
      totalSize: 100000,
      items: [
        { name: 'C++', color: '#E6A800', size: 34000 },
        { name: 'TypeScript', color: '#C98500', size: 28000 },
        { name: 'JavaScript', color: '#F5C736', size: 15000 },
        { name: 'Python', color: '#9E6800', size: 11000 },
        { name: 'C', color: '#7D5000', size: 7000 },
        { name: 'Other', color: '#BFA76A', size: 5000 },
      ],
    },
    projects: {},
  };
}

// 5x7 crisp pixel font glyphs
const PIXEL_FONT_5X7 = {
  A: [
    '01110',
    '10001',
    '10001',
    '11111',
    '10001',
    '10001',
    '10001',
  ],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function shortHash(text) {
  return createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function formatNumber(n) {
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatShortDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[m - 1]} ${d}`;
}

function formatDateRange(startIso, endIso) {
  if (!startIso || !endIso) return '—';
  if (startIso === endIso) return formatShortDate(startIso);
  const [sy] = startIso.split('-');
  const [ey] = endIso.split('-');
  if (sy === ey) {
    return `${formatShortDate(startIso)} – ${formatShortDate(endIso)}`;
  }
  return `${formatShortDate(startIso)} '${sy.slice(2)} – ${formatShortDate(endIso)} '${ey.slice(2)}`;
}

function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = line ? `${line} ${w}` : w;
    if (next.length <= maxChars) {
      line = next;
    } else if (lines.length < maxLines - 1) {
      if (line) lines.push(line);
      line = w;
    } else {
      const rest = [line, ...words.slice(i)].filter(Boolean).join(' ');
      lines.push(rest.length > maxChars ? `${rest.slice(0, maxChars - 1).trimEnd()}…` : rest);
      return lines;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Inline a nested SVG group transformed to (x, y) without nested <svg> positioning bugs across librsvg.
function renderIconAt(slug, x, y, size, color) {
  const normalized = String(slug || '').toLowerCase();
  const key = `si${normalized.charAt(0).toUpperCase()}${normalized.slice(1)}`;
  const icon = simpleIcons[key];
  const scale = size / 24;
  if (icon) {
    return `<g transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${scale.toFixed(4)})"><path d="${icon.path}" fill="${color}"/></g>`;
  }
  if (normalized === 'linkedin') {
    return `<g transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${scale.toFixed(4)})" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="4"/>
      <line x1="8" y1="11" x2="8" y2="16.2"/>
      <circle cx="8" cy="7.9" r="1.05" fill="${color}" stroke="none"/>
      <path d="M12 16.2v-5.2m0 2c0-1.45 1.15-2.2 2.3-2.2s2.2.8 2.2 2.3v3.1"/>
    </g>`;
  }
  if (normalized === 'mail' || normalized === 'email') {
    return `<g transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${scale.toFixed(4)})" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2.8" y="5" width="18.4" height="14" rx="3"/>
      <path d="M3.5 6.8l8.5 6.1 8.5-6.1"/>
    </g>`;
  }
  return `<g transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${scale.toFixed(4)})" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3.5" y="3.5" width="17" height="17" rx="3"/>
    <path d="M10 9l-3 3 3 3M14 9l3 3-3 3"/>
  </g>`;
}

// Subset JetBrains Mono to only characters present in `texts` and emit @font-face CSS.
const fontCache = new Map();
async function buildFontFaceCss(regularChars, boldChars) {
  const dedupe = (str) => [...new Set(str)].sort().join('');
  const parts = [];

  if (regularChars) {
    const chars = dedupe(` ${regularChars}`);
    const cacheKey = `400:${chars}`;
    let b64 = fontCache.get(cacheKey);
    if (!b64) {
      const sub = await subsetFont(fontRegularBuf, chars, { targetFormat: 'woff2' });
      b64 = Buffer.from(sub).toString('base64');
      fontCache.set(cacheKey, b64);
    }
    parts.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${b64}) format('woff2');}`
    );
  }

  if (boldChars) {
    const chars = dedupe(` ${boldChars}`);
    const cacheKey = `700:${chars}`;
    let b64 = fontCache.get(cacheKey);
    if (!b64) {
      const sub = await subsetFont(fontBoldBuf, chars, { targetFormat: 'woff2' });
      b64 = Buffer.from(sub).toString('base64');
      fontCache.set(cacheKey, b64);
    }
    parts.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url(data:font/woff2;base64,${b64}) format('woff2');}`
    );
  }

  return parts.join('\n');
}

function sampleBadge(theme, x, y, text = 'Sample data') {
  const w = 96;
  const h = 22;
  return `
    <g>
      <rect x="${x - w}" y="${y}" width="${w}" height="${h}" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="${x - w + 8}" y="${y + 7.5}" width="7" height="7" rx="2" fill="${theme.squares[3]}"/>
      <text x="${x - w + 20}" y="${y + 14.5}" class="mono-r" font-size="10.5" fill="${theme.muted}">${esc(text)}</text>
    </g>
  `;
}

async function wrapSvg({ width, height, title, theme, regularText = '', boldText = '', css, body }) {
  const fontCss = await buildFontFaceCss(regularText, boldText);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    ${fontCss}
    .mono-r { font-family: 'JetBrains Mono', monospace; font-weight: 400; }
    .mono-b { font-family: 'JetBrains Mono', monospace; font-weight: 700; }
    ${css}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="16" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

// ---------- Portrait Processing (40x40 rounded square grid) ----------
async function loadPortraitGrid() {
  const photoPath = path.join(rootDir, config.photo || 'Amrit.jpeg');
  const grid = 40;
  const img = sharp(photoPath);
  const meta = await img.metadata();
  const minDim = Math.min(meta.width, meta.height);
  const cropCfg = config.photoCrop ?? { x: 0.16, y: 0.05, size: 0.68 };
  const size = Math.min(minDim, Math.round(minDim * cropCfg.size));
  const left = Math.max(0, Math.min(meta.width - size, Math.round(meta.width * cropCfg.x)));
  const top = Math.max(0, Math.min(meta.height - size, Math.round(meta.height * cropCfg.y)));

  const raw = await sharp(photoPath)
    .extract({ left, top, width: size, height: size })
    .greyscale()
    .resize(grid, grid, { fit: 'cover', kernel: 'lanczos3' })
    .normalise({ lower: 2, upper: 98 })
    .raw()
    .toBuffer();

  // Compute percentile contrast enhancement & detect plain dark background via border flood-fill.
  const pixels = Array.from(raw);
  const bgThreshold = 34; // plain dark background luminance threshold
  const isBg = new Uint8Array(grid * grid);
  const queue = [];

  const pushIfBg = (r, c) => {
    if (r < 0 || r >= grid || c < 0 || c >= grid) return;
    const idx = r * grid + c;
    if (isBg[idx]) return;
    if (pixels[idx] <= bgThreshold) {
      isBg[idx] = 1;
      queue.push(idx);
    }
  };

  for (let i = 0; i < grid; i++) {
    pushIfBg(0, i);
    pushIfBg(grid - 1, i);
    pushIfBg(i, 0);
    pushIfBg(i, grid - 1);
  }
  while (queue.length) {
    const idx = queue.shift();
    const r = Math.floor(idx / grid);
    const c = idx % grid;
    pushIfBg(r - 1, c);
    pushIfBg(r + 1, c);
    pushIfBg(r, c - 1);
    pushIfBg(r, c + 1);
  }

  // Map non-background pixels to 6 subject shades (1..6), leaving background as 0 (empty square).
  const levels = new Uint8Array(grid * grid);
  for (let i = 0; i < grid * grid; i++) {
    if (isBg[i]) {
      levels[i] = 0;
      continue;
    }
    const v = pixels[i] / 255;
    // Gentle S-curve / gamma so midtones of the face stay crisp and expressive
    const boosted = Math.pow(v, 0.85);
    let shade = 1 + Math.floor(boosted * 6);
    if (shade > 6) shade = 6;
    if (shade < 1) shade = 1;
    levels[i] = shade;
  }

  return { grid, levels };
}

const portrait = await loadPortraitGrid();

// Compute streak metrics from calendar weeks.
function analyzeCalendar(calendar) {
  const days = [];
  for (const week of calendar.weeks ?? []) {
    for (const d of week.contributionDays ?? []) {
      let level = d.level;
      if (typeof level !== 'number') {
        switch (d.contributionLevel) {
          case 'FIRST_QUARTILE': level = 1; break;
          case 'SECOND_QUARTILE': level = 2; break;
          case 'THIRD_QUARTILE': level = 3; break;
          case 'FOURTH_QUARTILE': level = 4; break;
          default: level = 0;
        }
      }
      days.push({
        date: d.date,
        count: d.contributionCount ?? 0,
        level,
        weekday: d.weekday ?? new Date(`${d.date}T00:00:00Z`).getUTCDay(),
      });
    }
  }

  // Longest streak
  let longest = { len: 0, start: null, end: null, startIdx: -1, endIdx: -1 };
  let runLen = 0;
  let runStart = 0;
  for (let i = 0; i < days.length; i++) {
    if (days[i].count > 0) {
      if (runLen === 0) runStart = i;
      runLen++;
      if (runLen >= longest.len) {
        longest = {
          len: runLen,
          start: days[runStart].date,
          end: days[i].date,
          startIdx: runStart,
          endIdx: i,
        };
      }
    } else {
      runLen = 0;
    }
  }

  // Current streak (counting backward from latest day; allow today=0 if yesterday>0)
  let current = { len: 0, start: null, end: null };
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) idx--;
  if (idx >= 0 && days[idx].count > 0) {
    const endIdx = idx;
    while (idx >= 0 && days[idx].count > 0) idx--;
    const startIdx = idx + 1;
    current = {
      len: endIdx - startIdx + 1,
      start: days[startIdx].date,
      end: days[endIdx].date,
    };
  }

  // Build week columns strictly aligned to weekday rows 0..6
  const weeks = [];
  for (const w of calendar.weeks ?? []) {
    const col = [];
    for (const d of w.contributionDays ?? []) {
      const flat = days.find((x) => x.date === d.date);
      col.push(flat);
    }
    weeks.push(col);
  }

  return {
    total: calendar.totalContributions ?? days.reduce((s, d) => s + d.count, 0),
    days,
    weeks,
    longest,
    current,
    firstDate: days[0]?.date ?? '',
    lastDate: days[days.length - 1]?.date ?? '',
  };
}

const streakInfo = analyzeCalendar(ghData.calendar);

// ---------- Card 1: Header (1280 x 420) ----------
async function renderHeader(mode, theme) {
  const width = 1280;
  const height = 420;
  const grid = portrait.grid;
  const cell = 7.6;
  const gap = 1.4;
  const pitch = cell + gap;
  const gridSize = grid * pitch - gap;
  const gx0 = 38;
  const gy0 = (height - gridSize) / 2;

  // Flip the 6 subject shades between light and dark mode so the portrait reads clearly in both.
  // Dark mode: low luminance -> dim gold (#3D300C), high luminance -> bright yellow (#FFE666).
  // Light mode: flipped! low luminance -> darkest bronze/gold (#351F00) so hair/glasses/shadows stay dark,
  // while bright skin highlights stay luminous warm gold (#F5DC8A) and background remains empty cream.
  const portraitRects = [];
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const lv = portrait.levels[r * grid + c];
      let fill = theme.portrait[0];
      if (lv > 0) {
        const shadeIdx = mode === 'light' ? 7 - lv : lv;
        fill = theme.portrait[shadeIdx];
      }
      const x = (gx0 + c * pitch).toFixed(1);
      const y = (gy0 + r * pitch).toFixed(1);
      const delay = (((r + c) / (2 * grid - 2)) * 1.15).toFixed(2);
      const cls = lv === 0 ? 'pt-bg' : 'pt';
      portraitRects.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${fill}" class="${cls}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  // Name in 5x7 pixel font on a contribution-style square grid
  const rawName = (config.name || 'Amrit').toUpperCase();
  const letters = rawName.split('').map((ch) => PIXEL_FONT_5X7[ch] ?? PIXEL_FONT_5X7[' ']);
  const textCols = letters.length * 5 + Math.max(0, letters.length - 1);
  const nameGridCols = Math.max(textCols + 6, 37);
  const nameGridRows = 9;
  const colOffset = Math.floor((nameGridCols - textCols) / 2);
  const rowOffset = 1;

  const isNameCell = (r, c) => {
    const lr = r - rowOffset;
    if (lr < 0 || lr >= 7) return false;
    let lc = c - colOffset;
    if (lc < 0 || lc >= textCols) return false;
    const letterIdx = Math.floor(lc / 6);
    const inLetterCol = lc % 6;
    if (inLetterCol === 5) return false;
    return letters[letterIdx]?.[lr]?.[inLetterCol] === '1';
  };

  const rand = seededRand(`${config.username}-name-grid`);
  const nx0 = 446;
  const ny0 = 96;
  const areaW = 794;
  const nGap = 3.6;
  const nPitch = (areaW + nGap) / nameGridCols;
  const nCell = nPitch - nGap;

  const nameRects = [];
  for (let r = 0; r < nameGridRows; r++) {
    for (let c = 0; c < nameGridCols; c++) {
      const lit = isNameCell(r, c);
      const x = (nx0 + c * nPitch).toFixed(1);
      const y = (ny0 + r * nPitch).toFixed(1);
      const randLv = rand() < 0.28 ? 0 : 1 + Math.floor(rand() * 3);
      const startColor = theme.squares[randLv];
      const baseColor = lit ? theme.squares[4] : theme.squares[rand() < 0.55 ? 0 : 1];
      const delay = ((c / nameGridCols) * 1.1 + r * 0.025).toFixed(2);
      const sweepDelay = (1.6 + (c + r * 0.6) * 0.045).toFixed(2);
      if (lit) {
        // Resting state is lit peak color; keyframe morphs random contribution square -> lit -> soft shimmer sweep -> hold.
        nameRects.push(
          `<rect x="${x}" y="${y}" width="${nCell.toFixed(1)}" height="${nCell.toFixed(1)}" rx="3.8" fill="${baseColor}" class="nm-lit" style="--sc:${startColor};animation-delay:${delay}s"/>`
        );
        // Subtle sweep highlight square on top for soft light wave
        nameRects.push(
          `<rect x="${x}" y="${y}" width="${nCell.toFixed(1)}" height="${nCell.toFixed(1)}" rx="3.8" fill="${mode === 'dark' ? '#FFF8CC' : '#FFFDF0'}" class="nm-sweep" opacity="0" style="animation-delay:${sweepDelay}s"/>`
        );
      } else {
        nameRects.push(
          `<rect x="${x}" y="${y}" width="${nCell.toFixed(1)}" height="${nCell.toFixed(1)}" rx="3.8" fill="${baseColor}" class="nm-dim" style="--sc:${startColor};animation-delay:${delay}s"/>`
        );
      }
    }
  }

  const eyebrow = `// ${config.username}`;
  const role = config.role || '';
  const location = config.location || '';

  const css = `
    .pt, .pt-bg { transform-box: fill-box; transform-origin: center; }
    .pt { animation: popTile 12s ease-in-out infinite; }
    .pt-bg { animation: popBg 12s ease-in-out infinite; }
    @keyframes popTile {
      0%, 2% { opacity: 0.08; transform: scale(0.35); }
      7%, 82% { opacity: 1; transform: scale(1); }
      89%, 100% { opacity: 0.08; transform: scale(0.35); }
    }
    @keyframes popBg {
      0%, 2% { opacity: 0.12; transform: scale(0.5); }
      7%, 82% { opacity: 0.92; transform: scale(1); }
      89%, 100% { opacity: 0.12; transform: scale(0.5); }
    }
    .nm-lit {
      transform-box: fill-box; transform-origin: center;
      animation: litName 12s ease-in-out infinite;
    }
    @keyframes litName {
      0%, 6% { fill: var(--sc); transform: scale(0.92); opacity: 0.85; }
      14%, 82% { fill: ${theme.squares[4]}; transform: scale(1); opacity: 1; }
      88%, 94% { fill: var(--sc); transform: scale(0.92); opacity: 0.65; }
      100% { fill: var(--sc); transform: scale(0.92); opacity: 0.85; }
    }
    .nm-dim {
      animation: dimGrid 12s ease-in-out infinite;
    }
    @keyframes dimGrid {
      0%, 6% { fill: var(--sc); opacity: 0.82; }
      14%, 82% { opacity: 0.65; }
      88%, 100% { fill: var(--sc); opacity: 0.72; }
    }
    .nm-sweep {
      animation: sweepLight 12s ease-in-out infinite;
    }
    @keyframes sweepLight {
      0%, 10% { opacity: 0; }
      14% { opacity: 0.55; }
      20%, 58% { opacity: 0; }
      62% { opacity: 0.35; }
      68%, 100% { opacity: 0; }
    }
    .cursor { animation: blink 1.2s steps(2, start) infinite; }
    @keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.15; } }
    .meta-fade { animation: fadeUp 12s ease-in-out infinite; }
    @keyframes fadeUp {
      0%, 4% { opacity: 0; transform: translateY(6px); }
      12%, 82% { opacity: 1; transform: translateY(0); }
      89%, 100% { opacity: 0; transform: translateY(4px); }
    }
  `;

  // Crisp subtle pin icon for location
  const pinY = 351;
  const pinSvg = `<g transform="translate(446, ${pinY}) scale(0.8)" fill="none" stroke="${theme.squares[3]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/>
    <circle cx="12" cy="11" r="2.2" fill="${theme.squares[3]}" stroke="none"/>
  </g>`;

  const body = `
    <rect x="28" y="20" width="${(gridSize + 20).toFixed(1)}" height="${(gridSize + 20).toFixed(1)}" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
    <g>${portraitRects.join('')}</g>

    <line x1="422" y1="42" x2="422" y2="${height - 42}" stroke="${theme.border}" stroke-width="1" stroke-dasharray="4 6"/>

    <g class="meta-fade">
      <rect x="446" y="54" width="10" height="10" rx="2.5" fill="${theme.squares[3]}" class="cursor"/>
      <text x="466" y="64" class="mono-r" font-size="15" fill="${theme.muted}">${esc(eyebrow)}</text>
    </g>

    <g>${nameRects.join('')}</g>

    <g class="meta-fade">
      <text x="446" y="334" class="mono-b" font-size="25" fill="${theme.text}">${esc(role)}</text>
      ${pinSvg}
      <text x="472" y="366" class="mono-r" font-size="18" fill="${theme.muted}">${esc(location)}</text>
      <g transform="translate(1152, 355)">
        ${[0, 1, 2, 3, 4].map((lv, i) => `<rect x="${i * 18}" y="0" width="12" height="12" rx="3" fill="${theme.squares[lv]}"/>`).join('')}
      </g>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    title: `${config.name} — ${role}, ${location}`,
    theme,
    regularText: eyebrow + location,
    boldText: role,
    css,
    body,
  });
}

// ---------- Card 2: About (git log --graph) ----------
async function renderAbout(theme) {
  const width = 1280;
  const commits = config.about ?? [];
  const rowH = 52;
  const topY = 74;
  const height = topY + commits.length * rowH + 26;
  const lineTop = topY + 20;
  const lineBot = topY + (commits.length - 1) * rowH + 20;
  const lineLen = Math.max(1, lineBot - lineTop);

  let regularText = 'git log --graph --oneline --decorate';
  let boldText = 'HEAD -> main';
  const rows = [];

  for (let i = 0; i < commits.length; i++) {
    const c = commits[i];
    const hash = shortHash(`${c.message}|${c.date ?? ''}|${i}`);
    const isHead = i === 0;
    const cy = topY + i * rowH + 20;
    const delay = (0.25 + i * 0.35).toFixed(2);
    regularText += hash + (c.message ?? '') + (c.date ?? '');
    if (isHead) boldText += c.message ?? '';

    const msgX = isHead ? 286 : 158;
    const headPill = isHead
      ? `<rect x="156" y="${cy - 13}" width="118" height="24" rx="6" fill="${theme.surface}" stroke="${theme.squares[3]}" stroke-width="1.2"/>
         <text x="215" y="${cy + 3.5}" text-anchor="middle" class="mono-b" font-size="11.5" fill="${theme.squares[4]}">HEAD -&gt; main</text>`
      : '';

    rows.push(`
      <g class="commit-row" style="animation-delay:${delay}s">
        <rect x="44" y="${cy - 7}" width="14" height="14" rx="3.5" fill="${isHead ? theme.squares[4] : theme.card}" stroke="${isHead ? theme.squares[4] : theme.squares[3]}" stroke-width="2"/>
        <text x="76" y="${cy + 5}" class="mono-r" font-size="15.5" fill="${theme.squares[3]}">${esc(hash)}</text>
        ${headPill}
        <text x="${msgX}" y="${cy + 5}" class="${isHead ? 'mono-b' : 'mono-r'}" font-size="16" fill="${theme.text}">${esc(c.message)}</text>
        <text x="${width - 40}" y="${cy + 5}" text-anchor="end" class="mono-r" font-size="14" fill="${theme.muted}">${esc(c.date ?? '')}</text>
      </g>
    `);
  }

  const css = `
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch 12s ease-in-out infinite;
    }
    @keyframes drawBranch {
      0%, 2% { stroke-dashoffset: ${lineLen}; }
      14%, 84% { stroke-dashoffset: 0; }
      92%, 100% { stroke-dashoffset: ${lineLen}; }
    }
    .commit-row {
      animation: showCommit 12s ease-in-out infinite;
    }
    @keyframes showCommit {
      0%, 4% { opacity: 0; transform: translateX(-10px); }
      12%, 84% { opacity: 1; transform: translateX(0); }
      91%, 100% { opacity: 0; transform: translateX(-6px); }
    }
  `;

  const body = `
    <g>
      <rect x="36" y="26" width="12" height="12" rx="3" fill="${theme.squares[3]}"/>
      <text x="58" y="37" class="mono-r" font-size="14.5" fill="${theme.muted}">git log --graph --oneline --decorate</text>
      <line x1="36" y1="54" x2="${width - 36}" y2="54" stroke="${theme.border}" stroke-width="1"/>
    </g>
    ${commits.length > 1 ? `<line x1="51" y1="${lineTop}" x2="51" y2="${lineBot}" stroke="${theme.squares[2]}" stroke-width="2.5" stroke-linecap="round" class="branch-line"/>` : ''}
    ${rows.join('')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'About — git log graph',
    theme,
    regularText,
    boldText,
    css,
    body,
  });
}

// ---------- Card 3: Stack (8 square tiles per row) ----------
async function renderStack(theme) {
  const width = 1280;
  const items = (config.stack ?? []).slice(0, 16);
  const cols = 8;
  const rowsCount = Math.ceil(items.length / cols);
  const padX = 36;
  const gap = 16;
  const tileW = (width - padX * 2 - gap * (cols - 1)) / cols;
  const tileH = 122;
  const topY = 74;
  const height = topY + rowsCount * tileH + (rowsCount - 1) * gap + 30;

  let regularText = `${items.length} tools`;
  let boldText = 'Tech Stack';
  const tiles = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = padX + c * (tileW + gap);
    const y = topY + r * (tileH + gap);
    const delay = (0.08 + i * 0.085).toFixed(2);
    regularText += item.name;
    const cornerLv = 1 + ((r + c) % 4);
    const iconSize = 40;

    tiles.push(`
      <g class="tile" style="animation-delay:${delay}s">
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${tileW.toFixed(1)}" height="${tileH}" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1.2"/>
        <rect x="${(x + tileW - 18).toFixed(1)}" y="${(y + 10).toFixed(1)}" width="8" height="8" rx="2" fill="${theme.squares[cornerLv]}"/>
        ${renderIconAt(item.icon, x + (tileW - iconSize) / 2, y + 26, iconSize, theme.text)}
        <text x="${(x + tileW / 2).toFixed(1)}" y="${(y + 98).toFixed(1)}" text-anchor="middle" class="mono-r" font-size="13.5" fill="${theme.text}">${esc(item.name)}</text>
      </g>
    `);
  }

  const css = `
    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: flipIn 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes flipIn {
      0%, 2% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
      7%, 82% { opacity: 1; transform: scaleX(1) scaleY(1); }
      89%, 100% { opacity: 0; transform: scaleX(0.05) scaleY(0.92); }
    }
  `;

  const body = `
    <g>
      <rect x="36" y="26" width="12" height="12" rx="3" fill="${theme.squares[3]}"/>
      <text x="58" y="38" class="mono-b" font-size="16.5" fill="${theme.text}">Tech Stack</text>
      <text x="${width - 36}" y="37" text-anchor="end" class="mono-r" font-size="13.5" fill="${theme.muted}">${items.length} tools</text>
      <line x1="36" y1="54" x2="${width - 36}" y2="54" stroke="${theme.border}" stroke-width="1"/>
    </g>
    ${tiles.join('')}
  `;

  return wrapSvg({
    width,
    height,
    title: `Tech Stack — ${items.map((x) => x.name).join(', ')}`,
    theme,
    regularText,
    boldText,
    css,
    body,
  });
}

// ---------- Card 4: Stats (630 x 340, half width) ----------
async function renderStats(theme) {
  const width = 630;
  const height = 340;
  const s = ghData.stats;
  const metrics = [
    { label: 'Commits', value: s.commits },
    { label: 'PRs', value: s.prs },
    { label: 'Issues', value: s.issues },
    { label: 'Stars', value: s.stars },
    { label: 'Repos', value: s.repos },
  ];

  const maxBlocks = 10;
  const maxVal = Math.max(50, ...metrics.map((m) => m.value));
  const blockW = 68;
  const blockH = 14;
  const blockGap = 4;
  const baselineY = 282;
  const slotW = (width - 72) / metrics.length;

  let regularText = 'followers ' + (isSample ? 'Sample data' : '');
  let boldText = 'Stats';
  const towers = [];

  for (let i = 0; i < metrics.length; i++) {
    const m = metrics[i];
    const cx = 36 + slotW * i + slotW / 2;
    const bx = cx - blockW / 2;
    const blocks =
      m.value <= 0
        ? 0
        : Math.min(maxBlocks, Math.max(1, Math.round((Math.log10(m.value + 1) / Math.log10(maxVal + 1)) * maxBlocks)));
    const valStr = formatNumber(m.value);
    regularText += m.label;
    boldText += valStr;

    const rects = [];
    // Faint placeholder slots behind blocks for structure
    for (let b = 0; b < maxBlocks; b++) {
      const y = baselineY - (b + 1) * (blockH + blockGap);
      rects.push(`<rect x="${bx.toFixed(1)}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[0]}" opacity="0.5"/>`);
    }
    for (let b = 0; b < blocks; b++) {
      const y = baselineY - (b + 1) * (blockH + blockGap);
      const frac = blocks === 1 ? 1 : b / (blocks - 1);
      const colorLv = 1 + Math.min(3, Math.floor(frac * 3.99));
      const delay = (0.1 + i * 0.14 + b * 0.08).toFixed(2);
      rects.push(
        `<rect x="${bx.toFixed(1)}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[colorLv]}" class="drop-block" style="animation-delay:${delay}s"/>`
      );
    }

    const numY = baselineY - blocks * (blockH + blockGap) - 10;
    const numDelay = (0.18 + i * 0.14 + blocks * 0.08).toFixed(2);

    towers.push(`
      <g>
        ${rects.join('')}
        <text x="${cx.toFixed(1)}" y="${numY}" text-anchor="middle" class="mono-b drop-num" font-size="18" fill="${theme.text}" style="animation-delay:${numDelay}s">${esc(valStr)}</text>
        <text x="${cx.toFixed(1)}" y="${baselineY + 26}" text-anchor="middle" class="mono-r" font-size="13.5" fill="${theme.muted}">${esc(m.label)}</text>
      </g>
    `);
  }

  const followersStr = `${formatNumber(s.followers)} followers`;
  regularText += followersStr;

  const css = `
    .drop-block {
      transform-box: fill-box;
      transform-origin: center;
      animation: dropIn 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes dropIn {
      0%, 2% { opacity: 0; transform: translateY(-28px) scaleY(0.8); }
      7%, 82% { opacity: 1; transform: translateY(0) scaleY(1); }
      89%, 100% { opacity: 0; transform: translateY(8px) scaleY(0.8); }
    }
    .drop-num {
      animation: numPop 12s ease-in-out infinite;
    }
    @keyframes numPop {
      0%, 3% { opacity: 0; transform: translateY(-10px); }
      8%, 82% { opacity: 1; transform: translateY(0); }
      89%, 100% { opacity: 0; transform: translateY(-6px); }
    }
  `;

  const body = `
    <g>
      <rect x="36" y="26" width="12" height="12" rx="3" fill="${theme.squares[3]}"/>
      <text x="58" y="38" class="mono-b" font-size="16.5" fill="${theme.text}">Stats</text>
      ${isSample ? sampleBadge(theme, width - 36, 21) : `<text x="${width - 36}" y="37" text-anchor="end" class="mono-r" font-size="13" fill="${theme.muted}">${esc(followersStr)}</text>`}
      <line x1="36" y1="54" x2="${width - 36}" y2="54" stroke="${theme.border}" stroke-width="1"/>
    </g>
    ${towers.join('')}
  `;

  return wrapSvg({
    width,
    height,
    title: `GitHub Stats — ${metrics.map((m) => `${m.label}: ${m.value}`).join(', ')}`,
    theme,
    regularText,
    boldText,
    css,
    body,
  });
}

// Compute percentages summing to exactly 100 via largest-remainder method.
function computeLanguageShares(items) {
  if (!items?.length) return [];
  const sorted = [...items].sort((a, b) => b.size - a.size);
  const top = sorted.slice(0, 5);
  const restSize = sorted.slice(5).reduce((sum, x) => sum + x.size, 0);
  if (restSize > 0) {
    top.push({ name: 'Other', size: restSize });
  }
  const total = top.reduce((sum, x) => sum + x.size, 0) || 1;
  const raw = top.map((x) => {
    const exact = (x.size / total) * 100;
    return { ...x, exact, pct: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  let diff = 100 - raw.reduce((s, x) => s + x.pct, 0);
  const order = [...raw].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < diff; i++) {
    order[i % order.length].pct++;
  }
  return raw.filter((x) => x.pct > 0);
}

// ---------- Card 5: Languages (630 x 340, half width) ----------
async function renderLanguages(mode, theme) {
  const width = 630;
  const height = 340;
  const shares = computeLanguageShares(ghData.languages?.items ?? []);

  // Harmonious yellow/amber/warm-earth palette distinct for up to 6 slices in both modes
  const sliceColors =
    mode === 'light'
      ? ['#8A5B00', '#D49408', '#F5C736', '#FCE27D', '#B69A64', '#DED2B5']
      : ['#FFE14D', '#D9A10B', '#9E730A', '#6B4E08', '#C9B480', '#4A402A'];

  const cellColors = [];
  shares.forEach((s, idx) => {
    const col = sliceColors[idx % sliceColors.length];
    for (let k = 0; k < s.pct; k++) cellColors.push({ color: col, idx });
  });
  while (cellColors.length < 100) cellColors.push({ color: theme.squares[0], idx: 99 });

  const gx0 = 36;
  const gy0 = 76;
  const cell = 20;
  const gap = 4;
  const pitch = cell + gap;

  const rects = [];
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gx0 + c * pitch;
    const y = gy0 + r * pitch;
    const delay = (0.06 + i * 0.018).toFixed(2);
    rects.push(
      `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${cellColors[i].color}" class="lg-sq" style="animation-delay:${delay}s"/>`
    );
  }

  let regularText = isSample ? 'Sample data' : '';
  let boldText = 'Languages';
  const legendRows = [];
  const lx = 310;
  const lyStart = 88;
  const rowGap = 36;

  shares.forEach((s, idx) => {
    const y = lyStart + idx * rowGap;
    const col = sliceColors[idx % sliceColors.length];
    const pctStr = `${s.pct}%`;
    regularText += s.name;
    boldText += pctStr;
    const delay = (0.15 + idx * 0.12).toFixed(2);
    legendRows.push(`
      <g class="lg-row" style="animation-delay:${delay}s">
        <rect x="${lx}" y="${y}" width="16" height="16" rx="4" fill="${col}"/>
        <text x="${lx + 28}" y="${y + 13}" class="mono-r" font-size="15" fill="${theme.text}">${esc(s.name)}</text>
        <text x="${width - 38}" y="${y + 13}" text-anchor="end" class="mono-b" font-size="15" fill="${theme.muted}">${esc(pctStr)}</text>
      </g>
    `);
  });

  const css = `
    .lg-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqPop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes sqPop {
      0%, 2% { opacity: 0.06; transform: scale(0.3); }
      7%, 82% { opacity: 1; transform: scale(1); }
      89%, 100% { opacity: 0.06; transform: scale(0.3); }
    }
    .lg-row {
      animation: rowSlide 12s ease-in-out infinite;
    }
    @keyframes rowSlide {
      0%, 4% { opacity: 0; transform: translateX(8px); }
      12%, 82% { opacity: 1; transform: translateX(0); }
      89%, 100% { opacity: 0; transform: translateX(6px); }
    }
  `;

  const body = `
    <g>
      <rect x="36" y="26" width="12" height="12" rx="3" fill="${theme.squares[3]}"/>
      <text x="58" y="38" class="mono-b" font-size="16.5" fill="${theme.text}">Languages</text>
      ${isSample ? sampleBadge(theme, width - 36, 21) : ''}
      <line x1="36" y1="54" x2="${width - 36}" y2="54" stroke="${theme.border}" stroke-width="1"/>
    </g>
    <g>${rects.join('')}</g>
    <g>${legendRows.join('')}</g>
  `;

  return wrapSvg({
    width,
    height,
    title: `Languages — ${shares.map((s) => `${s.name} ${s.pct}%`).join(', ')}`,
    theme,
    regularText,
    boldText,
    css,
    body,
  });
}

// ---------- Card 6: Streak (1280 x 308) ----------
async function renderStreak(mode, theme) {
  const width = 1280;
  const height = 308;
  const gx0 = 38;
  const gy0 = 104;
  const cell = 13.5;
  const gap = 3;
  const pitch = cell + gap;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const longestDates = new Set();
  const longestOrdered = [];
  if (streakInfo.longest.startIdx >= 0) {
    for (let i = streakInfo.longest.startIdx; i <= streakInfo.longest.endIdx; i++) {
      const dt = streakInfo.days[i].date;
      longestDates.add(dt);
      longestOrdered.push(dt);
    }
  }
  const longestOrderMap = new Map(longestOrdered.map((dt, idx) => [dt, idx]));

  const squares = [];
  const monthLabels = [];
  let lastMonth = -1;
  let regularText = 'Less More contributions days streak longest current total ' + (isSample ? 'Sample data' : '');
  let boldText = 'Contribution Streak';

  const weeks = streakInfo.weeks;
  const weekOffset = Math.max(0, weeks.length - 53);
  const visibleWeeks = weeks.slice(weekOffset);

  for (let w = 0; w < visibleWeeks.length; w++) {
    const col = visibleWeeks[w];
    const firstValid = col.find(Boolean);
    if (firstValid) {
      const m = Number(firstValid.date.split('-')[1]) - 1;
      if (m !== lastMonth) {
        if (lastMonth !== -1 || w === 0) {
          const mx = gx0 + w * pitch;
          if (mx < gx0 + 52 * pitch - 16) {
            monthLabels.push(
              `<text x="${mx.toFixed(1)}" y="${gy0 - 12}" class="mono-r" font-size="11.5" fill="${theme.muted}">${months[m]}</text>`
            );
            regularText += months[m];
          }
        }
        lastMonth = m;
      }
    }

    for (const day of col) {
      if (!day) continue;
      const x = gx0 + w * pitch;
      const y = gy0 + day.weekday * pitch;
      const fill = theme.squares[day.level] ?? theme.squares[0];
      const baseDelay = (0.04 + (w / Math.max(1, visibleWeeks.length)) * 0.95).toFixed(2);
      const isLongest = longestDates.has(day.date);

      squares.push(
        `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="3" fill="${fill}" class="cal-sq" style="animation-delay:${baseDelay}s"/>`
      );

      if (isLongest) {
        const idxInStreak = longestOrderMap.get(day.date) ?? 0;
        const streakDelay = (1.55 + (idxInStreak / Math.max(1, longestOrdered.length)) * 1.15).toFixed(2);
        const hiStroke = mode === 'dark' ? '#FFF2A6' : '#351F00';
        squares.push(
          `<rect x="${(x + 0.5).toFixed(1)}" y="${(y + 0.5).toFixed(1)}" width="${cell - 1}" height="${cell - 1}" rx="2.8" fill="${theme.squares[4]}" stroke="${hiStroke}" stroke-width="1.3" class="streak-hi" style="animation-delay:${streakDelay}s"/>`
        );
      }
    }
  }

  const totalStr = formatNumber(streakInfo.total);
  const longestStr = `${streakInfo.longest.len}d`;
  const currentStr = `${streakInfo.current.len}d`;
  const yearRange = formatDateRange(streakInfo.firstDate, streakInfo.lastDate);
  const longestRange = streakInfo.longest.len > 0 ? formatDateRange(streakInfo.longest.start, streakInfo.longest.end) : 'No streak';
  const currentRange = streakInfo.current.len > 0 ? formatDateRange(streakInfo.current.start, streakInfo.current.end) : 'No active streak';

  boldText += totalStr + longestStr + currentStr;
  regularText += yearRange + longestRange + currentRange + 'TotalLongestCurrent';

  const rx = 950;
  const rw = width - rx - 36;
  const statsPanel = [
    { title: 'TOTAL CONTRIBUTIONS', value: totalStr, sub: yearRange, accent: false },
    { title: 'LONGEST STREAK', value: longestStr, sub: longestRange, accent: true },
    { title: 'CURRENT STREAK', value: currentStr, sub: currentRange, accent: false },
  ];

  const statBoxes = statsPanel.map((st, i) => {
    const sy = 76 + i * 68;
    const delay = (0.3 + i * 0.25).toFixed(2);
    return `
      <g class="st-box" style="animation-delay:${delay}s">
        <rect x="${rx}" y="${sy}" width="${rw}" height="58" rx="10" fill="${theme.surface}" stroke="${st.accent ? theme.squares[3] : theme.border}" stroke-width="${st.accent ? '1.4' : '1'}"/>
        <text x="${rx + 16}" y="${sy + 23}" class="mono-r" font-size="10.5" fill="${theme.muted}">${esc(st.title)}</text>
        <text x="${rx + 16}" y="${sy + 44}" class="mono-r" font-size="11.5" fill="${theme.muted}">${esc(st.sub)}</text>
        <text x="${rx + rw - 16}" y="${sy + 38}" text-anchor="end" class="mono-b" font-size="24" fill="${st.accent ? theme.squares[4] : theme.text}">${esc(st.value)}</text>
      </g>
    `;
  });

  const css = `
    .cal-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: calPop 13s ease-in-out infinite;
    }
    @keyframes calPop {
      0%, 2% { opacity: 0.08; transform: scale(0.45); }
      7%, 84% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0.08; transform: scale(0.45); }
    }
    .streak-hi {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakLight 13s ease-in-out infinite;
    }
    @keyframes streakLight {
      0%, 2% { opacity: 0; transform: scale(0.5); }
      5% { opacity: 1; transform: scale(1.16); }
      9%, 74% { opacity: 1; transform: scale(1); }
      82%, 100% { opacity: 0; transform: scale(0.75); }
    }
    .st-box {
      animation: boxFade 13s ease-in-out infinite;
    }
    @keyframes boxFade {
      0%, 3% { opacity: 0; transform: translateY(6px); }
      10%, 84% { opacity: 1; transform: translateY(0); }
      91%, 100% { opacity: 0; transform: translateY(4px); }
    }
  `;

  const legendY = gy0 + 7 * pitch + 20;
  const body = `
    <g>
      <rect x="36" y="26" width="12" height="12" rx="3" fill="${theme.squares[3]}"/>
      <text x="58" y="38" class="mono-b" font-size="16.5" fill="${theme.text}">Contribution Streak</text>
      ${isSample ? sampleBadge(theme, width - 36, 21) : `<text x="${width - 36}" y="37" text-anchor="end" class="mono-r" font-size="13" fill="${theme.muted}">${esc(yearRange)}</text>`}
      <line x1="36" y1="54" x2="${width - 36}" y2="54" stroke="${theme.border}" stroke-width="1"/>
    </g>
    <g>${monthLabels.join('')}</g>
    <g>${squares.join('')}</g>
    <g transform="translate(${gx0}, ${legendY})">
      <text x="0" y="10" class="mono-r" font-size="11.5" fill="${theme.muted}">Less</text>
      ${theme.squares.map((c, i) => `<rect x="${38 + i * 16}" y="0" width="12" height="12" rx="3" fill="${c}"/>`).join('')}
      <text x="124" y="10" class="mono-r" font-size="11.5" fill="${theme.muted}">More</text>
      <rect x="180" y="0" width="12" height="12" rx="3" fill="${theme.squares[4]}" stroke="${mode === 'dark' ? '#FFF2A6' : '#351F00'}" stroke-width="1.2"/>
      <text x="200" y="10" class="mono-r" font-size="11.5" fill="${theme.muted}">Longest streak</text>
    </g>
    <line x1="928" y1="76" x2="928" y2="${height - 30}" stroke="${theme.border}" stroke-width="1" stroke-dasharray="4 6"/>
    ${statBoxes.join('')}
  `;

  return wrapSvg({
    width,
    height,
    title: `Contribution Streak — ${streakInfo.total} total, ${streakInfo.longest.len} day longest, ${streakInfo.current.len} day current`,
    theme,
    regularText,
    boldText,
    css,
    body,
  });
}

// ---------- Card 7a: Projects Heading (1280 x 76) ----------
async function renderProjectsHeading(theme) {
  const width = 1280;
  const height = 76;
  const count = (config.projects ?? []).length;
  const sub = `${count} repositories`;

  const trail = [];
  for (let i = 0; i < 12; i++) {
    const lv = i < 3 ? 0 : i < 6 ? 1 : i < 9 ? 2 : i < 11 ? 3 : 4;
    trail.push(
      `<rect x="${width - 36 - (12 - i) * 16}" y="31" width="12" height="12" rx="3" fill="${theme.squares[lv]}" class="hd-sq" style="animation-delay:${(i * 0.08).toFixed(2)}s"/>`
    );
  }

  const css = `
    .hd-sq {
      transform-box: fill-box; transform-origin: center;
      animation: hdPop 12s ease-in-out infinite;
    }
    @keyframes hdPop {
      0%, 2% { opacity: 0.12; transform: scale(0.4); }
      8%, 84% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0.12; transform: scale(0.4); }
    }
  `;

  const body = `
    <rect x="36" y="31" width="14" height="14" rx="3.5" fill="${theme.squares[4]}"/>
    <text x="62" y="44" class="mono-b" font-size="19" fill="${theme.text}">Projects</text>
    <text x="174" y="43" class="mono-r" font-size="14" fill="${theme.muted}">${esc(sub)}</text>
    <g>${trail.join('')}</g>
  `;

  return wrapSvg({
    width,
    height,
    title: 'Projects',
    theme,
    regularText: sub,
    boldText: 'Projects',
    css,
    body,
  });
}

// Merge configured project entry with fetched GitHub metadata (if present).
function resolveProject(proj) {
  const fetched = ghData.projects?.[proj.repo.toLowerCase()];
  return {
    repo: fetched?.name || proj.repo,
    description: fetched?.description || proj.description || '',
    language: fetched?.language || proj.language || '',
    tags: fetched?.topics?.length ? fetched.topics.slice(0, 4) : (proj.tags ?? []).slice(0, 4),
    url: fetched?.url || proj.url || `https://github.com/${config.username}/${proj.repo}`,
    stars: typeof fetched?.stars === 'number' ? fetched.stars : null,
  };
}

// ---------- Card 7b: Project Card (630 x 214, half width) ----------
async function renderProjectCard(proj, index, theme) {
  const width = 630;
  const height = 214;
  const p = resolveProject(proj);
  const descLines = wrapText(p.description, 58, 2);
  let regularText = descLines.join('') + p.language + p.tags.join('');
  let boldText = p.repo;

  const starChip =
    p.stars !== null && p.stars > 0
      ? `<g transform="translate(${width - 108}, 30)">
           <rect x="0" y="0" width="44" height="22" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
           <text x="22" y="15" text-anchor="middle" class="mono-r" font-size="11.5" fill="${theme.muted}">★ ${formatNumber(p.stars)}</text>
         </g>`
      : '';
  if (p.stars !== null && p.stars > 0) regularText += `★ ${formatNumber(p.stars)}`;

  // Tag pills right-aligned along bottom row
  const tagNodes = [];
  let tx = width - 36;
  for (let i = p.tags.length - 1; i >= 0; i--) {
    const tag = p.tags[i];
    const pw = Math.max(46, Math.round(tag.length * 7.6 + 20));
    tx -= pw;
    tagNodes.push(`
      <rect x="${tx}" y="146" width="${pw}" height="24" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      <text x="${tx + pw / 2}" y="162" text-anchor="middle" class="mono-r" font-size="11.5" fill="${theme.muted}">${esc(tag)}</text>
    `);
    tx -= 8;
  }

  // Bottom decorative square progress strip
  const strip = [];
  const stripCols = 28;
  const stripW = width - 72;
  const sp = stripW / stripCols;
  for (let i = 0; i < stripCols; i++) {
    const lv = (i + index * 3) % 5 === 0 ? 3 : (i + index) % 3 === 0 ? 2 : (i % 2 === 0 ? 1 : 0);
    const delay = (0.1 + index * 0.1 + i * 0.035).toFixed(2);
    strip.push(
      `<rect x="${(36 + i * sp).toFixed(1)}" y="188" width="${(sp - 4).toFixed(1)}" height="7" rx="2" fill="${theme.squares[lv]}" class="pj-sq" style="animation-delay:${delay}s"/>`
    );
  }

  const css = `
    .pj-body {
      animation: pjIn 12s ease-in-out infinite;
    }
    @keyframes pjIn {
      0%, 2% { opacity: 0; transform: translateY(6px); }
      9%, 84% { opacity: 1; transform: translateY(0); }
      91%, 100% { opacity: 0; transform: translateY(4px); }
    }
    .pj-sq {
      transform-box: fill-box; transform-origin: center;
      animation: pjPop 12s ease-in-out infinite;
    }
    @keyframes pjPop {
      0%, 2% { opacity: 0.1; transform: scale(0.3); }
      8%, 84% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0.1; transform: scale(0.3); }
    }
  `;

  const arrow = `<g transform="translate(${width - 54}, 33)" fill="none" stroke="${theme.muted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 12L12 4M6 4h6v6"/>
  </g>`;

  const body = `
    <g class="pj-body" style="animation-delay:${(index * 0.12).toFixed(2)}s">
      <rect x="36" y="34" width="14" height="14" rx="3.5" fill="${theme.squares[4]}"/>
      <text x="62" y="48" class="mono-b" font-size="22" fill="${theme.text}">${esc(p.repo)}</text>
      ${starChip}
      ${arrow}
      <line x1="36" y1="68" x2="${width - 36}" y2="68" stroke="${theme.border}" stroke-width="1"/>
      ${descLines.map((ln, idx) => `<text x="36" y="${96 + idx * 24}" class="mono-r" font-size="14.5" fill="${theme.muted}">${esc(ln)}</text>`).join('')}
      ${
        p.language
          ? `<rect x="36" y="151" width="13" height="13" rx="3.5" fill="${theme.squares[3]}"/>
             <text x="58" y="162.5" class="mono-r" font-size="13.5" fill="${theme.text}">${esc(p.language)}</text>`
          : ''
      }
      ${tagNodes.join('')}
    </g>
    <g>${strip.join('')}</g>
  `;

  return wrapSvg({
    width,
    height,
    title: `${p.repo} — ${p.description}`,
    theme,
    regularText,
    boldText,
    css,
    body,
  });
}

// ---------- Card 8: Link Button (296 x 88, 23% width) ----------
async function renderLinkCard(link, index, theme) {
  const width = 296;
  const height = 88;
  const delay = (index * 0.12).toFixed(2);
  const handle = link.handle.length > 22 ? `${link.handle.slice(0, 21)}…` : link.handle;

  const css = `
    .lk-in {
      animation: lkFade 12s ease-in-out infinite;
    }
    @keyframes lkFade {
      0%, 2% { opacity: 0; transform: translateY(5px); }
      9%, 84% { opacity: 1; transform: translateY(0); }
      91%, 100% { opacity: 0; transform: translateY(4px); }
    }
    .lk-sq {
      transform-box: fill-box; transform-origin: center;
      animation: lkPulse 12s ease-in-out infinite;
    }
    @keyframes lkPulse {
      0%, 4% { opacity: 0.25; transform: scale(0.5); }
      10%, 84% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0.25; transform: scale(0.5); }
    }
  `;

  const body = `
    <g class="lk-in" style="animation-delay:${delay}s">
      <rect x="18" y="18" width="52" height="52" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1.2"/>
      ${renderIconAt(link.icon, 31, 31, 26, theme.squares[4])}
      <text x="84" y="40" class="mono-b" font-size="16" fill="${theme.text}">${esc(link.label)}</text>
      <text x="84" y="60" class="mono-r" font-size="11.5" fill="${theme.muted}">${esc(handle)}</text>
      <rect x="${width - 26}" y="39" width="9" height="9" rx="2.5" fill="${theme.squares[3]}" class="lk-sq" style="animation-delay:${delay}s"/>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    title: `${link.label} — ${link.handle}`,
    theme,
    regularText: handle,
    boldText: link.label,
    css,
    body,
  });
}

// ---------- Card 9: Footer (1280 x 98) ----------
async function renderFooter(theme) {
  const width = 1280;
  const height = 98;
  const cmd = config.footer?.command || 'git push origin main';
  const status = config.footer?.status || 'Everything up-to-date';

  const barCount = 30;
  const barX0 = 336;
  const barW = 630;
  const pitch = barW / barCount;
  const barSquares = [];
  for (let i = 0; i < barCount; i++) {
    const x = barX0 + i * pitch;
    const lv = 1 + Math.min(3, Math.floor((i / barCount) * 3.99));
    const delay = (0.35 + i * 0.055).toFixed(2);
    barSquares.push(
      `<rect x="${x.toFixed(1)}" y="41" width="${(pitch - 5).toFixed(1)}" height="16" rx="3.5" fill="${theme.squares[0]}" opacity="0.7"/>`
    );
    barSquares.push(
      `<rect x="${x.toFixed(1)}" y="41" width="${(pitch - 5).toFixed(1)}" height="16" rx="3.5" fill="${theme.squares[lv]}" class="bar-sq" style="animation-delay:${delay}s"/>`
    );
  }

  const css = `
    .bar-sq {
      transform-box: fill-box; transform-origin: center;
      animation: fillBar 12s ease-in-out infinite;
    }
    @keyframes fillBar {
      0%, 2% { opacity: 0; transform: scale(0.3); }
      5%, 84% { opacity: 1; transform: scale(1); }
      91%, 100% { opacity: 0; transform: scale(0.3); }
    }
    .done-txt {
      animation: doneFade 12s ease-in-out infinite;
    }
    @keyframes doneFade {
      0%, 16% { opacity: 0; transform: translateX(-6px); }
      21%, 84% { opacity: 1; transform: translateX(0); }
      91%, 100% { opacity: 0; transform: translateX(-4px); }
    }
    .prompt-sq {
      animation: blinkSq 1.1s steps(2, start) infinite;
    }
    @keyframes blinkSq {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0.2; }
    }
  `;

  const body = `
    <rect x="36" y="42" width="12" height="12" rx="3" fill="${theme.squares[4]}" class="prompt-sq"/>
    <text x="60" y="54" class="mono-r" font-size="16" fill="${theme.text}">$ ${esc(cmd)}</text>
    <g>${barSquares.join('')}</g>
    <text x="${width - 36}" y="54" text-anchor="end" class="mono-b done-txt" font-size="15.5" fill="${theme.squares[4]}">${esc(status)}</text>
  `;

  return wrapSvg({
    width,
    height,
    title: `${cmd} — ${status}`,
    theme,
    regularText: `$ ${cmd}`,
    boldText: status,
    css,
    body,
  });
}

// ---------- Render All Cards ----------
const configuredMode = config.mode || 'auto';
const modesToRender = configuredMode === 'dark' ? ['dark'] : configuredMode === 'light' ? ['light'] : ['light', 'dark'];

await mkdir(cardsDir, { recursive: true });

const written = [];
async function emit(name, renderer) {
  for (const mode of modesToRender) {
    const svg = await renderer(mode, config.theme[mode]);
    const file = path.join(cardsDir, `${name}-${mode}.svg`);
    await writeFile(file, svg, 'utf8');
    written.push(`${name}-${mode}.svg`);
  }
}

await emit('header', (mode, theme) => renderHeader(mode, theme));
await emit('about', (_mode, theme) => renderAbout(theme));
await emit('stack', (_mode, theme) => renderStack(theme));
await emit('stats', (_mode, theme) => renderStats(theme));
await emit('languages', (mode, theme) => renderLanguages(mode, theme));
await emit('streak', (mode, theme) => renderStreak(mode, theme));
await emit('projects-heading', (_mode, theme) => renderProjectsHeading(theme));

const projectSlugs = [];
for (let i = 0; i < (config.projects ?? []).length; i++) {
  const proj = config.projects[i];
  const slug = `project-${proj.repo.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  projectSlugs.push({ slug, proj: resolveProject(proj) });
  await emit(slug, (_mode, theme) => renderProjectCard(proj, i, theme));
}

const linkSlugs = [];
for (let i = 0; i < (config.links ?? []).length; i++) {
  const link = config.links[i];
  const slug = `link-${link.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  linkSlugs.push({ slug, link });
  await emit(slug, (_mode, theme) => renderLinkCard(link, i, theme));
}

await emit('footer', (_mode, theme) => renderFooter(theme));

// ---------- Write README.md ----------
function pictureTag(name, alt, widthAttr) {
  if (configuredMode === 'dark') {
    return `<img src="profile/cards/${name}-dark.svg" alt="${esc(alt)}" width="${widthAttr}">`;
  }
  if (configuredMode === 'light') {
    return `<img src="profile/cards/${name}-light.svg" alt="${esc(alt)}" width="${widthAttr}">`;
  }
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img src="profile/cards/${name}-light.svg" alt="${esc(alt)}" width="${widthAttr}"></picture>`;
}

const projectPairs = [];
for (let i = 0; i < projectSlugs.length; i += 2) {
  const pair = projectSlugs.slice(i, i + 2).map(
    ({ slug, proj }) =>
      `<a href="${esc(proj.url)}">${pictureTag(slug, `${proj.repo}: ${proj.description}`, '49%')}</a>`
  );
  projectPairs.push(`<p align="center">\n  ${pair.join(' ')}\n</p>`);
}

const linkButtons = linkSlugs.map(
  ({ slug, link }) =>
    `<a href="${esc(link.url)}">${pictureTag(slug, `${link.label}: ${link.handle}`, '23%')}</a>`
);

const readme = `<p align="center">
  ${pictureTag('header', `${config.name} — ${config.role}, ${config.location}`, '100%')}
</p>

<p align="center">
  ${pictureTag('about', `About ${config.name} as a git log graph`, '100%')}
</p>

<p align="center">
  ${pictureTag('stack', `Tech stack: ${(config.stack ?? []).map((s) => s.name).join(', ')}`, '100%')}
</p>

<p align="center">
  ${pictureTag('stats', `GitHub stats for ${config.username}${isSample ? ' (sample data)' : ''}`, '49%')} ${pictureTag('languages', `Top languages for ${config.username}${isSample ? ' (sample data)' : ''}`, '49%')}
</p>

<p align="center">
  ${pictureTag('streak', `Contribution streak calendar for ${config.username}${isSample ? ' (sample data)' : ''}`, '100%')}
</p>

<p align="center">
  ${pictureTag('projects-heading', 'Projects', '100%')}
</p>

${projectPairs.join('\n\n')}

<p align="center">
  ${linkButtons.join(' ')}
</p>

<p align="center">
  ${pictureTag('footer', `${config.footer?.command || 'git push origin main'} — ${config.footer?.status || 'Everything up-to-date'}`, '100%')}
</p>
`;

await writeFile(readmePath, readme, 'utf8');
console.log(
  `Rendered ${written.length} SVG cards (${isSample ? 'SAMPLE DATA' : 'LIVE DATA'}) and updated README.md`
);
