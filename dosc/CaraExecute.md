# 🚀 Cara Execute Database Visceral.CO

> Panduan langkah demi langkah untuk membuat dan mengisi database `visceral_co`.

---

## 📋 Prasyarat

- **MySQL** versi 8.x sudah terinstall dan running
- **MySQL Client** tersedia (MySQL Workbench, HeidiSQL, phpMyAdmin, atau terminal `mysql`)
- Pastikan user MySQL memiliki privilege `CREATE`, `INSERT`, `DROP`, `ALTER`

---

## 🔧 Cara Execute via Terminal (Recommended)

### Step 1: Buka Terminal / Command Prompt

```bash
# Windows (CMD / PowerShell)
mysql -u root -p

# Atau jika pakai Laragon, buka Terminal dari Laragon
```

### Step 2: Masukkan Password MySQL

Ketik password MySQL Anda (default Laragon biasanya kosong, langsung tekan Enter).

---

### Step 3: Buat Database

```sql
DROP DATABASE IF EXISTS visceral_co;
CREATE DATABASE visceral_co;
USE visceral_co;
```

---

### Step 4: Buat Tabel (Urutan Penting!)

> ⚠️ **PENTING**: Tabel harus dibuat **berurutan** karena ada Foreign Key dependencies.
> Urutan: `users` → `artists` → `events` → `event_artists` → `ticket_categories` → `seats` → `orders` → `tickets` → `refunds` → `audit_logs` → `notifications` → `chat_messages`

#### 4.1 — Tabel `users`

```sql
CREATE TABLE users (
  id            VARCHAR(36)  NOT NULL PRIMARY KEY,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password      VARCHAR(255) NOT NULL,
  full_name     VARCHAR(150) NOT NULL,
  phone_number  VARCHAR(20)  NULL,
  avatar_url    VARCHAR(500) NULL,
  phone_verified BOOLEAN     NOT NULL DEFAULT FALSE,
  otp_code_hash VARCHAR(255) NULL,
  otp_expires_at DATETIME(3) NULL,
  role          ENUM('CUSTOMER', 'ADMIN', 'SUPERADMIN') NOT NULL DEFAULT 'CUSTOMER',
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;

CREATE INDEX idx_users_email ON users(email);
```

#### 4.2 — Tabel `artists`

```sql
CREATE TABLE artists (
  id          VARCHAR(36)  NOT NULL PRIMARY KEY,
  name        VARCHAR(150) NOT NULL,
  bio         TEXT         NULL,
  photo_url   VARCHAR(500) NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;
```

#### 4.3 — Tabel `events`

```sql
CREATE TABLE events (
  id             VARCHAR(36)  NOT NULL PRIMARY KEY,
  title          VARCHAR(200) NOT NULL,
  description    TEXT         NOT NULL,
  venue_name     VARCHAR(200) NOT NULL,
  event_date     DATETIME(3)  NOT NULL,
  banner_url     VARCHAR(500) NULL,
  status         ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
  sales_closed   BOOLEAN      NOT NULL DEFAULT FALSE,
  is_seated      BOOLEAN      NOT NULL DEFAULT TRUE,
  created_by_id  VARCHAR(36)  NOT NULL,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  CONSTRAINT fk_events_creator
    FOREIGN KEY (created_by_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_events_date ON events(event_date);
CREATE INDEX idx_events_status ON events(status);
```

#### 4.4 — Tabel `event_artists`

```sql
CREATE TABLE event_artists (
  event_id     VARCHAR(36) NOT NULL,
  artist_id    VARCHAR(36) NOT NULL,
  is_headliner BOOLEAN     NOT NULL DEFAULT FALSE,

  PRIMARY KEY (event_id, artist_id),

  CONSTRAINT fk_event_artists_event
    FOREIGN KEY (event_id) REFERENCES events(id)
    ON DELETE CASCADE ON UPDATE CASCADE,

  CONSTRAINT fk_event_artists_artist
    FOREIGN KEY (artist_id) REFERENCES artists(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;
```

#### 4.5 — Tabel `ticket_categories`

