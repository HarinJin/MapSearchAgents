#!/usr/bin/env node

/**
 * Fetch real transit routes for all 7 accommodations → 2 B-pump locations.
 *
 * Strategy:
 * - Rail polylines: Overpass API (OpenStreetMap rail line geometries)
 * - Walking polylines: Google Directions API (WALK mode)
 *
 * Google's TRANSIT mode doesn't cover Japan, so we build routes manually.
 *
 * Usage: node scripts/one-off/fetch-transit-routes.js
 */

import 'dotenv/config';
import { writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { decodePolyline } from '../google-routes.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = join(__dirname, '..', '..', 'output');
const OUTPUT_FILE = join(OUTPUT_DIR, 'tokyo-bpump-routes.json');
const API_KEY = process.env.GOOGLE_PLACES_API_KEY;

// ─── Station coordinates ────────────────────────────────────────
const STATIONS = {
  toritsukasei: [35.72299, 139.64798],
  nogata:       [35.72140, 139.64940],
  takadanobaba: [35.71265, 139.70382],
  nakano:       [35.70580, 139.66570],
  higashinakano:[35.70718, 139.68096],
  koenji:       [35.70570, 139.64940],
  ogikubo:      [35.70410, 139.61990],
  shinjuku:     [35.68960, 139.70060],
  ikebukuro:    [35.72950, 139.71090],
  akabane:      [35.77770, 139.72049],
  itabashi:     [35.74595, 139.72016],
  kanda:        [35.69180, 139.77100],
  ochanomizu:   [35.69940, 139.76520],
  yotsuya:      [35.68600, 139.73000],
  akihabara:    [35.69840, 139.77310],
  shinKoenji:  [35.69787, 139.64869],
  awajicho:    [35.69506, 139.76747],
};

const BPUMP = {
  ogikubo:   [35.7035, 139.6200],
  akihabara: [35.6984, 139.7731],
};

// ─── Overpass relation IDs ──────────────────────────────────────
const RAIL_RELATIONS = {
  seibu:    9506864,   // 西武新宿線
  chuoSobu: 3351488,   // 中央・総武緩行線
  yamanote: 1972920,   // JR山手線
  keihin:   5195691,   // JR京浜東北線(南行)
  saikyo:   10372984,  // JR埼京線
  tozai:    5371620,   // 東京メトロ東西線
  marunouchi: 443282,   // 東京メトロ丸ノ内線
};

// ─── Route definitions ──────────────────────────────────────────
// Each accommodation has routes to ogikubo and akihabara.
// Each route = array of segments: { type, ... }
// walk: { type:'walk', from:[lat,lng], to:[lat,lng] }
// rail: { type:'rail', line:string, from:stationKey, to:stationKey, lineName:string, lineColor:string }

const ROUTE_DEFS = {
  1: {
    ogikubo: [
      { type: 'walk', from: [35.7230, 139.6420], to: STATIONS.toritsukasei },
      { type: 'rail', line: 'seibu', from: 'toritsukasei', to: 'takadanobaba', lineName: '西武新宿線', lineColor: '#003288' },
      { type: 'rail', line: 'tozai', from: 'takadanobaba', to: 'nakano', lineName: '東京メトロ東西線', lineColor: '#00A7DB' },
      { type: 'rail', line: 'chuoSobu', from: 'nakano', to: 'ogikubo', lineName: 'JR中央・総武緩行線', lineColor: '#FFD400' },
      { type: 'walk', from: STATIONS.ogikubo, to: BPUMP.ogikubo },
    ],
    akihabara: [
      { type: 'walk', from: [35.7230, 139.6420], to: STATIONS.toritsukasei },
      { type: 'rail', line: 'seibu', from: 'toritsukasei', to: 'takadanobaba', lineName: '西武新宿線', lineColor: '#003288' },
      { type: 'rail', line: 'yamanote', from: 'takadanobaba', to: 'akihabara', lineName: 'JR山手線', lineColor: '#9ACA3C' },
      { type: 'walk', from: STATIONS.akihabara, to: BPUMP.akihabara },
    ],
  },
  2: {
    ogikubo: [
      { type: 'walk', from: [35.7470, 139.7205], to: STATIONS.itabashi },
      { type: 'rail', line: 'saikyo', from: 'itabashi', to: 'ikebukuro', lineName: 'JR埼京線', lineColor: '#00AC9B' },
      { type: 'rail', line: 'yamanote', from: 'ikebukuro', to: 'shinjuku', lineName: 'JR山手線', lineColor: '#9ACA3C' },
      { type: 'rail', line: 'chuoSobu', from: 'shinjuku', to: 'ogikubo', lineName: 'JR中央・総武緩行線', lineColor: '#FFD400' },
      { type: 'walk', from: STATIONS.ogikubo, to: BPUMP.ogikubo },
    ],
    akihabara: [
      { type: 'walk', from: [35.7470, 139.7205], to: STATIONS.itabashi },
      { type: 'rail', line: 'saikyo', from: 'itabashi', to: 'ikebukuro', lineName: 'JR埼京線', lineColor: '#00AC9B' },
      { type: 'rail', line: 'yamanote', from: 'ikebukuro', to: 'akihabara', lineName: 'JR山手線', lineColor: '#9ACA3C' },
      { type: 'walk', from: STATIONS.akihabara, to: BPUMP.akihabara },
    ],
  },
  3: {
    ogikubo: [
      { type: 'walk', from: [35.7214, 139.6494], to: STATIONS.nogata },
      { type: 'rail', line: 'seibu', from: 'nogata', to: 'takadanobaba', lineName: '西武新宿線', lineColor: '#003288' },
      { type: 'rail', line: 'tozai', from: 'takadanobaba', to: 'nakano', lineName: '東京メトロ東西線', lineColor: '#00A7DB' },
      { type: 'rail', line: 'chuoSobu', from: 'nakano', to: 'ogikubo', lineName: 'JR中央・総武緩行線', lineColor: '#FFD400' },
      { type: 'walk', from: STATIONS.ogikubo, to: BPUMP.ogikubo },
    ],
    akihabara: [
      { type: 'walk', from: [35.7214, 139.6494], to: STATIONS.nogata },
      { type: 'rail', line: 'seibu', from: 'nogata', to: 'takadanobaba', lineName: '西武新宿線', lineColor: '#003288' },
      { type: 'rail', line: 'yamanote', from: 'takadanobaba', to: 'akihabara', lineName: 'JR山手線', lineColor: '#9ACA3C' },
      { type: 'walk', from: STATIONS.akihabara, to: BPUMP.akihabara },
    ],
  },
  4: {
    ogikubo: [
      { type: 'walk', from: [35.7780, 139.7210], to: STATIONS.akabane },
      { type: 'rail', line: 'saikyo', from: 'akabane', to: 'shinjuku', lineName: 'JR埼京線', lineColor: '#00AC9B' },
      { type: 'rail', line: 'chuoSobu', from: 'shinjuku', to: 'ogikubo', lineName: 'JR中央・総武緩行線', lineColor: '#FFD400' },
      { type: 'walk', from: STATIONS.ogikubo, to: BPUMP.ogikubo },
    ],
    akihabara: [
      { type: 'walk', from: [35.7780, 139.7210], to: STATIONS.akabane },
      { type: 'rail', line: 'keihin', from: 'akabane', to: 'akihabara', lineName: 'JR京浜東北線', lineColor: '#00B2E2' },
      { type: 'walk', from: STATIONS.akihabara, to: BPUMP.akihabara },
    ],
  },
  5: {
    ogikubo: [
      { type: 'walk', from: [35.7017, 139.6854], to: STATIONS.higashinakano },
      { type: 'rail', line: 'chuoSobu', from: 'higashinakano', to: 'ogikubo', lineName: 'JR中央・総武緩行線', lineColor: '#FFD400' },
      { type: 'walk', from: STATIONS.ogikubo, to: BPUMP.ogikubo },
    ],
    akihabara: [
      { type: 'walk', from: [35.7017, 139.6854], to: STATIONS.higashinakano },
      { type: 'rail', line: 'chuoSobu', from: 'higashinakano', to: 'akihabara', lineName: 'JR中央・総武緩行線', lineColor: '#FFD400' },
      { type: 'walk', from: STATIONS.akihabara, to: BPUMP.akihabara },
    ],
  },
  6: {
    ogikubo: [
      { type: 'walk', from: [35.6966, 139.6521], to: STATIONS.shinKoenji },
      { type: 'rail', line: 'marunouchi', from: 'shinKoenji', to: 'ogikubo', lineName: '東京メトロ丸ノ内線', lineColor: '#F62E36' },
      { type: 'walk', from: STATIONS.ogikubo, to: BPUMP.ogikubo },
    ],
    akihabara: [
      { type: 'walk', from: [35.6966, 139.6521], to: STATIONS.shinKoenji },
      { type: 'rail', line: 'marunouchi', from: 'shinKoenji', to: 'awajicho', lineName: '東京メトロ丸ノ内線', lineColor: '#F62E36' },
      { type: 'walk', from: STATIONS.awajicho, to: BPUMP.akihabara },
    ],
  },
  7: {
    ogikubo: [
      { type: 'walk', from: [35.71888, 139.65299], to: STATIONS.nogata },
      { type: 'rail', line: 'seibu', from: 'nogata', to: 'takadanobaba', lineName: '西武新宿線', lineColor: '#003288' },
      { type: 'rail', line: 'tozai', from: 'takadanobaba', to: 'nakano', lineName: '東京メトロ東西線', lineColor: '#00A7DB' },
      { type: 'rail', line: 'chuoSobu', from: 'nakano', to: 'ogikubo', lineName: 'JR中央・総武緩行線', lineColor: '#FFD400' },
      { type: 'walk', from: STATIONS.ogikubo, to: BPUMP.ogikubo },
    ],
    akihabara: [
      { type: 'walk', from: [35.71888, 139.65299], to: STATIONS.nogata },
      { type: 'rail', line: 'seibu', from: 'nogata', to: 'takadanobaba', lineName: '西武新宿線', lineColor: '#003288' },
      { type: 'rail', line: 'yamanote', from: 'takadanobaba', to: 'akihabara', lineName: 'JR山手線', lineColor: '#9ACA3C' },
      { type: 'walk', from: STATIONS.akihabara, to: BPUMP.akihabara },
    ],
  },
};

// ─── Utilities ──────────────────────────────────────────────────

function dist(a, b) {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
}

function findClosestIndex(polyline, target) {
  let minDist = Infinity, minIdx = -1;
  for (let i = 0; i < polyline.length; i++) {
    const d = dist(polyline[i], target);
    if (d < minDist) { minDist = d; minIdx = i; }
  }
  return minIdx;
}

// ─── Overpass: fetch rail line geometries ────────────────────────

async function fetchRailLines() {
  const ids = Object.values(RAIL_RELATIONS);
  const relFilters = ids.map(id => `relation(${id});`).join('\n  ');
  const query = `[out:json][timeout:60];\n(\n  ${relFilters}\n);\nout body;\n>;\nout skel qt;`;

  console.log('Fetching rail line geometries from Overpass...');
  // Try POST first, fall back to GET
  let text;
  const postRes = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(query),
  });
  text = await postRes.text();
  if (text.startsWith('<')) {
    const getRes = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query));
    text = await getRes.text();
  }

  const data = JSON.parse(text);
  const nodes = new Map();
  data.elements.filter(e => e.type === 'node').forEach(n => nodes.set(n.id, [n.lat, n.lon]));
  const ways = new Map();
  data.elements.filter(e => e.type === 'way').forEach(w => ways.set(w.id, w.nodes));
  const relations = data.elements.filter(e => e.type === 'relation');

  const railPolylines = {};
  for (const [name, relId] of Object.entries(RAIL_RELATIONS)) {
    const rel = relations.find(r => r.id === relId);
    if (!rel) { console.warn(`  ⚠ Relation ${relId} (${name}) not found`); continue; }

    const wayMembers = rel.members.filter(m => m.type === 'way' && m.role !== 'platform');
    const polyline = buildOrderedPolyline(wayMembers.map(m => m.ref), ways, nodes);
    railPolylines[name] = polyline;
    console.log(`  ✓ ${name}: ${polyline.length} points (${rel.tags?.name || ''})`);
  }
  return railPolylines;
}

