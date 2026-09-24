#!/usr/bin/env node

/**
 * Deterministic Search Runner
 *
 * Takes a search plan (produced by the Translator/MapSearch LLM agents) and
 * executes the entire search loop — geocoding, provider search, route
 * sampling, distance filtering, normalization, and Google enrichment — in
 * plain Node code instead of spawning per-step agent calls.
 *
 * Usage:
 *   node scripts/run-search.js --plan='{"query":"강남역 근처 카페", ...}'
 *   node scripts/run-search.js --file=plan.json
 *   cat plan.json | node scripts/run-search.js
 *   node scripts/run-search.js --file=plan.json --dry-run   # list planned API calls only, no fetches
 *   node scripts/run-search.js --file=plan.json --no-cache  # bypass cache for every step
 *
 * Plan schema (camelCase):
 *   {
 *     query, provider: "kakao"|"google", strategy: "radius"|"route"|"point_travel",
 *     origin: {name} | {lat,lng,name}, destination: {...} (route only),
 *     keywords: string[], categoryCode, radius, distanceThreshold, travelMode,
 *     timeCondition, maxResults, enrich, language ("ko" default), region ("KR" default)
 *   }
 *
 * Output: AgentResponseSchema-shaped JSON (see docs/completed-features.md),
 * plus `meta.apiCalls` / `meta.cacheHits` and a `route` field for route mode.
 */

import 'dotenv/config';
import { readFileSync, writeFileSync } from 'fs';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';

import { geocode as kakaoGeocode, keywordSearch as kakaoKeywordSearch, categorySearch as kakaoCategorySearch } from './kakao-search.js';
import { computeRoute as kakaoComputeRoute } from './kakao-routes.js';
import { computeRoute as googleComputeRoute } from './google-routes.js';
import { findPlace, getPlaceDetails, searchAlongRoute, textSearch } from './google-places.js';
import { filterByDistance, filterByStraightLine } from './google-distance.js';
import { sampleAlongPolyline } from './utils/route-segment.js';
import { normalizePlace, attachContext, deduplicatePlaces, sortPlaces, createAgentResponse } from './types/place.js';
import { parseTimeCondition } from './types/enrichment.js';

const DEFAULT_RADIUS = 2000;
const DEFAULT_MAX_RESULTS = 15;
const AUTO_ENRICH_THRESHOLD = 5;

function trackCall(counters, fromCache) {
  if (fromCache) {
    counters.cacheHits++;
  } else {
    counters.apiCalls++;
  }
}

function toGoogleTravelMode(travelMode) {
  if (travelMode === 'walking') return 'WALK';
  if (travelMode === 'driving') return 'DRIVE';
  if (travelMode === 'bicycle' || travelMode === 'cycling') return 'BICYCLE';
  return 'DRIVE';
}

/**
 * Adapt the mapped Google Place shape shared by searchAlongRoute() and
 * textSearch() (both Places API New wrappers) back into the raw Google Place
 * shape normalizePlace() expects.
 */
function googlePlaceResultToRaw(p) {
  return {
    place_id: p.place_id,
    name: p.name,
    formatted_address: p.address,
    geometry: { location: p.location },
    rating: p.rating,
    user_ratings_total: p.reviewCount,
    price_level: p.priceLevel,
    opening_hours: (p.openNow !== null && p.openNow !== undefined) ? { open_now: p.openNow } : undefined,
    types: p.types,
    url: p.url
  };
}

/**
 * Resolve a plan location ({lat,lng} or {name}) into concrete coordinates.
 * Uses Kakao geocoding for provider=kakao, Google Places text search for provider=google
 * (this repo has no standalone Google Geocoding API wrapper).
 */
async function resolveLocation(point, provider, noCache, counters) {
  if (!point) return null;

  if (typeof point.lat === 'number' && typeof point.lng === 'number') {
    return { lat: point.lat, lng: point.lng, name: point.name || null };
  }

  if (!point.name) {
    throw new Error('Location requires either {lat,lng} or {name}');
  }

  if (provider === 'google') {
    const fp = await findPlace(point.name, undefined, undefined, { noCache });
    trackCall(counters, fp.fromCache);
    if (!fp.success || !fp.location) {
      throw new Error(`Could not resolve location: ${point.name}`);
    }
    return { lat: fp.location.lat, lng: fp.location.lng, name: fp.name || point.name };
  }

  const geo = await kakaoGeocode(point.name, { noCache });
  trackCall(counters, geo.fromCache);
  if (!geo.success || !geo.results?.length) {
    throw new Error(`Could not resolve location: ${point.name}`);
  }
  const first = geo.results[0];
  return { lat: first.y, lng: first.x, name: point.name };
}

