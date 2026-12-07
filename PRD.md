# PRD — Aplikasi Mobile Sistem Voting (React Native)

| Field | Nilai |
|---|---|
| Nama produk | **VOTERA** |
| Platform | Mobile — React Native (Expo, expo-router) |
| Bahasa | TypeScript |
| Database | **Supabase** (Postgres) — **Fase 2** |
| IoT / ESP32 | **Out of scope sekarang** — Fase 3 (future) |
| Target | Demo / tugas kampus |
| Status PRD | Ready for vibecoding |

---

## 1. Ringkasan

Aplikasi mobile untuk pemilihan (voting) dengan **dua dashboard**:

1. **Dashboard Admin** — melihat **siapa saja yang sudah voting** (nama, kelas/NIM, UID kartu, status, waktu, dan pilihan kandidatnya), mengelola pemilih & kandidat, serta membuka/menutup pemilihan.
2. **Dashboard User (Pemilih)** — **hanya statistik**: perolehan suara per kandidat, siapa yang paling banyak dipilih, total suara, dan persentase. **Tidak menampilkan identitas pemilih.**

Karena perangkat IoT/ESP32 belum tersedia, aplikasi **dibangun frontend terlebih dahulu** dengan data simulasi (mock). Setelah frontend selesai dan stabil, baru dilakukan integrasi backend Supabase. IoT menyusul kemudian dengan mengganti satu lapisan adapter.

---

## 2. Prinsip utama: FRONTEND DULU, BACKEND KEMUDIAN

> **Aturan wajib:** Dilarang membuat project Supabase, menulis query Supabase, atau memasang `@supabase/supabase-js` sebelum **Gate 1** lolos. Semua layar harus berjalan lebih dulu dengan data mock lokal.

### Urutan fase

| Fase | Fokus | Hasil | Gate |
|---|---|---|---|
| **Fase 1 — Frontend (SEKARANG)** | Semua UI/UX, navigasi, state, interaksi, mock data | App bisa dijalankan & didemo tanpa internet/Supabase | ✅ Gate 1 |
| **Fase 2 — Backend Supabase** | Schema DB, repository Supabase, realtime, RPC vote | Data tersimpan & sinkron lintas HP | ✅ Gate 2 |
| **Fase 3 — IoT (nanti)** | ESP32 + RFID kirim UID ke `scan_events` | Tap kartu asli → app merespons | ✅ Gate 3 |

### Gate 1 — syarat frontend dianggap selesai

- [ ] Semua layar (tap kartu, vote, sukses, statistik user, PIN petugas, 3 layar admin) bisa dibuka.
- [ ] Simulasi tap kartu → token vote 60 detik → pilih kandidat → sukses → statistik berubah.
- [ ] Dashboard Admin menampilkan daftar pemilih beserta status dan pilihannya, dijaga PIN petugas.
- [ ] Dashboard User **hanya** menampilkan statistik, tanpa nama, NIM, atau UID pemilih.
- [ ] Token vote hilang setelah suara dikirim, dibatalkan, atau kedaluwarsa.
- [ ] Data mock tersimpan di AsyncStorage sehingga tidak hilang setelah reload.
- [ ] Tidak ada satu pun import `@supabase/supabase-js` di kode.

### Gate 2 — syarat backend dianggap selesai

- [ ] Semua pemanggilan data lewat `repository`, bukan langsung dari komponen.
- [ ] Ganti `DATA_SOURCE=mock` → `DATA_SOURCE=supabase` cukup dari `.env`.
- [ ] Vote tersimpan di tabel `votes` dan **dobel vote ditolak**.
- [ ] Statistik user & dashboard admin ter-update realtime.

---

## 3. Persona

| Persona | Kebutuhan |
|---|---|
| **Admin** | Memantau siapa yang sudah voting, melihat detail pemilih, mengelola kandidat & pemilih, membuka/menutup pemilihan, reset demo. |
| **Pemilih (User)** | Memilih kandidat sekali, lalu melihat statistik perolehan suara tanpa mengetahui siapa yang memilih siapa. |