function buildOrderedPolyline(wayIds, ways, nodes) {
  const result = [];
  for (const wid of wayIds) {
    const nodeIds = ways.get(wid);
    if (!nodeIds) continue;
    const pts = nodeIds.map(nid => nodes.get(nid)).filter(Boolean);
    if (pts.length === 0) continue;

    if (result.length > 0) {
      const lastPt = result[result.length - 1];
      // Check if way needs reversing
      if (dist(lastPt, pts[pts.length - 1]) < dist(lastPt, pts[0])) {
        pts.reverse();
      }
      // Skip duplicate point
      const start = dist(lastPt, pts[0]) < 0.0001 ? 1 : 0;
      for (let i = start; i < pts.length; i++) result.push(pts[i]);
    } else {
      result.push(...pts);
    }
  }
  return result;
}

function extractRailSegment(polyline, fromCoords, toCoords) {
  const fromIdx = findClosestIndex(polyline, fromCoords);
  const toIdx = findClosestIndex(polyline, toCoords);
  if (fromIdx === -1 || toIdx === -1) return [];

  const startIdx = Math.min(fromIdx, toIdx);
  const endIdx = Math.max(fromIdx, toIdx);
  let segment = polyline.slice(startIdx, endIdx + 1);

  // Ensure segment goes from→to direction
  if (fromIdx > toIdx) segment = segment.reverse();
  return segment;
}

