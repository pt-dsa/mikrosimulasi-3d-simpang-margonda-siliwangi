/* ==========================================================================
   js/ui-tooltips-tour.js - KAJIAN_1 (Simpang Margonda - Siliwangi)
   - Glosarium Hover Otomatis 95+ Istilah & Singkatan (termasuk PELICAN)
   - Hover Metodologi, Rumus Eksak, Asal Data SSOT & Rujukan Resmi Terverifikasi
     (Daftar Pustaka No. 1-28 + Laporan Akhir Bab/Tabel/Halaman)
   - Popover Hint WCAG 1.4.13 (Modern Web Guidance) + Panduan Tur 9 Langkah
   ========================================================================== */
(() => {
  "use strict";

  window.SIM3D = window.SIM3D || {};

  /* ------------------------------------------------------------------------
     1. Kamus Istilah & Singkatan Transportasi Resmi (95+ Entri, termasuk PELICAN)
     ------------------------------------------------------------------------ */
  const ABBR_GLOSSARY = {
    "PELICAN": { full: "Pedestrian Light Controlled Crossing", desc: "Fasilitas penyeberangan pejalan kaki bersinyal lampu lalu lintas dengan tombol/jendela proteksi khusus (All-Red 5d di simpang & siklus 48d di INTERAKSI SPACE) saat indeks PV2 > 1,7x10^9 mengacu Permenhub PM 49/2014." },
    "Pelican": { full: "Pedestrian Light Controlled Crossing", desc: "Penyeberangan pejalan kaki bersinyal dengan jendela proteksi khusus (All-Red 5d di simpang & 48d di INTERAKSI SPACE) agar penyeberang aman 100% tanpa konflik kendaraan." },
    "APILL": { full: "Alat Pemberi Isyarat Lalu Lintas", desc: "Lampu pengatur lalu lintas bersinyal 3 warna (kendaraan) dan 2 warna (pejalan kaki) mengacu Permenhub PM 49/2014." },
    "ATCS": { full: "Area Traffic Control System", desc: "Sistem pengendalian lampu lalu lintas terpadu & adaptif berbasis detektor arus dan pusat kendali Dishub Kota Depok." },
    "PKJI": { full: "Pedoman Kapasitas Jalan Indonesia", desc: "Pedoman resmi Ditjen Bina Marga (No. 09/P/BM/2023) untuk menghitung kapasitas, derajat kejenuhan (DJ), tundaan, dan antrean jalan/simpang." },
    "PDGJ": { full: "Pedoman Desain Geometrik Jalan", desc: "Pedoman teknis Ditjen Bina Marga (No. 13/P/BM/2021) mengenai lebar lajur, median, taper, radius putar, dan kanalisasi pulau simpang." },
    "DJ": { full: "Derajat Kejenuhan", desc: "Perbandingan volume lalu lintas terhadap kapasitas (Q/C) pada simpang APILL menurut PKJI 2023; batas ideal desain <= 0,85." },
    "LOS": { full: "Level of Service (Tingkat Pelayanan)", desc: "Klasifikasi mutu pelayanan jalan/simpang dari A (sangat lancar) hingga F (macet parah) sesuai Lampiran I-II Permenhub PM 96/2015." },
    "V/C": { full: "Volume-to-Capacity Ratio", desc: "Rasio perbandingan volume arus lalu lintas terhadap kapasitas efektif ruas atau zona penyatuan (merge); batas ideal <= 0,85." },
    "SMP": { full: "Satuan Mobil Penumpang", desc: "Satuan arus lalu lintas terkonversi agar berbagai jenis kendaraan (motor, mobil, bus, truk) dapat dijumlahkan secara ekuivalen." },
    "smp": { full: "Satuan Mobil Penumpang", desc: "Satuan arus lalu lintas terkonversi (ekuivalen mobil penumpang) sesuai PKJI 2023." },
    "EMP": { full: "Ekuivalen Mobil Penumpang", desc: "Faktor konversi tiap golongan kendaraan ke SMP menurut PKJI 2023 (SM = 0,20; MP/AU = 1,00; Bus/KB = 1,80 pada simpang padat)." },
    "WH": { full: "Waktu Hijau", desc: "Durasi nyala lampu hijau efektif pada satu pendekat simpang APILL dalam satuan detik." },
    "TLL": { full: "Tundaan Lalu Lintas", desc: "Rata-rata waktu tunggu kendaraan akibat antrean dan fase lampu merah APILL (detik/smp)." },
    "TG": { full: "Tundaan Geometrik", desc: "Waktu tambahan akibat perlambatan dan percepatan kendaraan saat membelok atau berhenti di simpang." },
    "PA": { full: "Panjang Antrean", desc: "Estimasi panjang ekor kendaraan yang berhenti menunggu di pendekat simpang pada akhir fase merah (meter)." },
    "VB": { full: "Kecepatan Arus Bebas", desc: "Kecepatan rata-rata kendaraan pada kondisi arus lengang tanpa hambatan antar-kendaraan (km/jam) menurut PKJI 2023." },
    "VBD": { full: "Kecepatan Arus Bebas Dasar", desc: "Nilai awal kecepatan arus bebas ruas perkotaan sebelum koreksi lebar lajur, hambatan samping, dan ukuran kota." },
    "VBL": { full: "Koreksi Lebar Lajur terhadap VB", desc: "Penyesuaian kecepatan arus bebas berdasarkan lebar jalur lalu lintas efektif." },
    "FVBHS": { full: "Faktor Koreksi Hambatan Samping (VB)", desc: "Faktor reduksi kecepatan arus bebas akibat aktivitas tepi jalan (parkir, pejalan kaki, akses keluar-masuk)." },
    "FHS": { full: "Faktor Koreksi Hambatan Samping", desc: "Faktor penyesuaian arus jenuh simpang terhadap kelas hambatan samping koridor." },
    "FUK": { full: "Faktor Ukuran Kota", desc: "Faktor koreksi kapasitas menurut jumlah penduduk; Kota Depok (2,17 juta jiwa) termasuk Kota Besar dengan FUK = 1,00." },
    "KHS": { full: "Kelas Hambatan Samping", desc: "Kategori tingkat gangguan tepi jalan (Sangat Rendah, Rendah, Sedang, Tinggi, Sangat Tinggi) menurut PKJI 2023." },
    "PV2": { full: "Indeks Pejalan Kaki x Kuadrat Arus Kendaraan", desc: "Kriteria penentuan fasilitas penyeberangan; nilai PV^2 > 1,7x10^9 mensyaratkan penyeberangan bersinyal Pelican." },
    "Rumija": { full: "Ruang Milik Jalan", desc: "Ruang sepanjang jalan yang dibatasi batas kepemilikan pemerintah (0 m2 pembebasan lahan baru bila penataan berada di dalam Rumija)." },
    "RHK": { full: "Ruang Henti Khusus (Sepeda Motor)", desc: "Kotak marka merah di depan garis henti mobil agar sepeda motor tertib menumpuk di depan saat lampu merah." },
    "YBJ": { full: "Yellow Box Junction", desc: "Marka kotak kuning di tengah kotak simpang untuk mencegah kendaraan mengunci persimpangan (audit eksisting: simpang belum dilengkapi YBJ)." },
    "Slip Lane": { full: "Lajur Belok Kiri Terkanalisasi", desc: "Jalur khusus belok kiri yang dipisahkan pulau jalan (di sisi selatan Pulau Tugu Jam: Jl. Siliwangi -> Jl. Kartini) agar tidak tertahan lampu merah utama." },
    "Free Left": { full: "Belok Kiri Langsung", desc: "Pergerakan belok kiri menerus tanpa berhenti lampu merah utama dengan tetap wajib mendahulukan pejalan kaki pada zebra cross." },
    "Zipper Merge": { full: "Penyatuan Lajur Bergantian (Resleting)", desc: "Pengaturan penyatuan 2 lajur keluar Underpass + 2 lajur Margonda NB -> 3 lajur secara bergantian tertib dilengkapi delineator dan taper 60 m." },
    "Taper 1:15": { full: "Lajur Transisi Kemiringan 1:15", desc: "Panjang peralihan penyempitan lajur secara bertahap (60 m pada Alt 2) sesuai PDGJ 2021 agar kendaraan menyatu halus tanpa pengereman mendadak." },
    "Chevron Gore": { full: "Marka Serong Pemisah Arus", desc: "Marka garis miring putih (PM 34/2014) di ujung parapet Underpass Dewi Sartika untuk memandu pemisahan sebelum zona penyatuan." },
    "Water Barrier": { full: "Pembatas Jalan Plastik Berisi Air", desc: "Pembatas sementara oranye-putih di depan KPP Pratama (~45 m) & bukaan Jl. Kemuning (~20 m) yang pada Alt 2 diganti median beton permanen." },
    "water barrier": { full: "Pembatas Jalan Plastik Berisi Air", desc: "Pembatas sementara oranye-putih yang rawan tergeser; pada Alt 2 diganti median beton permanen." },
    "All-Red": { full: "Fase Merah Semua Arah", desc: "Jeda waktu ketika seluruh kaki kendaraan menyala merah bersamaan untuk pengosongan simpang (2d) atau proteksi penyeberangan Pelican (5d)." },
    "Overlap": { full: "Fase Sinyal Tumpang Tindih", desc: "Pengaturan lampu hijau bersamaan bagi dua arus yang tidak saling berpotongan (Jl. Margonda SB penuh + Jl. Kartini NB lurus) untuk memangkas waktu tunggu." },
    "Headway": { full: "Jarak Waktu Antar-Kendaraan", desc: "Selang waktu (detik) atau jarak antara bagian depan satu kendaraan dan kendaraan di belakangnya pada lajur yang sama." },
    "Throughput": { full: "Keluaran Arus Jaringan", desc: "Jumlah kendaraan per jam yang berhasil keluar melintasi koridor Simpang 3 Margonda-Siliwangi dan Underpass Dewi Sartika." },
    "Without Project": { full: "Skenario Tanpa Penanganan (Alt 0)", desc: "Kondisi dasar pembanding apabila simpang dibiarkan beroperasi seperti saat ini tanpa peningkatan geometrik maupun ATCS." },
    "With Project": { full: "Skenario Dengan Penanganan (Alt 1-4)", desc: "Kondisi koridor setelah diterapkan alternatif perbaikan untuk diukur selisih manfaatnya terhadap kondisi Without Project." },
    "MRLL": { full: "Manajemen dan Rekayasa Lalu Lintas", desc: "Penataan operasi lalu lintas (rambu, marka, larangan parkir 25 m, optimasi APILL) mengacu Permenhub PM 96/2015." },
    "RPPJ": { full: "Rambu Pendahulu Petunjuk Jurusan", desc: "Papan rambu penunjuk jurusan lajur (PM 13/2014) agar pengemudi memilih lajur lurus/belok lebih awal." },
    "PJU": { full: "Penerangan Jalan Umum (Alat Penerangan Jalan)", desc: "Lampu penerangan koridor jalan berbasis LED sesuai persyaratan teknis dan keselamatan Permenhub PM 47/2023." },
    "SMKK": { full: "Sistem Manajemen Keselamatan Konstruksi", desc: "Sistem keselamatan kerja, APD, dan rekayasa lalu lintas selama masa konstruksi sesuai Permen PUPR No. 10/2021." },
    "4/2-T": { full: "4 Lajur 2 Arah Terbagi (Bermedian)", desc: "Tipe jalan perkotaan dengan 2 lajur per arah yang dipisahkan median fisik (Jl. Raya Kartini & mulut Jl. Siliwangi)." },
    "2/2-TT": { full: "2 Lajur 2 Arah Tak Terbagi", desc: "Tipe jalan 1 lajur per arah tanpa median fisik (Jl. Siliwangi segmen timur mulai Jl. Bungur/Melati >150 m)." },
    "2/1-T": { full: "2 Lajur 1 Arah Terbatas", desc: "Jalur satu arah selebar 2 lajur bermotor seperti koridor Underpass Dewi Sartika." },
    "3/1-T": { full: "3 Lajur 1 Arah Terbagi", desc: "Segmen satu arah 3 lajur bermedian pasca penyatuan (merge) Jl. Margonda Raya utara." },
    "BKi": { full: "Belok Kiri", desc: "Pergerakan belok ke arah kiri pada kaki simpang (termasuk Free Left Slip Lane Siliwangi -> Kartini)." },
    "BKa": { full: "Belok Kanan", desc: "Pergerakan belok ke arah kanan yang memerlukan fase terlindung sinyal APILL." },
    "UP": { full: "Underpass (Lintas Bawah)", desc: "Underpass Dewi Sartika 1-arah (2 lajur aspal gelap) melintas di bawah rel ganda KRL menuju Jl. Margonda." },
    "FO": { full: "Flyover (Jalan Layang)", desc: "Alternatif jalan layang Utara-Selatan 550 m (4/2-T, elevasi +6,8 m) sebagai peta jalan jangka panjang >2036." },
    "SM": { full: "Sepeda Motor", desc: "Golongan kendaraan roda dua (EMP = 0,20 smp pada simpang bersinyal PKJI 2023; pangsa 55,0% koridor)." },
    "MP": { full: "Mobil Penumpang / Pribadi (MPV/Sedan)", desc: "Golongan kendaraan penumpang pribadi (EMP = 1,00 smp; pangsa 35,0% koridor)." },
    "MPV": { full: "Multi-Purpose Vehicle (Mobil Keluarga)", desc: "Jenis mobil penumpang pribadi yang dominan di koridor arteri perkotaan Depok." },
    "AU": { full: "Angkutan Umum / Angkot", desc: "Angkutan kota Depok berwarna biru muda (EMP = 1,00 smp; pangsa 6,0% koridor)." },
    "MPU": { full: "Mobil Penumpang Umum", desc: "Istilah baku regulasi untuk angkutan umum mikro/angkot berkapasitas kecil." },
    "KB": { full: "Kendaraan Berat (Truk / Angkutan Barang)", desc: "Golongan truk sedang/berat (EMP = 1,80 smp; pangsa 3,8% koridor)." },
    "Biskita": { full: "Bus Rapid Transit Biskita Trans Depok", desc: "Layanan bus sedang Koridor 1 (Terminal Depok Baru - LRT Harjamukti) melintasi Margonda-Siliwangi dengan >190.000 penumpang/bulan." },
    "KRL": { full: "Kereta Rel Listrik (Commuter Line)", desc: "Kereta api komuter lintas Jakarta Kota-Bogor melintas di atas terowongan Underpass Dewi Sartika (~481 m dari Stasiun Depok Lama)." },
    "LHR": { full: "Lalu Lintas Harian Rata-Rata", desc: "Total volume kendaraan yang melintasi simpang dalam 24 jam (74.770 kend/hari pada Simpang 3 sebidang tahun 2026)." },
    "TC": { full: "Traffic Counting (Pencacahan Lalu Lintas)", desc: "Pengukuran volume dan komposisi 5 golongan kendaraan per 15 menit (survei manual atau Computer Vision YOLO)." },
    "CCTV": { full: "Closed-Circuit Television", desc: "Kamera pemantau lalu lintas ATCS milik Dishub Kota Depok untuk pencacahan dan pemantauan antrean." },
    "NVR": { full: "Network Video Recorder", desc: "Perangkat penyimpanan arsip rekaman video CCTV pada pusat kendali Dishub Kota Depok." },
    "PED": { full: "Pedestrian (Pejalan Kaki)", desc: "Komponen hambatan samping berupa pejalan kaki berjalan/menyeberang (bobot 0,5 menurut PKJI 2023)." },
    "PSV": { full: "Parking / Stopping Vehicles", desc: "Komponen hambatan samping akibat kendaraan parkir atau berhenti/ngetem di badan jalan (bobot 1,0)." },
    "EEV": { full: "Entry / Exit Vehicles", desc: "Komponen hambatan samping akibat kendaraan keluar-masuk akses ruko, KPP, atau gang (bobot 0,7)." },
    "SMV": { full: "Slow Moving Vehicles", desc: "Komponen hambatan samping berupa kendaraan lambat atau tak bermotor di tepi jalan (bobot 0,4)." },
    "SSOT": { full: "Single Source of Truth", desc: "Satu basis data terpadu dari Model Excel teraudit (Hash 81019d01148b) sehingga laporan, grafik, dan WebApp 100% sinkron." },
    "NPV": { full: "Net Present Value (Nilai Kini Bersih)", desc: "Selisih nilai sekarang manfaat ekonomi dikurangi nilai sekarang biaya pada SDR 10% (20 tahun); layak jika NPV > 0." },
    "BCR": { full: "Benefit-Cost Ratio (Rasio Manfaat-Biaya)", desc: "Perbandingan PV Manfaat terhadap PV Biaya (Pd T-19-2005-B); layak ekonomi jika BCR > 1,0." },
    "IRR": { full: "Internal Rate of Return", desc: "Tingkat pengembalian ekonomi internal proyek (%); layak jika melebihi SDR 10%." },
    "PV": { full: "Present Value (Nilai Sekarang)", desc: "Nilai arus kas biaya atau manfaat masa depan yang didiskontokan ke tahun dasar 2026." },
    "SDR": { full: "Social Discount Rate", desc: "Tingkat suku bunga diskonto sosial sebesar 10%/tahun sesuai Pd T-19-2005-B Subbab 3.5." },
    "MCA": { full: "Multi-Criteria Analysis (Evaluasi Multikriteria)", desc: "Penilaian terbobot 7 kriteria KAK & Pedoman 02/P/BM/2026 (skala 1-5) untuk menentukan alternatif rekomendasi terbaik." },
    "RAB": { full: "Rencana Anggaran Biaya", desc: "Perkiraan biaya investasi konstruksi 13 komponen berdasarkan AHSP Permen PUPR 8/2023 & ASB Depok." },
    "AHSP": { full: "Analisis Harga Satuan Pekerjaan", desc: "Pedoman perhitungan harga satuan konstruksi bidang PUPR sesuai Permen PUPR No. 8/2023 jo. SE 47/SE/Dk/2026." },
    "ASB": { full: "Analisis Standar Belanja", desc: "Standar satuan harga belanja daerah berdasarkan Peraturan Wali Kota Depok sebagai acuan RAB." },
    "SHSB": { full: "Standar Harga Satuan Barang/Jasa", desc: "Daftar harga satuan acuan Pemerintah Kota Depok untuk pekerjaan jalan, drainase, dan perlengkapan." },
    "O&M": { full: "Operasi dan Pemeliharaan", desc: "Biaya operasional dan pemeliharaan rutin tahunan (2,5% nilai fisik non-lahan = Rp139,45 juta/thn untuk Alt 2)." },
    "DED": { full: "Detail Engineering Design", desc: "Perencanaan teknis rinci gambar kerja dan spesifikasi teknis lanjutan pasca studi kelayakan." },
    "VOT": { full: "Value of Time (Nilai Waktu Perjalanan)", desc: "Nilai ekonomi waktu pengguna jalan (Rp/kend-jam) yang diturunkan dari UMK Kota Depok 2026 (Rp5.522.662/bln)." },
    "BOK": { full: "Biaya Operasional Kendaraan", desc: "Biaya BBM, oli, ban, suku cadang, dan pemeliharaan kendaraan (Pd T-15-2005-B) yang dihemat saat tundaan turun." },
    "CBD": { full: "Central Business District", desc: "Kawasan pusat perdagangan dan jasa padat bernilai lahan tinggi di koridor Margonda-Siliwangi (Perda Depok 9/2022 Pasal 13)." },
    "RTRW": { full: "Rencana Tata Ruang Wilayah", desc: "Dokumen tata ruang Kota Depok 2022-2042 (Perda Kota Depok No. 9 Tahun 2022) yang menetapkan PPK Margonda." },
    "TOD": { full: "Transit Oriented Development", desc: "Pengembangan kawasan terpadu berorientasi angkutan umum massal sekitar Stasiun KRL Depok Lama (481 m)." },
    "APBD": { full: "Anggaran Pendapatan dan Belanja Daerah", desc: "Sumber pendanaan Pemerintah Kota Depok untuk pelaksanaan segera Alt 2 (Rp6,75 miliar)." },
    "APBN": { full: "Anggaran Pendapatan dan Belanja Negara", desc: "Pendanaan Pemerintah Pusat (Kementerian PU) untuk opsi jangka panjang skala besar seperti Flyover." },
    "KPBU": { full: "Kerjasama Pemerintah dan Badan Usaha", desc: "Skema pembiayaan kolaboratif pemerintah-swasta untuk proyek strategis jangka panjang pasca-2036." },
    "U-Ditch": { full: "Saluran Beton Pracetak Berbentuk U", desc: "Saluran drainase beton pracetak heavy-duty (60x80 cm HD sepanjang 680 m1 pada Alt 2) untuk mengalirkan limpasan ke Kali Baru." },
    "AC-WC": { full: "Asphalt Concrete - Wearing Course", desc: "Lapisan aspal beton aus permukaan (tebal 4 cm) yang tahan beban lalu lintas berat." },
    "AC-BC": { full: "Asphalt Concrete - Binder Course", desc: "Lapisan aspal beton pengikat di bawah lapis aus untuk perkuatan struktur perkerasan." },
    "OSM": { full: "OpenStreetMap", desc: "Basis data peta vektor geospasial terbuka (jaringan jalan, rel KRL, sungai, dan tapak bangunan nyata radius 500 m)." },
    "UTM": { full: "Universal Transverse Mercator", desc: "Sistem proyeksi koordinat metrik (EPSG:32748 / Zona 48S) untuk akurasi jarak 1:1 dalam meter." },
    "GEH": { full: "Geoffrey E. Havers Statistic", desc: "Uji statistik kalibrasi volume model mikrosimulasi terhadap data lapangan; kriteria validasi UK DMRB/TAG: GEH < 5,0." },
    "Wiedemann-74": { full: "Model Perilaku Mengikuti Kendaraan Wiedemann-74", desc: "Model car-following perkotaan standar PTV VISSIM (ax=2,0 m; bx_add=2,0; bx_mult=3,0) untuk arus padat perkotaan." },
    "YOLO": { full: "You Only Look Once (Computer Vision)", desc: "Algoritma deteksi objek berbasis AI untuk pencacahan otomatis 5 golongan kendaraan dari rekaman CCTV." },
    "CSV": { full: "Comma-Separated Values", desc: "Format berkas tabel teks standar untuk ekspor telemetri dan impor data Traffic Counting." },
    "JSON": { full: "JavaScript Object Notation", desc: "Format pertukaran data terstruktur untuk sinkronisasi otomatis SSOT dan geometri 3D." },
    "INPX": { full: "PTV VISSIM Network File (.inpx)", desc: "Berkas jaringan XML resmi yang dapat dibuka langsung di perangkat lunak PTV VISSIM." },
    "PTV VISSIM": { full: "PTV VISSIM Microsimulation", desc: "Perangkat lunak standar internasional mikrosimulasi lalu lintas mikroskopik berbasis model Wiedemann-74." },
    "VISSIM": { full: "PTV VISSIM", desc: "Perangkat lunak standar internasional mikrosimulasi lalu lintas berbasis model Wiedemann-74." },
    "FPS": { full: "Frames Per Second", desc: "Jumlah bingkai grafis 3D yang dirender per detik pada layar simulasi." },
    "DPUPR": { full: "Dinas Pekerjaan Umum dan Penataan Ruang", desc: "Instansi pemberi tugas Pemerintah Kota Depok (Bidang Bina Marga)." },
    "KPP": { full: "Kantor Pelayanan Pajak", desc: "KPP Pratama Depok Sawangan yang berada di sisi selatan mulut Jl. Siliwangi." },
    "KAK": { full: "Kerangka Acuan Kerja", desc: "Dokumen resmi lingkup pekerjaan Studi Kelayakan Simpang Jl. Margonda Raya - Jl. Siliwangi (6 Okt 2026)." },
  };

  /* ------------------------------------------------------------------------
     2. Katalog Hover Metodologi, Rumus & Rujukan Resmi Terverifikasi (Task 2)
        Sumber: Daftar Pustaka [No. 1-28] + Laporan Akhir KAJIAN_1 (Bab/Tabel/Hlm)
     ------------------------------------------------------------------------ */
  const METRIC_CATALOG = {
    dj: {
      title: "Derajat Kejenuhan Simpang (DJ)",
      awam: "Menunjukkan seberapa penuh kapasitas simpang terpakai. Nilai <= 0,85 berarti simpang masih sehat dan mengalir; di atas 0,85 berarti mulai jenuh, dan di atas 1,00 berarti volume kendaraan sudah melampaui daya tampung simpang.",
      formula: "DJ = Q / C  |  C = J x (WH / S)  |  J = J0 x FHS x FUK x FG x FP x FBKi x FBKa  (batas ideal <= 0,85)",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet Kinerja_APILL_2026 & Proyeksi_20Thn; FUK = 1,00 (Kota Besar Depok 2,17 juta jiwa), pertumbuhan majemuk +2,8%/thn.",
      refs: [
        "PKJI 2023 - Pedoman No. 09/P/BM/2023 [Daftar Pustaka No. 17]: Modul Kapasitas Simpang APILL Bab 4 (Subbab 4.2.1-4.2.4 Arus Jenuh, Kapasitas & DJ) & Bab 5 (Formulir SA).",
        "METODOLOGI PELAKSANAAN PEKERJAAN TRANSPORTASI [Daftar Pustaka No. 2]: Tabel II.21 (EMP) & Formulasi Simpang Bersinyal.",
        "Laporan Akhir KAJIAN_1: Bab 3.4 (hlm. 25), Tabel 4.5 (hlm. 34), Tabel 5.2 (hlm. 38) & Tabel 5.3 (hlm. 40).",
      ],
    },
    tundaan: {
      title: "Tundaan Rata-Rata Simpang (T) & LOS",
      awam: "Rata-rata waktu tunggu (detik) yang dialami setiap kendaraan saat tertahan lampu merah dan melambat di simpang. Semakin kecil detiknya, semakin cepat perjalanan warga.",
      formula: "T = TLL + TG (det/smp)  |  LOS PM 96/2015: A (<=5d), B (>5-15d), C (>15-25d), D (>25-40d), E (>40-60d), F (>60d)",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet Kinerja_APILL_2026 & Proyeksi_20Thn (t_2026 s.d. t_2046 dihitung per pendekat dan diagregasi berbobot arus).",
      refs: [
        "Permenhub PM No. 96 Tahun 2015 [Daftar Pustaka No. 28]: Pasal 1 & Lampiran I-II (Kriteria Tingkat Pelayanan / LOS Simpang Bersinyal).",
        "PKJI 2023 - Pedoman No. 09/P/BM/2023 [Daftar Pustaka No. 17]: Modul Kapasitas Simpang APILL Bab 4 (Tundaan Lalu Lintas TLL & Geometrik TG).",
        "METODOLOGI TRANSPORTASI [Daftar Pustaka No. 2]: Tabel II.23 (Karakteristik LOS Simpang).",
        "Laporan Akhir KAJIAN_1: Bab 3.4 Tabel 3.2 (hlm. 26), Tabel 4.5 (hlm. 34) & Tabel 5.2-5.3 (hlm. 38-40).",
      ],
    },
    antrean: {
      title: "Panjang Antrean Pendekat Simpang (PA)",
      awam: "Perkiraan panjang deretan kendaraan (meter) yang berhenti menumpuk di belakang garis henti lampu merah saat jam sibuk.",
      formula: "PA = Nq x 20 / Lebar Efektif Pendekat (m), dengan Nq = jumlah smp antre rata-rata sisa + kedatangan fase merah",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet Proyeksi_20Thn (q_len_2026_m = 159,1 m Alt 0 vs 75,6 m Alt 2; 2046 = 515,3 m vs 218,0 m).",
      refs: [
        "PKJI 2023 - Pedoman No. 09/P/BM/2023 [Daftar Pustaka No. 17]: Modul Kapasitas Simpang APILL Bab 4 (Perhitungan Panjang Antrean PA) & Bab 5.",
        "Laporan Akhir KAJIAN_1: Bab 3.4 (hlm. 25), Ringkasan Eksekutif (hlm. 8-9) & Bab 5.2 Tabel 5.3 (hlm. 40).",
      ],
    },
    merge_vc: {
      title: "Rasio V/C Zona Merge Underpass (INTERAKSI SPACE)",
      awam: "Tingkat kepadatan pada titik pertemuan 2 lajur keluar Underpass Dewi Sartika + 2 lajur Margonda arah Utara yang menyatu menjadi 3 lajur (170,92 m utara simpang).",
      formula: "V/C Merge = Q_merge / C_merge  |  Q_merge 2026 = 2.959,7 smp/jam (1.882,4 UP + 1.077,3 Margonda NB); C_merge = 3.450 (Alt 0) -> 4.350 smp/jam (Alt 2 Taper 60 m)",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet Kinerja_Merge_Underpass & Geometri OSM EPSG:32748 (jarak merge 170,92 m).",
      refs: [
        "PKJI 2023 - Pedoman No. 09/P/BM/2023 [Daftar Pustaka No. 17]: Modul Kapasitas Bagian Jalinan & Jalan Perkotaan Bab 4.",
        "PDGJ 2021 - Pedoman No. 13/P/BM/2021 [Daftar Pustaka No. 19]: Bab V-VI (Lajur Transisi / Taper 1:15 & Kanalisasi).",
        "Damayanto, A. dkk. (2025) [Daftar Pustaka No. 4]: Jurnal Teknik UNJANI Vol. 23 No. 2, hlm. 179-187 (Redistribusi Underpass Dewi Sartika).",
        "Laporan Akhir KAJIAN_1: Bab 4.2 & 4.4 (hlm. 30-33), Tabel 5.4 (hlm. 40) & Bab 6.1 Tabel 6.1 (hlm. 46).",
      ],
    },
    volume_lhr: {
      title: "Volume Lalu Lintas & Proyeksi +20 Tahun (2026-2046)",
      awam: "Banyaknya kendaraan yang melintas setiap jam (kend/jam) maupun satuan setara mobil (smp/jam), diproyeksikan tumbuh +2,8% per tahun selama 20 tahun.",
      formula: "Q_t = Q_2026 x (1 + 0,028)^(t - 2026)  |  SMP = 0,20*SM + 1,00*(MP+AU) + 1,80*(Bus+KB)  |  Faktor Ekspansi 3 Sesi = 2,0507",
      ssot: "Basis Estimasi Sekunder Tervalidasi 2026 (Hash 81019d01148b): LHR Simpang 3 = 74.770 kend/hari, Puncak Sore = 5.460 kend/jam (3.232,0 smp/jam) + Underpass 3.180 kend/jam.",
      refs: [
        "Pedoman No. 02/P/BM/2026 [Daftar Pustaka No. 18]: Pedoman Studi Kelayakan Proyek Jalan (Survei 7x24 jam & 5 golongan kendaraan).",
        "KAK DPUPR Kota Depok (6 Okt 2026) [Daftar Pustaka No. 1]: Hal-Hal Lain butir 3.1-3.2 (hlm. 8).",
        "BPS Kota Depok 2025/2026 [Daftar Pustaka No. 15] & Damayanto dkk. (2025) [Daftar Pustaka No. 4] hlm. 179-187.",
        "Laporan Akhir KAJIAN_1: Bab 3.2-3.3 (hlm. 23-24) & Bab 4.1-4.2 Tabel 4.1-4.2 (hlm. 28-31).",
      ],
    },
    ruas_vc: {
      title: "Kinerja 6 Segmen Ruas Koridor (V/C & VB)",
      awam: "Perbandingan kepadatan terhadap kapasitas di masing-masing jalan pendekat (Margonda, Kartini, mulut & timur Siliwangi 2/2-TT, Underpass, dan Zona Merge).",
      formula: "C = C0 x FCLJ x FCPA x FCHS x FCUK  (C0 = 1.700/lajur terbagi; 2.800 untuk 2/2-TT)  |  VB = (VBD + VBL) x FVBHS x FVBUK",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet Kinerja_Ruas_2026 (6 segmen radius 500 m, FCUK = 1,00).",
      refs: [
        "PKJI 2023 - Pedoman No. 09/P/BM/2023 [Daftar Pustaka No. 17]: Modul Kapasitas Jalan Perkotaan Bab 4 (Tabel 4-1 Kapasitas Dasar & Tabel 4-2 Kondisi Ideal).",
        "Rahmat & Yuliyanti (2025) [Daftar Pustaka No. 5]: Jurnal SOSTECH Vol. 5 No. 9, hlm. 3850-3868 (Jl. Siliwangi DJ = 0,63).",
        "Karlina (2024) [Daftar Pustaka No. 6] (Jl. Kartini) & Suardika dkk. (2025) [Daftar Pustaka No. 7]: Jurnal PKTJ Vol. 12 No. 1, hlm. 1-11 (Jl. Margonda).",
        "Laporan Akhir KAJIAN_1: Bab 3.4 (hlm. 25-26) & Tabel 4.4 (hlm. 33).",
      ],
    },
    hambatan_samping: {
      title: "Skor & Kelas Hambatan Samping (KHS)",
      awam: "Ukuran seberapa besar gangguan dari tepi jalan (angkot ngetem, parkir badan jalan, kendaraan keluar-masuk ruko/KPP, dan pejalan kaki) yang menyempitkan lajur efektif.",
      formula: "Skor HS = 0,5*PED + 1,0*PSV + 0,7*EEV + 0,4*SMV (kejadian berbobot per 200 m per jam)  |  Tinggi: 500-899; Sedang: 300-499",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet Hambatan_Samping: Eksisting 724,0 (Tinggi) -> Terkelola Alt 2 = 342,0 (Sedang, turun 52,8%).",
      refs: [
        "PKJI 2023 - Pedoman No. 09/P/BM/2023 [Daftar Pustaka No. 17]: Modul Kapasitas Jalan Perkotaan Bab 4 (Kelas Hambatan Samping & Faktor FCHS).",
        "METODOLOGI TRANSPORTASI [Daftar Pustaka No. 2]: Tabel II.10-II.11 (FCHS Jalan Berbahu & Berkereb).",
        "Panjaitan (2025) [Daftar Pustaka No. 8]: Jurnal Green Construction Vol. 3 No. 2, hlm. 1-14.",
        "Laporan Akhir KAJIAN_1: Bab 4.3 Tabel 4.3 & Gambar 4.3 (hlm. 31-32).",
      ],
    },
    ekonomi_npv: {
      title: "Net Present Value (NPV) Horizon 20 Tahun",
      awam: "Selisih bersih manfaat ekonomi yang dinikmati masyarakat (hemat waktu, BBM, & keselamatan) setelah dikurangi seluruh biaya pembangunan dan perawatan selama 20 tahun. Positif (> Rp0) berarti menguntungkan.",
      formula: "NPV = Sum_{t=0..20} [ (Manfaat_t - Biaya_t) / (1 + SDR)^t ]  |  SDR = 10%/thn; Layak jika NPV > 0",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet Kelayakan_Ekonomi (2026-2046): Alt 2 PV Manfaat Rp23,11 M - PV Biaya Rp7,94 M = NPV Rp15,18 M; VOT dari UMK Depok 2026 Rp5.522.662/bln.",
      refs: [
        "Pd T-19-2005-B [Daftar Pustaka No. 20]: Studi Kelayakan Proyek Jalan & Jembatan - Subbab 3.5 (Suku Bunga Diskonto) & Bagian Evaluasi Kelayakan Ekonomi (NPV, BCR, EIRR).",
        "Pd T-15-2005-B [Daftar Pustaka No. 21]: Perhitungan Biaya Operasi Kendaraan (BOK) Bab 4 (Subbab 4.1 & 4.2.1-4.2.4).",
        "UMK Kota Depok 2026 & Permen PUPR 8/2023 [Daftar Pustaka No. 16 & 26].",
        "Laporan Akhir KAJIAN_1: Bab 3.7 (hlm. 27) & Bab 7.2 Tabel 7.2 (hlm. 50-51).",
      ],
    },
    ekonomi_bcr: {
      title: "Benefit-Cost Ratio (BCR) & IRR (20 Tahun)",
      awam: "Perbandingan setiap Rp1 biaya yang dikeluarkan terhadap nilai manfaat ekonomi yang kembali ke masyarakat. BCR 2,91 berarti tiap Rp1 anggaran APBD menghasilkan Rp2,91 manfaat ekonomi.",
      formula: "BCR = PV Manfaat / PV Biaya (Layak > 1,0)  |  IRR = r saat NPV(r) = 0 (Layak > SDR 10%)",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet Kelayakan_Ekonomi: Alt 2 BCR = 2,91, IRR = 24,5% (Alt 1: 3,03 / 27,5%; Alt 3: 0,46 / 3,0%; Alt 4: 0,10 / <0%).",
      refs: [
        "Pd T-19-2005-B [Daftar Pustaka No. 20]: Bagian Evaluasi Kelayakan Ekonomi (Kriteria BCR > 1,0 & EIRR > SDR 10%).",
        "Pedoman No. 02/P/BM/2026 [Daftar Pustaka No. 18]: Kajian Ekonomi & Finansial Proyek Jalan.",
        "Laporan Akhir KAJIAN_1: Ringkasan Eksekutif Tabel 0.2 (hlm. 9) & Bab 7.2 Tabel 7.2 (hlm. 50-51).",
      ],
    },
    sensitivitas: {
      title: "Uji Sensitivitas 6 Skenario Ketidakpastian",
      awam: "Uji ketahanan proyek jika di masa depan biaya konstruksi membengkak (+15% hingga +25%) atau manfaat lalu lintas turun (-15% hingga -25%). Alt 2 tetap layak di seluruh 6 skenario (BCR terendah 2,15).",
      formula: "Evaluasi ulang NPV, BCR, & IRR pada 6 skenario: Dasar, Biaya +15%/+25%, Manfaat -15%/-25%, & Kombinasi Pesimis (Biaya +15% & Manfaat -15%)",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet Kelayakan_Ekonomi (blok Sensitivitas 6 skenario Alt 2: 6/6 LAYAK, min BCR 2,15).",
      refs: [
        "Pd T-19-2005-B [Daftar Pustaka No. 20]: Bagian Analisis Kepekaan (Sensitivity Analysis).",
        "Pedoman No. 02/P/BM/2026 [Daftar Pustaka No. 18]: Bagian Analisis Risiko & Ketidakpastian.",
        "Laporan Akhir KAJIAN_1: Bab 7.3 Tabel 7.3 & Gambar 7.2 (hlm. 52).",
      ],
    },
    rab_investasi: {
      title: "Estimasi Investasi Awal (RAB 13 Komponen)",
      awam: "Perkiraan total dana pembangunan awal termasuk pekerjaan fisik jalan/drainase/ATCS, biaya desain-supervisi-kontingensi (10%), PPN (11%), dan pengadaan lahan bila ada.",
      formula: "Investasi = Biaya Fisik (13 Item) + DED/Supervisi/Kontingensi (10%) + PPN (11%) + Lahan CBD (Rp18,5 juta/m2 khusus Alt 3-4); O&M = 2,5%/thn fisik non-lahan",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet RAB_13_Item: Alt 1 Rp1,61 M; Alt 2 Rp6,75 M (0 m2 lahan); Alt 3 Rp52,12 M (2.200 m2); Alt 4 Rp252,54 M (900 m2).",
      refs: [
        "Permen PUPR No. 8/2023 jo. SE Dirjen Bina Konstruksi 47/SE/Dk/2026 & SE Bina Marga 07/SE/Db/2025 [Daftar Pustaka No. 26].",
        "Peraturan LKPP No. 3 Tahun 2026 [Daftar Pustaka No. 24] & Perwali ASB/SHSB Depok [Daftar Pustaka No. 16].",
        "Laporan Akhir KAJIAN_1: Bab 7.1 Tabel 7.1 (hlm. 49).",
      ],
    },
    mca_skor: {
      title: "Skor Evaluasi Multi-Kriteria (MCA 7 Kriteria)",
      awam: "Nilai gabungan menyeluruh (skala 1-5) yang menimbang bukan hanya kemacetan, tetapi juga keselamatan, ekonomi APBD, ruang tanpa gusuran, banjir Kali Baru, dan kemudahan bangun.",
      formula: "Skor MCA = Sum(Bobot_i x Nilai_i): Lalu Lintas 25%, Keselamatan 20%, Ekonomi/APBD 20%, Geometrik 15%, Sosial/Lahan 10%, Drainase/Bencana 5%, Pelaksanaan 5%",
      ssot: "Model Excel SSOT (Hash 81019d01148b), sheet MCA_7_Kriteria: Alt 2 = 4,58 (#1 Rekomendasi), Alt 1 = 3,60, Alt 3 = 3,50, Alt 4 = 3,10.",
      refs: [
        "Pedoman No. 02/P/BM/2026 [Daftar Pustaka No. 18]: Kajian Teknis & Penerapan Analisis Multikriteria (MCA) Pemilihan Alternatif.",
        "KAK DPUPR Kota Depok (6 Okt 2026) [Daftar Pustaka No. 1]: Lingkup 6 Pembandingan Alternatif (hlm. 5).",
        "Laporan Akhir KAJIAN_1: Bab 3.7 (hlm. 27) & Bab 7.4 Tabel 7.4 & Gambar 7.3 (hlm. 52-53).",
      ],
    },
    vissim_geh: {
      title: "Kalibrasi Mikrosimulasi 3D & PTV VISSIM (GEH < 5)",
      awam: "Standar pengujian internasional agar pergerakan kendaraan di simulasi komputer cocok dengan kondisi nyata lapangan sebelum desain dibangun.",
      formula: "GEH = sqrt( 2 x (M - C)^2 / (M + C) ) < 5,0 (>=85% titik)  |  Wiedemann-74: ax = 2,0 m; bx_add = 2,0; bx_mult = 3,0; 5 random seed",
      ssot: "Model Excel SSOT (Hash 81019d01148b) & paket ekspor .inpx/.ZIP WebApp 3D (warm-up 600d, evaluasi 3.600d).",
      refs: [
        "UK DMRB Volume 12 / TAG Unit M3.1: Kriteria Kalibrasi Volume GEH < 5 (>=85% screenline/link).",
        "PTV VISSIM User Manual: Parameter Car-Following Perkotaan Wiedemann-74 (ax, bx_add, bx_mult).",
        "KAK DPUPR Kota Depok (6 Okt 2026) [Daftar Pustaka No. 1]: Ruang Lingkup 9 Gambar Animasi 1 Ls (hlm. 6-7).",
        "Laporan Akhir KAJIAN_1: Bab 3.6 (hlm. 26), Bab 5.3 (hlm. 41-43) & Lampiran A Tabel A.1 (hlm. 61-62).",
      ],
    },
    pelican_apill: {
      title: "Pengaturan APILL Overlap 95d & Proteksi Pelican 5d",
      awam: "Lampu merah pintar yang membolehkan arah Utara dan Selatan Lurus jalan bersamaan tanpa tabrakan, lalu memberi jeda 5 detik semua arah merah agar pejalan kaki menyeberang dengan 100% aman.",
      formula: "Alt 2: S = 95d (F1 Utara+Sel.Lurus 35d, F2 Sel.Penuh 15d, F3 Timur 25d, Lost 15d, Pelican All-Red 5d)  |  Kriteria Pelican: PV^2 > 1,7x10^9",
      ssot: "Meta SSOT (Hash 81019d01148b): signal_alt0 (115d), signal_alt2 (95d Overlap + Pelican 5d), signal_alt4 (75d) + Pelican Midblock 48d di INTERAKSI SPACE.",
      refs: [
        "Permenhub PM No. 49 Tahun 2014 [Daftar Pustaka No. 28]: Ketentuan APILL Lampu 3 Warna & Lampu 2 Warna Pejalan Kaki (Pelican).",
        "Permenhub PM No. 34 Tahun 2014 jo. PM 67/2018 [Daftar Pustaka No. 28]: Standar Marka Melintang, Zebra Cross & Chevron.",
        "METODOLOGI TRANSPORTASI [Daftar Pustaka No. 2]: Tabel II.37 (Fasilitas Penyeberangan Berdasarkan PV2).",
        "Laporan Akhir KAJIAN_1: Bab 3.5 (hlm. 26), Bab 6.1 Gambar 6.3 (hlm. 45-46) & Lampiran A Tabel A.1 (hlm. 61-62).",
      ],
    },
    telemetri_live: {
      title: "Telemetri Real-Time Mikrosimulasi 3D",
      awam: "Pengukuran langsung dari pergerakan tiap kendaraan 3D di layar saat ini (jumlah kendaraan aktif, keluaran arus, kecepatan rata-rata, waktu tunggu, dan panjang antrean).",
      formula: "Throughput = (Kend_Keluar / Waktu_Simulasi) x 3600  |  Kecepatan = Rerata(v_i) x 3,6 km/j  |  Model Car-Following IDM / Wiedemann-74",
      ssot: "Disuplai langsung oleh profil arus 24 jam & matriks belok SSOT (Hash 81019d01148b) dengan faktor pertumbuhan 20 tahun (+2,8%/thn) dan pre-warm steady-state instan.",
      refs: [
        "PKJI 2023 [Daftar Pustaka No. 17] & Permenhub PM 96/2015 [Daftar Pustaka No. 28]: Evaluasi Kinerja & Klasifikasi LOS A-F.",
        "PTV VISSIM / IDM Car-Following: Parameter akselerasi, jarak aman minimum, dan penyeberangan bebas konflik.",
        "Laporan Akhir KAJIAN_1: Bab 3.6 (hlm. 26), Bab 5.3 (hlm. 41-43) & Lampiran A (hlm. 61-62).",
      ],
    },
  };

  const ABBR_KEYS_SORTED = Object.keys(ABBR_GLOSSARY).sort((a, b) => b.length - a.length);
  const ABBR_REGEX = new RegExp(
    `(?<![A-Za-z0-9/\\-])(${ABBR_KEYS_SORTED.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![A-Za-z0-9/\\-])`,
    "g"
  );
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "OPTION", "SELECT", "INPUT", "TEXTAREA", "CODE", "ABBR", "SVG", "CANVAS", "TITLE"]);

  function decorateAbbreviations(rootEl) {
    if (!rootEl) return;
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || node.nodeValue.trim().length < 2) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p || SKIP_TAGS.has(p.tagName)) return NodeFilter.FILTER_REJECT;
        if (p.closest("abbr, code, select, svg, .info-btn, .hotspot-num, .sc-chip-num, #appTooltip, #hotspotHovercard, .metric-tip")) {
          return NodeFilter.FILTER_REJECT;
        }
        ABBR_REGEX.lastIndex = 0;
        return ABBR_REGEX.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });

    const targets = [];
    let cur;
    while ((cur = walker.nextNode())) targets.push(cur);

    for (const textNode of targets) {
      const txt = textNode.nodeValue;
      ABBR_REGEX.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      let match;
      while ((match = ABBR_REGEX.exec(txt)) !== null) {
        if (match.index > lastIdx) frag.appendChild(document.createTextNode(txt.slice(lastIdx, match.index)));
        const token = match[1];
        const abbr = document.createElement("abbr");
        abbr.className = "abbr-term";
        abbr.tabIndex = 0;
        abbr.dataset.abbr = token;
        abbr.textContent = token;
        frag.appendChild(abbr);
        lastIdx = match.index + token.length;
      }
      if (lastIdx < txt.length) frag.appendChild(document.createTextNode(txt.slice(lastIdx)));
      textNode.parentNode?.replaceChild(frag, textNode);
    }
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initTooltips() {
    const tipEl = document.getElementById("appTooltip");
    const tipTitle = document.getElementById("appTooltipTitle");
    const tipBody = document.getElementById("appTooltipBody");
    if (!tipEl) return;

    const hasNativePopover = typeof tipEl.showPopover === "function";

    // Modern Web Guidance fallback: browsers where popover="hint" degrades to "manual"
    try {
      const probe = document.createElement("div");
      probe.popover = "hint";
      if (probe.popover !== "hint") {
        document.addEventListener("beforetoggle", (ev) => {
          if (ev.target === tipEl && ev.newState === "open" && tipEl.getAttribute("popover") === "hint") {
            tipEl.popover = "auto";
          }
        }, true);
      }
    } catch (e) {}

    let activeTrigger = null;
    let hideTimer = null;

    function buildMetricHtml(meta, ctxNote) {
      const refLis = (meta.refs || []).map((r) => `<li>${escapeHtml(r)}</li>`).join("");
      const ctxHtml = ctxNote ? `<div class="mt-ctx">${escapeHtml(ctxNote)}</div>` : "";
      return `
        ${ctxHtml}
        <div class="mt-block">
          <span class="mt-lbl">1. Arti Angka (Bahasa Awam)</span>
          <p>${escapeHtml(meta.awam)}</p>
        </div>
        <div class="mt-block">
          <span class="mt-lbl">2. Metode &amp; Rumus Perhitungan</span>
          <p class="mt-formula">${escapeHtml(meta.formula)}</p>
        </div>
        <div class="mt-block">
          <span class="mt-lbl">3. Asal Data (SSOT)</span>
          <p>${escapeHtml(meta.ssot)}</p>
        </div>
        <div class="mt-block">
          <span class="mt-lbl">4. Rujukan Resmi (Daftar Pustaka &amp; Laporan Akhir)</span>
          <ul class="mt-refs">${refLis}</ul>
        </div>
      `;
    }

    function showFor(triggerEl) {
      if (!triggerEl) return;
      clearTimeout(hideTimer);
      activeTrigger = triggerEl;

      const metricKey = triggerEl.dataset.metricKey;
      if (metricKey && METRIC_CATALOG[metricKey]) {
        const meta = METRIC_CATALOG[metricKey];
        tipEl.classList.add("is-metric-rich");
        tipTitle.textContent = triggerEl.dataset.metricTitle || meta.title;
        tipBody.innerHTML = buildMetricHtml(meta, triggerEl.dataset.metricCtx || "");
      } else if (triggerEl.dataset.abbr && ABBR_GLOSSARY[triggerEl.dataset.abbr]) {
        const entry = ABBR_GLOSSARY[triggerEl.dataset.abbr];
        tipEl.classList.remove("is-metric-rich");
        tipTitle.textContent = `${triggerEl.dataset.abbr} - ${entry.full}`;
        tipBody.textContent = entry.desc;
      } else {
        tipEl.classList.remove("is-metric-rich");
        tipTitle.textContent = triggerEl.dataset.tipTitle || "Informasi";
        tipBody.textContent = triggerEl.dataset.tip || "";
      }

      if (hasNativePopover) {
        try {
          if (!tipEl.matches(":popover-open")) tipEl.showPopover();
        } catch (e) {
          tipEl.style.display = "block";
        }
      } else {
        tipEl.classList.add(":popover-open");
        tipEl.style.display = "block";
      }

      const rect = triggerEl.getBoundingClientRect();
      const tw = tipEl.offsetWidth || (metricKey ? 410 : 295);
      const th = tipEl.offsetHeight || (metricKey ? 280 : 98);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const gap = 10;

      let left = rect.left + rect.width / 2 - tw / 2;
      left = Math.max(12, Math.min(vw - tw - 12, left));
      let top = rect.bottom + gap;
      if (top + th > vh - 12) {
        const above = rect.top - th - gap;
        if (above >= 12) top = above;
        else {
          // Place beside trigger if tall metric popover doesn't fit cleanly above or below
          top = Math.max(12, Math.min(vh - th - 12, rect.top - th * 0.25));
          if (rect.right + gap + tw <= vw - 12) left = rect.right + gap;
          else if (rect.left - gap - tw >= 12) left = rect.left - gap - tw;
        }
      }
      if (top < 12) top = 12;

      tipEl.style.left = `${Math.round(left)}px`;
      tipEl.style.top = `${Math.round(top)}px`;
    }

    function hideImmediate() {
      clearTimeout(hideTimer);
      activeTrigger = null;
      if (hasNativePopover) {
        try { if (tipEl.matches(":popover-open")) tipEl.hidePopover(); } catch (e) { tipEl.style.display = "none"; }
      } else {
        tipEl.classList.remove(":popover-open");
        tipEl.style.display = "none";
      }
    }

    function scheduleHide() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(hideImmediate, 210);
    }

    const matchTrigger = (el) => el?.closest?.(".info-btn, abbr.abbr-term, .metric-tip");

    document.addEventListener("pointerenter", (e) => {
      const trig = matchTrigger(e.target);
      if (trig) showFor(trig);
    }, true);
    document.addEventListener("pointerleave", (e) => {
      const trig = matchTrigger(e.target);
      if (trig && trig === activeTrigger) scheduleHide();
    }, true);
    document.addEventListener("focusin", (e) => {
      const trig = matchTrigger(e.target);
      if (trig) showFor(trig);
    });
    document.addEventListener("focusout", (e) => {
      const trig = matchTrigger(e.target);
      if (trig && trig === activeTrigger) scheduleHide();
    });
    document.addEventListener("click", (e) => {
      const btn = e.target?.closest?.(".info-btn");
      if (btn) {
        e.preventDefault();
        e.stopPropagation();
        if (activeTrigger === btn) hideImmediate();
        else showFor(btn);
      } else if (!e.target?.closest?.("#appTooltip") && !e.target?.closest?.("abbr.abbr-term") && !e.target?.closest?.(".metric-tip")) {
        hideImmediate();
      }
    });

    tipEl.addEventListener("pointerenter", () => clearTimeout(hideTimer));
    tipEl.addEventListener("pointerleave", scheduleHide);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") hideImmediate(); });

    decorateAbbreviations(document.body);
    window.SIM3D.Glossary = {
      terms: ABBR_GLOSSARY,
      metrics: METRIC_CATALOG,
      decorate: decorateAbbreviations,
      showMetricFor: showFor,
      hideTooltip: hideImmediate,
    };
  }

  const TOUR_STEPS = [
    {
      target: "#tourTargetHeader",
      title: "Selamat Datang di Mikrosimulasi Lalu Lintas 3D v5.0",
      body: "Visualisasi interaktif Bidang Bina Marga DPUPR Kota Depok untuk Simpang 3 Jl. Margonda Raya - Jl. Siliwangi beserta interaksi Underpass Dewi Sartika, titik merge INTERAKSI SPACE, Kali Baru, dan rel ganda KRL. Klik 'Lanjutkan' atau 'Lewati' untuk langsung menjelajah.",
    },
    {
      target: "#tourTargetToolbar",
      title: "Skenario Alt 0-4, Tahun 2026-2046 & Mode Malam Realistis",
      body: "Bandingkan 5 skenario (Alt 0 Eksisting, Alt 1 MRLL, Alt 2 Rekomendasi 2026-2036, Alt 3 Pelebaran Siliwangi, hingga Alt 4 Flyover 550m Roadmap >2036) lengkap proyeksi +20 Tahun (2026-2046), kepadatan instan (steady-state), serta pencahayaan malam (lampu kendaraan, sein, hazard, & bias PJU).",
    },
    {
      target: "#scenarioSpotlightCard",
      title: "Panel Narasi Awam Dinamis & Titik Intervensi",
      body: "Kartu kiri atas langsung menjelaskan dengan bahasa sehari-hari apa yang terjadi, solusi skenario aktif, dan seberapa besar pengurangan kemacetan dibanding kondisi eksisting (Alt 0). Arahkan kursor pada angka apa pun untuk melihat rumus & rujukan resminya.",
    },
    {
      target: "#tourTargetCamera",
      title: "Preset Kamera Titik Strategis Koridor",
      body: "Berpindah cepat ke Ikhtisar Koridor, Simpang 3 APILL + Tugu Jam, Titik Merge Underpass (INTERAKSI SPACE), leher botol Jl. Siliwangi (4 -> 2/2-TT), dan Kaki Selatan Jl. Kartini.",
    },
    {
      target: "#tourTargetMapNav",
      title: "Kompas Utara (U) & Mode Putar / Geser Layar",
      body: "Klik ikon Kompas (U) untuk mengembalikan orientasi Utara di Atas. Klik Putar/Geser untuk beralih antara rotasi 3D dan pan layar dengan klik kiri mouse.",
    },
    {
      target: "#tourTargetApill",
      title: "Kontrol APILL Overlap 95d & Proteksi Pelican 5d",
      body: "Uji fase Overlap Utara + Selatan Lurus serta jendela Pelican All-Red 5 detik: seluruh zebra cross terjamin 100% steril dari pejalan kaki saat lampu kendaraan hijau.",
    },
    {
      target: "#tourTargetTelemetry",
      title: "Telemetri Langsung & Hover Metodologi Resmi",
      body: "Pantau kendaraan aktif, throughput, kecepatan, tundaan, antrean Simpang 3, antrean titik merge Underpass, dan Tingkat Pelayanan (LOS). Arahkan kursor pada setiap angka untuk melihat arti awam, rumus PKJI 2023, dan halaman rujukan resminya.",
    },
    {
      target: "#btnDashboard",
      title: "Mini Dashboard Analitik 5 Tab (Dinamis SSOT)",
      body: "Buka Mini Dashboard untuk memeriksa kinerja APILL & Merge, proyeksi 20 tahun (2026-2046), 6 ruas & hambatan samping, ekonomi 20 tahun & 6 uji sensitivitas, serta MCA & spesifikasi PTV VISSIM.",
    },
    {
      target: "#btnVissimExport",
      title: "Ekspor Paket Siap-Buka PTV VISSIM (.ZIP)",
      body: "Unduh paket ZIP siap impor PTV VISSIM (.inpx XML valid 3 kaki + Underpass + Connector Merge + CSV volume + panduan) sesuai skenario aktif Anda.",
    },
  ];

  let tourIdx = -1;

  function initTour() {
    const dlg = document.getElementById("tourDialog");
    const spot = document.getElementById("tourSpotlight");
    const counter = document.getElementById("tourStepCounter");
    const titleEl = document.getElementById("tourStepTitle");
    const bodyEl = document.getElementById("tourStepBody");
    const dotsEl = document.getElementById("tourDots");
    const btnPrev = document.getElementById("btnTourPrev");
    const btnNext = document.getElementById("btnTourNext");
    const btnSkip = document.getElementById("btnTourSkip");
    const btnSkipTop = document.getElementById("btnTourSkipTop");
    const btnStart = document.getElementById("btnStartTour");
    if (!dlg || !spot) return;

    const hasNativePopover = typeof dlg.showPopover === "function";

    function positionTourStep(step) {
      const target = document.querySelector(step.target);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dw = dlg.offsetWidth || 360;
      const dh = dlg.offsetHeight || 220;

      if (target) {
        const r = target.getBoundingClientRect();
        const pad = 6;
        spot.hidden = false;
        spot.style.left = `${Math.max(2, r.left - pad)}px`;
        spot.style.top = `${Math.max(2, r.top - pad)}px`;
        spot.style.width = `${Math.min(vw - 4, r.width + pad * 2)}px`;
        spot.style.height = `${Math.min(vh - 4, r.height + pad * 2)}px`;

        let left = r.right + 16;
        let top = r.top;
        if (left + dw > vw - 14) left = r.left - dw - 16;
        if (left < 14) {
          left = Math.max(14, Math.min(vw - dw - 14, r.left + r.width / 2 - dw / 2));
          top = r.bottom + 16;
          if (top + dh > vh - 14) top = Math.max(14, r.top - dh - 16);
        }
        top = Math.max(14, Math.min(vh - dh - 14, top));
        dlg.style.left = `${Math.round(left)}px`;
        dlg.style.top = `${Math.round(top)}px`;
      } else {
        spot.hidden = true;
        dlg.style.left = `${Math.round((vw - dw) / 2)}px`;
        dlg.style.top = `${Math.round((vh - dh) / 2)}px`;
      }
    }

    function renderStep(idx) {
      if (idx < 0 || idx >= TOUR_STEPS.length) { stopTour(); return; }
      tourIdx = idx;
      const step = TOUR_STEPS[idx];
      counter.textContent = `Langkah ${idx + 1} / ${TOUR_STEPS.length}`;
      titleEl.textContent = step.title;
      bodyEl.textContent = step.body;
      dotsEl.innerHTML = TOUR_STEPS.map((_, i) => `<span class="tour-dot ${i === idx ? "active" : ""}"></span>`).join("");
      btnPrev.hidden = idx === 0;
      btnNext.textContent = idx === 0 ? "Lanjutkan" : idx === TOUR_STEPS.length - 1 ? "Selesai" : "Lanjut";

      if (hasNativePopover) {
        try { if (!dlg.matches(":popover-open")) dlg.showPopover(); } catch (e) { dlg.setAttribute("open", ""); }
      } else {
        dlg.setAttribute("open", "");
        dlg.style.display = "block";
      }
      requestAnimationFrame(() => { positionTourStep(step); btnNext.focus(); });
    }

    function startTour() { renderStep(0); }

    function stopTour() {
      tourIdx = -1;
      spot.hidden = true;
      if (hasNativePopover) {
        try { if (dlg.matches(":popover-open")) dlg.hidePopover(); } catch (e) { dlg.removeAttribute("open"); }
      } else {
        dlg.removeAttribute("open");
        dlg.style.display = "none";
      }
    }

    btnStart?.addEventListener("click", startTour);
    btnSkip?.addEventListener("click", stopTour);
    btnSkipTop?.addEventListener("click", stopTour);
    btnPrev?.addEventListener("click", () => renderStep(tourIdx - 1));
    btnNext?.addEventListener("click", () => {
      if (tourIdx >= TOUR_STEPS.length - 1) stopTour();
      else renderStep(tourIdx + 1);
    });
    document.addEventListener("keydown", (e) => {
      if (tourIdx < 0) return;
      if (e.key === "Escape") stopTour();
      else if (e.key === "ArrowRight") renderStep(tourIdx + 1);
      else if (e.key === "ArrowLeft" && tourIdx > 0) renderStep(tourIdx - 1);
    });
    window.addEventListener("resize", () => { if (tourIdx >= 0) positionTourStep(TOUR_STEPS[tourIdx]); });

    window.SIM3D.Tour = { start: startTour, stop: stopTour, isActive: () => tourIdx >= 0 };

    const params = new URLSearchParams(window.location.search);
    if (params.get("notour") !== "1") {
      setTimeout(() => startTour(), 550);
    }
  }

  window.SIM3D.TooltipsTour = {
    init() {
      initTooltips();
      initTour();
    },
  };
})();