```sql
CREATE TABLE ticket_categories (
  id               VARCHAR(36)   NOT NULL PRIMARY KEY,
  event_id         VARCHAR(36)   NOT NULL,
  name             VARCHAR(100)  NOT NULL,
  price            DECIMAL(12,2) NOT NULL,
  total_seats      INT           NOT NULL,
  sales_start_date DATETIME(3)   NULL,
  sales_end_date   DATETIME(3)   NULL,
  early_bird_price DECIMAL(12,2) NULL,
  early_bird_start_date DATETIME(3) NULL,
  early_bird_end_date   DATETIME(3) NULL,
  created_at       DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  CONSTRAINT fk_ticket_categories_event
    FOREIGN KEY (event_id) REFERENCES events(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_ticket_categories_event ON ticket_categories(event_id);
```

#### 4.6 — Tabel `seats`

```sql
CREATE TABLE seats (
  id                VARCHAR(36)  NOT NULL PRIMARY KEY,
  category_id       VARCHAR(36)  NOT NULL,
  seat_number       VARCHAR(20)  NOT NULL,
  status            ENUM('AVAILABLE', 'LOCKED', 'SOLD') NOT NULL DEFAULT 'AVAILABLE',
  locked_until      DATETIME(3)  NULL,
  locked_by_user_id VARCHAR(36)  NULL,

  CONSTRAINT fk_seats_category
    FOREIGN KEY (category_id) REFERENCES ticket_categories(id)
    ON DELETE CASCADE ON UPDATE CASCADE,

  CONSTRAINT uq_seats_category_number UNIQUE (category_id, seat_number)
) ENGINE=InnoDB;

CREATE INDEX idx_seats_category ON seats(category_id);
CREATE INDEX idx_seats_status ON seats(status);
```

#### 4.7 — Tabel `orders`

```sql
CREATE TABLE orders (
  id                VARCHAR(36)   NOT NULL PRIMARY KEY,
  order_number      VARCHAR(50)   NOT NULL UNIQUE,
  customer_id       VARCHAR(36)   NOT NULL,
  total_amount      DECIMAL(12,2) NOT NULL,
  status            ENUM('PENDING', 'PAID', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
  payment_proof     VARCHAR(500)  NULL,
  payment_method    ENUM('MANUAL_TRANSFER', 'DOKU_VA', 'DOKU_QRIS', 'DOKU_EWALLET') NOT NULL DEFAULT 'MANUAL_TRANSFER',
  doku_reference_id VARCHAR(100)  NULL UNIQUE,
  payment_channel   VARCHAR(50)   NULL,
  expires_at        DATETIME(3)   NOT NULL,
  created_at        DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  CONSTRAINT fk_orders_customer
    FOREIGN KEY (customer_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_orders_status ON orders(status);
```

#### 4.8 — Tabel `tickets`

```sql
CREATE TABLE tickets (
  id                    VARCHAR(36)  NOT NULL PRIMARY KEY,
  order_id              VARCHAR(36)  NOT NULL,
  category_id           VARCHAR(36)  NOT NULL,
  seat_id               VARCHAR(36)  NULL UNIQUE,
  ticket_code           VARCHAR(50)  NOT NULL UNIQUE,
  status                ENUM('ACTIVE', 'CHECKED_IN', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
  checked_in_at         DATETIME(3)  NULL,
  checked_in_by_admin   VARCHAR(36)  NULL,
  created_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  CONSTRAINT fk_tickets_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON DELETE CASCADE ON UPDATE CASCADE,

  CONSTRAINT fk_tickets_category
    FOREIGN KEY (category_id) REFERENCES ticket_categories(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,

  CONSTRAINT fk_tickets_seat
    FOREIGN KEY (seat_id) REFERENCES seats(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,

  CONSTRAINT fk_tickets_admin_scanner
    FOREIGN KEY (checked_in_by_admin) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_tickets_order ON tickets(order_id);
```

#### 4.9 — Tabel `refunds`

```sql
CREATE TABLE refunds (
  id            VARCHAR(36)  NOT NULL PRIMARY KEY,
  order_id      VARCHAR(36)  NOT NULL UNIQUE,
  reason        TEXT         NOT NULL,
  status        ENUM('REQUESTED', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'REQUESTED',
  processed_by  VARCHAR(36)  NULL,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  CONSTRAINT fk_refunds_order
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;
```

