export interface MxlUnpackResult {
  xmlText: string;
  entryName: string;
}

interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function decodeXmlBytes(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes);
  }
  return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error(
      'This browser does not support native deflate-raw decompression for .mxl files. Export uncompressed .musicxml from MuseScore instead.',
    );
  }
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(compressed);
      controller.close();
    },
  }).pipeThrough(new DecompressionStream('deflate-raw') as unknown as TransformStream<Uint8Array, Uint8Array>);

  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

async function deflateRaw(raw: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === 'undefined') {
    throw new Error('CompressionStream("deflate-raw") is unavailable in this runtime.');
  }
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(raw);
      controller.close();
    },
  }).pipeThrough(new CompressionStream('deflate-raw') as unknown as TransformStream<Uint8Array, Uint8Array>);

  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

function readZipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 22) {
    throw new Error('File is too small to be a valid .mxl ZIP archive.');
  }

  // Scan backwards for End of Central Directory (max comment length = 65535)
  const minOffset = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid .mxl archive (missing ZIP central directory).');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');

  const entries: ZipEntry[] = [];
  let pos = cdOffset;

  for (let idx = 0; idx < totalEntries && pos + 46 <= bytes.length; idx++) {
    if (view.getUint32(pos, true) !== CD_SIG) break;
    const method = view.getUint16(pos + 10, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const uncompressedSize = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localHeaderOffset = view.getUint32(pos + 42, true);

    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    entries.push({ name, method, compressedSize, uncompressedSize, localHeaderOffset });
    pos += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

async function extractEntryBytes(bytes: Uint8Array, entry: ZipEntry): Promise<Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const off = entry.localHeaderOffset;
  if (off + 30 > bytes.length || view.getUint32(off, true) !== LOCAL_SIG) {
    throw new Error(`Corrupt .mxl entry header for "${entry.name}".`);
  }

  const localNameLen = view.getUint16(off + 26, true);
  const localExtraLen = view.getUint16(off + 28, true);
  const dataStart = off + 30 + localNameLen + localExtraLen;
  // Always trust compressedSize from the Central Directory (local header may be 0 with data descriptors)
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > bytes.length) {
    throw new Error(`Truncated .mxl entry data for "${entry.name}".`);
  }

  const slice = bytes.subarray(dataStart, dataEnd);
  if (entry.method === 0) {
    return slice;
  }
  if (entry.method === 8) {
    return inflateRaw(slice);
  }
  throw new Error(`Unsupported .mxl compression method (${entry.method}) for "${entry.name}".`);
}

function findRootFileFromContainer(containerXml: string): string | null {
  const match = containerXml.match(/<rootfile\b[^>]*\bfull-path\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
  const path = match?.[1] ?? match?.[2] ?? '';
  return path.trim() || null;
}

export async function unpackMxlArchive(
  input: ArrayBuffer | Uint8Array,
): Promise<MxlUnpackResult> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const entries = readZipEntries(bytes);
  if (entries.length === 0) {
    throw new Error('This .mxl archive contains no files.');
  }

  let targetEntry: ZipEntry | undefined;

  const containerEntry = entries.find(
    (e) => e.name.toLowerCase() === 'meta-inf/container.xml',
  );
  if (containerEntry) {
    try {
      const containerXml = decodeXmlBytes(await extractEntryBytes(bytes, containerEntry));
      const rootPath = findRootFileFromContainer(containerXml);
      if (rootPath) {
        targetEntry = entries.find((e) => e.name === rootPath);
      }
    } catch {
      // Fall through to heuristic search
    }
  }

  if (!targetEntry) {
    targetEntry = entries.find(
      (e) =>
        !e.name.toLowerCase().startsWith('meta-inf/') &&
        /\.(musicxml|xml)$/i.test(e.name),
    );
  }

  if (!targetEntry) {
    throw new Error('No MusicXML score file found inside this .mxl archive.');
  }

  const xmlBytes = await extractEntryBytes(bytes, targetEntry);
  return {
    xmlText: decodeXmlBytes(xmlBytes),
    entryName: targetEntry.name,
  };
}

/**
 * Builds a valid ZIP-based .mxl archive (deflate-raw or stored) with valid CRC-32
 * for unit tests and Playwright E2E verification.
 */
export async function createDemoMxlBytes(
  xmlText: string,
  compressed = true,
): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container>
  <rootfiles>
    <rootfile full-path="score.musicxml"/>
  </rootfiles>
</container>`;

  const files = [
    { name: 'META-INF/container.xml', data: encoder.encode(containerXml) },
    { name: 'score.musicxml', data: encoder.encode(xmlText) },
  ];

  const method = compressed ? 8 : 0;
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const checksum = crc32(file.data);
    const payload = compressed ? await deflateRaw(file.data) : file.data;

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, LOCAL_SIG, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0, true); // flags
    lv.setUint16(8, method, true);
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0, true); // mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, payload.length, true);
    lv.setUint32(22, file.data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra len
    local.set(nameBytes, 30);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, CD_SIG, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0, true); // flags
    cv.setUint16(10, method, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, payload.length, true);
    cv.setUint32(24, file.data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    localParts.push(local, payload);
    centralParts.push(central);
    offset += local.length + payload.length;
  }

  const cdOffset = offset;
  let cdSize = 0;
  for (const part of centralParts) cdSize += part.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, EOCD_SIG, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, cdOffset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}
