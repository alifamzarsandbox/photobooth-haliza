# Semakan bebas kod masa jalan

Semakan ini menggunakan pokok kerja berasaskan `aa296281b40e2c6232b5ef6ddda1f4cb6e5dfcd7`. Nombor baris di bawah merujuk kepada versi semasa penemuan dilaporkan, sebelum pembetulan susulan.

## Penemuan yang diulang dalam Chrome

- **P2 — Butang Retry Camera terpotong pada skrin pendek.** Dalam `src/styles/booth.css` baris 413 dan `index.html` baris 166, panel pemulihan mengikuti sempadan karya strip. Pada 360 × 640, masuk melalui 3-Photo Strip dan tolak kamera. Karya berakhir pada y=472.5, manakala butang Retry Camera bermula pada y=497.6. Ujian sasaran penuding pada pusat butang mengesan elemen lain. Sebahagian butang Choose from Gallery juga terpotong. Alih panel ke kawasan studio yang cukup lebar dan uji ketikan pada butang sebenar.
- **P2 — Start Strip berulang kali menggantikan foto ketiga jika slot awal kosong.** Dalam `src/js/app.js` baris 582, turutan automatik bermula pada indeks aktif dan tamat di indeks terakhir. Buka strip baharu, pilih slot 3, isi melalui galeri, kemudian pilih Start Strip dengan kamera simulasi. Selepas tangkapan, studio masih memaparkan Photo 3 of 3 dan hanya slot 3 terisi. Mulakan pada slot kosong yang sesuai dan lengkapkan slot yang masih kosong tanpa memadam pilihan galeri.

## Jurang pengesahan

- **P3 — Warna foto selepas penyahkodan lewat.** Dalam `tools/verify-regressions.mjs` baris 289, ujian 1d hanya menyemak status isi slot. Jika penyahkod lama menukar kuning kepada merah di slot 1, status itu tetap sama. Semak warna tengah lakaran kecil atau JPEG selepas penyahkod lama tamat.
- **P3 — Geometri HUD bagi setiap langkah dan saiz.** Dalam `tools/verify-visuals.mjs` baris 117, langkah 2 dan 3 hanya diperiksa pada 390 × 844. Pemeriksaan Retake meliputi kedua-dua telefon sahaja. Semak langkah 1, 2, 3 dan Retake pada ketiga-tiga saiz yang diminta.

## Pengesahan tambahan

Tiga semakan terpencil menggunakan pengawal kamera sebenar dan janji terkawal lulus. Studio lama ditutup ketika menunggu senarai peranti, ketika menunggu play(), dan ketika menunggu metadata. Dalam ketiga-tiga keadaan, trek lama berhenti, video ditanggalkan dan sambungan lewat tidak mengganggu kamera sesi baharu. Suite sedia ada tidak diulang untuk semakan ini. Ujian peranti fizikal, perkhidmatan album jauh serta reka bentuk aset A–C berada di luar skop semakan ini.

## Penutupan oleh agen utama

Kedua-dua P2 telah dibaiki: panel pemulihan kini anak kawasan studio, manakala tangkapan strip melawat hanya slot kosong mengikut urutan melingkar. Ujian 3c menggunakan pusat butang, pemilih fail sebenar, cubaan kamera baharu dan input tetikus/sentuhan pada 360 × 640. Ujian 4b menyahkod JPEG kuning/cyan/hijau untuk memastikan foto slot ketiga kekal.

Ujian 1d kini melengkapkan strip dan menyahkod JPEG selepas penyahkod lama selesai; langkah 1, 2, 3 dan Retake 2 kini diperiksa pada desktop serta kedua-dua saiz telefon. Pengesahan akhir oleh agen utama: 23/23 regresi, 51/51 E2E dan suite visual/eksport lulus pada binaan `index-BPXUNLvn.js`. Semakan bebas awal dan pengesahan penutupan oleh agen utama dibezakan di sini; tiada dakwaan semakan bebas kedua telah selesai.