#### 4.10 — Tabel `audit_logs`

```sql
CREATE TABLE audit_logs (
  id         VARCHAR(36)  NOT NULL PRIMARY KEY,
  user_id    VARCHAR(36)  NOT NULL,
  action     VARCHAR(100) NOT NULL,
  entity_id  VARCHAR(36)  NULL,
  metadata   JSON         NULL,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  CONSTRAINT fk_audit_logs_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
```

#### 4.11 — Tabel `notifications`

```sql
CREATE TABLE notifications (
  id         VARCHAR(36)  NOT NULL PRIMARY KEY,
  user_id    VARCHAR(36)  NOT NULL,
  title      VARCHAR(191) NOT NULL,
  message    TEXT         NOT NULL,
  type       VARCHAR(191) NOT NULL,
  is_read    BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_notifications_user ON notifications(user_id);
```

#### 4.12 — Tabel `chat_messages`

```sql
CREATE TABLE chat_messages (
  id          VARCHAR(36)  NOT NULL PRIMARY KEY,
  sender_id   VARCHAR(36)  NOT NULL,
  receiver_id VARCHAR(36)  NULL,
  message     TEXT         NOT NULL,
  is_read     BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  CONSTRAINT fk_chat_sender
    FOREIGN KEY (sender_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,

  CONSTRAINT fk_chat_receiver
    FOREIGN KEY (receiver_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_chat_sender ON chat_messages(sender_id);
CREATE INDEX idx_chat_receiver ON chat_messages(receiver_id);
```

---

### Step 5: Insert Data Seed

> ⚠️ **Urutan INSERT juga penting!** Harus mengikuti dependency FK.

#### 5.1 — Insert Users

```sql
INSERT INTO users (id, email, password, full_name, phone_number, role) VALUES
('usr-superadmin-1', 'superadmin@visceral.co', '$2b$10$.67i1RWm9LHN08Lcdgn01O1hLMfHypyQmoCCDjEcL8dcqzmxRmPy.', 'Superadmin Visceral', '+628111222333', 'SUPERADMIN'),
('usr-admin-1', 'admin@visceral.co', '$2b$10$SZLyt.iNZYvOyMWO1jsDW.OCUBumZbH.wZ6MESFyJo7enJcARWHG.', 'Admin Ops Jakarta', '+628122233344', 'ADMIN'),
('usr-customer-dandi', 'dandi@visceral.co', '$2b$10$hIwK2T866OMcabeAxg1KhODt3gC7NkMbEheouzwRkFgP7f0jH0oxq', 'Dandi Pratama', '+6281399887766', 'CUSTOMER');
```

> 🔑 **Password**: superadmin123 / admin123 / dandi123

#### 5.2 — Insert Artists

```sql
INSERT INTO artists (id, name, bio, photo_url) VALUES
('art-01', 'Slank', 'Grup band rock legendaris Indonesia asal Jakarta, dibentuk pada tahun 1983.', NULL),
('art-02', 'Sheila On 7', 'Grup musik pop rock kebanggaan Yogyakarta sejak akhir 90-an.', NULL),
('art-03', 'Dewa 19', 'Grup musik rock legendaris Indonesia yang dibentuk di Surabaya tahun 1986.', NULL),
('art-04', 'Tulus', 'Penyanyi dan penulis lagu asal Bukittinggi dengan suara tenor khasnya.', NULL),
('art-05', 'Nadin Amizah', 'Penyanyi-penulis lagu asal Jakarta, dikenal dengan lagu "Bertaut".', NULL),
('art-06', 'Hindia', 'Proyek solo Baskara Putra. Pop alternatif dengan lirik puitis.', NULL),
('art-07', 'Juicy Luicy', 'Band pop rock asal Bandung yang viral dengan lagu "Lantas".', NULL),
('art-08', 'Coldplay', 'Band rock asal London, Inggris. Salah satu band terbesar dunia.', NULL),
('art-09', 'Ed Sheeran', 'Penyanyi-penulis lagu asal Inggris, 150+ juta rekaman terjual.', NULL),
('art-10', 'Bruno Mars', 'Penyanyi dan produser musik asal Hawaii, AS.', NULL),
('art-11', 'BLACKPINK', 'Girl group K-pop dari YG Entertainment. Terbesar di dunia.', NULL),
('art-12', 'Taylor Swift', 'Penyanyi-penulis lagu Amerika, salah satu artis terlaris sepanjang masa.', NULL),
('art-13', 'The Weeknd', 'Penyanyi R&B/pop asal Kanada. Hits: "Blinding Lights", "Starboy".', NULL),
('art-14', 'Bernadya', 'Penyanyi Indonesia naik daun dengan "Apa Mungkin".', NULL),
('art-15', 'Raisa', 'Penyanyi pop Indonesia dengan suara merdu.', NULL),
('art-16', 'Pamungkas', 'Penyanyi-penulis lagu Indonesia, terkenal dengan "To The Bone".', NULL),
('art-17', 'Mahalini', 'Penyanyi pop Indonesia, dikenal lewat lagu "Sial".', NULL),
('art-18', 'Imagine Dragons', 'Band rock asal Las Vegas. Hits: "Radioactive", "Believer".', NULL),
('art-19', 'ONE OK ROCK', 'Band rock asal Jepang dengan fanbase besar di Asia.', NULL),
('art-20', 'Billie Eilish', 'Penyanyi-penulis lagu asal LA. Artis Gen-Z paling berpengaruh.', NULL);
```

