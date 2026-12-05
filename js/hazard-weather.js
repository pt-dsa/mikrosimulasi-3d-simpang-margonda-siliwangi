/* ============================================================================
   KAJIAN 1 - LAYER KEBENCANAAN, DELINIASI GENANGAN & CUACA REALTIME (v5.4)
   - Deliniasi tervalidasi dari Peta 4 Laporan Akhir (10_zona_rawan_genangan_drainase.shp)
   - Integrasi Hybrid Realtime: Open-Meteo Live Weather & GloFAS Flood, PetaBencana.id,
     serta BMKG (adm4 32.76.01.1008) & BNPB InaRISK / BPBD Kota Depok.
   ============================================================================ */

(function () {
  "use strict";
  window.SIM3D = window.SIM3D || {};

  const DEPOK_LAT = -6.399085;
  const DEPOK_LON = 106.819767;
  const BMKG_ADM4 = "32.76.01.1008";

  const state = {
    data: null,
    floodPolys: [], // { id, rings: [ [[x,y],...] ], bbox: { minX, maxX, minY, maxY } }
    realtime: {
      loadedAt: null,
      loading: false,
      weatherModeLive: "clear",
      sourceSummary: "Memuat data cuaca & kebencanaan realtime...",
      openMeteo: null,
      glofas: null,
      bmkg: null,
      petaBencana: null,
    },
    listeners: [],
  };

  function notify() {
    for (let i = 0; i < state.listeners.length; i++) {
      try { state.listeners[i](state); } catch (e) {}
    }
  }

  function decodeWmoCode(code) {
    const c = Number(code);
    if (!Number.isFinite(c)) return { desc: "Cerah Berawan", mode: "clear" };
    if (c === 0) return { desc: "Cerah", mode: "clear" };
    if (c <= 3) return { desc: "Berawan", mode: "clear" };
    if (c === 45 || c === 48) return { desc: "Berkabut", mode: "clear" };
    if ((c >= 51 && c <= 57) || c === 61 || c === 80) return { desc: "Hujan Ringan", mode: "light" };
    if (c === 63 || c === 65 || c === 81 || c === 82 || c >= 95) return { desc: "Hujan Deras / Badai", mode: "heavy" };
    return { desc: "Berawan / Hujan Lokal", mode: "light" };
  }

  function mapBmkgDescToMode(desc) {
    const t = String(desc || "").toLowerCase();
    if (t.includes("lebat") || t.includes("petir") || t.includes("deras") || t.includes("badai")) return "heavy";
    if (t.includes("hujan") || t.includes("gerimis")) return "light";
    return "clear";
  }

  function buildFloodSpatialIndex(data) {
    state.floodPolys = [];
    const zones = data?.zones || [];
    for (const z of zones) {
      if (z.id !== "GEN_01" && z.id !== "GEN_02") continue;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const ring of z.rings || []) {
        for (const [x, y] of ring) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      state.floodPolys.push({ id: z.id, rings: z.rings || [], bbox: { minX, maxX, minY, maxY } });
    }
  }

  function pointInRing(px, py, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  // Three.js (x, z) -> local map (x, y = -z)
  function isPointInFloodZone(x, z) {
    const py = -z;
    for (let i = 0; i < state.floodPolys.length; i++) {
      const fp = state.floodPolys[i];
      const bb = fp.bbox;
      if (x < bb.minX || x > bb.maxX || py < bb.minY || py > bb.maxY) continue;
      for (let r = 0; r < fp.rings.length; r++) {
        if (pointInRing(x, py, fp.rings[r])) return fp.id;
      }
    }
    return null;
  }

  function getRainTrafficImpact(weatherMode, scenario) {
    const w = weatherMode === "live" ? state.realtime.weatherModeLive : weatherMode;
    const hasDrainUpgrade = scenario === "alt2" || scenario === "alt3" || scenario === "alt4";
    if (w === "heavy") {
      if (hasDrainUpgrade) {
        return {
          mode: "heavy",
          speedFactor: 0.90,
          floodSpeedFactor: 0.87,
          capacityFactor: 0.92,
          floodDepthRatio: 0.22,
          depthText: "Terkendali (<10 cm, U-Ditch 60x80 HD)",
          levelLabel: "Hujan Deras (Drainase Alt 2-4 Terkendali)",
        };
      }
      return {
        mode: "heavy",
        speedFactor: 0.82,
        floodSpeedFactor: 0.62,
        capacityFactor: 0.72,
        floodDepthRatio: 1.0,
        depthText: "Genangan 20-40 cm (Hambatan Tinggi)",
        levelLabel: "Hujan Deras (Genangan 20-40 cm di GEN_01/GEN_02)",
      };
    }
    if (w === "light") {
      if (hasDrainUpgrade) {
        return {
          mode: "light",
          speedFactor: 0.94,
          floodSpeedFactor: 0.92,
          capacityFactor: 0.96,
          floodDepthRatio: 0.12,
          depthText: "Permukaan Basah (Limpasan Lancar)",
          levelLabel: "Hujan Ringan (Drainase U-Ditch 60x80 HD Lancar)",
        };
      }
      return {
        mode: "light",
        speedFactor: 0.90,
        floodSpeedFactor: 0.78,
        capacityFactor: 0.88,
        floodDepthRatio: 0.48,
        depthText: "Genangan Awal 10-18 cm",
        levelLabel: "Hujan Ringan (Genangan Awal GEN_01/GEN_02)",
      };
    }
    return {
      mode: "clear",
      speedFactor: 1.0,
      floodSpeedFactor: 1.0,
      capacityFactor: 1.0,
      floodDepthRatio: 0.0,
      depthText: "Kering (Zona Indikasi Deliniasi Laporan)",
      levelLabel: "Cerah / Jalan Kering",
    };
  }

  async function fetchJsonSafe(url, timeoutMs = 6000) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const resp = await fetch(url, { cache: "no-store", signal: ctrl?.signal });
      if (!resp.ok) return null;
      return await resp.json();
    } catch (e) {
      return null;
    } finally {
      if (tid) clearTimeout(tid);
    }
  }

  async function loadDisasterData() {
    if (state.data) return state.data;
    try {
      const resp = await fetch("./data/disaster_hazard_data.json", { cache: "no-store" });
      if (resp.ok) {
        const d = await resp.json();
        if (d && Array.isArray(d.zones)) {
          state.data = d;
          buildFloodSpatialIndex(d);
        }
      }
    } catch (e) {}
    notify();
    return state.data;
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async function refreshRealtime() {
    if (state.realtime.loading) return state.realtime;
    state.realtime.loading = true;
    notify();

    const hasBackend = Boolean(window.SIM3D.SSOT?.state?.hasFastApiBackend);
    const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${DEPOK_LAT}&longitude=${DEPOK_LON}&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m&timezone=Asia%2FJakarta`;
    const flUrl = `https://flood-api.open-meteo.com/v1/flood?latitude=${DEPOK_LAT}&longitude=${DEPOK_LON}&daily=river_discharge,river_discharge_mean,river_discharge_max&forecast_days=3`;
    const pbUrl = "https://data.petabencana.id/reports?timeperiod=604800";

    function updateLiveWeatherMode() {
      if (state.realtime.bmkg?.ok) state.realtime.weatherModeLive = state.realtime.bmkg.mode;
      else if (state.realtime.openMeteo?.ok) state.realtime.weatherModeLive = state.realtime.openMeteo.mode;
      else state.realtime.weatherModeLive = "clear";
    }

    const pOm = fetchJsonSafe(omUrl, 5000).then((omRes) => {
      if (omRes && omRes.current) {
        const cur = omRes.current;
        const wInfo = decodeWmoCode(cur.weather_code);
        const rainMm = Number(cur.rain ?? cur.precipitation ?? 0);
        let mode = wInfo.mode;
        if (rainMm >= 5.0) mode = "heavy";
        else if (rainMm >= 0.4) mode = "light";
        state.realtime.openMeteo = {
          ok: true,
          tempC: Number(cur.temperature_2m ?? 0),
          humidityPct: Number(cur.relative_humidity_2m ?? 0),
          rainMm,
          windKmh: Number(cur.wind_speed_10m ?? 0),
          desc: wInfo.desc,
          mode,
          time: cur.time || "",
        };
      } else {
        state.realtime.openMeteo = { ok: false, note: "Tidak dapat dijangkau (mode offline/dibatasi jaringan)." };
      }
      updateLiveWeatherMode();
      notify();
    });

    const pFl = fetchJsonSafe(flUrl, 5000).then((flRes) => {
      if (flRes && flRes.daily && Array.isArray(flRes.daily.river_discharge)) {
        const qNow = Number(flRes.daily.river_discharge[0] ?? 0);
        const qMean = Number(flRes.daily.river_discharge_mean?.[0] ?? qNow);
        const qMax = Number(flRes.daily.river_discharge_max?.[0] ?? qNow);
        const ratio = qMean > 0 ? qNow / qMean : 1.0;
        const status = ratio >= 1.6 ? "Waspada Debit Tinggi" : ratio >= 1.2 ? "Meningkat" : "Normal";
        state.realtime.glofas = { ok: true, dischargeM3s: qNow, meanM3s: qMean, maxM3s: qMax, ratio, status };
      } else {
        state.realtime.glofas = { ok: false, note: "Layanan GloFAS tidak terjangkau." };
      }
      notify();
    });

    const pPb = fetchJsonSafe(pbUrl, 5000).then((pbRes) => {
      if (pbRes && pbRes.result && pbRes.result.objects && pbRes.result.objects.output) {
        const geoms = pbRes.result.objects.output.geometries || [];
        let nearDepok = 0;
        let totalFlood = 0;
        for (const g of geoms) {
          const dtype = String(g.properties?.disaster_type || "flood").toLowerCase();
          if (dtype !== "flood") continue;
          totalFlood++;
          const coords = g.coordinates;
          if (Array.isArray(coords) && coords.length >= 2) {
            const dKm = haversineKm(DEPOK_LAT, DEPOK_LON, Number(coords[1]), Number(coords[0]));
            if (dKm <= 12.0) nearDepok++;
          }
        }
        state.realtime.petaBencana = {
          ok: true,
          totalIndonesia7d: totalFlood,
          nearDepok12km: nearDepok,
          status: nearDepok > 0 ? `${nearDepok} laporan banjir (radius 12 km)` : "Nihil laporan banjir radius 12 km (7 hari)",
        };
      } else {
        state.realtime.petaBencana = { ok: false, status: "Portal PetaBencana.id dapat dipantau melalui tautan resmi." };
      }
      notify();
    });

    const pBmkg = (hasBackend ? fetchJsonSafe("/api/bmkg-weather", 5000) : Promise.resolve(null)).then((bmkgRes) => {
      if (bmkgRes && bmkgRes.ok && bmkgRes.current) {
        state.realtime.bmkg = {
          ok: true,
          adm4: BMKG_ADM4,
          lokasi: bmkgRes.lokasi || "Kec. Pancoran Mas, Kota Depok",
          desc: bmkgRes.current.weather_desc || "Cerah Berawan",
          tempC: bmkgRes.current.t,
          humidityPct: bmkgRes.current.hu,
          windKmh: bmkgRes.current.ws,
          localTime: bmkgRes.current.local_datetime || "",
          mode: mapBmkgDescToMode(bmkgRes.current.weather_desc),
        };
      } else {
        state.realtime.bmkg = {
          ok: false,
          adm4: BMKG_ADM4,
          note: hasBackend
            ? "Endpoint BMKG sedang tidak merespons (akses langsung melalui portal resmi BMKG)."
            : "Mode statis GitHub Pages (CORS BMKG); cuaca live diambil dari Open-Meteo & tautan resmi BMKG.",
        };
      }
      updateLiveWeatherMode();
      notify();
    });

    await Promise.allSettled([pOm, pFl, pPb, pBmkg]);
    updateLiveWeatherMode();
    state.realtime.loadedAt = new Date();
    state.realtime.loading = false;
    notify();
    return state.realtime;
  }

  window.SIM3D.HazardWeather = {
    get state() { return state; },
    get data() { return state.data; },
    get realtime() { return state.realtime; },
    subscribe(fn) { state.listeners.push(fn); },
    loadDisasterData,
    refreshRealtime,
    isPointInFloodZone,
    getRainTrafficImpact,
  };
})();