/**
 * Predict which API calls a plan would trigger, without making any of them.
 * Used by --dry-run to verify a plan's shape/cost before spending real quota.
 */
function planApiCalls(plan) {
  const provider = plan.provider || 'kakao';
  const strategy = plan.strategy || 'radius';
  const keywords = (plan.keywords && plan.keywords.length) ? plan.keywords : (plan.query ? [plan.query] : []);
  const calls = [];

  const originNeedsGeocode = plan.origin && !(typeof plan.origin.lat === 'number' && typeof plan.origin.lng === 'number');
  if (originNeedsGeocode) {
    calls.push({ step: 'resolve-location', provider, target: 'origin', name: plan.origin.name });
  }

  if (strategy !== 'radius') {
    const destNeedsGeocode = plan.destination && !(typeof plan.destination.lat === 'number' && typeof plan.destination.lng === 'number');
    if (destNeedsGeocode) {
      calls.push({ step: 'resolve-location', provider, target: 'destination', name: plan.destination.name });
    }
  }

  if (strategy === 'radius') {
    if (provider === 'kakao' && plan.categoryCode) {
      calls.push({ step: 'category-search', provider: 'kakao', categoryCode: plan.categoryCode });
    }
    for (const kw of keywords) {
      calls.push({
        step: provider === 'kakao' ? 'keyword-search' : 'text-search',
        provider,
        keyword: kw
      });
    }
  } else if (strategy === 'route') {
    calls.push({ step: 'route', provider });
    if (provider === 'kakao') {
      calls.push({
        step: 'sample-search',
        provider: 'kakao',
        note: 'up to 20 route-sampled points, each searched × keyword count (exact count known only after the route call)'
      });
    } else {
      calls.push({ step: 'search-along-route', provider: 'google', keyword: keywords.join(' ') || plan.query });
    }
  } else if (strategy === 'point_travel') {
    if (provider === 'kakao') {
      for (const kw of keywords) {
        calls.push({ step: 'keyword-search', provider: 'kakao', keyword: kw, note: 'expanded radius (threshold × 1.5)' });
      }
    } else {
      for (const kw of keywords) {
        calls.push({ step: 'text-search', provider: 'google', keyword: kw, note: 'expanded radius (threshold × 1.5)' });
      }
    }
    calls.push({ step: 'distance-matrix-filter', provider: 'google', note: 'batched, up to 25 destinations per call' });
  }

  if (plan.enrich !== false) {
    calls.push({
      step: 'google-enrich',
      note: 'find + details per place (rating, reviewCount, photo, opening hours) — only runs if final result count >= 5 or plan.enrich === true'
    });
  }

  return calls;
}

/**
 * Route results come from one keyword search per sample point along the
 * polyline. Sorting everything by distanceFromStart and cutting to
 * maxResults kept only the start sample (its own search already fills 15),
 * so "가는 길에" results all sat at the origin. Pick round-robin across the
 * samples instead — nearest to each sample first — then order the pick
 * along the route.
 */
function spreadAlongRoute(places, maxResults) {
  const byDistanceFromStart = (a, b) => (a.distanceFromStart ?? Infinity) - (b.distanceFromStart ?? Infinity);
  const groups = new Map();
  for (const place of places) {
    const key = place.routeSegment ?? '_';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(place);
  }
  if (groups.size <= 1) return [...places].sort(byDistanceFromStart);

  const queues = [...groups.values()]
    .map((group) => [...group].sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity)))
    .sort((a, b) => byDistanceFromStart(a[0], b[0]));
  const picked = [];
  for (let round = 0; picked.length < maxResults; round++) {
    let added = false;
    for (const queue of queues) {
      if (round >= queue.length) continue;
      picked.push(queue[round]);
      added = true;
      if (picked.length >= maxResults) break;
    }
    if (!added) break;
  }
  return picked.sort(byDistanceFromStart);
}

/**
 * Execute a search plan end-to-end and return an AgentResponseSchema-shaped result.
 */
