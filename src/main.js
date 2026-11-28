import pins from './data/pins.json';
import { createInitialFilterState, filterPins } from './state/filters.js';
import { createMapController } from './map/mapController.js';
import { setupGeolocation } from './map/geolocation.js';
import { initSidebar } from './ui/sidebar.js';
import { renderPinList } from './ui/listView.js';
import { renderDetailCard } from './ui/detailCard.js';
import './styles/main.css';

const MOBILE_BREAKPOINT = 768;

function isMobileViewport() {
  return window.innerWidth < MOBILE_BREAKPOINT;
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    document.documentElement.dataset.swStatus = 'unsupported';
    return;
  }

  const doRegister = async () => {
    try {
      document.documentElement.dataset.swStatus = 'registering';
      await navigator.serviceWorker.register('./sw.js', { scope: './' });
      document.documentElement.dataset.swStatus = 'registered';
      await navigator.serviceWorker.ready;
      document.documentElement.dataset.swStatus = 'active';
      if ('caches' in window) {
        const keys = await caches.keys();
        document.documentElement.dataset.swCaches = keys.join(',');
      }
    } catch (err) {
      document.documentElement.dataset.swStatus = 'error';
      console.warn('Service Worker registration failed:', err);
    }
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

function setupOfflineBanner() {
  const banner = document.getElementById('offline-banner');
  const sync = () => {
    banner.hidden = navigator.onLine;
  };
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  sync();
}

function bootstrap() {
  registerServiceWorker();
  setupOfflineBanner();

  const appEl = document.getElementById('app');
  const mapEl = document.getElementById('map');
  const gpsBtn = document.getElementById('gps-btn');
  const toastEl = document.getElementById('toast');

  const desktopCollapseBtn = document.getElementById('desktop-collapse-btn');
  const desktopExpandBtn = document.getElementById('desktop-expand-btn');
  const desktopPanelBody = document.getElementById('desktop-panel-body');
  const desktopDetailContainer = document.getElementById('detail-container');
  const desktopListContainer = document.getElementById('list-container');

  const mobileFilterToggle = document.getElementById('mobile-filter-toggle');
  const mobileViewToggle = document.getElementById('mobile-view-toggle');
  const filterPanel = document.getElementById('filter-panel');
  const mobileSheet = document.getElementById('mobile-sheet');
  const mobileSheetTitle = document.getElementById('mobile-sheet-title');
  const mobileSheetBody = document.getElementById('mobile-sheet-body');
  const mobileSheetClose = document.getElementById('mobile-sheet-close');

  const filterState = createInitialFilterState();
  const pinById = new Map(pins.map((p) => [p.id, p]));

  let selectedPinId = null;
  let mobileSheetMode = 'closed'; // 'closed' | 'detail' | 'list'
  let mobileFiltersOpen = false;

  const mapController = createMapController(mapEl, pins, {
    onSelectPin: (pinId, opts) => selectPin(pinId, opts),
  });

  setupGeolocation({
    map: mapController.map,
    buttonEl: gpsBtn,
    toastEl,
  });

  const sidebar = initSidebar({
    filterState,
    totalCount: pins.length,
    onFilterChange: () => applyFilters(),
    onReset: () => resetAllFilters(),
  });

  function renderDesktopPanel(filtered) {
    const selectedPin = selectedPinId ? pinById.get(selectedPinId) : null;
    if (selectedPin) {
      desktopDetailContainer.hidden = false;
      desktopListContainer.hidden = true;
      desktopDetailContainer.innerHTML = '';
      desktopDetailContainer.appendChild(
        renderDetailCard(selectedPin, {
          showBackButton: true,
          onBack: () => {
            selectedPinId = null;
            mapController.setSelectedPin(null);
            renderDesktopPanel(getFilteredPins());
          },
        })
      );
      desktopPanelBody.scrollTop = 0;
    } else {
      desktopDetailContainer.hidden = true;
      desktopListContainer.hidden = false;
      renderPinList(desktopListContainer, filtered, {
        selectedPinId,
        onSelectPin: (id, opts) => selectPin(id, opts),
        onReset: () => resetAllFilters(),
      });
    }
  }

  function renderMobileSheet(filtered) {
    if (!isMobileViewport() || mobileSheetMode === 'closed') {
      mobileSheet.hidden = true;
      appEl.classList.remove('app--sheet-open');
      mobileViewToggle.textContent = 'List';
      return;
    }

    mobileSheet.hidden = false;
    appEl.classList.add('app--sheet-open');
    mobileSheetBody.innerHTML = '';

    if (mobileSheetMode === 'detail' && selectedPinId && pinById.has(selectedPinId)) {
      const pin = pinById.get(selectedPinId);
      mobileSheetTitle.textContent = pin.category;
      mobileViewToggle.textContent = 'List';
      mobileSheetBody.appendChild(
        renderDetailCard(pin, {
          showBackButton: false,
        })
      );
    } else {
      mobileSheetMode = 'list';
      mobileSheetTitle.textContent = `Spots (${filtered.length} of ${pins.length})`;
      mobileViewToggle.textContent = 'Map';
      const listEl = document.createElement('div');
      listEl.className = 'list-container';
      listEl.setAttribute('role', 'list');
      renderPinList(listEl, filtered, {
        selectedPinId,
        onSelectPin: (id, opts) => selectPin(id, opts),
        onReset: () => resetAllFilters(),
      });
      mobileSheetBody.appendChild(listEl);
    }
    mobileSheetBody.scrollTop = 0;
  }

  function getFilteredPins() {
    return filterPins(pins, filterState);
  }

  function applyFilters() {
    const filtered = getFilteredPins();
    sidebar.updateCount(filtered.length);
    mapController.renderPins(filtered);

    if (selectedPinId && !filtered.some((p) => p.id === selectedPinId)) {
      selectedPinId = null;
      mapController.setSelectedPin(null);
      if (mobileSheetMode === 'detail') {
        mobileSheetMode = 'closed';
      }
    }

    renderDesktopPanel(filtered);
    renderMobileSheet(filtered);
  }

  function selectPin(pinId, { pan = true } = {}) {
    if (!pinById.has(pinId)) return;
    selectedPinId = pinId;
    mapController.setSelectedPin(pinId, { pan });

    // If desktop sidebar was collapsed, expand it so the detail card is visible
    if (!isMobileViewport() && appEl.classList.contains('app--sidebar-collapsed')) {
      setDesktopSidebarCollapsed(false);
    }

    if (isMobileViewport()) {
      setMobileFiltersOpen(false);
      mobileSheetMode = 'detail';
    }

    const filtered = getFilteredPins();
    renderDesktopPanel(filtered);
    renderMobileSheet(filtered);
    mapController.invalidateMapSize();
  }

  function resetAllFilters() {
    const fresh = createInitialFilterState();
    filterState.basecamp = fresh.basecamp;
    filterState.day = fresh.day;
    filterState.keepBasecampsVisible = fresh.keepBasecampsVisible;
    filterState.categories = new Set();
    filterState.search = '';
    sidebar.syncControls();
    applyFilters();
  }

  function setDesktopSidebarCollapsed(collapsed) {
    appEl.classList.toggle('app--sidebar-collapsed', collapsed);
    desktopCollapseBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    desktopExpandBtn.hidden = !collapsed;
    mapController.invalidateMapSize();
  }

  function setMobileFiltersOpen(open) {
    mobileFiltersOpen = open;
    filterPanel.classList.toggle('filter-panel--open', open);
    mobileFilterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    mobileFilterToggle.classList.toggle('btn-pill--active', open);
  }

  desktopCollapseBtn.addEventListener('click', () => setDesktopSidebarCollapsed(true));
  desktopExpandBtn.addEventListener('click', () => setDesktopSidebarCollapsed(false));

  mobileFilterToggle.addEventListener('click', () => {
    setMobileFiltersOpen(!mobileFiltersOpen);
  });

  mobileViewToggle.addEventListener('click', () => {
    setMobileFiltersOpen(false);
    if (mobileSheetMode === 'list') {
      mobileSheetMode = 'closed';
    } else {
      mobileSheetMode = 'list';
    }
    renderMobileSheet(getFilteredPins());
    mapController.invalidateMapSize();
  });

  mobileSheetClose.addEventListener('click', () => {
    mobileSheetMode = 'closed';
    renderMobileSheet(getFilteredPins());
    mapController.invalidateMapSize();
  });

  window.addEventListener('resize', () => {
    if (!isMobileViewport()) {
      mobileSheet.hidden = true;
      appEl.classList.remove('app--sheet-open');
    } else {
      renderMobileSheet(getFilteredPins());
    }
  });

  // Expose minimal read-only state hook for automated checks if needed
  window.__BIG_ISLAND_APP__ = {
    getTotalCount: () => pins.length,
    getFilteredCount: () => getFilteredPins().length,
    invalidateMapSize: () => mapController.invalidateMapSize(),
  };

  applyFilters();
}

bootstrap();
