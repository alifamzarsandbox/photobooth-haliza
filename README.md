# Selaut Kasih, Selangit Kenangan

Photobooth Majlis Persaraan Pn. Haliza binti Kamaruzaman, Sekolah Kebangsaan Subang Jaya.

[Laman majlis](https://alifamzarsandbox.github.io/photobooth-haliza/)

## Jalankan projek

Gunakan Node.js 20 atau lebih baharu. Jalankan `npm ci`, kemudian `npm run dev`. Gunakan `npm run build` untuk menghasilkan laman statik dalam `dist/`. Ujian `npm run test:e2e` menggunakan Google Chrome pada Windows.

Butiran majlis dan pilihan Google Drive berada dalam `public/config.js`. Tarikh, masa dan lokasi boleh diisi apabila disahkan. Simpanan foto pada peranti berfungsi tanpa Google Drive.

## Aset majlis

Sembilan bingkai WebP siap guna berada dalam `public/assets/frames/`. Untuk menjana semula aset pada Windows, letakkan fail rujukan asal `samplehaliza.png` di akar projek dan jalankan `python tools/build_frames.py` dengan Pillow. Skrip menggunakan fon Georgia yang tersedia pada Windows.

GitHub Pages membina aplikasi melalui GitHub Actions pada push ke main. Untuk menjana semula bahan cetakan selepas mengesahkan URL, jalankan `node tools/generate-promo-kit.mjs --url "https://alifamzarsandbox.github.io/photobooth-haliza/"`.