// ─── Google: fetch walking routes ───────────────────────────────

async function fetchWalkRoute(from, to) {
  const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${from[0]},${from[1]}&destination=${to[0]},${to[1]}&mode=walking&key=${API_KEY}`;
  const res = await fetch(url);
  const data = await res.json();

  if (data.status !== 'OK' || !data.routes[0]) {
    return { polyline: [from, to], duration: '0', distance: 0 };
  }

  const route = data.routes[0];
  const leg = route.legs[0];
  const encoded = route.overview_polyline?.points || '';
  const polyline = encoded
    ? decodePolyline(encoded).map(p => [p.lat, p.lng])
    : [from, to];

  return {
    polyline,
    duration: leg.duration.text,
    durationSec: leg.duration.value,
    distance: leg.distance.text,
  };
}

// Walk route cache
const walkCache = new Map();
async function fetchWalkRouteCached(from, to) {
  const key = `${from[0]},${from[1]}→${to[0]},${to[1]}`;
  if (walkCache.has(key)) return walkCache.get(key);
  const result = await fetchWalkRoute(from, to);
  walkCache.set(key, result);
  await new Promise(r => setTimeout(r, 100)); // rate limit
  return result;
}

// ─── Assemble routes ────────────────────────────────────────────

async function assembleRoutes(railPolylines) {
  const results = {};

  for (const [accomId, dests] of Object.entries(ROUTE_DEFS)) {
    results[accomId] = {};

    for (const [destName, segments] of Object.entries(dests)) {
      console.log(`\nAssembling [${accomId}] → ${destName}...`);
      const steps = [];
      let totalDurationSec = 0;

      for (const seg of segments) {
        if (seg.type === 'walk') {
          const walk = await fetchWalkRouteCached(seg.from, seg.to);
          if (walk.polyline.length >= 2) {
            steps.push({ type: 'walk', polyline: walk.polyline });
          }
          totalDurationSec += walk.durationSec || 0;
          console.log(`  walk: ${walk.duration} (${walk.distance})`);
        } else if (seg.type === 'rail') {
          const railPoly = railPolylines[seg.line];
          if (!railPoly) {
            console.warn(`  ⚠ No polyline for rail line: ${seg.line}`);
            steps.push({
              type: 'rail',
              polyline: [STATIONS[seg.from], STATIONS[seg.to]],
              lineName: seg.lineName,
              lineColor: seg.lineColor,
              departureStop: seg.from,
              arrivalStop: seg.to,
            });
            continue;
          }

          const fromCoords = STATIONS[seg.from];
          const toCoords = STATIONS[seg.to];
          const railSeg = extractRailSegment(railPoly, fromCoords, toCoords);

          if (railSeg.length >= 2) {
            steps.push({
              type: 'rail',
              polyline: railSeg,
              lineName: seg.lineName,
              lineColor: seg.lineColor,
              departureStop: seg.from,
              arrivalStop: seg.to,
              departureLocation: fromCoords,
              arrivalLocation: toCoords,
            });
            console.log(`  rail (${seg.lineName}): ${seg.from} → ${seg.to}, ${railSeg.length} pts`);
          } else {
            console.warn(`  ⚠ Rail segment too short: ${seg.from} → ${seg.to}`);
            steps.push({
              type: 'rail',
              polyline: [fromCoords, toCoords],
              lineName: seg.lineName,
              lineColor: seg.lineColor,
              departureStop: seg.from,
              arrivalStop: seg.to,
              departureLocation: fromCoords,
              arrivalLocation: toCoords,
            });
          }
        }
      }

      results[accomId][destName] = {
        steps,
        duration: `${Math.round(totalDurationSec / 60)}m`,
      };
    }
  }

  return results;
}

// ─── Main ───────────────────────────────────────────────────────

async function main() {
  console.log('=== Tokyo B-pump Transit Route Fetcher ===\n');

  // Phase 1: Fetch rail geometries
  const railPolylines = await fetchRailLines();

  // Phase 2: Assemble all routes
  const results = await assembleRoutes(railPolylines);

  // Phase 3: Save
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2));

  // Summary
  let totalSegments = 0;
  for (const accom of Object.values(results)) {
    for (const route of Object.values(accom)) {
      totalSegments += route.steps.length;
    }
  }
  console.log(`\n=== Done! ${totalSegments} total segments across 14 routes ===`);
  console.log(`Saved to: ${OUTPUT_FILE}`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