async function runSearch(plan, globalNoCache = false) {
  const counters = { apiCalls: 0, cacheHits: 0 };
  const noCache = globalNoCache || !!plan.noCache;

  const provider = plan.provider || 'kakao';
  const strategy = plan.strategy || 'radius';
  const radius = plan.radius || DEFAULT_RADIUS;
  const maxResults = plan.maxResults || DEFAULT_MAX_RESULTS;
  const keywords = (plan.keywords && plan.keywords.length) ? plan.keywords : (plan.query ? [plan.query] : []);

  if (!['radius', 'route', 'point_travel'].includes(strategy)) {
    throw new Error(`Unknown strategy: ${strategy} (expected radius|route|point_travel)`);
  }

  const origin = await resolveLocation(plan.origin, provider, noCache, counters);
  if (!origin) {
    throw new Error('plan.origin is required');
  }

  // Only route needs a destination; point_travel measures real travel from
  // the origin (requiring one here made every point_travel plan fail).
  let destination = null;
  if (strategy === 'route') {
    destination = await resolveLocation(plan.destination, provider, noCache, counters);
    if (!destination) {
      throw new Error(`plan.destination is required for strategy "${strategy}"`);
    }
  }

  let places = [];
  let route = null;
  const errors = [];
  let detailsRaw = [];

  if (strategy === 'radius') {
    if (provider === 'kakao' && plan.categoryCode) {
      const catRes = await kakaoCategorySearch(plan.categoryCode, { x: origin.lng, y: origin.lat, radius, noCache });
      trackCall(counters, catRes.fromCache);
      if (catRes.success) {
        places.push(...catRes.results.map(r => normalizePlace(r, 'kakao')));
      }
    }

    for (const kw of keywords) {
      try {
        if (provider === 'kakao') {
          const kwRes = await kakaoKeywordSearch(kw, { x: origin.lng, y: origin.lat, radius, size: Math.min(maxResults, 15), noCache });
          trackCall(counters, kwRes.fromCache);
          if (kwRes.success) {
            places.push(...kwRes.results.map(r => normalizePlace(r, 'kakao')));
          } else {
            errors.push({ step: `keyword:${kw}`, error: kwRes.error || 'unknown error' });
          }
        } else {
          const tsRes = await textSearch(kw, {
            lat: origin.lat, lng: origin.lng, radius,
            language: plan.language || 'ko', region: plan.region || 'KR',
            max: Math.min(maxResults, 20), noCache
          });
          trackCall(counters, tsRes.fromCache);
          if (tsRes.success) {
            places.push(...tsRes.places.map(p => normalizePlace(googlePlaceResultToRaw(p), 'google')));
          } else {
            errors.push({ step: `keyword:${kw}`, error: tsRes.error || 'unknown error' });
          }
        }
      } catch (err) {
        errors.push({ step: `keyword:${kw}`, error: err.message });
      }
    }
  } else if (strategy === 'route') {
    if (provider === 'kakao') {
      const routeRes = await kakaoComputeRoute(origin, destination, 'RECOMMEND', { noCache });
      trackCall(counters, routeRes.fromCache);
      if (!routeRes.success) {
        throw new Error(`Route computation failed: ${routeRes.error} ${routeRes.message || ''}`);
      }

      const samples = sampleAlongPolyline(routeRes.decodedPoints, radius);
      for (const sample of samples) {
        for (const kw of keywords) {
          try {
            const kwRes = await kakaoKeywordSearch(kw, { x: sample.lng, y: sample.lat, radius, noCache });
            trackCall(counters, kwRes.fromCache);
            if (kwRes.success) {
              for (const raw of kwRes.results) {
                places.push(attachContext(normalizePlace(raw, 'kakao'), {
                  routeSegment: sample.label,
                  distanceFromStart: sample.distanceFromStart
                }));
              }
            } else {
              errors.push({ step: `keyword:${kw}@${sample.label}`, error: kwRes.error || 'unknown error' });
            }
          } catch (err) {
            errors.push({ step: `keyword:${kw}@${sample.label}`, error: err.message });
          }
        }
      }

      route = {
        origin,
        destination,
        polyline: routeRes.encodedPolyline || '',
        decodedPoints: routeRes.decodedPoints
      };
    } else {
      const googleMode = toGoogleTravelMode(plan.travelMode);
      const routeRes = await googleComputeRoute(origin, destination, googleMode, { noCache });
      trackCall(counters, routeRes.fromCache);
      if (!routeRes.success) {
        throw new Error(`Route computation failed: ${routeRes.error} ${routeRes.message || ''}`);
      }

      const query = keywords.join(' ') || plan.query || '';
      try {
        const sarRes = await searchAlongRoute(query, routeRes.encodedPolyline, { origin, language: plan.language || 'ko', noCache });
        trackCall(counters, sarRes.fromCache);
        if (sarRes.success) {
          places.push(...sarRes.places.map(p => normalizePlace(googlePlaceResultToRaw(p), 'google')));
        } else {
          errors.push({ step: 'search-along-route', error: sarRes.error || 'unknown error' });
        }
      } catch (err) {
        errors.push({ step: 'search-along-route', error: err.message });
      }

      route = {
        origin,
        destination,
        polyline: routeRes.encodedPolyline,
        decodedPoints: routeRes.decodedPoints
      };
    }
  } else if (strategy === 'point_travel') {
    const threshold = plan.distanceThreshold || 1000;
    const expandedRadius = Math.round(threshold * 1.5);

    for (const kw of keywords) {
      try {
        if (provider === 'kakao') {
          const kwRes = await kakaoKeywordSearch(kw, { x: origin.lng, y: origin.lat, radius: expandedRadius, noCache });
          trackCall(counters, kwRes.fromCache);
          if (kwRes.success) {
            places.push(...kwRes.results.map(r => normalizePlace(r, 'kakao')));
          } else {
            errors.push({ step: `keyword:${kw}`, error: kwRes.error || 'unknown error' });
          }
        } else {
          const tsRes = await textSearch(kw, {
            lat: origin.lat, lng: origin.lng, radius: expandedRadius,
            language: plan.language || 'ko', region: plan.region || 'KR',
            max: Math.min(maxResults, 20), noCache
          });
          trackCall(counters, tsRes.fromCache);
          if (tsRes.success) {
            places.push(...tsRes.places.map(p => normalizePlace(googlePlaceResultToRaw(p), 'google')));
          } else {
            errors.push({ step: `keyword:${kw}`, error: tsRes.error || 'unknown error' });
          }
        }
      } catch (err) {
        errors.push({ step: `keyword:${kw}`, error: err.message });
      }
    }
  }

  // Every sub-search failed and produced zero places — surface as a hard failure
  // instead of silently returning an empty result set.
  if (errors.length > 0 && places.length === 0) {
    throw new Error(`모든 하위 검색이 실패했습니다: ${errors.map(e => `${e.step} (${e.error})`).join('; ')}`);
  }

  // Normalize → dedupe → strategy-specific ordering/filtering
  const { places: deduped, removedCount } = deduplicatePlaces(places);

  let ordered;
  let distanceMethod = null;
  let distanceNote = null;
  if (strategy === 'point_travel') {
    const threshold = plan.distanceThreshold || 1000;
    const idOf = (p) => p.id || p.placeUrl || `${p.lat}_${p.lng}`;
    const distanceInput = deduped.map(p => ({ id: idOf(p), name: p.displayName, lat: p.lat, lng: p.lng }));

    // Google's Distance Matrix has no routes inside Korea: it answered
    // ZERO_RESULTS and we fell back to straight-line anyway, after a paid
    // call. Domestic searches now go straight to the straight-line filter.
    const filterRes = provider === 'kakao'
      ? filterByStraightLine(origin, distanceInput, threshold, plan.travelMode || null, '국내는 구글 길찾기가 없어 직선거리로 걸렀습니다')
      : await filterByDistance(origin, distanceInput, threshold, plan.travelMode || null, noCache);
    counters.apiCalls += filterRes.meta?.apiCalls || 0;
    counters.cacheHits += filterRes.meta?.cacheHits || 0;
    distanceMethod = filterRes.fallback ? 'straight-line' : 'travel';
    distanceNote = filterRes.fallback ? (filterRes.fallbackError || filterRes.fallbackMessage || null) : null;

    const byId = new Map(deduped.map(p => [idOf(p), p]));
    // travelDistance means a real route distance everywhere downstream
    // ("실거리" labels); a straight-line pass reports plain distance instead.
    const straightLine = Boolean(filterRes.fallback);
    ordered = filterRes.places
      .map(fp => {
        const original = byId.get(fp.id);
        if (!original) return null;
        return straightLine
          ? { ...original, distance: fp.travelDistance }
          : { ...original, travelDistance: fp.travelDistance, travelDuration: fp.travelDuration, travelMode: fp.travelMode };
      })
      .filter(Boolean);
  } else if (strategy === 'route') {
    ordered = spreadAlongRoute(deduped, maxResults);
  } else {
    ordered = sortPlaces(deduped, 'distance');
  }

  const totalCount = strategy === 'route' ? deduped.length : ordered.length;
  let finalPlaces = ordered.slice(0, maxResults);

  // Time condition: connect the previously-dead parseTimeCondition() to real output
  let timeCondition = null;
  if (plan.timeCondition) {
    const text = typeof plan.timeCondition === 'string'
      ? plan.timeCondition
      : (plan.timeCondition.originalText || '');
    timeCondition = parseTimeCondition(text);
  }

  // Google enrichment: auto-triggers at >= 5 results unless explicitly disabled
  const shouldEnrich = plan.enrich === true || (plan.enrich !== false && finalPlaces.length >= AUTO_ENRICH_THRESHOLD);
  if (shouldEnrich) {
    for (const place of finalPlaces) {
      const fp = await findPlace(place.displayName, place.lat, place.lng, { noCache });
      trackCall(counters, fp.fromCache);
      if (!fp.success) continue;

      const details = await getPlaceDetails(fp.place_id, 'rating,user_ratings_total,photos,editorial_summary,opening_hours,reviews', { noCache });
      trackCall(counters, details.fromCache);
      if (!details.success) continue;

      if (details.rating !== undefined) place.rating = details.rating;
      if (details.review_count !== undefined) place.reviewCount = details.review_count;
      if (details.photos?.[0]?.url) place.photoUrl = details.photos[0].url;
      if (details.opening_hours?.open_now !== undefined) place.openNow = details.opening_hours.open_now;
      if (details.editorial_summary) place.editorialSummary = details.editorial_summary;

      detailsRaw.push({
        placeId: fp.place_id,
        name: details.name || place.displayName,
        rating: details.rating ?? null,
        reviews: details.reviews || []
      });
    }
  }

  const response = createAgentResponse({
    query: plan.query || '',
    provider,
    distanceMode: strategy === 'radius' ? null : strategy,
    distanceThreshold: strategy === 'point_travel' ? (plan.distanceThreshold || null) : null,
    travelMode: plan.travelMode || null,
    searchParams: {
      location: { name: plan.origin?.name || null, lat: origin.lat, lng: origin.lng },
      destination: destination ? { name: plan.destination?.name || null, lat: destination.lat, lng: destination.lng } : null,
      radius,
      keywords,
      categoryCode: plan.categoryCode || null,
      sort: 'accuracy'
    },
    timeCondition,
    meta: {
      apiCalls: counters.apiCalls,
      cacheHits: counters.cacheHits,
      strategyUsed: strategy,
      duplicatesRemoved: removedCount,
      enrichmentStatus: shouldEnrich ? 'complete' : 'none',
      ...(distanceMethod ? { distanceMethod, ...(distanceNote ? { distanceNote } : {}) } : {})
    }
  });

  response.places = finalPlaces;
  response.totalCount = totalCount;
  if (route) {
    response.route = route;
  }
  if (errors.length > 0) {
    response.meta.errors = errors;
  }
  if (shouldEnrich) {
    // Non-enumerable: invisible to JSON.stringify (stdout / session storage) but
    // still readable by the CLI's --out handler below to write details-raw.json.
    Object.defineProperty(response, '_detailsRaw', { value: detailsRaw, enumerable: false });
  }

  return response;
}

