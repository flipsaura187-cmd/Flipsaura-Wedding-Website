/**
 * Pure-JS ISO/IEC 18004 QR Code Matrix Generator (Byte mode, ECC Level M, Versions 1-7).
 * Generates scannable local SVG QR matrices without leaking private URLs to external QR services.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(dataBytes, eccCount) {
  const gen = rsGeneratorPoly(eccCount);
  const res = new Uint8Array(dataBytes.length + eccCount);
  res.set(dataBytes, 0);
  for (let i = 0; i < dataBytes.length; i++) {
    const factor = res[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return Array.from(res.slice(dataBytes.length));
}

// Level M specifications for Versions 1..7
const VERSION_SPECS_M = [
  null,
  { size: 21, totalData: 16, eccPerBlock: 10, blocks: [16], align: [] },
  { size: 25, totalData: 28, eccPerBlock: 16, blocks: [28], align: [6, 18] },
  { size: 29, totalData: 44, eccPerBlock: 26, blocks: [44], align: [6, 22] },
  { size: 33, totalData: 64, eccPerBlock: 18, blocks: [32, 32], align: [6, 26] },
  { size: 37, totalData: 86, eccPerBlock: 24, blocks: [43, 43], align: [6, 30] },
  { size: 41, totalData: 108, eccPerBlock: 16, blocks: [27, 27, 27, 27], align: [6, 34] },
  { size: 45, totalData: 124, eccPerBlock: 18, blocks: [31, 31, 31, 31], align: [6, 22, 38] },
];

// Precomputed BCH(15,5) format bits for ECC-M (indicator 00) and masks 0..7 XOR 0x5412
const FORMAT_INFO_M = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
];

function placeFinder(grid, reserved, row, col) {
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || cc < 0 || rr >= grid.length || cc >= grid.length) continue;
      reserved[rr][cc] = true;
      const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
      const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
      grid[rr][cc] = inOuter && (onBorder || inInner);
    }
  }
}

function placeAlignment(grid, reserved, row, col) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const rr = row + r;
      const cc = col + c;
      reserved[rr][cc] = true;
      grid[rr][cc] =
        Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
    }
  }
}

function buildDataCodewords(bytes, totalDataBytes) {
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode 0100 (Byte), 8-bit character count (valid for V1..V9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = totalDataBytes * 8;
  const term = Math.min(4, maxBits - bits.length);
  pushBits(0, term);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    codewords.push(val);
  }
  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < totalDataBytes) {
    codewords.push(pads[padIdx++ % 2]);
  }
  return codewords;
}

function interleaveBlocks(codewords, spec) {
  const dataBlocks = [];
  const eccBlocks = [];
  let offset = 0;
  for (const count of spec.blocks) {
    const chunk = codewords.slice(offset, offset + count);
    offset += count;
    dataBlocks.push(chunk);
    eccBlocks.push(rsEncode(chunk, spec.eccPerBlock));
  }

  const out = [];
  const maxData = Math.max(...spec.blocks);
  for (let i = 0; i < maxData; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) out.push(blk[i]);
    }
  }
  for (let i = 0; i < spec.eccPerBlock; i++) {
    for (const blk of eccBlocks) {
      if (i < blk.length) out.push(blk[i]);
    }
  }
  return out;
}

function applyFormatBits(grid, size, maskPattern) {
  const bits = FORMAT_INFO_M[maskPattern];
  for (let i = 0; i <= 5; i++) grid[8][i] = Boolean((bits >> (14 - i)) & 1);
  grid[8][7] = Boolean((bits >> 8) & 1);
  grid[8][8] = Boolean((bits >> 7) & 1);
  grid[7][8] = Boolean((bits >> 6) & 1);
  for (let i = 0; i < 6; i++) grid[5 - i][8] = Boolean((bits >> (5 - i)) & 1);

  for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = Boolean((bits >> (14 - i)) & 1);
  for (let i = 0; i < 8; i++) grid[8][size - 8 + i] = Boolean((bits >> (7 - i)) & 1);
}

/**
 * Encodes text (e.g. https://beplanr.com/i/rohan-weds-ananya) into a scannable boolean matrix.
 */
export function buildQrMatrix(text) {
  const utf8 = new TextEncoder().encode(String(text || ""));
  let version = 1;
  while (version < VERSION_SPECS_M.length) {
    // 2 overhead bytes for mode+len
    if (utf8.length + 2 <= VERSION_SPECS_M[version].totalData) break;
    version++;
  }
  if (version >= VERSION_SPECS_M.length) {
    version = VERSION_SPECS_M.length - 1;
  }

  const spec = VERSION_SPECS_M[version];
  const size = spec.size;
  const maxPayloadBytes = spec.totalData - 2;
  const clippedBytes = utf8.slice(0, maxPayloadBytes);

  const grid = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved = Array.from({ length: size }, () => Array(size).fill(false));

  placeFinder(grid, reserved, 0, 0);
  placeFinder(grid, reserved, 0, size - 7);
  placeFinder(grid, reserved, size - 7, 0);

  // Reserve format info strips + dark module
  for (let i = 0; i < 9; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }
  reserved[size - 8][8] = true;
  grid[size - 8][8] = true;

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    const dark = i % 2 === 0;
    grid[6][i] = dark;
    grid[i][6] = dark;
  }

  // Alignment patterns
  if (spec.align.length >= 2) {
    for (const r of spec.align) {
      for (const c of spec.align) {
        if ((r < 9 && c < 9) || (r < 9 && c > size - 10) || (r > size - 10 && c < 9)) {
          continue;
        }
        placeAlignment(grid, reserved, r, c);
      }
    }
  }

  const codewords = buildDataCodewords(clippedBytes, spec.totalData);
  const fullStream = interleaveBlocks(codewords, spec);
  const bitStream = [];
  for (const byte of fullStream) {
    for (let i = 7; i >= 0; i--) bitStream.push((byte >> i) & 1);
  }

  // Mask 0: (row + col) % 2 === 0 (clean & reliable across readers)
  const maskPattern = 0;
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < size; i++) {
      const r = upward ? size - 1 - i : i;
      for (const dc of [0, -1]) {
        const c = col + dc;
        if (!reserved[r][c]) {
          const rawBit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
          const maskedBit = (r + c) % 2 === 0 ? rawBit ^ 1 : rawBit;
          grid[r][c] = Boolean(maskedBit);
        }
      }
    }
    upward = !upward;
  }

  applyFormatBits(grid, size, maskPattern);
  return { size, matrix: grid, version };
}
