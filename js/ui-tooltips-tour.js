/* ==========================================================================
   js/ui-tooltips-tour.js — KAJIAN_1 (Simpang Margonda - Siliwangi)
   Tooltip (i) WCAG 1.4.13 + Panduan Tur Interaktif 9 Langkah
   ========================================================================== */
(() => {
  "use strict";

  window.SIM3D = window.SIM3D || {};

  /* ------------------------------------------------------------------------
     Authoritative Indonesian Transportation Glossary (65+ Official Terms)
     Auto-decorates abbreviations with <abbr class="abbr-term"> + Hover Popover!
     ------------------------------------------------------------------------ */
  const ABBR_GLOSSARY = {
    "APILL": { full: "Alat Pemberi Isyarat Lalu Lintas", desc: "Lampu pengatur lalu lintas bersinyal pada simpang jalan mengacu Permenhub PM 49/2014." },
    "ATCS": { full: "Area Traffic Control System", desc: "Sistem pengendalian lampu lalu lintas terpadu & adaptif berbasis detektor arus dan pusat kendali Dishub." },
    "PKJI": { full: "Pedoman Kapasitas Jalan Indonesia", desc: "Pedoman resmi Bina Marga (09/P/BM/2023) untuk menghitung kapasitas, DJ, dan tundaan jalan/simpang." },
    "PDGJ": { full: "Pedoman Desain Geometrik Jalan", desc: "Pedoman teknis Bina Marga (13/P/BM/2021) mengenai lebar lajur, median, tikungan, dan kanalisasi simpang." },
    "DJ": { full: "Derajat Kejenuhan", desc: "Rasio arus lalu lintas terhadap kapasitas (Q/C) pada simpang APILL menurut PKJI 2023; batas ideal desain ≤ 0,85." },
    "LOS": { full: "Level of Service (Tingkat Pelayanan)", desc: "Klasifikasi mutu pelayanan jalan/simpang dari A (sangat lancar) hingga F (macet parah) sesuai PM 96/2015." },
    "V/C": { full: "Volume-to-Capacity Ratio", desc: "Perbandingan volume lalu lintas terhadap kapasitas ruas atau zona penyatuan (merge); ambang ideal ≤ 0,85." },
    "SMP": { full: "Satuan Mobil Penumpang", desc: "Satuan arus lalu lintas terkonversi agar berbagai golongan kendaraan dapat dijumlahkan secara ekuivalen." },
    "smp": { full: "Satuan Mobil Penumpang", desc: "Satuan arus lalu lintas terkonversi (ekuivalen mobil penumpang) sesuai PKJI 2023." },
    "EMP": { full: "Ekuivalen Mobil Penumpang", desc: "Faktor konversi kendaraan ke SMP menurut PKJI 2023 (SM = 0,20; MP/AU = 1,00; Bus/KB = 1,80)." },
    "WH": { full: "Waktu Hijau", desc: "Durasi fase lampu hijau efektif pada satu pendekat simpang APILL dalam satuan detik." },
    "TLL": { full: "Tundaan Lalu Lintas", desc: "Waktu tunda akibat interaksi arus kendaraan dan fase merah APILL (detik/smp)." },
    "TG": { full: "Tundaan Geometrik", desc: "Waktu tunda akibat perlambatan dan percepatan kendaraan saat membelok atau melintasi simpang." },
    "VB": { full: "Kecepatan Arus Bebas", desc: "Kecepatan rata-rata kendaraan pada kondisi arus sangat lengang (km/jam) menurut PKJI 2023." },
    "VBD": { full: "Kecepatan Arus Bebas Dasar", desc: "Nilai awal kecepatan arus bebas ruas perkotaan sebelum koreksi lebar lajur dan hambatan samping." },
    "VBL": { full: "Koreksi Lebar Lajur terhadap VB", desc: "Penyesuaian kecepatan arus bebas berdasarkan lebar jalur lalu lintas efektif." },
    "FVBHS": { full: "Faktor Koreksi Hambatan Samping (VB)", desc: "Faktor reduksi kecepatan bebas akibat aktivitas tepi jalan (parkir, pejalan kaki, akses keluar-masuk)." },
    "FHS": { full: "Faktor Koreksi Hambatan Samping", desc: "Faktor penyesuaian arus jenuh simpang terhadap kelas hambatan samping koridor." },
    "FUK": { full: "Faktor Ukuran Kota", desc: "Faktor koreksi kapasitas menurut jumlah penduduk; Kota Depok (2,17 juta jiwa) bernilai 1,00." },
    "KHS": { full: "Kelas Hambatan Samping", desc: "Kategori intensitas gangguan tepi jalan: Rendah, Sedang, Tinggi, atau Sangat Tinggi." },
    "PV2": { full: "Indeks Pejalan Kaki × Kuadrat Arus Kendaraan", desc: "Kriteria penentuan fasilitas penyeberangan; nilai PV² > 1,7×10⁹ mensyaratkan fase lampu pejalan kaki (Pelican)." },
    "Rumija": { full: "Ruang Milik Jalan", desc: "Lahan koridor jalan milik pemerintah (0 m² pembebasan lahan baru bila pekerjaan berada di dalam Rumija)." },
    "RHK": { full: "Ruang Henti Khusus (Sepeda Motor)", desc: "Kotak merah di depan garis henti mobil agar sepeda motor tertib menumpuk di depan saat lampu merah." },
    "MRLL": { full: "Manajemen dan Rekayasa Lalu Lintas", desc: "Penataan operasi lalu lintas (rambu, marka, larangan parkir 25 m, optimasi fase APILL) tanpa konstruksi berat." },
    "RPPJ": { full: "Rambu Pendahulu Petunjuk Jurusan", desc: "Papan rambu penunjuk arah lajur lurus/belok agar pengemudi memilih lajur lebih awal." },
    "PJU": { full: "Penerangan Jalan Umum", desc: "Lampu penerangan koridor jalan berbasis LED sesuai Permenhub PM 47/2023." },
    "4/2-T": { full: "4 Lajur 2 Arah Terbagi (Bermedian)", desc: "Tipe jalan perkotaan dengan 2 lajur per arah yang dipisahkan median fisik." },
    "2/2-TT": { full: "2 Lajur 2 Arah Tak Terbagi", desc: "Tipe jalan 1 lajur per arah tanpa median fisik (seperti Jl. Siliwangi segmen timur >150 m)." },
    "2/1-T": { full: "2 Lajur 1 Arah Terbatas", desc: "Jalur satu arah selebar 2 lajur bermotor (seperti Underpass Dewi Sartika)." },
    "3/1-T": { full: "3 Lajur 1 Arah Terbagi", desc: "Segmen satu arah 3 lajur bermedian pasca penyatuan (merge) Jl. Margonda Raya utara." },
    "BKi": { full: "Belok Kiri", desc: "Pergerakan belok ke arah kiri pada kaki simpang (termasuk jalur slip lane belok kiri langsung)." },
    "BKa": { full: "Belok Kanan", desc: "Pergerakan belok ke arah kanan yang memerlukan proteksi fase sinyal APILL." },
    "UP": { full: "Underpass (Lintas Bawah)", desc: "Underpass Dewi Sartika 1-arah (2 lajur bermotor) melintas di bawah rel ganda KRL menuju Jl. Margonda." },
    "FO": { full: "Flyover (Jalan Layang)", desc: "Alternatif jalan layang 550 m (4/2-T, elevasi +6,8 m) sebagai roadmap jangka panjang >2036." },
    "SM": { full: "Sepeda Motor", desc: "Golongan kendaraan roda dua (EMP = 0,20 smp pada simpang bersinyal PKJI 2023)." },
    "MP": { full: "Mobil Penumpang / Pribadi (MPV/Sedan)", desc: "Golongan kendaraan penumpang pribadi (EMP = 1,00 smp)." },
    "MPV": { full: "Multi-Purpose Vehicle (Mobil Keluarga)", desc: "Jenis mobil penumpang pribadi yang dominan di koridor arteri perkotaan Depok." },
    "AU": { full: "Angkutan Umum / Angkot", desc: "Angkutan kota / mobil penumpang umum (EMP = 1,00 smp)." },
    "MPU": { full: "Mobil Penumpang Umum", desc: "Istilah baku regulasi untuk angkutan umum mikro/angkot berkapasitas kecil." },
    "KB": { full: "Kendaraan Berat (Truk / Bus Besar)", desc: "Golongan truk dan kendaraan angkutan berat (EMP = 1,80 smp)." },
    "KRL": { full: "Kereta Rel Listrik (Commuter Line)", desc: "Kereta api komuter lintas Jakarta Kota–Bogor yang melintas di atas terowongan Underpass Dewi Sartika." },
    "LHR": { full: "Lalu Lintas Harian Rata-Rata", desc: "Total volume kendaraan yang melintasi suatu simpul atau ruas jalan dalam 24 jam (kend/hari)." },
    "TC": { full: "Traffic Counting (Pencacahan Lalu Lintas)", desc: "Pengukuran volume dan komposisi kendaraan per interval 15 menit (survei manual atau CV/YOLO)." },
    "PED": { full: "Pedestrian (Pejalan Kaki)", desc: "Komponen hambatan samping berupa pejalan kaki yang berjalan di tepi jalan atau menyeberang (bobot 0,5)." },
    "PSV": { full: "Parking / Stopping Vehicles", desc: "Komponen hambatan samping akibat kendaraan parkir atau berhenti/ngetem di badan jalan (bobot 1,0)." },
    "EEV": { full: "Entry / Exit Vehicles", desc: "Komponen hambatan samping akibat kendaraan keluar-masuk akses ruko, perkantoran, atau gang (bobot 0,7)." },
    "SMV": { full: "Slow Moving Vehicles", desc: "Komponen hambatan samping berupa kendaraan lambat atau tak bermotor di tepi jalan (bobot 0,4)." },
    "SSOT": { full: "Single Source of Truth", desc: "Satu basis data terpadu dari Model Excel teraudit sehingga angka laporan, grafik, dan WebApp 100% sinkron." },
    "NPV": { full: "Net Present Value (Nilai Kini Bersih)", desc: "Selisih nilai sekarang manfaat ekonomi dikurangi nilai sekarang biaya pada SDR 10%; layak jika NPV > 0." },
    "BCR": { full: "Benefit-Cost Ratio (Rasio Manfaat-Biaya)", desc: "Perbandingan PV Manfaat terhadap PV Biaya (Pd T-19-2005-B); layak ekonomi jika BCR > 1,0." },
    "IRR": { full: "Internal Rate of Return", desc: "Tingkat pengembalian ekonomi internal proyek (%); layak ekonomi jika melampaui SDR 10%." },
    "PV": { full: "Present Value (Nilai Sekarang)", desc: "Nilai biaya atau manfaat arus kas masa depan yang didiskontokan ke tahun dasar 2026." },
    "SDR": { full: "Social Discount Rate", desc: "Tingkat diskonto sosial sebesar 10%/tahun sesuai pedoman kelayakan ekonomi jalan Pd T-19-2005-B." },
    "MCA": { full: "Multi-Criteria Analysis (Evaluasi Multikriteria)", desc: "Penilaian bobot terpadu 7 kriteria KAK (lalu lintas, keselamatan, ekonomi, geometrik, sosial, kebencanaan, pelaksanaan)." },
    "RAB": { full: "Rencana Anggaran Biaya", desc: "Perkiraan biaya investasi konstruksi, peralatan ATCS, marka/rambu, utilitas, dan O&M per alternatif." },
    "O&M": { full: "Operasi dan Pemeliharaan", desc: "Biaya operasional dan pemeliharaan rutin tahunan (2,5% nilai fisik non-lahan)." },
    "DED": { full: "Detail Engineering Design", desc: "Perencanaan teknis rinci gambar kerja dan spesifikasi teknis pasca studi kelayakan." },
    "VOT": { full: "Value of Time (Nilai Waktu Perjalanan)", desc: "Nilai ekonomi waktu pengguna jalan (Rp/kend-jam) yang diturunkan dari UMK Depok 2026." },
    "BOK": { full: "Biaya Operasional Kendaraan", desc: "Biaya BBM, ban, oli, dan perawatan kendaraan yang dihemat akibat penurunan tundaan berhenti." },
    "CBD": { full: "Central Business District", desc: "Kawasan pusat perdagangan dan jasa padat bernilai lahan tinggi sepanjang Jl. Margonda–Siliwangi." },
    "APBD": { full: "Anggaran Pendapatan dan Belanja Daerah", desc: "Sumber pendanaan daerah Pemerintah Kota Depok untuk proyek jangka menengah yang efisien." },
    "APBN": { full: "Anggaran Pendapatan dan Belanja Negara", desc: "Pendanaan pemerintah pusat (Kementerian PU) untuk infrastruktur berskala besar seperti Flyover." },
    "KPBU": { full: "Kerjasama Pemerintah dan Badan Usaha", desc: "Skema pembiayaan kolaboratif pemerintah-swasta untuk proyek strategis jangka panjang >2036." },
    "OSM": { full: "OpenStreetMap", desc: "Basis data peta vektor geospasial terbuka (jaringan jalan, rel KRL, sungai, dan tapak bangunan nyata)." },
    "UTM": { full: "Universal Transverse Mercator", desc: "Sistem proyeksi koordinat metrik (EPSG:32748 / Zona 48S) untuk akurasi jarak 1:1 dalam meter." },
    "GEH": { full: "Geoffrey E. Havers Statistic", desc: "Uji statistik kalibrasi volume model mikrosimulasi terhadap data lapangan; target validasi GEH < 5,0." },
    "YOLO": { full: "You Only Look Once (Computer Vision)", desc: "Algoritma deteksi objek berbasis AI untuk pencacahan otomatis 5 golongan kendaraan dari video CCTV." },
    "CSV": { full: "Comma-Separated Values", desc: "Format berkas tabel teks standar untuk ekspor telemetri dan impor data Traffic Counting." },
    "JSON": { full: "JavaScript Object Notation", desc: "Format pertukaran data terstruktur untuk sinkronisasi otomatis SSOT dan geometri 3D." },
    "INPX": { full: "PTV VISSIM Network File (.inpx)", desc: "Berkas jaringan XML resmi yang dapat dibuka langsung di perangkat lunak PTV VISSIM." },
    "VISSIM": { full: "PTV VISSIM (Verkehr In Städten - SIMulationsmodell)", desc: "Perangkat lunak standar internasional mikrosimulasi lalu lintas berbasis model Wiedemann-74." },
    "FPS": { full: "Frames Per Second", desc: "Jumlah bingkai grafis 3D yang dirender per detik pada layar simulasi." },
    "DPUPR": { full: "Dinas Pekerjaan Umum dan Penataan Ruang", desc: "Instansi pemberi tugas Pemerintah Kota Depok (Bidang Bina Marga)." },
    "KPP": { full: "Kantor Pelayanan Pajak", desc: "KPP Pratama Depok Sawangan yang berada di sisi selatan mulut Jl. Siliwangi." },
    "KAK": { full: "Kerangka Acuan Kerja", desc: "Dokumen resmi lingkup pekerjaan Studi Kelayakan Simpang Jl. Margonda Raya - Jl. Siliwangi (6 Okt 2026)." },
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
        if (p.closest("abbr, code, select, svg, .info-btn, .hotspot-num, .sc-chip-num, #appTooltip, #hotspotHovercard")) {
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

  function initTooltips() {
    const tipEl = document.getElementById("appTooltip");
    const tipTitle = document.getElementById("appTooltipTitle");
    const tipBody = document.getElementById("appTooltipBody");
    if (!tipEl) return;

    const hasNativePopover = typeof tipEl.showPopover === "function";
    let activeTrigger = null;
    let hideTimer = null;

    function showFor(triggerEl) {
      if (!triggerEl) return;
      clearTimeout(hideTimer);
      activeTrigger = triggerEl;
      if (triggerEl.dataset.abbr && ABBR_GLOSSARY[triggerEl.dataset.abbr]) {
        const entry = ABBR_GLOSSARY[triggerEl.dataset.abbr];
        tipTitle.textContent = `${triggerEl.dataset.abbr} — ${entry.full}`;
        tipBody.textContent = entry.desc;
      } else {
        tipTitle.textContent = triggerEl.dataset.tipTitle || "Informasi";
        tipBody.textContent = triggerEl.dataset.tip || "";
      }

      if (hasNativePopover) {
        try { tipEl.showPopover(); } catch (e) { tipEl.style.display = "block"; }
      } else {
        tipEl.classList.add(":popover-open");
        tipEl.style.display = "block";
      }

      const rect = triggerEl.getBoundingClientRect();
      const tw = tipEl.offsetWidth || 295;
      const th = tipEl.offsetHeight || 98;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const gap = 10;

      let left = rect.left + rect.width / 2 - tw / 2;
      left = Math.max(12, Math.min(vw - tw - 12, left));
      let top = rect.bottom + gap;
      if (top + th > vh - 12) top = rect.top - th - gap;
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
      hideTimer = setTimeout(hideImmediate, 180);
    }

    const matchTrigger = (el) => el?.closest?.(".info-btn, abbr.abbr-term");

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
      } else if (!e.target?.closest?.("#appTooltip") && !e.target?.closest?.("abbr.abbr-term")) {
        hideImmediate();
      }
    });

    tipEl.addEventListener("pointerenter", () => clearTimeout(hideTimer));
    tipEl.addEventListener("pointerleave", scheduleHide);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") hideImmediate(); });

    // Initial full-document abbreviation decoration + expose helper for dynamic re-renders
    decorateAbbreviations(document.body);
    window.SIM3D.Glossary = {
      terms: ABBR_GLOSSARY,
      decorate: decorateAbbreviations,
    };
  }

  const TOUR_STEPS = [
    {
      target: "#tourTargetHeader",
      title: "Selamat Datang di Mikrosimulasi Lalu Lintas 3D",
      body: "Visualisasi interaktif Bidang Bina Marga DPUPR Kota Depok untuk Simpang 3 Jl. Margonda Raya - Jl. Siliwangi beserta interaksi Underpass Dewi Sartika, titik merge INTERAKSI SPACE, Kali Baru, dan rel ganda KRL. Klik 'Lanjutkan' atau 'Lewati' untuk langsung menjelajah.",
    },
    {
      target: "#tourTargetToolbar",
      title: "Skenario Alt 0–4, Auto-Zoom & Hover Intervensi",
      body: "Bandingkan 5 skenario (Alt 0 Eksisting, Alt 1 MRLL, Alt 2 Terpilih 2026–2036, Alt 3 Pelebaran Siliwangi, hingga Alt 4 Flyover 550m Roadmap >2036) lengkap proyeksi +20 Tahun (2026–2046). Memilih skenario otomatis memfokuskan kamera ke lokasi perubahan beserta kartu info & pin hotspot 3D yang bisa di-hover.",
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
      title: "Telemetri Simpang 3 & Status Merge Underpass",
      body: "Pantau kendaraan aktif, throughput, kecepatan, tundaan, antrean Simpang 3, antrean titik merge Underpass, dan Tingkat Pelayanan (LOS) secara langsung.",
    },
    {
      target: "#btnDashboard",
      title: "Mini Dashboard Analitik 5 Tab (Dinamis SSOT)",
      body: "Buka Mini Dashboard untuk memeriksa kinerja APILL & Merge, proyeksi 20 tahun (2026–2046), 6 ruas & hambatan samping, ekonomi 20 tahun & 6 uji sensitivitas, serta MCA & spesifikasi PTV VISSIM. Arahkan kursor pada singkatan bergaris bawah titik-titik untuk melihat definisinya.",
    },
    {
      target: "#btnDataSync",
      title: "Sinkronisasi SSOT & Impor Traffic Counting",
      body: "Setiap pembaruan data SSOT terdeteksi otomatis. Anda juga dapat mengunggah berkas CSV/JSON pencacahan YOLO-OpenCV atau survei 3 sesi langsung di browser.",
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