> Demo kampus: tidak ada login pemilih. Tap kartu adalah satu-satunya jalan masuk pemilih. Admin demo masuk lewat **Mode petugas** dengan PIN `2026`; produksi memakai Supabase Auth dan bisa dipindah ke perangkat terpisah.

---

## 4. Scope MVP

### Fase 1 — Frontend saja (yang dikerjakan sekarang)

- [x] Layar Tap kartu: reader siap, token vote 60 detik, tanpa login dan tanpa identitas pemilih
- [x] Layar Vote: daftar kandidat (nomor, nama, foto, visi), pilih satu, konfirmasi
- [x] Layar Sukses tanpa pilihan dan tanpa identitas
- [x] Statistik publik: agregat + peringkat + kandidat paling banyak dipilih
- [x] Mode petugas: PIN demo 30 menit, keluar petugas
- [x] Dashboard Admin: ringkasan, tabel pemilih (nama, kelas, UID, status, waktu, pilihan), kelola kandidat & pemilih, toggle pemilihan, reset demo
- [x] Mock repository + AsyncStorage
- [x] Design system (warna, typography, komponen tombol/kartu/badge)

### Fase 2 — Backend Supabase

- [ ] Schema `voters`, `candidates`, `elections`, `votes`, `scan_events`, `vote_tokens`
- [ ] RPC `cast_vote(token, candidate_id)` (atomik, anti dobel vote)
- [ ] Tap kartu menerbitkan token 60 detik di server
- [ ] Supabase Realtime untuk statistik & dashboard admin
- [ ] Supabase Auth untuk role admin

### Fase 3 — IoT (future)

- [ ] ESP32 + RFID reader → POST UID ke `scan_events`
- [ ] App subscribe `scan_events` menggantikan tombol simulasi

### Out of scope

- Login OAuth, SMS OTP, biometrik
- Export PDF, notifikasi push
- Multi-pemilihan (satu election aktif saja untuk MVP)
- Audit log lengkap / compliance produksi

---

## 5. Arsitektur & struktur folder

```
voting-app/
├── app/
│   ├── _layout.tsx
│   ├── index.tsx                     # Cek token vote, arahkan ke /vote atau /scan
│   ├── login.tsx                     # Redirect lama ke /scan
│   ├── petugas.tsx                   # PIN petugas untuk mode admin demo
│   ├── (user)/
│   │   ├── _layout.tsx               # group kiosk
│   │   ├── (kiosk)/scan.tsx          # tap kartu + token
│   │   ├── (kiosk)/statistik.tsx     # statistik publik
│   │   └── vote/index.tsx            # pilih kandidat + konfirmasi + sukses
│   └── (admin)/
│       ├── _layout.tsx               # tabs + penjaga sesi petugas
│       ├── dashboard.tsx
│       ├── pemilih.tsx
│       └── kandidat.tsx
├── src/
│   ├── components/                   # Button, Card, Badge, BarChart, EmptyState
│   ├── data/
│   │   ├── types.ts                  # Voter, Candidate, Vote, Election
│   │   ├── mockData.ts               # seed hardcoded
│   │   ├── preferences.ts            # token vote + sesi petugas
│   │   ├── auth.ts                   # PIN petugas demo
│   │   ├── repository.ts             # interface + pilih source dari env
│   │   ├── mockRepository.ts         # Fase 1 (AsyncStorage)
│   │   └── supabaseRepository.ts     # Fase 2 (kosong/stub dulu)
│   ├── hooks/                        # useVotingData, useSessionCountdown, useAdminExit
│   ├── theme/                        # colors.ts, spacing.ts
│   └── utils/
└── .env.example                      # DATA_SOURCE=mock
```

**Aturan arsitektur penting:** komponen/layar **dilarang** mengakses Supabase atau AsyncStorage langsung. Semua lewat `repository`. Ini yang membuat transisi Fase 1 → Fase 2 cukup mengganti satu file.

