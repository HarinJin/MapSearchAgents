// ============================================================================
// MapSearchAgents — conversational front end
// Talks to POST /api/search with { message, session } and renders
// the AgentResponseSchema-shaped result as an inline conversation feed
// (answer cards + place cards) plus a synced Leaflet map.
// ============================================================================

const CATEGORY_COLORS = {
  FD6: '#EF4444', CE7: '#10B981', AT4: '#0EA5E9',
  CT1: '#8B5CF6', AD5: '#F59E0B', default: '#94A3B8'
};
const CATEGORY_NAMES = {
  FD6: '음식점', CE7: '카페', AT4: '관광명소', CT1: '문화시설', AD5: '숙박'
};

const STRATEGY_LABELS = {
  radius: '반경 검색',
  route: '경로 검색',
  point_travel: '거리 제한 검색'
};

const CONDITION_STATUS_LABELS = { met: '충족', partial: '부분 충족', unknown: '확인 필요', unmet: '불충족' };
const CONDITION_HINT_ICONS = [
  { test: /주차/, icon: '🅿️' },
  { test: /반려동물|강아지|애견|펫/, icon: '🐾' },
  { test: /아이|유모차|키즈/, icon: '👶' },
  { test: /흡연/, icon: '🚬' },
  { test: /와이파이|wifi/i, icon: '📶' },
  { test: /콜키지/, icon: '🍷' },
  { test: /예약/, icon: '📅' }
];

// Per-place condition evidence (docs/ux-evidence-modules.md §4) — glyph/label
// vocabulary for answer.placeEvidence items rendered on each mini-card.
const EVIDENCE_STATUS_GLYPH = { met: '✓', likely: '~', unknown: '?', unmet: '✗' };
const EVIDENCE_SOURCE_LABEL = { api: 'API', review: '리뷰', inference: '추정' };
const EVIDENCE_VISIBLE_COUNT = 4;

// Distribution strip (docs/ux-evidence-modules.md §2) — rating/priceLevel are
// google-only fields, so every helper below no-ops for provider=kakao cards.
const PRICE_LEVEL_INFO = {
  PRICE_LEVEL_FREE: { tier: 1, label: '저렴' },
  PRICE_LEVEL_INEXPENSIVE: { tier: 1, label: '저렴' },
  PRICE_LEVEL_MODERATE: { tier: 2, label: '보통' },
  PRICE_LEVEL_EXPENSIVE: { tier: 3, label: '비쌈' },
  PRICE_LEVEL_VERY_EXPENSIVE: { tier: 4, label: '매우 비쌈' }
};
// Japan's rough lat/lng bounding box — the only region signal available
// client-side (searchParams carries no region code), per spec §2.3.
const JAPAN_BOUNDS = { latMin: 24, latMax: 46, lngMin: 122, lngMax: 154 };

const MAP_MAX_ZOOM = 19;
const FIT_MAX_ZOOM = 17;
const FOCUS_MAX_ZOOM = 17;
const FOCUS_MIN_ZOOM = 15;
const CLUSTER_THRESHOLD_M = 20;

const State = {
  sessionId: localStorage.getItem('mapSearchSessionId') || null,
  places: [],
  route: null
};

// Tracks the mini-grid belonging to the most recent search/refine turn, so
// that a fresh search can visually retire the previous one (its places are
// no longer on the map once clearMap() runs).
let liveGridEl = null;

// The rendering context (conditions/notes/anchor/route) behind the current liveGridEl's
// cards — kept so the sort-toggle can re-render that grid without re-fetching anything.
let liveCardContext = null;

