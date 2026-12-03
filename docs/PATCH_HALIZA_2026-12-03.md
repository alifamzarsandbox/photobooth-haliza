# Patch Photobooth Haliza — 3 Disember 2026

Susulan pilihan pengguna: [layout Group dikembalikan ke susunan lama dengan saiz fon kecil dikekalkan](GROUP_LAYOUT_2026-12-03.md). Bukti di bawah merekod patch asal sebelum pilihan susulan itu.

Sasaran ialah repositori `photobooth-haliza` dan [laman majlis](https://alifamzarsandbox.github.io/photobooth-haliza/). Projek `photobooth-persaraan` yang membuka chat ini ialah salinan annual dinner; tiada patch digunakan pada projek itu. Arahan pengguna “baiki dan apply pada web. GO!” membenarkan penerbitan selepas pengesahan.

## Padanan versi asal

Laman langsung dan binaan tempatan asal menggunakan `assets/index-B13oJJOU.js`. Commit asal ialah `aa296281b40e2c6232b5ef6ddda1f4cb6e5dfcd7`. Ujian regresi pada versi itu mencatat 4/19 lulus, 15 gagal, dan menghasilkan semula keenam-enam masalah dalam kit. Sembilan JPEG asal disimpan melalui butang Save Photo aplikasi, bukan melalui lukisan semula bingkai dalam alat ujian.

## 1. Sesi strip dan Retake

Punca: laluan masuk strip mengosongkan `stripShots` tetapi meninggalkan `replacingSingleSlotIndex` dan `shots` eksport. Muat naik atau tangkapan seterusnya dianggap penggantian slot sesi lama. Sesi baharu kini membersihkan semua foto, slot, Retake dan transform. Keputusan muat naik atau render daripada paparan yang sudah ditinggalkan dibuang. Retake dalam sesi yang sama terus mengekalkan dua slot lain.

## 2. Kitar hayat kamera

Punca: `getUserMedia` yang belum selesai tidak dibatalkan secara logik semasa keluar. Strim yang tiba kemudian dipasang semula pada video. Permintaan kini mempunyai identiti dan pembatalan tersendiri. Semua trek strim lama dihentikan; keputusan lama selepas pemerolehan, enumerasi, playback dan metadata tidak boleh menyentuh kamera baharu.

## 3. Klik pemulihan kamera

Punca: pengendali pan/zoom pada seluruh bekas bingkai memanggil `setPointerCapture`, lalu klik tetikus butang panel dihantar ke bekas itu. Gerak langsung kini terhad kepada bukaan foto dan mengabaikan kawalan interaktif. Butang Gallery dan Retry menerima pengaktifan biasa.

## 4. Tab strip aktif

Punca: `setMode('strip')` menetapkan semula foto walaupun mod tidak berubah. Pemilihan semula tab aktif kini tidak mengubah keadaan. Tindakan memulakan sesi baharu masih membersihkan strip.

## 5. Countdown dibatalkan

Punca: operasi lama dan baharu berkongsi boolean `abortCapture`. Permulaan baharu menetapkannya semula sebelum operasi lama terjaga. Setiap countdown/turutan kini mempunyai token operasi; sambungan selepas `await` dan `finally` hanya bertindak jika token masih sah.

## 6. Space pada kawalan berfokus

Punca: pintasan dokumen hanya mengecualikan INPUT dan mengambil alih Space pada butang. Pintasan kini menghormati kawalan interaktif dan kandungan boleh sunting. Butang mod dan pengatup menggunakan pengaktifan asli, manakala pintasan latar studio dikekalkan.

## Visual A–D

Tajuk dikecilkan dan pembahagi mendatar mendapat ruang khusus antara tajuk dengan nama pada Portrait, Group dan Strip. Maroon menggunakan burgundi, krim suam dan aksen champagne/lembut tanpa rama-rama. Group disusun semula sebagai blok kepala dan dedikasi berpusat; Ivory menggunakan gugusan botani yang bersambung. Koordinat apertur dalam `geometry.json` dikekalkan. Sumber aset dan canvas sandaran berkongsi profil reka bentuk.

HUD strip berada pada baris sebenar di luar karya. Pengiraan tinggi bingkai menolak tinggi HUD dan tray yang diukur. Studio boleh ditatal pada skrin pendek; saiz kawalan dikekalkan. HUD tidak dimasukkan ke JPEG.

## Bukti

- [Helaian sembilan eksport sebenar](patch-evidence/nine-exports.jpg)
- [Perbandingan sebelum/selepas](patch-evidence/before-after.jpg)
- [Studio telefon 390 × 844](patch-evidence/after/studio-strip-390x844.png)
- [Studio telefon 360 × 640](patch-evidence/after/studio-strip-360x640.png)
- [Pengatup dicapai melalui tatal](patch-evidence/after/studio-strip-short-dock.png)
- [Bukti Retake pada telefon pendek](patch-evidence/after/studio-strip-retake-360x640.png)
- [Butiran ujian runtime](patch-evidence/runtime-report.md)
- [Audit sumber bingkai](patch-evidence/frame-report.md)

## Perintah pengesahan

```powershell
python tools/build_frames.py
npm run build
npm run test:regressions
npm run test:e2e
npm run test:visuals
python tools/build_patch_evidence.py
git diff --check
```

Semua ujian browser menggunakan Chrome desktop. Galeri menggunakan foto sintetik. Kamera menggunakan strim canvas asli yang boleh dikawal dan kamera simulasi Chrome; masa ujian perlumbaan dikawal melalui janji tertangguh dan jam Playwright. Sentuhan ialah emulasi, bukan peranti fizikal. Safari/iPhone fizikal dan perkongsian terus WhatsApp tidak diuji.

## Keputusan akhir setempat

| Semakan | Keputusan |
| --- | --- |
| Enam bug dalam kit dan kes perlumbaan berkaitan | 23/23 regresi lulus |
| Aliran aplikasi, enam saiz skrin, kamera, simpan, perkongsian sandaran, PWA dan persetujuan album | 51/51 E2E lulus |
| Sembilan JPEG produksi | Saiz tepat dan bait sepadan dengan pratonton |
| Galeri luar talian | 9/9 kombinasi bingkai/format berjaya dimuat turun |
| Potongan studio berbanding JPEG | Empat titik bagi setiap format sepadan; perbezaan kanal maksimum 3/255 |
| HUD pada 1440 × 900, 390 × 844 dan 360 × 640 | Tidak bertindih dengan karya untuk langkah 1, 2, 3 dan Retake 2 |
| Canvas sandaran apabila semua WebP gagal | 9/9 kombinasi lulus, termasuk pelayar tanpa roundRect |
| Bukaan bingkai | Alfa 9/9 WebP sama piksel demi piksel dengan versi asal |
| Sintaks JavaScript dan git diff --check | Lulus |

Build selesai dengan nasihat Vite sedia ada bahawa `config.js` klasik tidak dibundel sebagai modul. Fail itu memang dibekalkan berasingan untuk konfigurasi runtime; ujian produksi dan luar talian mengesahkan ia boleh dimuatkan. Repositori tiada perintah lint berasingan.

## Fail yang diubah

- `src/js/app.js`, `camera.js`, `gestures.js`: sesi, kamera, tangkapan, galeri, pratonton dan input.
- `index.html`, `src/styles/booth.css`: panel pemulihan yang tidak terpotong, baris HUD dan tatal studio.
- `src/frames/artwork.json`, `collections.js`, `renderer.js`, `tools/build_frames.py`: profil reka bentuk bersama, penjana dan sandaran Canvas.
- Sembilan fail induk dalam `artcraft/` dan sembilan WebP dalam `public/assets/frames/`.
- `tools/verify-regressions.mjs`, `verify-visuals.mjs`, `build_patch_evidence.py`, skrip npm, panduan dan bukti ujian.

Semakan bebas awal menemui dua kes tambahan: panel pemulihan terpotong dalam strip pendek dan pengisian strip bermula pada slot ketiga. Kedua-duanya dibaiki dan kini diuji melalui input sebenar serta JPEG warna. Jurang ujian foto lewat dan geometri setiap langkah turut ditutup.

## Binaan untuk penerbitan

Versi JavaScript akhir ialah `assets/index-BPXUNLvn.js`, CSS `assets/index-xC8dBUGV.css`. Service worker binaan menggunakan `haliza-photobooth-index-BPXUNLvn.js`, menggantikan cache versi asal. `dist/` dijana daripada sumber dan tidak dijejak Git. Workflow [GitHub Pages](https://github.com/alifamzarsandbox/photobooth-haliza/actions/workflows/deploy.yml) membina semula sumber apabila perubahan diterbitkan ke `main`.

## Penerbitan disahkan

Patch `8a51bfd` diterbitkan ke `main`. [Build dan deployment GitHub Pages berjaya](https://github.com/alifamzarsandbox/photobooth-haliza/actions/runs/47023945873). Pada 3 Disember 2026, semakan HTTP laman langsung mengesahkan HTML merujuk versi di atas. Kandungan JavaScript, CSS, service worker, konfigurasi runtime dan kesemua sembilan WebP sepadan dengan binaan tempatan yang diuji. Perbandingan teks service worker/config menormalkan CRLF kepada LF; aset lain dibandingkan terus sebagai bait. [Cap hash pengesahan](patch-evidence/live-hashes.json) disimpan bersama bukti.

Ujian pada laman langsung turut selesai dengan **23/23 lulus**, kod keluar 0:

```powershell
npm run test:regressions -- https://alifamzarsandbox.github.io/photobooth-haliza/
```
