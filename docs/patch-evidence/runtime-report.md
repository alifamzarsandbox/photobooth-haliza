# Bukti regresi operasi photobooth

Ujian asal dijalankan terhadap binaan `assets/index-B13oJJOU.js` pada laluan `/photobooth-haliza/`. Perintah `node tools/verify-regressions.mjs` menghasilkan 4 lulus dan 15 gagal daripada 19 semakan. Fail utama yang diuji ialah `src/js/app.js`, `src/js/camera.js` dan `src/js/gestures.js`.

| Isu | Punca yang disahkan | Keputusan binaan asal |
| --- | --- | --- |
| 1. Strip baharu membawa foto lama | Laluan masuk strip mengosongkan `stripShots` dan indeks aktif sahaja. Indeks Retake dan foto komposisi masih hidup. Muatan galeri pula menyemak keadaan semasa selepas nyahkod. Pratonton baharu juga menunggu pengekodan lama kerana penanda render dikongsi. | Masuk semula memaparkan “Retaking photo 2 of 3” melalui laluan galeri dan kamera. Fail tertangguh mengisi slot 2 dalam sesi lain. Dua semakan pengekodan mendapati pratonton baharu tersekat. Retake 2 dalam sesi sama lulus, dengan JPEG merah, kuning dan biru. |
| 2. Kamera hidup selepas keluar | `getUserMedia` menulis terus pada strim kongsi selepas `await`. Keluar hanya menghentikan strim yang sudah dipasang. Penolakan lama dan kemas kini selepas tukar kamera juga tidak disekat. | Dua trek lama kekal hidup dan dipasang selepas keluar. Penyelesaian terbalik menggantikan kamera baharu. Penolakan lama membuka panel ralat, dan penolakan daripada pertukaran lama memaparkan toast di studio baharu. |
| 3. Butang pemulihan tetikus | Tangkapan penuding pada seluruh bekas bingkai mengubah sasaran klik tetikus daripada butang panel kepada bekas. | Klik Choose from Gallery tidak membuka pemilih fail. Klik Retry Camera tidak menghantar permintaan kamera. Kedua-dua ketikan sentuh emulasi lulus. |
| 4. Tab strip aktif mengosongkan kemajuan | Pemilih mod menjalankan reset strip walaupun tab itu sudah aktif. | Selepas menekan tab, Photo 2 of 3 kembali ke Photo 1 of 3. |
| 5. Kiraan lama mengambil foto lebih awal | Operasi lama dan baharu berkongsi penanda batal dan status sedang mengambil foto. Operasi baharu menghidupkan semula kerja lama, dan blok `finally` lama mengubah status operasi semasa. | Satu foto diambil di tarikh akhir kiraan lama sebelum tiga saat kiraan baharu. Strip mengambil foto ketiga pada masa lama ketika hanya dua dijangka. Batal tanpa mula semula lulus. |
| 6. Space pada mod mengambil foto | Pengendali Space di dokumen membatalkan tindakan asli semua sasaran kecuali elemen input sebelum memanggil pengatup. | Tab mencapai butang 3-Photo Strip, tetapi Space tidak mengaktifkannya. |

## Kaedah ujian

Playwright menghantar input tetikus, ketikan melalui emulasi Chromium 390 × 844 dan kekunci Tab, Space serta Enter. Kedua-dua butang pemulihan diuji melalui interaksi sebenar, dan pemilih fail galeri dilengkapkan melalui acara pelayar. Kamera menggunakan penimbal kanvas sintetik dengan dua trek `MediaStream` asli. Janji pemerolehan kamera dan pengekodan JPEG boleh diselesaikan dalam urutan pilihan. Jam Playwright menguji sempadan kiraan hingga satu milisaat sebelum tamat.

Ujian membuka fail sebenar yang dihantar oleh butang Save Photo, menyemak pengepala JPEG, menyahkod pada pelayar, menyemak dimensi 1080 × 1350 atau 760 × 2240 dan membandingkan kanal RGB setiap pusat apertur dengan toleransi ±12. Kamera fizikal dan ketikan pada peranti fizikal berada di luar pengesahan ini.

## Semakan tambahan sebelum binaan akhir

- Pada binaan integrasi pertama `index-CsRgp642.js`, 18 daripada 19 semakan lulus. Pemilih fail bar bawah selepas seret sentuh melepasi had 1.5 saat semasa ujian selari. Ulangan tersendiri lulus. Had pemilih fail dinaikkan kepada 3.5 saat.
- Semakan susulan terhadap binaan yang sama mengesahkan bahawa galeri pada slot ketiga diikuti Start Strip meninggalkan studio pada Photo 3. Patch baharu mengisi slot kosong, termasuk apabila urutan perlu kembali ke slot pertama, dan mengekalkan foto yang sudah ada.
- Dalam telefon 360 × 640, pusat butang Retry Camera jatuh di luar kawasan yang menerima input bagi tetikus dan sentuh sebelum panel dipindahkan ke kawasan studio.
- Apabila pengekodan pratonton lama gagal ketika pilihan Maroon sudah menunggu, pilihan baharu tidak dirender. Semakan kini membandingkan byte JPEG pratonton pilihan terkini dengan fail yang dimuat turun selepas penolakan terkawal.

## Binaan akhir

`npm run test:regressions` dijalankan semula oleh agen utama terhadap `index-BPXUNLvn.js`: **23/23 lulus**, kod keluar 0. Ini merangkumi kedua-dua butang pemulihan pada 360 × 640 melalui tetikus dan sentuhan emulasi, JPEG selepas nyahkod lewat, pengisian slot kosong secara melingkar, penolakan pengekodan terdahulu serta kiraan menggunakan jam terkawal. Tiada ralat halaman dikesan.

Selepas penerbitan, `npm run test:regressions -- https://alifamzarsandbox.github.io/photobooth-haliza/` turut menghasilkan **23/23 lulus**, kod keluar 0. Pemeriksaan URL langsung menggunakan pelayar sebenar dengan service worker dimatikan dalam konteks ujian supaya sumber yang diterbitkan diuji terus.