### Kontrak repository (dijalankan di kedua fase)

```ts
interface Repository {
  getVoters(): Promise<Voter[]>;
  getVoter(uid: string): Promise<Voter | null>;
  addVoter(v: Omit<Voter, 'sudahVote'>): Promise<void>;
  getCandidates(): Promise<Candidate[]>;
  addCandidate(c: Omit<Candidate, 'id'>): Promise<void>;
  getElection(): Promise<Election>;
  setElectionActive(aktif: boolean): Promise<void>;
  castVote(uid: string, candidateId: string): Promise<Result>;
  getVotes(): Promise<Vote[]>;
  subscribe(listener: () => void): () => void; // realtime / mock listener
  resetDemo(): Promise<void>;
  simulateTap(uid: string): Promise<void>;     // dipakai Fase 1 & 3
}
```

---

## 6. Detail layar & acceptance criteria

### 6.1 Boot (`app/index.tsx`)

- Baca token vote dari penyimpanan lokal.
- Token aktif → langsung ke layar vote.
- Token kedaluwarsa → hapus token, ke layar tap dengan pesan kedaluwarsa.
- Tidak ada token → ke layar tap.

**AC:**
- [ ] Reload saat token masih berlaku kembali ke layar vote tanpa kehilangan token.
- [ ] Token kedaluwarsa tidak pernah membuka layar vote.
- [ ] Rute lama `/login` diarahkan ke `/scan`.

> **Catatan implementasi Fase 1 (kiosk):** layar role picker dan login pemilih dipensiunkan. Admin masuk lewat `/petugas` dengan PIN demo, dan statistik publik dibuka dari layar tap.

---

### 6.2 Scan — Tap Kartu (`app/(user)/(kiosk)/scan.tsx`)

- Layar idle tanpa login: ilustrasi reader, status reader, dan teks "Tempelkan kartu".
- **Karena IoT belum ada:** kontrol demo untuk menap kartu berikutnya, kartu yang sudah dipakai, kartu tak dikenal, dan memutuskan reader.
- Tap valid menerbitkan token vote 60 detik lalu pindah ke `/vote`.
- Layar tidak menampilkan nama, NIM, atau UID pemilih. Hanya jumlah kartu terdaftar, sudah memilih, dan sisa.
- Jika pemilihan ditutup atau reader terputus, tombol tap dinonaktifkan.

**AC:**
- [ ] Tap kartu valid membuka layar vote tanpa layar identitas.
- [ ] Kartu yang sudah vote dan kartu tak dikenal ditolak dengan pesan jelas.
- [ ] Reader terputus memblokir tap.
- [ ] Saat Fase 3, `simulateTap()` diganti ESP32 tanpa mengubah layar ini.

> **Catatan implementasi Fase 1 (kiosk):** daftar pemilih dihapus supaya bilik tidak membocorkan identitas. Token berlaku 60 detik dan menjadi satu-satunya izin masuk layar vote.

---

### 6.3 Vote (`app/(user)/vote/index.tsx`)

- Hanya bisa dibuka dengan token vote aktif. Tanpa token, kembali ke layar tap.
- Hitung mundur token 60 detik tampil di header.
- List kandidat: foto, nomor urut, nama, visi singkat. Pilih **tepat satu** (radio-like).
- Tombol **"Kirim Vote"** → modal konfirmasi: *"Yakin memilih {nama kandidat}?"* → Ya / Batal.
- Sukses → layar Sukses tanpa nama kandidat, tanpa jam persis, dan tanpa identitas pemilih, reset otomatis 15 detik.
- **Batalkan token** menghapus token dan kembali ke layar tap.

**AC:**
- [ ] Tombol Kirim disabled sebelum kandidat dipilih.
- [ ] Konfirmasi bisa dibatalkan tanpa menyimpan.
- [ ] Vote hanya tersimpan sekali; mencoba lagi ditolak.
- [ ] Token kedaluwarsa saat layar terbuka mengembalikan bilik ke layar tap.
- [ ] Tidak ada nama, NIM, atau UID pemilih di layar vote maupun sukses.

