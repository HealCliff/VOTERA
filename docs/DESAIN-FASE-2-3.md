# Desain Fase 2 dan Fase 3

Dokumen ini menjawab satu pertanyaan: bagaimana VOTERA berjalan sungguhan, dengan kartu RFID wajib, token sekali pakai, dan dashboard admin terpisah.

Status: rancangan, belum diimplementasikan. Fase 1 (mock, AsyncStorage) tetap menjadi acuan UI.

Keputusan yang sudah dikunci:

| Topik | Keputusan |
|---|---|
| Tempat memilih | Kiosk di TPS kampus, satu perangkat satu bilik |
| Login pemilih | Tidak ada. Kartu RFID adalah identitas pemilih |
| Faktor kedua | Tap kartu fisik + pengawasan petugas di bilik |
| Konfirmasi identitas | Tidak ada. Layar pemilih tidak menampilkan nama, NIM, atau UID |
| Auth admin | Supabase Auth untuk produksi; PIN petugas untuk demo satu tablet |
| Sumber kebenaran | Server. Aplikasi tidak pernah memutuskan siapa boleh vote |

---

## 1. Prinsip yang tidak boleh dilanggar

1. **Kartu wajib.** Tidak ada jalur vote tanpa tap kartu yang valid di server. Tidak ada login pemilih; kartu adalah identitas dan izin memilih.
2. **Server yang memutuskan.** Aplikasi hanya menampilkan hasil keputusan server: kartu valid atau tidak, sudah vote atau belum, token masih berlaku atau tidak.
3. **Satu kartu, satu suara, satu pemilihan.** Dijamin oleh constraint database, bukan oleh UI.
4. **Token sekali pakai.** Token vote berumur pendek, terikat ke perangkat dan pemilih, dan hangus setelah dipakai.
5. **Pemilih tidak menyentuh tabel.** Aplikasi pemilih hanya bicara ke Edge Function. Tidak ada akses langsung ke tabel voters atau votes.
6. **Admin punya akses identitas, pemilih tidak.** Statistik pemilih berupa agregat. Daftar "siapa memilih siapa" hanya untuk admin terautentikasi.
7. **Fail closed.** Kalau server, kartu, atau jaringan bermasalah, vote ditolak. Tidak ada mode "tetap catat nanti".

---

## 2. Model pemakaian kiosk

Kiosk adalah tablet atau HP panitia yang dipasang di bilik suara.

- Perangkat didaftarkan lebih dulu oleh admin dan menyimpan `device_id` serta `device_secret` di SecureStore.
- Satu kiosk melayani satu pemilih pada satu waktu.
- Setelah vote berhasil, token dihapus, layar kembali ke layar tap dalam 15 sampai 20 detik.
- Tidak ada data pemilih yang tersisa di perangkat setelah token berakhir. Tidak ada cache suara.
- Kiosk tidak menyimpan daftar pemilih. Validasi kartu dilakukan server.

Alasan memilih kiosk:

- Kartu RFID hanya bisa dibaca reader yang terpasang di bilik, bukan dari rumah.
- Panitia bisa mengawasi satu orang masuk, satu orang keluar.
- Tidak perlu aplikasi di HP setiap mahasiswa, tidak perlu menangani Android/iOS yang berbeda-beda.

Konsekuensi yang diterima: antrean di TPS dan kebutuhan perangkat cadangan.

---

## 3. Aktor dan batas kepercayaan

| Aktor | Dipercaya untuk | Tidak dipercaya untuk |
|---|---|---|
| Aplikasi kiosk | Menampilkan UI, mengirim input | Menentukan validitas kartu, menghitung suara |
| ESP32 reader | Mengirim UID hasil bacaan | Menyatakan pemilih sah, menandai sudah vote |
| Edge Function | Memverifikasi, menerbitkan token | Menyimpan rahasia di perangkat |
| Postgres | Menjamin keunikan suara | Menyembunyikan data dari admin |
| Admin | Melihat identitas dan pilihan | Mengubah suara yang sudah masuk |

