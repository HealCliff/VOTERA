# Edge Functions jalur vote

Empat fungsi untuk alur kiosk: `card-tap`, `tap-status`, `cast-vote`, dan `expire-vote`.
Semua memakai `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` yang otomatis disuntikkan runtime Supabase, jadi tidak ada secret yang ditulis di kode.

## Deploy

Lewat CLI (setelah `supabase login` dan `supabase link --project-ref <ref>`):

```bash
supabase functions deploy card-tap --no-verify-jwt
supabase functions deploy tap-status --no-verify-jwt
supabase functions deploy cast-vote --no-verify-jwt
supabase functions deploy expire-vote --no-verify-jwt
```

Lewat dashboard: **Edge Functions → Deploy new function**, tempel isi `index.ts`, lalu matikan **Verify JWT** untuk keempat fungsi. Autentikasi dilakukan oleh device secret di dalam fungsi.

URL hasil deploy: `https://<project-ref>.supabase.co/functions/v1/<nama-fungsi>`.

## Autentikasi perangkat

Setiap request membawa:

```
x-device-id: KIOSK-01
x-device-secret: <secret>
```

Server menyimpan hanya SHA-256 secret di `kiosk_devices.secret_hash`, lalu membandingkannya secara constant-time. Karena skema hanya menyimpan hash, signature HMAC tidak bisa diverifikasi server; device secret dikirim sebagai bearer credential lewat HTTPS. Replay dicegah dengan `ts` (jendela 30 detik) dan `nonce` unik per perangkat di `scan_events`.

Secret perangkat seed `KIOSK-01` untuk pengembangan: `votely-kiosk-01-dev-secret`.

## Kontrak

### `POST /card-tap`

```json
{ "uid": "A1B2C3D4", "ts": 1764567890, "nonce": "8f2c1a" }
```

- `200 { "status": "accepted", "token": "...", "expiresAt": "...", "ttlSeconds": 60 }`
- `200 { "status": "rejected", "reason": "unknown_card|already_voted|election_closed|token_active", "message": "..." }`
- `401` device secret salah
- `403` perangkat nonaktif
- `409` timestamp di luar jendela atau nonce sudah dipakai (replay)

Token asli hanya dikembalikan sekali di respons ini. Database menyimpan hash SHA-256-nya.

### `GET|POST /tap-status`

Status reader untuk perangkat ini: status pemilihan, jumlah token aktif, dan lima event tap terakhir. Tidak pernah mengembalikan token atau identitas pemilih.

### `POST /cast-vote`

```json
{ "token": "<token dari card-tap>", "candidate_id": "<uuid kandidat>" }
```

- `200 { "status": "accepted", "nomorUrut": 1, "waktu": "..." }`
- `200 { "status": "rejected", "message": "..." }` (token kedaluwarsa/sudah dipakai/pemilihan ditutup)

Memanggil RPC atomik `cast_vote`, jadi dobel vote tetap ditolak constraint database.

### `POST /expire-vote`

```json
{ "token": "<token dari card-tap>" }
```

Dipanggil saat token habis tanpa suara terkirim. Memanggil RPC `expire_vote_token` sehingga kesempatan kartu itu tercatat sebagai suara tidak sah.

## Contoh uji

```bash
BASE=https://<project-ref>.supabase.co/functions/v1
ANON_KEY=<publishable/anon key>
ID=KIOSK-01
SECRET=votely-kiosk-01-dev-secret

curl -s -X POST "$BASE/card-tap" \
  -H "apikey: $ANON_KEY" \
  -H "x-device-id: $ID" -H "x-device-secret: $SECRET" \
  -H "content-type: application/json" \
  -d "{\"uid\":\"A1B2C3D4\",\"ts\":$(date +%s),\"nonce\":\"$RANDOM$RANDOM\"}"
```

Simpan `token` dari respons, lalu pakai untuk `cast-vote` atau `expire-vote`.
