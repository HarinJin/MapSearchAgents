#!/usr/bin/env node

/**
 * Google Routes API CLI Wrapper
 *
 * Usage:
 *   node scripts/google-routes.js route \
 *     --origin='{"lat":38.207,"lng":128.591}' \
 *     --destination='{"lat":37.278,"lng":127.046}' \
 *     --mode=DRIVE
 */

import 'dotenv/config';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import { fileURLToPath } from 'url';
import { resolve } from 'path';
import { getCached, setCached, TTL } from './utils/cache.js';

const API_KEY = process.env.GOOGLE_PLACES_API_KEY;
const ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';

// Check API key
function checkApiKey() {
  if (!API_KEY || API_KEY === 'your_google_places_api_key_here') {
    console.error(JSON.stringify({
      success: false,
      error: 'GOOGLE_PLACES_API_KEY is not set in .env file',
      help: 'Get your API key from https://console.cloud.google.com'
    }, null, 2));
    process.exit(1);
  }
}

/**
 * Decode Google's encoded polyline format into array of {lat, lng} objects.
 * Reference: https://developers.google.com/maps/documentation/utilities/polylinealgorithm
 */
function decodePolyline(encoded) {
  const coordinates = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    // Decode latitude
    let result = 0;
    let shift = 0;
    let b;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 32);
    const dlat = (result & 1) ? ~(result >> 1) : (result >> 1);
    lat += dlat;

    // Decode longitude
    result = 0;
    shift = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 32);
    const dlng = (result & 1) ? ~(result >> 1) : (result >> 1);
    lng += dlng;

    coordinates.push({
      lat: lat / 1e5,
      lng: lng / 1e5
    });
  }

  return coordinates;
}

// Compute route between two points
async function computeRoute(origin, destination, travelMode = 'DRIVE', opts = {}) {
  checkApiKey();

  const cacheParams = { origin, destination, travelMode, departureTime: opts.departureTime || null };

  if (!opts.noCache) {
    const cached = getCached('google-route', cacheParams);
    if (cached) {
      return { ...cached, fromCache: true, meta: { ...cached.meta, fromCache: true } };
    }
  }

  const body = {
    origin: {
      location: {
        latLng: {
          latitude: origin.lat,
          longitude: origin.lng
        }
      }
    },
    destination: {
      location: {
        latLng: {
          latitude: destination.lat,
          longitude: destination.lng
        }
      }
    },
    travelMode: travelMode,
    polylineEncoding: 'ENCODED_POLYLINE'
  };

  if (travelMode === 'TRANSIT' && opts.departureTime) {
    body.departureTime = opts.departureTime;
  }

  const fieldMask = travelMode === 'TRANSIT'
    ? [
        'routes.legs.steps.travelMode',
        'routes.legs.steps.polyline.encodedPolyline',
        'routes.legs.steps.transitDetails.stopDetails.departureStop',
        'routes.legs.steps.transitDetails.stopDetails.arrivalStop',
        'routes.legs.steps.transitDetails.transitLine',
        'routes.legs.steps.transitDetails.stopCount',
        'routes.distanceMeters',
        'routes.duration',
        'routes.polyline.encodedPolyline'
      ].join(',')
    : 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline';

  try {
    const response = await fetch(ROUTES_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': API_KEY,
        'X-Goog-FieldMask': fieldMask
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: data.error?.status || `HTTP ${response.status}`,
        message: data.error?.message || 'Unknown API error'
      };
    }

    if (!data.routes || data.routes.length === 0) {
      return {
        success: false,
        error: 'NO_ROUTES',
        message: 'No routes found between the specified origin and destination'
      };
    }

    const route = data.routes[0];

    // TRANSIT mode: parse step-level details
    let result;
    if (travelMode === 'TRANSIT') {
      result = parseTransitRoute(route);
    } else {
      const encodedPolyline = route.polyline?.encodedPolyline || '';
      const decodedPoints = encodedPolyline ? decodePolyline(encodedPolyline) : [];

      result = {
        success: true,
        distanceMeters: route.distanceMeters,
        duration: route.duration,
        encodedPolyline: encodedPolyline,
        decodedPoints: decodedPoints,
        meta: {
          travelMode: travelMode
        }
      };
    }

    if (!opts.noCache) {
      setCached('google-route', cacheParams, result, TTL.ROUTE);
    }

    return { ...result, fromCache: false };
  } catch (error) {
    return {
      success: false,
      error: 'Network error',
      message: error.message
    };
  }
}