Aplikasi dan ESP32 diperlakukan sebagai klien yang bisa saja dimodifikasi. Semua aturan penting ada di server.

---

## 4. Alur lengkap

### 4.1 Kiosk idle

```
Pemilih        Kiosk              ESP32            Edge Function        Postgres
   |             |                  |                    |                |
   |             |<-- idle ---------|                    |                |
   |-- tap kartu>|                  |                    |                |
   |             |                  |-- card-tap ------->|                |
   |             |                  |   UID + HMAC       |-- cek device ->|
   |             |                  |   + timestamp      |-- cek kartu -->|
   |             |                  |   + nonce          |-- cek vote --->|
   |             |                  |                    |-- token ------>|
   |             |<-- polling status-|                    |                |
   |             |<-- token ---------|                    |                |
```

- Kiosk tidak punya layar login. Layar pertama adalah "Tempelkan kartu".
- Layar idle hanya menampilkan status reader, ringkasan partisipasi, tombol hasil sementara, dan pintu mode petugas.
- Tidak ada nama, NIM, atau UID pemilih di layar kiosk.

### 4.2 Tap kartu

```
Kartu     ESP32            Edge Function             Postgres           Kiosk
  |         |                    |                       |                |
  |-- UID ->|-- card-tap ------->|                       |                |
  |         |   UID + HMAC       |-- cek device -------->|                |
  |         |   + timestamp      |-- cek kartu --------->|                |
  |         |   + nonce          |-- cek sudah vote ---->|                |
  |         |                    |-- terbitkan token --->|                |
  |         |<-- 200 accepted ---|                       |                |
  |         |                    |                       |<-- polling ----|
  |         |                    |                       |--- token ----->|
  |         |                    |                       |                |
  |         |                    |                       |   tampil       |
  |         |                    |                       |   kandidat     |
```

Validasi di server, berurutan:

1. Tanda tangan HMAC perangkat benar.
2. Timestamp masih dalam 30 detik dan nonce belum pernah dipakai.
3. Perangkat aktif dan terdaftar.
4. UID terdaftar di tabel voters dan kartunya aktif.
5. Pemilihan sedang aktif.
6. Pemilih belum vote di pemilihan ini.

Kalau semua lolos, server menerbitkan token vote. Kiosk mengambil token lewat polling untuk perangkat itu, lalu langsung membuka daftar kandidat tanpa layar konfirmasi identitas.

### 4.3 Vote

1. Kiosk menampilkan daftar kandidat. Tidak ada nama, NIM, atau UID pemilih.
2. Pemilih memilih satu kandidat.
3. Kiosk memanggil `cast-vote` dengan token dan `candidate_id`.
4. Server memakai token secara atomik: tandai terpakai, masukkan suara, tandai pemilih sudah vote, dalam satu transaksi.
5. Kiosk menampilkan status sukses dan waktu. Tidak menampilkan nama kandidat setelah sukses, supaya tidak bisa difoto sebagai bukti jual beli suara.

### 4.4 Selesai dan reset

- Token dihapus dari perangkat setelah suara dikirim atau setelah 60 detik.
- Kalau token habis tanpa suara terkirim, kiosk memanggil `expire-vote` supaya server mencatat suara tidak sah dan menandai pemilih sudah memakai hak suara. Kartu itu tidak bisa vote lagi.
- Layar sukses tampil 15 detik, lalu kembali ke layar tap.
- Semua state lokal dihapus: token, pilihan kandidat, riwayat navigasi.
- Kiosk mengirim heartbeat setiap 30 detik supaya admin tahu perangkat masih hidup.

---

## 5. Kenapa tidak ada login pemilih

Login NIM dihapus dari alur kiosk. Kartu RFID menjadi identitas pemilih, dan layar pemilih tidak pernah menampilkan data pribadi.

Alasannya:

