<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/votera-logo-dark.png" />
    <img src="assets/votera-logo-light.png" alt="Logo VOTERA" width="280" />
  </picture>
</p>

# VOTERA

Aplikasi kiosk sistem voting untuk pemilihan kampus. Dibangun dengan Expo, expo-router, TypeScript, dan Supabase.

- Halaman download: https://votera.healcliff.my.id
- Versi web: https://votera.votera.workers.dev

Status saat ini: **Fase 1 selesai, backend Fase 2 berjalan di Supabase**. Skema, RLS, RPC, seed, Auth admin, realtime, dan Edge Function jalur vote sudah ada. Perangkat RFID fisik menyusul di Fase 3.

Dikembangkan oleh [HealCliff](https://github.com/HealCliff).

## Menjalankan

```bash
npm install
npx expo start
```

Buka di Expo Go (Android/iOS) atau tekan `w` untuk versi web.

Perintah lain:

```bash
npm run typecheck
npm run web
```

## Alur demo

1. Aplikasi langsung membuka layar tap. Tidak ada login pemilih. Tekan **Simulasikan tap kartu**.
2. Kartu valid menerbitkan token vote 60 detik, lalu layar pindah ke daftar kandidat.
3. Pilih satu kandidat, tekan **Kirim Vote**, lalu konfirmasi.
4. Layar sukses tidak menampilkan pilihan maupun identitas. Bilik kembali ke layar tap otomatis dalam 15 detik, atau tekan **Selesai sekarang**.
5. Untuk melihat rekap agregat, tekan **Lihat hasil sementara** di layar tap.
6. Untuk dashboard admin, tekan **Mode petugas**, pilih akun petugas, lalu masukkan PIN demo. Akun Rani memakai `2026`, akun Sinta memakai `2027`.

Di layar tap ada kontrol demo untuk memutuskan reader, menap kartu yang sudah dipakai, dan menap kartu tak dikenal. Saat reader terputus, tombol tap dinonaktifkan dan muncul instruksi memanggil petugas.

Data disimpan di AsyncStorage, jadi tetap ada setelah aplikasi di-reload.

Kartu demo: `A1B2C3D4` sampai `1C2D3E4F`, masing-masing satu suara. Setelah suara masuk, kartu itu tidak bisa dipakai lagi. Tombol tap memilih otomatis kartu berikutnya yang belum memilih supaya demo tetap satu ketukan.

## Aturan akses

- **Pemilih**: tidak login. Tap kartu adalah satu-satunya jalan masuk. Layar pemilih tidak pernah menampilkan nama, NIM, atau UID, hanya status reader, token, dan agregat.
- **Token vote**: berlaku 60 detik dan hanya untuk satu suara. Kalau habis tanpa suara terkirim, kesempatan itu menjadi suara tidak sah. Token dihapus saat suara dikirim, dibatalkan, kedaluwarsa, atau bilik direset.
- **Petugas**: dua akun demo bernama, Rani Puspita (`2026`) dan Sinta Maharani (`2027`). Sesi 30 menit dijaga di layout `(admin)`, dan nama akun tampil di header serta tersimpan di sesi. Tombol **Keluar petugas** menghapus sesi dan kembali ke layar tap. Admin melihat identitas lengkap, UID, waktu, dan pilihan.

Struktur ini sengaja dibuat supaya produksi bisa memindahkan dashboard admin ke perangkat terpisah tanpa mengubah layar pemilih.

## Struktur

```
app/
  index.tsx                  Cek token vote, arahkan ke /vote atau /scan
  petugas.tsx                Pilih akun + PIN untuk mode admin demo
  login.tsx                  Redirect lama ke /scan
  (user)/
    (kiosk)/scan.tsx         Tap kartu, status reader, token 60 detik
    (kiosk)/statistik.tsx    Statistik agregat publik
    vote/index.tsx           Pilih kandidat, konfirmasi, sukses, reset
  (admin)/
    _layout.tsx              Penjaga sesi petugas, keluar otomatis
    dashboard.tsx            Ringkasan, toggle pemilihan, voting terbaru
    pemilih.tsx              Daftar pemilih, search, filter, tambah, ubah, hapus
    kandidat.tsx             Kelola kandidat, ubah, hapus, jumlah suara, reset demo
src/
  components/                Button, Card, Badge, BarChart, dll
  data/
    types.ts                 Voter, Candidate, Election, Vote
    mockData.ts              6 pemilih, 4 kandidat, 1 pemilihan aktif
    preferences.ts           Token vote + sesi petugas + masa berlaku
    auth.ts                  Dua akun + PIN petugas demo
    repository.ts            Interface + pemilih data source
    mockRepository.ts        AsyncStorage + notifikasi perubahan
    supabaseRepository.ts    Repository Supabase (tabel, RPC, storage)
  lib/
    supabase.ts              Client Supabase dari environment
  hooks/                     Store data, statistik, scan, keluar petugas
  theme/                     Warna, spacing, tipografi
  utils/                     Format tanggal, UID, statistik, kompresi foto kandidat
```

Semua layar mengambil data lewat `src/data/repository.ts`. Tidak ada layar yang mengakses AsyncStorage atau Supabase secara langsung.

## Data source

Fase 1 memakai mock:

```env
EXPO_PUBLIC_DATA_SOURCE=mock
EXPO_PUBLIC_ALLOW_SIMULATE=true
EXPO_PUBLIC_DEVICE_ID=KIOSK-01
EXPO_PUBLIC_ADMIN_PIN_1=2026
EXPO_PUBLIC_ADMIN_PIN_2=2027
```

- `EXPO_PUBLIC_DATA_SOURCE=mock` memakai AsyncStorage, menampilkan tombol reset demo, dan menampilkan hint PIN demo.
- `EXPO_PUBLIC_ALLOW_SIMULATE` mengatur tombol simulasi tap dan panel kontrol reader. Default aktif saat data source mock. Set `false` untuk demo tanpa kontrol tap.
- `EXPO_PUBLIC_DEVICE_ID` mengganti label perangkat di layar tap. Default `KIOSK-01`. Fase 2 memakai nilai ini sebagai ID perangkat saat validasi tap.
- `EXPO_PUBLIC_ADMIN_PIN_1` dan `EXPO_PUBLIC_ADMIN_PIN_2` mengganti PIN dua akun petugas demo. Nilainya dibundel ke aplikasi, jadi hanya untuk demo. Fase 2 memakai Supabase Auth.
- Saat `EXPO_PUBLIC_DATA_SOURCE=supabase`, tombol simulasi, reset demo, dan hint PIN demo otomatis hilang.

Fase 2 cukup mengisi `supabaseRepository.ts` lalu mengganti nilai tersebut menjadi `supabase`. Lihat `.env.example`.

Untuk mode Supabase, isi juga:

```env
EXPO_PUBLIC_DATA_SOURCE=supabase
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

Catatan status Fase 2: statistik publik sudah memakai RPC `get_results`, CRUD admin sudah memakai tabel dan RPC Supabase, foto kandidat diunggah ke Storage, dan admin di mode Supabase masuk lewat Supabase Auth (email + sandi) dengan hak akses dari tabel `profiles`. Edge Function jalur vote (`card-tap`, `tap-status`, `cast-vote`, `expire-vote`) ada di `supabase/functions/` dan sudah dihubungkan ke layar kiosk. Deploy ke proyek Supabase dengan `supabase functions deploy <nama> --no-verify-jwt`. Simulasi tap di mode Supabase hanya muncul saat `EXPO_PUBLIC_ALLOW_SIMULATE=true`; jangan aktifkan di produksi.

Realtime admin untuk `votes`/`voters` dan RPC `import_voters` (impor massal NIM + UID) tersedia di `supabase/migrations/20261207000003_realtime_and_import.sql`.

## Fase 2 dan Fase 3

Rancangan backend Supabase, validasi kartu di server, token sekali pakai, auth admin, dan integrasi ESP32 ada di `docs/DESAIN-FASE-2-3.md`. Dokumen itu belum berupa kode, hanya keputusan dan kontrak yang perlu disepakati sebelum implementasi.

## Catatan Fase 1

- Tidak ada login pemilih dan tidak ada konfirmasi identitas. Tap kartu langsung membuka kandidat.
- Dashboard pemilih hanya menampilkan agregat suara. Nama, NIM, UID, dan pilihan pemilih tidak pernah dirender di sana.
- Layar sukses tidak menampilkan kandidat yang dipilih maupun jam persis, supaya tidak bisa difoto dan dicocokkan dengan daftar admin sebagai bukti.
- Token vote berumur 60 detik. Kalau waktu habis sebelum suara dikirim, kesempatan vote kartu itu dicatat sebagai suara tidak sah dan kartu tidak bisa dipakai lagi. Token dihapus dan bilik kembali ke layar tap dengan pesan yang jelas.
- Suara tidak sah dihitung di persentase kandidat dan tampil sebagai baris tersendiri di daftar perolehan suara statistik publik. Persentase memakai total surat suara, yaitu suara sah ditambah suara tidak sah.
- Sesi petugas berumur 30 menit dan berakhir otomatis, lewat tombol **Keluar petugas**, atau saat tab admin dibuka tanpa sesi. Lima menit terakhir menampilkan peringatan hitung mundur, dan satu menit terakhir berubah merah.
- Membatalkan token mengembalikan reader ke status siap, tidak tertahan di "Kartu terbaca".
- Di tablet lanskap, layar tap memakai dua kolom (reader di kiri, token dan tombol di kanan) dan daftar kandidat melebar. Statistik publik, layar petugas, dan dashboard admin juga memakai dua kolom pada lebar 900 ke atas. Di ponsel semuanya tetap satu kolom.
- Admin bisa menambah, mengubah, dan menghapus pemilih serta kandidat. Pemilih yang sudah memilih dan kandidat yang sudah punya suara tidak bisa dihapus supaya rekap tidak rusak.
- Lapisan demo dipisah dari alur produksi: tombol simulasi tap dan panel kontrol reader hanya muncul saat `EXPO_PUBLIC_ALLOW_SIMULATE` aktif, sedangkan reset demo dan hint PIN demo hanya muncul saat data source mock.
- Kalau daftar pemilih kosong, layar tap menampilkan pesan "Belum ada pemilih" dan tidak lagi menyebut semua kartu sudah memilih.
- Dobel vote ditolak di repository dan dicek lagi di layar vote.
- Reset demo mengembalikan 6 pemilih, 4 kandidat, tanpa suara, dan pemilihan aktif.
- Ikon aplikasi, favicon, adaptive icon, splash, dan logo di header memakai aset VOTERA. Splash dikonfigurasi lewat `expo-splash-screen` dengan `assets/splash-icon.png`, dan ditahan sampai font selesai dimuat supaya tidak muncul kilatan layar kosong. Logo lengkap ada di `assets/votera-logo.png`, mark V saja di `assets/votera-mark.png`.
- Orientasi aplikasi diset `default`, jadi tablet bisa dipakai lanskap maupun potret. Layout lanskap tablet aktif pada lebar 900 ke atas.
- Penyimpanan lokal tetap memakai awalan `votely.` agar data dan sesi lama tidak hilang setelah rebranding.
- Admin bisa memilih foto kandidat dari galeri. Foto dipotong persegi, diperkecil ke 320 px, dikompres JPEG, lalu disimpan sebagai data URI di AsyncStorage untuk demo. Tanpa foto, kartu memakai inisial nama. Fase 2 memindahkan berkas ke Supabase Storage dan hanya menyimpan URL di database.
- Versi `react-native-reanimated`, `react-native-worklets`, dan `react-native-gesture-handler` dikunci ke versi bawaan Expo SDK 58 supaya tidak terjadi mismatch JS dan native saat membuka dashboard admin di Expo Go.
- Layar kiosk dan dashboard admin menahan layar tetap menyala lewat `expo-keep-awake` selama aplikasi terbuka.
- Tombol back Android diblokir di area kiosk supaya pemilih tidak keluar dari alur. Navigasi tetap memakai tombol yang tersedia di layar.
- Error boundary di root layout menampilkan layar "Bilik perlu dimuat ulang", membersihkan token vote, lalu kembali ke layar tap. Di mode pengembangan, pesan teknis ikut ditampilkan untuk membantu diagnosis.
- Status jaringan dipantau lewat `expo-network`. Saat `EXPO_PUBLIC_DATA_SOURCE=supabase` dan koneksi putus, tap kartu dan pengiriman vote diblokir sampai jaringan pulih. Di mode mock, muncul pemberitahuan bahwa demo tetap berjalan tanpa jaringan.

## Gate 1

- [x] Tanpa login pemilih, tap kartu menerbitkan token vote 60 detik.
- [x] Semua layar bisa dibuka: tap kartu, vote, sukses, statistik, PIN petugas, 3 layar admin.
- [x] Alur kiosk: token 60 detik, hitung mundur, status reader, reader terputus, reset otomatis setelah sukses.
- [x] Token yang habis tanpa vote tercatat sebagai suara tidak sah, tampil di daftar perolehan suara statistik publik.
- [x] Sesi petugas 30 menit dengan peringatan hitung mundur lima menit terakhir, nama akun tampil di header.
- [x] Dua akun petugas demo bernama dengan PIN terpisah lewat environment.
- [x] Admin bisa memilih, mengganti, dan menghapus foto kandidat; foto tampil di daftar kandidat dan layar vote.
- [x] Label perangkat kiosk bisa diatur lewat `EXPO_PUBLIC_DEVICE_ID`.
- [x] Simulasi tap, pilih kandidat, sukses, statistik berubah.
- [x] Dashboard admin menampilkan pemilih beserta status, waktu, dan pilihan, dijaga PIN petugas.
- [x] Admin bisa menambah, mengubah, dan menghapus pemilih serta kandidat. Data yang sudah punya suara dilindungi dari penghapusan.
- [x] Dashboard pemilih hanya statistik agregat tanpa identitas.
- [x] Data mock tersimpan di AsyncStorage.
- [x] Tidak ada import `@supabase/supabase-js` (kondisi Fase 1; Fase 2 sudah memakai Supabase).

## Kontributor

- [HealCliff](https://github.com/HealCliff) - pengembang
- [OpenCode](https://opencode.ai) - AI coding agent
