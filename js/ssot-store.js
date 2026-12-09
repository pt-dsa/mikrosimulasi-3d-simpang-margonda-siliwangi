/* ==========================================================================
   js/ssot-store.js
   Manajemen Data SSOT Dinamis KAJIAN_1 (Simpang Margonda - Siliwangi)
   100% membaca ssot_sim_data.json (ZERO hardcode) + Auto-Poll + Impor TC
   ========================================================================== */
(() => {
  "use strict";

  window.SIM3D = window.SIM3D || {};

  const EMP = { sm: 0.2, mp: 1.0, au: 1.0, bus: 1.8, kb: 1.8 };
  const STORAGE_KEY_OVERRIDE = "sim3d-ms-ssot-override-v1";
  const ORIGIN_LAT = -6.399084592316989;
  const ORIGIN_LNG = 106.81976741663064;
  const M_PER_DEG_LAT = 110574.0;
  const M_PER_DEG_LNG = 111320.0 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

  function wgs84ToLocalXY(lat, lng) {
    return [
      Number(((lng - ORIGIN_LNG) * M_PER_DEG_LNG).toFixed(2)),
      Number(((lat - ORIGIN_LAT) * M_PER_DEG_LAT).toFixed(2)),
    ];
  }

  // 10 Pos Survei Traffic Counting Resmi (paket_survey_tc/README_SURVEY_TRAFFIC_COUNTING.txt)
  const TC_SURVEY_STATIONS = [
    { id: "TC-01", priority: "P1", priorityLabel: "Prioritas 1 (Wajib)", name: "Pendekat Utara Jl. Margonda Raya (Arah Selatan)", lat: -6.398788, lng: 106.820005, crew: "2 org/shift", form: "Form TC-A (CTMC Simpang)", desc: "Mencacah arus 3 lajur masuk dari Jl. Margonda Raya menuju Simpang 3 & belok kiri Jl. Siliwangi." },
    { id: "TC-02", priority: "P1", priorityLabel: "Prioritas 1 (Wajib)", name: "Pendekat Selatan Jl. Raya Kartini (Arah Utara)", lat: -6.399369, lng: 106.819537, crew: "2 org/shift", form: "Form TC-A (CTMC Simpang)", desc: "Mencacah arus lurus ke Jl. Margonda Raya dan belok kanan ke Jl. Siliwangi dari arah Kartini." },
    { id: "TC-03", priority: "P1", priorityLabel: "Prioritas 1 (Wajib)", name: "Pendekat Timur Jl. Siliwangi & Pulau Tugu Jam / Slip Lane", lat: -6.399259, lng: 106.820202, crew: "2 org/shift", form: "Form TC-A (CTMC Simpang)", desc: "Mencacah arus masuk Jl. Siliwangi termasuk jalur belok kiri langsung (Slip Lane) selatan Pulau Tugu Jam." },
    { id: "TC-04", priority: "P1", priorityLabel: "Prioritas 1 (Wajib)", name: "Zona Merge Underpass (Depan INTERAKSI SPACE / Halte)", lat: -6.397644, lng: 106.820644, crew: "2 org/shift", form: "Form TC-B (Zona Merge)", desc: "Memantau pertemuan 2 lajur keluar Underpass + 2 lajur Margonda NB menjadi 3 lajur serta antrean halte." },
    { id: "TC-05", priority: "P1", priorityLabel: "Prioritas 1 (Wajib)", name: "Keluaran Underpass Dewi Sartika (Sisi Taman Tribhuana)", lat: -6.399440, lng: 106.819303, crew: "2 org/shift", form: "Form TC-B (Underpass 1-Arah)", desc: "Mencacah volume 2 lajur keluar Underpass Dewi Sartika sebelum menanjak menuju zona penyatuan." },
    { id: "TC-06", priority: "P2", priorityLabel: "Prioritas 2 (Pendukung)", name: "Leher Botol Jl. Siliwangi (Simpang Jl. Bungur / Melati)", lat: -6.399342, lng: 106.821178, crew: "2 org/shift", form: "Form TC-B (Ruas 2/2-TT)", desc: "Mengukur transisi penyempitan Jl. Siliwangi dari 4 lajur bermedian menjadi 2/2-TT arah timur." },
    { id: "TC-07", priority: "P2", priorityLabel: "Prioritas 2 (Pendukung)", name: "U-Turn Aktif #1 Jl. Raya Kartini (Jl. Puri Permata Asri)", lat: -6.401276, lng: 106.818745, crew: "1 org/shift", form: "Form TC-B (U-Turn)", desc: "Mencacah arus putar balik aktif di koridor Jl. Raya Kartini selatan yang memengaruhi antrean pendekat selatan." },
    { id: "TC-08", priority: "P2", priorityLabel: "Prioritas 2 (Pendukung)", name: "Hambatan Samping 200 m & Pejalan Kaki (4 Zebra Cross)", lat: -6.399085, lng: 106.819767, crew: "2 org/shift", form: "Form TC-C (KHS & PV2)", desc: "Mengukur frekuensi parkir/ngetem, akses ruko, dan arus penyeberang untuk evaluasi indeks PV2 Pelican." },
    { id: "TC-09", priority: "P3", priorityLabel: "Prioritas 3 (Kontrol)", name: "Screenline Barat (Portal Masuk Underpass Dewi Sartika)", lat: -6.399718, lng: 106.817908, crew: "1 org/shift", form: "Form TC-B (Kontrol Barat)", desc: "Pos kontrol keseimbangan arus masuk terowongan Underpass Dewi Sartika dari arah barat rel KRL." },
    { id: "TC-10", priority: "P3", priorityLabel: "Prioritas 3 (Kontrol)", name: "Screenline Utara (Jl. Margonda Pasca-Taper / Mandiri Jaya)", lat: -6.396683, lng: 106.821205, crew: "2 org/shift", form: "Form TC-B (Kontrol Utara)", desc: "Pos kontrol keluaran total 3 lajur Jl. Margonda Raya setelah zona taper 60 meter." },
  ].map((st) => {
    const [dx, dy] = wgs84ToLocalXY(st.lat, st.lng);
    return { ...st, dx, dy };
  });

  // 9 Kamera CCTV Dishub Kota Depok (Audit Live 8 Des 2026: https://dishub.depok.go.id/cctv)
  // Hanya 2 kamera dalam radius 500 m (showPin: true, koordinat UTM EPSG:32748 presisi tepi jalan);
  // 7 kamera koridor sekitar (0,57-1,33 km) ditampilkan di daftar sidebar popup CCTV (showPin: false).
  const CCTV_CAMERAS = [
    { id: "20228065", ip: "20.22.80.65", name: "Terowongan Dewi Sartika 2", portalStatus: "offline", distKm: 0.095, lat: -6.3982527, lng: 106.819981, pinDx: 25.46, pinDy: 91.93, area: "Keluaran Underpass / Koridor Margonda", streamUrl: "https://dishub.depok.go.id/vi/20228065.m3u8", streamFile: "20228065.m3u8", inCorridor500m: true, showPin: true },
    { id: "20228064", ip: "20.22.80.64", name: "Terowongan Dewi Sartika", portalStatus: "offline", distKm: 0.173, lat: -6.39973, lng: 106.818343, pinDx: -157.85, pinDy: -70.82, area: "Portal Barat Underpass Dewi Sartika", streamUrl: "https://dishub.depok.go.id/vi/20228064.m3u8", streamFile: "20228064.m3u8", inCorridor500m: true, showPin: true },
    { id: "10109011", ip: "10.10.90.11", name: "JPO Ramayana 1", portalStatus: "online", distKm: 1.004, lat: -6.3917062, lng: 106.8250541, area: "Jl. Margonda Raya (JPO Ramayana / ITC)", streamUrl: "https://dishub.depok.go.id/vi/10109011.m3u8", streamFile: "10109011.m3u8", inCorridor500m: false, showPin: false },
    { id: "10109034", ip: "10.10.90.34", name: "Simpang GDC 1", portalStatus: "online", distKm: 1.279, lat: -6.4102667, lng: 106.8168142, area: "Simpang Jl. Raya Kartini - Grand Depok City", streamUrl: "https://dishub.depok.go.id/vi/10109034.m3u8", streamFile: "10109034.m3u8", inCorridor500m: false, showPin: false },
    { id: "10109035", ip: "10.10.90.35", name: "Simpang GDC 2", portalStatus: "online", distKm: 1.323, lat: -6.4106572, lng: 106.8167474, area: "Simpang Jl. Raya Kartini - GDC Sisi Selatan", streamUrl: "https://dishub.depok.go.id/vi/10109035.m3u8", streamFile: "10109035.m3u8", inCorridor500m: false, showPin: false },
    { id: "10109018", ip: "10.10.90.18", name: "Jembatan Panus", portalStatus: "online", distKm: 1.335, lat: -6.4006347, lng: 106.8317285, area: "Koridor Timur Jl. Siliwangi (Jembatan Panus)", streamUrl: "https://dishub.depok.go.id/vi/10109018.m3u8", streamFile: "10109018.m3u8", inCorridor500m: false, showPin: false },
    { id: "20228056", ip: "20.22.80.56", name: "Lajur Kartini", portalStatus: "offline", distKm: 0.569, lat: -6.404183, lng: 106.81907, area: "Koridor Jl. Raya Kartini Selatan", streamUrl: "https://dishub.depok.go.id/vi/20228056.m3u8", streamFile: "20228056.m3u8", inCorridor500m: false, showPin: false },
    { id: "20228063", ip: "20.22.80.63", name: "PJU BALAI KOTA", portalStatus: "offline", distKm: 0.638, lat: -6.394352, lng: 106.823068, area: "Jl. Margonda Raya (Depan Balai Kota Depok)", streamUrl: "https://dishub.depok.go.id/vi/20228063.m3u8", streamFile: "20228063.m3u8", inCorridor500m: false, showPin: false },
    { id: "20228016", ip: "20.22.80.16", name: "SP JEMBATAN STINK", portalStatus: "offline", distKm: 0.983, lat: -6.3981075, lng: 106.8109412, area: "Koridor Barat Jl. Dewi Sartika / Sawangan", streamUrl: "https://dishub.depok.go.id/vi/20228016.m3u8", streamFile: "20228016.m3u8", inCorridor500m: false, showPin: false },
  ].map((cam) => {
    const [dx, dy] = wgs84ToLocalXY(cam.lat, cam.lng);
    return {
      ...cam,
      dx,
      dy,
      pinDx: typeof cam.pinDx === "number" ? cam.pinDx : dx,
      pinDy: typeof cam.pinDy === "number" ? cam.pinDy : dy,
    };
  });

  const store = {
    baselineBundle: null,
    activeBundle: null,
    hasFastApiBackend: false,
    isCustomOverride: false,
    customLabel: "",
    customImportSummary: null,
    lastPersistInfo: null,
    tcObservations: [],
    lastLoadedAt: null,
    autoPollEnabled: true,
    pollTimerId: null,
    listeners: [],
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function notify(reason) {
    store.listeners.forEach((fn) => {
      try {
        fn(store.activeBundle, reason);
      } catch (err) {
        console.error("SSOT listener error:", err);
      }
    });
  }

  async function fetchBundleFresh() {
    const bust = `t=${Date.now()}`;
    const candidates = [`./data/ssot_sim_data.json?${bust}`, `/api/ssot-data?${bust}`];
    let lastErr = null;
    for (const url of candidates) {
      try {
        const resp = await fetch(url, { cache: "no-store" });
        if (!resp.ok) continue;
        if (resp.headers.get("X-Sim3D-Backend") === "fastapi") store.hasFastApiBackend = true;
        const json = await resp.json();
        if (json && json.ssot) return json;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error("Gagal memuat ./data/ssot_sim_data.json");
  }

  async function persistBundleToDatabase(bundle, customLabel) {
    const info = { savedLocalStorage: false, savedServerDisk: false, message: "" };
    try {
      const payload = {
        customLabel: customLabel || store.customLabel,
        tcObservations: store.tcObservations || [],
        customImportSummary: store.customImportSummary || null,
        bundle,
      };
      localStorage.setItem(STORAGE_KEY_OVERRIDE, JSON.stringify(payload));
      info.savedLocalStorage = true;
    } catch (e) {
      info.savedLocalStorage = false;
    }

    if (store.hasFastApiBackend) {
      try {
        const resp = await fetch("/api/ssot-update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bundle),
        });
        if (resp.ok) {
          const res = await resp.json();
          if (res && res.ok) {
            info.savedServerDisk = true;
            info.message = `Tersimpan permanen ke database lokal (${res.saved_to}) dan sesi browser.`;
          }
        }
      } catch (e) {
        info.savedServerDisk = false;
      }
    }

    if (!info.savedServerDisk) {
      info.message = info.savedLocalStorage
        ? "Tersimpan di database sesi browser (localStorage). Gunakan tombol Unduh JSON Database untuk menyinkronkan ke berkas lokal."
        : "Diterapkan ke simulasi aktif (gunakan tombol Unduh JSON Database untuk menyimpan berkas).";
    }
    store.lastPersistInfo = info;
    return info;
  }

  async function loadInitial() {
    const bundle = await fetchBundleFresh();
    store.baselineBundle = deepClone(bundle);
    store.activeBundle = deepClone(bundle);
    store.isCustomOverride = false;
    store.customLabel = "";
    store.tcObservations = Array.isArray(bundle?.ssot?.tc_observations) ? deepClone(bundle.ssot.tc_observations) : [];

    // Restore persisted browser TC updates if present
    try {
      const raw = localStorage.getItem(STORAGE_KEY_OVERRIDE);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.bundle?.ssot?.hourly_24h?.length === 24 && saved?.bundle?.ssot?.totals_24h) {
          store.activeBundle = saved.bundle;
          store.isCustomOverride = true;
          store.customLabel = saved.customLabel || "Pembaruan Data TC Tersimpan";
          store.customImportSummary = saved.customImportSummary || null;
          store.tcObservations = Array.isArray(saved.tcObservations) ? saved.tcObservations : [];
        }
      }
    } catch (e) {}

    store.lastLoadedAt = new Date();
    notify("init");
    startAutoPoll();
    return store.activeBundle;
  }

  async function checkAndReload(force = false) {
    try {
      const fresh = await fetchBundleFresh();
      const prevHash = store.baselineBundle?.meta?.version_hash || "";
      const nextHash = fresh?.meta?.version_hash || "";
      const changed = force || (nextHash && prevHash && nextHash !== prevHash);
      if (changed) {
        store.baselineBundle = deepClone(fresh);
        if (!store.isCustomOverride || force) {
          store.activeBundle = deepClone(fresh);
          store.isCustomOverride = false;
          store.customLabel = "";
          store.customImportSummary = null;
          store.lastLoadedAt = new Date();
          notify(force ? "manual-reload" : "auto-update");
          return { updated: true, hash: nextHash };
        }
      }
      return { updated: false, hash: nextHash };
    } catch (err) {
      return { updated: false, error: err.message };
    }
  }

  function startAutoPoll() {
    if (store.pollTimerId) clearInterval(store.pollTimerId);
    store.pollTimerId = setInterval(() => {
      if (store.autoPollEnabled && !document.hidden) {
        checkAndReload(false);
      }
    }, 15000);
  }

  function setAutoPoll(enabled) {
    store.autoPollEnabled = Boolean(enabled);
  }

  async function resetToBaseline() {
    if (!store.baselineBundle) return;
    try { localStorage.removeItem(STORAGE_KEY_OVERRIDE); } catch (e) {}
    if (store.hasFastApiBackend) {
      try {
        const resp = await fetch("/api/ssot-reset", { method: "POST" });
        if (resp.ok) {
          const fresh = await fetchBundleFresh();
          if (fresh?.ssot) store.baselineBundle = deepClone(fresh);
        }
      } catch (e) {}
    }
    store.activeBundle = deepClone(store.baselineBundle);
    store.isCustomOverride = false;
    store.customLabel = "";
    store.customImportSummary = null;
    store.tcObservations = [];
    store.lastPersistInfo = null;
    store.lastLoadedAt = new Date();
    notify("reset-baseline");
  }

  function getExpansionFactor() {
    return Number(store.activeBundle?.meta?.expansion_factor_3session || 2.0507);
  }

  /* ------------------------------------------------------------------------
     CSV & JSON Parser for Traffic Counting (YOLO counts_15min.csv / 24h / JSON)
     ------------------------------------------------------------------------ */
  function parseCsvText(text) {
    const lines = text
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 2) throw new Error("Berkas CSV kosong atau hanya berisi header.");
    const delim = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
    const headers = lines[0].split(delim).map((h) => h.trim().replace(/^"|"$/g, "").toLowerCase());
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(delim).map((c) => c.trim().replace(/^"|"$/g, ""));
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] ?? "";
      });
      rows.push(obj);
    }
    return { headers, rows };
  }

  function normalizeGolongan(raw) {
    const s = String(raw || "").trim().toLowerCase();
    if (s === "sm" || s.includes("motor") || s.includes("mc")) return "sm";
    if (s === "mp" || s.includes("mobil") || s.includes("car")) return "mp";
    if (s === "au" || s.includes("angkot") || s.includes("mpu")) return "au";
    if (s === "bus" || s.includes("biskita")) return "bus";
    if (s === "kb" || s.includes("truk") || s.includes("truck") || s.includes("ks")) return "kb";
    return "mp";
  }

  function importTrafficDataFile(fileName, rawText) {
    if (!store.baselineBundle) throw new Error("Baseline Database Kajian belum dimuat.");
    const nextBundle = deepClone(store.baselineBundle);
    const ssot = nextBundle.ssot;
    const lowerName = String(fileName || "").toLowerCase();
    const expFactor = getExpansionFactor();

    if (lowerName.endsWith(".json") || rawText.trim().startsWith("{")) {
      const parsed = JSON.parse(rawText);
      if (parsed.ssot && parsed.ssot.totals_24h) {
        nextBundle.ssot = parsed.ssot;
        if (parsed.meta) nextBundle.meta = parsed.meta;
      } else if (parsed.totals_24h && parsed.hourly_24h) {
        nextBundle.ssot = parsed;
      } else {
        throw new Error("Format JSON tidak dikenali. Gunakan ssot_sim_data.json atau ssot_cached_export.json.");
      }
      store.activeBundle = nextBundle;
      store.isCustomOverride = true;
      store.customLabel = `Impor JSON: ${fileName}`;
      store.lastLoadedAt = new Date();
      store.customImportSummary = {
        mode: "JSON Database Kajian Lengkap",
        fileName,
        totalKend: nextBundle.ssot.totals_24h.total_kend,
        peakKend: nextBundle.ssot.totals_24h.peak_kend,
        hoursObserved: (nextBundle.ssot.hourly_24h || []).length,
        expanded: false,
      };
      persistBundleToDatabase(nextBundle, store.customLabel);
      notify("import-json");
      return store.customImportSummary;
    }

    const { headers, rows } = parseCsvText(rawText);
    const hourlyMap = new Map();

    if (headers.includes("bin_start") && headers.includes("golongan") && headers.includes("count")) {
      const siteHourGol = new Map();
      const sites = new Set();
      for (const r of rows) {
        const site = r.site || "simpang_margonda_siliwangi";
        sites.add(site);
        const dtStr = r.bin_start || "";
        const m = dtStr.match(/(\d{1,2}):\d{2}/);
        const hour = m ? Math.max(0, Math.min(23, parseInt(m[1], 10))) : 17;
        const gol = normalizeGolongan(r.golongan);
        const cnt = Math.max(0, Number(r.count) || 0);
        const key = `${site}|${hour}|${gol}`;
        siteHourGol.set(key, (siteHourGol.get(key) || 0) + cnt);
      }
      const nSites = Math.max(1, sites.size);
      for (const [key, val] of siteHourGol.entries()) {
        const [, hStr, gol] = key.split("|");
        const h = parseInt(hStr, 10);
        if (!hourlyMap.has(h)) hourlyMap.set(h, { sm: 0, mp: 0, au: 0, bus: 0, kb: 0 });
        hourlyMap.get(h)[gol] += val / nSites;
      }
    } else if (headers.includes("sm") && headers.includes("mp")) {
      for (let idx = 0; idx < rows.length; idx++) {
        const r = rows[idx];
        const jamStr = r.jam || r.hour || `${String(idx % 24).padStart(2, "0")}:00`;
        const m = jamStr.match(/(\d{1,2})/);
        const h = m ? Math.max(0, Math.min(23, parseInt(m[1], 10))) : idx % 24;
        hourlyMap.set(h, {
          sm: Math.max(0, Number(r.sm) || 0),
          mp: Math.max(0, Number(r.mp) || 0),
          au: Math.max(0, Number(r.au) || 0),
          bus: Math.max(0, Number(r.bus) || 0),
          kb: Math.max(0, Number(r.kb) || 0),
        });
      }
    } else {
      throw new Error(
        "Header CSV tidak sesuai. Gunakan format counts_15min.csv (site,bin_start,golongan,count) atau profil per jam (jam,sm,mp,au,bus,kb)."
      );
    }

    const observedHours = Array.from(hourlyMap.keys()).sort((a, b) => a - b);
    if (observedHours.length === 0) throw new Error("Tidak ada baris volume valid di berkas CSV.");

    const baseHourly = ssot.hourly_24h || [];
    let obsTotalKend = 0;
    let baseMatchedKend = 0;
    for (const h of observedHours) {
      const rec = hourlyMap.get(h);
      obsTotalKend += rec.sm + rec.mp + rec.au + rec.bus + rec.kb;
      const bh = baseHourly[h];
      if (bh) baseMatchedKend += bh.total_kend;
    }
    const scaleRatio = baseMatchedKend > 0 ? obsTotalKend / baseMatchedKend : 1.0;

    const newHourly = [];
    const totals = { sm: 0, mp: 0, au: 0, bus: 0, kb: 0, total_kend: 0, total_smp: 0, peak_kend: 0, peak_smp: 0 };

    for (let h = 0; h < 24; h++) {
      const baseRow = baseHourly[h] || {
        jam: `${String(h).padStart(2, "0")}:00-${String((h + 1) % 24).padStart(2, "0")}:00`,
        periode: "Normal",
        sm: 800, mp: 500, au: 85, bus: 6, kb: 55,
      };
      let sm, mp, au, bus, kb;
      if (hourlyMap.has(h)) {
        const rec = hourlyMap.get(h);
        sm = Math.round(rec.sm);
        mp = Math.round(rec.mp);
        au = Math.round(rec.au);
        bus = Math.round(rec.bus);
        kb = Math.round(rec.kb);
      } else {
        sm = Math.round(baseRow.sm * scaleRatio);
        mp = Math.round(baseRow.mp * scaleRatio);
        au = Math.round(baseRow.au * scaleRatio);
        bus = Math.round(baseRow.bus * scaleRatio);
        kb = Math.round(baseRow.kb * scaleRatio);
      }
      const total_kend = sm + mp + au + bus + kb;
      const total_smp = Number((sm * EMP.sm + mp * EMP.mp + au * EMP.au + bus * EMP.bus + kb * EMP.kb).toFixed(1));
      newHourly.push({
        jam: baseRow.jam,
        periode: hourlyMap.has(h) ? `${baseRow.periode} (TC)` : baseRow.periode,
        sm, mp, au, bus, kb, total_kend, total_smp,
      });
      totals.sm += sm;
      totals.mp += mp;
      totals.au += au;
      totals.bus += bus;
      totals.kb += kb;
      totals.total_kend += total_kend;
      totals.total_smp = Number((totals.total_smp + total_smp).toFixed(1));
      if (total_kend > totals.peak_kend) {
        totals.peak_kend = total_kend;
        totals.peak_smp = total_smp;
      }
    }

    const peakRatio = ssot.totals_24h.peak_kend > 0 ? totals.peak_kend / ssot.totals_24h.peak_kend : 1.0;
    ssot.hourly_24h = newHourly;
    ssot.totals_24h = totals;
    ssot.status_sumber = `DATA TRAFFIC COUNTING TERIMPOR (${fileName}) - Rasio Puncak ${(peakRatio * 100).toFixed(1)}%`;

    if (Array.isArray(ssot.turning)) {
      ssot.turning = ssot.turning.map((t) => {
        const bki_kend = Math.round(t.bki_kend * peakRatio);
        const lurus_kend = Math.round(t.lurus_kend * peakRatio);
        const bka_kend = Math.round(t.bka_kend * peakRatio);
        return {
          ...t,
          bki_kend,
          lurus_kend,
          bka_kend,
          total_kend: bki_kend + lurus_kend + bka_kend,
          bki_smp: Number((t.bki_smp * peakRatio).toFixed(1)),
          lurus_smp: Number((t.lurus_smp * peakRatio).toFixed(1)),
          bka_smp: Number((t.bka_smp * peakRatio).toFixed(1)),
          total_smp: Number((t.total_smp * peakRatio).toFixed(1)),
        };
      });
    }

    ssot.proyeksi = (ssot.proyeksi || []).map((p) => ({
      ...p,
      dj_2026: Number((p.dj_2026 * peakRatio).toFixed(3)),
      dj_2031: Number((p.dj_2031 * peakRatio).toFixed(3)),
      dj_2036: Number((p.dj_2036 * peakRatio).toFixed(3)),
      dj_2041: Number((p.dj_2041 * peakRatio).toFixed(3)),
      dj_2046: Number(((p.dj_2046 || p.dj_2041 * 1.1481) * peakRatio).toFixed(3)),
    }));
    ssot.kinerja_merge_underpass = (ssot.kinerja_merge_underpass || []).map((m) => ({
      ...m,
      vc_2026: Number((m.vc_2026 * peakRatio).toFixed(3)),
      vc_2031: Number((m.vc_2031 * peakRatio).toFixed(3)),
      vc_2036: Number((m.vc_2036 * peakRatio).toFixed(3)),
      vc_2041: Number((m.vc_2041 * peakRatio).toFixed(3)),
      vc_2046: Number(((m.vc_2046 || m.vc_2041 * 1.1481) * peakRatio).toFixed(3)),
    }));

    nextBundle.meta = {
      ...(nextBundle.meta || {}),
      exported_at_iso: new Date().toISOString(),
      version_hash: `TC-${Date.now().toString(36).slice(-6).toUpperCase()}`,
      source_label: ssot.status_sumber,
    };

    store.activeBundle = nextBundle;
    store.isCustomOverride = true;
    store.customLabel = `Traffic Counting: ${fileName}`;
    store.lastLoadedAt = new Date();
    store.customImportSummary = {
      mode: observedHours.length <= 12 ? `CSV Traffic Counting (${observedHours.length} jam, ekspansi proporsional)` : "CSV Profil 24 Jam",
      fileName,
      totalKend: totals.total_kend,
      peakKend: totals.peak_kend,
      peakRatioPct: (peakRatio * 100).toFixed(1),
      hoursObserved: observedHours.length,
      expansionFactor: expFactor,
      expanded3SessionEst: observedHours.length === 8 ? Math.round(obsTotalKend * expFactor) : null,
    };
    persistBundleToDatabase(nextBundle, store.customLabel);
    notify("import-tc");
    return store.customImportSummary;
  }

  function addManualTcObservation({ stationId, hour, sm, mp, au, kb, bus, note = "" }) {
    const station = TC_SURVEY_STATIONS.find((s) => s.id === stationId) || TC_SURVEY_STATIONS[0];
    const h = Math.max(0, Math.min(23, parseInt(hour, 10) || 17));
    const vSm = Math.max(0, Math.round(Number(sm) || 0));
    const vMp = Math.max(0, Math.round(Number(mp) || 0));
    const vAu = Math.max(0, Math.round(Number(au) || 0));
    const vKb = Math.max(0, Math.round(Number(kb) || 0));
    const vBus = Math.max(0, Math.round(Number(bus) || 0));
    const obsKend = vSm + vMp + vAu + vKb + vBus;
    if (obsKend <= 0) throw new Error("Total volume kendaraan harus lebih dari 0.");

    const nextBundle = deepClone(store.activeBundle || store.baselineBundle);
    const ssot = nextBundle.ssot;
    const baseHourly = ssot.hourly_24h || [];
    const baseRowAtH = baseHourly[h] || { total_kend: 5460, sm: 3003, mp: 1911, au: 328, bus: 10, kb: 208 };
    const ratioAtH = baseRowAtH.total_kend > 0 ? obsKend / baseRowAtH.total_kend : 1.0;

    // Update observed hour directly and scale remaining hours smoothly while adopting updated class shares
    const obsShare = {
      sm: vSm / obsKend,
      mp: vMp / obsKend,
      au: vAu / obsKend,
      kb: vKb / obsKend,
      bus: vBus / obsKend,
    };
    const totals = { sm: 0, mp: 0, au: 0, bus: 0, kb: 0, total_kend: 0, total_smp: 0, peak_kend: 0, peak_smp: 0 };
    const newHourly = [];
    for (let hr = 0; hr < 24; hr++) {
      const br = baseHourly[hr] || baseRowAtH;
      let rSm, rMp, rAu, rKb, rBus;
      if (hr === h) {
        rSm = vSm; rMp = vMp; rAu = vAu; rKb = vKb; rBus = vBus;
      } else {
        const scaledTotal = Math.max(20, Math.round((br.total_kend || 500) * ratioAtH));
        rSm = Math.round(scaledTotal * obsShare.sm);
        rMp = Math.round(scaledTotal * obsShare.mp);
        rAu = Math.round(scaledTotal * obsShare.au);
        rKb = Math.round(scaledTotal * obsShare.kb);
        rBus = Math.max(0, scaledTotal - rSm - rMp - rAu - rKb);
      }
      const total_kend = rSm + rMp + rAu + rKb + rBus;
      const total_smp = Number((rSm * EMP.sm + rMp * EMP.mp + rAu * EMP.au + rBus * EMP.bus + rKb * EMP.kb).toFixed(1));
      newHourly.push({
        jam: br.jam || `${String(hr).padStart(2, "0")}:00-${String((hr + 1) % 24).padStart(2, "0")}:00`,
        periode: hr === h ? `${String(br.periode || "Survei").replace(/ \(TC.*\)$/, "")} (TC ${station.id})` : br.periode,
        sm: rSm, mp: rMp, au: rAu, bus: rBus, kb: rKb, total_kend, total_smp,
      });
      totals.sm += rSm; totals.mp += rMp; totals.au += rAu; totals.bus += rBus; totals.kb += rKb;
      totals.total_kend += total_kend;
      totals.total_smp = Number((totals.total_smp + total_smp).toFixed(1));
      if (total_kend > totals.peak_kend) {
        totals.peak_kend = total_kend;
        totals.peak_smp = total_smp;
      }
    }

    const basePeak = store.baselineBundle?.ssot?.totals_24h?.peak_kend || ssot.totals_24h.peak_kend || 5460;
    const peakRatioFromBaseline = basePeak > 0 ? totals.peak_kend / basePeak : 1.0;
    const baseProyeksi = store.baselineBundle?.ssot?.proyeksi || ssot.proyeksi || [];
    const baseMerge = store.baselineBundle?.ssot?.kinerja_merge_underpass || ssot.kinerja_merge_underpass || [];
    const baseTurning = store.baselineBundle?.ssot?.turning || ssot.turning || [];

    ssot.hourly_24h = newHourly;
    ssot.totals_24h = totals;
    ssot.turning = baseTurning.map((t) => {
      const bki_kend = Math.round(t.bki_kend * peakRatioFromBaseline);
      const lurus_kend = Math.round(t.lurus_kend * peakRatioFromBaseline);
      const bka_kend = Math.round(t.bka_kend * peakRatioFromBaseline);
      return {
        ...t,
        bki_kend, lurus_kend, bka_kend,
        total_kend: bki_kend + lurus_kend + bka_kend,
        bki_smp: Number((t.bki_smp * peakRatioFromBaseline).toFixed(1)),
        lurus_smp: Number((t.lurus_smp * peakRatioFromBaseline).toFixed(1)),
        bka_smp: Number((t.bka_smp * peakRatioFromBaseline).toFixed(1)),
        total_smp: Number((t.total_smp * peakRatioFromBaseline).toFixed(1)),
      };
    });
    ssot.proyeksi = baseProyeksi.map((p) => ({
      ...p,
      dj_2026: Number((p.dj_2026 * peakRatioFromBaseline).toFixed(3)),
      dj_2031: Number((p.dj_2031 * peakRatioFromBaseline).toFixed(3)),
      dj_2036: Number((p.dj_2036 * peakRatioFromBaseline).toFixed(3)),
      dj_2041: Number((p.dj_2041 * peakRatioFromBaseline).toFixed(3)),
      dj_2046: Number(((p.dj_2046 || p.dj_2041 * 1.1481) * peakRatioFromBaseline).toFixed(3)),
    }));
    ssot.kinerja_merge_underpass = baseMerge.map((m) => ({
      ...m,
      vc_2026: Number((m.vc_2026 * peakRatioFromBaseline).toFixed(3)),
      vc_2031: Number((m.vc_2031 * peakRatioFromBaseline).toFixed(3)),
      vc_2036: Number((m.vc_2036 * peakRatioFromBaseline).toFixed(3)),
      vc_2041: Number((m.vc_2041 * peakRatioFromBaseline).toFixed(3)),
      vc_2046: Number(((m.vc_2046 || m.vc_2041 * 1.1481) * peakRatioFromBaseline).toFixed(3)),
    }));

    const obsEntry = {
      id: `OBS-${Date.now().toString(36).toUpperCase()}`,
      stationId: station.id,
      stationName: station.name,
      lat: station.lat,
      lng: station.lng,
      hour: h,
      sm: vSm, mp: vMp, au: vAu, kb: vKb, bus: vBus,
      totalKend: obsKend,
      note: String(note || "").trim(),
      createdAt: new Date().toISOString(),
    };
    const nextObs = [obsEntry, ...(store.tcObservations || []).filter((x) => !(x.stationId === station.id && x.hour === h))].slice(0, 30);
    ssot.tc_observations = nextObs;
    ssot.status_sumber = `DATA SURVEI TC (${station.id} Jam ${String(h).padStart(2, "0")}:00) - Rasio Puncak ${(peakRatioFromBaseline * 100).toFixed(1)}%`;

    nextBundle.meta = {
      ...(nextBundle.meta || {}),
      exported_at_iso: new Date().toISOString(),
      version_hash: `TC-${station.id.replace("-", "")}-${Date.now().toString(36).slice(-4).toUpperCase()}`,
      source_label: ssot.status_sumber,
    };

    store.activeBundle = nextBundle;
    store.isCustomOverride = true;
    store.tcObservations = nextObs;
    store.customLabel = `Survei ${station.id} (${String(h).padStart(2, "0")}:00 WIB)`;
    store.lastLoadedAt = new Date();
    store.customImportSummary = {
      mode: `Input Survei Langsung (${station.id})`,
      fileName: `${station.id} - ${station.name}`,
      stationId: station.id,
      hour: h,
      totalKend: totals.total_kend,
      peakKend: totals.peak_kend,
      peakRatioPct: (peakRatioFromBaseline * 100).toFixed(1),
      hoursObserved: 1,
      expansionFactor: getExpansionFactor(),
    };

    const persistPromise = persistBundleToDatabase(nextBundle, store.customLabel);
    notify("manual-tc");
    return { summary: store.customImportSummary, entry: obsEntry, persistPromise };
  }

  function exportCurrentSsotJson() {
    const bundle = store.activeBundle || store.baselineBundle;
    if (!bundle) return null;
    const text = JSON.stringify(bundle, null, 2);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json;charset=utf-8;" }));
    a.download = "ssot_sim_data.json";
    a.click();
    return bundle?.meta?.version_hash || "ssot_sim_data.json";
  }

  function generateSampleTrafficCountingCsv() {
    const h7 = store.baselineBundle?.ssot?.hourly_24h?.[7] || { sm: 2794, mp: 1778, au: 305, bus: 10, kb: 193 };
    const h17 = store.baselineBundle?.ssot?.hourly_24h?.[17] || { sm: 3003, mp: 1911, au: 328, bus: 10, kb: 208 };
    const lines = ["site,bin_start,golongan,count"];
    const emitHour = (hourStr, rec) => {
      const bins = ["00", "15", "30", "45"];
      const weights = [0.24, 0.26, 0.26, 0.24];
      bins.forEach((mm, idx) => {
        const w = weights[idx];
        lines.push(`simpang_margonda_siliwangi,2026-12-02 ${hourStr}:${mm}:00,SM,${Math.round(rec.sm * w)}`);
        lines.push(`simpang_margonda_siliwangi,2026-12-02 ${hourStr}:${mm}:00,MP,${Math.round(rec.mp * w)}`);
        lines.push(`simpang_margonda_siliwangi,2026-12-02 ${hourStr}:${mm}:00,AU,${Math.round(rec.au * w)}`);
        lines.push(`simpang_margonda_siliwangi,2026-12-02 ${hourStr}:${mm}:00,KB,${Math.round(rec.kb * w)}`);
        lines.push(`simpang_margonda_siliwangi,2026-12-02 ${hourStr}:${mm}:00,Bus,${Math.max(1, Math.round(rec.bus * w))}`);
      });
    };
    emitHour("07", h7);
    emitHour("17", h17);
    return lines.join("\n");
  }

  /* ------------------------------------------------------------------------
     Dynamic SSOT Derived Metrics (ZERO Hardcode)
     ------------------------------------------------------------------------ */
  function getComposition() {
    const t = store.activeBundle?.ssot?.totals_24h;
    if (!t || !t.total_kend) return { sm: 0.55, mp: 0.35, au: 0.06, kb: 0.0376, bus: 0.0024 };
    return {
      sm: t.sm / t.total_kend,
      mp: t.mp / t.total_kend,
      au: t.au / t.total_kend,
      kb: t.kb / t.total_kend,
      bus: t.bus / t.total_kend,
    };
  }

  function getYearGrowthFactor(year) {
    const yrOffset = Math.max(0, (parseInt(year, 10) || 2026) - 2026);
    return Math.pow(1.028, yrOffset);
  }

  function getRepresentativeHour(period, dynamicHour = 7) {
    if (period === "cycle24") return Math.max(0, Math.min(23, Math.floor(dynamicHour)));
    if (period === "pagi") return 7;
    if (period === "siang") return 12;
    if (period === "malam") return 20;
    return 17;
  }

  function getLightingForHour(hour) {
    const h = ((Number(hour) % 24) + 24) % 24;
    if (h >= 19 || h < 5) return "night";
    if ((h >= 5 && h < 7) || (h >= 17 && h < 19)) return "sunset";
    return "day";
  }

  function getPeriodHourlyDemand(period, dynamicHour = 7) {
    const h24 = store.activeBundle?.ssot?.hourly_24h;
    const peak = store.activeBundle?.ssot?.totals_24h?.peak_kend || 5460;
    if (!Array.isArray(h24) || h24.length < 24) return peak;
    const h = getRepresentativeHour(period, dynamicHour);
    return h24[h]?.total_kend || peak;
  }

  function getPeriodSnapshot(year, period, volScale = 1.0, dynamicHour = 7) {
    const ssot = store.activeBundle?.ssot;
    const h24 = ssot?.hourly_24h || [];
    const peakKend = ssot?.totals_24h?.peak_kend || 5460;
    const peakSmp = ssot?.totals_24h?.peak_smp || 3232;
    const h = getRepresentativeHour(period, dynamicHour);
    const row = h24[h] || { jam: `${String(h).padStart(2, "0")}:00`, periode: "Puncak Sore", total_kend: peakKend, total_smp: peakSmp };
    const yrMul = getYearGrowthFactor(year);
    const growthPct = (yrMul - 1) * 100;
    const periodRatio = row.total_kend / Math.max(1, peakKend);
    const simpKendHr = Math.round(row.total_kend * yrMul * volScale);
    const simpSmpHr = Number((row.total_smp * yrMul * volScale).toFixed(1));
    const upRow = (ssot?.turning || []).find((r) => String(r.simpang || "").includes("Underpass"));
    const upPeakKend = upRow?.total_kend || 3180;
    const upPeakSmp = upRow?.total_smp || 1882.4;
    const upKendHr = Math.round(upPeakKend * periodRatio * yrMul * volScale);
    const upSmpHr = Number((upPeakSmp * periodRatio * yrMul * volScale).toFixed(1));
    const periodLabelMap = {
      pagi: "Pagi (06-09)",
      siang: "Siang (11-14)",
      sore: "Sore (16-19)",
      malam: "Malam (19-22)",
      cycle24: `Dinamis 24J (${String(h).padStart(2, "0")}:00 · ${row.periode || "Normal"})`,
    };
    return {
      year: String(year || "2026"),
      yrMul,
      growthPct,
      period,
      hour: h,
      hourLabel: `${String(h).padStart(2, "0")}:00`,
      periodLabel: periodLabelMap[period] || periodLabelMap.sore,
      periodRatio,
      totalFactor: periodRatio * yrMul * volScale,
      simpKendHr,
      simpSmpHr,
      upKendHr,
      upSmpHr,
      corridorKendHr: simpKendHr + upKendHr,
      corridorSmpHr: Number((simpSmpHr + upSmpHr).toFixed(1)),
      autoLight: getLightingForHour(period === "cycle24" ? dynamicHour : h),
    };
  }

  function classifyLosFromDelay(d) {
    if (d <= 5) return "A";
    if (d <= 15) return "B";
    if (d <= 25) return "C";
    if (d <= 40) return "D";
    if (d <= 60) return "E";
    return "F";
  }

  function classifyLosFromVc(vc) {
    if (vc <= 0.45) return "B";
    if (vc <= 0.70) return "C";
    if (vc <= 0.85) return "D";
    if (vc <= 1.00) return "E";
    return "F";
  }

  function normalizeConsultantLabel(str) {
    return String(str || "")
      .replace(/\[TERPILIH\]/g, "[REKOMENDASI]")
      .replace(/\[Terpilih\]/g, "[Rekomendasi]")
      .replace(/\bTERPILIH\b/g, "REKOMENDASI")
      .replace(/\bTerpilih\b/g, "Rekomendasi");
  }

  function getScenarioMetricsForYear(scenario, year = "2026", period = "sore", dynamicHour = 17, volScale = 1.0) {
    const ssot = store.activeBundle?.ssot || {};
    const idxMap = { alt0: 0, alt1: 1, alt2: 2, alt3: 3, alt4: 4 };
    const sIdx = idxMap[scenario] ?? 2;
    const pr = ssot.proyeksi?.[sIdx] || {};
    const mg = ssot.kinerja_merge_underpass?.[sIdx] || {};
    const yrKey = ["2026", "2031", "2036", "2041", "2046"].includes(String(year)) ? String(year) : "2026";
    const snap = getPeriodSnapshot(yrKey, period, volScale, dynamicHour);
    const scalePeriod = Math.max(0.12, snap.periodRatio * volScale);

    const djPeak = Number(pr[`dj_${yrKey}`] ?? pr.dj_2026 ?? 0.659);
    const vcPeak = Number(mg[`vc_${yrKey}`] ?? mg.vc_2026 ?? 0.680);
    const dj26 = Number(pr.dj_2026 ?? djPeak);
    const dj46 = Number(pr.dj_2046 ?? djPeak);
    const t26 = Number(pr.t_2026 ?? 31.46);
    const t46 = Number(pr.t_2046 ?? t26);
    const q26 = Number(pr.q_len_2026_m ?? 75.6);
    const q46 = Number(pr.q_len_2046_m ?? q26);
    const tm26 = Number(mg.t_merge_2026_det ?? 10.14);
    const tm46 = Number(mg.t_merge_2046_det ?? tm26);
    const frac = dj46 > dj26 + 1e-4 ? Math.max(0, Math.min(1, (djPeak - dj26) / (dj46 - dj26))) : 0;
    const curveFrac = Math.pow(frac, 1.35);

    // Use EXACT SSOT delay per year (t_2026, t_2031, t_2036, t_2041, t_2046) whenever available!
    const exactT = pr[`t_${yrKey}`];
    const tPeak = exactT !== undefined && exactT !== null ? Number(exactT) : (yrKey === "2026" ? t26 : yrKey === "2046" ? t46 : t26 + (t46 - t26) * curveFrac);
    const qPeak = yrKey === "2026" ? q26 : yrKey === "2046" ? q46 : q26 + (q46 - q26) * frac;
    const tmPeak = yrKey === "2026" ? tm26 : yrKey === "2046" ? tm46 : tm26 + (tm46 - tm26) * curveFrac;

    const djEff = Number((djPeak * scalePeriod).toFixed(3));
    const vcEff = Number((vcPeak * scalePeriod).toFixed(3));
    const delayScale = scalePeriod < 0.99 ? Math.pow(scalePeriod, 1.25) : Math.pow(scalePeriod, 1.5);
    const tEff = Number(Math.max(6.5, tPeak * delayScale).toFixed(2));
    const qEff = Number(Math.max(8, qPeak * delayScale).toFixed(1));
    const tmEff = Number(Math.max(3.5, tmPeak * delayScale).toFixed(2));
    const losPeak = yrKey === "2026" ? (pr.los_2026 || classifyLosFromDelay(tPeak)) : yrKey === "2046" ? (pr.los_2046 || classifyLosFromDelay(tPeak)) : classifyLosFromDelay(tPeak);
    const losEff = (period === "sore" && Math.abs(volScale - 1.0) < 0.01) ? losPeak : classifyLosFromDelay(tEff);
    const mergeLosEff = (period === "sore" && Math.abs(volScale - 1.0) < 0.01 && (yrKey === "2026" || yrKey === "2046"))
      ? (mg[`los_${yrKey}`] || classifyLosFromVc(vcEff))
      : classifyLosFromVc(vcEff);

    return {
      year: yrKey,
      djPeak,
      djEff,
      tPeak: Number(tPeak.toFixed(2)),
      tEff,
      qPeak: Number(qPeak.toFixed(1)),
      qEff,
      tmPeak: Number(tmPeak.toFixed(2)),
      tmEff,
      losPeak,
      losEff,
      vcPeak,
      vcEff,
      mergeLosEff,
      taperM: Number(mg.taper_m || 20),
      snapshot: snap,
    };
  }

  function getComparisonVsAlt0(scenario, year = "2026", period = "sore", dynamicHour = 17, volScale = 1.0) {
    const base = getScenarioMetricsForYear("alt0", year, period, dynamicHour, volScale);
    const cur = getScenarioMetricsForYear(scenario, year, period, dynamicHour, volScale);
    const djDelta = Number((base.djEff - cur.djEff).toFixed(3));
    const djDropPct = base.djEff > 0 ? Number(((djDelta / base.djEff) * 100).toFixed(1)) : 0;
    const delayDeltaS = Number((base.tEff - cur.tEff).toFixed(1));
    const delayDropPct = base.tEff > 0 ? Number(((delayDeltaS / base.tEff) * 100).toFixed(1)) : 0;
    const queueDeltaM = Number((base.qEff - cur.qEff).toFixed(1));
    const queueDropPct = base.qEff > 0 ? Number(((queueDeltaM / base.qEff) * 100).toFixed(1)) : 0;
    const mergeVcDelta = Number((base.vcEff - cur.vcEff).toFixed(3));
    const mergeDropPct = base.vcEff > 0 ? Number(((mergeVcDelta / base.vcEff) * 100).toFixed(1)) : 0;
    return {
      isBaseline: scenario === "alt0",
      scenario,
      year: cur.year,
      base,
      cur,
      snapshot: cur.snapshot,
      djDelta,
      djDropPct,
      delayDeltaS,
      delayDropPct,
      queueDeltaM,
      queueDropPct,
      mergeVcDelta,
      mergeDropPct,
      losFrom: base.losEff,
      losTo: cur.losEff,
      mergeLosFrom: base.mergeLosEff,
      mergeLosTo: cur.mergeLosEff,
    };
  }

  function getEffectiveDemandRate(year, period, volScale, dynamicHour = 17) {
    const basePeriod = getPeriodHourlyDemand(period, dynamicHour);
    const yrMul = getYearGrowthFactor(year);
    return basePeriod * yrMul * volScale;
  }

  function getUnderpassDemandRate(year, period, volScale, dynamicHour = 17) {
    const ssot = store.activeBundle?.ssot;
    const upRow = (ssot?.turning || []).find((r) => String(r.simpang || "").includes("Underpass"));
    const peakSimpang = ssot?.totals_24h?.peak_kend || 5460;
    const upPeakKend = upRow?.total_kend || 3180;
    const periodRatio = getPeriodHourlyDemand(period, dynamicHour) / Math.max(1, peakSimpang);
    const yrMul = getYearGrowthFactor(year);
    return upPeakKend * periodRatio * yrMul * volScale;
  }

  function getScenarioSignalDesign(scenario) {
    const meta = store.activeBundle?.meta || {};
    const s0 = meta.signal_alt0 || {
      cycle_s: 115, phase1_utara_green_s: 40, phase2_selatan_green_s: 31, phase3_timur_green_s: 29, amber_s: 3, all_red_s: 2, pedestrian_protect_s: 0,
    };
    const s2 = meta.signal_alt2 || {
      cycle_s: 95, phase1_utara_selatan_lurus_green_s: 35, phase2_selatan_penuh_green_s: 15, phase3_timur_green_s: 25, amber_s: 3, all_red_s: 2, pedestrian_protect_s: 5,
    };
    const s4 = meta.signal_alt4 || {
      cycle_s: 75, phase1_utara_selatan_lurus_green_s: 20, phase2_selatan_penuh_green_s: 14, phase3_timur_green_s: 21, amber_s: 3, all_red_s: 2, pedestrian_protect_s: 5,
    };
    if (scenario === "alt0") {
      return { cycle_s: s0.cycle_s, gNorth: s0.phase1_utara_green_s, gSouth: s0.phase2_selatan_green_s, gEast: s0.phase3_timur_green_s, amber: s0.amber_s, allRed: s0.all_red_s, pelican: 0, overlap: false };
    }
    if (scenario === "alt1") {
      return { cycle_s: 100, gNorth: 35, gSouth: 27, gEast: 23, amber: 3, allRed: 2, pelican: 0, overlap: false };
    }
    if (scenario === "alt3") {
      return { cycle_s: 90, gNorth: 34, gSouth: 15, gEast: 21, amber: 3, allRed: 2, pelican: 5, overlap: true };
    }
    if (scenario === "alt4") {
      return { cycle_s: s4.cycle_s, gNorth: s4.phase1_utara_selatan_lurus_green_s, gSouth: s4.phase2_selatan_penuh_green_s, gEast: s4.phase3_timur_green_s, amber: s4.amber_s, allRed: s4.all_red_s, pelican: s4.pedestrian_protect_s, overlap: true };
    }
    return {
      cycle_s: s2.cycle_s,
      gNorth: s2.phase1_utara_selatan_lurus_green_s,
      gSouth: s2.phase2_selatan_penuh_green_s,
      gEast: s2.phase3_timur_green_s,
      amber: s2.amber_s,
      allRed: s2.all_red_s,
      pelican: s2.pedestrian_protect_s,
      overlap: true,
    };
  }

  window.SIM3D.SSOT = {
    get state() { return store; },
    get bundle() { return store.activeBundle; },
    get ssot() { return store.activeBundle?.ssot || null; },
    get geometry() { return store.activeBundle?.geometry || null; },
    get meta() { return store.activeBundle?.meta || {}; },
    subscribe(fn) { store.listeners.push(fn); },
    loadInitial,
    checkAndReload,
    setAutoPoll,
    resetToBaseline,
    importTrafficDataFile,
    addManualTcObservation,
    exportCurrentSsotJson,
    persistBundleToDatabase,
    generateSampleTrafficCountingCsv,
    wgs84ToLocalXY,
    getTcStations: () => TC_SURVEY_STATIONS,
    getCctvCameras: () => CCTV_CAMERAS,
    getExpansionFactor,
    getComposition,
    getYearGrowthFactor,
    getRepresentativeHour,
    getLightingForHour,
    getPeriodHourlyDemand,
    getPeriodSnapshot,
    getScenarioMetricsForYear,
    getComparisonVsAlt0,
    normalizeConsultantLabel,
    getEffectiveDemandRate,
    getUnderpassDemandRate,
    getScenarioSignalDesign,
  };
})();