---

### 6.4 Statistik Publik (`app/(user)/(kiosk)/statistik.tsx`)

> **Ini dashboard yang hanya boleh melihat statistik. TIDAK BOLEH ada daftar nama pemilih atau info siapa memilih siapa.**

- Kartu ringkas: **Total suara**, **Jumlah kandidat**, **Partisipasi** (sudah vote / total pemilih).
- Banner besar: **"Paling banyak dipilih: {nama kandidat} ({n} suara)"**.
- Grafik batang horizontal per kandidat: nomor, nama, batang proporsional, jumlah & persentase.
- Urutan peringkat (1, 2, 3…).
- Pull-to-refresh + update otomatis via `repository.subscribe`.

**AC:**
- [ ] Hanya menampilkan agregat suara — **nol identitas pemilih**.
- [ ] Persentase dihitung dari total suara (handle divisio by 0 → 0%).
- [ ] Statistik berubah seketika setelah vote berhasil.

---

### 6.5 Dashboard Admin — Ringkasan (`app/(admin)/dashboard.tsx`)

- Kartu ringkas: **Total pemilih**, **Sudah voting**, **Belum voting**, **Total suara**.
- Daftar 5 pemilih terakhir yang voting (nama + waktu).
- Grafik batang perolehan kandidat (sama seperti statistik publik, tapi admin boleh lihat lebih detail).
- Toggle **Pemilihan aktif / ditutup**.
- Tombol **Keluar petugas** yang menghapus sesi dan kembali ke layar tap.

**AC:**
- [ ] Angka ringkas konsisten dengan data pemilih & votes.
- [ ] Toggle mempengaruhi layar vote (vote ditolak saat nonaktif).
- [ ] Admin bisa melihat siapa yang voting terbaru.
- [ ] Tanpa sesi petugas, route admin tidak bisa dibuka.

---

### 6.6 Dashboard Admin — Pemilih (`app/(admin)/pemilih.tsx`)

Tabel/card list dengan kolom:

| Nama | Kelas/NIM | UID Kartu | Status | Waktu Vote | Pilihan |
|---|---|---|---|---|---|

- Search by nama/UID, filter chip: `Semua` / `Sudah` / `Belum`.
- Tombol **+ Tambah Pemilih** (form: nama, kelas, UID).
- Tombol **Ubah** dan **Hapus** pada setiap kartu pemilih. UID terkunci saat pemilih sudah memilih, dan pemilih yang sudah memilih tidak bisa dihapus.
- **Ini jawaban kebutuhan admin: "bisa lihat siapa saja yang voting mulai dari nama dll"** — termasuk kandidat yang dipilihnya.

**AC:**
- [ ] Status & waktu vote tampil benar (`: --` jika belum).
- [ ] Kolom Pilihan menampilkan nama kandidat atau `-`.
- [ ] Search & filter berfungsi.
- [ ] Tambah pemilih langsung bisa dipakai pada simulasi tap berikutnya.
- [ ] Ubah pemilih menyimpan perubahan nama, NIM, kelas, dan UID, lalu langsung terlihat di daftar.
- [ ] Hapus pemilih meminta konfirmasi dan menolak pemilih yang sudah memilih.

---

### 6.7 Dashboard Admin — Kandidat (`app/(admin)/kandidat.tsx`)

- List kandidat: nomor urut, foto, nama, visi, **jumlah suara**.
- Tombol **+ Tambah Kandidat**.
- Tombol **Ubah** dan **Hapus** pada setiap kartu kandidat. Kandidat yang sudah punya suara tidak bisa dihapus.
- Tombol **Reset Demo** (hapus semua votes, set semua pemilih jadi belum vote, konfirmasi dulu).

**AC:**
- [ ] Jumlah suara per kandidat sesuai tabel votes.
- [ ] Ubah kandidat menyimpan perubahan nama, nomor urut, dan visi tanpa memutus suara yang sudah masuk.
- [ ] Hapus kandidat meminta konfirmasi dan menolak kandidat yang sudah punya suara.
- [ ] Reset demo mengembalikan app ke kondisi awal.
- [ ] Setelah reset, bilik kembali normal tanpa sisa token atau pesan lama.

