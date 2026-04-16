/**
 * Generates OCR fixture files for parser snapshot tests.
 *
 * Reads every image in example-menus/, preprocesses with sharp, then runs
 * Tesseract.js OCR (Dutch) on the left and right column halves separately.
 * Writes combined OCR text to src/worker/features/upload-menu/__fixtures__/*.ocr.txt
 *
 * Run:  pnpm update-ocr-fixtures
 * Then: pnpm test -- -u parser.fixture
 *
 * Layout:
 *   [~18% food decoration | left column (name + price) | gap | right column (name + price)]
 *
 * Why not OCR the day headers from the image?
 *   Day headers (MAANDAG etc.) are white text on a dark box. After greyscale + negate the
 *   background becomes near-black, and Tesseract's layout analysis can't find text regions
 *   in a mostly-black image. The dual-pass approach doesn't work.
 *
 *   Instead we exploit the fixed template: left column always contains MAANDAG, DINSDAG,
 *   WOENSDAG (top-to-bottom) and right column always contains DONDERDAG, VRIJDAG. The
 *   header boxes create large vertical gaps between item groups that we can detect from
 *   the y0 positions Tesseract returns. We inject the correct day name before each group.
 */

import { existsSync, mkdirSync } from 'node:fs';
import { readdir, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { createWorker } from 'tesseract.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IMAGES_DIR = join(ROOT, 'example-menus');
const FIXTURES_DIR = join(ROOT, 'src', 'worker', 'features', 'upload-menu', '__fixtures__');

const LEFT_DECORATION_RATIO = 0.18;

// Vertical gap (in 2× upscaled coordinate space) that indicates a section boundary.
// Within a section items are ~70-80 units apart; between sections the header box
// creates a gap of ~200-300 units.
const SECTION_GAP_THRESHOLD = 150;

interface TextLine {
  text: string;
  y0: number;
}

// ─── Pure functions — keep in sync with src/frontend/js/ocr-menu.js ──────────

/** Keep only lines that contain at least one word with 4+ letters (filters OCR noise). */
function isRealLine(text: string): boolean {
  return /[a-zA-Z]{4,}/.test(text);
}

/**
 * Clean a single OCR line:
 * - Strip leading non-letter characters (e.g. "| Luxe broodje" → "Luxe broodje",
 *   "\ Tomaten" → "Tomaten"). These are OCR'd table borders and bullet symbols.
 * - Strip trailing noise after a price (e.g. "2.18 f" → "2.18", "3.38 |" → "3.38").
 *   These come from decorative elements at the right edge of the column.
 */
function cleanLine(text: string): string {
  return text
    .replace(/(\d+[.,]\d{2})\s+\S{1,2}\s*$/, '$1') // trailing noise after price
    .replace(/^[^a-zA-Z]+/, ''); // leading non-letter chars
}

/** Preprocess a cropped region: greyscale, normalize, 2× upscale. */
async function prepareRegion(
  imagePath: string,
  left: number,
  top: number,
  colWidth: number,
  height: number,
): Promise<Buffer> {
  return sharp(imagePath)
    .extract({ left, top, width: colWidth, height })
    .greyscale()
    .normalize()
    .resize({ width: colWidth * 2, kernel: sharp.kernel.lanczos3 })
    .toBuffer();
}

async function recognizeLines(
  worker: Awaited<ReturnType<typeof createWorker>>,
  buffer: Buffer,
): Promise<TextLine[]> {
  const result = await worker.recognize(buffer);
  return result.data.lines
    .map((line) => ({ text: line.text.trim(), y0: line.bbox.y0 }))
    .filter((l) => l.text.length > 0);
}

/**
 * Find the indices of the first line in each group, where a new group starts
 * whenever the y0 gap to the previous line exceeds SECTION_GAP_THRESHOLD.
 */
function findGroupStartIndices(lines: TextLine[]): number[] {
  if (lines.length === 0) return [];
  const starts = [0];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].y0 - lines[i - 1].y0 > SECTION_GAP_THRESHOLD) {
      starts.push(i);
    }
  }
  return starts;
}

/**
 * OCR one column and inject known day-header names before each detected item group.
 * dayHeaders must be in top-to-bottom order matching the column's visual layout.
 */
async function ocrColumn(
  imagePath: string,
  left: number,
  top: number,
  colWidth: number,
  height: number,
  worker: Awaited<ReturnType<typeof createWorker>>,
  dayHeaders: readonly string[],
): Promise<string> {
  const buf = await prepareRegion(imagePath, left, top, colWidth, height);
  const allLines = await recognizeLines(worker, buf);

  // Filter noise before group detection so that isolated garbage lines at the
  // top don't create a spurious one-line group before the first real section.
  const lines = allLines.filter((l) => isRealLine(l.text));

  const groupStarts = new Set(findGroupStartIndices(lines));
  const output: string[] = [];
  let dayIndex = 0;

  for (let i = 0; i < lines.length; i++) {
    if (groupStarts.has(i) && dayIndex < dayHeaders.length) {
      output.push(dayHeaders[dayIndex++]);
    }
    output.push(cleanLine(lines[i].text));
  }

  return output.join('\n');
}