- Satu tablet dipakai bergantian. Login per pemilih menambah waktu dan antrean tanpa menambah jaminan hak suara.
- Login adalah tempat data pribadi paling mudah terlihat orang berikutnya. Tanpa login, layar idle bisa benar-benar bersih.
- Kartu sudah unik per pemilih dan validasinya dilakukan server. Login tidak mencegah kartu dipinjamkan; pengawasan petugas yang mencegah.
- Pemilih tanpa kartu tetap tidak bisa vote. Tidak ada jalur vote dari rumah.

Risiko yang diterima: kartu bisa tertukar atau dipinjamkan. Mitigasinya:

- Petugas mengawasi proses tap.
- Token hanya 60 detik dan sekali pakai.
- Satu kartu hanya bisa satu suara.
- Semua tap tercatat dengan perangkat dan waktu untuk audit.

Kalau nanti TPS tidak bisa diawasi dan peminjaman kartu menjadi masalah nyata, login bisa dikembalikan sebagai faktor tambahan. Kalau itu terjadi, gunakan SSO kampus, bukan tabel sandi buatan sendiri. Untuk MVP, login tidak dipakai.

Admin tidak memakai alur ini. Admin masuk lewat Supabase Auth di produksi, atau PIN petugas saat demo satu tablet.

---

## 6. Kartu RFID dan ESP32

### 6.1 Pembagian tugas

- ESP32 hanya membaca UID dan mengirimkannya. Tidak ada logika "sudah vote" di perangkat.
- Status sudah vote, valid atau tidak, dan token, semuanya di server.
- Kartu tidak menyimpan apa pun. Mengganti isi kartu tidak mengubah hak memilih.

### 6.2 Kontrak perangkat

```
POST /functions/v1/card-tap
x-device-id: KIOSK-01
x-signature: HMAC-SHA256(device_secret, device_id + "." + uid + "." + ts + "." + nonce)
content-type: application/json

{ "uid": "A1B2C3D4", "ts": 1764567890, "nonce": "8f2c..." }
```

Respons:

- `200 { "status": "accepted" }` kalau token diterbitkan.
- `200 { "status": "rejected", "reason": "already_voted" }` kalau ditolak dengan alasan yang aman ditampilkan.
- `401` tanda tangan salah.
- `409` nonce atau timestamp di luar jendela, kemungkinan replay.
- `429` terlalu sering.

Alasan yang aman ditampilkan ke pemilih: `unknown_card`, `already_voted`, `election_closed`.
Alasan yang hanya dicatat: `bad_signature`, `replay`, `device_disabled`.

### 6.3 Firmware

- Baca UID, abaikan tap berulang dalam 1,5 detik.
- Kirim dengan retry 3 kali, jeda 500 ms, lalu nyalakan LED merah.
- LED hijau saat server menerima, merah saat ditolak, kuning saat jaringan putus.
- Heartbeat setiap 30 detik. Kalau 90 detik tanpa heartbeat, kiosk menampilkan "reader offline" dan menolak vote.
- Waktu memakai NTP. Kalau waktu belum sinkron, perangkat menolak mengirim dan menampilkan LED kuning.
- `device_secret` disimpan di NVS, tidak pernah dicetak ke serial.
- OTA dimatikan pada versi pertama, atau hanya menerima firmware bertanda tangan.

### 6.4 Peringatan jujur soal RFID

UID kartu Mifare Classic bisa dikloning dengan alat murah. Jadi kartu fisik adalah penghalang praktis dan alat audit, bukan bukti kriptografis bahwa orangnya hadir.

Mitigasi berlapis:

- Kiosk diawasi panitia.
- Pemilih tanpa kartu tidak bisa memulai token.
- Satu kartu hanya bisa sekali, dan tap kedua ditolak.
- Token berlaku 60 detik dan terikat ke perangkat.
- Semua tap tercatat dengan perangkat dan waktu, sehingga pola aneh bisa diperiksa.

Kalau anggaran memungkinkan, naikkan ke kartu DESFire EV2/EV3 dengan mutual authentication. Itu menghilangkan kloning UID murah, tetapi menambah biaya kartu dan reader. Untuk MVP kampus, UID + pengawasan + token adalah tingkat yang wajar, asalkan risikonya ditulis dan diterima.

