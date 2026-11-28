import L from 'leaflet';

export function setupGeolocation({ map, buttonEl, toastEl }) {
  let userMarker = null;
  let accuracyCircle = null;
  let toastTimer = null;

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.hidden = true;
    }, 4500);
  }

  function setBusy(isBusy) {
    buttonEl.disabled = isBusy;
    buttonEl.classList.toggle('gps-btn--loading', isBusy);
  }

  buttonEl.addEventListener('click', () => {
    if (!('geolocation' in navigator)) {
      showToast('GPS location is not supported on this browser.');
      return;
    }

    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setBusy(false);
        const { latitude, longitude, accuracy } = position.coords;
        const latLng = [latitude, longitude];

        if (userMarker) {
          userMarker.setLatLng(latLng);
        } else {
          const icon = L.divIcon({
            className: 'user-gps-icon',
            html: '<div class="gps-pulse"><span class="gps-core"></span></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12],
          });
          userMarker = L.marker(latLng, { icon, zIndexOffset: 1200, interactive: false }).addTo(map);
        }

        if (accuracyCircle) {
          accuracyCircle.setLatLng(latLng);
          accuracyCircle.setRadius(accuracy);
        } else {
          accuracyCircle = L.circle(latLng, {
            radius: accuracy,
            color: '#2563eb',
            fillColor: '#3b82f6',
            fillOpacity: 0.14,
            weight: 1.5,
            interactive: false,
          }).addTo(map);
        }

        map.setView(latLng, Math.max(map.getZoom(), 12), { animate: true });
      },
      (err) => {
        setBusy(false);
        if (err.code === err.PERMISSION_DENIED) {
          showToast('Location permission denied. Enable GPS access to center on you.');
        } else if (err.code === err.TIMEOUT) {
          showToast('GPS request timed out. Try again outdoors.');
        } else {
          showToast('Current GPS location unavailable right now.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      }
    );
  });

  toastEl.addEventListener('click', () => {
    toastEl.hidden = true;
  });

  return { showToast };
}
