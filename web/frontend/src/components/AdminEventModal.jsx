import React, { useState, useEffect } from 'react';
import { X, Image, Music, Trash2, Armchair, Users, Info, Star, Sparkles, Check } from 'lucide-react';
import { getImageUrl } from '../utils/image';
import LocationPickerMap from './LocationPickerMap';

export default function AdminEventModal({
  isOpen,
  onClose,
  isEditMode,
  title, setTitle,
  venue, setVenue,
  latitude, setLatitude,
  longitude, setLongitude,
  eventDate, setEventDate,
  isSeated = true, setIsSeated,
  canConfigureSeating = false,
  description, setDescription,
  bannerFile, setBannerFile,
  currentBannerUrl,
  categories, setCategories,
  artistsList = [],
  selectedArtistIds = [],
  toggleArtistSelection,
  handleCategoryChange,
  addCategory,
  removeCategory,
  handleSubmit
}) {
  const [previewUrl, setPreviewUrl] = useState(null);

  // Live preview URL untuk file banner yang baru dipilih
  useEffect(() => {
    if (bannerFile) {
      const url = URL.createObjectURL(bannerFile);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setPreviewUrl(null);
    }
  }, [bannerFile]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-obsidian-card p-6 rounded-3xl border border-gray-200 dark:border-obsidian-border max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-extrabold text-base text-gray-900 dark:text-white">
            {isEditMode ? 'Edit Data Event' : 'Buat Event Konser Baru'}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-900 dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">Judul Event</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="MISAL: VISCERAL CONCERT 2026"
              className="w-full p-2.5 rounded-xl text-xs bg-gray-50 dark:bg-obsidian-surface border border-gray-200 dark:border-obsidian-border focus:outline-none focus:border-gold"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Venue / Tempat</label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="MISAL: GBK Stadium, Jakarta"
                className="w-full p-2.5 rounded-xl text-xs bg-gray-50 dark:bg-obsidian-surface border border-gray-200 dark:border-obsidian-border focus:outline-none focus:border-gold"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Tanggal & Waktu Event</label>
              <input
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full p-2.5 rounded-xl text-xs bg-gray-50 dark:bg-obsidian-surface border border-gray-200 dark:border-obsidian-border focus:outline-none focus:border-gold"
                required
              />
            </div>
          </div>

          {setLatitude && setLongitude && (
            <LocationPickerMap
              venue={venue}
              setVenue={setVenue}
              latitude={latitude}
              setLatitude={setLatitude}
              longitude={longitude}
              setLongitude={setLongitude}
            />
          )}

          {canConfigureSeating && setIsSeated && (
            <div>
              <label className="block text-xs font-bold mb-1.5">
                Konfigurasi Akomodasi Tempat & Kursi (Khusus Superadmin)
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setIsSeated(true)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isSeated
                      ? 'bg-gold/15 border-gold text-gray-900 dark:text-white shadow-sm'
                      : 'bg-gray-50 dark:bg-obsidian-surface border-gray-200 dark:border-obsidian-border text-gray-500 dark:text-gray-400'
                  }`}
                >
                  <div className="text-xs font-extrabold flex items-center gap-1.5">
                    <Armchair className="w-4 h-4 text-gold shrink-0" /> Seated / Hybrid (Pilihan Kursi & Berdiri)
                  </div>
                  <div className="text-[11px] opacity-85 mt-1 leading-snug">
                    Mendukung denah kursi bernomor (VIP/Tribun) bagi penonton yang butuh kenyamanan, serta area berdiri bebas.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSeated(false)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    !isSeated
                      ? 'bg-gold/15 border-gold text-gray-900 dark:text-white shadow-sm'
                      : 'bg-gray-50 dark:bg-obsidian-surface border-gray-200 dark:border-obsidian-border text-gray-500 dark:text-gray-400'
                  }`}
                >
                  <div className="text-xs font-extrabold flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-amber-500 shrink-0" /> Standing Only (Semua Berdiri Bebas)
                  </div>
                  <div className="text-[11px] opacity-85 mt-1 leading-snug">
                    Seluruh kategori adalah festival berdiri tanpa nomor kursi sama sekali.
                  </div>
                </button>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1.5 flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 text-gold shrink-0 mt-0.5" />
                <span><strong>Tips:</strong> Pada mode Seated/Hybrid, Anda dapat mengatur setiap kategori secara spesifik (apakah Berkursi atau Berdiri Bebas).</span>
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold mb-1.5 flex items-center gap-2">
              <Image className="w-4 h-4 text-gold" /> {isEditMode ? 'Banner Event' : 'Banner Gambar Event'}
            </label>

            {/* Live Banner Preview Box */}
            {(previewUrl || currentBannerUrl) && (
              <div className="relative mb-2.5 rounded-2xl overflow-hidden border border-gray-200 dark:border-obsidian-border bg-gray-100 dark:bg-obsidian group">
                <img
                  src={previewUrl || getImageUrl(currentBannerUrl, 'events')}
                  alt="Banner Event"
                  className="w-full h-44 object-cover object-center transition-transform duration-300 group-hover:scale-[1.01]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />
                <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold backdrop-blur-md shadow-md bg-black/60 border border-white/10 text-white">
                  {previewUrl ? (
                    <>
                      <Sparkles className="w-3 h-3 text-gold" />
                      <span className="text-gold">Pratinjau Baru (Belum Disimpan)</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Banner Aktif Saat Ini</span>
                    </>
                  )}
                </div>
                {previewUrl && (
                  <button
                    type="button"
                    onClick={() => setBannerFile(null)}
                    className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-bold bg-oxblood/80 hover:bg-oxblood text-white border border-red-500/30 backdrop-blur-md transition-colors flex items-center gap-1"
                  >
                    <X className="w-3 h-3" />
                    Batal Ganti
                  </button>
                )}
              </div>
            )}

            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  setBannerFile(e.target.files[0]);
                }
              }}
              className="w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-gold/15 file:text-gold hover:file:bg-gold/25 transition-all cursor-pointer"
            />
            <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
              {isEditMode 
                ? 'Pilih file gambar baru untuk mengganti banner secara real-time, atau biarkan jika ingin tetap menggunakan banner saat ini.' 
                : 'Format yang didukung: JPG, PNG, WEBP. Disarankan rasio landscape 16:9.'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Deskripsi Singkat</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Deskripsi singkat acara..."
              className="w-full p-2.5 rounded-xl text-xs bg-gray-50 dark:bg-obsidian-surface border border-gray-200 dark:border-obsidian-border min-h-[80px] focus:outline-none focus:border-gold"
            />
          </div>

          {artistsList.length > 0 && toggleArtistSelection && (
            <div>
              <label className="block text-xs font-bold mb-1.5 flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-gold" /> Lineup Artis Penampil (Artis pertama = Headliner)
              </label>
              <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-gray-50 dark:bg-obsidian-surface border border-gray-200 dark:border-obsidian-border max-h-36 overflow-y-auto">
                {artistsList.map((art) => {
                  const isSelected = selectedArtistIds.includes(art.id);
                  const isFirst = selectedArtistIds[0] === art.id;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => toggleArtistSelection(art.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all border ${
                        isSelected
                          ? 'bg-gold text-obsidian border-gold shadow-sm'
                          : 'bg-white dark:bg-obsidian text-gray-600 dark:text-gray-300 border-gray-200 dark:border-obsidian-border hover:border-gold/50'
                      }`}
                    >
                      {isFirst && <Star className="w-3 h-3 fill-gold text-gold inline mr-1" />}
                      {art.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {categories && (
            <div>
              <label className="block text-xs font-bold mb-1">
                Kategori Tiket & Harga Early Bird {isEditMode && '(Sesuaikan Kuota & Harga)'}
              </label>
              {categories.map((cat, idx) => (
                <div key={idx} className="p-3 border border-gray-200 dark:border-obsidian-border rounded-xl mb-3 space-y-3 bg-gray-50/50 dark:bg-obsidian-surface/50">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400">
                      Kategori #{idx + 1}
                    </span>
                    {categories.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          removeCategory
                            ? removeCategory(idx)
                            : setCategories(categories.filter((_, i) => i !== idx))
                        }
                        title="Hapus Kategori"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-oxblood dark:text-red-400 hover:bg-oxblood/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] text-gray-500 dark:text-gray-400 mb-0.5">Nama Kategori</label>
                      <input
                        type="text"
                        value={cat.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          handleCategoryChange(idx, 'name', val);
                          // Auto-detect seatingType if not manually set
                          const n = val.toLowerCase();
                          const isStanding = n.includes('fest') || n.includes('stand') || n.includes('general') || n.includes('ga') || n.includes('bebas');
                          if (!cat._manualSeating) {
                            handleCategoryChange(idx, 'seatingType', isStanding ? 'STANDING' : 'SEATED');
                          }
                        }}
                        placeholder="Nama (VIP, FESTIVAL)"
                        className="p-2 rounded-lg text-xs border border-gray-300 dark:border-obsidian-border bg-white dark:bg-obsidian w-full"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-500 dark:text-gray-400 mb-0.5">Harga Normal (Rp)</label>
                      <input
                        type="number"
                        value={cat.price}
                        onChange={(e) => handleCategoryChange(idx, 'price', e.target.value)}
                        placeholder="Harga (Rp)"
                        className="p-2 rounded-lg text-xs border border-gray-300 dark:border-obsidian-border bg-white dark:bg-obsidian w-full"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-500 dark:text-gray-400 mb-0.5">Kapasitas Kuota</label>
                      <input
                        type="number"
                        value={cat.totalSeats}
                        onChange={(e) => handleCategoryChange(idx, 'totalSeats', e.target.value)}
                        placeholder="Total Kuota"
                        className="p-2 rounded-lg text-xs border border-gray-300 dark:border-obsidian-border bg-white dark:bg-obsidian w-full"
                        required
                      />
                    </div>
                  </div>

                  {/* Per-Category Seating Option */}
                  <div className="flex items-center justify-between pt-1 border-t border-gray-200/60 dark:border-obsidian-border/60">
                    <span className="text-[11px] font-bold text-gray-600 dark:text-gray-300">
                      Tipe Tempat Nonton:
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          handleCategoryChange(idx, '_manualSeating', true);
                          handleCategoryChange(idx, 'seatingType', 'SEATED');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 ${
                          (cat.seatingType || 'SEATED') === 'SEATED'
                            ? 'bg-gold/20 text-gold border border-gold/40 shadow-sm'
                            : 'bg-gray-100 dark:bg-obsidian-dark text-gray-400 hover:text-gray-200 border border-transparent'
                        }`}
                      >
                        <Armchair className="w-3.5 h-3.5" /> Kursi Bernomor (Seated)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleCategoryChange(idx, '_manualSeating', true);
                          handleCategoryChange(idx, 'seatingType', 'STANDING');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5 ${
                          cat.seatingType === 'STANDING'
                            ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40 shadow-sm'
                            : 'bg-gray-100 dark:bg-obsidian-dark text-gray-400 hover:text-gray-200 border border-transparent'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" /> Area Bebas (Standing)
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <input
                      type="number"
                      value={cat.earlyBirdPrice}
                      onChange={(e) => handleCategoryChange(idx, 'earlyBirdPrice', e.target.value)}
                      placeholder="Harga Promo (Opsional)"
                      className="p-2 rounded-lg text-xs border border-gray-300 dark:border-obsidian-border bg-white dark:bg-obsidian w-full"
                    />
                    <input
                      type="datetime-local"
                      value={cat.earlyBirdStartDate}
                      onChange={(e) => handleCategoryChange(idx, 'earlyBirdStartDate', e.target.value)}
                      title="Tanggal Mulai Promo"
                      className="p-2 rounded-lg text-xs border border-gray-300 dark:border-obsidian-border bg-white dark:bg-obsidian w-full"
                    />
                    <input
                      type="datetime-local"
                      value={cat.earlyBirdEndDate}
                      onChange={(e) => handleCategoryChange(idx, 'earlyBirdEndDate', e.target.value)}
                      title="Tanggal Berakhir Promo"
                      className="p-2 rounded-lg text-xs border border-gray-300 dark:border-obsidian-border bg-white dark:bg-obsidian w-full"
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={addCategory}
                className="text-xs font-bold text-gold hover:underline mt-1"
              >
                + Tambah Kategori
              </button>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-xl gold-gradient-btn text-obsidian font-extrabold text-xs shadow-gold-glow mt-6"
          >
            {isEditMode ? 'Simpan Perubahan' : 'Simpan & Publish Event'}
          </button>
        </form>
      </div>
    </div>
  );
}