#### 5.3 — Insert Events

```sql
INSERT INTO events (id, title, description, venue_name, event_date, banner_url, status, sales_closed, is_seated, created_by_id) VALUES
('evt-01', 'VISCERAL FESTIVAL 2026: THE RESONANCE', 'Konser rock terbesar tahun 2026 menghadirkan kolaborasi panggung liar Slank dan Dewa 19.', 'Gelora Bung Karno Stadium, Jakarta', '2026-10-15 19:00:00', NULL, 'PUBLISHED', FALSE, FALSE, 'usr-admin-1'),
('evt-02', 'Sheila On 7: Tunggu Aku di Jakarta', 'Malam nostalgia bersama Sheila On 7 membawakan lagu-lagu hits sepanjang masa.', 'Jakarta International Stadium (JIS)', '2026-11-08 19:30:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-03', 'Tulus Tur Manusia 2026', 'Tur konser nasional Tulus dengan konsep intimate.', 'Istora Senayan, Jakarta', '2026-09-20 20:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-04', 'Coldplay: Music of the Spheres World Tour Jakarta 2026', 'Coldplay kembali ke Jakarta dengan pertunjukan visual spektakuler.', 'Gelora Bung Karno Stadium, Jakarta', '2026-11-15 19:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-05', 'Ed Sheeran Mathematics Tour Jakarta', 'Ed Sheeran live di Jakarta dengan tur Mathematics-nya.', 'Jakarta International Stadium (JIS)', '2026-12-01 19:30:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-06', 'Bruno Mars 24K Magic World Tour Jakarta', 'Bruno Mars hadir di Jakarta dengan panggung 24K Magic-nya!', 'Gelora Bung Karno Stadium, Jakarta', '2026-12-20 20:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-07', 'BLACKPINK: Born Pink World Tour Jakarta', 'Girl group terbesar di dunia hadir di Jakarta!', 'Gelora Bung Karno Stadium, Jakarta', '2027-01-18 19:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-08', 'Taylor Swift The Eras Tour Jakarta 2027', 'The Eras Tour akhirnya tiba di Jakarta! 3.5 jam pertunjukan epik.', 'Gelora Bung Karno Stadium, Jakarta', '2027-02-14 18:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-09', 'Nadin Amizah: Selamat Ulang Tahun Tour', 'Konser intim Nadin Amizah dengan aransemen baru.', 'The Kasablanka Hall, Jakarta', '2026-09-05 20:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-10', 'Juicy Luicy Live in Concert', 'Band pop rock viral dari Bandung tampil full set.', 'Tennis Indoor Senayan, Jakarta', '2026-10-28 19:30:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-11', 'Dewa 19 Reunion Concert 2026', 'Konser reuni Dewa 19 dengan formasi lengkap!', 'Istora Senayan, Jakarta', '2026-11-25 19:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-12', 'The Weeknd: After Hours Til Dawn Tour Jakarta', 'The Weeknd membawa tur meganya ke Jakarta.', 'Jakarta International Stadium (JIS)', '2027-03-08 20:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-13', 'Hindia x Nadin Amizah: Dua Rasa Satu Panggung', 'Kolaborasi spesial Hindia dan Nadin Amizah.', 'The Kasablanka Hall, Jakarta', '2026-10-05 20:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-14', 'Bernadya: Satu Kali Saja Concert Tour', 'Konser tur perdana Bernadya.', 'Balai Sarbini, Jakarta', '2026-09-14 19:30:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-15', 'Raisa Live at JIS: Sound of Silence Tour', 'Raisa tampil dengan band lengkap dan string section.', 'Jakarta International Stadium (JIS)', '2026-12-12 19:30:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-16', 'Pamungkas: Solipsism 2.0 Tour', 'Pamungkas membawakan repertoar dari album Solipsism.', 'Balai Sarbini, Jakarta', '2026-10-18 20:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-17', 'Mahalini: Bohongi Hati National Tour Jakarta', 'Mahalini tampil di Jakarta dalam rangkaian National Tour-nya.', 'Tennis Indoor Senayan, Jakarta', '2026-11-02 19:30:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-18', 'Imagine Dragons: Loom World Tour Jakarta', 'Imagine Dragons hadir di Jakarta!', 'Gelora Bung Karno Stadium, Jakarta', '2027-01-25 19:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-19', 'ONE OK ROCK Luxury Disease Asia Tour Jakarta', 'Band rock Jepang fenomenal tampil di Jakarta.', 'Tennis Indoor Senayan, Jakarta', '2026-11-30 19:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-20', 'Billie Eilish: Hit Me Hard and Soft Tour Jakarta', 'Billie Eilish pertama kali tampil di Jakarta!', 'Jakarta International Stadium (JIS)', '2027-02-22 19:30:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-21', 'Slank: 43 Tahun Slankers Bersatu', 'Perayaan 43 tahun Slank dengan penampilan marathon 4 jam.', 'Gelora Bung Karno Stadium, Jakarta', '2026-12-26 18:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-22', 'Java Jazz Festival 2027', 'Festival jazz terbesar di Asia Tenggara selama 3 hari.', 'Jakarta International Expo, Kemayoran', '2027-03-01 15:00:00', NULL, 'PUBLISHED', FALSE, TRUE, 'usr-admin-1'),
('evt-23', 'Synchronize Fest 2026', 'Festival musik indie terbesar Indonesia dengan 100+ band.', 'Gambir Expo, Jakarta', '2026-10-04 14:00:00', NULL, 'PUBLISHED', FALSE, FALSE, 'usr-admin-1'),
('evt-24', 'Coldplay x Tulus Special Night', 'Kolaborasi langka! Coldplay mengundang Tulus sebagai special guest.', 'Gelora Bung Karno Stadium, Jakarta', '2026-11-16 19:00:00', NULL, 'PUBLISHED', TRUE, TRUE, 'usr-admin-1'),
('evt-25', 'We The Fest 2027', 'Festival musik dan lifestyle terbesar Asia Tenggara selama 3 hari.', 'Gambir Expo, Jakarta', '2027-07-18 13:00:00', NULL, 'PUBLISHED', FALSE, FALSE, 'usr-admin-1');
```

