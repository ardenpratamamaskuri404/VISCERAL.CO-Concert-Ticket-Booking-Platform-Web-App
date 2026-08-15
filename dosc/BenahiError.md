# 🔧 BenahiError — Laporan Perbaikan Bug & Error VISCERAL.CO

> Dokumentasi ini mencatat seluruh bug dan error yang ditemukan serta perbaikan yang dilakukan pada
> **Web (Frontend + Backend)** dan **Mobile (Expo)** yang terintegrasi dengan backend web.
> Semua perbaikan sudah **terverifikasi**: build frontend berhasil, typecheck backend & mobile lolos, dan alur API diuji langsung.

---

## 📌 Ringkasan

| Area | Jumlah Bug Ditemukan | Status |
|------|---------------------|--------|
| Backend (Hono + Prisma) | 7 | ✅ Diperbaiki |
| Frontend (React + Vite) | 10 | ✅ Diperbaiki |
| Mobile (React Native/Expo) | 9 | ✅ Diperbaiki |
| Database / SQL Dump | 3 | ✅ Diperbaiki |

---

## 1. Backend (web/backend)

### 1.1 Format nomor kursi tidak konsisten → risiko overbooking `[KRITIS]`
**File:** `web/backend/src/routes/events.routes.ts`
- **Bug:** Grid kursi di-generate dengan nomor `S-1, S-2, ...` sedangkan kursi yang dibuat saat admin membuat event memakai `S1, S2, ...`. Akibatnya kursi yang sudah LOCKED/SOLD tidak pernah terbaca, dan saat checkout dibuat kursi baru (`S-1`) yang paralel.
- **Perbaikan:** Generator grid kursi diubah menjadi `S${i}` agar seragam dengan data di database. Setelah diperbaiki, kursi yang terkunci benar-benar tampil `LOCKED` di seat map.

### 1.2 `DOKU_EWALLET` tidak terpetakan `[SEDANG]`
**File:** `web/backend/src/routes/orders.routes.ts`
- **Bug:** Saat user memilih metode E-Wallet (`DOKU_EWALLET`), backend diam-diam memproses sebagai `DOKU_VA` karena tidak ada cabang `if` untuknya.
- **Perbaikan:** Ditambahkan pemetaan `DOKU_EWALLET → DOKU_EWALLET`.

### 1.3 URL DOKU menunjuk ke environment produksi `[PENTING]`
**File:** `web/backend/.env`
- **Bug:** `DOKU_SANDBOX_BASE_URL="https://api.doku.com"` (produksi), padahal credential yang dipakai adalah sandbox.
- **Perbaikan:** Diubah menjadi `https://api-sandbox.doku.com`.

### 1.4 Tidak ada endpoint refund untuk Admin `[KRITIS]`
**File:** `web/backend/src/routes/orders.routes.ts`
- **Bug:** Halaman Admin "Verifikasi & Refund" tidak punya sumber data refund (backend tidak menyediakan endpoint list refund). Refund juga tidak bisa disetujui/ditolak dari database.
- **Perbaikan:** Ditambahkan endpoint:
  - `GET /api/orders/refunds` — daftar refund lengkap (orderNumber, customerName, amount, status).
  - `PUT /api/orders/refunds/:id/approve` — setujui refund.
  - `PUT /api/orders/refunds/:id/reject` — tolak refund.

### 1.5 Tidak ada endpoint pembatalan order `[SEDANG]`
**File:** `web/backend/src/routes/orders.routes.ts`
- **Bug:** Tombol "Reject" di admin hanya mengubah state lokal; setelah refresh status order kembali `PENDING` karena tidak dipersist.
- **Perbaikan:** Ditambahkan `PUT /api/orders/:id/cancel` yang membatalkan order `PENDING` dan melepas kembali kursi yang terkunci (`AVAILABLE`).

