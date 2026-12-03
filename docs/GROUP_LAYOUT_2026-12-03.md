# Group: susun atur asal, saiz fon baharu

Mengikut arahan susulan pengguna, tiga bingkai Group kembali kepada susunan asal: kedudukan tajuk lama, nama dan tarikh pada satu baris dengan pembahagi tegak, serta kedudukan hiasan lama. Saiz fon kecil dikekalkan: sekolah 56 px, label 30 px, tajuk 84.35 px, nama 46 px dan tarikh 32 px. Palet semasa dikekalkan. Portrait dan Strip sama seperti versi yang diluluskan.

Susulan Ivory Group: dua gugusan bunga yang sepadan kini berada di **kiri atas dan kanan bawah**, dengan putaran 180°. Saiz serta jarak dari penjuru sama; bunga tidak menutup ruang foto atau teks. Lapan bingkai lain sama bait demi bait. Build `index-CnoC6C_c.js` dan ujian visual/eksport dijalankan semula bagi versi ini.

[Pratonton tiga Group](group-layout-evidence/group-restored.jpg)

Penjana VectorCraft, profil geometri teks dan canvas sandaran dikemas kini bersama. Hanya tiga master Group dan tiga WebP Group dijana semula; saiz eksport kekal 1800 × 1200 dan alfa bukaan sama dengan versi terdahulu.

Pengesahan:

- `npm run build` lulus. Versi binaan `index-BqrDTWeX.js`.
- `npm run test:visuals -- --output tools/qa-screenshots/group-layout` lulus: sembilan JPEG sepadan dengan pratonton, potongan studio sepadan dengan eksport, HUD dan eksport luar talian turut diperiksa.
- Keenam-enam JPEG Portrait/Strip sama bait demi bait dengan versi yang diluluskan. Keenam-enam SVG, WebP dan fail induk juga kekal.
- Tiga canvas sandaran Group diuji dengan WebP disekat: saiz, foto dan pembahagi tegak lulus.
- `node --check src/frames/collections.js` dan `git diff --check` lulus.

[JPEG Black](group-layout-evidence/hitam-songket-group.jpg) · [JPEG Ivory](group-layout-evidence/gading-bunga-raya-group.jpg) · [JPEG Maroon](group-layout-evidence/marun-floral-group.jpg)