export { runSearch, planApiCalls };

// CLI — only run when executed directly (not imported)
import { fileURLToPath } from 'url';
import { resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  const argv = yargs(hideBin(process.argv))
    .option('plan', { describe: 'Search plan as a JSON string', type: 'string' })
    .option('file', { describe: 'Path to a JSON file containing the search plan', type: 'string' })
    .option('dry-run', { describe: 'Print the planned API calls without executing any of them', type: 'boolean', default: false })
    .option('no-cache', { describe: 'Bypass the file-based API cache for every step', type: 'boolean', default: false })
    .option('out', { describe: 'Path prefix to also write {prefix}-enriched.json (full AgentResponse) and, if Google enrichment ran, {prefix}-details-raw.json (Insight Agent input)', type: 'string' })
    .help()
    .argv;

  (async () => {
    try {
      let raw;
      if (argv.plan) {
        raw = argv.plan;
      } else if (argv.file) {
        raw = readFileSync(resolve(argv.file), 'utf-8');
      } else {
        raw = readFileSync(0, 'utf-8'); // stdin
      }

      const plan = JSON.parse(raw);

      if (argv.dryRun) {
        console.log(JSON.stringify({
          dryRun: true,
          query: plan.query || '',
          plannedCalls: planApiCalls(plan)
        }, null, 2));
        return;
      }

      const result = await runSearch(plan, argv.noCache);

      if (argv.out) {
        writeFileSync(`${argv.out}-enriched.json`, JSON.stringify(result, null, 2), 'utf-8');
        if (result._detailsRaw) {
          writeFileSync(`${argv.out}-details-raw.json`, JSON.stringify(result._detailsRaw, null, 2), 'utf-8');
        }
      }

      console.log(JSON.stringify(result, null, 2));
    } catch (error) {
      console.error(JSON.stringify({ success: false, error: error.message }, null, 2));
      process.exit(1);
    }
  })();
}
