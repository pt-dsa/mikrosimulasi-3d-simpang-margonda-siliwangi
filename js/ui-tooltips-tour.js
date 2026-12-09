/* ==========================================================================
   js/ui-tooltips-tour.js - KAJIAN_1 (Simpang Margonda - Siliwangi)
   - Glosarium Hover Otomatis 95+ Istilah & Singkatan (termasuk PELICAN)
   - Hover Metodologi, Rumus Eksak, Database SSOT & Rujukan Resmi Terverifikasi
     (Tautan Sumber Resmi JDIH/Bina Marga/BPS/OJS/DfT)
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
    "CI": { full: "Congestion Index (Indeks Kemacetan)", desc: "Rasio kecepatan arus bebas terhadap kecepatan operasional aktual (VB / V_aktual): 1,00-1,25 Lancar, 1,26-1,75 Ramai, 1,76-2,60 Padat, >2,60 Macet Parah." },
    "TC": { full: "Traffic Counting (Pencacahan Lalu Lintas)", desc: "Pengukuran volume dan komposisi 5 golongan kendaraan per jam pada 3 sesi jam sibuk Bina Marga (Pagi 06-09, Siang 11-14, Sore 16-19 WIB) selama 7 hari." },
    "CCTV": { full: "Closed-Circuit Television", desc: "Kamera pemantau lalu lintas ATCS milik Dishub Kota Depok untuk pencacahan dan pemantauan antrean." },
    "NVR": { full: "Network Video Recorder", desc: "Perangkat penyimpanan arsip rekaman video CCTV pada pusat kendali Dishub Kota Depok." },
    "PED": { full: "Pedestrian (Pejalan Kaki)", desc: "Komponen hambatan samping berupa pejalan kaki berjalan/menyeberang (bobot 0,5 menurut PKJI 2023)." },
    "PSV": { full: "Parking / Stopping Vehicles", desc: "Komponen hambatan samping akibat kendaraan parkir atau berhenti/ngetem di badan jalan (bobot 1,0)." },
    "EEV": { full: "Entry / Exit Vehicles", desc: "Komponen hambatan samping akibat kendaraan keluar-masuk akses ruko, KPP, atau gang (bobot 0,7)." },
    "SMV": { full: "Slow Moving Vehicles", desc: "Komponen hambatan samping berupa kendaraan lambat atau tak bermotor di tepi jalan (bobot 0,4)." },
    "Database Kajian": {
      full: "Hasil Analisis Berbagai Sumber",
      desc: "Diolah dan dianalisa dari berbagai sumber terverifikasi: Damayanto et al. (2025), Rahmat & Yuliyanti (2025), Karlina (2024), Suardika dkk. (2025), Panjaitan (2025), Dishub Kota Depok & BPTJ Kemenhub (Biskita Trans Depok), PT KAI Commuter, OpenStreetMap (OSM), serta pedoman PKJI 2023 & Pd T-19-2005-B.",
      refKeys: ["damayanto", "rahmat", "karlina", "suardika", "panjaitan", "dishub_depok", "bptj_biskita", "kci_krl", "osm", "pkji2023", "pdt19"],
    },
    "Pd T-19-2005-B": { full: "Pedoman Studi Kelayakan Proyek Jalan dan Jembatan", desc: "Pedoman resmi Departemen Pekerjaan Umum untuk evaluasi kelayakan ekonomi proyek jalan selama umur rencana 20 tahun (kriteria NPV > 0, BCR > 1,0, IRR > SDR 10%)." },
    "Pd T-15-2005-B": { full: "Pedoman Perhitungan Biaya Operasi Kendaraan (BOK)", desc: "Pedoman resmi Departemen Pekerjaan Umum untuk menghitung biaya bahan bakar, pelumas, ban, perawatan, dan penyusutan kendaraan sebagai dasar manfaat ekonomi." },
    "EIRR": { full: "Economic Internal Rate of Return", desc: "Tingkat pengembalian ekonomi internal proyek jalan terhadap masyarakat (%); dinyatakan layak jika melebihi SDR 10%." },
    "Flyover": { full: "Jalan Layang Non-Sebidang", desc: "Struktur jembatan layang untuk memisahkan arus lalu lintas menerus (Utara-Selatan Margonda-Kartini 550 m pada Alt 4) dari perpotongan sebidang." },
    "Underpass": { full: "Lintas Bawah (Terowongan Jalan)", desc: "Jalan bawah tanah non-sebidang (Underpass Dewi Sartika, 1 arah 2 lajur) yang melintas di bawah rel ganda KRL menuju Jl. Margonda Raya." },
    "Bottleneck": { full: "Penyempitan Kapasitas (Leher Botol)", desc: "Titik penyempitan lebar jalan atau pengurangan jumlah lajur (seperti Jl. Siliwangi dari 4/2-T menjadi 2/2-TT) yang memicu antrean balik." },
    "Delineator": { full: "Tiang Pengarah Lalu Lintas Fleksibel", desc: "Patok pemisah lajur reflektif untuk menjaga kedisiplinan penyatuan lajur (Zipper Merge) agar kendaraan tidak memotong mendadak." },
    "Parapet": { full: "Dinding Pengaman Samping Struktur", desc: "Dinding beton pembatas tepi jembatan atau mulut terowongan Underpass Dewi Sartika demi keselamatan pengguna jalan." },
    "BMKG": { full: "Badan Meteorologi, Klimatologi, dan Geofisika", desc: "Lembaga resmi pemerintah penyedia prakiraan cuaca dan peringatan dini curah hujan (wilayah Pancoran Mas, Kota Depok)." },
    "BNPB": { full: "Badan Nasional Penanggulangan Bencana", desc: "Lembaga nasional penanggulangan bencana penyedia portal kajian risiko bencana InaRISK." },
    "InaRISK": { full: "Portal Kajian Risiko Bencana Nasional (BNPB)", desc: "Sistem informasi geospasial resmi BNPB untuk indeks bahaya dan risiko banjir/genangan." },
    "BPBD": { full: "Badan Penanggulangan Bencana Daerah", desc: "Instansi daerah Kota Depok yang menginventarisasi titik rawan genangan, banjir, dan koordinasi evakuasi." },
    "GloFAS": { full: "Global Flood Awareness System", desc: "Sistem pemodelan hidrologi global (Copernicus/ECMWF) untuk estimasi debit aliran sungai realtime." },
    "HLS": { full: "HTTP Live Streaming", desc: "Protokol aliran video langsung untuk menayangkan kamera CCTV lalu lintas ATCS Dishub Kota Depok." },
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
    "JSON": { full: "JavaScript Object Notation", desc: "Format pertukaran data terstruktur untuk sinkronisasi otomatis Database Kajian dan geometri 3D." },
    "INPX": { full: "PTV VISSIM Network File (.inpx)", desc: "Berkas jaringan XML resmi yang dapat dibuka langsung di perangkat lunak PTV VISSIM." },
    "PTV VISSIM": { full: "PTV VISSIM Microsimulation", desc: "Perangkat lunak standar internasional mikrosimulasi lalu lintas mikroskopik berbasis model Wiedemann-74." },
    "VISSIM": { full: "PTV VISSIM", desc: "Perangkat lunak standar internasional mikrosimulasi lalu lintas berbasis model Wiedemann-74." },
    "FPS": { full: "Frames Per Second", desc: "Jumlah bingkai grafis 3D yang dirender per detik pada layar simulasi." },
    "DPUPR": { full: "Dinas Pekerjaan Umum dan Penataan Ruang", desc: "Instansi pemberi tugas Pemerintah Kota Depok (Bidang Bina Marga)." },
    "KPP": { full: "Kantor Pelayanan Pajak", desc: "KPP Pratama Depok Sawangan yang berada di sisi selatan mulut Jl. Siliwangi." },
    "KAK": { full: "Kerangka Acuan Kerja", desc: "Dokumen resmi lingkup pekerjaan Studi Kelayakan Simpang Jl. Margonda Raya - Jl. Siliwangi (6 Okt 2026)." },
  };

  /* ------------------------------------------------------------------------
     2. Katalog Hover Metodologi, Rumus & Rujukan Resmi Terverifikasi
        (Bersih dari rujukan laporan internal; tautan resmi JDIH/Bina Marga/BPS/OJS/DfT)
     ------------------------------------------------------------------------ */
  const REF_URLS = {
    pkji2023: "https://binamarga.pu.go.id/index.php/nspk/detail/09pbm2023-pedoman-kapasitas-jalan-indonesia-",
    pdgj2021: "https://binamarga.pu.go.id/index.php/nspk/detail/surat-edaran-direktur-jenderal-bina-marga-nomor-20sedb2021-tentang-pedoman-desain-geometrik-jalan-pedoman-nomor-13pbm2021",
    pedomanFs2026: "https://binamarga.pu.go.id/index.php/nspk/detail/02pbm2026-pedoman-studi-kelayakan-proyek-jalan",
    pdt19: "https://binamarga.pu.go.id/index.php/nspk",
    pdt15: "https://binamarga.pu.go.id/index.php/nspk/detail/pedoman-perhitungan-biaya-operasi-kendaraan-bagian-i-biaya-tidak-tetap-running-cost",
    pm96: "https://peraturan.bpk.go.id/Details/103494/permenhub-no-96-tahun-2015",
    pm49: "https://peraturan.bpk.go.id/Details/103764/permenhub-no-49-tahun-2014",
    pm34: "https://peraturan.bpk.go.id/Details/103731/permenhub-no-34-tahun-2014",
    pm13_2014: "https://peraturan.bpk.go.id/Details/103706/permenhub-no-13-tahun-2014",
    pm47_2023: "https://peraturan.bpk.go.id/Details/268153/permenhub-no-47-tahun-2023",
    pupr8: "https://peraturan.bpk.go.id/Details/262345/permen-pupr-no-8-tahun-2023",
    se47: "https://binakonstruksi.pu.go.id/produk/produk-hukum/surat-edaran-direktur-jenderal-bina-konstruksi-nomor-47-se-dk-2026/",
    se07: "https://binamarga.pu.go.id/index.php/nspk/detail/spesifikasi-umum-2025-untuk-pekerjaan-konstruksi-jalan-dan-jembatan",
    lkpp3: "https://jdih.lkpp.go.id/regulation/peraturan-lkpp/peraturan-lkpp-nomor-3-tahun-2026",
    pupr28_2015: "https://peraturan.bpk.go.id/Details/159710/permen-pupr-no-28prtm2015-tahun-2015",
    pupr10_2021: "https://peraturan.bpk.go.id/Details/163013/permen-pupr-no-10-tahun-2021",
    perda9_2022: "https://peraturan.bpk.go.id/Details/234823/perda-kota-depok-no-9-tahun-2022",
    bpsDepok: "https://depokkota.bps.go.id/id/publication/2025/02/28/3afc7179869757450705db62/kota-depok-dalam-angka-2025.html",
    umkDepok: "https://jdih.jabarprov.go.id/page/info/produk/53541?tentang=keputusan-gubernur-jawa-barat-nomor-561-7-kep-862-kesra-2025-tentang-upah-minimum-kabupaten-kota-tahun-2026",
    asbDepok: "https://peraturan.bpk.go.id/Details/333783/perwali-kota-depok-no-25-tahun-2025",
    damayanto: "https://doi.org/10.55893/jt.vol23no2.600",
    rahmat: "https://doi.org/10.59188/jurnalsostech.v5i9.32443",
    karlina: "https://digilib.jgu.ac.id/472/",
    suardika: "https://ktj.pktj.ac.id/index.php/ktj/article/view/665",
    panjaitan: "https://ojs.sttpu.ac.id/index.php/greenconstruction/article/view/75/76",
    tagM31: "https://www.gov.uk/government/publications/tag-unit-m3-1-highway-assignment-modelling",
    ptvVissim: "https://www.ptvgroup.com/en/products/ptv-vissim",
    bmkg_depok: "https://www.bmkg.go.id/cuaca/prakiraan-cuaca/32.76.01.1008",
    open_meteo: "https://open-meteo.com/en/docs",
    glofas: "https://global-flood.emergency.copernicus.eu/",
    inarisk_bnpb: "https://inarisk.bnpb.go.id/",
    bpbd_depok: "https://bpbd.depok.go.id/",
    dpupr_depok: "https://dpupr.depok.go.id/",
    petabencana: "https://petabencana.id/map/jabodetabek",
    dishub_depok: "https://dishub.depok.go.id/cctv",
    osm: "https://www.openstreetmap.org/",
    epsg32748: "https://epsg.io/32748",
    kci_krl: "https://commuterline.id/",
    bptj_biskita: "https://dephub.go.id/",
  };

  const REF_CATALOG = {
    pkji2023: { label: "PKJI 2023 - Pedoman No. 09/P/BM/2023 (Ditjen Bina Marga)", url: REF_URLS.pkji2023 },
    pdgj2021: { label: "PDGJ 2021 - Pedoman Desain Geometrik Jalan No. 13/P/BM/2021", url: REF_URLS.pdgj2021 },
    pedomanFs2026: { label: "Pedoman Studi Kelayakan Proyek Jalan No. 02/P/BM/2026 (Kementerian PU)", url: REF_URLS.pedomanFs2026 },
    pdt19: { label: "Pd T-19-2005-B: Studi Kelayakan Proyek Jalan & Jembatan (SDR 10%, NPV/BCR/EIRR)", url: REF_URLS.pdt19 },
    pdt15: { label: "Pd T-15-2005-B: Pedoman Perhitungan Biaya Operasi Kendaraan (BOK)", url: REF_URLS.pdt15 },
    pm96: { label: "Permenhub PM No. 96 Tahun 2015: Pedoman Pelaksanaan MRLL & Kriteria LOS", url: REF_URLS.pm96 },
    pm49: { label: "Permenhub PM No. 49 Tahun 2014: Alat Pemberi Isyarat Lalu Lintas (APILL & Pelican)", url: REF_URLS.pm49 },
    pm34: { label: "Permenhub PM No. 34 Tahun 2014 jo. PM 67/2018: Standar Marka Jalan & Zebra Cross", url: REF_URLS.pm34 },
    pm13_2014: { label: "Permenhub PM No. 13 Tahun 2014: Rambu Lalu Lintas & RPPJ", url: REF_URLS.pm13_2014 },
    pm47_2023: { label: "Permenhub PM No. 47 Tahun 2023: Alat Penerangan Jalan (PJU LED)", url: REF_URLS.pm47_2023 },
    pupr8: { label: "Permen PUPR No. 8 Tahun 2023: Pedoman Perkiraan Biaya Konstruksi (AHSP)", url: REF_URLS.pupr8 },
    se47: { label: "SE Dirjen Bina Konstruksi No. 47/SE/Dk/2026 (AHSP Bidang PU)", url: REF_URLS.se47 },
    se07: { label: "SE Dirjen Bina Marga No. 07/SE/Db/2025 (Spesifikasi Umum Jalan & Jembatan)", url: REF_URLS.se07 },
    lkpp3: { label: "Peraturan LKPP No. 3 Tahun 2026: Pengadaan Barang/Jasa Pemerintah", url: REF_URLS.lkpp3 },
    pupr28_2015: { label: "Permen PUPR No. 28/PRT/M/2015: Penetapan Garis Sempadan Sungai & Danau", url: REF_URLS.pupr28_2015 },
    pupr10_2021: { label: "Permen PUPR No. 10 Tahun 2021: Sistem Manajemen Keselamatan Konstruksi (SMKK)", url: REF_URLS.pupr10_2021 },
    perda9_2022: { label: "Perda Kota Depok No. 9 Tahun 2022: RTRW Kota Depok 2022-2042", url: REF_URLS.perda9_2022 },
    bpsDepok: { label: "BPS Kota Depok (2025): Kota Depok Dalam Angka", url: REF_URLS.bpsDepok },
    umkDepok: { label: "SK Gubernur Jawa Barat tentang UMK Kota Depok Tahun 2026", url: REF_URLS.umkDepok },
    asbDepok: { label: "Perwali Kota Depok No. 25 Tahun 2025: Analisis Standar Belanja (ASB) TA 2026", url: REF_URLS.asbDepok },
    damayanto: { label: "Damayanto, A. dkk. (2025): Jurnal Teknik UNJANI Vol. 23 No. 2 (Underpass Dewi Sartika)", url: REF_URLS.damayanto },
    rahmat: { label: "Rahmat & Yuliyanti (2025): Jurnal SOSTECH Vol. 5 No. 9 (Kinerja Jl. Siliwangi)", url: REF_URLS.rahmat },
    karlina: { label: "Karlina (2024): Studi Kinerja Lalu Lintas Jl. Raya Kartini Depok", url: REF_URLS.karlina },
    suardika: { label: "Suardika dkk. (2025): Jurnal PKTJ Vol. 12 No. 1 (Kinerja Jl. Margonda Raya)", url: REF_URLS.suardika },
    panjaitan: { label: "Panjaitan (2025): Jurnal Green Construction Vol. 3 No. 2 (Hambatan Samping)", url: REF_URLS.panjaitan },
    tagM31: { label: "UK DfT TAG Unit M3.1 (DMRB): Highway Assignment Modelling (GEH < 5)", url: REF_URLS.tagM31 },
    ptvVissim: { label: "PTV Group - PTV VISSIM Reference (Model Car-Following Wiedemann-74)", url: REF_URLS.ptvVissim },
    bmkg_depok: { label: "BMKG - Prakiraan Cuaca Resmi Kec. Pancoran Mas, Kota Depok", url: REF_URLS.bmkg_depok },
    open_meteo: { label: "Open-Meteo API - Data Cuaca & Curah Hujan Realtime Kota Depok", url: REF_URLS.open_meteo },
    glofas: { label: "Copernicus GloFAS - Estimasi Debit Sungai Realtime DAS Ciliwung / Kali Baru", url: REF_URLS.glofas },
    inarisk_bnpb: { label: "BNPB InaRISK - Portal Kajian Risiko Bencana & Indeks Bahaya Banjir", url: REF_URLS.inarisk_bnpb },
    bpbd_depok: { label: "BPBD Kota Depok - Inventarisasi Titik Genangan & Penanggulangan Bencana", url: REF_URLS.bpbd_depok },
    dpupr_depok: { label: "DPUPR Kota Depok - Pengelolaan Jalan & Jaringan Drainase Kota Depok", url: REF_URLS.dpupr_depok },
    petabencana: { label: "PetaBencana.id - Pemantauan Laporan Banjir Realtime Jabodetabek", url: REF_URLS.petabencana },
    dishub_depok: { label: "Dishub Kota Depok - Portal Kamera CCTV ATCS Koridor Depok", url: REF_URLS.dishub_depok },
    osm: { label: "OpenStreetMap Contributors - Peta Vektor Jaringan Jalan & Bangunan", url: REF_URLS.osm },
    epsg32748: { label: "EPSG:32748 - Sistem Proyeksi Metrik WGS 84 / UTM Zone 48S", url: REF_URLS.epsg32748 },
    kci_krl: { label: "KAI Commuter - Layanan KRL Commuter Line Lintas Jakarta Kota - Bogor", url: REF_URLS.kci_krl },
    bptj_biskita: { label: "Kementerian Perhubungan / BPTJ - Layanan Angkutan Massal Biskita Trans Depok", url: REF_URLS.bptj_biskita },
  };

  function resolveAbbrRefKey(token) {
    const t = String(token || "").trim().toUpperCase();
    if (["PELICAN", "APILL", "ATCS", "ALL-RED", "OVERLAP"].includes(t)) return "pm49";
    if (["LOS", "MRLL", "WITHOUT PROJECT", "WITH PROJECT", "BISKITA"].includes(t)) return "pm96";
    if (["RPPJ"].includes(t)) return "pm13_2014";
    if (["PJU"].includes(t)) return "pm47_2023";
    if (["RHK", "YBJ", "CHEVRON GORE", "WATER BARRIER"].includes(t)) return "pm34";
    if (["PDGJ", "SLIP LANE", "FREE LEFT", "ZIPPER MERGE", "TAPER 1:15", "RUMIJA", "U-DITCH", "PARAPET", "DELINEATOR", "FLYOVER", "UNDERPASS", "UP", "FO"].includes(t)) return "pdgj2021";
    if (["SMKK"].includes(t)) return "pupr10_2021";
    if (["NPV", "BCR", "IRR", "EIRR", "PV", "SDR", "VOT", "PD T-19-2005-B"].includes(t)) return "pdt19";
    if (["BOK", "PD T-15-2005-B"].includes(t)) return "pdt15";
    if (["RAB", "AHSP", "O&M", "AC-WC", "AC-BC"].includes(t)) return "pupr8";
    if (["ASB", "SHSB"].includes(t)) return "asbDepok";
    if (["MCA", "DED", "LHR", "DATABASE KAJIAN", "KAK", "APBD", "APBN", "KPBU"].includes(t)) return "pedomanFs2026";
    if (["DPUPR"].includes(t)) return "dpupr_depok";
    if (["GEH"].includes(t)) return "tagM31";
    if (["WIEDEMANN-74", "PTV VISSIM", "VISSIM", "INPX"].includes(t)) return "ptvVissim";
    if (["RTRW", "CBD", "TOD"].includes(t)) return "perda9_2022";
    if (["BMKG"].includes(t)) return "bmkg_depok";
    if (["BNPB", "INARISK"].includes(t)) return "inarisk_bnpb";
    if (["BPBD"].includes(t)) return "bpbd_depok";
    if (["GLOFAS"].includes(t)) return "glofas";
    if (["OSM"].includes(t)) return "osm";
    if (["UTM"].includes(t)) return "epsg32748";
    if (["KRL"].includes(t)) return "kci_krl";
    if (["CCTV", "HLS", "NVR"].includes(t)) return "dishub_depok";
    if (["PKJI", "DJ", "V/C", "SMP", "EMP", "WH", "TLL", "TG", "PA", "VB", "VBD", "VBL", "FVBHS", "FHS", "FUK", "KHS", "PV2", "HEADWAY", "THROUGHPUT", "TC", "SM", "MP", "MPV", "AU", "MPU", "KB", "PED", "PSV", "EEV", "SMV", "4/2-T", "2/2-TT", "2/1-T", "3/1-T", "BKI", "BKA", "BOTTLENECK"].includes(t)) return "pkji2023";
    return null;
  }

  function renderRefLinksHtml(refKeys) {
    const keys = Array.isArray(refKeys)
      ? refKeys
      : String(refKeys || "").split(",").map((s) => s.trim()).filter(Boolean);
    const seen = new Set();
    const items = [];
    for (const k of keys) {
      if (seen.has(k)) continue;
      seen.add(k);
      const ref = typeof k === "object" ? k : REF_CATALOG[k];
      if (!ref) continue;
      const lbl = escapeHtml(ref.label || "");
      if (ref.url) {
        items.push(`<li><a href="${escapeHtml(ref.url)}" target="_blank" rel="noopener noreferrer">${lbl} &#8599;</a></li>`);
      } else {
        items.push(`<li>${lbl}</li>`);
      }
    }
    return items.join("");
  }

  const METRIC_CATALOG = {
    dj: {
      title: "Derajat Kejenuhan Simpang (DJ)",
      awam: "Menunjukkan seberapa penuh kapasitas simpang terpakai. Nilai <= 0,85 berarti simpang masih sehat dan mengalir; di atas 0,85 berarti mulai jenuh, dan di atas 1,00 berarti volume kendaraan sudah melampaui daya tampung simpang.",
      formula: "DJ = Q / C  |  C = J x (WH / S)  |  J = J0 x FHS x FUK x FG x FP x FBKi x FBKa  (batas ideal <= 0,85)",
      ssot: "Diolah dan dianalisa dari Database Kajian, Kinerja APILL 2026 & Proyeksi 20 Tahun; FUK = 1,00 (Kota Besar Depok 2,17 juta jiwa), pertumbuhan majemuk +2,8%/thn.",
      refs: [
        { label: "PKJI 2023 - Pedoman No. 09/P/BM/2023: Modul Kapasitas Simpang APILL Bab 4 (Arus Jenuh, Kapasitas & DJ) & Bab 5", url: REF_URLS.pkji2023 },
        { label: "Permenhub PM No. 96 Tahun 2015: Pedoman Pelaksanaan Kegiatan MRLL", url: REF_URLS.pm96 },
      ],
    },
    tundaan: {
      title: "Tundaan Rata-Rata Simpang (T) & LOS",
      awam: "Rata-rata waktu tunggu (detik) yang dialami setiap kendaraan saat tertahan lampu merah dan melambat di simpang. Semakin kecil detiknya, semakin cepat perjalanan warga.",
      formula: "T = TLL + TG (det/smp)  |  LOS PM 96/2015: A (<=5d), B (>5-15d), C (>15-25d), D (>25-40d), E (>40-60d), F (>60d)",
      ssot: "Diolah dan dianalisa dari Database Kajian, Kinerja APILL 2026 & Proyeksi 20 Tahun (2026-2046 dihitung per pendekat dan diagregasi berbobot arus).",
      refs: [
        { label: "Permenhub PM No. 96 Tahun 2015: Pasal 1 & Lampiran I-II (Kriteria Tingkat Pelayanan / LOS Simpang Bersinyal)", url: REF_URLS.pm96 },
        { label: "PKJI 2023 - Pedoman No. 09/P/BM/2023: Modul Kapasitas Simpang APILL Bab 4 (Tundaan Lalu Lintas TLL & Geometrik TG)", url: REF_URLS.pkji2023 },
      ],
    },
    antrean: {
      title: "Panjang Antrean Pendekat Simpang (PA)",
      awam: "Perkiraan panjang deretan kendaraan (meter) yang berhenti menumpuk di belakang garis henti lampu merah saat jam sibuk.",
      formula: "PA = Nq x 20 / Lebar Efektif Pendekat (m), dengan Nq = jumlah smp antre rata-rata sisa + kedatangan fase merah",
      ssot: "Diolah dan dianalisa dari Database Kajian, Proyeksi 20 Tahun (2026: 159,1 m Alt 0 dibanding 75,6 m Alt 2; 2046: 515,3 m dibanding 218,0 m).",
      refs: [
        { label: "PKJI 2023 - Pedoman No. 09/P/BM/2023: Modul Kapasitas Simpang APILL Bab 4 (Perhitungan Panjang Antrean PA) & Bab 5", url: REF_URLS.pkji2023 },
        { label: "Permenhub PM No. 96 Tahun 2015: Manajemen dan Rekayasa Lalu Lintas", url: REF_URLS.pm96 },
      ],
    },
    merge_vc: {
      title: "Rasio V/C Zona Merge Underpass (INTERAKSI SPACE)",
      awam: "Tingkat kepadatan pada titik pertemuan 2 lajur keluar Underpass Dewi Sartika + 2 lajur Margonda arah Utara yang menyatu menjadi 3 lajur (170,92 m utara simpang).",
      formula: "V/C Merge = Q_merge / C_merge  |  Q_merge 2026 = 2.959,7 smp/jam (1.882,4 UP + 1.077,3 Margonda NB); C_merge = 3.450 (Alt 0) -> 4.350 smp/jam (Alt 2 Taper 60 m)",
      ssot: "Diolah dan dianalisa dari Database Kajian, Kinerja Merge Underpass & Geometri OSM (jarak merge 170,92 m).",
      refs: [
        { label: "PKJI 2023 - Pedoman No. 09/P/BM/2023: Modul Kapasitas Bagian Jalinan & Jalan Perkotaan Bab 4", url: REF_URLS.pkji2023 },
        { label: "PDGJ 2021 - Pedoman No. 13/P/BM/2021: Bab V-VI (Lajur Transisi / Taper 1:15 & Kanalisasi)", url: REF_URLS.pdgj2021 },
        { label: "Damayanto, A. dkk. (2025): Jurnal Teknik UNJANI Vol. 23 No. 2, hlm. 179-187 (Redistribusi Underpass Dewi Sartika)", url: REF_URLS.damayanto },
      ],
    },
    volume_lhr: {
      title: "Volume Lalu Lintas & Proyeksi +20 Tahun (2026-2046)",
      awam: "Banyaknya kendaraan yang melintas setiap jam (kend/jam) maupun satuan setara mobil (smp/jam), diproyeksikan tumbuh +2,8% per tahun selama 20 tahun.",
      formula: "Q_t = Q_2026 x (1 + 0,028)^(t - 2026)  |  SMP = 0,20*SM + 1,00*(MP+AU) + 1,80*(Bus+KB)  |  Faktor Ekspansi 3 Sesi = 2,0507",
      ssot: "Diolah dan dianalisa dari Database Kajian: LHR Simpang 3 = 74.770 kend/hari, Puncak Sore = 5.460 kend/jam (3.232,0 smp/jam) + Underpass 3.180 kend/jam.",
      refs: [
        { label: "Pedoman No. 02/P/BM/2026: Pedoman Studi Kelayakan Proyek Jalan (Survei & 5 Golongan Kendaraan)", url: REF_URLS.pedomanFs2026 },
        { label: "BPS Kota Depok (2025): Kota Depok Dalam Angka (Pertumbuhan Penduduk & Kendaraan)", url: REF_URLS.bpsDepok },
        { label: "Damayanto, A. dkk. (2025): Jurnal Teknik UNJANI Vol. 23 No. 2, hlm. 179-187", url: REF_URLS.damayanto },
      ],
    },
    ruas_vc: {
      title: "Kinerja 6 Segmen Ruas Koridor (V/C & VB)",
      awam: "Perbandingan kepadatan terhadap kapasitas di masing-masing jalan pendekat (Margonda, Kartini, mulut & timur Siliwangi 2/2-TT, Underpass, dan Zona Merge).",
      formula: "C = C0 x FCLJ x FCPA x FCHS x FCUK  (C0 = 1.700/lajur terbagi; 2.800 untuk 2/2-TT)  |  VB = (VBD + VBL) x FVBHS x FVBUK",
      ssot: "Diolah dan dianalisa dari Database Kajian, Kinerja 6 Segmen Ruas 2026 (radius 500 m, FCUK = 1,00).",
      refs: [
        { label: "PKJI 2023 - Pedoman No. 09/P/BM/2023: Modul Kapasitas Jalan Perkotaan Bab 4 (Kapasitas Dasar & Kondisi Ideal)", url: REF_URLS.pkji2023 },
        { label: "Rahmat & Yuliyanti (2025): Jurnal SOSTECH Vol. 5 No. 9, hlm. 3850-3868 (Jl. Siliwangi)", url: REF_URLS.rahmat },
        { label: "Karlina (2024): Studi Kinerja Lalu Lintas Jl. Raya Kartini Depok", url: REF_URLS.karlina },
        { label: "Suardika dkk. (2025): Jurnal PKTJ Vol. 12 No. 1, hlm. 1-11 (Jl. Margonda Raya)", url: REF_URLS.suardika },
      ],
    },
    hambatan_samping: {
      title: "Skor & Kelas Hambatan Samping (KHS)",
      awam: "Ukuran seberapa besar gangguan dari tepi jalan (angkot ngetem, parkir badan jalan, kendaraan keluar-masuk ruko/KPP, dan pejalan kaki) yang menyempitkan lajur efektif.",
      formula: "Skor HS = 0,5*PED + 1,0*PSV + 0,7*EEV + 0,4*SMV (kejadian berbobot per 200 m per jam)  |  Tinggi: 500-899; Sedang: 300-499",
      ssot: "Diolah dan dianalisa dari Database Kajian, Hambatan Samping: Eksisting 724,0 (Tinggi) -> Terkelola Alt 2 = 342,0 (Sedang, turun 52,8%).",
      refs: [
        { label: "PKJI 2023 - Pedoman No. 09/P/BM/2023: Modul Kapasitas Jalan Perkotaan Bab 4 (Kelas Hambatan Samping & Faktor FCHS)", url: REF_URLS.pkji2023 },
        { label: "Panjaitan (2025): Jurnal Green Construction Vol. 3 No. 2, hlm. 1-14 (Hambatan Samping Koridor Perkotaan)", url: REF_URLS.panjaitan },
      ],
    },
    ekonomi_npv: {
      title: "Net Present Value (NPV) Horizon 20 Tahun",
      awam: "Selisih bersih manfaat ekonomi yang dinikmati masyarakat (hemat waktu, BBM, & keselamatan) setelah dikurangi seluruh biaya pembangunan dan perawatan selama 20 tahun. Positif (> Rp0) berarti menguntungkan.",
      formula: "NPV = Sum_{t=0..20} [ (Manfaat_t - Biaya_t) / (1 + SDR)^t ]  |  SDR = 10%/thn; Layak jika NPV > 0",
      ssot: "Diolah dan dianalisa dari Database Kajian, Kelayakan Ekonomi (2026-2046): Alt 2 PV Manfaat Rp23,11 M - PV Biaya Rp7,94 M = NPV Rp15,18 M; VOT dari UMK Depok 2026 Rp5.522.662/bln.",
      refs: [
        { label: "Pd T-19-2005-B: Studi Kelayakan Proyek Jalan & Jembatan (Suku Bunga Diskonto SDR 10% & Evaluasi NPV/BCR/EIRR)", url: REF_URLS.pdt19 },
        { label: "Pedoman No. 02/P/BM/2026: Pedoman Studi Kelayakan Proyek Jalan (Kajian Ekonomi & Finansial)", url: REF_URLS.pedomanFs2026 },
        { label: "Pd T-15-2005-B: Perhitungan Biaya Operasi Kendaraan (BOK) Bab 4", url: REF_URLS.pdt15 },
        { label: "SK Gubernur Jawa Barat UMK Kota Depok 2026 & Permen PUPR No. 8 Tahun 2023 (AHSP)", url: REF_URLS.umkDepok },
      ],
    },
    ekonomi_bcr: {
      title: "Benefit-Cost Ratio (BCR) & IRR (20 Tahun)",
      awam: "Perbandingan setiap Rp1 biaya yang dikeluarkan terhadap nilai manfaat ekonomi yang kembali ke masyarakat. BCR 2,91 berarti tiap Rp1 anggaran APBD menghasilkan Rp2,91 manfaat ekonomi.",
      formula: "BCR = PV Manfaat / PV Biaya (Layak > 1,0)  |  IRR = r saat NPV(r) = 0 (Layak > SDR 10%)",
      ssot: "Diolah dan dianalisa dari Database Kajian, Kelayakan Ekonomi: Alt 2 BCR = 2,91, IRR = 24,5% (Alt 1: 3,03 / 27,5%; Alt 3: 0,46 / 3,0%; Alt 4: 0,10 / <0%).",
      refs: [
        { label: "Pd T-19-2005-B: Evaluasi Kelayakan Ekonomi (Kriteria BCR > 1,0 & EIRR > SDR 10%)", url: REF_URLS.pdt19 },
        { label: "Pedoman No. 02/P/BM/2026: Pedoman Studi Kelayakan Proyek Jalan (Kajian Ekonomi & Finansial)", url: REF_URLS.pedomanFs2026 },
      ],
    },
    sensitivitas: {
      title: "Uji Sensitivitas 6 Skenario Ketidakpastian",
      awam: "Uji ketahanan proyek jika di masa depan biaya konstruksi membengkak (+15% hingga +25%) atau manfaat lalu lintas turun (-15% hingga -25%). Alt 2 tetap layak di seluruh 6 skenario (BCR terendah 2,15).",
      formula: "Evaluasi ulang NPV, BCR, & IRR pada 6 skenario: Dasar, Biaya +15%/+25%, Manfaat -15%/-25%, & Kombinasi Pesimis (Biaya +15% & Manfaat -15%)",
      ssot: "Diolah dan dianalisa dari Database Kajian, Uji Sensitivitas 6 skenario Alt 2 (6/6 LAYAK, min BCR 2,15).",
      refs: [
        { label: "Pd T-19-2005-B: Bagian Analisis Kepekaan (Sensitivity Analysis)", url: REF_URLS.pdt19 },
        { label: "Pedoman No. 02/P/BM/2026: Bagian Analisis Risiko & Ketidakpastian Proyek Jalan", url: REF_URLS.pedomanFs2026 },
      ],
    },
    rab_investasi: {
      title: "Estimasi Investasi Awal (RAB 13 Komponen)",
      awam: "Perkiraan total dana pembangunan awal termasuk pekerjaan fisik jalan/drainase/ATCS, biaya desain-supervisi-kontingensi (10%), PPN (11%), dan pengadaan lahan bila ada.",
      formula: "Investasi = Biaya Fisik (13 Item) + DED/Supervisi/Kontingensi (10%) + PPN (11%) + Lahan CBD (Rp18,5 juta/m2 khusus Alt 3-4); O&M = 2,5%/thn fisik non-lahan",
      ssot: "Diolah dan dianalisa dari Database Kajian, RAB 13 Komponen: Alt 1 Rp1,61 M; Alt 2 Rp6,75 M (0 m2 lahan); Alt 3 Rp52,12 M (2.200 m2); Alt 4 Rp252,54 M (900 m2).",
      refs: [
        { label: "Permen PUPR No. 8 Tahun 2023 tentang Pedoman Penyusunan Perkiraan Biaya Pekerjaan Konstruksi (AHSP)", url: REF_URLS.pupr8 },
        { label: "SE Dirjen Bina Konstruksi No. 47/SE/Dk/2026 & SE Dirjen Bina Marga No. 07/SE/Db/2025", url: REF_URLS.se47 },
        { label: "Peraturan LKPP No. 3 Tahun 2026 tentang Pengadaan Barang/Jasa", url: REF_URLS.lkpp3 },
        { label: "Perwali Kota Depok No. 25 Tahun 2025 (Analisis Standar Belanja TA 2026)", url: REF_URLS.asbDepok },
      ],
    },
    mca_skor: {
      title: "Skor Evaluasi Multi-Kriteria (MCA 7 Kriteria)",
      awam: "Nilai gabungan menyeluruh (skala 1-5) yang menimbang bukan hanya kemacetan, tetapi juga keselamatan, ekonomi APBD, ruang tanpa gusuran, banjir Kali Baru, dan kemudahan bangun.",
      formula: "Skor MCA = Sum(Bobot_i x Nilai_i): Lalu Lintas 25%, Keselamatan 20%, Ekonomi/APBD 20%, Geometrik 15%, Sosial/Lahan 10%, Drainase/Bencana 5%, Pelaksanaan 5%",
      ssot: "Diolah dan dianalisa dari Database Kajian, Evaluasi MCA 7 Kriteria: Alt 2 = 4,58 (#1 Rekomendasi), Alt 1 = 3,60, Alt 3 = 3,50, Alt 4 = 3,10.",
      refs: [
        { label: "Pedoman No. 02/P/BM/2026: Kajian Teknis & Penerapan Analisis Multikriteria (MCA) Pemilihan Alternatif", url: REF_URLS.pedomanFs2026 },
        { label: "PDGJ 2021 - Pedoman No. 13/P/BM/2021: Pertimbangan Geometrik, Keselamatan & Drainase", url: REF_URLS.pdgj2021 },
      ],
    },
    vissim_geh: {
      title: "Kalibrasi Mikrosimulasi 3D & PTV VISSIM (GEH < 5)",
      awam: "Standar pengujian internasional agar pergerakan kendaraan di simulasi komputer cocok dengan kondisi nyata lapangan sebelum desain dibangun.",
      formula: "GEH = sqrt( 2 x (M - C)^2 / (M + C) ) < 5,0 (>=85% titik)  |  Wiedemann-74: ax = 2,0 m; bx_add = 2,0; bx_mult = 3,0; 5 random seed",
      ssot: "Diolah dan dianalisa dari Database Kajian & paket unduhan .inpx/.ZIP WebApp 3D (warm-up 600d, evaluasi 3.600d).",
      refs: [
        { label: "UK DfT TAG Unit M3.1 (DMRB): Highway Assignment Modelling - Kriteria Kalibrasi Volume GEH < 5 (>=85% titik)", url: REF_URLS.tagM31 },
        { label: "PTV Group - PTV VISSIM Reference: Parameter Car-Following Perkotaan Wiedemann-74 (ax, bx_add, bx_mult)", url: REF_URLS.ptvVissim },
      ],
    },
    pelican_apill: {
      title: "Pengaturan APILL Overlap 95d & Proteksi Pelican 5d",
      awam: "Lampu merah pintar yang membolehkan arah Utara dan Selatan Lurus jalan bersamaan tanpa tabrakan, lalu memberi jeda 5 detik semua arah merah agar pejalan kaki menyeberang dengan 100% aman.",
      formula: "Alt 2: S = 95d (F1 Utara+Sel.Lurus 35d, F2 Sel.Penuh 15d, F3 Timur 25d, Lost 15d, Pelican All-Red 5d)  |  Kriteria Pelican: PV^2 > 1,7x10^9",
      ssot: "Diolah dan dianalisa dari Database Kajian: Alt 0 (115d), Alt 2 (95d Overlap + Pelican 5d), Alt 4 (75d) + Pelican Midblock 48d di INTERAKSI SPACE.",
      refs: [
        { label: "Permenhub PM No. 49 Tahun 2014: Ketentuan APILL Lampu 3 Warna & Lampu 2 Warna Pejalan Kaki (Pelican)", url: REF_URLS.pm49 },
        { label: "Permenhub PM No. 34 Tahun 2014 jo. PM No. 67 Tahun 2018: Standar Marka Melintang, Zebra Cross & Chevron", url: REF_URLS.pm34 },
      ],
    },
    telemetri_live: {
      title: "Telemetri Real-Time Mikrosimulasi 3D",
      awam: "Pengukuran langsung dari pergerakan tiap kendaraan 3D di layar saat ini (jumlah kendaraan aktif, keluaran arus, kecepatan rata-rata, waktu tunggu, dan panjang antrean).",
      formula: "Throughput = (Kend_Keluar / Waktu_Simulasi) x 3600  |  Kecepatan = Rerata(v_i) x 3,6 km/j  |  Model Car-Following IDM / Wiedemann-74",
      ssot: "Disuplai langsung oleh profil arus 24 jam & matriks belok Database Kajian dengan faktor pertumbuhan 20 tahun (+2,8%/thn) dan pre-warm steady-state instan.",
      refs: [
        { label: "PKJI 2023 - Pedoman No. 09/P/BM/2023: Evaluasi Kinerja Simpang & Ruas Perkotaan", url: REF_URLS.pkji2023 },
        { label: "Permenhub PM No. 96 Tahun 2015: Klasifikasi Tingkat Pelayanan (LOS A-F)", url: REF_URLS.pm96 },
        { label: "PTV Group - PTV VISSIM (Wiedemann-74): Parameter Akselerasi, Jarak Aman & Penyeberangan Bebas Konflik", url: REF_URLS.ptvVissim },
      ],
    },
    tc_7hari_method: {
      title: "Metodologi Pola Kemacetan & Estimasi Volume 5 Golongan",
      awam: "Bagian pola kemacetan & kecepatan bersumber dari Observasi Typical Traffic & Direction (9 Des 2026) pada koridor Margonda-Siliwangi-Kartini & Underpass Dewi Sartika. Bagian profil volume 5 golongan (7 hari x 3 sesi, 63 slot) diturunkan dari Analisis Database Kajian yang terekonsiliasi presisi.",
      formula: "Q(hari,jam) = Q_Basis(jam) x f_Profil(hari,sesi) dengan mean_7hari(f_Profil) = 1,000  |  SMP = 0,20*SM + 1,00*MP + 1,00*AU + 1,80*Bus + 1,80*KB  |  CI = VB / V_aktual",
      ssot: "Analisis Database Kajian: LHR Simpang 3 = 74.770 kend/hari (deviasi 7 hari -0,004%); Puncak 17:00 = 5.460 kend/j + Underpass 3.180 kend/j = 8.640 kend/j.",
      refs: [
        { label: "Pedoman No. 02/P/BM/2026: Pedoman Studi Kelayakan Proyek Jalan (Profil Lalu Lintas 7 Hari & 5 Golongan)", url: REF_URLS.pedomanFs2026 },
        { label: "PKJI 2023 - Pedoman No. 09/P/BM/2023: Ekuivalen Mobil Penumpang (EMP) & Kecepatan Arus Bebas", url: REF_URLS.pkji2023 },
        { label: "Permenhub PM No. 96 Tahun 2015: Pedoman Pelaksanaan Kegiatan Manajemen & Rekayasa Lalu Lintas", url: REF_URLS.pm96 },
        { label: "Karlina (2024) JGU & Suardika dkk. (2025) PKTJ: Evaluasi Empiris Simpang & Ruas Koridor Depok", url: REF_URLS.karlina },
      ],
    },
    tc_7hari_lhr: {
      title: "Ekspansi 3 Sesi Jam Sibuk (9 Jam) ke LHR 24 Jam",
      awam: "Perkiraan total volume kendaraan harian 24 jam yang diturunkan dari penjumlahan 3 sesi puncak (Pagi 06-09, Siang 11-14, Sore 16-19 WIB) menggunakan faktor ekspansi terkalibrasi Database Kajian.",
      formula: "LHR_24J = Total_9J x 1,81393  |  Faktor Ekspansi 8J = 2,0507  |  Acuan Simpang 3 Sebidang = 74.770 kend/hari (44.263,6 smp/hari)",
      ssot: "Analisis Database Kajian: Total 9 jam = 41.220 kend (24.400,8 smp) -> LHR 24 jam = 74.770 kend/hari (deviasi rekonsiliasi 7 hari -0,004%).",
      refs: [
        { label: "Pedoman No. 02/P/BM/2026: Metode Ekspansi Volume Jam Sibuk ke LHR 24 Jam", url: REF_URLS.pedomanFs2026 },
        { label: "PKJI 2023 - Pedoman No. 09/P/BM/2023: Konversi Satuan Mobil Penumpang (SMP)", url: REF_URLS.pkji2023 },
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
      const refLis = (meta.refs || [])
        .map((r) => {
          if (typeof r === "string") return `<li>${escapeHtml(r)}</li>`;
          const labelHtml = escapeHtml(r.label || "");
          if (r.url) {
            return `<li><a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${labelHtml} &#8599;</a></li>`;
          }
          return `<li>${labelHtml}</li>`;
        })
        .join("");
      const ctxHtml = ctxNote ? `<div class="mt-ctx">${escapeHtml(ctxNote)}</div>` : "";
      return `
        ${ctxHtml}
        <div class="mt-block">
          <span class="mt-lbl">1. Penjelasan Ringkas</span>
          <p>${escapeHtml(meta.awam)}</p>
        </div>
        <div class="mt-block">
          <span class="mt-lbl">2. Metode &amp; Rumus Perhitungan</span>
          <p class="mt-formula">${escapeHtml(meta.formula)}</p>
        </div>
        <div class="mt-block">
          <span class="mt-lbl">3. Database Kajian (Hasil Analisis Berbagai Sumber)</span>
          <p>${escapeHtml(meta.ssot)}</p>
        </div>
        <div class="mt-block">
          <span class="mt-lbl">4. Rujukan Resmi (Daftar Pustaka)</span>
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
        const multiKeys = Array.isArray(entry.refKeys) ? entry.refKeys : null;
        const singleKey = !multiKeys ? (entry.refKey || resolveAbbrRefKey(triggerEl.dataset.abbr)) : null;
        const refsHtml = multiKeys
          ? renderRefLinksHtml(multiKeys)
          : (singleKey && REF_CATALOG[singleKey] ? renderRefLinksHtml([singleKey]) : "");
        tipEl.classList.toggle("is-metric-rich", Boolean(multiKeys && multiKeys.length > 2));
        tipTitle.textContent = `${triggerEl.dataset.abbr} - ${entry.full}`;
        const refFoot = refsHtml
          ? `<div class="mt-block mt-abbr-ref"><span class="mt-lbl">${multiKeys ? "Tautan Sumber Terverifikasi" : "Rujukan Resmi"}</span><ul class="mt-refs">${refsHtml}</ul></div>`
          : "";
        tipBody.innerHTML = `<p class="tip-justify">${escapeHtml(entry.desc)}</p>${refFoot}`;
      } else {
        const refKeys = triggerEl.dataset.tipRefs || "";
        const refHtml = refKeys ? renderRefLinksHtml(refKeys) : "";
        tipEl.classList.toggle("is-metric-rich", Boolean(refHtml));
        tipTitle.textContent = triggerEl.dataset.tipTitle || "Informasi";
        const rawTip = String(triggerEl.dataset.tip || "");
        const tipHtml = rawTip.includes("\n")
          ? `<div class="tip-lines">${rawTip.split("\n").filter(Boolean).map((ln) => `<p class="tip-justify">${escapeHtml(ln)}</p>`).join("")}</div>`
          : `<p class="tip-justify">${escapeHtml(rawTip)}</p>`;
        if (refHtml) {
          tipBody.innerHTML = `
            <div class="mt-block">
              <span class="mt-lbl">Penjelasan</span>
              ${tipHtml}
            </div>
            <div class="mt-block">
              <span class="mt-lbl">Rujukan Resmi (Daftar Pustaka)</span>
              <ul class="mt-refs">${refHtml}</ul>
            </div>
          `;
        } else {
          tipBody.innerHTML = tipHtml;
        }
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

    const matchTrigger = (el) => el?.closest?.(".info-btn, abbr.abbr-term, .metric-tip, .status-tip");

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
      } else if (!e.target?.closest?.("#appTooltip") && !e.target?.closest?.("abbr.abbr-term") && !e.target?.closest?.(".metric-tip") && !e.target?.closest?.(".status-tip")) {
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
      refs: REF_CATALOG,
      renderRefLinksHtml,
      decorate: decorateAbbreviations,
      showMetricFor: showFor,
      hideTooltip: hideImmediate,
    };
  }

  const TOUR_STEPS = [
    {
      target: "#tourTargetHeader",
      title: "Selamat Datang di Mikrosimulasi Lalu Lintas 3D",
      body: "Visualisasi interaktif Bidang Bina Marga DPUPR Kota Depok untuk Simpang 3 Jl. Margonda Raya - Jl. Siliwangi beserta interaksi Underpass Dewi Sartika, titik merge INTERAKSI SPACE, Kali Baru, rel ganda KRL, kebencanaan, dan CCTV Dishub Depok.",
    },
    {
      target: "#tourTargetToolbar",
      title: "Skenario Alt 0-4, Tahun 2026-2046 & Mode Malam Realistis",
      body: "Bandingkan 5 skenario (Alt 0 Eksisting, Alt 1 MRLL, Alt 2 Rekomendasi 2026-2036, Alt 3 Pelebaran Siliwangi, hingga Alt 4 Flyover 550m Roadmap >2036) lengkap proyeksi +20 Tahun (2026-2046), kepadatan instan (steady-state), serta pencahayaan malam (lampu jalan, sorot kendaraan, gedung, dan kereta).",
    },
    {
      target: "#scenarioSpotlightCard",
      title: "Panel Ringkasan Dinamis & Titik Intervensi",
      body: "Kartu kiri atas merangkum kondisi aktual koridor, penanganan skenario aktif, serta perbandingan kinerja terhadap kondisi eksisting (Alt 0). Arahkan kursor pada angka bergaris bawah untuk melihat rumus & rujukan resminya.",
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
      body: "Pantau kendaraan aktif, throughput, kecepatan, tundaan, antrean Simpang 3, antrean titik merge Underpass, dan Tingkat Pelayanan (LOS). Arahkan kursor pada setiap angka untuk melihat penjelasan ringkas, rumus PKJI 2023, dan halaman rujukan resminya.",
    },
    {
      target: "#btnDashboard",
      title: "Mini Dashboard Analitik 6 Tab (Dinamis Database Kajian)",
      body: "Buka Mini Dashboard untuk memeriksa kinerja APILL & Merge, proyeksi 20 tahun (2026-2046), 6 ruas & hambatan samping, ekonomi 20 tahun & 6 uji sensitivitas, serta MCA & spesifikasi PTV VISSIM.",
    },
    {
      target: "#btnVissimExport",
      title: "Menu Download (Data CSV, PTV VISSIM, atau Keduanya)",
      body: "Unduh Data CSV (telemetri simulasi live, profil arus 24 jam, matriks belok, ringkasan 20 tahun), paket siap-buka PTV VISSIM (.inpx XML + JSON + panduan), atau keduanya sekaligus dalam satu berkas ZIP.",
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
        try {
          target.scrollIntoView({ block: "nearest", behavior: "instant" });
        } catch (e) {
          target.scrollIntoView({ block: "nearest" });
        }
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
      decorateAbbreviations(bodyEl);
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