#### 5.4 — Insert Event Artists

```sql
INSERT INTO event_artists (event_id, artist_id, is_headliner) VALUES
('evt-01', 'art-01', TRUE), ('evt-01', 'art-03', TRUE), ('evt-01', 'art-02', FALSE),
('evt-02', 'art-02', TRUE),
('evt-03', 'art-04', TRUE),
('evt-04', 'art-08', TRUE),
('evt-05', 'art-09', TRUE),
('evt-06', 'art-10', TRUE),
('evt-07', 'art-11', TRUE),
('evt-08', 'art-12', TRUE),
('evt-09', 'art-05', TRUE),
('evt-10', 'art-07', TRUE),
('evt-11', 'art-03', TRUE),
('evt-12', 'art-13', TRUE),
('evt-13', 'art-06', TRUE), ('evt-13', 'art-05', TRUE),
('evt-14', 'art-14', TRUE),
('evt-15', 'art-15', TRUE),
('evt-16', 'art-16', TRUE),
('evt-17', 'art-17', TRUE),
('evt-18', 'art-18', TRUE),
('evt-19', 'art-19', TRUE),
('evt-20', 'art-20', TRUE),
('evt-21', 'art-01', TRUE),
('evt-22', 'art-04', FALSE), ('evt-22', 'art-15', FALSE),
('evt-23', 'art-06', FALSE), ('evt-23', 'art-07', FALSE), ('evt-23', 'art-05', FALSE), ('evt-23', 'art-16', FALSE),
('evt-24', 'art-08', TRUE), ('evt-24', 'art-04', TRUE),
('evt-25', 'art-09', TRUE), ('evt-25', 'art-20', TRUE), ('evt-25', 'art-07', FALSE);
```

