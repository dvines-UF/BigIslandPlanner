import L, { MarkerClusterGroup } from './leafletSetup.js';
import { CATEGORY_COLORS } from '../state/filters.js';

const BIG_ISLAND_CENTER = [19.65, -155.55];
const INITIAL_ZOOM = 9;
const TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

function escapeAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildMarkerIcon(pin, isSelected) {
  const isBasecamp = pin.id === 'BASE-01' || pin.id === 'BASE-02' || pin.category === 'Basecamp';
  const color = CATEGORY_COLORS[pin.category] || '#334155';
  const selectedClass = isSelected ? ' pin-marker--selected' : '';

  if (isBasecamp) {
    const html = `
      <div class="pin-marker pin-marker--basecamp${selectedClass}" data-pin-id="${escapeAttr(pin.id)}" data-category="${escapeAttr(pin.category)}" title="${escapeAttr(pin.name)}">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="#fbbf24" stroke="#ffffff" stroke-width="1.4" aria-hidden="true">
          <path d="M12 2.5l2.85 5.78 6.38.93-4.62 4.5 1.09 6.36L12 17.07l-5.7 3 1.09-6.36-4.62-4.5 6.38-.93L12 2.5z"/>
        </svg>
      </div>
    `;
    return L.divIcon({
      className: 'pin-div-icon',
      html,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });
  }

  const html = `
    <div class="pin-marker${selectedClass}" style="--pin-color: ${color};" data-pin-id="${escapeAttr(pin.id)}" data-category="${escapeAttr(pin.category)}" title="${escapeAttr(pin.name)}">
      <span class="pin-dot"></span>
    </div>
  `;
  return L.divIcon({
    className: 'pin-div-icon',
    html,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

export function createMapController(containerEl, allPins, { onSelectPin }) {
  const map = L.map(containerEl, {
    center: BIG_ISLAND_CENTER,
    zoom: INITIAL_ZOOM,
    zoomControl: false,
    attributionControl: true,
  });

  L.control.zoom({ position: 'topright' }).addTo(map);

  L.tileLayer(TILE_URL, {
    maxZoom: 19,
    crossOrigin: true,
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, NRCAN, Esri Japan, METI, Esri China (Hong Kong), Esri (Thailand), TomTom',
  }).addTo(map);

  const basecampLayer = L.layerGroup().addTo(map);

  const clusterGroup = new MarkerClusterGroup({
    maxClusterRadius: 28,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    zoomToBoundsOnClick: true,
    spiderfyDistanceMultiplier: 1.4,
    iconCreateFunction(cluster) {
      const count = cluster.getChildCount();
      const sizeClass = count >= 15 ? 'cluster-badge--lg' : count >= 6 ? 'cluster-badge--md' : 'cluster-badge--sm';
      return L.divIcon({
        html: `<div class="cluster-badge ${sizeClass}"><span>${count}</span></div>`,
        className: 'cluster-div-icon',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
    },
  }).addTo(map);

  const markerMap = new Map();
  let currentSelectedId = null;

  for (const pin of allPins) {
    const isBasecamp = pin.id === 'BASE-01' || pin.id === 'BASE-02' || pin.category === 'Basecamp';
    const marker = L.marker([pin.lat, pin.lng], {
      icon: buildMarkerIcon(pin, false),
      zIndexOffset: isBasecamp ? 500 : 0,
      alt: pin.name,
      keyboard: true,
    });

    marker.bindTooltip(pin.name, {
      direction: 'top',
      offset: [0, -10],
      opacity: 0.94,
    });

    marker.on('click', () => {
      onSelectPin(pin.id, { pan: false });
    });

    markerMap.set(pin.id, { marker, pin, isBasecamp });
  }

  function renderPins(filteredPins) {
    const visibleIds = new Set(filteredPins.map((p) => p.id));
    basecampLayer.clearLayers();
    clusterGroup.clearLayers();

    const clusteredMarkers = [];
    for (const pin of filteredPins) {
      const entry = markerMap.get(pin.id);
      if (!entry) continue;
      if (entry.isBasecamp) {
        entry.marker.addTo(basecampLayer);
      } else {
        clusteredMarkers.push(entry.marker);
      }
    }

    if (clusteredMarkers.length > 0) {
      clusterGroup.addLayers(clusteredMarkers);
    }

    if (currentSelectedId && !visibleIds.has(currentSelectedId)) {
      setSelectedPin(null);
    }
  }

  function setSelectedPin(pinId, { pan = false } = {}) {
    if (currentSelectedId && markerMap.has(currentSelectedId)) {
      const prev = markerMap.get(currentSelectedId);
      prev.marker.setIcon(buildMarkerIcon(prev.pin, false));
      prev.marker.setZIndexOffset(prev.isBasecamp ? 500 : 0);
    }

    currentSelectedId = pinId || null;

    if (currentSelectedId && markerMap.has(currentSelectedId)) {
      const next = markerMap.get(currentSelectedId);
      next.marker.setIcon(buildMarkerIcon(next.pin, true));
      next.marker.setZIndexOffset(1000);

      if (pan) {
        if (next.isBasecamp) {
          const targetZoom = Math.max(map.getZoom(), 11);
          map.setView(next.marker.getLatLng(), targetZoom, { animate: true });
        } else if (clusterGroup.hasLayer(next.marker)) {
          clusterGroup.zoomToShowLayer(next.marker, () => {
            map.panTo(next.marker.getLatLng(), { animate: true });
          });
        } else {
          map.setView(next.marker.getLatLng(), Math.max(map.getZoom(), 12), { animate: true });
        }
      }
    }
  }

  function invalidateMapSize() {
    map.invalidateSize({ animate: false });
    window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 280);
  }

  const resizeObserver = new ResizeObserver(() => {
    map.invalidateSize({ animate: false });
  });
  resizeObserver.observe(containerEl);

  window.addEventListener('resize', invalidateMapSize);
  window.addEventListener('orientationchange', invalidateMapSize);

  renderPins(allPins);

  return {
    map,
    renderPins,
    setSelectedPin,
    invalidateMapSize,
    resetView() {
      map.setView(BIG_ISLAND_CENTER, INITIAL_ZOOM, { animate: true });
    },
  };
}