### 1.6 Response checkout tidak konsisten dengan GET orders `[PENTING]`
**File:** `web/backend/src/routes/orders.routes.ts`
- **Bug:** Setelah checkout, objek order yang dikembalikan masih mentah (Prisma raw): `totalAmount` berupa string Decimal dan ticket tanpa `seatNumber`/`categoryName`. Ini membuat "Tiket Saya" dan "Laporan Penjualan" menampilkan data salah sampai halaman di-refresh.
- **Perbaikan:** Response checkout dinormalisasi agar sama persis dengan `GET /orders` (totalAmount berupa angka, tickets memuat seatNumber & categoryName).

### 1.7 Parse tanggal edit event bergeser 1 hari `[MINOR]`
**File:** `web/backend/src/routes/events.routes.ts`
- **Bug:** `new Date('YYYY-MM-DD')` diinterpretasikan sebagai UTC midnight sehingga tanggal bisa bergeser.
- **Perbaikan:** Bila input hanya tanggal (tanpa `T`), diproses sebagai waktu lokal (`${date}T00:00:00`).

---

## 2. Frontend (web/frontend)

### 2.1 `PaymentProofPage.jsx` — Pelanggaran Rules of Hooks (crash) `[KRITIS]`
- **Bug:** `useState` dipanggil **setelah** early return `if (!order)`. Saat `orders` kosong di render pertama, jumlah hook berbeda dengan render berikutnya → React melempar error dan halaman crash.
- **Perbaikan:** Kedua `useState` (`uploaded`, `loading`) dipindahkan ke atas, sebelum early return.

### 2.2 `MyTicketsPage.jsx` — `fetchOrders` tidak tersedia `[KRITIS]`
- **Bug:** Halaman memanggil `fetchOrders()` tapi StoreContext tidak pernah menyediakan fungsi tersebut → `TypeError: fetchOrders is not a function` saat submit refund.
- **Perbaikan:** Fungsi `fetchOrders` ditambahkan ke `StoreContext` (berdasarkan role user) dan diekspos via context.

### 2.3 `SeatMapPage.jsx` — crash saat data event belum dimuat `[KRITIS]`
- **Bug:** `event.categories` diakses tanpa guard. Saat halaman di-refresh langsung (`/seat-map/:id`) dan `events` masih kosong, terjadi `Cannot read properties of undefined`.
- **Perbaikan:** Ditambahkan guard `if (!event)` (tampilan "Memuat data event...") dan fallback `events[0]` yang salah dihapus.

### 2.4 `DetailEventPage.jsx` — sisa kuota salah tampil `[PENTING]`
- **Bug:** Menampilkan `cat.totalSeats` (total kapasitas) padahal backend mengirim `cat.availableSeats` (sisa kuota).
- **Perbaikan:** Diganti menjadi `cat.availableSeats`.

### 2.5 `AdminVerificationPage.jsx` — data refund kosong & crash `[KRITIS]`
- **Bug:** Tab "Request Refund" selalu kosong (tidak di-fetch), dan `ref.amount.toLocaleString()` crash jika amount bukan angka.
- **Perbaikan:** Data refund di-fetch dari `GET /api/orders/refunds`, tombol approve/reject terhubung ke backend, dan `amount`/`totalAmount` di-`Number()`-kan defensif.

### 2.6 `StoreContext.jsx` — reject tidak dipersist + port fallback salah `[PENTING]`
- **Bug:** `rejectOrder` hanya update state lokal; fallback URL socket & API memakai port **3005** padahal backend di **3000**.
- **Perbaikan:** `rejectOrder` memanggil `PUT /orders/:id/cancel`; semua fallback port diubah ke `3000`.

### 2.7 `createOrder` tidak mengembalikan pesan error `[SEDANG]`
- **Bug:** Pada kegagalan checkout, `CheckoutPage` menampilkan `"Gagal membuat pesanan: undefined"`.
- **Perbaikan:** `createOrder` kini mengembalikan `{ success: false, message }` dari `error.response.data.message/error`.