/**
 * Parse TRANSIT route response into structured steps.
 */
function parseTransitRoute(route) {
  const durationStr = route.duration || '0s';
  const seconds = parseInt(durationStr.replace('s', ''), 10);
  const minutes = Math.round(seconds / 60);
  const durationFormatted = `${minutes}m`;

  const legs = route.legs || [];
  const steps = [];

  for (const leg of legs) {
    for (const step of (leg.steps || [])) {
      const encoded = step.polyline?.encodedPolyline || '';
      const polyline = encoded ? decodePolyline(encoded).map(p => [p.lat, p.lng]) : [];

      if (step.travelMode === 'WALK') {
        steps.push({ type: 'walk', polyline });
      } else if (step.travelMode === 'TRANSIT') {
        const td = step.transitDetails || {};
        const line = td.transitLine || {};
        const stopDetails = td.stopDetails || {};

        steps.push({
          type: 'rail',
          polyline,
          lineName: line.nameShort || line.name || '',
          lineColor: line.color || '#888888',
          departureStop: stopDetails.departureStop?.name || '',
          arrivalStop: stopDetails.arrivalStop?.name || '',
          departureLocation: stopDetails.departureStop?.location?.latLng
            ? [stopDetails.departureStop.location.latLng.latitude, stopDetails.departureStop.location.latLng.longitude]
            : null,
          arrivalLocation: stopDetails.arrivalStop?.location?.latLng
            ? [stopDetails.arrivalStop.location.latLng.latitude, stopDetails.arrivalStop.location.latLng.longitude]
            : null,
          stopCount: td.stopCount || 0
        });
      }
    }
  }

  return {
    success: true,
    distanceMeters: route.distanceMeters,
    duration: durationFormatted,
    steps,
    meta: { travelMode: 'TRANSIT' }
  };
}

export { computeRoute, decodePolyline };

// CLI — only run when executed directly (not imported)
const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === __filename) {
yargs(hideBin(process.argv))
  .command('route', 'Compute route between two points', (yargs) => {
    return yargs
      .option('origin', {
        describe: 'Origin as JSON string with lat/lng (e.g. \'{"lat":38.207,"lng":128.591}\')',
        type: 'string',
        demandOption: true
      })
      .option('destination', {
        describe: 'Destination as JSON string with lat/lng (e.g. \'{"lat":37.278,"lng":127.046}\')',
        type: 'string',
        demandOption: true
      })
      .option('mode', {
        describe: 'Travel mode: DRIVE, BICYCLE, WALK, TWO_WHEELER',
        type: 'string',
        default: 'DRIVE',
        choices: ['DRIVE', 'BICYCLE', 'WALK', 'TWO_WHEELER', 'TRANSIT']
      })
      .option('departure-time', {
        describe: 'Departure time as ISO 8601 string (e.g. 2026-03-09T09:00:00Z)',
        type: 'string',
      })
      .option('no-cache', {
        describe: 'Bypass the file-based API cache',
        type: 'boolean',
        default: false
      });
  }, async (argv) => {
    let origin, destination;

    try {
      origin = JSON.parse(argv.origin);
    } catch (e) {
      console.error(JSON.stringify({
        success: false,
        error: 'Invalid JSON for --origin',
        message: e.message
      }, null, 2));
      process.exit(1);
    }

    try {
      destination = JSON.parse(argv.destination);
    } catch (e) {
      console.error(JSON.stringify({
        success: false,
        error: 'Invalid JSON for --destination',
        message: e.message
      }, null, 2));
      process.exit(1);
    }

    const opts = { noCache: argv.noCache };
    if (argv.departureTime) {
      opts.departureTime = argv.departureTime;
    }
    const result = await computeRoute(origin, destination, argv.mode, opts);
    console.log(JSON.stringify(result, null, 2));
  })
  .demandCommand(1, 'You need to specify a command')
  .help()
  .argv;
}