function escapeHtml(value) {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Only allow http(s) links; block javascript:/vbscript:/etc, then escape for attribute use. */
function safeUrl(value) {
  if (!value) return '';
  const url = String(value).trim();
  if (!/^https?:\/\//i.test(url)) return '';
  return escapeHtml(url);
}

function cssEscape(value) {
  return window.CSS && CSS.escape ? CSS.escape(String(value)) : String(value);
}

function formatDistance(meters) {
  if (meters == null) return null;
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${Math.round(meters)}m`;
}

function getCatColor(code) { return CATEGORY_COLORS[code] || CATEGORY_COLORS.default; }
function getCatName(code) { return CATEGORY_NAMES[code] || code || '기타'; }
function isMobile() { return window.matchMedia('(max-width: 860px)').matches; }

/**
 * Some upstream normalizers can return place.id === null (seen with Kakao
 * results). Every marker/card in this file is keyed by place.id, so a null
 * id would collapse every place onto the same key. Derive a stable
 * client-side id from placeUrl (unique per place) or coordinates as a
 * fallback, without touching the server-side data pipeline.
 */
function ensureStableIds(places) {
  return places.map((p, i) => ({
    ...p,
    id: p.id != null ? String(p.id) : (p.placeUrl || `${p.lat}_${p.lng}_${i}`)
  }));
}

/** Reads the server's optional answer contract from either response shape. */
function getAnswer(payload) {
  return (payload && payload.response && payload.response.meta && payload.response.meta.answer)
    || (payload && payload.meta && payload.meta.answer)
    || null;
}

// ----------------------------------------------------------------------------
// Marker declustering — places sharing (near-)identical coordinates get
// spread into a small ring so none of them are hidden underneath another.
// ----------------------------------------------------------------------------
function haversineMeters(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** North-of-(lat,lng) point at distanceMeters — used to place the radius-ring edge label. */
function northPoint(lat, lng, distanceMeters) {
  return { lat: lat + distanceMeters / 111320, lng };
}

// ----------------------------------------------------------------------------
// Point-to-route geometry — powers the "경로 이탈 거리" badge/sort/hover line.
// Segments are projected to a local flat (equirectangular) plane to find the
// closest point cheaply, then the reported distance is re-measured with
// haversineMeters so the number itself stays geodesically accurate.
// ----------------------------------------------------------------------------
function projectToMeters(point, refLat) {
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((refLat * Math.PI) / 180);
  return { x: point.lng * mPerDegLng, y: point.lat * mPerDegLat };
}

function unprojectFromMeters(xy, refLat) {
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((refLat * Math.PI) / 180);
  return { lat: xy.y / mPerDegLat, lng: xy.x / mPerDegLng };
}

function closestPointOnSegment(p, a, b) {
  const refLat = (a.lat + b.lat) / 2;
  const P = projectToMeters(p, refLat);
  const A = projectToMeters(a, refLat);
  const B = projectToMeters(b, refLat);
  const abx = B.x - A.x, aby = B.y - A.y;
  const lenSq = abx * abx + aby * aby;
  let t = lenSq > 0 ? ((P.x - A.x) * abx + (P.y - A.y) * aby) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const { lat, lng } = unprojectFromMeters({ x: A.x + t * abx, y: A.y + t * aby }, refLat);
  return { lat, lng };
}

/** Shortest distance (meters) from a point to a polyline, plus the closest point on it. */
function nearestPointOnPolyline(point, decodedPoints) {
  if (!decodedPoints || decodedPoints.length < 2) return null;
  let best = null;
  for (let i = 0; i < decodedPoints.length - 1; i++) {
    const closest = closestPointOnSegment(point, decodedPoints[i], decodedPoints[i + 1]);
    const distanceMeters = haversineMeters(point, closest);
    if (!best || distanceMeters < best.distanceMeters) best = { ...closest, distanceMeters };
  }
  return best;
}

/** Attaches _deviationM (straight-line distance to the route polyline) to each place, client-side only. */
function attachRouteDeviation(places, route) {
  if (!route || !route.decodedPoints || route.decodedPoints.length < 2) return places;
  return places.map((p) => {
    if (p.lat == null || p.lng == null) return p;
    const nearest = nearestPointOnPolyline(p, route.decodedPoints);
    return nearest ? { ...p, _deviationM: nearest.distanceMeters } : p;
  });
}

function clusterByProximity(points, thresholdMeters) {
  const used = new Set();
  const clusters = [];
  points.forEach((p, i) => {
    if (used.has(p.id)) return;
    const cluster = [p];
    used.add(p.id);
    points.forEach((q, j) => {
      if (i === j || used.has(q.id)) return;
      if (haversineMeters(p, q) <= thresholdMeters) {
        cluster.push(q);
        used.add(q.id);
      }
    });
    clusters.push(cluster);
  });
  return clusters;
}

/** Returns { [placeId]: { lat, lng, clusterSize, clusterMembers } } — offset lat/lng for rendering. */
function computeMarkerPositions(places) {
  const points = places.filter((p) => p.lat != null && p.lng != null);
  const clusters = clusterByProximity(points, CLUSTER_THRESHOLD_M);
  const positions = {};
  clusters.forEach((cluster) => {
    if (cluster.length === 1) {
      const p = cluster[0];
      positions[p.id] = { lat: p.lat, lng: p.lng, clusterSize: 1, clusterMembers: cluster };
      return;
    }
    const lat0 = cluster.reduce((sum, p) => sum + p.lat, 0) / cluster.length;
    const lng0 = cluster.reduce((sum, p) => sum + p.lng, 0) / cluster.length;
    const ringRadius = 15 + cluster.length * 3;
    cluster.forEach((p, idx) => {
      const angle = (2 * Math.PI * idx) / cluster.length - Math.PI / 2;
      const dLat = (ringRadius * Math.cos(angle)) / 111320;
      const dLng = (ringRadius * Math.sin(angle)) / (111320 * Math.cos((lat0 * Math.PI) / 180));
      positions[p.id] = { lat: lat0 + dLat, lng: lng0 + dLng, clusterSize: cluster.length, clusterMembers: cluster };
    });
  });
  return positions;
}

// ----------------------------------------------------------------------------
// Map
// ----------------------------------------------------------------------------
let mapInstance = null;
const markers = {};
let routeLine = null;
let searchRadiusCircle = null;
let anchorMarker = null;
let anchorLocked = false;
let radiusLabelMarker = null;
let routeEndpointMarkers = [];
let hoverDeviationLine = null;
let hoverDeviationLabel = null;

function initMap() {
  mapInstance = L.map('map', { minZoom: 3, maxZoom: MAP_MAX_ZOOM }).setView([37.5665, 126.9780], 12);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: MAP_MAX_ZOOM,
    attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
  }).addTo(mapInstance);
}

function clearMap() {
  Object.values(markers).forEach((m) => mapInstance.removeLayer(m));
  Object.keys(markers).forEach((k) => delete markers[k]);
  if (routeLine) {
    mapInstance.removeLayer(routeLine);
    routeLine = null;
  }
  if (searchRadiusCircle) {
    mapInstance.removeLayer(searchRadiusCircle);
    searchRadiusCircle = null;
  }
  if (anchorMarker) {
    mapInstance.removeLayer(anchorMarker);
    anchorMarker = null;
  }
  if (radiusLabelMarker) {
    mapInstance.removeLayer(radiusLabelMarker);
    radiusLabelMarker = null;
  }
  routeEndpointMarkers.forEach((m) => mapInstance.removeLayer(m));
  routeEndpointMarkers = [];
  anchorLocked = false;
  clearHoverDeviation();
}

/** Toggles the search-radius ring's visual weight — used by the anchor's hover/click emphasis. */
function setRadiusHighlight(active) {
  if (!searchRadiusCircle) return;
  searchRadiusCircle.setStyle(
    active
      ? { weight: 2.5, opacity: 0.75, fillOpacity: 0.14 }
      : { weight: 1, opacity: 0.35, fillOpacity: 0.05 }
  );
}

function clearHoverDeviation() {
  if (hoverDeviationLine) {
    mapInstance.removeLayer(hoverDeviationLine);
    hoverDeviationLine = null;
  }
  if (hoverDeviationLabel) {
    mapInstance.removeLayer(hoverDeviationLabel);
    hoverDeviationLabel = null;
  }
}

/** Dashed place→route line + distance label while a card/marker is hovered (route searches only). */
function showHoverDeviation(place) {
  if (!State.route || place.lat == null || place.lng == null) return;
  const nearest = nearestPointOnPolyline(place, State.route.decodedPoints);
  if (!nearest) return;
  hoverDeviationLine = L.polyline(
    [[place.lat, place.lng], [nearest.lat, nearest.lng]],
    { color: '#4F46E5', weight: 2, dashArray: '4 5', opacity: 0.85 }
  ).addTo(mapInstance);
  const labelIcon = L.divIcon({
    className: '',
    html: `<div class="deviation-label">${formatDistance(nearest.distanceMeters)}</div>`,
    iconSize: [0, 0]
  });
  hoverDeviationLabel = L.marker(
    [(place.lat + nearest.lat) / 2, (place.lng + nearest.lng) / 2],
    { icon: labelIcon, interactive: false }
  ).addTo(mapInstance);
}

function createPopupHtml(place) {
  let meta = '';
  if (place.rating != null) meta += `<span style="color:#B45309;font-weight:700">⭐ ${escapeHtml(place.rating)}</span> `;
  if (place.reviewCount != null) meta += `(${Number(place.reviewCount).toLocaleString()}) `;
  if (place.openNow === true) meta += `<span style="color:#059669">🟢 영업중</span> `;
  else if (place.openNow === false) meta += `<span style="color:#DC2626">🔴 영업종료</span> `;
  if (place.distance) meta += `<span style="color:#94A3B8">${formatDistance(place.distance)}</span>`;

  return `
    <div class="popup-name">${escapeHtml(place.displayName)}</div>
    <div class="popup-category">${escapeHtml(place.detailCategory || place.categoryGroupName || '')}</div>
    ${meta ? `<div class="popup-meta">${meta}</div>` : ''}
    <a href="${safeUrl(place.placeUrl)}" target="_blank" rel="noopener" class="popup-link">
      ${place.provider === 'google' ? 'Google Maps' : '카카오맵'}에서 보기
    </a>
  `;
}

function createClusterPopupHtml(members) {
  const rows = members
    .map((m) => {
      const idx = State.places.findIndex((p) => p.id === m.id);
      const label = idx > -1 ? `${idx + 1}. ` : '';
      return `<button type="button" class="cluster-popup-item" data-id="${escapeHtml(m.id)}">${label}${escapeHtml(m.displayName)}</button>`;
    })
    .join('');
  return `<div class="cluster-popup-title">이 위치에 ${members.length}개 장소가 모여 있어요</div>${rows}`;
}

function bindClusterPopupButtons(popup) {
  const el = popup.getElement();
  if (!el) return;
  el.querySelectorAll('.cluster-popup-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      mapInstance.closePopup();
      selectPlace(id, 'popup');
    });
  });
}

function renderPlaceMarkers(places) {
  const positions = computeMarkerPositions(places);
  places.forEach((place, index) => {
    if (place.lat == null || place.lng == null) return;
    const pos = positions[place.id] || { lat: place.lat, lng: place.lng, clusterSize: 1, clusterMembers: [place] };
    const color = getCatColor(place.categoryCode);
    const icon = L.divIcon({
      className: '',
      html: `<div class="custom-marker-icon" style="background:${color};--marker-color:${color}">${index + 1}</div>`,
      iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -15]
    });
    const marker = L.marker([pos.lat, pos.lng], { icon }).addTo(mapInstance);
    const popupHtml = pos.clusterSize > 1 ? createClusterPopupHtml(pos.clusterMembers) : createPopupHtml(place);
    marker.bindPopup(popupHtml, { maxWidth: 260 });
    marker.bindTooltip(escapeHtml(place.displayName), { direction: 'top', offset: [0, -16], className: 'marker-name-tooltip' });
    marker.on('popupopen', (e) => bindClusterPopupButtons(e.popup));
    marker.on('click', () => selectPlace(place.id, 'map'));
    marker.on('mouseover', () => setHoverState(place.id, true));
    marker.on('mouseout', () => setHoverState(place.id, false));
    markers[place.id] = marker;
  });
}

/**
 * The ring around the search's reference point. Skipped for route strategy — there the
 * "radius" is just the per-sample-point keyword search radius along the route, not a
 * meaningful search area around the origin, and drawing it only muddies the route/endpoint
 * markers that already communicate where the search actually happened.
 */
function renderSearchRadius(searchParams, strategyUsed) {
  const loc = searchParams && searchParams.location;
  const radius = searchParams && searchParams.radius;
  if (!loc || loc.lat == null || loc.lng == null || !radius || strategyUsed === 'route') return;
  searchRadiusCircle = L.circle([loc.lat, loc.lng], {
    radius,
    color: '#0EA5E9',
    weight: 1,
    opacity: 0.35,
    fillColor: '#0EA5E9',
    fillOpacity: 0.05,
    dashArray: '4 5'
  }).addTo(mapInstance);
}

/**
 * Anchor pin for the "어디 주변" reference point (radius/point_travel searches only —
 * route searches get their own origin/destination markers instead). Always shows its
 * name and, when a radius is set, a "반경 Nkm" label pinned to the ring's north edge.
 * Hover previews the radius-ring emphasis; click locks it until clicked again.
 */
function renderAnchor(searchParams, strategyUsed) {
  const loc = searchParams && searchParams.location;
  if (!loc || loc.lat == null || loc.lng == null || strategyUsed === 'route') return;

  const icon = L.divIcon({
    className: '',
    html: `<div class="anchor-pin"><svg width="30" height="38" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M15 0C6.7 0 0 6.6 0 14.8 0 25 15 38 15 38S30 25 30 14.8C30 6.6 23.3 0 15 0Z" fill="#0369A1" stroke="#fff" stroke-width="2"/>
      <text x="15" y="19.5" text-anchor="middle" font-size="13" fill="#fff">★</text>
    </svg></div>`,
    iconSize: [30, 38],
    iconAnchor: [15, 38]
  });
  anchorMarker = L.marker([loc.lat, loc.lng], { icon, zIndexOffset: 1000 }).addTo(mapInstance);
  anchorMarker
    .bindTooltip(`📍 ${escapeHtml(loc.name || '검색 기준점')}`, {
      permanent: true, direction: 'top', offset: [0, -36], className: 'anchor-label'
    })
    .openTooltip();
  anchorMarker.on('mouseover', () => setRadiusHighlight(true));
  anchorMarker.on('mouseout', () => { if (!anchorLocked) setRadiusHighlight(false); });
  anchorMarker.on('click', () => {
    anchorLocked = !anchorLocked;
    setRadiusHighlight(anchorLocked);
  });

  const radius = searchParams.radius;
  if (radius) {
    const edge = northPoint(loc.lat, loc.lng, radius);
    const radiusLabel = radius >= 1000 ? `${(radius / 1000).toFixed(1)}km` : `${Math.round(radius)}m`;
    const labelIcon = L.divIcon({ className: '', html: `<div class="radius-edge-label">반경 ${radiusLabel}</div>`, iconSize: [0, 0] });
    radiusLabelMarker = L.marker([edge.lat, edge.lng], { icon: labelIcon, interactive: false }).addTo(mapInstance);
  }
}

function routeEndpointIcon(kind) {
  const color = kind === 'start' ? '#059669' : '#DC2626';
  const glyph = kind === 'start' ? '▶' : '■';
  return L.divIcon({
    className: '',
    html: `<div class="route-endpoint-icon ${kind}" style="background:${color}">${glyph}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });
}