---

### 6.8 Mode Petugas (`app/petugas.tsx`)

- Input PIN 6 digit. Demo memakai `2026`.
- PIN benar membuat sesi petugas 30 menit lalu membuka `/dashboard`.
- PIN salah menampilkan pesan tanpa membocorkan PIN yang benar.

**AC:**
- [ ] PIN salah ditolak.
- [ ] Sesi petugas tersimpan dan bertahan saat pindah tab.
- [ ] Sesi kedaluwarsa mengembalikan pengguna ke halaman petugas.
- [ ] **Keluar petugas** menghapus sesi dan kembali ke layar tap.

---
## 7. Design system (untuk vibecoding konsisten)

```ts
colors = {
  primary:    '#4F46E5', // indigo
  primaryDark:'#3730A3',
  accent:     '#10B981', // hijau sukses
  warning:    '#F59E0B', // banner simulasi
  danger:     '#EF4444',
  background: '#F8FAFC',
  surface:    '#FFFFFF',
  text:       '#0F172A',
  muted:      '#64748B',
  border:     '#E2E8F0',
}
radius: { sm: 8, md: 12, lg: 16, pill: 999 }
spacing: 4/8/12/16/24/32
typography: title 24 bold, subtitle 16 semibold, body 14, caption 12 muted
```

Komponen wajib: `Button`, `Card`, `Badge`, `BarChart` (pakai View biasa, **tanpa library chart** biar vibecoding cepat), `EmptyState`, `ConfirmModal`.

---

## 8. Data model Supabase (Fase 2 — jangan dikerjakan sekarang)

```sql
create table voters (
  uid text primary key,
  nama text not null,
  kelas text,
  sudah_vote boolean default false,
  created_at timestamptz default now()
);

create table candidates (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  nomor_urut int,
  visi text,
  foto_url text
);

create table elections (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  aktif boolean default false,
  ditutup_pada timestamptz
);

create table votes (
  id uuid primary key default gen_random_uuid(),
  election_id uuid references elections(id),
  voter_uid text references voters(uid),
  candidate_id uuid references candidates(id),
  created_at timestamptz default now(),
  unique(election_id, voter_uid)   -- anti dobel vote
);

create table scan_events (
  id bigint generated always as identity primary key,
  uid text not null,
  device_id text,
  created_at timestamptz default now()
);

create table vote_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  voter_uid text not null references voters(uid),
  election_id uuid references elections(id),
  device_id text,
  expires_at timestamptz not null,     -- 60 detik
  used_at timestamptz
);

alter publication supabase_realtime add table votes;
alter publication supabase_realtime add table voters;
```

RPC `cast_vote(token_hash, candidate_id)` → kunci token, tolak kalau tidak ada, sudah dipakai, atau kedaluwarsa, cek election aktif, insert vote, tandai token terpakai dan `sudah_vote = true` dalam satu transaksi. Tangani `unique_violation` dengan pesan "Anda sudah voting".

---

## 9. Non-functional

- **Privasi:** Statistik publik tidak pernah menerima field `nama` pemilih dari query votes (hanya agregat).
- **Performa:** gunakan `FlatList`, hindari shadow berlebih, batang grafik pakai `View` dengan width persentase.
- **Offline demo:** Fase 1 harus jalan tanpa koneksi.
- **Konsistensi:** UID kartu disimpan uppercase hex (`A1B2C3D4`).
- **Debounce simulasi:** satu tap = satu event, satu token = satu suara.
- **Token:** berlaku 60 detik, dihapus setelah suara dikirim, dibatalkan, atau kedaluwarsa.
- **Sesi petugas:** 30 menit di demo, dijaga di layout admin.

---

## 10. Risiko & mitigasi

