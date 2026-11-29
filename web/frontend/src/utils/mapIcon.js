import L from 'leaflet';

// Custom SVG pin marker agar ikon selalu tampil tajam di dev maupun production Vite build
export const venuePinIcon = L.divIcon({
  className: 'visceral-map-pin',
  html: `
    <div style="position: relative; width: 32px; height: 40px; display: flex; align-items: center; justify-content: center;">
      <svg viewBox="0 0 24 30" width="32" height="40" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
        <path d="M12 1C5.9 1 1 5.9 1 12c0 7.6 9.6 16.3 10.1 16.7.5.4 1.3.4 1.8 0C13.4 28.3 23 19.6 23 12 23 5.9 18.1 1 12 1z" fill="#D4AF37" stroke="#14110F" stroke-width="1.5"/>
        <circle cx="12" cy="11.5" r="4.2" fill="#14110F"/>
      </svg>
    </div>
  `,
  iconSize: [32, 40],
  iconAnchor: [16, 40],
  popupAnchor: [0, -36],
});