#### 5.5 — Insert Ticket Categories

```sql
-- VISCERAL FESTIVAL 2026
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-01-1', 'evt-01', 'VIP VISCERAL EMERALD', 2500000.00, 50),
('tc-01-2', 'evt-01', 'CAT 1 FRONT STAGE', 1500000.00, 100),
('tc-01-3', 'evt-01', 'CAT 2 TRIBUNE A', 850000.00, 200),
('tc-01-4', 'evt-01', 'FESTIVAL (GA)', 500000.00, 500);

-- Sheila On 7
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-02-1', 'evt-02', 'VIP', 1500000.00, 80),
('tc-02-2', 'evt-02', 'CAT 1', 900000.00, 150),
('tc-02-3', 'evt-02', 'CAT 2', 600000.00, 300);

-- Tulus
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-03-1', 'evt-03', 'VIP', 1800000.00, 60),
('tc-03-2', 'evt-03', 'CAT 1', 1200000.00, 120),
('tc-03-3', 'evt-03', 'CAT 2', 750000.00, 200);

-- Coldplay
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-04-1', 'evt-04', 'SUPER VIP INFINITY', 5500000.00, 30),
('tc-04-2', 'evt-04', 'CAT 1 (FLOOR)', 3800000.00, 100),
('tc-04-3', 'evt-04', 'CAT 2', 2500000.00, 200),
('tc-04-4', 'evt-04', 'CAT 3', 1500000.00, 400),
('tc-04-5', 'evt-04', 'FESTIVAL (GA)', 800000.00, 800);

-- Ed Sheeran
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-05-1', 'evt-05', 'VIP DIAMOND', 4500000.00, 40),
('tc-05-2', 'evt-05', 'CAT 1', 3000000.00, 120),
('tc-05-3', 'evt-05', 'CAT 2', 2000000.00, 250),
('tc-05-4', 'evt-05', 'FESTIVAL (GA)', 1000000.00, 600);

-- Bruno Mars
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-06-1', 'evt-06', 'VVIP GOLDEN', 8500000.00, 20),
('tc-06-2', 'evt-06', 'VIP', 5000000.00, 60),
('tc-06-3', 'evt-06', 'CAT 1', 3500000.00, 150),
('tc-06-4', 'evt-06', 'CAT 2', 2000000.00, 300),
('tc-06-5', 'evt-06', 'FESTIVAL (GA)', 1200000.00, 500);

-- BLACKPINK
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-07-1', 'evt-07', 'BLINK VIP SOUNDCHECK', 6500000.00, 25),
('tc-07-2', 'evt-07', 'VIP', 4500000.00, 80),
('tc-07-3', 'evt-07', 'CAT 1', 3000000.00, 200),
('tc-07-4', 'evt-07', 'CAT 2', 1800000.00, 400),
('tc-07-5', 'evt-07', 'FESTIVAL (GA)', 1000000.00, 700);

-- Taylor Swift
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-08-1', 'evt-08', 'LOVER VIP (FLOOR PIT)', 9800000.00, 15),
('tc-08-2', 'evt-08', 'CAT 1', 5500000.00, 100),
('tc-08-3', 'evt-08', 'CAT 2', 3500000.00, 250),
('tc-08-4', 'evt-08', 'CAT 3', 2000000.00, 500),
('tc-08-5', 'evt-08', 'FESTIVAL (GA)', 1200000.00, 900);

-- Nadin Amizah
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-09-1', 'evt-09', 'VIP', 1200000.00, 50),
('tc-09-2', 'evt-09', 'PRESALE', 750000.00, 100),
('tc-09-3', 'evt-09', 'GENERAL', 500000.00, 200);

-- Juicy Luicy
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-10-1', 'evt-10', 'VIP', 1000000.00, 60),
('tc-10-2', 'evt-10', 'CAT 1', 650000.00, 120),
('tc-10-3', 'evt-10', 'GENERAL', 400000.00, 250);

-- Dewa 19 Reunion
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-11-1', 'evt-11', 'VIP', 2000000.00, 50),
('tc-11-2', 'evt-11', 'CAT 1', 1200000.00, 100),
('tc-11-3', 'evt-11', 'CAT 2', 750000.00, 200);

-- The Weeknd
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-12-1', 'evt-12', 'VIP DIAMOND', 5000000.00, 40),
('tc-12-2', 'evt-12', 'CAT 1', 3500000.00, 100),
('tc-12-3', 'evt-12', 'CAT 2', 2000000.00, 250),
('tc-12-4', 'evt-12', 'FESTIVAL (GA)', 1200000.00, 500);

-- Hindia x Nadin
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-13-1', 'evt-13', 'VIP', 1000000.00, 40),
('tc-13-2', 'evt-13', 'GENERAL', 550000.00, 200);

-- Bernadya
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-14-1', 'evt-14', 'VIP', 950000.00, 50),
('tc-14-2', 'evt-14', 'PRESALE', 600000.00, 120),
('tc-14-3', 'evt-14', 'GENERAL', 400000.00, 200);

-- Raisa
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-15-1', 'evt-15', 'VIP', 2000000.00, 50),
('tc-15-2', 'evt-15', 'CAT 1', 1200000.00, 150),
('tc-15-3', 'evt-15', 'GENERAL', 700000.00, 300);

-- Pamungkas
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-16-1', 'evt-16', 'VIP', 1200000.00, 40),
('tc-16-2', 'evt-16', 'PRESALE', 750000.00, 100),
('tc-16-3', 'evt-16', 'GENERAL', 500000.00, 200);

-- Mahalini
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-17-1', 'evt-17', 'VIP', 1000000.00, 60),
('tc-17-2', 'evt-17', 'CAT 1', 650000.00, 120),
('tc-17-3', 'evt-17', 'GENERAL', 400000.00, 200);

-- Imagine Dragons
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-18-1', 'evt-18', 'VIP DIAMOND', 4500000.00, 40),
('tc-18-2', 'evt-18', 'CAT 1', 3000000.00, 120),
('tc-18-3', 'evt-18', 'CAT 2', 1800000.00, 250),
('tc-18-4', 'evt-18', 'FESTIVAL (GA)', 1000000.00, 500);

-- ONE OK ROCK
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-19-1', 'evt-19', 'VIP STANDING', 2500000.00, 50),
('tc-19-2', 'evt-19', 'CAT 1', 1500000.00, 100),
('tc-19-3', 'evt-19', 'GENERAL', 850000.00, 200);

-- Billie Eilish
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-20-1', 'evt-20', 'VIP PIT', 5500000.00, 30),
('tc-20-2', 'evt-20', 'CAT 1', 3500000.00, 100),
('tc-20-3', 'evt-20', 'CAT 2', 2000000.00, 200),
('tc-20-4', 'evt-20', 'FESTIVAL (GA)', 1200000.00, 500);

-- Slank 43 Tahun
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-21-1', 'evt-21', 'VIP', 2000000.00, 50),
('tc-21-2', 'evt-21', 'CAT 1', 1200000.00, 150),
('tc-21-3', 'evt-21', 'FESTIVAL (GA)', 500000.00, 500);

-- Java Jazz
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-22-1', 'evt-22', 'DAILY PASS', 750000.00, 500),
('tc-22-2', 'evt-22', '3-DAY PASS', 1800000.00, 300);

-- Synchronize Fest
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-23-1', 'evt-23', 'DAILY PASS', 350000.00, 600),
('tc-23-2', 'evt-23', '3-DAY PASS', 900000.00, 400);

-- Coldplay x Tulus (SOLD OUT)
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-24-1', 'evt-24', 'VIP', 6000000.00, 30),
('tc-24-2', 'evt-24', 'CAT 1', 4000000.00, 100),
('tc-24-3', 'evt-24', 'CAT 2', 2500000.00, 200);

-- We The Fest
INSERT INTO ticket_categories (id, event_id, name, price, total_seats) VALUES
('tc-25-1', 'evt-25', 'EARLY BIRD 3-DAY', 1200000.00, 300),
('tc-25-2', 'evt-25', 'REGULAR 3-DAY', 1800000.00, 500),
('tc-25-3', 'evt-25', 'VIP 3-DAY', 3500000.00, 100);
```