---

## 7. Token sekali pakai

Token adalah string acak 32 byte, dikirim ke kiosk lewat HTTPS, dan disimpan di database hanya dalam bentuk hash SHA-256.

Atribut token:

| Field | Nilai |
|---|---|
| `token_hash` | SHA-256 dari token asli |
| `voter_uid` | pemilik kartu |
| `election_id` | pemilihan yang sedang aktif |
| `device_id` | kiosk yang menerima token |
| `expires_at` | 60 detik setelah diterbitkan |
| `used_at` | null sampai dipakai |

Aturan:

- Token hanya sah kalau belum dipakai, belum kedaluwarsa, dan `device_id` cocok.
- Pemakaian token adalah operasi atomik:

```sql
update vote_tokens
set used_at = now()
where token_hash = $1
  and used_at is null
  and expires_at > now()
  and device_id = $2
returning id, voter_uid, election_id;
```

- Kalau update tidak mengembalikan baris, vote ditolak. Tidak ada percobaan kedua dengan token yang sama.
- Token kedaluwarsa tidak diperpanjang. Pemilih tap ulang.
- Token yang terbit lalu tidak dipakai tetap tercatat, untuk mendeteksi kiosk yang macet.

Kenapa token diperlukan padahal sudah ada tap:

- Tap membuktikan kartu hadir. Token membuktikan bahwa suara yang dikirim berasal dari tap yang baru saja terjadi.
- Tanpa token, aplikasi bisa mengirim `cast_vote` kapan saja untuk UID mana pun yang pernah dilihat.

---

## 8. Skema database

Perubahan dari skema PRD ditandai.

```sql
-- Pengguna admin, terhubung ke Supabase Auth
create table profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nama text not null,
  role text not null check (role in ('admin', 'panitia')),
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

create table voters (
  uid text primary key,
  nim text not null unique,
  nama text not null,
  kelas text,
  sudah_vote boolean not null default false,
  voted_at timestamptz,
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

create table candidates (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  nomor_urut int not null,
  visi text,
  foto_url text, -- URL Supabase Storage, bukan data URI
  created_at timestamptz not null default now()
);

create table elections (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  aktif boolean not null default false,
  dibuka_pada timestamptz,
  ditutup_pada timestamptz
);

create table votes (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references elections(id),
  voter_uid text not null references voters(uid),
  candidate_id uuid not null references candidates(id),
  created_at timestamptz not null default now(),
  unique (election_id, voter_uid)
);

create table kiosk_devices (
  id text primary key,
  label text not null,
  secret_hash text not null,
  aktif boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

create table scan_events (
  id bigint generated always as identity primary key,
  uid text not null,
  device_id text not null references kiosk_devices(id),
  nonce text not null,
  status text not null,
  reason text,
  received_at timestamptz not null default now(),
  unique (device_id, nonce)
);

create table vote_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  voter_uid text not null references voters(uid),
  election_id uuid not null references elections(id),
  device_id text not null references kiosk_devices(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table invalid_votes (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references elections(id),
  voter_uid text not null references voters(uid),
  token_id uuid references vote_tokens(id),
  issued_at timestamptz not null,
  expired_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (election_id, voter_uid)
);

create table admin_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references profiles(user_id),
  aksi text not null,
  target text,
  detail jsonb,
  created_at timestamptz not null default now()
);
```

Catatan penting:

- `voters.sudah_vote` adalah cache untuk tampilan cepat. Kebenaran tetap pada `unique (election_id, voter_uid)` di tabel votes. Kalau cache dan constraint berbeda, constraint yang menang.
- Satu pemilih hanya boleh punya satu ballot: suara sah di `votes` atau suara tidak sah di `invalid_votes`, tidak dua-duanya. Karena unique tidak bisa lintas tabel, `cast_vote` dan `expire_vote_token` mengambil advisory lock per `(election_id, voter_uid)` lalu memeriksa kedua tabel dalam transaksi yang sama.
- Index tambahan: `votes(election_id)`, `votes(candidate_id)`, `invalid_votes(election_id)`, `scan_events(device_id, received_at desc)`, `vote_tokens(device_id, expires_at)`.
- Jangan menambahkan `votes` ke publication Realtime untuk anon. Itu akan membocorkan identitas pemilih ke aplikasi pemilih.

