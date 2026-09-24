/**
 * Photo proxy — Google photo URLs carry the API key (`key=`), so they never
 * leave the server (docs/frontend-brief/README.md §8-7). Places go out with
 * `/api/photo?ref=…&w=…`; GET /api/photo fetches the image server-side,
 * keeps a disk copy under .cache/photos/, and serves it.
 *
 * Only references this process handed out (or already on disk) are fetched,
 * so the endpoint can't be used to run up Photo calls for arbitrary refs.
 */

import { createHash } from 'crypto';
import { readFile, writeFile, mkdir } from 'fs/promises';
import path from 'path';

const PHOTO_REF = /^[A-Za-z0-9_-]{20,1500}$/;
// Each width step is a separate billed Photo call, so keep them few: cards and a large view.
const WIDTHS = [400, 800];
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_ISSUED = 5000;
const UPSTREAM_TIMEOUT_MS = 15000;

const issued = new Set();

// Most recently handed-out refs stay; a ref seen again moves to the back.
function remember(ref) {
  if (issued.has(ref)) issued.delete(ref);
  else if (issued.size >= MAX_ISSUED) issued.delete(issued.values().next().value);
  issued.add(ref);
}

/** Snaps a requested width to a few sizes so the disk cache gets reused. */
export function photoWidth(value) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n <= 0) return 400;
  return WIDTHS.find((w) => w >= n) || WIDTHS[WIDTHS.length - 1];
}

/**
 * The URL a client may see for a photo: the proxy path for a Google photo,
 * the URL itself for a key-free https image, otherwise null.
 */
export function publicPhotoUrl(url) {
  if (typeof url !== 'string' || !url) return null;
  if (url.startsWith('/api/photo?')) return url;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const ref = parsed.searchParams.get('photo_reference');
  if (parsed.hostname === 'maps.googleapis.com') {
    if (!ref || !PHOTO_REF.test(ref)) return null;
    remember(ref);
    return `/api/photo?ref=${ref}&w=${photoWidth(parsed.searchParams.get('maxwidth'))}`;
  }
  return parsed.protocol === 'https:' && !parsed.searchParams.has('key') ? url : null;
}

function sniffImageType(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 3).toString('latin1') === 'GIF') return 'image/gif';
  return null;
}

function sendImage(res, buf, type) {
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': buf.length,
    'Cache-Control': 'private, max-age=86400',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(buf);
}

function sendError(res, status, error) {
  const body = JSON.stringify({ error });
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

/**
 * GET /api/photo?ref=&w=
 * @param {{cacheDir: string, apiKey?: string, reserve: () => Promise<boolean>}} opts
 *   reserve() counts one billed Photo call against the daily budget and
 *   answers false when the budget is spent.
 */
export async function servePhoto(res, url, { cacheDir, apiKey, reserve }) {
  const ref = url.searchParams.get('ref') || '';
  const width = photoWidth(url.searchParams.get('w'));
  if (!PHOTO_REF.test(ref)) return sendError(res, 400, 'invalid photo reference');

  const file = path.join(cacheDir, `${createHash('sha256').update(ref).digest('hex').slice(0, 32)}-${width}.img`);
  const cached = await readFile(file).catch(() => null);
  const cachedType = cached && sniffImageType(cached);
  if (cachedType) return sendImage(res, cached, cachedType);

  if (!issued.has(ref)) return sendError(res, 404, 'unknown photo');
  if (!apiKey) return sendError(res, 503, 'photo service not configured');
  if (!(await reserve())) return sendError(res, 429, '오늘 사진 예산을 다 썼어요');

  let upstream;
  try {
    upstream = await fetch(
      `https://maps.googleapis.com/maps/api/place/photo?maxwidth=${width}&photo_reference=${ref}&key=${apiKey}`,
      { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) }
    );
  } catch {
    return sendError(res, 502, 'photo fetch failed');
  }
  const buf = upstream.ok ? Buffer.from(await upstream.arrayBuffer()) : null;
  const type = buf && buf.length <= MAX_BYTES ? sniffImageType(buf) : null;
  if (!type) return sendError(res, 502, 'photo unavailable');

  await mkdir(cacheDir, { recursive: true });
  await writeFile(file, buf).catch(() => {});
  return sendImage(res, buf, type);
}