function renderRoute(route) {
  if (!route || !route.decodedPoints || !route.decodedPoints.length) return;
  const coords = route.decodedPoints.map((p) => [p.lat, p.lng]);
  routeLine = L.polyline(coords, { color: '#4F46E5', weight: 4, opacity: 0.7 }).addTo(mapInstance);

  if (route.origin && route.origin.lat != null) {
    const m = L.marker([route.origin.lat, route.origin.lng], { icon: routeEndpointIcon('start'), zIndexOffset: 900 }).addTo(mapInstance);
    m.bindTooltip(`🟢 출발: ${escapeHtml(route.origin.name || '출발지')}`, {
      permanent: true, direction: 'right', offset: [10, 0], className: 'route-endpoint-label start'
    }).openTooltip();
    routeEndpointMarkers.push(m);
  }
  if (route.destination && route.destination.lat != null) {
    const m = L.marker([route.destination.lat, route.destination.lng], { icon: routeEndpointIcon('end'), zIndexOffset: 900 }).addTo(mapInstance);
    m.bindTooltip(`🔴 도착: ${escapeHtml(route.destination.name || '도착지')}`, {
      permanent: true, direction: 'right', offset: [10, 0], className: 'route-endpoint-label end'
    }).openTooltip();
    routeEndpointMarkers.push(m);
  }
}

/** Fits the map to place markers + route points + the anchor (and its radius ring), clamped so tight clusters don't over-zoom. */
function fitMapToContent(places, route, searchParams, strategyUsed) {
  const pts = [];
  places.forEach((p) => { if (p.lat != null && p.lng != null) pts.push([p.lat, p.lng]); });
  if (route && route.decodedPoints) route.decodedPoints.forEach((p) => pts.push([p.lat, p.lng]));
  const anchor = searchParams && searchParams.location;
  const hasAnchor = Boolean(anchor && anchor.lat != null && strategyUsed !== 'route');
  if (hasAnchor) {
    pts.push([anchor.lat, anchor.lng]);
    // Include the radius ring's extent so the ring + its edge label aren't clipped at the initial zoom.
    const radius = searchParams.radius;
    if (radius) {
      pts.push([anchor.lat + radius / 111320, anchor.lng]);
      pts.push([anchor.lat - radius / 111320, anchor.lng]);
      const dLng = radius / (111320 * Math.cos((anchor.lat * Math.PI) / 180));
      pts.push([anchor.lat, anchor.lng + dLng]);
      pts.push([anchor.lat, anchor.lng - dLng]);
    }
  }
  if (!pts.length) return;
  if (pts.length === 1) {
    mapInstance.setView(pts[0], 15);
    return;
  }
  // Extra top padding when a permanent anchor/endpoint label sits above its pin, so it isn't clipped.
  const extraTop = hasAnchor || route ? 34 : 0;
  mapInstance.fitBounds(pts, {
    paddingTopLeft: [56, 56 + extraTop],
    paddingBottomRight: [56, 56],
    maxZoom: FIT_MAX_ZOOM
  });
}

function renderMap(response) {
  clearMap();
  const places = response.places || [];
  const strategyUsed = response.meta && response.meta.strategyUsed;
  renderSearchRadius(response.searchParams, strategyUsed);
  renderAnchor(response.searchParams, strategyUsed);
  renderPlaceMarkers(places);
  if (response.route) renderRoute(response.route);
  fitMapToContent(places, response.route, response.searchParams, strategyUsed);
}

function highlightMarkerSelected(placeId) {
  Object.entries(markers).forEach(([id, marker]) => {
    const el = marker.getElement();
    if (!el) return;
    const icon = el.querySelector('.custom-marker-icon');
    if (icon) icon.classList.toggle('selected', id === String(placeId));
  });
}

/** Bidirectional card <-> marker hover sync, plus the route-deviation dashed-line preview. */
function setHoverState(placeId, isHover) {
  document.querySelectorAll(`.mini-card[data-id="${cssEscape(placeId)}"]`).forEach((c) => c.classList.toggle('hovered', isHover));
  const marker = markers[placeId];
  if (marker) {
    const el = marker.getElement();
    const icon = el && el.querySelector('.custom-marker-icon');
    if (icon) icon.classList.toggle('hovered', isHover);
  }

  if (isHover && State.route) {
    const place = State.places.find((p) => String(p.id) === String(placeId));
    if (place) showHoverDeviation(place);
  } else {
    clearHoverDeviation();
  }
}

function selectPlace(placeId, source) {
  document.querySelectorAll('.mini-card').forEach((c) => c.classList.toggle('active', String(c.dataset.id) === String(placeId)));
  highlightMarkerSelected(placeId);

  if (source === 'card' && isMobile()) switchPanel('map');

  const marker = markers[placeId];
  if (!marker) return;
  if (source !== 'map') {
    const zoom = Math.min(FOCUS_MAX_ZOOM, Math.max(mapInstance.getZoom(), FOCUS_MIN_ZOOM));
    mapInstance.setView(marker.getLatLng(), zoom, { animate: true });
  }
  if (source !== 'popup') marker.openPopup();
}