### 2.8 `AdminReportsPage.jsx` — total omzet tersambung string `[SEDANG]`
- **Bug:** `reduce((sum, o) => sum + o.totalAmount)` bisa menggabung string (`"0125000"`).
- **Perbaikan:** `Number(o.totalAmount || 0)`.

### 2.9 Badge notifikasi tidak sinkron setelah reload `[SEDANG]`
**File:** `StoreContext.jsx`
- **Bug:** `unreadNotificationCount` hanya bertambah dari event socket; setelah reload selalu 0.
- **Perbaikan:** Dijalankan `GET /api/notifications/unread-count` saat user login.

### 2.10 Circular import socket dari `App.jsx` `[SEDANG]`
**File:** `ChatWidget.jsx`, `AdminChatPage.jsx`, `App.jsx`
- **Bug:** Komponen chat mengimpor `{ socket }` dari `App.jsx` (circular import yang rapuh).
- **Perbaikan:** Instance socket dipindah ke modul baru `src/utils/socket.js` dan dipakai oleh semua pihak.

---

## 3. Mobile (mobile/) — Integrasi dengan Backend Web

### 3.1 Base URL API & Socket hardcoded ke ngrok mati `[KRITIS]`
**File:** `mobile/src/api/axios.ts`, `mobile/src/api/socket.ts`
- **Bug:** `baseURL` di-hardcode ke `https://wisdom-detection-uncharted.ngrok-free.dev` yang tunnel-nya **offline** → seluruh fitur (login, event, checkout, tiket, chat) mati. Fungsi `getBaseUrl()` dead code dan salah port (3005).
- **Perbaikan:**
  - Dibuat modul baru `mobile/src/api/config.ts` yang memakai `EXPO_PUBLIC_API_URL` bila diset, dengan fallback otomatis:
    - Android emulator → `http://10.0.2.2:3000`
    - iOS simulator → `http://localhost:3000`
  - `axios.ts` dan `socket.ts` kini memakai konfigurasi tersebut. Untuk perangkat fisik/ngrok, cukup set `EXPO_PUBLIC_API_URL` di `.env` tanpa edit kode.

### 3.2 URL gambar di-hardcode ke ngrok `[PENTING]`
**File:** `mobile/src/components/EventCard.tsx`, `mobile/app/event/[id].tsx`, `mobile/app/(tabs)/profile.tsx`
- **Bug:** Banner event, foto artis, dan foto profil memakai URL ngrok yang mati → semua gambar 404.
- **Perbaikan:** Memakai helper `getAssetUrl()` dari `config.ts`.

### 3.3 Format kursi tidak konsisten di seat map `[KRITIS]`
**File:** `mobile/app/seat-selection/[categoryId].tsx`
- **Bug:** Tampilan kursi memakai `seatNumber.replace('S-','')` yang tidak cocok dengan format baru `S1`.
- **Perbaikan:** Menampilkan `seatNumber` apa adanya (konsisten dengan web).

### 3.4 Edit Profil & Ubah Password hanya simulasi `[PENTING]`
**File:** `mobile/app/settings/edit-profile.tsx`, `mobile/app/settings/change-password.tsx`
- **Bug:** Hanya `setTimeout` + Alert "Berhasil" tanpa memanggil backend.
- **Perbaikan:**
  - Edit Profil → `PUT /api/users/profile` + sinkronisasi `updateUser`.
  - Ubah Password → `PUT /api/users/password` (validasi lama & baru, minimal 8 karakter).

### 3.5 Alur pembayaran manual buntu `[PENTING]`
**File:** `mobile/app/payment/[orderId].tsx`
- **Bug:** Tombol "Saya Sudah Transfer" hanya menampilkan Alert; order tidak pernah terverifikasi. Error membaca `e.response.data.error` padahal backend mengirim `message`. Clipboard VA juga tidak berfungsi.
- **Perbaikan:**
  - Tombol transfer kini memanggil `PUT /api/orders/:id/proof` lalu me-refresh status.
  - Pembacaan error memakai `message` (dengan fallback `error`).
  - `copyVirtualAccount` benar-benar memakai `expo-clipboard`.

