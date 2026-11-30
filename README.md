# Selaut Kasih, Selangit Kenangan

Photobooth Majlis Persaraan Pn. Haliza binti Kamaruzaman, Sekolah Kebangsaan Subang Jaya.

[Laman majlis](https://alifamzarsandbox.github.io/photobooth-haliza/)

## Jalankan projek

Gunakan Node.js 20 atau lebih baharu. Jalankan `npm ci`, kemudian `npm run dev`. Gunakan `npm run build` untuk menghasilkan laman statik dalam `dist/`. Ujian `npm run test:e2e` menggunakan Google Chrome pada Windows.

Butiran majlis dan pilihan Google Drive berada dalam `public/config.js`. Butiran mengikut jemputan Srikandi Sejati untuk Jumaat, 4 Disember 2026, 2.30 petang di SK Subang Jaya. Simpanan foto pada peranti berfungsi tanpa Google Drive.

## Aset majlis

Sembilan fail induk yang boleh disunting dalam ArtCraft VectorCraft berada dalam `artcraft/`. Versi WebP lutsinar untuk kamera dan eksport berada dalam `public/assets/frames/`. Jalankan `python tools/build_frames.py` pada Windows dengan Pillow dan ArtCraft VectorCraft untuk membina semula semua fail induk dan eksport. Geometri ruang foto dikongsi dengan aplikasi melalui `src/frames/geometry.json`. Gunakan Palatino Linotype dan Monotype Corsiva untuk mengekalkan tipografi cetakan.

GitHub Pages membina aplikasi melalui GitHub Actions pada push ke main. Untuk menjana semula bahan cetakan selepas mengesahkan URL, jalankan `node tools/generate-promo-kit.mjs --url "https://alifamzarsandbox.github.io/photobooth-haliza/"`.