---

## 9. RPC dan Edge Function

### 9.1 Edge Function

| Function | Pemanggil | Tugas |
|---|---|---|
| `card-tap` | ESP32 | Verifikasi HMAC, validasi kartu, terbitkan token |
| `tap-status` | Kiosk | Polling hasil tap untuk perangkat ini |
| `cast-vote` | Kiosk | Pakai token, masukkan suara |
| `expire-vote` | Kiosk | Catat token kedaluwarsa sebagai suara tidak sah |
| `get-results` | Kiosk, admin | Agregat suara dan partisipasi |

Function pemilih memakai service role di dalam server. Kunci service role tidak pernah dikirim ke aplikasi.

### 9.2 RPC Postgres

`cast_vote(p_token_hash text, p_device_id text, p_candidate_id uuid)` melakukan, dalam satu transaksi:

1. Kunci baris token dengan `select ... for update`.
2. Tolak kalau tidak ada, sudah dipakai, atau kedaluwarsa.
3. Tolak kalau pemilihan tidak aktif.
4. Tolak kalau kandidat tidak ada di pemilihan ini.
5. Tandai token terpakai.
6. Tolak kalau `invalid_votes` sudah punya baris untuk pemilih ini.
7. Insert ke votes. Kalau kena `unique_violation`, batalkan dan kembalikan "Anda sudah voting".
8. Update `voters.sudah_vote` dan `voted_at`.
9. Kembalikan `{ ok, nomor_urut, waktu }`.

`expire_vote_token(p_token_hash text, p_device_id text)` melakukan, dalam satu transaksi:

1. Kunci baris token dengan `select ... for update`.
2. Tolak kalau tidak ada, sudah dipakai, atau belum kedaluwarsa.
3. Tolak kalau pemilih sudah punya baris di `votes` atau `invalid_votes`.
4. Tandai token terpakai.
5. Insert ke `invalid_votes` dengan `issued_at` dan `expired_at` dari token.
6. Update `voters.sudah_vote` dan `voted_at = expires_at`.
7. Kembalikan `{ ok }`. Panggilan berulang untuk token yang sama tidak menambah baris.

`get_results()` mengembalikan hanya agregat: total suara sah, total surat suara, suara tidak sah, total pemilih, sudah vote, belum vote, partisipasi, dan per kandidat jumlah serta persentase. Persentase kandidat memakai total surat suara, termasuk suara tidak sah. Tidak ada kolom identitas.

`admin_results_detail()` hanya bisa dieksekusi admin, mengembalikan nama, NIM, kelas, status, waktu, dan pilihan.

---

## 10. RLS dan privasi

| Tabel | anon | pemilih | admin |
|---|---|---|---|
| candidates | select | lewat function | select, insert, update |
| elections | select | lewat function | select, update |
| results (view) | select | select | select |
| voters | tidak | tidak | select, insert, update |
| votes | tidak | tidak | select |
| invalid_votes | tidak | tidak | select |
| scan_events | tidak | tidak | select |
| vote_tokens | tidak | tidak | select |
| profiles | tidak | tidak | select diri sendiri |
| admin_audit | tidak | tidak | select |

- Fungsi `is_admin()` bertipe `security definer`, mengecek `profiles.role` dan `aktif`.
- Pemilih tidak punya JWT Supabase. Semua aksesnya lewat Edge Function. Ini membuat "pemilih" di kolom RLS sebenarnya tidak terpakai, dan itu memang tujuannya.
- `results` adalah view yang hanya mengekspos agregat. Jangan memberi anon akses ke `votes` dengan alasan "kan cuma baca".
- Realtime untuk admin boleh memakai tabel votes. Realtime untuk kiosk hanya memakai channel perangkat atau polling.

### 10.1 Storage foto kandidat