// ----------------------------------------------------------------------------
// Mobile panel switcher
// ----------------------------------------------------------------------------
function switchPanel(panel) {
  const workspace = document.getElementById('workspace');
  workspace.dataset.active = panel;
  document.querySelectorAll('.mobile-tab').forEach((btn) => {
    const active = btn.dataset.panel === panel;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  if (panel === 'map' && mapInstance) {
    mapInstance.invalidateSize();
    requestAnimationFrame(() => mapInstance.invalidateSize());
  }
}

// ----------------------------------------------------------------------------
// Module 1 — distribution strip (docs/ux-evidence-modules.md §2). Pure
// client-side derivation from the current response's places — no server
// round-trip, no mutation of place objects (positions are computed at
// render time from the shared min/max context below).
// ----------------------------------------------------------------------------
function isJapanCoord(lat, lng) {
  if (lat == null || lng == null) return false;
  return lat >= JAPAN_BOUNDS.latMin && lat <= JAPAN_BOUNDS.latMax && lng >= JAPAN_BOUNDS.lngMin && lng <= JAPAN_BOUNDS.lngMax;
}

/** ¥ inside Japan's bounding box, $ elsewhere — region isn't in searchParams so this is the only signal available (spec §2.3). */
function currencySymbolFor(place) {
  return isJapanCoord(place.lat, place.lng) ? '¥' : '$';
}

function formatCompactNumber(n) {
  if (n == null) return '';
  if (n >= 10000) return `${(n / 10000).toFixed(1)}만`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}천`;
  return String(n);
}

function median(sortedValues) {
  const n = sortedValues.length;
  const mid = Math.floor(n / 2);
  return n % 2 ? sortedValues[mid] : (sortedValues[mid - 1] + sortedValues[mid]) / 2;
}

/** "이 결과 N곳 중 상위/중간/하위권" qualifier for the strip's aria-label — text, not just position, per spec §2.5 accessibility note. */
function distributionQualifier(pct) {
  if (pct >= 66) return '상위권';
  if (pct <= 33) return '하위권';
  return '중간권';
}

/**
 * Sample too small -> distribution is meaningless, so each axis (rating,
 * reviewCount) independently returns null below n=4 and the caller hides
 * that strip while still showing the place's raw value (spec §2.3/§2.7).
 */
function computeDistributionContext(places) {
  const rated = places.filter((p) => p.provider === 'google' && p.rating != null);
  const counted = places.filter((p) => p.provider === 'google' && p.reviewCount != null);
  const ctx = { rating: null, count: null };

  if (rated.length >= 4) {
    const values = rated.map((p) => p.rating);
    const sorted = values.slice().sort((a, b) => a - b);
    ctx.rating = { rMin: sorted[0], rMax: sorted[sorted.length - 1], rMedian: median(sorted), n: rated.length };
  }

  if (counted.length >= 4) {
    const logs = counted.map((p) => Math.log10(Math.max(1, p.reviewCount)));
    ctx.count = {
      cMin: Math.min(...logs),
      cMax: Math.max(...logs),
      cMaxRaw: Math.max(...counted.map((p) => p.reviewCount)),
      n: counted.length
    };
  }

  return ctx;
}

// Japan ratings run cold (§2.4 / slang-travel-jp.md) — these ticks are an
// overlay on top of the raw min–max track, never a recalculation of rating.
function buildJapanRatingTicksHtml(rMin, rMax) {
  if (rMax === rMin) return '';
  return [{ value: 3.5, label: '3.5준수' }, { value: 4.0, label: '4.0우수(일본기준)' }]
    .filter((m) => m.value >= rMin && m.value <= rMax)
    .map((m) => {
      const pct = ((m.value - rMin) / (rMax - rMin)) * 100;
      return `<span class="dist-jp-tick" style="left:${pct}%" title="${escapeHtml(m.label)}"></span>`;
    })
    .join('');
}

function buildPriceBadgeHtml(place) {
  const info = PRICE_LEVEL_INFO[place.priceLevel];
  if (!info) return '';
  const symbol = currencySymbolFor(place).repeat(info.tier);
  return `<span class="dist-price price-tier-${info.tier}">💴 ${escapeHtml(info.label)} (${escapeHtml(symbol)})</span>`;
}

/** Rating track + review-count bar + price badge for one card — each piece independently omitted when its data/sample is missing. */
function buildDistributionStripHtml(place, distContext) {
  if (!distContext || place.provider !== 'google') return '';
  const rows = [];

  if (distContext.rating && place.rating != null) {
    const { rMin, rMax, rMedian, n } = distContext.rating;
    const pct = rMax === rMin ? 50 : ((place.rating - rMin) / (rMax - rMin)) * 100;
    const medianPct = rMax === rMin ? 50 : ((rMedian - rMin) / (rMax - rMin)) * 100;
    const isJapan = isJapanCoord(place.lat, place.lng);
    const jpBadge = isJapan && place.rating >= 4.0 ? '<span class="dist-jp-badge">일본 기준 우수</span>' : '';
    rows.push(`
      <div class="dist-strip dist-rating" role="img" aria-label="평점 ${escapeHtml(place.rating)}, 이 결과 ${n}곳 중 ${distributionQualifier(pct)}">
        <span class="dist-label">평점</span>
        <span class="dist-track">
          <span class="dist-median" style="left:${medianPct}%"></span>
          ${isJapan ? buildJapanRatingTicksHtml(rMin, rMax) : ''}
          <span class="dist-marker" style="left:${pct}%"></span>
        </span>
        <span class="dist-range">이 결과 ${n}곳 중</span>
        ${jpBadge}
      </div>
    `);
  }

  if (distContext.count && place.reviewCount != null) {
    const { cMin, cMax, cMaxRaw, n } = distContext.count;
    const lv = Math.log10(Math.max(1, place.reviewCount));
    const pct = cMax === cMin ? 50 : ((lv - cMin) / (cMax - cMin)) * 100;
    rows.push(`
      <div class="dist-strip dist-count" role="img" aria-label="리뷰 ${Number(place.reviewCount).toLocaleString()}개, 이 결과 ${n}곳 중 ${distributionQualifier(pct)}">
        <span class="dist-label">리뷰</span>
        <span class="dist-bar-track"><span class="dist-bar-fill" style="width:${pct}%"></span></span>
        <span class="dist-count-text">${formatCompactNumber(place.reviewCount)} (최다 ${formatCompactNumber(cMaxRaw)})</span>
      </div>
    `);
  }

  const priceHtml = buildPriceBadgeHtml(place);
  if (priceHtml) rows.push(priceHtml);

  return rows.length ? `<div class="dist-strip-group">${rows.join('')}</div>` : '';
}

/** Grid-header summary line ("¥ 5곳 · ¥¥ 7곳") — only ever built from google places that actually carry a priceLevel. */
function buildPriceDistributionSummaryHtml(places) {
  const priced = places.filter((p) => p.provider === 'google' && PRICE_LEVEL_INFO[p.priceLevel]);
  if (!priced.length) return '';
  const symbol = currencySymbolFor(priced[0]);
  const text = [1, 2, 3, 4]
    .map((tier) => ({ tier, count: priced.filter((p) => PRICE_LEVEL_INFO[p.priceLevel].tier === tier).length }))
    .filter((t) => t.count > 0)
    .map((t) => `${symbol.repeat(t.tier)} ${t.count}곳`)
    .join(' · ');
  return text ? `<div class="mini-grid-price-summary">${escapeHtml(text)}</div>` : '';
}

// ----------------------------------------------------------------------------
// Module 3 — per-place condition-evidence badges (docs/ux-evidence-modules.md
// §4). The server sends answer.placeEvidence keyed by conditionId, and
// answer.conditions items now carry that same id (see server.mjs
// attachConditionIds) so buildConditionLabelMap can map id->label directly.
// Older cached/replayed responses may lack the id field entirely, so this
// falls back to the previous order-heuristic (zip placeEvidence's first-seen
// conditionId order against answer.conditions by position) in that case.
// ----------------------------------------------------------------------------
function prettifyConditionId(id) {
  return String(id || '').replace(/-/g, ' ');
}

function buildConditionLabelMap(answer) {
  const labels = (answer && answer.conditions) || [];
  const map = new Map();

  if (labels.some((c) => c && c.id)) {
    labels.forEach((c) => {
      if (c && c.id && c.label) map.set(c.id, c.label);
    });
    return map;
  }

  // Legacy fallback — no ids on answer.conditions, reconstruct by order.
  const orderedIds = [];
  const seen = new Set();
  ((answer && answer.placeEvidence) || []).forEach((pe) => {
    (pe.items || []).forEach((item) => {
      if (item && item.conditionId && !seen.has(item.conditionId)) {
        seen.add(item.conditionId);
        orderedIds.push(item.conditionId);
      }
    });
  });
  orderedIds.forEach((id, i) => {
    if (labels[i] && labels[i].label) map.set(id, labels[i].label);
  });
  return map;
}

/** met/unmet surface first (the decisive statuses), likely/unknown fold behind "+N개 조건 보기". */
function prioritizeEvidenceItems(items) {
  const rank = { met: 0, unmet: 0, likely: 1, unknown: 2 };
  return items.slice().sort((a, b) => (rank[a.status] ?? 3) - (rank[b.status] ?? 3));
}

/** Distance evidence reads as map-derived ("420m"/"1.2km") even though `source` is generically "api" — tag it (지도) rather than (API). Uses the server-provided `kind` (see server.mjs buildPlaceEvidence) when present; falls back to guessing from the evidence text shape for older responses without it. */
function sourceTagFor(item) {
  if (item.kind) return item.kind === 'distance' ? '지도' : (EVIDENCE_SOURCE_LABEL[item.source] || '추정');
  if (item.source === 'api' && /\d+(\.\d+)?\s*(m|km)$/.test(String(item.evidence || '').trim())) return '지도';
  return EVIDENCE_SOURCE_LABEL[item.source] || '추정';
}

function buildEvidenceBadgesHtml(place, evidenceMap, conditionLabelMap) {
  const items = evidenceMap && evidenceMap.get(place.id);
  if (!items || !items.length) return '';

  const ordered = prioritizeEvidenceItems(items);
  const visible = ordered.slice(0, EVIDENCE_VISIBLE_COUNT);
  const hidden = ordered.slice(EVIDENCE_VISIBLE_COUNT);

  const badgeHtml = (item, hiddenClass) => {
    const status = EVIDENCE_STATUS_GLYPH[item.status] ? item.status : 'unknown';
    const label = (conditionLabelMap && conditionLabelMap.get(item.conditionId)) || prettifyConditionId(item.conditionId);
    const sourceTag = sourceTagFor(item);
    const title = `${label}: ${item.evidence || '확인 불가'} (${sourceTag})`;
    return `<span class="evidence-badge ${status}${hiddenClass ? ' evidence-hidden' : ''}" title="${escapeHtml(title)}">
      <span class="ev-glyph">${EVIDENCE_STATUS_GLYPH[status]}</span>
      <span class="ev-label">${escapeHtml(label)}</span>
      <span class="ev-evidence">${escapeHtml(item.evidence || '확인 불가')}</span>
      <span class="ev-source">${escapeHtml(sourceTag)}</span>
    </span>`;
  };

  const html = visible.map((i) => badgeHtml(i, false)).join('') + hidden.map((i) => badgeHtml(i, true)).join('');
  const moreBtn = hidden.length ? `<button type="button" class="evidence-more" data-more-count="${hidden.length}">+${hidden.length}개 조건 보기</button>` : '';
  return `<div class="evidence-row">${html}${moreBtn}</div>`;
}

// ----------------------------------------------------------------------------
// Place cards (rendered inline inside the conversation feed)
// ----------------------------------------------------------------------------
function buildConditionHints(hasNote, conditions, providerLabel) {
  if (hasNote || !conditions || !conditions.length) return '';
  const unresolved = conditions.filter((c) => c.status === 'unknown' || c.status === 'partial').slice(0, 2);
  return unresolved
    .map((c) => {
      const match = CONDITION_HINT_ICONS.find((h) => h.test.test(c.label || ''));
      const icon = match ? match.icon : 'ℹ️';
      return `<div class="mini-hint">${icon} ${escapeHtml(c.label)} 정보는 ${escapeHtml(providerLabel)}에서 확인</div>`;
    })
    .join('');
}

function renderMiniCardHtml(place, displayIndex, note, conditions, providerLabel, cardCtx = {}) {
  const { anchorName, hasRoute, distContext, evidenceMap, conditionLabelMap } = cardCtx;
  const color = getCatColor(place.categoryCode);

  const ratingHtml = place.rating != null
    ? `<span class="mini-rating">⭐ ${escapeHtml(place.rating)}${place.reviewCount != null ? ` (${Number(place.reviewCount).toLocaleString()})` : ''}</span>`
    : `<span class="mini-rating none">평점 정보 없음${place.provider === 'kakao' ? ' (카카오)' : ''}</span>`;

  let openHtml = '';
  if (place.openNow === true) openHtml = `<span class="mini-open open">🟢 영업중</span>`;
  else if (place.openNow === false) openHtml = `<span class="mini-open closed">🔴 영업종료</span>`;

  // Anchor-relative distance — makes it explicit that "150m" is measured from the search's reference point.
  let distanceHtml = '';
  if (place.travelDistance != null) {
    const label = anchorName ? `📍 ${escapeHtml(anchorName)}에서 실거리` : '실거리';
    distanceHtml = `<span class="mini-distance">${label} ${formatDistance(place.travelDistance)}</span>`;
  } else if (place.distance != null) {
    const label = anchorName ? `📍 ${escapeHtml(anchorName)}에서` : '';
    distanceHtml = `<span class="mini-distance">${label} ${formatDistance(place.distance)}</span>`;
  }

  // Route-relative geometry — how far this place strays off the route, and where along it.
  let routeHtml = '';
  if (hasRoute) {
    const parts = [];
    if (place._deviationM != null) parts.push(`🛣️ 경로에서 ${formatDistance(place._deviationM)}`);
    if (place.distanceFromStart != null) parts.push(`출발지로부터 ${formatDistance(place.distanceFromStart)} 지점`);
    if (parts.length) routeHtml = `<div class="mini-route-info">${parts.join(' · ')}</div>`;
  }

  const contextHtml = note ? `<div class="mini-context">💬 ${escapeHtml(note)}</div>` : '';
  const hintHtml = buildConditionHints(Boolean(note), conditions, providerLabel);
  const distStripHtml = buildDistributionStripHtml(place, distContext);
  const evidenceHtml = buildEvidenceBadgesHtml(place, evidenceMap, conditionLabelMap);
  const reviewButtonHtml = place.provider === 'google'
    ? `<button type="button" class="review-toggle-btn" data-place-id="${escapeHtml(place.id)}">💬 리뷰 근거 보기 ▾</button>`
    : '';

  return `
    <div class="mini-card-unit" data-id="${escapeHtml(place.id)}">
      <div class="mini-card" data-id="${escapeHtml(place.id)}" role="listitem" tabindex="0">
        <span class="mini-number" style="background:${color}">${displayIndex}</span>
        <div class="mini-body">
          <div class="mini-name">${escapeHtml(place.displayName)}</div>
          <div class="mini-cat">${escapeHtml(place.detailCategory || getCatName(place.categoryCode))}</div>
          <div class="mini-addr">${escapeHtml(place.roadAddress || place.formattedAddress || '')}</div>
          <div class="mini-meta">${ratingHtml}${openHtml}${distanceHtml}</div>
          ${routeHtml}
          ${distStripHtml}
          ${evidenceHtml}
          ${contextHtml}
          ${hintHtml}
          <div class="mini-actions">
            <a href="${safeUrl(place.placeUrl)}" target="_blank" rel="noopener" class="mini-link" onclick="event.stopPropagation()">
              ${place.provider === 'google' ? 'Google Maps' : '카카오맵'} 열기 →
            </a>
            ${reviewButtonHtml}
          </div>
        </div>
      </div>
      <div class="review-panel" data-id="${escapeHtml(place.id)}" hidden></div>
    </div>`;
}

// ----------------------------------------------------------------------------
// Status ribbon
// ----------------------------------------------------------------------------
/** Persistent "오늘 구글 N/Cap콜" badge in the topbar, updated from every response's meta.budget. */
function updateBudgetBadge(budget) {
  if (!budget) return;
  const el = document.getElementById('budgetBadge');
  if (!el) return;
  el.hidden = false;
  let text = `오늘 구글 ${budget.textSearchCalls}/${budget.textSearchCap}콜`;
  if (budget.detailsCalls > 0) text += ` · 리뷰 ${budget.detailsCalls}/${budget.detailsCap}콜`;
  el.textContent = text;
}

function setStatus(text, mode) {
  const dot = document.getElementById('statusDot');
  const textEl = document.getElementById('statusText');
  dot.classList.remove('busy', 'error');
  if (mode) dot.classList.add(mode);
  textEl.textContent = text;
}

/** Plain-language status line (kept low on jargon per the redesign brief). */
function describeResponse(payload) {
  const { action, response, meta } = payload;

  if (action === 'refine') {
    return `조건에 맞게 ${response.places.length}개로 좁혔어요 (추가 조회 없이 바로 필터링)`;
  }

  const strategyLabel = STRATEGY_LABELS[response.meta.strategyUsed] || response.meta.strategyUsed;
  const providerLabel = response.provider === 'google' ? 'Google 지도' : '카카오맵';
  let text = `${providerLabel}에서 ${strategyLabel} · 새로 ${meta.apiCalls}번 조회했어요`;
  if (meta.cacheHits) text += ` (캐시 ${meta.cacheHits}건 재사용)`;
  if (meta.translatorMode === 'fallback') text += ' · 규칙 기반으로 이해했어요';
  if (response.provider === 'google' && meta.budget) {
    text += ` · 오늘 구글 ${meta.budget.textSearchCalls}/${meta.budget.textSearchCap}콜`;
  }
  return text;
}

// ----------------------------------------------------------------------------
// Conversation feed
// ----------------------------------------------------------------------------
function appendUserTurn(message) {
  // A new turn invalidates whatever was "selected" from a previous result set.
  document.querySelectorAll('.mini-card.active').forEach((c) => c.classList.remove('active'));

  const feed = document.getElementById('feed');
  const turn = document.createElement('div');
  turn.className = 'turn user';
  turn.innerHTML = `<div class="msg user">${escapeHtml(message)}</div>`;
  feed.appendChild(turn);
  feed.scrollTop = feed.scrollHeight;
}

/** The previous live result grid is no longer on the map once a new search runs — mark it read-only. */
function markPreviousResultsStale() {
  if (!liveGridEl || !liveGridEl.parentElement) {
    liveGridEl = null;
    return;
  }
  const turnEl = liveGridEl.parentElement;
  liveGridEl.classList.add('static');
  const note = document.createElement('div');
  note.className = 'mini-stale-note';
  note.textContent = '이 결과는 이후 검색으로 지도에서 사라졌어요';
  turnEl.insertBefore(note, liveGridEl);

  // A stale turn's guide button (if not already used) no longer matches the
  // session's current search result — disable it rather than let it silently
  // generate a guide for a different result set than what the card shows.
  const staleGuideBtn = turnEl.querySelector('.guide-btn:not([data-guide-url])');
  if (staleGuideBtn) {
    staleGuideBtn.disabled = true;
    staleGuideBtn.textContent = '이전 검색 결과예요 — 최신 결과에서 다시 시도해주세요';
  }
  // A stale turn's sort toggle would re-render cards from *current* State.places/route,
  // which no longer matches what this turn's map markers showed — disable it instead.
  turnEl.querySelectorAll('.sort-toggle').forEach((btn) => { btn.disabled = true; });
  // A stale turn's placeId may no longer be in the *current* session.lastResponse
  // (superseded by a newer search) — /api/reviews would just 400 on it, so
  // disable the button instead of letting the user hit that dead end.
  turnEl.querySelectorAll('.review-toggle-btn').forEach((btn) => { btn.disabled = true; });
  liveGridEl = null;
  liveCardContext = null;
}

function appendAssistantTurn(html, hasResults) {
  const feed = document.getElementById('feed');
  const turn = document.createElement('div');
  turn.className = 'turn assistant';
  turn.innerHTML = html;
  feed.appendChild(turn);

  if (hasResults) {
    markPreviousResultsStale();
    liveGridEl = turn.querySelector('.mini-grid');
    liveCardContext = lastBuiltCardContext;
  }

  feed.scrollTop = feed.scrollHeight;
}

function buildAnswerCardHtml(answer) {
  const conditionsHtml = (answer.conditions || [])
    .map((c) => {
      const status = ['met', 'partial', 'unknown', 'unmet'].includes(c.status) ? c.status : 'unknown';
      const label = CONDITION_STATUS_LABELS[status];
      const detail = c.note ? escapeHtml(c.note) : label;
      return `<span class="condition-badge ${status}"><span class="dot"></span>${escapeHtml(c.label)} · ${detail}</span>`;
    })
    .join('');

  const limitationsHtml = (answer.limitations || []).length
    ? `<ul class="answer-limitations">${answer.limitations.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`
    : '';

  const suggestionsHtml = (answer.suggestions || []).length
    ? `<div class="answer-suggestions">${answer.suggestions
        .map((s) => `<button type="button" class="chip" data-text="${escapeHtml(s)}">${escapeHtml(s)}</button>`)
        .join('')}</div>`
    : '';

  // Points at the per-card evidence badges (module 3) only when there's
  // actually something to point at — avoids a dangling hint on turns with
  // no placeEvidence (e.g. every condition was deterministic-only and unmet).
  const hasPlaceEvidence = (answer.placeEvidence || []).some((pe) => (pe.items || []).length);
  const evidenceHintHtml = hasPlaceEvidence
    ? `<div class="answer-evidence-hint">각 장소 카드에서 조건별 확인 상태를 볼 수 있어요</div>`
    : '';

  return `
    <div class="answer-card">
      <div class="answer-summary">${escapeHtml(answer.summary || '')}</div>
      ${conditionsHtml ? `<div class="answer-conditions">${conditionsHtml}</div>` : ''}
      ${limitationsHtml}
      ${suggestionsHtml}
      ${evidenceHintHtml}
    </div>
  `;
}

function summarizeForChat(payload) {
  const { response, action } = payload;
  const count = response.places.length;
  if (action === 'refine') {
    return count ? `필터링 결과 <strong>${count}개</strong> 장소를 남겼어요.` : '조건에 맞는 장소가 없어요. 필터를 조금 완화해볼까요?';
  }
  if (!count) return '검색 결과가 없어요. 위치나 키워드를 바꿔서 다시 말해주세요.';
  const top = response.places.slice(0, 3).map((p) => escapeHtml(p.displayName)).join(', ');
  return `<strong>${count}개</strong> 장소를 찾았어요. (${top}${count > 3 ? ' 등' : ''})`;
}

/** Index order for the mini-grid: 'start' keeps the server's existing order, 'deviation' sorts by route stray distance. */
function sortIndices(places, mode) {
  const idx = places.map((_, i) => i);
  if (mode === 'deviation') {
    idx.sort((a, b) => (places[a]._deviationM ?? Infinity) - (places[b]._deviationM ?? Infinity));
  }
  return idx;
}

function buildAssistantTurnHtml(payload) {
  if (payload.action === 'error') {
    return `<div class="msg plain error">${escapeHtml(payload.message)}</div>`;
  }

  const response = payload.response;
  const places = response.places || [];
  const answer = getAnswer(payload);
  const providerLabel = response.provider === 'google' ? 'Google Maps' : '카카오맵';
  const hasRoute = Boolean(response.route);
  const anchorLoc = !hasRoute && response.searchParams && response.searchParams.location;
  const anchorName = (anchorLoc && anchorLoc.name) || null;

  const bodyHtml = answer ? buildAnswerCardHtml(answer) : `<div class="msg plain">${summarizeForChat(payload)}</div>`;

  let gridHtml = '';
  if (places.length) {
    const conditions = (answer && answer.conditions) || [];
    const noteMap = new Map(((answer && answer.placeNotes) || []).map((n) => [n.placeId, n.note]));
    const evidenceMap = new Map(((answer && answer.placeEvidence) || []).map((pe) => [pe.placeId, pe.items || []]));
    const conditionLabelMap = buildConditionLabelMap(answer);
    const distContext = computeDistributionContext(places);
    const cardCtx = { anchorName, hasRoute, distContext, evidenceMap, conditionLabelMap };
    const orderIdx = sortIndices(places, 'start');
    const cards = orderIdx
      .map((i) => renderMiniCardHtml(places[i], i + 1, noteMap.get(places[i].id), conditions, providerLabel, cardCtx))
      .join('');
    const headLabel = payload.action === 'refine' ? '남은' : '찾은';
    const priceSummaryHtml = response.provider === 'google' ? buildPriceDistributionSummaryHtml(places) : '';
    const sortToggleHtml = hasRoute
      ? `<div class="sort-toggle-group" role="group" aria-label="정렬 방식">
          <button type="button" class="sort-toggle active" data-sort="start">출발지순</button>
          <button type="button" class="sort-toggle" data-sort="deviation">경로 이탈순</button>
        </div>`
      : '';
    gridHtml = `
      <div class="mini-grid-head-row">
        <div class="mini-grid-head">${headLabel} 장소 ${places.length}곳</div>
        ${sortToggleHtml}
      </div>
      ${priceSummaryHtml}
      <div class="mini-grid" data-sort="start">${cards}</div>
    `;
    // Side channel for the sort-toggle handler — only meaningful once this turn becomes liveGridEl.
    lastBuiltCardContext = { conditions, noteMap, providerLabel, anchorName, hasRoute, distContext, evidenceMap, conditionLabelMap };
  }

  let guideHtml = '';
  if (payload.action === 'search' && response.provider === 'google' && places.length >= 5) {
    guideHtml = `
      <div class="guide-cta">
        <button type="button" class="guide-btn">📖 이 결과로 여행 가이드 만들기</button>
      </div>`;
  }

  return bodyHtml + gridHtml + guideHtml;
}

let lastBuiltCardContext = null;

/** Re-renders the live mini-grid's cards in a new order — numbers (badges) stay tied to original rank. */
function handleSortToggle(btn) {
  if (btn.disabled || btn.classList.contains('active')) return;
  const headRow = btn.closest('.mini-grid-head-row');
  const grid = headRow && headRow.nextElementSibling;
  if (!grid || !grid.classList.contains('mini-grid') || grid !== liveGridEl || !liveCardContext) return;

  btn.parentElement.querySelectorAll('.sort-toggle').forEach((b) => b.classList.toggle('active', b === btn));
  const mode = btn.dataset.sort;
  const { conditions, noteMap, providerLabel, anchorName, hasRoute, distContext, evidenceMap, conditionLabelMap } = liveCardContext;
  const orderIdx = sortIndices(State.places, mode);
  grid.innerHTML = orderIdx
    .map((i) => renderMiniCardHtml(State.places[i], i + 1, noteMap.get(State.places[i].id), conditions, providerLabel, { anchorName, hasRoute, distContext, evidenceMap, conditionLabelMap }))
    .join('');
  grid.dataset.sort = mode;
}

// Japan travel presets shown on the welcome card — click sends the query as-is.
const WELCOME_PRESETS = [
  '시부야에서 신주쿠 가는 길에 라멘',
  '도쿄역 근처 지금 하는 이자카야',
  '돈키 털고 갈만한 근처 디저트 카페',
  '교토 숙소에서 걸어서 10분 안 온천'
];

function appendWelcomeTurn() {
  const chips = WELCOME_PRESETS
    .map((text) => `<button type="button" class="chip" data-text="${escapeHtml(text)}">${escapeHtml(text)}</button>`)
    .join('');
  const html = `
    <div class="answer-card empty-card">
      <span class="empty-icon" aria-hidden="true">📍</span>
      <div class="empty-body">
        <p>대화창에 원하는 장소를 말해보세요.<br />맥락과 은어도 알아들어요. 일본 여행 검색도 지원해요.</p>
        <div class="answer-suggestions">${chips}</div>
      </div>
    </div>`;
  appendAssistantTurn(html, false);
}

async function sendMessage(message) {
  appendUserTurn(message);
  const input = document.getElementById('chatInput');
  input.value = '';

  const sendBtn = document.getElementById('chatSend');
  sendBtn.disabled = true;
  setStatus('검색하고 있어요...', 'busy');

  try {
    const res = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, session: State.sessionId })
    });

    const payload = await res.json();

    if (payload.meta?.sessionId) {
      State.sessionId = payload.meta.sessionId;
      localStorage.setItem('mapSearchSessionId', State.sessionId);
    }
    if (payload.meta?.budget) updateBudgetBadge(payload.meta.budget);

    if (!res.ok || payload.action === 'error') {
      appendAssistantTurn(buildAssistantTurnHtml(payload), false);
      setStatus(payload.message || payload.error || '오류가 발생했어요.', 'error');
      return;
    }

    let places = ensureStableIds(payload.response.places || []);
    if (payload.response.route) places = attachRouteDeviation(places, payload.response.route);
    payload.response.places = places;
    State.places = places;
    State.route = payload.response.route || null;

    renderMap(payload.response);
    appendAssistantTurn(buildAssistantTurnHtml(payload), places.length > 0);
    setStatus(describeResponse(payload));
  } catch (err) {
    appendAssistantTurn(`<div class="msg plain error">연결에 실패했어요: ${escapeHtml(err.message)}</div>`, false);
    setStatus('서버에 연결할 수 없어요.', 'error');
  } finally {
    sendBtn.disabled = false;
  }
}

// ----------------------------------------------------------------------------
// Guide generation — 1) cost estimate (confirm=false), 2) user confirms via
// window.confirm(), 3) confirm=true now only *starts* a background job and
// returns a jobId immediately (the actual enrich+synthesize+page-generate
// pipeline takes ~3-4min, too long to hold the HTTP request open). Progress
// is shown as its own chat bubble, polled via GET /api/guide/status every
// 5s, and replaced with a link chip once the job finishes.
// ----------------------------------------------------------------------------
async function requestGuide(body) {
  const res = await fetch('/api/guide', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const payload = await res.json();
  return { ok: res.ok, payload };
}

function formatElapsed(ms) {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const mm = Math.floor(totalSeconds / 60);
  const ss = String(totalSeconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function guideProgressHtml(elapsedMs) {
  return `<div class="msg plain guide-progress">📖 가이드 생성 중... 보통 3~4분 걸려요 (${formatElapsed(elapsedMs)})</div>`;
}

function guideDoneHtml(url, degraded) {
  // Server-issued relative path (e.g. "/guides/slug.html"), not user input —
  // safeUrl() would reject it since it only allows absolute http(s) URLs
  // (meant for untrusted place URLs from Kakao/Google). escapeHtml() is the
  // correct guard here: it neutralizes markup without stripping the path.
  const label = degraded ? '가이드가 완성됐어요 (리뷰 분석 일부 생략) — 열어보기' : '가이드가 완성됐어요 — 열어보기';
  return `<div class="answer-suggestions"><a href="${escapeHtml(url)}" target="_blank" rel="noopener" class="chip guide-done-chip">${escapeHtml(label)} →</a></div>`;
}

function guideErrorHtml(message) {
  return `<div class="msg plain error">가이드 생성에 실패했어요: ${escapeHtml(message || '알 수 없는 오류')}</div>`;
}

/** Appends a progress bubble as its own assistant turn and polls the job to completion, in place. */
function pollGuideJob(jobId) {
  const startedAt = Date.now();
  const turn = document.createElement('div');
  turn.className = 'turn assistant';
  turn.innerHTML = guideProgressHtml(0);
  document.getElementById('feed').appendChild(turn);
  document.getElementById('feed').scrollTop = document.getElementById('feed').scrollHeight;

  // The status poll reports the stage (reviews n/total → writing); the tick keeps the clock moving.
  let stageText = '가이드 생성 중... 보통 3~4분 걸려요';
  const tickTimer = setInterval(() => {
    const bubble = turn.querySelector('.guide-progress');
    if (bubble) bubble.textContent = `📖 ${stageText} (${formatElapsed(Date.now() - startedAt)})`;
  }, 1000);

  const stop = () => {
    clearInterval(tickTimer);
    clearInterval(pollTimer);
  };

  const poll = async () => {
    try {
      const res = await fetch(`/api/guide/status?jobId=${encodeURIComponent(jobId)}`);
      const payload = await res.json();

      if (!res.ok || payload.status === 'error') {
        stop();
        turn.innerHTML = guideErrorHtml(payload.error);
        return;
      }
      if (payload.status === 'done') {
        stop();
        if (payload.meta?.budget) updateBudgetBadge(payload.meta.budget);
        turn.innerHTML = payload.url
          ? guideDoneHtml(payload.url, payload.degraded)
          : guideErrorHtml('가이드 내용은 만들었지만 페이지를 만들지 못했어요');
        return;
      }
      // status === 'running' — keep polling.
      if (payload.stage === 'collect' && payload.progress) {
        stageText = `리뷰 모으는 중 ${payload.progress.done}/${payload.progress.total}`;
      } else if (payload.stage === 'write') {
        stageText = '가이드를 적는 중... 보통 3~4분 걸려요';
      }
    } catch {
      // Transient network error — stay on the progress bubble and retry on the next tick.
    }
  };

  const pollTimer = setInterval(poll, 3000);
}

async function handleGuideClick(btn) {
  if (btn.disabled) return;

  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '예상 비용 계산 중...';

  try {
    const { ok, payload: estimate } = await requestGuide({ session: State.sessionId, confirm: false });
    if (!ok || estimate.error) {
      btn.textContent = estimate.error === true ? (estimate.message || '가이드를 만들 수 없어요.') : (estimate.error || '가이드를 만들 수 없어요.');
      return;
    }

    const proceed = window.confirm(
      `${estimate.placesCount}곳의 리뷰를 수집해 여행 가이드를 만들까요?\n예상 비용: 약 $${estimate.estimatedCost.toFixed(2)} (Google 리뷰 API)\n생성에는 보통 3~4분이 걸려요.`
    );
    if (!proceed) {
      btn.disabled = false;
      btn.textContent = originalText;
      return;
    }

    const { ok: startOk, payload: startResult } = await requestGuide({ session: State.sessionId, confirm: true });

    if (!startOk || startResult.error) {
      btn.disabled = false;
      btn.textContent = startResult.message || startResult.error || '가이드 생성을 시작하지 못했어요. 다시 시도해주세요.';
      return;
    }

    btn.classList.add('pending');
    btn.textContent = '가이드 생성 요청됨 (아래 진행 상황 확인) →';
    pollGuideJob(startResult.jobId);
  } catch (err) {
    btn.disabled = false;
    btn.textContent = `연결 실패: ${err.message}`;
  }
}

// ----------------------------------------------------------------------------
// Module 2 — on-demand review evidence (docs/ux-evidence-modules.md §3).
// GET /api/reviews, one Details(w/ reviews) call, cached both server-side
// (file cache, TTL-based) and here (dataset.loaded) so re-toggling never
// re-fetches. provider=google only — the button itself is only ever
// rendered on google cards (renderMiniCardHtml).
// ----------------------------------------------------------------------------
const REVIEW_LANG_FLAGS = { ko: '🇰🇷', ja: '🇯🇵' };

/** Wraps keyword hits in <mark> on top of already-escaped text — safe because REVIEW_KEYWORD_HIGHLIGHTS-style keywords are plain CJK/ASCII with no HTML metacharacters to mis-escape. */
function highlightReviewText(text, keywords) {
  const escaped = escapeHtml(text || '');
  if (!keywords || !keywords.length) return escaped;
  let result = escaped;
  [...new Set(keywords)].forEach((kw) => {
    const escapedKw = escapeHtml(kw);
    if (escapedKw) result = result.split(escapedKw).join(`<mark>${escapedKw}</mark>`);
  });
  return result;
}

function buildReviewItemHtml(review, keywords) {
  const langKey = review.originalLanguage || review.language;
  const flag = REVIEW_LANG_FLAGS[langKey] || '';
  const langTag = langKey === 'ko' ? '한국어' : '';
  const translatedTag = review.translated ? ' (번역)' : '';
  const stars = review.rating != null ? '★'.repeat(Math.max(0, Math.round(review.rating))) : '';

  return `
    <div class="review-item">
      <div class="review-item-head">
        <span class="review-stars">${escapeHtml(stars)}</span>
        <span class="review-author">${escapeHtml(review.author || '익명')}</span>
        <span class="review-time">${escapeHtml(review.time || '')}</span>
        <span class="review-lang">${flag}${escapeHtml(langTag ? ` ${langTag}${translatedTag}` : translatedTag)}</span>
      </div>
      <div class="review-text">${highlightReviewText(review.text, keywords)}</div>
    </div>
  `;
}

/** Honesty rules from spec §3.6: sample-size phrasing, never a percentage, "경향" not a verdict. */
function buildReviewSignalBannersHtml(signals) {
  const banners = [];
  if (signals && signals.polarization && signals.polarization.triggered) {
    const { aggregateRating, lowCount, sampleSize } = signals.polarization;
    banners.push(`<div class="review-banner warn">⚠️ 평균 ${escapeHtml(aggregateRating)}이지만 표시된 리뷰 ${sampleSize}개 중 ${lowCount}개가 ≤2점</div>`);
  }
  if (signals && signals.korean && signals.korean.count >= 1) {
    const skewNote = signals.korean.skewsLow ? ' (표본 기준 낮은 편)' : '';
    banners.push(`<div class="review-banner info">🇰🇷 한국어 리뷰 ${signals.korean.count}개 · 평균 ${escapeHtml(signals.korean.sampleAvg)}${skewNote}</div>`);
  }
  return banners.join('');
}

function buildReviewPanelHtml(data) {
  const signals = data.signals || {};
  const keywordsByReview = new Map();
  (signals.keywordHits || []).forEach((hit) => {
    if (!keywordsByReview.has(hit.reviewIndex)) keywordsByReview.set(hit.reviewIndex, []);
    keywordsByReview.get(hit.reviewIndex).push(hit.keyword);
  });

  const reviews = data.reviews || [];
  const reviewsHtml = reviews.length
    ? reviews.map((r, i) => buildReviewItemHtml(r, keywordsByReview.get(i))).join('')
    : '<div class="review-empty">이 장소에는 아직 텍스트 리뷰가 없어요.</div>';

  return `
    <div class="review-panel-inner">
      ${buildReviewSignalBannersHtml(signals)}
      <div class="review-list">${reviewsHtml}</div>
      <div class="review-disclaimer">ⓘ 구글 리뷰는 장소당 최대 5개, 구글이 선별한 표본이라 전체를 대표하지 않습니다.</div>
    </div>
  `;
}

/** Toggles the review panel open/closed, fetching once and caching the render in panel.dataset.loaded thereafter. */
async function handleReviewToggle(btn) {
  if (btn.disabled) return;
  const unit = btn.closest('.mini-card-unit');
  const panel = unit && unit.querySelector('.review-panel');
  const card = unit && unit.querySelector('.mini-card');
  if (!panel) return;

  if (!panel.hidden) {
    panel.hidden = true;
    if (card) card.classList.remove('panel-open');
    btn.textContent = '💬 리뷰 근거 보기 ▾';
    return;
  }

  if (panel.dataset.loaded === 'true') {
    panel.hidden = false;
    if (card) card.classList.add('panel-open');
    btn.textContent = '💬 리뷰 근거 숨기기 ▴';
    return;
  }

  panel.hidden = false;
  if (card) card.classList.add('panel-open');
  panel.innerHTML = '<div class="review-panel-loading">리뷰 가져오는 중…</div>';
  btn.disabled = true;
  const originalLabel = btn.textContent;
  btn.textContent = '불러오는 중…';

  try {
    const placeId = btn.dataset.placeId;
    const res = await fetch(`/api/reviews?session=${encodeURIComponent(State.sessionId)}&placeId=${encodeURIComponent(placeId)}`);
    const data = await res.json();
    if (data.meta && data.meta.budget) updateBudgetBadge(data.meta.budget);

    if (!res.ok || data.error) {
      panel.innerHTML = `<div class="review-panel-error">${escapeHtml(data.message || data.error || '리뷰를 가져오지 못했어요.')}</div>`;
      btn.disabled = false;
      btn.textContent = originalLabel;
      return;
    }

    panel.innerHTML = buildReviewPanelHtml(data);
    panel.dataset.loaded = 'true';
    btn.disabled = false;
    btn.textContent = '💬 리뷰 근거 숨기기 ▴';
  } catch (err) {
    panel.innerHTML = `<div class="review-panel-error">연결에 실패했어요: ${escapeHtml(err.message)}</div>`;
    btn.disabled = false;
    btn.textContent = originalLabel;
  }
}

// ----------------------------------------------------------------------------
// Feed-level event delegation (works for every turn, past and present)
// ----------------------------------------------------------------------------
function bindFeedEvents() {
  const feed = document.getElementById('feed');

  feed.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) {
      sendMessage(chip.dataset.text);
      return;
    }
    const guideBtn = e.target.closest('.guide-btn');
    if (guideBtn) {
      handleGuideClick(guideBtn);
      return;
    }
    const sortBtn = e.target.closest('.sort-toggle');
    if (sortBtn) {
      handleSortToggle(sortBtn);
      return;
    }
    const reviewBtn = e.target.closest('.review-toggle-btn');
    if (reviewBtn) {
      handleReviewToggle(reviewBtn);
      return;
    }
    const evidenceMoreBtn = e.target.closest('.evidence-more');
    if (evidenceMoreBtn) {
      evidenceMoreBtn.closest('.evidence-row').querySelectorAll('.evidence-hidden').forEach((el) => el.classList.remove('evidence-hidden'));
      evidenceMoreBtn.remove();
      return;
    }
    const card = e.target.closest('.mini-card');
    if (card) selectPlace(card.dataset.id, 'card');
  });

  feed.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('.mini-card');
    if (card) {
      e.preventDefault();
      selectPlace(card.dataset.id, 'card');
    }
  });

  feed.addEventListener('mouseover', (e) => {
    const card = e.target.closest('.mini-card');
    if (card) setHoverState(card.dataset.id, true);
  });

  feed.addEventListener('mouseout', (e) => {
    const card = e.target.closest('.mini-card');
    if (card) setHoverState(card.dataset.id, false);
  });
}

// ----------------------------------------------------------------------------
// Boot
// ----------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  initMap();
  bindFeedEvents();
  appendWelcomeTurn();

  document.querySelectorAll('.mobile-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchPanel(btn.dataset.panel));
  });

  const form = document.getElementById('chatForm');
  const input = document.getElementById('chatInput');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = input.value.trim();
    if (!value) return;
    sendMessage(value);
  });
});