---

### Step 6: Verifikasi

Jalankan query berikut untuk memastikan data sudah masuk:

```sql
-- Cek jumlah data per tabel
SELECT 'users' AS tabel, COUNT(*) AS total FROM users
UNION ALL SELECT 'artists', COUNT(*) FROM artists
UNION ALL SELECT 'events', COUNT(*) FROM events
UNION ALL SELECT 'event_artists', COUNT(*) FROM event_artists
UNION ALL SELECT 'ticket_categories', COUNT(*) FROM ticket_categories;
```

**Expected output:**

| tabel | total |
|-------|-------|
| users | 3 |
| artists | 20 |
| events | 25 |
| event_artists | 35 |
| ticket_categories | 72 |

---

## 🔄 Cara Execute Semua Sekaligus (One-Shot)

Jika ingin execute semua sekaligus dari file SQL:

### Option A: Via Terminal

```bash
# Simpan semua SQL di atas ke file visceral_co.sql, lalu:
mysql -u root -p < visceral_co.sql
```

### Option B: Via MySQL Workbench

1. Buka **MySQL Workbench**
2. Connect ke server MySQL lokal
3. Klik menu **File → Open SQL Script...**
4. Pilih file `visceral_co.sql`
5. Klik tombol ⚡ **Execute** (petir kuning)
6. Tunggu sampai selesai, pastikan tidak ada error merah

