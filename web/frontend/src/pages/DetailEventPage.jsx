import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { MapPin, Calendar, Clock, Sparkles, ShieldAlert, X, ShieldCheck, ChevronRight, Ticket, ArrowLeft, Flame, Users, Armchair, ExternalLink } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { getImageUrl } from '../utils/image';
import { formatWibTime, isEventExpired, isEventSalesClosed } from '../utils/date';
import { venuePinIcon } from '../utils/mapIcon';

export default function DetailEventPage() {
  const { id } = useParams();
  const { events, artists, currentUser } = useStore();
  const navigate = useNavigate();
  const [showLoginModal, setShowLoginModal] = useState(false);

  const isEarlyBirdActive = (cat) => {
    if (!cat.earlyBirdPrice || !cat.earlyBirdStartDate || !cat.earlyBirdEndDate) return false;
    const now = new Date();
    return now >= new Date(cat.earlyBirdStartDate) && now <= new Date(cat.earlyBirdEndDate);
  };

  const event = events.find((e) => e.id === id);

  if (!event) {
    return (
      <div className="min-h-screen bg-brand-bgLight dark:bg-obsidian-dark flex items-center justify-center">
        <div className="text-gold font-bold animate-pulse">Loading Event Data...</div>
      </div>
    );
  }

  // Map artists to headliner details
  const eventArtists = event.artists?.map((ea) => {
    const art = artists.find((a) => a.id === ea.artistId);
    return {
      ...art,
      isHeadliner: ea.isHeadliner
    };
  }) || [];

  const isExpired = isEventExpired(event);
  const isClosed = isEventSalesClosed(event);

  return (
    <div className="min-h-screen bg-brand-bgLight dark:bg-obsidian-dark text-brand-darkText dark:text-brand-lightText transition-colors">
      <Navbar />

      {/* Hero Banner Section */}
      <div className="relative pt-24 h-96 w-full overflow-hidden">
        <button 
          onClick={() => navigate('/')} 
          className="absolute top-28 left-4 md:left-8 z-10 p-3 rounded-full bg-black/40 hover:bg-gold text-white hover:text-obsidian transition-all duration-300 backdrop-blur-sm border border-white/20 shadow-lg hover:scale-105"
          title="Kembali ke Beranda"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <img
          src={getImageUrl(event.bannerUrl || event.banner_url, 'events')}
          alt={event.title}
          className="w-full h-full object-cover filter brightness-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/40 to-transparent"></div>

        <div className="absolute bottom-6 left-0 right-0 max-w-7xl mx-auto px-4 md:px-8 text-white flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              {isExpired ? (
                <span className="bg-oxblood text-white text-[10px] font-extrabold uppercase px-3 py-1 rounded-full shadow-lg flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Event Selesai • Jadwal Terlewat
                </span>
              ) : isClosed ? (
                <span className="bg-oxblood text-white text-[10px] font-extrabold uppercase px-3 py-1 rounded-full shadow-lg flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" /> Penjualan Tiket Ditutup
                </span>
              ) : (
                <span className="bg-gold text-obsidian text-[10px] font-extrabold uppercase px-3 py-1 rounded-full shadow-gold-glow">
                  Tiket Tersedia (Buka Penjualan)
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {event.title}
            </h1>
            <p className="text-xs sm:text-sm text-gold font-medium flex items-center gap-1.5 mt-2">
              <MapPin className="w-4 h-4" /> {event.venueName}
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-8 py-12 grid grid-cols-1 lg:grid-cols-3 gap-10">
        
        {/* Left Column: Event Description & Artists & Venue Map */}
        <div className="lg:col-span-2 space-y-10">
          
          {/* Info Card */}
          <div className="flex flex-wrap gap-6 bg-white dark:bg-obsidian-card p-6 rounded-3xl border border-gray-200 dark:border-obsidian-border shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gold/10 text-gold flex items-center justify-center">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-gray-400 uppercase tracking-wider block">Tanggal</span>
                <span className="text-xs font-bold">
                  {new Date(event.eventDate).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gold/10 text-gold flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-gray-400 uppercase tracking-wider block">Waktu Open Gate</span>
                <span className="text-xs font-bold">{formatWibTime(event.eventDate, -1)}</span>
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <h3 className="text-lg font-bold mb-3 border-b border-gray-200 dark:border-obsidian-border pb-2">Deskripsi Konser</h3>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-line">
              {event.description}
            </p>
          </div>

          {/* Lineup Performers / Artists (FR-02c & FR-03) */}
          <div>
            <h3 className="text-lg font-bold mb-4 border-b border-gray-200 dark:border-obsidian-border pb-2 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-gold" />
              Lineup Performers & Artis
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {eventArtists.map((artist) => (
                <div
                  key={artist.id}
                  className="flex items-center gap-4 bg-white dark:bg-obsidian-card p-4 rounded-2xl border border-gray-200 dark:border-obsidian-border shadow-sm"
                >
                  <img
                    src={getImageUrl(artist.photoUrl, 'artists')}
                    alt={artist.name}
                    className="w-14 h-14 rounded-full object-cover border-2 border-gold/40"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm">{artist.name}</h4>
                      {artist.isHeadliner && (
                        <span className="bg-oxblood text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase">
                          Headliner
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 line-clamp-2 mt-0.5">
                      {artist.bio}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Venue Location Map (Leaflet.js) */}
          {(() => {
            const eventLat = Number.isFinite(Number(event.latitude)) && event.latitude !== null ? Number(event.latitude) : -6.200000;
            const eventLng = Number.isFinite(Number(event.longitude)) && event.longitude !== null ? Number(event.longitude) : 106.816666;
            const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${eventLat},${eventLng}`;
            return (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b border-gray-200 dark:border-obsidian-border pb-2">
                  <h3 className="text-lg font-bold flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-gold" />
                    Lokasi Venue Konser ({event.venueName})
                  </h3>
                  <a
                    href={gmapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-gold hover:underline"
                  >
                    Buka di Google Maps <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="h-64 w-full rounded-3xl overflow-hidden border border-gray-200 dark:border-obsidian-border shadow-md">
                  <MapContainer
                    key={`${event.id}-${eventLat}-${eventLng}`}
                    center={[eventLat, eventLng]}
                    zoom={15}
                    scrollWheelZoom={false}
                    className="h-full w-full"
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <Marker position={[eventLat, eventLng]} icon={venuePinIcon}>
                      <Popup>
                        <div className="text-xs font-bold">
                          {event.title} <br /> {event.venueName}
                        </div>
                      </Popup>
                    </Marker>
                  </MapContainer>
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-2 font-mono">
                  Koordinat: {eventLat.toFixed(6)}, {eventLng.toFixed(6)}
                </p>
              </div>
            );
          })()}

        </div>

        {/* Right Column: Ticket Category Selection */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-obsidian-card p-6 rounded-3xl border border-gray-200 dark:border-obsidian-border shadow-obsidian-glow sticky top-24">
            <h3 className="text-lg font-extrabold mb-1">Pilih Kategori Tiket</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Harga belum termasuk pajak pemerintah 10%.
            </p>

            {/* Accessibility & Comfort Notice */}
            <div className="mb-5 p-3 rounded-2xl bg-gold/10 border border-gold/30 text-xs text-gray-700 dark:text-gray-300">
              <span className="text-gold font-extrabold flex items-center gap-1.5 mb-1 text-[11px]">
                <Sparkles className="w-3.5 h-3.5 text-gold" />
                Penyesuaian Tempat Duduk & Berdiri
              </span>
              <p className="text-[11px] leading-relaxed text-gray-600 dark:text-gray-300">
                Pilih kategori <strong>Kursi Bernomor (Seated)</strong> untuk kenyamanan lansia, ibu hamil, atau anak-anak. Pilih <strong>Area Bebas (Standing)</strong> untuk menonton festival secara dinamis.
              </p>
            </div>

            <div className="space-y-4">
              {event.categories.map((cat) => {
                const isStanding = (() => {
                  if (cat.seatingType === 'STANDING') return true;
                  if (cat.seatingType === 'SEATED') return false;
                  if (event.isSeated === false) return true;
                  const n = (cat.name || '').toLowerCase();
                  return (
                    n.includes('standing') ||
                    n.includes('festival') ||
                    n.includes('general') ||
                    n.includes('presale') ||
                    n.includes('pass') ||
                    n.includes('ga') ||
                    n.includes('bebas')
                  );
                })();

                return (
                  <div
                    key={cat.id}
                    className="p-4 rounded-2xl bg-gray-50 dark:bg-obsidian-surface border border-gray-200 dark:border-obsidian-border hover:border-gold/60 transition-all flex flex-col justify-between"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-extrabold text-sm text-gray-900 dark:text-white">
                            {cat.name}
                          </h4>
                          {isEarlyBirdActive(cat) && (
                            <span className="animate-pulse bg-gold/20 text-gold border border-gold px-2 py-0.5 rounded text-[9px] uppercase tracking-widest font-black inline-flex items-center gap-1">
                              <Flame className="w-3 h-3 fill-gold text-gold" /> Early Bird
                            </span>
                          )}
                          {isStanding ? (
                            <span className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded text-[9px] uppercase tracking-wider font-extrabold inline-flex items-center gap-1">
                              <Users className="w-3 h-3" /> Area Berdiri (Standing)
                            </span>
                          ) : (
                            <span className="bg-gold/15 text-gold border border-gold/40 px-2 py-0.5 rounded text-[9px] uppercase tracking-wider font-extrabold inline-flex items-center gap-1">
                              <Armchair className="w-3 h-3" /> Kursi Bernomor (Seated)
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-gray-500 dark:text-gray-400 block mt-1">
                          Sisa Kuota:{' '}
                          <strong className="text-gold font-bold">
                            {cat.totalSeats} {isStanding ? 'Tiket (Area Berdiri Bebas)' : 'Kursi Bernomor'}
                          </strong>
                        </span>
                      </div>
                      <div className="text-right">
                        {isEarlyBirdActive(cat) ? (
                          <div className="flex flex-col">
                            <span className="text-[10px] text-gray-400 line-through">
                              Rp {cat.price.toLocaleString('id-ID')}
                            </span>
                            <span className="text-sm font-extrabold text-gold">
                              Rp {Number(cat.earlyBirdPrice).toLocaleString('id-ID')}
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm font-extrabold text-gold">
                            Rp {cat.price.toLocaleString('id-ID')}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        if (!isClosed) {
                          if (!currentUser) {
                            setShowLoginModal(true);
                          } else {
                            navigate(`/seat-map/${event.id}?category=${cat.id}`);
                          }
                        }
                      }}
                      disabled={isClosed}
                      className={`w-full py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all mt-2 ${
                        isClosed
                          ? 'bg-gray-200 dark:bg-obsidian text-gray-400 cursor-not-allowed'
                          : 'gold-gradient-btn text-obsidian shadow-gold-glow'
                      }`}
                    >
                      {isExpired
                        ? 'Event Sudah Selesai'
                        : isClosed
                        ? 'Penjualan Ditutup'
                        : isStanding
                        ? 'Pilih Tiket (Area Berdiri)'
                        : 'Pilih Kursi (Seat Map)'}
                      {!isClosed && (isStanding ? <Ticket className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />)}
                    </button>
                  </div>
                );
              })}
            </div>

            {isClosed && (
              <div className="mt-6 p-4 rounded-2xl bg-oxblood/10 border border-oxblood/30 text-oxblood dark:text-red-400 text-xs text-center font-semibold">
                {isExpired
                  ? 'Jadwal konser ini telah berakhir. Penjualan tiket otomatis ditutup oleh sistem.'
                  : 'Penyelenggara telah menutup penjualan tiket untuk acara ini.'}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Login Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-obsidian-dark/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-obsidian-card w-full max-w-sm rounded-3xl overflow-hidden border border-gray-200 dark:border-obsidian-border shadow-2xl scale-in-center">
            <div className="p-6">
              <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center mb-4 text-gold mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-black text-center mb-2">Akses Terbatas</h3>
              <p className="text-sm text-center text-gray-500 dark:text-gray-400 mb-6">
                Silakan masuk (login) ke akun VISCERAL.CO Anda terlebih dahulu untuk dapat memesan tiket dan memilih kursi idaman Anda.
              </p>
              <div className="flex flex-col gap-3">
                <button
                  onClick={() => navigate('/login')}
                  className="w-full py-3 rounded-xl gold-gradient-btn text-obsidian font-extrabold shadow-gold-glow"
                >
                  Ke Halaman Login
                </button>
                <button
                  onClick={() => setShowLoginModal(false)}
                  className="w-full py-3 rounded-xl bg-gray-100 dark:bg-obsidian-surface text-gray-600 dark:text-gray-300 font-bold hover:bg-gray-200 dark:hover:bg-obsidian-border transition-colors"
                >
                  Nanti Saja
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
