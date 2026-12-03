# Pengesahan karya bingkai Haliza

`tools/build_frames.py` menjana sembilan fail induk VectorCraft dan WebP telus daripada geometri sedia ada. `src/frames/artwork.json` membekalkan kedudukan tipografi, ukuran pembahagi dan palet kepada penjana serta lukisan sandaran dalam `src/frames/collections.js` dan `src/frames/renderer.js`.

- Pembahagi dua garis dan satu berlian berada di tengah blok tajuk dalam kesemua sembilan bingkai. Nama dan tarikh diberi baris berasingan pada Group. Saiz huruf tarikh Strip naik daripada 19 kepada 28 px dan nama daripada 35 kepada 42 px pada karya asal 760 × 2240.
- Ketiga-tiga Group menggunakan kepala yang sama. Jata asal bermula pada x ≈ 649 dan aksara terakhir berakhir pada x ≈ 1148, dengan titik tengah gabungan pada x ≈ 899. Tajuk penuh kekal sebaris.
- Ivory Group menggunakan dua bunga raya yang dihubungkan oleh batang melengkung di sudut kanan bawah dan sebatang ranting ringan di sudut kiri atas. Kedua-dua gugusan Ivory Strip dikecilkan supaya jata dan nama panjang mempunyai ruang kosong di sisi.
- Maroon menggunakan burgundi `#29141e` hingga `#482231`, krim `#f8ebd9` dan aksen champagne `#c4a37f`. Mawar sudut diwarnakan merah jambu suram. Penjana membenamkan dua mawar dan jata sahaja dalam setiap aset Maroon. Kesemua tiga fail induk dan WebP Maroon dijana semula tanpa rama-rama.
- Palet, tipografi, jata, pembahagi dan garis bukaan turut digunakan dalam sandaran Canvas. Sandaran menggunakan karya yang dipermudah ketika WebP gagal dimuat.

## Ukuran pada saiz asal

Kotak aksara dan pembahagi diasingkan daripada SVG penjana dan diraster dengan VectorCraft pada skala 1. Sempadan dikira daripada piksel dengan alfa sekurang-kurangnya 128, termasuk ekor italik. Koordinat akhir ialah sempadan eksklusif. Ukuran baharu sama untuk Black, Ivory dan Maroon.

| Format | Tajuk asal → baharu | Y aksara tajuk | Y pembahagi | Y aksara nama | Jarak tajuk → pembahagi → nama |
| --- | ---: | ---: | ---: | ---: | ---: |
| Portrait 1080 × 1350 | 88.56 → 80 px (−9.7%) | 1048–1194 | 1206–1216 | 1227–1263 | 12 px / 11 px |
| Group 1800 × 1200 | 93.72 → 84.35 px (−10.0%) | 970–1050 | 1065–1075 | 1093–1127 | 15 px / 18 px |
| Strip 760 × 2240 | 86.64 → 78 px (−10.0%) | 1838–1985 | 2007–2019 | 2044–2075 | 22 px / 25 px |

Versi asal gagal ukuran jarak. Pembahagi bertindih 12 px dengan kotak tajuk Black Portrait, 10 px pada Ivory dan Maroon Portrait, serta 2 px pada ketiga-tiga Strip. Ketiga-tiga Group asal tiada pembahagi mendatar di bawah tajuk.

Saluran alfa setiap WebP baharu sepadan piksel demi piksel dengan WebP asalnya. Sembilan imej disemak untuk tiga saiz asal, bukaan telus, jata, margin, teks, pembahagi dan motif. Sampel nadir serta puncak kecerahan latar diambil dalam kawasan legap WebP yang sepadan dengan warna gradien. Angka di bawah ialah nisbah kontras minimum antara dua hujung latar dan warna unsur.

| Bingkai | Tajuk dan nama | Label dan tarikh | Pembahagi |
| --- | ---: | ---: | ---: |
| Black | 15.02:1 | 10.35:1 | 9.84:1 |
| Ivory | 8.45:1 | 5.95:1 | 4.28:1 |
| Maroon | 11.57:1 | 9.71:1 | 5.75:1 |

## Perintah aset dan semakan

```powershell
python tools/build_frames.py
python -m py_compile tools/build_frames.py
node --check src/frames/collections.js
node --check src/frames/renderer.js
git diff --check -- tools/build_frames.py src/frames
python (Join-Path $env:TEMP 'haliza-frame-audit.py') before
python (Join-Path $env:TEMP 'haliza-frame-audit.py') after
node (Join-Path $env:TEMP 'haliza-canvas-fallback.mjs')
```

Dua prob terakhir ialah skrip pengesahan setempat dalam folder sementara Windows. Prob pertama menggunakan Pillow dan VectorCraft untuk mengukur kotak aksara, pembahagi dan alfa. Ujian `before` gagal pada kesemua sembilan kombinasi dan `after` lulus. Prob kedua menggunakan Chrome tanpa perkhidmatan pekerja dan menyekat kesemua URL bingkai WebP. Sembilan kombinasi sandaran disemak melalui komposit Canvas dan lukisan studio, termasuk warna pembahagi, jata berwarna, sampel foto dan alfa di tengah bukaan.

Perbandingan eksport pelayar berada dalam [helaian sembilan JPEG](nine-exports.jpg) dan [perbandingan sebelum dan selepas](before-after.jpg).