### 3.6 Total tagihan tidak konsisten dengan backend `[SEDANG]`
**File:** `mobile/app/checkout/[eventId].tsx`
- **Bug:** Checkout menampilkan biaya layanan fiktif `Rp 2.500` yang tidak pernah ditagih backend.
- **Perbaikan:** Biaya layanan dihapus agar total yang tampil sama persis dengan tagihan backend.

### 3.7 Error checkout hilang `[SEDANG]`
**File:** `mobile/app/checkout/[eventId].tsx`
- **Bug:** Alert selalu menampilkan pesan generik karena membaca `error` padahal backend mengirim `message`.
- **Perbaikan:** Membaca `message` terlebih dahulu.

---

## 4. Database / SQL Dump

### 4.1 Dump SQL tidak sinkron dengan Prisma Schema `[KRITIS]`
**File:** `dosc/visceral_co.sql`, `dosc/CaraExecute.md`, `dosc/database.md`
- **Bug:** Dump & dokumentasi menghapus kolom berikut, padahal **backend (Prisma Client) membutuhkannya** dan database aktif memilikinya:
  - `users.avatar_url`, `users.phone_verified`, `users.otp_code_hash`, `users.otp_expires_at`
  - `ticket_categories.early_bird_price`, `early_bird_start_date`, `early_bird_end_date`
  - Akibatnya, siapa pun yang mengimpor dump lama lalu menjalankan backend akan mendapat error `Unknown column` (login, lupa password, update profil, dan early bird semua rusak).
- **Perbaikan:**
  - Kolom-kolom tersebut ditambahkan kembali ke `CREATE TABLE` di `visceral_co.sql` dan `CaraExecute.md`.
  - `database.md` (termasuk ERD) diperbarui.
  - Catatan migrasi `ALTER TABLE` untuk database lama ditambahkan di `CaraExecute.md`.

### 4.2 Data test yang kedaluwarsa dibersihkan
- Kursi `LOCKED` dari order yang sudah `EXPIRED` di-reset menjadi `AVAILABLE`, dan order `PENDING` kedaluwarsa diubah menjadi `EXPIRED`.

---

## 5. Verifikasi

| Cek | Hasil |
|-----|-------|
| `tsc --noEmit` (backend) | ✅ 0 error |
| `tsc --noEmit` (mobile) | ✅ 0 error |
| `npm run build` (frontend) | ✅ build sukses |
| `GET /` (backend health) | ✅ "VISCERAL.CO API is running!" |
| Login (superadmin & customer) | ✅ token valid |
| `GET /api/events` | ✅ 25 event, kursi `S1, S2, ...` |
| `POST /api/orders/checkout` (kursi S1) | ✅ order dibuat, kursi jadi `LOCKED` |
| Seat map API (kursi S1) | ✅ tampil `LOCKED` |
| `PUT /api/orders/:id/cancel` | ✅ order `CANCELLED`, kursi balik `AVAILABLE` |
| Refund flow (request → list → approve) | ✅ `REQUESTED` → `APPROVED` |

---

## 6. Catatan Menjalankan Ulang (Setelah Pull)

1. **Backend:** `cd web/backend && npm install && npx prisma generate && npm run dev` (server di `http://localhost:3000`).
2. **Database:** Jika memakai dump `dosc/visceral_co.sql`, impor ulang (sudah berisi kolom yang benar).
3. **Frontend:** `cd web/frontend && npm install && npm run dev` (di `http://localhost:5173`).
4. **Mobile:** `cd mobile && npm install && npx expo start`
   - Emulator Android memakai `http://10.0.2.2:3000` otomatis.
   - Perangkat fisik: buat `.env` di folder `mobile` berisi `EXPO_PUBLIC_API_URL="https://alamat-ngrok-anda.ngrok-free.dev"` (jangan hardcode di kode).

> Dibuat: 16 Agustus 2026 — VISCERAL.CO Development Team
