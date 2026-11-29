import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import { MapPin, Search, Loader2, Crosshair } from 'lucide-react';
import { venuePinIcon } from '../utils/mapIcon';

const DEFAULT_LAT = -6.200000;
const DEFAULT_LNG = 106.816666;

function MapSyncController({ lat, lng, onPick }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      map.setView([lat, lng], map.getZoom(), { animate: true });
    }
  }, [lat, lng, map]);

  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });

  return null;
}

export default function LocationPickerMap({
  venue,
  setVenue,
  latitude,
  setLatitude,
  longitude,
  setLongitude,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const parsedLat = Number.parseFloat(latitude);
  const parsedLng = Number.parseFloat(longitude);
  const validLat = Number.isFinite(parsedLat) && parsedLat >= -90 && parsedLat <= 90 ? parsedLat : DEFAULT_LAT;
  const validLng = Number.isFinite(parsedLng) && parsedLng >= -180 && parsedLng <= 180 ? parsedLng : DEFAULT_LNG;

  const handleMapPick = (newLat, newLng) => {
    setLatitude(Number(newLat).toFixed(6));
    setLongitude(Number(newLng).toFixed(6));
  };

  const markerHandlers = useMemo(
    () => ({
      dragend(e) {
        const pos = e.target.getLatLng();
        handleMapPick(pos.lat, pos.lng);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleSearchLocation = async () => {
    const query = (searchQuery || venue || '').trim();
    if (!query) {
      setSearchError('Ketik nama lokasi/alamat terlebih dahulu.');
      return;
    }
    setSearching(true);
    setSearchError('');
    setSearchResults([]);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`,
        { headers: { 'Accept-Language': 'id,en' } }
      );
      if (!res.ok) throw new Error('Gagal mencari lokasi');
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        setSearchError('Lokasi tidak ditemukan di peta. Coba kata kunci kota/jalan lain atau klik peta langsung.');
      } else {
        setSearchResults(data);
        // Otomatis arahkan pin ke hasil pertama yang paling relevan
        const first = data[0];
        handleMapPick(Number(first.lat), Number(first.lon));
      }
    } catch {
      setSearchError('Gagal menghubungi layanan peta. Silakan klik peta atau isi koordinat manual.');
    } finally {
      setSearching(false);
    }
  };

  const handleSelectResult = (item) => {
    handleMapPick(Number(item.lat), Number(item.lon));
    if (!venue && setVenue) {
      const shortName = item.display_name?.split(',').slice(0, 2).join(', ').trim();
      if (shortName) setVenue(shortName);
    }
    setSearchResults([]);
  };

  return (
    <div className="p-3.5 rounded-2xl bg-gray-50/70 dark:bg-obsidian-surface/60 border border-gray-200 dark:border-obsidian-border space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label className="text-xs font-bold flex items-center gap-1.5 text-gray-800 dark:text-gray-200">
          <MapPin className="w-4 h-4 text-gold shrink-0" />
          Titik Lokasi Venue di Peta (Maps)
        </label>
        <button
          type="button"
          onClick={() => handleMapPick(DEFAULT_LAT, DEFAULT_LNG)}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500 hover:text-gold transition-colors self-start sm:self-auto"
        >
          <Crosshair className="w-3.5 h-3.5" /> Reset ke Jakarta
        </button>
      </div>

      {/* Pencarian Lokasi Peta */}
      <div className="flex gap-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSearchLocation();
            }
          }}
          placeholder={venue ? `Cari di peta (misal: ${venue})` : 'Cari lokasi di peta (misal: GDC Depok, GBK Jakarta)'}
          className="flex-1 p-2 rounded-xl text-xs bg-white dark:bg-obsidian border border-gray-200 dark:border-obsidian-border focus:outline-none focus:border-gold"
        />
        <button
          type="button"
          onClick={handleSearchLocation}
          disabled={searching}
          className="px-3 py-2 rounded-xl bg-gold/15 hover:bg-gold/25 text-gold border border-gold/40 text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0"
        >
          {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          Cari di Peta
        </button>
      </div>

      {searchError && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">{searchError}</p>
      )}

      {searchResults.length > 0 && (
        <div className="max-h-32 overflow-y-auto rounded-xl border border-gray-200 dark:border-obsidian-border bg-white dark:bg-obsidian divide-y divide-gray-100 dark:divide-obsidian-border">
          {searchResults.map((item) => (
            <button
              key={item.place_id}
              type="button"
              onClick={() => handleSelectResult(item)}
              className="w-full text-left px-3 py-2 text-[11px] hover:bg-gold/10 transition-colors flex items-start gap-2"
            >
              <MapPin className="w-3.5 h-3.5 text-gold shrink-0 mt-0.5" />
              <span className="line-clamp-2 text-gray-700 dark:text-gray-200">{item.display_name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Interactive Leaflet Map */}
      <div className="h-52 w-full rounded-xl overflow-hidden border border-gray-200 dark:border-obsidian-border relative z-0">
        <MapContainer
          center={[validLat, validLng]}
          zoom={14}
          scrollWheelZoom={true}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapSyncController lat={validLat} lng={validLng} onPick={handleMapPick} />
          <Marker
            position={[validLat, validLng]}
            icon={venuePinIcon}
            draggable={true}
            eventHandlers={markerHandlers}
          />
        </MapContainer>
      </div>

      {/* Input Koordinat Manual */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 mb-0.5">
            Latitude (Manual / Peta)
          </label>
          <input
            type="number"
            step="any"
            min="-90"
            max="90"
            value={latitude}
            onChange={(e) => setLatitude(e.target.value)}
            placeholder="-6.425800"
            className="w-full p-2 rounded-lg text-xs border border-gray-300 dark:border-obsidian-border bg-white dark:bg-obsidian font-mono focus:outline-none focus:border-gold"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 mb-0.5">
            Longitude (Manual / Peta)
          </label>
          <input
            type="number"
            step="any"
            min="-180"
            max="180"
            value={longitude}
            onChange={(e) => setLongitude(e.target.value)}
            placeholder="106.827500"
            className="w-full p-2 rounded-lg text-xs border border-gray-300 dark:border-obsidian-border bg-white dark:bg-obsidian font-mono focus:outline-none focus:border-gold"
          />
        </div>
      </div>

      <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-relaxed">
        Klik langsung di peta, geser pin emas, gunakan tombol <strong>Cari di Peta</strong>, atau ketik koordinat Latitude dan Longitude secara manual (misalnya salin dari Google Maps).
      </p>
    </div>
  );
}