- Fase 1 menyimpan foto sebagai data URI terkompresi di AsyncStorage. Ini hanya untuk demo satu perangkat dan tidak dipakai di produksi.
- Fase 2 memakai bucket Supabase Storage `candidate-photos`. Hanya admin yang boleh insert, update, dan delete; publik hanya membaca.
- Aplikasi mengirim berkas hasil kompresi 320 px, lalu menyimpan URL publik atau signed URL di `candidates.foto_url`.
- Batas data URI 300 ribu karakter, sekitar 220 KB biner. Validasi tipe dan ukuran dilakukan lagi di server.
- Saat kandidat dihapus, objek storage ikut dihapus lewat Edge Function admin, bukan dari aplikasi kiosk.

---

## 11. Auth admin dan mode petugas

- Admin produksi memakai Supabase Auth dengan email dan sandi.
- Setelah login, aplikasi membaca `profiles` untuk memastikan `role = 'admin'` dan `aktif = true`. Tanpa itu, semua route admin ditolak meskipun JWT valid.
- Sesi admin disimpan di SecureStore, refresh token dipakai, dan logout otomatis setelah 15 menit idle.
- Aksi yang mengubah data dicatat ke `admin_audit`: tambah pemilih, ubah kandidat, buka/tutup pemilihan, reset data.
- Tombol "Ganti role" dihapus. Navigasi ditentukan oleh sesi, bukan pilihan pengguna.
- Pembuatan akun admin dilakukan manual oleh super admin, bukan lewat pendaftaran mandiri.

Untuk demo Fase 1 di satu tablet, admin memilih salah satu dari dua akun petugas lalu memasukkan PIN. Akun demo: Rani Puspita dengan PIN `2026` dan Sinta Maharani dengan PIN `2027`. PIN dapat diganti lewat `EXPO_PUBLIC_ADMIN_PIN_1` dan `EXPO_PUBLIC_ADMIN_PIN_2`. Nilainya dibundel ke aplikasi dan hanya untuk demo. Nama akun disimpan di sesi dan tampil di header admin. Di produksi, akun dan PIN diganti Supabase Auth, dan route admin dijaga sesi admin sungguhan.

Yang perlu disepakati sebelum produksi:

- Siapa boleh melihat halaman Pemilih yang memuat pilihan suara. Ini data sensitif.
- Apakah ekspor data diizinkan. Rekomendasi: tidak ada ekspor di versi pertama.
- Berapa lama data disimpan setelah pemilihan selesai.

---

## 12. Kiosk: provisioning dan mode

1. Admin membuat entri di `kiosk_devices`, sistem menampilkan `device_id` dan `device_secret` satu kali.
2. Secret dimasukkan ke perangkat saat provisioning. Setelah itu tidak bisa dilihat lagi.
3. Kiosk menyimpan secret di SecureStore, bukan AsyncStorage biasa.
4. Admin bisa menonaktifkan perangkat kapan saja. Tap berikutnya ditolak.
5. Kiosk menampilkan status: perangkat aktif, reader terhubung, pemilihan dibuka.
6. Mode kiosk mengunci navigasi: hanya layar tap, vote, sukses, dan statistik yang dibuka dari idle. Tidak ada tab admin saat token vote aktif.
7. Tombol kembali fisik dinonaktifkan selama token vote. Kalau pemilih membatalkan, token dihapus dan kiosk kembali ke layar tap.

---

## 13. Ancaman dan mitigasi

