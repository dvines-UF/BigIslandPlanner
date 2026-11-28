import pins from './data/pins.json';
import itineraries from './data/itineraries.json';
import {
  buildItineraryMap,
  createInitialFilterState,
  filterPins,
} from './state/filters.js';
import { createMapController } from './map/mapController.js';
import { setupGeolocation } from './map/geolocation.js';
import { initSidebar } from './ui/sidebar.js';
import { renderPinList } from './ui/listView.js';
import { renderDetailCard } from './ui/detailCard.js';
import { renderDayPlanCard } from './ui/dayPlan.js';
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

function setupOfflineBanner(totalSpots) {
  const banner = document.getElementById('offline-banner');
  banner.textContent = `Offline Mode — All ${totalSpots} cards available`;
  const sync = () => {
    banner.hidden = navigator.onLine;
  };
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  sync();
}

function bootstrap() {
  registerServiceWorker();
  setupOfflineBanner(pins.length);

  const appEl = document.getElementById('app');
  const mapEl = document.getElementById('map');
  const gpsBtn = document.getElementById('gps-btn');
  const toastEl = document.getElementById('toast');

  const desktopCollapseBtn = document.getElementById('desktop-collapse-btn');
  const desktopExpandBtn = document.getElementById('desktop-expand-btn');
  const desktopPanelBody = document.getElementById('desktop-panel-body');
  const desktopDayPlanSlot = document.getElementById('desktop-day-plan-slot');
  const desktopDetailContainer = document.getElementById('detail-container');
  const desktopListContainer = document.getElementById('list-container');

  const mobileDayPlanSlot = document.getElementById('mobile-day-plan-slot');
  const mobileFilterToggle = document.getElementById('mobile-filter-toggle');
  const mobileViewToggle = document.getElementById('mobile-view-toggle');
  const filterPanel = document.getElementById('filter-panel');
  const mobileSheet = document.getElementById('mobile-sheet');
  const mobileSheetTitle = document.getElementById('mobile-sheet-title');
  const mobileSheetBody = document.getElementById('mobile-sheet-body');
  const mobileSheetClose = document.getElementById('mobile-sheet-close');

  const filterState = createInitialFilterState();
  const pinById = new Map(pins.map((p) => [p.id, p]));
  const itineraryMap = buildItineraryMap(itineraries);

  let selectedPinId = null;
  let mobileSheetMode = 'closed'; // 'closed' | 'detail' | 'list'
  let mobileFiltersOpen = false;
  let dayPlanDesktopExpanded = true;
  let dayPlanMobileExpanded = false;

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

  function getActiveItinerary() {
    return itineraryMap.get(filterState.day) || null;
  }

  function renderDayPlanSlots() {
    const activeItinerary = getActiveItinerary();
    desktopDayPlanSlot.innerHTML = '';
    mobileDayPlanSlot.innerHTML = '';

    if (!activeItinerary) {
      desktopDayPlanSlot.hidden = true;
      mobileDayPlanSlot.hidden = true;
      appEl.classList.remove('app--mobile-day-plan');
      return;
    }

    desktopDayPlanSlot.hidden = false;
    desktopDayPlanSlot.appendChild(
      renderDayPlanCard(activeItinerary, {
        pinById,
        expanded: dayPlanDesktopExpanded,
        variant: 'desktop',
        onToggleExpand: (nextExpanded) => {
          dayPlanDesktopExpanded = nextExpanded;
          renderDayPlanSlots();
        },
        onJumpToPin: (pinId) => jumpToPin(pinId),
      })
    );

    mobileDayPlanSlot.hidden = false;
    appEl.classList.add('app--mobile-day-plan');
    mobileDayPlanSlot.appendChild(
      renderDayPlanCard(activeItinerary, {
        pinById,
        expanded: dayPlanMobileExpanded,
        variant: 'mobile',
        onToggleExpand: (nextExpanded) => {
          dayPlanMobileExpanded = nextExpanded;
          if (nextExpanded) {
            setMobileFiltersOpen(false);
          }
          renderDayPlanSlots();
        },
        onJumpToPin: (pinId) => jumpToPin(pinId),
      })
    );
  }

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
    return filterPins(pins, filterState, itineraryMap);
  }

  function applyFilters() {
    const filtered = getFilteredPins();
    sidebar.updateCount(filtered.length);
    mapController.renderPins(filtered);
    renderDayPlanSlots();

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

  function jumpToPin(pinId) {
    if (!pinById.has(pinId)) return;

    // Ensure conflicting Basecamp/Category/Search filters do not hide the jumped pin
    const currentFiltered = getFilteredPins();
    if (!currentFiltered.some((p) => p.id === pinId)) {
      filterState.basecamp = 'All';
      filterState.categories = new Set();
      filterState.search = '';
      sidebar.syncControls();
      applyFilters();
    }

    if (isMobileViewport()) {
      dayPlanMobileExpanded = false;
      renderDayPlanSlots();
    }

    selectPin(pinId, { pan: true });
  }

  function selectPin(pinId, { pan = true } = {}) {
    if (!pinById.has(pinId)) return;
    selectedPinId = pinId;
    mapController.setSelectedPin(pinId, { pan });

    if (!isMobileViewport() && appEl.classList.contains('app--sidebar-collapsed')) {
      setDesktopSidebarCollapsed(false);
    }

    if (isMobileViewport()) {
      setMobileFiltersOpen(false);
      dayPlanMobileExpanded = false;
      renderDayPlanSlots();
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
    dayPlanMobileExpanded = false;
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
    if (open) {
      dayPlanMobileExpanded = false;
      renderDayPlanSlots();
    }
  }

  desktopCollapseBtn.addEventListener('click', () => setDesktopSidebarCollapsed(true));
  desktopExpandBtn.addEventListener('click', () => setDesktopSidebarCollapsed(false));

  mobileFilterToggle.addEventListener('click', () => {
    setMobileFiltersOpen(!mobileFiltersOpen);
  });

  mobileViewToggle.addEventListener('click', () => {
    setMobileFiltersOpen(false);
    dayPlanMobileExpanded = false;
    renderDayPlanSlots();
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

  window.__BIG_ISLAND_APP__ = {
    getTotalCount: () => pins.length,
    getFilteredCount: () => getFilteredPins().length,
    getItineraryCount: () => itineraries.length,
    invalidateMapSize: () => mapController.invalidateMapSize(),
  };

  applyFilters();
}

bootstrap();
