# Pelaksanaan patch photobooth Haliza

> Pelaksanaan berterusan melalui superpowers:dispatching-parallel-agents; permintaan pengguna GO membenarkan pembaikan dan penerbitan.

**Matlamat:** Baiki enam bug dan visual A–D mengikut Kit-Prompt-Codex-Photobooth-Haliza/Prompt-Codex-Patch-Photobooth-Haliza.txt, kemudian terbitkan web selepas pengesahan.
**Seni bina:** Kekalkan Vite/vanilla JS, geometri apertur dan eksport JPEG. Identiti sesi, operasi tangkapan dan permintaan kamera menghalang keputusan lama daripada mengubah sesi semasa. Bingkai dijana daripada sumber VectorCraft sedia ada.
**Kekangan:** Kekalkan teks/nama/tarikh rasmi, jata berwarna asal, Black/Ivory/Maroon, 1080×1350, 1800×1200, 760×2240. Jangan usik projek annual dinner. Fail kit kekal rujukan pengguna.

## 1. Aliran runtime dan regresi
- [x] Tambah ujian browser bagi enam reproduksi; rekod kegagalan asal.
- [x] Ubah src/js/app.js, camera.js dan gestures.js untuk sesi bersih, permintaan kamera terkini, klik pemulihan, tab idempoten, pembatalan operasi dan papan kekunci asli.
- [x] Uji galeri/kamera, urutan kamera terbalik, pembatalan/restart dan JPEG warna sebenar.

## 2. Aset reka bentuk
- [x] Ubah tools/build_frames.py dan renderer fallback: tipografi, pembahagi, burgundi tenang tanpa rama-rama, komposisi Group dan gugusan Ivory.
- [x] Jana semula sembilan master dan WebP; kekalkan apertur dan ketelusan.
- [x] Semak semua saiz asli dan ukur ruang teks/ornamen.

## 3. Studio, bukti dan penerbitan
- [x] Pindahkan HUD ke baris tersendiri; ambil kira tingginya dan skrin pendek.
- [x] Build produksi dan jalankan npm run test:e2e serta regresi baharu pada /photobooth-haliza/.
- [x] Simpan sembilan JPEG sebenar, helaian 3×3 dan sebelum/selepas serta bukti telefon 390×844 dan 360×640.
- [x] Semakan bebas kod dan aset; tangani penemuan penting.
- [x] Commit fail patch yang khusus, terbitkan melalui main/GitHub Pages dan sahkan hash versi langsung serta status deployment.

## Fokus semakan
- Fail galeri/render lama yang siap selepas sesi ditutup mesti dibuang.
- Cleanup kamera lama tidak boleh menghentikan kamera baharu.
- Finally countdown lama tidak boleh mengubah countdown baharu.
- Retake sah mengekalkan dua slot lain; sesi baharu tidak mewarisi foto.
- HUD, jata dan pengatup kekal boleh dicapai pada telefon pendek.