| Ancaman | Mitigasi | Sisa risiko |
|---|---|---|
| Vote dari rumah tanpa kartu | Vote hanya lewat kiosk dan token dari tap | Kiosk bisa disalahgunakan petugas |
| Kartu dipinjamkan | Kartu adalah identitas, petugas mengawasi tap, token 60 detik | Teman bisa memakai kartu yang dipinjamkan |
| UID dikloning | Satu kartu satu suara, tap kedua ditolak, log perangkat | Kloning tetap mungkin pada Mifare Classic |
| Replay request ESP32 | HMAC perangkat, timestamp 30 detik, nonce unik | Secret bisa diekstrak dari perangkat fisik |
| Token dicuri | TTL 60 detik, terikat device, sekali pakai | Pencurian real time di jaringan yang sama |
| Dobel vote | Unique constraint dan update atomik | Tidak ada |
| Admin mengubah suara | Tidak ada API ubah/hapus votes, audit log | Admin dengan akses database tetap bisa |
| Suara dibeli, bukti dari admin | Admin bisa melihat pilihan, sesuai kebutuhan | Kebocoran oleh admin, dibatasi audit dan kebijakan |
| Kiosk dipakai tanpa pengawasan | Petugas di bilik, mode petugas ber-PIN, layar tanpa data pribadi | Fisik kiosk harus dijaga |
| Jaringan putus | Fail closed, tidak ada antrean vote offline | Antrean di TPS |

Dua risiko yang harus ditulis di laporan, bukan disembunyikan:

1. **Kartu UID bukan bukti kriptografis kehadiran.** Keamanan bertumpu pada pengawasan petugas, validasi kartu di server, dan token sekali pakai.
2. **Admin bisa melihat siapa memilih siapa.** Ini konsekuensi langsung dari kebutuhan "admin melihat pilihan". Mitigasinya kebijakan, bukan teknologi.

---

## 14. Kasus gagal dan pesan

| Kondisi | Perilaku | Pesan ke pemilih |
|---|---|---|
| Kartu tidak terdaftar | Tolak, catat | "Kartu belum terdaftar sebagai pemilih." |
| Sudah vote | Tolak, tampilkan status | "Kartu ini sudah dipakai untuk memilih." |
| Pemilihan ditutup | Tolak | "Pemilihan sedang ditutup." |
| Token kedaluwarsa | Kembali ke layar tap, catat suara tidak sah | "Token vote kedaluwarsa. Kesempatan vote kartu ini menjadi suara tidak sah." |
| Token sudah dipakai | Tolak, catat | "Vote sudah diproses." |
| Reader offline | Tidak ada tap | "Reader tidak terhubung. Panggil petugas." |
| Kiosk offline | Tidak bisa vote | "Tidak ada koneksi. Panggil petugas." |
| PIN petugas salah | Tolak di layar petugas | "PIN petugas salah." |

Semua penolakan dicatat di `scan_events` dengan perangkat, waktu, dan alasan. Tidak ada penolakan yang hanya terjadi di UI.

---

## 15. Perubahan dari Fase 1

### 15.1 Repository

Interface bertambah, yang lama tetap ada selama mock dipakai:

```ts
type TapResult =
  | { status: 'accepted'; token: string; expiresAt: string }
  | { status: 'rejected'; reason: TapReason };

interface Repository {
  // Fase 1, tetap
  getVoters(): Promise<Voter[]>;
  getCandidates(): Promise<Candidate[]>;
  getElection(): Promise<Election>;
  getStats(): Promise<Stats>;

  // Fase 2
  requestTap(uid: string, deviceId: string): Promise<TapResult>;
  watchTap(deviceId: string, onTap: (tap: TapResult) => void): () => void;
  castVote(token: string, candidateId: string): Promise<CastResult>;
  expireVoteToken(token: string, deviceId: string): Promise<Result>;
  getInvalidVotes(): Promise<InvalidVote[]>;
  adminSignIn(email: string, sandi: string): Promise<AdminSession>;
  adminSignOut(): Promise<void>;
  getAdminVoters(): Promise<AdminVoterRow[]>;
  // ...
}
```

- CRUD admin dari Fase 1 (tambah, ubah, hapus pemilih dan kandidat) tetap dipakai. Aturan integritas: pemilih yang sudah memilih dan kandidat yang sudah punya suara tidak bisa dihapus.
- `simulateTap` tetap ada, tetapi hanya aktif kalau `EXPO_PUBLIC_ALLOW_SIMULATE=true` dan hanya di build development.
- Implementasi Supabase memakai Edge Function untuk jalur pemilih dan supabase-js untuk jalur admin.

### 15.2 Layar

