# 📊 Database Schema — Visceral.CO Concert Ticketing System

> **Database**: `visceral_co`  
> **Engine**: MySQL 8.x (InnoDB)  
> **Charset**: `utf8mb4` / `utf8mb4_unicode_ci`

---

## 📐 Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ orders : "places"
    users ||--o{ audit_logs : "performs"
    users ||--o{ events : "creates"
    users ||--o{ chat_messages : "sends"
    users ||--o{ chat_messages : "receives"
    users ||--o{ notifications : "has"
    
    events ||--o{ event_artists : "features"
    artists ||--o{ event_artists : "performs_at"
    events ||--o{ ticket_categories : "has"
    
    ticket_categories ||--o{ seats : "contains"
    
    orders ||--o{ tickets : "generates"
    orders ||--o| refunds : "may_have"
    
    ticket_categories ||--o{ tickets : "categorizes"
    seats ||--o| tickets : "assigned_to"

    users {
        VARCHAR id PK
        VARCHAR email UK
        VARCHAR password
        VARCHAR full_name
        VARCHAR phone_number
        VARCHAR avatar_url
        BOOLEAN phone_verified
        VARCHAR otp_code_hash
        DATETIME otp_expires_at
        ENUM role
        DATETIME created_at
        DATETIME updated_at
    }
    
    artists {
        VARCHAR id PK
        VARCHAR name
        TEXT bio
        VARCHAR photo_url
        DATETIME created_at
    }
    
    events {
        VARCHAR id PK
        VARCHAR title
        TEXT description
        VARCHAR venue_name
        DATETIME event_date
        VARCHAR banner_url
        ENUM status
        BOOLEAN sales_closed
        BOOLEAN is_seated
        VARCHAR created_by_id FK
        DATETIME created_at
        DATETIME updated_at
    }
    
    event_artists {
        VARCHAR event_id PK_FK
        VARCHAR artist_id PK_FK
        BOOLEAN is_headliner
    }
    
    ticket_categories {
        VARCHAR id PK
        VARCHAR event_id FK
        VARCHAR name
        DECIMAL price
        INT total_seats
        DATETIME sales_start_date
        DATETIME sales_end_date
        DECIMAL early_bird_price
        DATETIME early_bird_start_date
        DATETIME early_bird_end_date
        DATETIME created_at
    }
    
    seats {
        VARCHAR id PK
        VARCHAR category_id FK
        VARCHAR seat_number
        ENUM status
        DATETIME locked_until
        VARCHAR locked_by_user_id
    }
    
    orders {
        VARCHAR id PK
        VARCHAR order_number UK
        VARCHAR customer_id FK
        DECIMAL total_amount
        ENUM status
        VARCHAR payment_proof
        ENUM payment_method
        VARCHAR doku_reference_id UK
        VARCHAR payment_channel
        DATETIME expires_at
        DATETIME created_at
        DATETIME updated_at
    }
    
    tickets {
        VARCHAR id PK
        VARCHAR order_id FK
        VARCHAR category_id FK
        VARCHAR seat_id FK_UK
        VARCHAR ticket_code UK
        ENUM status
        DATETIME checked_in_at
        VARCHAR checked_in_by_admin FK
        DATETIME created_at
    }
    
    refunds {
        VARCHAR id PK
        VARCHAR order_id FK_UK
        TEXT reason
        ENUM status
        VARCHAR processed_by
        DATETIME created_at
        DATETIME updated_at
    }
    
    audit_logs {
        VARCHAR id PK
        VARCHAR user_id FK
        VARCHAR action
        VARCHAR entity_id
        JSON metadata
        DATETIME created_at
    }
    
    notifications {
        VARCHAR id PK
        VARCHAR user_id FK
        VARCHAR title
        TEXT message
        VARCHAR type
        BOOLEAN is_read
        DATETIME created_at
    }
    
    chat_messages {
        VARCHAR id PK
        VARCHAR sender_id FK
        VARCHAR receiver_id FK
        TEXT message
        BOOLEAN is_read
        DATETIME created_at
    }
```

---

## 📋 Daftar Tabel

| No | Tabel | Deskripsi |
|----|-------|-----------|
| 1 | `users` | Data pengguna (Superadmin, Admin, Customer) |
| 2 | `artists` | Data artis/band yang tampil |
| 3 | `events` | Data event konser |
| 4 | `event_artists` | Relasi many-to-many antara event dan artis |
| 5 | `ticket_categories` | Kategori tiket per event (VIP, CAT 1, dll) |
| 6 | `seats` | Data kursi per kategori tiket |
| 7 | `orders` | Data pemesanan tiket |
| 8 | `tickets` | Data tiket yang terbit |
| 9 | `refunds` | Data permintaan refund |
| 10 | `audit_logs` | Log aktivitas admin/user |
| 11 | `notifications` | Notifikasi untuk user |
| 12 | `chat_messages` | Pesan chat antar user |

---

## 🔑 Detail Tabel

### 1. `users`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `email` | VARCHAR(150) | UNIQUE, NOT NULL | Email login |
| `password` | VARCHAR(255) | NOT NULL | Bcrypt hash |
| `full_name` | VARCHAR(150) | NOT NULL | Nama lengkap |
| `phone_number` | VARCHAR(20) | NULL | Nomor telepon |
| `avatar_url` | VARCHAR(500) | NULL | URL foto profil |
| `phone_verified` | BOOLEAN | NOT NULL, DEFAULT FALSE | Status verifikasi nomor HP |
| `otp_code_hash` | VARCHAR(255) | NULL | Hash kode OTP (lupa password) |
| `otp_expires_at` | DATETIME(3) | NULL | Waktu kedaluwarsa OTP |
| `role` | ENUM | NOT NULL, DEFAULT 'CUSTOMER' | `CUSTOMER`, `ADMIN`, `SUPERADMIN` |
| `created_at` | DATETIME(3) | NOT NULL | Timestamp dibuat |
| `updated_at` | DATETIME(3) | NOT NULL | Timestamp diupdate |

**Index**: `idx_users_email` pada kolom `email`

---

### 2. `artists`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `name` | VARCHAR(150) | NOT NULL | Nama artis |
| `bio` | TEXT | NULL | Biografi singkat |
| `photo_url` | VARCHAR(500) | NULL | URL foto artis |
| `created_at` | DATETIME(3) | NOT NULL | Timestamp dibuat |

---

### 3. `events`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `title` | VARCHAR(200) | NOT NULL | Judul event |
| `description` | TEXT | NOT NULL | Deskripsi event |
| `venue_name` | VARCHAR(200) | NOT NULL | Nama venue |
| `event_date` | DATETIME(3) | NOT NULL | Tanggal & jam event |
| `banner_url` | VARCHAR(500) | NULL | URL banner |
| `status` | ENUM | NOT NULL, DEFAULT 'DRAFT' | `DRAFT`, `PUBLISHED`, `ARCHIVED` |
| `sales_closed` | BOOLEAN | NOT NULL, DEFAULT FALSE | Penjualan ditutup? |
| `is_seated` | BOOLEAN | NOT NULL, DEFAULT TRUE | Ada seat map? |
| `created_by_id` | VARCHAR(36) | FK → `users.id` | Pembuat event |
| `created_at` | DATETIME(3) | NOT NULL | Timestamp dibuat |
| `updated_at` | DATETIME(3) | NOT NULL | Timestamp diupdate |

**Index**: `idx_events_date`, `idx_events_status`  
**FK**: `created_by_id` → `users(id)` ON DELETE RESTRICT

---

### 4. `event_artists`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `event_id` | VARCHAR(36) | PK, FK → `events.id` | ID Event |
| `artist_id` | VARCHAR(36) | PK, FK → `artists.id` | ID Artis |
| `is_headliner` | BOOLEAN | NOT NULL, DEFAULT FALSE | Headliner? |

**Composite PK**: `(event_id, artist_id)`  
**FK**: Cascade on DELETE & UPDATE

---

### 5. `ticket_categories`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `event_id` | VARCHAR(36) | FK → `events.id` | ID Event |
| `name` | VARCHAR(100) | NOT NULL | Nama kategori (VIP, CAT 1, dll) |
| `price` | DECIMAL(12,2) | NOT NULL | Harga tiket |
| `total_seats` | INT | NOT NULL | Total kapasitas kursi |
| `sales_start_date` | DATETIME(3) | NULL | Mulai penjualan |
| `sales_end_date` | DATETIME(3) | NULL | Akhir penjualan |
| `early_bird_price` | DECIMAL(12,2) | NULL | Harga Early Bird |
| `early_bird_start_date` | DATETIME(3) | NULL | Mulai periode Early Bird |
| `early_bird_end_date` | DATETIME(3) | NULL | Akhir periode Early Bird |
| `created_at` | DATETIME(3) | NOT NULL | Timestamp dibuat |

**Index**: `idx_ticket_categories_event`  
**FK**: `event_id` → `events(id)` ON DELETE CASCADE

---

### 6. `seats`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `category_id` | VARCHAR(36) | FK → `ticket_categories.id` | ID Kategori |
| `seat_number` | VARCHAR(20) | UNIQUE(category_id, seat_number) | Nomor kursi |
| `status` | ENUM | NOT NULL, DEFAULT 'AVAILABLE' | `AVAILABLE`, `LOCKED`, `SOLD` |
| `locked_until` | DATETIME(3) | NULL | Lock expire time |
| `locked_by_user_id` | VARCHAR(36) | NULL | User yang lock |

**Unique**: `(category_id, seat_number)`  
**Index**: `idx_seats_category`, `idx_seats_status`

---

### 7. `orders`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `order_number` | VARCHAR(50) | UNIQUE, NOT NULL | Nomor order (VSC-YYYYMMDD-XXXX) |
| `customer_id` | VARCHAR(36) | FK → `users.id` | ID Customer |
| `total_amount` | DECIMAL(12,2) | NOT NULL | Total bayar |
| `status` | ENUM | NOT NULL, DEFAULT 'PENDING' | `PENDING`, `PAID`, `CANCELLED`, `EXPIRED` |
| `payment_proof` | VARCHAR(500) | NULL | Bukti bayar (manual) |
| `payment_method` | ENUM | NOT NULL, DEFAULT 'MANUAL_TRANSFER' | Metode bayar |
| `doku_reference_id` | VARCHAR(100) | UNIQUE, NULL | Ref ID dari DOKU |
| `payment_channel` | VARCHAR(50) | NULL | Channel pembayaran |
| `expires_at` | DATETIME(3) | NOT NULL | Batas waktu bayar |
| `created_at` | DATETIME(3) | NOT NULL | Timestamp dibuat |
| `updated_at` | DATETIME(3) | NOT NULL | Timestamp diupdate |

**Payment Method**: `MANUAL_TRANSFER`, `DOKU_VA`, `DOKU_QRIS`, `DOKU_EWALLET`  
**Index**: `idx_orders_customer`, `idx_orders_status`

---

### 8. `tickets`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `order_id` | VARCHAR(36) | FK → `orders.id` | ID Order |
| `category_id` | VARCHAR(36) | FK → `ticket_categories.id` | ID Kategori |
| `seat_id` | VARCHAR(36) | FK, UNIQUE, NULL | ID Kursi (null jika non-seated) |
| `ticket_code` | VARCHAR(50) | UNIQUE, NOT NULL | Kode QR tiket |
| `status` | ENUM | NOT NULL, DEFAULT 'ACTIVE' | `ACTIVE`, `CHECKED_IN`, `CANCELLED` |
| `checked_in_at` | DATETIME(3) | NULL | Waktu check-in |
| `checked_in_by_admin` | VARCHAR(36) | FK → `users.id`, NULL | Admin yang scan |
| `created_at` | DATETIME(3) | NOT NULL | Timestamp dibuat |

**Index**: `idx_tickets_order`

---

### 9. `refunds`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `order_id` | VARCHAR(36) | FK, UNIQUE → `orders.id` | 1 refund per order |
| `reason` | TEXT | NOT NULL | Alasan refund |
| `status` | ENUM | NOT NULL, DEFAULT 'REQUESTED' | `REQUESTED`, `APPROVED`, `REJECTED` |
| `processed_by` | VARCHAR(36) | NULL | Admin yg proses |
| `created_at` | DATETIME(3) | NOT NULL | Timestamp dibuat |
| `updated_at` | DATETIME(3) | NOT NULL | Timestamp diupdate |

---

### 10. `audit_logs`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `user_id` | VARCHAR(36) | FK → `users.id` | Pelaku aksi |
| `action` | VARCHAR(100) | NOT NULL | Tipe aksi (CREATE_ORDER, CHECKIN_TICKET, dll) |
| `entity_id` | VARCHAR(36) | NULL | ID entitas terkait |
| `metadata` | JSON | NULL | Detail tambahan |
| `created_at` | DATETIME(3) | NOT NULL | Timestamp dibuat |

**Index**: `idx_audit_logs_user`

---

### 11. `notifications`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `user_id` | VARCHAR(36) | FK → `users.id` | Penerima notif |
| `title` | VARCHAR(191) | NOT NULL | Judul notifikasi |
| `message` | TEXT | NOT NULL | Isi pesan |
| `type` | VARCHAR(191) | NOT NULL | Tipe (ORDER, REFUND, dll) |
| `is_read` | BOOLEAN | NOT NULL, DEFAULT FALSE | Sudah dibaca? |
| `created_at` | DATETIME(3) | NOT NULL | Timestamp dibuat |

---

### 12. `chat_messages`

| Kolom | Tipe | Constraint | Keterangan |
|-------|------|-----------|------------|
| `id` | VARCHAR(36) | PRIMARY KEY | UUID |
| `sender_id` | VARCHAR(36) | FK → `users.id` | Pengirim |
| `receiver_id` | VARCHAR(36) | FK → `users.id`, NULL | Penerima (null = broadcast ke admin) |
| `message` | TEXT | NOT NULL | Isi pesan |
| `is_read` | BOOLEAN | NOT NULL, DEFAULT FALSE | Sudah dibaca? |
| `created_at` | DATETIME(3) | NOT NULL | Timestamp dibuat |

---

## 👤 Default User Accounts

| Role | Email | Password | Keterangan |
|------|-------|----------|------------|
| SUPERADMIN | `superadmin@visceral.co` | `superadmin123` | Full access |
| ADMIN | `admin@visceral.co` | `admin123` | Operational admin |
| CUSTOMER | `dandi@visceral.co` | `dandi123` | Sample customer |

---

## 📊 Ringkasan Data Seed

| Tabel | Jumlah Record |
|-------|--------------|
| `users` | 3 |
| `artists` | 20 |
| `events` | 25 |
| `event_artists` | 35 |
| `ticket_categories` | 72 |
| `seats` | 0 (dibuat dinamis saat order) |
| `orders` | 0 (data transaksi) |
| `tickets` | 0 (data transaksi) |
| `refunds` | 0 (data transaksi) |
| `audit_logs` | 0 (data log) |
| `notifications` | 0 (data notif) |
| `chat_messages` | 0 (data chat) |

> **Note**: Tabel transaksional (orders, tickets, seats, dll) akan terisi otomatis saat sistem digunakan.