| Risiko | Mitigasi |
|---|---|
| Terlalu banyak library bikin vibecoding error | Pakai Expo + expo-router; **tanpa chart library**, tanpa native module di Fase 1 |
| Terjebak Supabase sebelum frontend matang | Gate 1 eksplisit: dilarang import supabase-js |
| IoT belum ada tapi ingin demo realistis | `simulateTap()` sudah disiapkan, ganti source di Fase 3 |
| Admin & user tercampur | Dua route group terpisah `(user)` dan `(admin)`, admin dijaga sesi petugas |
| Dobel vote | Constraint `unique(election_id, voter_uid)` + RPC atomik + token sekali pakai |
| Kartu dipinjamkan | Petugas mengawasi tap, kartu dianggap identitas, token 60 detik |

---

## 11. Prompt pack untuk vibecoding (copy-paste berurutan)

> **Prompt 0 — Global rules (tempel di awal setiap sesi):**
> "Buat aplikasi React Native pakai Expo + expo-router + TypeScript. Ikuti PRD ini persis. **Fase 1 SAJA: jangan install/import `@supabase/supabase-js`, jangan buat project Supabase.** Semua data lewat `src/data/repository.ts`. Semua komponen pakai design system di `src/theme`. Gunakan AsyncStorage untuk mock persistence. Jangan pakai library chart — grafik batang pakai View. Kode harus bisa dijalankan dengan `npx expo start`."

1. **Setup** — "Inisialisasi project Expo + expo-router + TypeScript. Buat struktur folder sesuai PRD, design tokens, dan komponen dasar Button/Card/Badge/EmptyState/ConfirmModal."
2. **Types & mock data** — "Buat `src/data/types.ts` dan `mockData.ts` dengan 6 pemilih, 4 kandidat, 1 election aktif. UID uppercase hex."
3. **Repository** — "Buat `repository.ts` (interface + env `DATA_SOURCE`), `mockRepository.ts` dengan AsyncStorage, dan `supabaseRepository.ts` berisi stub yang melempar error 'Belum diimplementasikan'."
4. **Boot & navigasi** — "Buat `app/index.tsx` yang membaca token vote lalu mengarahkan ke `/vote` atau `/scan`. Group `(user)` berisi layar tap, vote, dan statistik. Group `(admin)` dijaga sesi petugas."
5. **Tap + Vote** — "Buat layar tap tanpa login yang menerbitkan token 60 detik, lalu `vote/index.tsx` dengan pilih kandidat, modal konfirmasi, layar sukses tanpa identitas, dan reset otomatis."
6. **Statistik publik** — "Buat `statistik.tsx`: kartu ringkas, banner kandidat paling banyak, grafik batang, peringkat. **Dilarang menampilkan nama, NIM, atau UID pemilih.**"
7. **Mode petugas & admin** — "Buat `petugas.tsx` dengan PIN demo `2026` dan sesi 30 menit. Buat 3 layar admin persis AC di PRD, termasuk tabel pemilih dengan kolom Pilihan, search/filter, toggle election, dan Reset Demo."
8. **Verifikasi Gate 1** — "Cek semua AC Gate 1. Pastikan tidak ada import supabase. Perbaiki error TypeScript."
9. **Baru Fase 2** — "Setelah Gate 1 lolos, install supabase-js, isi `supabaseRepository.ts`, jalankan SQL skema di PRD, lalu ganti `DATA_SOURCE=supabase`."

---

## 12. Definition of Done (Fase 1)

- [ ] `npx expo start` jalan tanpa error
- [ ] Semua layar sesuai AC
- [ ] Bisa didemo dari awal sampai hasil statistik tanpa IoT & tanpa Supabase
- [ ] Tap kartu menerbitkan token 60 detik, satu token satu suara
- [ ] Admin melihat siapa voting + pilihannya; pemilih hanya melihat statistik
- [ ] Mode petugas bisa masuk dan keluar dengan bersih
- [ ] Reset demo berfungsi
- [ ] Siap masuk Fase 2 tinggal ganti `DATA_SOURCE`
