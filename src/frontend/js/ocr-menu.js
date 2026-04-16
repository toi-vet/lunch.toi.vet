/**
 * Browser-side menu image preprocessing and OCR.
 *
 * The algorithm mirrors scripts/update-ocr-fixtures.ts — the two files must
 * be kept in sync. The only difference is the image I/O layer:
 *   - Here: Canvas API / OffscreenCanvas / getImageData (browser)
 *   - Script: sharp (Node.js)
 *
 * Pure functions (isRealLine, cleanLine, findGroupStartIndices, findColumnGap)
 * are identical in both files.
 *
 * Layout:
 *   [~18% food decoration | left column (name + price) | gap | right column (name + price)]
 */

const LEFT_DECORATION_RATIO = 0.18;

// Vertical gap (in 2× upscaled coordinate space) that signals a new day section.
// Within a section items are ~70–80 units apart; header boxes create ~200–300 unit gaps.
const SECTION_GAP_THRESHOLD = 150;

// ─── Pure functions — keep in sync with scripts/update-ocr-fixtures.ts ────────

/** Keep only lines containing at least one word with 4+ letters (filters OCR noise). */
function isRealLine(/** @type {string} */ text) {
  return /[a-zA-Z]{4,}/.test(text);
}

/**
 * Clean a single OCR line:
 * - Strip leading non-letter characters (e.g. "| Luxe broodje" → "Luxe broodje").
 * - Strip trailing noise after a price (e.g. "2.18 f" → "2.18").
 */
function cleanLine(/** @type {string} */ text) {
  return text
    .replace(/(\d+[.,]\d{2})\s+\S{1,2}\s*$/, '$1') // trailing noise after price
    .replace(/^[^a-zA-Z]+/, ''); // leading non-letter chars
}

/**
 * Find the index of the first line in each group, where a group boundary is
 * detected whenever the y0 gap to the previous line exceeds SECTION_GAP_THRESHOLD.
 * @param {{ text: string; y0: number }[]} lines
 * @returns {number[]}
 */