/**
 * Find the x-coordinate of the bright gap between the two text columns
 * (peak average brightness in the 30%–70% band of image width).
 */
async function findColumnGap(imagePath: string, width: number, height: number): Promise<number> {
  const { data } = await sharp(imagePath).greyscale().raw().toBuffer({ resolveWithObject: true });

  const smoothed = new Float32Array(width);
  for (let x = 2; x < width - 2; x++) {
    let sum = 0;
    for (let dx = -2; dx <= 2; dx++) {
      for (let y = 0; y < height; y++) {
        sum += data[y * width + (x + dx)] ?? 0;
      }
    }
    smoothed[x] = sum / (height * 5);
  }

  const lo = Math.floor(width * 0.35);
  const hi = Math.floor(width * 0.65);

  // Find the maximum brightness in the search band.
  // Menus with a white gap between columns produce a clear brightness peak (≥244).
  // Menus with a dark divider line produce a brightness valley — the maximum never
  // reaches that threshold, so we fall back to finding the minimum instead.
  let maxVal = 0;
  for (let x = lo; x < hi; x++) {
    if ((smoothed[x] ?? 0) > maxVal) maxVal = smoothed[x] ?? 0;
  }

  let peak = Math.floor(width / 2);
  if (maxVal >= 244) {
    // Bright-gap: use position of maximum brightness
    let peakVal = 0;
    for (let x = lo; x < hi; x++) {
      if ((smoothed[x] ?? 0) > peakVal) {
        peakVal = smoothed[x] ?? 0;
        peak = x;
      }
    }
  } else {
    // Dark-divider: use position of minimum brightness
    let minVal = Infinity;
    for (let x = lo; x < hi; x++) {
      if ((smoothed[x] ?? 0) < minVal) {
        minVal = smoothed[x] ?? 0;
        peak = x;
      }
    }
  }
  return peak;
}

async function ocrImage(
  imagePath: string,
  worker: Awaited<ReturnType<typeof createWorker>>,
): Promise<{ text: string; leftCrop: number; columnGap: number }> {
  const meta = await sharp(imagePath).metadata();
  const width = meta.width;
  const height = meta.height;
  if (!width || !height) throw new Error(`Cannot read dimensions of ${imagePath}`);

  const leftCrop = Math.floor(width * LEFT_DECORATION_RATIO);
  const columnGap = await findColumnGap(imagePath, width, height);

  const [leftText, rightText] = await Promise.all([
    ocrColumn(imagePath, leftCrop, 0, columnGap - leftCrop, height, worker, [
      'maandag',
      'dinsdag',
      'woensdag',
    ]),
    ocrColumn(imagePath, columnGap, 0, width - columnGap, height, worker, ['donderdag', 'vrijdag']),
  ]);

  return { text: `${leftText}\n\n${rightText}`, leftCrop, columnGap };
}

async function main(): Promise<void> {
  if (!existsSync(FIXTURES_DIR)) {
    mkdirSync(FIXTURES_DIR, { recursive: true });
  }

  const allFiles = await readdir(IMAGES_DIR);
  const images = allFiles.filter((f) => /\.(png|jpg|jpeg)$/i.test(f));

  if (images.length === 0) {
    console.error('No image files found in example-menus/');
    process.exit(1);
  }

  console.log(`Found ${images.length} image(s). OCR-ing (Dutch)...\n`);

  const worker = await createWorker('nld');
  await worker.setParameters({ user_defined_dpi: '300' });

  for (const file of images) {
    const imagePath = join(IMAGES_DIR, file);
    const fixtureName = `${basename(file, extname(file))}.ocr.txt`;
    const fixturePath = join(FIXTURES_DIR, fixtureName);

    process.stdout.write(`  ${file} → `);
    const { text, leftCrop, columnGap } = await ocrImage(imagePath, worker);
    await writeFile(fixturePath, text, 'utf-8');
    console.log(`${fixtureName} (skip ${leftCrop}px | gap@${columnGap}px, ${text.length} chars)`);
  }

  await worker.terminate();

  console.log(`\n${images.length} fixture file(s) written to:\n  ${FIXTURES_DIR}`);
  console.log('\nNext step — update parse snapshots:\n  pnpm test -- -u parser.fixture');
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