| Layar | Perubahan |
|---|---|
| `app/index.tsx` | Cek token vote aktif, arahkan ke layar tap atau vote |
| `app/petugas.tsx` | Pilih akun + PIN petugas untuk demo, diganti Supabase Auth di produksi |
| `app/(user)/(kiosk)/scan.tsx` | Layar idle tanpa login, tombol simulasi diganti status reader dan polling tap |
| `app/(user)/vote/index.tsx` | Memakai token, tanpa nama, NIM, atau UID pemilih |
| `app/(admin)/*` | Dijaga sesi admin, tombol keluar petugas |
| Statistik | Sumber data dari `get_results()`, tetap agregat |

### 15.3 Environment

```
EXPO_PUBLIC_DATA_SOURCE=supabase
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
EXPO_PUBLIC_ALLOW_SIMULATE=false
```

`EXPO_PUBLIC_ADMIN_PIN_1` dan `EXPO_PUBLIC_ADMIN_PIN_2` hanya dipakai demo Fase 1. Jangan membawa PIN ke build produksi.

Tidak ada service role key di aplikasi. Tidak ada secret ESP32 di aplikasi.

---

## 16. Rencana uji

Fase 2 dianggap lolos kalau semua ini terbukti:

1. Tap kartu terdaftar saat pemilihan aktif menerbitkan token vote.
2. Kartu yang tidak ada di tabel voters ditolak.
3. Tap kedua dari kartu yang sudah vote ditolak.
4. Tap saat pemilihan ditutup ditolak.
5. Dua kiosk menap kartu yang sama bersamaan: hanya satu vote masuk.
6. Token yang sama dipakai dua kali: yang kedua ditolak.
7. Token dipakai setelah 60 detik: ditolak.
8. Request card-tap dengan HMAC salah ditolak.
9. Request card-tap yang diulang dengan nonce sama ditolak.
10. Kiosk yang dinonaktifkan tidak bisa tap.
11. Statistik pemilih tidak memuat nama, NIM, atau UID siapa pun.
12. Admin yang login bisa melihat pilihan; pengguna tanpa role admin tidak bisa.
13. Dua akun petugas demo bisa masuk dengan PIN masing-masing, dan nama akun tampil di header.
14. Foto kandidat yang diunggah admin tampil di daftar kandidat dan layar vote; foto bisa diganti dan dihapus.
13. Mencabut role admin langsung menutup akses ke data.
14. Logout dan reset kiosk menghapus token dan pilihan dari perangkat.
15. Jaringan putus tidak menghasilkan vote yang tertunda lalu terkirim belakangan.

Uji beban minimum: 200 pemilih dalam satu jam, dua kiosk, satu reader per kiosk.

---

## 17. Urutan pengerjaan yang disarankan

1. Skema database, constraint, dan RLS. Uji dengan SQL langsung.
2. `cast_vote` dan `get_results`. Uji dobel vote dan token kedaluwarsa tanpa UI.
3. Edge Function `card-tap`, `cast-vote`. Uji dengan curl.
4. Ganti `supabaseRepository` untuk jalur pemilih. UI tidak berubah selain sumber data.
5. Auth admin dan penjagaan route.
6. ESP32 dan provisioning perangkat.
7. Uji beban dan uji kegagalan jaringan.
8. Hapus jalur simulasi dari build produksi.

Fase 2 selesai saat poin 1 sampai 7 lulus. Fase 3 selesai saat tap kartu fisik menggantikan simulasi di kiosk nyata dan reader offline tertangani dengan benar.

---

## 18. Di luar cakupan

- Multi pemilihan serentak.
- Voting dari HP pribadi.
- Biometrik dan wajah.
- Notifikasi push.
- Ekspor hasil ke PDF.
- Audit tingkat forensik.
- Kartu DESFire dengan mutual authentication.

Semua ini bisa ditambahkan tanpa membongkar prinsip di bagian 1, kecuali voting dari HP pribadi, yang membutuhkan desain faktor kedua yang berbeda karena tidak ada reader kartu.