### Option C: Via phpMyAdmin (Laragon)

1. Buka browser → `http://localhost/phpmyadmin`
2. Klik tab **Import**
3. Pilih file `visceral_co.sql`
4. Klik **Go / Execute**

---

## ⚠️ Catatan Penting

1. **Urutan Eksekusi**: Selalu ikuti urutan tabel seperti di atas karena FK constraint
2. **Jangan Skip Step 3**: Database harus dibuat dulu sebelum tabel
3. **Jika Gagal**: Drop database dan ulangi dari Step 3
4. **Kolom pendukung fitur aktif**:
   - `users.avatar_url` — foto profil user (dikelola via halaman profil)
   - `users.phone_verified`, `users.otp_code_hash`, `users.otp_expires_at` — dipakai alur lupa password (OTP)
   - `ticket_categories.early_bird_price`, `early_bird_start_date`, `early_bird_end_date` — dipakai fitur Early Bird
   - Pastikan kolom-kolom ini ada, karena **Prisma Client (backend) membutuhkannya saat query**. Jika menggunakan dump lama yang sudah menghapus kolom ini, tambahkan kolom berikut sebelum menjalankan backend:
     ```sql
     ALTER TABLE users
       ADD COLUMN avatar_url VARCHAR(500) NULL,
       ADD COLUMN phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
       ADD COLUMN otp_code_hash VARCHAR(255) NULL,
       ADD COLUMN otp_expires_at DATETIME(3) NULL;
     ALTER TABLE ticket_categories
       ADD COLUMN early_bird_price DECIMAL(12,2) NULL,
       ADD COLUMN early_bird_start_date DATETIME(3) NULL,
       ADD COLUMN early_bird_end_date DATETIME(3) NULL;
     ```
5. **Data Transaksi**: Tabel `orders`, `tickets`, `seats`, `refunds`, `audit_logs`, `notifications`, `chat_messages` sengaja dikosongkan agar database bersih untuk fresh start

---

## 📂 Struktur File

```
dosc/
├── database.md      ← Dokumentasi schema (file ini)
└── CaraExecute.md   ← Panduan eksekusi (file ini)
```