function findGroupStartIndices(lines) {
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
 * Find the x-coordinate of the bright gap between the two text columns
 * (peak average brightness in the 30%–70% band of image width).
 *
 * Mirrors the sharp-based version in update-ocr-fixtures.ts.
 * Difference: data is RGBA (4 bytes/pixel from getImageData) vs 1 byte/pixel
 * (greyscale raw buffer from sharp). Uses the R channel as brightness proxy.
 *
 * @param {Uint8ClampedArray} data - RGBA pixel data from getImageData()
 * @param {number} width
 * @param {number} height
 * @returns {number}
 */
function findColumnGap(data, width, height) {
  const smoothed = new Float32Array(width);
  for (let x = 2; x < width - 2; x++) {
    let sum = 0;
    for (let dx = -2; dx <= 2; dx++) {
      for (let y = 0; y < height; y++) {
        sum += data[(y * width + (x + dx)) * 4]; // R channel (image is near-greyscale)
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
    if (smoothed[x] > maxVal) maxVal = smoothed[x];
  }

  let peak = Math.floor(width / 2);
  if (maxVal >= 244) {
    // Bright-gap: use position of maximum brightness
    let peakVal = 0;
    for (let x = lo; x < hi; x++) {
      if (smoothed[x] > peakVal) {
        peakVal = smoothed[x];
        peak = x;
      }
    }
  } else {
    // Dark-divider: use position of minimum brightness
    let minVal = Infinity;
    for (let x = lo; x < hi; x++) {
      if (smoothed[x] < minVal) {
        minVal = smoothed[x];
        peak = x;
      }
    }
  }
  return peak;
}

// ─── Browser image functions ──────────────────────────────────────────────────

/**
 * Crop a region, convert to greyscale, normalize contrast, and upscale 2×.
 * Mirrors sharp's .extract().greyscale().normalize().resize(2×) pipeline.
 *
 * @param {ImageBitmap} bitmap
 * @param {number} left
 * @param {number} top
 * @param {number} colWidth
 * @param {number} height
 * @returns {OffscreenCanvas}
 */
function prepareRegion(bitmap, left, top, colWidth, height) {
  // Crop
  const cropCanvas = new OffscreenCanvas(colWidth, height);
  const cropCtx = /** @type {OffscreenCanvasRenderingContext2D} */ (cropCanvas.getContext('2d'));
  cropCtx.drawImage(bitmap, left, top, colWidth, height, 0, 0, colWidth, height);

  // Greyscale + normalize
  const imgData = cropCtx.getImageData(0, 0, colWidth, height);
  const px = imgData.data;
  let minVal = 255;
  let maxVal = 0;
  for (let i = 0; i < px.length; i += 4) {
    const g = Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
    px[i] = px[i + 1] = px[i + 2] = g;
    if (g < minVal) minVal = g;
    if (g > maxVal) maxVal = g;
  }
  const range = maxVal - minVal || 1;
  for (let i = 0; i < px.length; i += 4) {
    const v = Math.round(((px[i] - minVal) / range) * 255);
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  cropCtx.putImageData(imgData, 0, 0);

  // 2× upscale
  const scaledCanvas = new OffscreenCanvas(colWidth * 2, height * 2);
  const scaledCtx = /** @type {OffscreenCanvasRenderingContext2D} */ (
    scaledCanvas.getContext('2d')
  );
  scaledCtx.imageSmoothingEnabled = true;
  scaledCtx.imageSmoothingQuality = 'high';
  scaledCtx.drawImage(cropCanvas, 0, 0, colWidth * 2, height * 2);

  return scaledCanvas;
}

/**
 * OCR one column and inject known day-header names before each detected item group.
 * dayHeaders must be in top-to-bottom order matching the column's visual layout.
 *
 * @param {ImageBitmap} bitmap
 * @param {number} left
 * @param {number} top
 * @param {number} colWidth
 * @param {number} height
 * @param {object} worker - Tesseract.js worker
 * @param {readonly string[]} dayHeaders
 * @returns {Promise<string>}
 */
async function ocrColumn(bitmap, left, top, colWidth, height, worker, dayHeaders) {
  const canvas = prepareRegion(bitmap, left, top, colWidth, height);
  const result = await worker.recognize(canvas);

  const allLines = result.data.lines
    .map((/** @type {any} */ l) => ({ text: /** @type {string} */ (l.text).trim(), y0: l.bbox.y0 }))
    .filter((/** @type {{ text: string }} */ l) => l.text.length > 0);

  const lines = allLines.filter((/** @type {{ text: string }} */ l) => isRealLine(l.text));
  const groupStarts = new Set(findGroupStartIndices(lines));

  const output = [];
  let dayIndex = 0;
  for (let i = 0; i < lines.length; i++) {
    if (groupStarts.has(i) && dayIndex < dayHeaders.length) {
      output.push(dayHeaders[dayIndex++]);
    }
    output.push(cleanLine(lines[i].text));
  }

  return output.join('\n');
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Full menu OCR pipeline: detect columns, OCR each half, inject day headers.
 *
 * Progress is reported at coarse intervals: 0% (start), 50% (left column done),
 * 100% (right column done).
 *
 * @param {File} file
 * @param {object} worker - Tesseract.js worker (already initialised with 'nld' language)
 * @param {(pct: number) => void} [onProgress]
 * @returns {Promise<string>}
 */
export async function ocrMenuImage(file, worker, onProgress) {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = bitmap;

    const fullCanvas = new OffscreenCanvas(width, height);
    const fullCtx = /** @type {OffscreenCanvasRenderingContext2D} */ (fullCanvas.getContext('2d'));
    fullCtx.drawImage(bitmap, 0, 0);
    const { data } = fullCtx.getImageData(0, 0, width, height);

    const leftCrop = Math.floor(width * LEFT_DECORATION_RATIO);
    const columnGap = findColumnGap(data, width, height);

    onProgress?.(0);
    const leftText = await ocrColumn(bitmap, leftCrop, 0, columnGap - leftCrop, height, worker, [
      'maandag',
      'dinsdag',
      'woensdag',
    ]);

    onProgress?.(50);
    const rightText = await ocrColumn(bitmap, columnGap, 0, width - columnGap, height, worker, [
      'donderdag',
      'vrijdag',
    ]);

    onProgress?.(100);
    return `${leftText}\n\n${rightText}`;
  } finally {
    bitmap.close();
  }
}
