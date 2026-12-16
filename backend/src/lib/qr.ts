// Pure TypeScript ISO/IEC 18004 QR Code matrix generator (Byte mode, ECC Level L, Versions 1-8)

const ECC_CODEWORDS_L = [0, 7, 10, 15, 20, 26, 18, 20, 24];
const NUM_BLOCKS_L = [0, 1, 1, 1, 1, 1, 2, 2, 2];
const DATA_CAPACITY_BYTES_L = [0, 17, 32, 53, 78, 106, 134, 154, 192];
const ALIGNMENT_CENTERS: number[][] = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42]
];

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
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(deg: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < deg; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[eccLen - 1] = 0;
    for (let j = 0; j < eccLen; j++) {
      res[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return res;
}

function getVersion(byteLen: number): number {
  for (let v = 1; v <= 8; v++) {
    if (byteLen <= DATA_CAPACITY_BYTES_L[v]) return v;
  }
  return 8;
}

function encodeDataBits(bytes: Uint8Array, version: number): Uint8Array {
  const totalDataCw = DATA_CAPACITY_BYTES_L[version] + 2;
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = totalDataCw * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const pads = [0xec, 0x11];
  let p = 0;
  while (bits.length < maxBits) {
    pushBits(pads[p % 2], 8);
    p++;
  }

  const out = new Uint8Array(totalDataCw);
  for (let i = 0; i < totalDataCw; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) val = (val << 1) | (bits[i * 8 + b] || 0);
    out[i] = val;
  }
  return out;
}

function formatBits(mask: number): number {
  const data = (0b01 << 3) | mask;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

export function generateQrMatrix(text: string): boolean[][] {
  const raw = new TextEncoder().encode(text);
  const version = getVersion(raw.length);
  const maxBytes = DATA_CAPACITY_BYTES_L[version];
  const bytes = raw.length > maxBytes ? raw.slice(0, maxBytes) : raw;

  const size = version * 4 + 17;
  const grid: Array<Array<number | null>> = Array.from({ length: size }, () => Array(size).fill(null));
  const isFn: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setFn = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      grid[r][c] = dark ? 1 : 0;
      isFn[r][c] = true;
    }
  };

  const placeFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const onBorder = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        const dark = !onBorder && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFn(r, c, dark);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  const centers = ALIGNMENT_CENTERS[version];
  for (const r of centers) {
    for (const c of centers) {
      if (isFn[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
          setFn(r + dr, c + dc, dark);
        }
      }
    }
  }

  setFn(size - 8, 8, true);

  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      if (!isFn[8][i]) setFn(8, i, false);
      if (!isFn[i][8]) setFn(i, 8, false);
    }
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFn[8][i]) setFn(8, i, false);
    if (i !== size - 8 && !isFn[i][8]) setFn(i, 8, false);
  }

  const dataCw = encodeDataBits(bytes, version);
  const numBlocks = NUM_BLOCKS_L[version];
  const eccPerBlock = ECC_CODEWORDS_L[version];
  const shortLen = Math.floor(dataCw.length / numBlocks);
  const longBlocks = dataCw.length % numBlocks;

  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let b = 0; b < numBlocks; b++) {
    const len = shortLen + (b >= numBlocks - longBlocks ? 1 : 0);
    const slice = dataCw.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(slice);
    eccBlocks.push(rsComputeEcc(slice, eccPerBlock));
  }

  const allCodewords: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) if (i < block.length) allCodewords.push(block[i]);
  }
  for (let i = 0; i < eccPerBlock; i++) {
    for (const block of eccBlocks) allCodewords.push(block[i]);
  }

  const bitStream: number[] = [];
  for (const cw of allCodewords) {
    for (let b = 7; b >= 0; b--) bitStream.push((cw >> b) & 1);
  }

  const mask = 0;
  let bitIdx = 0;
  let dir = -1;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const r = dir === -1 ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (!isFn[r][c]) {
          const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
          const invert = (r + c) % 2 === 0;
          grid[r][c] = (bit ^ (invert ? 1 : 0)) & 1;
        }
      }
    }
    dir *= -1;
  }

  const fmt = formatBits(mask);
  const setFmt = (r: number, c: number, bitIndex: number) => {
    grid[r][c] = ((fmt >> bitIndex) & 1) === 1 ? 1 : 0;
  };
  for (let i = 0; i <= 5; i++) setFmt(8, i, i);
  setFmt(8, 7, 6);
  setFmt(8, 8, 7);
  setFmt(7, 8, 8);
  for (let i = 9; i < 15; i++) setFmt(14 - i, 8, i);
  for (let i = 0; i < 8; i++) setFmt(size - 1 - i, 8, i);
  for (let i = 8; i < 15; i++) setFmt(8, size - 15 + i, i);

  return grid.map((row) => row.map((cell) => cell === 1));
}

export function generateQrSvg(payload: string, pixelSize = 240): string {
  const matrix = generateQrMatrix(payload);
  const n = matrix.length;
  const quiet = 2;
  const total = n + quiet * 2;
  const rects: string[] = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#0f172a"/>`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${pixelSize}" height="${pixelSize}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/>${rects.join('')}</svg>`;
}
