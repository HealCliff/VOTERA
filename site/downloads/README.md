# Berkas unduhan

Taruh APK di folder ini (misal `votera-1.0.0.apk`) lalu isi `apkUrl` di `site/config.js`
dengan `downloads/votera-1.0.0.apk`.

Catatan: Cloudflare Pages membatasi ukuran per berkas sekitar 25 MiB. Jika APK lebih besar,
unggah ke Cloudflare R2 (atau GitHub Releases) dan isi `apkUrl` dengan URL lengkapnya.
