/* ==========================================================================
   js/app.js - KAJIAN_1 (Simpang Jl. Margonda Raya - Jl. Siliwangi)
   Koordinator Utama WebApp Mikrosimulasi 3D:
   - Geometri Real OSM Simpang 3 + Underpass Dewi Sartika + Merge Nose + KRL
   - 5+1 Preset Kamera, Kompas Utara (U), Toggle Putar/Geser (Pan)
   - Switching 5 Skenario (Alt 0-4), APILL 3 Fase/Overlap + Pelican 5d
   - Proyeksi Dinamis 20 Tahun (2026-2046) & Profil 24 Jam SSOT (ZERO hardcode)
   ========================================================================== */
(() => {
  "use strict";

  const CFG = {
    scenario: "alt0",
    year: "2026",
    period: "pagi",
    playing: true,
    speedMul: 1.0,
    cycleLen: 115,
    greenNorth: 40,
    pelicanSec: 0,
    overlapEnabled: false,
    volScale: 1.0,
    frictionPct: 75,
    lighting: "day",
    lightingManualOverride: false,
    weatherMode: "clear",
    showDisasterLayer: false,
    showSatellite: true,
    autoZoomScenario: true,
    showScenarioHotspots: true,
    showTcPins: false,
    showCctvPins: true,
    showDirectionSigns: true,
    showLabelsMain: true,
    showLabelsDetail: false,
    showBuildings: true,
    showKrl: true,
    showHeatmap: true,
    showGmapsTraffic: true,
    gmapsProfile: "peak_observed",
    gmapsMode: "scenario",
    gmapsDay: "all",
    gmapsSession: "pagi",
    gmapsHour: 7,
    tcDashDay: "avg7",
    tcDashNode: "simpang3",
    camPreset: "iso",
    navMode: "orbit",
    ssotMiniTab: "apill",
    scCardTab: "awam",
  };

  let renderer, scene, camera, controls, lights, worldRefs, engine;
  let telemetryHistory = [];
  let lastHudUpdate = 0;
  let lastChartDraw = 0;
  let lastMeasuredFps = 60;
  let lastSigVisualKey = "";
  let dtSmooth = 0.0167;
  const frameSamplesMs = [];
  let cachedWrapW = 800;
  let cachedWrapH = 600;
  let cameraDirty = true;
  let lastCycle24Hour = -1;
  let toastTimer = null;
  let activeCamAnim = null;
  let activeHotspots = [];
  let activeTcPins = [];
  let activeCctvPins = [];
  let activeDirectionBadges = [];
  let activeHazardPins = [];
  let activeCctvCamId = "10109018";
  let activeHlsInstance = null;
  let activeCctvStreamIp = null;
  let cctvHeartbeatTimer = null;
  let cctvSelectSeq = 0;
  let hlsScriptPromise = null;
  let lastClassCounts = null;
  let hovercardHideTimer = null;
  let userToggledScenarioCard = false;
  let activeMobileDrawer = null;
  const _lastHtmlCache = new Map();
  const SSOT_ABBR_HTML = '<abbr class="abbr-term" tabindex="0" data-abbr="Database Kajian">Database Kajian</abbr>';
  const OSM_ABBR_HTML = '<abbr class="abbr-term" tabindex="0" data-abbr="OSM">OSM</abbr>';
  function setHtmlCached(id, html) {
    if (_lastHtmlCache.get(id) === html) return;
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = html;
      _lastHtmlCache.set(id, html);
    }
  }
  let activeHoverTrigger = null;
  let gmapsTrafficData = null;
  let gmapsSweepTimer = null;
  let primaryTc7dOverride = null;
  const TC7D_STORAGE_KEY = "sim3d-ms-tc7d-primary-v1";
  const _projVec = new THREE.Vector3();
  const _projVec2 = new THREE.Vector3();
  const _tmpCamDir = new THREE.Vector3();
  const _uiTextCache = {};
  const _occupiedRects = [];

  function setTextCached(id, txt) {
    const s = String(txt);
    if (_uiTextCache[id] === s) return;
    const el = document.getElementById(id);
    if (el) {
      el.textContent = s;
      _uiTextCache[id] = s;
    }
  }

  function showToast(msg, durationMs = 3400) {
    const el = document.getElementById("toastBanner");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, durationMs);
  }

  function getActiveTheme() {
    return document.querySelector('meta[name="color-scheme"]')?.content === "dark" ? "dark" : "light";
  }

  function applyTheme(theme, syncSceneLighting = true) {
    const normalized = theme === "dark" ? "dark" : "light";
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = normalized;
    try { localStorage.setItem("sim3d-ms-color-scheme", normalized); } catch (e) {}

    if (syncSceneLighting && scene && lights && worldRefs) {
      const targetLight = normalized === "dark" ? "night" : "day";
      CFG.lighting = targetLight;
      const sel = document.getElementById("lightSelect");
      if (sel) sel.value = targetLight;
      window.SIM3D.World.applySceneLighting(targetLight, scene, lights, worldRefs, CFG.weatherMode);
      if (engine?.setEnvironmentMap && window.SIM3D.VehicleModels?.getProceduralEnvMap) {
        engine.setEnvironmentMap(window.SIM3D.VehicleModels.getProceduralEnvMap(renderer, targetLight));
      }
      if (engine?.syncVehicleInstances) engine.syncVehicleInstances(CFG);
    }
    drawLiveChart();
    window.SIM3D.Dashboard.refresh();
  }

  /* ------------------------------------------------------------------------
     APILL 3-Leg + Pelican Signal Readout & 3D Gantry Bulb Synchronization
     ------------------------------------------------------------------------ */
  function syncApillControlBounds() {
    const p = window.SIM3D.Engine.computePhaseDurations(CFG);
    CFG.cycleLen = p.cycleLen;
    CFG.greenNorth = p.gNorth;
    CFG.pelicanSec = p.pelican;
    CFG.overlapEnabled = p.overlap;

    const chkOverlap = document.getElementById("chkOverlap");
    const rngCycle = document.getElementById("rngCycle");
    const lblCycle = document.getElementById("lblCycle");
    const rngGreenNorth = document.getElementById("rngGreenNorth");
    const lblGreenNorth = document.getElementById("lblGreenNorth");
    const rngPelican = document.getElementById("rngPelican");
    const lblPelican = document.getElementById("lblPelican");

    if (chkOverlap) chkOverlap.checked = CFG.overlapEnabled;
    if (rngCycle) rngCycle.value = String(CFG.cycleLen);
    if (lblCycle) lblCycle.textContent = `${CFG.cycleLen} det`;
    if (rngGreenNorth) {
      rngGreenNorth.min = String(p.minGNorth || 20);
      rngGreenNorth.max = String(p.maxGNorth || 50);
      rngGreenNorth.value = String(CFG.greenNorth);
    }
    if (lblGreenNorth) lblGreenNorth.textContent = `${CFG.greenNorth} det`;
    if (rngPelican) rngPelican.value = String(CFG.pelicanSec);
    if (lblPelican) lblPelican.textContent = `${CFG.pelicanSec} det`;
    return p;
  }

  function updatePhaseBreakdown() {
    const p = syncApillControlBounds();
    const barEl = document.getElementById("phaseVisualBar");
    if (barEl) {
      const total = Math.max(1, p.cycleLen);
      const segs = [
        { cls: "seg-f1", lbl: `F1 ${p.gNorth}d`, val: p.gNorth, title: `Fase 1 Utara (${p.gNorth} detik)` },
        { cls: "seg-f2", lbl: `F2 ${p.gSouth}d`, val: p.gSouth, title: `Fase 2 Selatan (${p.gSouth} detik)` },
        { cls: "seg-f3", lbl: `F3 ${p.gEast}d`, val: p.gEast, title: `Fase 3 Siliwangi (${p.gEast} detik)` },
        { cls: "seg-lost", lbl: `L ${p.lost}d`, val: p.lost, title: `Waktu Hilang Amber+All-Red (${p.lost} detik)` },
      ];
      if (p.pelican > 0) {
        segs.push({ cls: "seg-pel", lbl: `P ${p.pelican}d`, val: p.pelican, title: `Proteksi Pelican (${p.pelican} detik)` });
      }
      barEl.innerHTML = segs
        .map((s) => `<span class="phase-seg ${s.cls}" style="width:${((s.val / total) * 100).toFixed(2)}%" title="${s.title}">${s.val >= 9 ? s.lbl : ""}</span>`)
        .join("");
    }
    const el = document.getElementById("phaseBreakdown");
    if (!el) return;
    const head = p.overlap
      ? `<strong>Siklus ${p.cycleLen}d (Overlap)</strong> &middot; Sel. Lurus efektif ${p.gSouthStraight}d`
      : `<strong>Siklus ${p.cycleLen}d (3 Fase Murni)</strong>`;
    const detail = p.overlap
      ? `F1 Utara+Sel.Lurus ${p.gNorth}d | F2 Sel.Penuh ${p.gSouth}d | F3 Timur ${p.gEast}d | Lost ${p.lost}d | Pelican ${p.pelican}d`
      : `F1 Utara ${p.gNorth}d | F2 Selatan ${p.gSouth}d | F3 Timur ${p.gEast}d | Lost ${p.lost}d | Pelican ${p.pelican}d`;
    el.innerHTML = `<div class="pb-head">${head}</div><div class="pb-detail">${detail}</div>`;
    window.SIM3D.Glossary?.decorate?.(el);
  }

  const SIG_ON_COLS = [0xff2a2a, 0xffb800, 0x22ff66];
  const SIG_OFF_COLS = [0x3b0a0a, 0x3b2a00, 0x063b17];

  function updateSignalVisuals(force = false) {
    if (!engine || !worldRefs) return;
    const sN = engine.getSignalState(CFG, "north");
    const sSL = engine.getSignalState(CFG, "southStraight");
    const sSR = engine.getSignalState(CFG, "southRight");
    const sE = engine.getSignalState(CFG, "east");
    const sM = engine.getSignalState(CFG, "midblock");

    const sigKey = `${sN.state}:${sN.rem}:${sN.pedActive ? Math.ceil(sN.pedRem) : 0}|${sSL.state}:${sSL.rem}|${sSR.state}:${sSR.rem}|${sE.state}:${sE.rem}|${sM.state}:${sM.pedActive ? Math.ceil(sM.pedRem) : 0}|${CFG.overlapEnabled ? 1 : 0}`;
    if (!force && sigKey === lastSigVisualKey) return;
    lastSigVisualKey = sigKey;

    const applyGantry = (list, st) => {
      if (!list || !list.length) return;
      const idx = { RED: 0, AMBER: 1, GREEN: 2 }[st];
      list.forEach((bulbs) => bulbs.forEach((b, i) => b.material.color.setHex(i === idx ? SIG_ON_COLS[i] : SIG_OFF_COLS[i])));
    };

    applyGantry(worldRefs.signalBulbs.north, sN.state);
    applyGantry(worldRefs.signalBulbs.southStraight, sSL.state);
    applyGantry(worldRefs.signalBulbs.southRight, sSR.state);
    applyGantry(worldRefs.signalBulbs.east, sE.state);
    applyGantry(worldRefs.signalBulbs.midblock, sM.state);

    // Per-zebra pedestrian signal lenses are synchronized per leg inside sim-engine.js (pedSignalByZebra)
    const pedOn = Boolean(sN.pedActive);
    const midPedOn = Boolean(sM.pedActive);
    const pedBadge = document.getElementById("pedPhaseBadge");
    if (pedBadge) {
      pedBadge.hidden = !(pedOn || midPedOn);
      const pedLbl = document.getElementById("lblPedPhase");
      if (pedLbl) {
        const nextTxt = pedOn
          ? `PELICAN SIMPANG (${Math.ceil(sN.pedRem)}d)`
          : midPedOn
            ? `PELICAN INTERAKSI SPACE (${Math.ceil(sM.pedRem)}d)`
            : "";
        if (nextTxt && pedLbl.dataset.rawTxt !== nextTxt) {
          pedLbl.dataset.rawTxt = nextTxt;
          pedLbl.textContent = nextTxt;
          window.SIM3D.Glossary?.decorate?.(pedLbl);
        }
      }
    }

    const colCss = { GREEN: "#10b981", AMBER: "#f59e0b", RED: "#ef4444" };
    const txtId = { GREEN: "HIJAU", AMBER: "KUNING", RED: "MERAH" };
    const setHud = (dotId, lblId, sigObj, suffix = "") => {
      const dot = document.getElementById(dotId);
      const lbl = document.getElementById(lblId);
      if (dot) dot.style.background = colCss[sigObj.state];
      if (lbl) lbl.textContent = `${txtId[sigObj.state]}${suffix} (${sigObj.rem}d)`;
    };

    setHud("dotNorth", "lblSigNorth", sN);
    const southDisplay = sSR.state === "GREEN" ? sSR : sSL;
    const southTag = CFG.overlapEnabled && sSL.state === "GREEN" && sSR.state !== "GREEN" ? " Lurus" : "";
    setHud("dotSouth", "lblSigSouth", southDisplay, southTag);
    setHud("dotEast", "lblSigEast", sE);
  }

  /* ------------------------------------------------------------------------
     Map Navigation Helpers: North Compass + Pan/Orbit Toggle + Zoom
     ------------------------------------------------------------------------ */
  function setNavMode(mode) {
    CFG.navMode = mode === "pan" ? "pan" : "orbit";
    const btn = document.getElementById("btnNavMode");
    const iconEl = document.getElementById("navModeIcon");
    const lblEl = document.getElementById("navModeLabel");
    const canvas = document.getElementById("simCanvas");

    if (CFG.navMode === "pan") {
      controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
      btn?.classList.add("pan-active");
      if (btn) btn.dataset.mode = "pan";
      if (iconEl) iconEl.innerHTML = "&#10021;";
      if (lblEl) lblEl.textContent = "Geser";
      canvas?.classList.add("mode-pan");
    } else {
      controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
      btn?.classList.remove("pan-active");
      if (btn) btn.dataset.mode = "orbit";
      if (iconEl) iconEl.innerHTML = "&#8635;";
      if (lblEl) lblEl.textContent = "Putar";
      canvas?.classList.remove("mode-pan");
    }
  }

  function resetNorthUp() {
    const offset = camera.position.clone().sub(controls.target);
    const horiz = Math.hypot(offset.x, offset.z);
    camera.position.set(controls.target.x, controls.target.y + offset.y, controls.target.z + Math.max(1, horiz));
    controls.update();
    showToast("Orientasi kamera diatur ulang ke Arah Utara di Atas (North-Up).");
  }

  function zoomCamera(factor) {
    const offset = camera.position.clone().sub(controls.target);
    const nextDist = Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor));
    offset.setLength(nextDist);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }

  function updateCompassNeedle() {
    const needle = document.getElementById("compassNeedle");
    if (!needle || !controls) return;
    needle.style.transform = `rotate(${((controls.getAzimuthalAngle() * 180) / Math.PI).toFixed(1)}deg)`;
  }

  function updateTimeContextBadges() {
    const dynHr = engine?.state?.dynamicHour ?? 17;
    const snap = window.SIM3D.SSOT.getPeriodSnapshot
      ? window.SIM3D.SSOT.getPeriodSnapshot(CFG.year, CFG.period, CFG.volScale, dynHr)
      : null;
    if (!snap) return;

    const yrEl = document.getElementById("lblTimeYear");
    const perEl = document.getElementById("lblTimePeriod");
    const volEl = document.getElementById("lblTimeVolume");
    if (yrEl) {
      const gStr = snap.growthPct > 0.1 ? `+${snap.growthPct.toFixed(1).replace(".", ",")}%` : "Dasar";
      setTextCached("lblTimeYear", `${snap.year} (${gStr})`);
    }
    if (perEl) setTextCached("lblTimePeriod", snap.periodLabel);
    if (volEl) {
      setTextCached("lblTimeVolume", `${snap.simpKendHr.toLocaleString("id-ID")} kend/j (${Math.round(snap.simpSmpHr).toLocaleString("id-ID")} smp/j)`);
    }
    return snap;
  }

  function syncCycle24LightingIfAuto(forceApply = false) {
    if (!scene || !lights || !worldRefs || CFG.lightingManualOverride) return;
    const hrForLight = CFG.period === "cycle24"
      ? (engine?.state?.dynamicHour ?? CFG.gmapsHour ?? 7)
      : window.SIM3D.SSOT.getRepresentativeHour(CFG.period, CFG.gmapsHour ?? 7);
    const targetLight = window.SIM3D.SSOT.getLightingForHour(hrForLight);
    if (forceApply || CFG.lighting !== targetLight) {
      CFG.lighting = targetLight;
      const sel = document.getElementById("lightSelect");
      if (sel) sel.value = targetLight;
      window.SIM3D.World.applySceneLighting(targetLight, scene, lights, worldRefs, CFG.weatherMode);
      if (engine?.setEnvironmentMap && window.SIM3D.VehicleModels?.getProceduralEnvMap) {
        engine.setEnvironmentMap(window.SIM3D.VehicleModels.getProceduralEnvMap(renderer, targetLight));
      }
      if (engine?.syncVehicleInstances) engine.syncVehicleInstances(CFG);
      renderer.shadowMap.needsUpdate = true;
    }
  }

  function mapHourToPeriod(hr) {
    const h = Math.max(0, Math.min(23, Math.round(Number(hr) || 0)));
    if (h >= 6 && h <= 8) return { period: "pagi", session: "pagi" };
    if (h >= 11 && h <= 13) return { period: "siang", session: "siang" };
    if (h >= 16 && h <= 18) return { period: "sore", session: "sore" };
    if (h >= 19 && h <= 22) return { period: "malam", session: "malam" };
    return { period: "cycle24", session: "all" };
  }

  function syncPeriodFromGmapsHour(hr, opts = {}) {
    const h = Math.max(0, Math.min(23, Math.round(Number(hr) || 0)));
    CFG.gmapsHour = h;
    const mapped = mapHourToPeriod(h);
    if (!opts.keepSession) CFG.gmapsSession = mapped.session;
    CFG.period = mapped.period;
    CFG.lightingManualOverride = false;
    const perSel = document.getElementById("periodSelect");
    if (perSel && perSel.value !== CFG.period) perSel.value = CFG.period;
    if (engine) {
      engine.state.dynamicHour = h;
      lastCycle24Hour = h;
    }
    syncCycle24LightingIfAuto(false);
    updateTimeContextBadges();
    renderSSOTBox();
    if (worldRefs) renderScenarioSpotlight(CFG.scenario);
    updateGmapsTrafficOverlay();
    window.SIM3D.Dashboard?.refresh?.();
  }

  function applyTimeContext(opts = {}) {
    const targetHour = CFG.period === "cycle24"
      ? (opts.reseed ? 5.5 : (engine?.state?.dynamicHour ?? 5.5))
      : window.SIM3D.SSOT.getRepresentativeHour(CFG.period, 7);
    if (CFG.period === "pagi" || CFG.period === "siang" || CFG.period === "sore" || CFG.period === "malam") {
      CFG.gmapsHour = Math.floor(targetHour);
      CFG.gmapsSession = CFG.period;
    } else {
      CFG.gmapsHour = Math.max(0, Math.min(23, Math.floor(targetHour)));
      CFG.gmapsSession = "all";
    }
    const perSel = document.getElementById("periodSelect");
    if (perSel && perSel.value !== CFG.period) perSel.value = CFG.period;
    if (engine) {
      if (opts.reseed) {
        telemetryHistory = [];
        const stats = engine.reseedForContext(CFG, worldRefs, targetHour, 56);
        lastCycle24Hour = Math.floor(engine.state.dynamicHour);
        lastHudUpdate = -1;
        updateSignalVisuals();
        if (stats) updateTelemetryUI(stats);
      } else if (CFG.period !== "cycle24") {
        engine.state.dynamicHour = targetHour;
      }
    }
    syncCycle24LightingIfAuto(true);
    const snap = updateTimeContextBadges();
    renderSSOTBox();
    if (worldRefs) renderScenarioSpotlight(CFG.scenario);
    updateGmapsTrafficOverlay();
    window.SIM3D.Dashboard.refresh();

    if (opts.announce && snap) {
      const m = window.SIM3D.SSOT.getScenarioMetricsForYear(
        CFG.scenario, CFG.year, CFG.period, engine?.state?.dynamicHour ?? targetHour, CFG.volScale
      );
      const gTag = snap.growthPct > 0.1 ? ` (+${snap.growthPct.toFixed(1).replace(".", ",")}%)` : " (Dasar)";
      const autoNote = CFG.period === "cycle24"
        ? (CFG.lightingManualOverride ? " · Pencahayaan diatur manual" : " · Transisi pencahayaan 24 jam otomatis")
        : "";
      showToast(
        `Tahun ${snap.year}${gTag} · ${snap.periodLabel}: Beban ${snap.simpKendHr.toLocaleString("id-ID")} kend/j | DJ Database Kajian ${m.djEff.toFixed(3).replace(".", ",")} (LOS ${m.losEff})${autoNote}.`,
        4200
      );
    }
  }

  /* ------------------------------------------------------------------------
     Live Telemetry, Chart & Right-Panel SSOT Benchmark (100% Dynamic!)
     ------------------------------------------------------------------------ */
  function updateTelemetryUI(stats) {
    if (engine.state.simTime - lastHudUpdate < 0.32) return;
    lastHudUpdate = engine.state.simTime;

    const sec = Math.floor(engine.state.simTime);
    const hh = String(Math.floor(sec / 3600)).padStart(2, "0");
    const mm = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    const dynHrInt = Math.floor(engine.state.dynamicHour);
    const dynMinInt = Math.floor((engine.state.dynamicHour - dynHrInt) * 60);
    const timeStr = CFG.period === "cycle24"
      ? `Jam ${String(dynHrInt).padStart(2, "0")}:${String(dynMinInt).padStart(2, "0")} WIB`
      : `${hh}:${mm}:${ss}`;
    setTextCached("lblSimTime", timeStr);

    if (CFG.period === "cycle24" && dynHrInt !== lastCycle24Hour) {
      lastCycle24Hour = dynHrInt;
      CFG.gmapsHour = Math.max(0, Math.min(23, dynHrInt));
      syncCycle24LightingIfAuto(false);
      updateTimeContextBadges();
      renderSSOTBox();
      if (worldRefs) renderScenarioSpotlight(CFG.scenario);
      updateGmapsTrafficOverlay();
      window.SIM3D.Dashboard.refresh();
    } else {
      updateTimeContextBadges();
    }

    const demandTotal =
      window.SIM3D.SSOT.getEffectiveDemandRate(CFG.year, CFG.period, CFG.volScale, engine.state.dynamicHour) +
      window.SIM3D.SSOT.getUnderpassDemandRate(CFG.year, CFG.period, CFG.volScale, engine.state.dynamicHour);
    const thrHr =
      engine.state.simTime > 8
        ? Math.round((engine.state.throughputCount / engine.state.simTime) * 3600)
        : Math.round(demandTotal * 0.84);

    setTextCached("kpiActive", stats.active);
    setTextCached("kpiThroughput", thrHr.toLocaleString("id-ID"));
    setTextCached("kpiSpeed", `${stats.avgSpeedKmh.toFixed(1).replace(".", ",")} km/j`);
    setTextCached("kpiDelay", `${stats.avgDelayS.toFixed(1).replace(".", ",")} det`);
    const qSimpVal = Math.round(stats.simpangQueueM || 0);
    const qMergeVal = Math.round(stats.mergeQueueM || 0);
    setTextCached("kpiQueueSimpang", `${qSimpVal} m`);
    setTextCached("kpiQueueMerge", `${qMergeVal} m`);
    const elQSimp = document.getElementById("kpiQueueSimpang");
    const elQMerge = document.getElementById("kpiQueueMerge");
    if (elQSimp && stats.simpangQueueBreakdown) {
      const sb = stats.simpangQueueBreakdown;
      elQSimp.title = `Kaki Utara: ${sb.north} m | Kaki Selatan: ${sb.south} m | Jl. Siliwangi: ${sb.east} m`;
    }
    if (elQMerge && stats.mergeQueueBreakdown) {
      const mb = stats.mergeQueueBreakdown;
      elQMerge.title = `Jalur Underpass: ${mb.underpass} m | Margonda Utara: ${mb.margondaNb} m`;
    }
    const elQSimpSub = document.getElementById("kpiQueueSimpangSub");
    const elQMergeSub = document.getElementById("kpiQueueMergeSub");
    if (elQSimpSub) {
      setTextCached("kpiQueueSimpangSub", stats.simpangQueueLeg || (qSimpVal >= 6 ? "Simpang 3" : "Lancar"));
      elQSimpSub.className = qSimpVal >= 95 ? "kpi-sub is-bad" : qSimpVal >= 35 ? "kpi-sub is-warn" : "kpi-sub";
    }
    if (elQMergeSub) {
      setTextCached("kpiQueueMergeSub", stats.mergeQueueLeg || (qMergeVal >= 6 ? "Jalur Underpass" : "Lancar"));
      elQMergeSub.className = qMergeVal >= 65 ? "kpi-sub is-bad" : qMergeVal >= 25 ? "kpi-sub is-warn" : "kpi-sub";
    }
    if (stats.classCounts) {
      lastClassCounts = stats.classCounts;
      updateVehicleCompositionUI(stats.classCounts);
    }

    const d = stats.avgDelayS;
    const los = d <= 5 ? "A" : d <= 15 ? "B" : d <= 25 ? "C" : d <= 40 ? "D" : d <= 60 ? "E" : "F";
    const losEl = document.getElementById("losGrade");
    const banEl = document.getElementById("losBanner");
    setTextCached("losGrade", los);
    const okLos = los === "A" || los === "B" || los === "C" || los === "D";
    if (banEl) banEl.style.borderColor = okLos ? "var(--accent-green)" : "var(--accent-red)";
    if (losEl) losEl.style.color = okLos ? "var(--accent-green)" : "var(--accent-red)";

    const mEl = document.getElementById("lblMergeStatus");
    if (stats.mergeQueueM > 95 || (CFG.scenario === "alt0" && stats.mergeQueueM > 55)) {
      setTextCached("lblMergeStatus", "KONFLIK");
      if (mEl) mEl.style.color = "var(--accent-red)";
    } else if (stats.mergeQueueM > 45) {
      setTextCached("lblMergeStatus", "PADAT");
      if (mEl) mEl.style.color = "var(--accent-amber)";
    } else {
      setTextCached("lblMergeStatus", "LANCAR");
      if (mEl) mEl.style.color = "var(--accent-green)";
    }

    telemetryHistory.push({
      t: sec,
      active: stats.active,
      throughput: thrHr,
      speed: Number(stats.avgSpeedKmh.toFixed(2)),
      delay: Number(stats.avgDelayS.toFixed(2)),
      qSimpang: Math.round(stats.simpangQueueM),
      qMerge: Math.round(stats.mergeQueueM),
      los,
    });
    if (telemetryHistory.length > 140) telemetryHistory.shift();
    const nowMs = performance.now();
    if (nowMs - lastChartDraw >= 550) {
      lastChartDraw = nowMs;
      drawLiveChart();
    }
  }

  function drawLiveChart() {
    const cvs = document.getElementById("liveChart");
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    const W = cvs.width, H = cvs.height;
    const isDark = getActiveTheme() === "dark";

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = isDark ? "#101724" : "#dde5ef";
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = isDark ? "rgba(148,163,184,0.16)" : "rgba(51,78,104,0.14)";
    ctx.lineWidth = 1;
    for (let y = 22; y < H; y += 26) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    const hist = telemetryHistory.slice(-55);
    if (hist.length >= 2) {
      ctx.strokeStyle = isDark ? "#2dd4bf" : "#0d9488";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      hist.forEach((p, idx) => {
        const x = (idx / (hist.length - 1)) * (W - 10) + 5;
        const y = H - 8 - Math.min(1, p.speed / 55) * (H - 24);
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.strokeStyle = isDark ? "#fbbf24" : "#d97706";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      hist.forEach((p, idx) => {
        const x = (idx / (hist.length - 1)) * (W - 10) + 5;
        const y = H - 8 - Math.min(1, Math.max(p.qSimpang, p.qMerge) / 260) * (H - 24);
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    ctx.font = "700 10px Calibri, sans-serif";
    ctx.fillStyle = isDark ? "#2dd4bf" : "#0d9488";
    ctx.fillText("Kecepatan (km/j)", 7, 13);
    ctx.fillStyle = isDark ? "#fbbf24" : "#b45309";
    ctx.fillText("Puncak Antrean (m)", 118, 13);
  }

  function renderSSOTBox() {
    const box = document.getElementById("ssotBox");
    const ssot = window.SIM3D.SSOT.ssot;
    if (!box || !ssot) return;

    const dynHr = engine?.state?.dynamicHour ?? 7;
    const snap = window.SIM3D.SSOT.getPeriodSnapshot(CFG.year, CFG.period, CFG.volScale, dynHr);
    const yrKey = ["2026", "2031", "2036", "2041", "2046"].includes(CFG.year) ? CFG.year : "2026";
    const yrShort = yrKey.slice(-2);
    const scKeys = ["alt0", "alt1", "alt2", "alt3", "alt4"];
    const scLabels = ["Alt 0", "Alt 1", "Alt 2*", "Alt 3", "Alt 4"];
    const activeScIdx = Math.max(0, scKeys.indexOf(CFG.scenario));
    const activeScTag = scLabels[activeScIdx] || "Alt 0";
    const activeEk = activeScIdx > 0 ? ssot.ekonomi?.[activeScIdx - 1] : null;
    const alt2Ek = ssot.ekonomi?.[1];
    const activeMca = ssot.mca_totals?.[scKeys[activeScIdx]];
    const mcaAlt2 = ssot.mca_totals?.alt2;
    const periodNote = `Beban ${snap.year} · ${snap.periodLabel}: ${snap.simpKendHr.toLocaleString("id-ID")} kend/j (${Math.round(snap.simpSmpHr).toLocaleString("id-ID")} smp/j)`;

    const mTip = (key, txt) => `<span class="metric-tip" tabindex="0" data-metric-key="${key}">${txt}</span>`;
    const ruasScMulMap = { alt0: 1.0, alt1: 0.94, alt2: 0.84, alt3: 0.78, alt4: 0.72 };
    const ruasScMul = ruasScMulMap[CFG.scenario] ?? 1.0;

    if (CFG.ssotMiniTab === "ruas") {
      const hsEks = ssot.hambatan_total?.skor_eksisting || 724;
      const hsTerk = ssot.hambatan_total?.skor_terkelola || 342;
      const hsAktif = CFG.scenario === "alt0" ? hsEks : CFG.scenario === "alt1" ? (hsEks * 0.68) : hsTerk;
      const hsKelas = hsAktif >= 500 ? "Tinggi" : hsAktif >= 300 ? "Sedang" : "Rendah";
      const rows = (ssot.kinerja_ruas_2026 || [])
        .map((r) => {
          const isSiliwangi = String(r.segmen || "").toLowerCase().includes("siliwangi");
          const isMargondaKartini = /margonda|kartini/i.test(String(r.segmen || ""));
          let segScMul = ruasScMul;
          if (CFG.scenario === "alt3" && isSiliwangi) segScMul = 0.66;
          if (CFG.scenario === "alt4" && isMargondaKartini) segScMul = 0.60;
          const vcDyn = Number((r.vc_ratio * snap.totalFactor * segScMul).toFixed(3));
          const losDyn = vcDyn <= 0.45 ? "B" : vcDyn <= 0.7 ? "C" : vcDyn <= 0.85 ? "D" : vcDyn <= 1.0 ? "E" : "F";
          return `<tr><td>${r.segmen.replace("Jl. ", "")}</td><td>${mTip("ruas_vc", r.vc_ratio.toFixed(3).replace(".", ","))}</td><td class="col-active-year">${mTip("ruas_vc", vcDyn.toFixed(3).replace(".", ","))}</td><td><strong>${losDyn}</strong></td></tr>`;
        })
        .join("");
      box.innerHTML = `
        <table>
          <thead><tr><th>Segmen Ruas</th><th>Puncak 26</th><th class="col-active-year">${activeScTag} '${yrShort}</th><th>LOS</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="ssot-highlight-pill">
          ${periodNote}<br/>Hambatan Samping (${activeScTag}): ${mTip("hambatan_samping", `${hsAktif.toFixed(1).replace(".", ",")} (${hsKelas})`)} | Eksisting ${hsEks.toFixed(1).replace(".", ",")}
        </div>`;
      window.SIM3D.Glossary?.decorate?.(box);
      return;
    }

    if (CFG.ssotMiniTab === "merge") {
      const rows = (ssot.kinerja_merge_underpass || [])
        .map((m, idx) => {
          const tag = scLabels[idx] || `Alt ${idx}`;
          const hl = idx === activeScIdx ? ' style="font-weight:800;color:var(--accent-green)"' : "";
          const met = window.SIM3D.SSOT.getScenarioMetricsForYear(scKeys[idx] || "alt2", yrKey, CFG.period, dynHr, CFG.volScale);
          return `<tr${hl}><td>${tag}</td><td>${mTip("merge_vc", m.vc_2026.toFixed(3).replace(".", ","))}</td><td class="col-active-year">${mTip("merge_vc", met.vcEff.toFixed(3).replace(".", ","))}</td><td>${met.mergeLosEff}</td></tr>`;
        })
        .join("");
      const actMerge = window.SIM3D.SSOT.getScenarioMetricsForYear(CFG.scenario, yrKey, CFG.period, dynHr, CFG.volScale);
      const actTaperM = ssot.kinerja_merge_underpass?.[activeScIdx]?.taper_m ?? 20;
      box.innerHTML = `
        <table>
          <thead><tr><th>Merge</th><th>Puncak 26</th><th class="col-active-year">${yrKey === "2026" ? "Aktif 26" : `V/C ${yrShort}`}</th><th>LOS</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="ssot-highlight-pill">
          ${periodNote}<br/>${activeScTag} V/C Merge (${yrKey}): ${mTip("merge_vc", `${actMerge.vcEff.toFixed(3).replace(".", ",")} (LOS ${actMerge.mergeLosEff}, Taper ${actTaperM} m)`)}.
        </div>`;
      window.SIM3D.Glossary?.decorate?.(box);
      return;
    }

    const rows = (ssot.proyeksi || [])
      .map((p, idx) => {
        const tag = scLabels[idx] || `Alt ${idx}`;
        const hl = idx === activeScIdx ? ' style="font-weight:800;color:var(--accent-green)"' : "";
        const met = window.SIM3D.SSOT.getScenarioMetricsForYear(scKeys[idx] || "alt2", yrKey, CFG.period, dynHr, CFG.volScale);
        return `<tr${hl}><td>${tag}</td><td>${mTip("dj", p.dj_2026.toFixed(3).replace(".", ","))}</td><td class="col-active-year">${mTip("dj", met.djEff.toFixed(3).replace(".", ","))}</td><td>${met.losEff}</td></tr>`;
      })
      .join("");

    let econPillHtml = "";
    if (activeEk) {
      const npvM = activeEk.npv / 1e9;
      const npvStr = npvM < 0 ? `-Rp${Math.abs(npvM).toFixed(2).replace(".", ",")} M` : `Rp${npvM.toFixed(2).replace(".", ",")} M`;
      const irrStr = Number(activeEk.irr_pct) < 0 ? "<0%" : `${activeEk.irr_pct.toFixed(1).replace(".", ",")}%`;
      const statusTag = Number(activeEk.bcr) >= 1 ? "LAYAK" : "TIDAK LAYAK";
      econPillHtml = `<div class="ssot-highlight-pill">
        ${periodNote}<br/>${activeScTag} (20 Thn): ${mTip("ekonomi_bcr", `BCR ${activeEk.bcr.toFixed(2).replace(".", ",")} | IRR ${irrStr}`)} | ${mTip("ekonomi_npv", `NPV ${npvStr}`)} | <strong>${statusTag}</strong> | ${mTip("mca_skor", `MCA ${activeMca ? activeMca.toFixed(2).replace(".", ",") : "-"}`)}
      </div>`;
    } else if (alt2Ek) {
      econPillHtml = `<div class="ssot-highlight-pill">
        ${periodNote}<br/>Alt 0 Baseline (Rp0): Tanpa Penanganan | Rekomendasi Alt 2*: ${mTip("ekonomi_bcr", `BCR ${alt2Ek.bcr.toFixed(2).replace(".", ",")}`)} | ${mTip("ekonomi_npv", `NPV Rp${(alt2Ek.npv / 1e9).toFixed(2).replace(".", ",")} M`)} | ${mTip("mca_skor", `MCA ${mcaAlt2 ? mcaAlt2.toFixed(2).replace(".", ",") : "-"}`)}
      </div>`;
    }

    box.innerHTML = `
      <table>
        <thead><tr><th>Skenario</th><th>Puncak 26</th><th class="col-active-year">${yrKey === "2026" ? "Aktif 26" : `DJ ${yrShort}`}</th><th>LOS</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${econPillHtml}`;
    window.SIM3D.Glossary?.decorate?.(box);
  }

  function updateVehicleCompositionUI(classCounts) {
    const comp = window.SIM3D.SSOT?.getComposition?.() || { sm: 0.55, mp: 0.35, au: 0.06, kb: 0.038, bus: 0.002 };
    const fmtPct = (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`;
    const cc = classCounts || lastClassCounts;
    const liveTotal = cc ? (cc.sm + cc.mp + cc.au + cc.kb + cc.bus) : 0;
    const rows = [
      { key: "sm", elId: "legSm", barId: "legBarSm" },
      { key: "mp", elId: "legMp", barId: "legBarMp" },
      { key: "au", elId: "legAu", barId: "legBarAu" },
      { key: "kb", elId: "legKb", barId: "legBarKb" },
      { key: "bus", elId: "legBus", barId: "legBarBus" },
    ];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const targetShare = comp[r.key] || 0;
      const liveCount = cc ? (cc[r.key] || 0) : 0;
      const liveShare = liveTotal > 0 ? liveCount / liveTotal : targetShare;
      const txtEl = document.getElementById(r.elId);
      const barEl = document.getElementById(r.barId);
      const nextHtml = liveTotal > 0
        ? `${fmtPct(liveShare)} (${liveCount}) &middot; ${SSOT_ABBR_HTML} ${fmtPct(targetShare)}`
        : `${SSOT_ABBR_HTML} ${fmtPct(targetShare)}`;
      setHtmlCached(r.elId, nextHtml);
      if (barEl) {
        barEl.style.width = `${Math.max(1.5, Math.min(100, liveShare * 100)).toFixed(1)}%`;
      }
    }
    setHtmlCached("legLiveBadge", liveTotal > 0 ? `${liveTotal} aktif &middot; Acuan ${SSOT_ABBR_HTML}` : `Acuan ${SSOT_ABBR_HTML}`);
  }

  function refreshDataStatusUI() {
    const store = window.SIM3D.SSOT.state;
    const ssot = window.SIM3D.SSOT.ssot;
    const meta = window.SIM3D.SSOT.meta || {};
    if (!ssot) return;

    updateVehicleCompositionUI(lastClassCounts);

    const badgeTxt = document.getElementById("dataStatusText");
    const syncDot = document.getElementById("headerSyncDot");
    const statusDot = document.getElementById("statusPillDot");
    if (badgeTxt) {
      const srcShort = store.isCustomOverride
        ? String(store.customLabel || "").replace(/</g, "&lt;")
        : `${SSOT_ABBR_HTML} | Simpang 3 + Underpass ${OSM_ABBR_HTML}`;
      setHtmlCached(
        "dataStatusText",
        `${srcShort} | Puncak: ${ssot.totals_24h.peak_kend.toLocaleString("id-ID")} kend/j | Merge: ${Number(meta.underpass_merge_m || 170.92).toFixed(2).replace(".", ",")} m`
      );
    }
    syncDot?.classList.toggle("custom", store.isCustomOverride);
    if (statusDot) statusDot.style.background = store.isCustomOverride ? "var(--accent-amber)" : "var(--accent-green)";

    document.getElementById("syncSourceLabel").textContent = store.isCustomOverride
      ? store.customLabel
      : "Analisis Database Kajian (2026)";
    document.getElementById("syncVersionHash").textContent = store.isCustomOverride ? "Data Kustom" : "Terverifikasi";
    document.getElementById("syncTimestamp").textContent = meta.exported_at_iso ? meta.exported_at_iso.replace("T", " ").slice(0, 19) : "-";
    document.getElementById("syncPeakFlow").textContent = `${ssot.totals_24h.peak_kend.toLocaleString("id-ID")} kend/jam (${ssot.totals_24h.total_kend.toLocaleString("id-ID")}/hr)`;
    document.getElementById("btnResetBaseline").hidden = !store.isCustomOverride;

    renderSSOTBox();
    if (worldRefs) {
      renderScenarioSpotlight(CFG.scenario);
      buildTcPins();
    }
    renderTcHistoryUI();
    window.SIM3D.Dashboard.refresh();
  }

  function projectOverlayGroup(items, layerEl, isVisible, displayVal, occupiedRects, allowDeclutter, filterFn) {
    if (!layerEl) return;
    if (!isVisible || !items || items.length === 0) {
      if (layerEl.style.display !== "none") layerEl.style.display = "none";
      return;
    }
    if (layerEl.style.display !== "block") layerEl.style.display = "block";
    const w = cachedWrapW;
    const h = cachedWrapH;
    const useIndividualTranslate = CSS?.supports?.("translate", "0px");

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const el = layerEl.children[idx];
      const worldPos = item.worldPos || item.pos;
      if (!el || !worldPos) continue;
      if (filterFn && !filterFn(item)) {
        if (el.style.display !== "none") el.style.display = "none";
        continue;
      }

      _projVec.copy(worldPos).project(camera);
      if (_projVec.z > 1 || _projVec.x < -0.96 || _projVec.x > 0.96 || _projVec.y < -0.94 || _projVec.y > 0.94) {
        if (el.style.display !== "none") el.style.display = "none";
        continue;
      }

      if (el.style.display !== displayVal) el.style.display = displayVal;
      const bw = item._bw || (item._bw = el.offsetWidth || 92);
      const bh = item._bh || (item._bh = el.offsetHeight || 24);
      const halfW = bw * 0.5 + 8;
      const px = (_projVec.x * 0.5 + 0.5) * w;
      const py = (-_projVec.y * 0.5 + 0.5) * h;
      const nx = Math.round(Math.max(halfW, Math.min(w - halfW, px)));
      const ny = Math.round(Math.max(46, Math.min(h - 54, py)));

      if (item._lx !== nx || item._ly !== ny) {
        if (useIndividualTranslate) {
          el.style.translate = `${nx}px ${ny}px`;
        } else {
          el.style.left = `${nx}px`;
          el.style.top = `${ny}px`;
        }
        item._lx = nx;
        item._ly = ny;
      }

      const rLeft = nx - bw * 0.5 - 4;
      const rRight = nx + bw * 0.5 + 4;
      const rTop = ny - bh - 12;
      const rBottom = ny + 2;

      let overlaps = false;
      if (allowDeclutter) {
        for (let r = 0; r < occupiedRects.length; r++) {
          const o = occupiedRects[r];
          if (rLeft < o.r && rRight > o.l && rTop < o.b && rBottom > o.t) {
            overlaps = true;
            break;
          }
        }
      }
      if (overlaps) {
        if (!item._decluttered) {
          el.classList.add("is-decluttered");
          item._decluttered = true;
        }
      } else {
        if (item._decluttered) {
          el.classList.remove("is-decluttered");
          item._decluttered = false;
        }
        occupiedRects.push({ l: rLeft, r: rRight, t: rTop, b: rBottom });
      }
    }
  }

  function ensureLabelDomBuilt() {
    const layer = document.getElementById("labelLayer");
    if (!layer || !worldRefs?.labelAnchors) return null;
    const anchors = worldRefs.labelAnchors;
    if (layer.childElementCount !== anchors.length) {
      layer.innerHTML = "";
      anchors.forEach((la) => {
        const div = document.createElement("div");
        const cls = ["scene-label"];
        if (la.kind === "road") cls.push("lbl-road");
        if (la.tier === "detail") cls.push("lbl-detail");
        div.className = cls.join(" ");
        div.textContent = la.text;
        layer.appendChild(div);
      });
    }
    return layer;
  }

  function buildDirectionBadges() {
    const layer = document.getElementById("directionLayer");
    const anchors = worldRefs?.directionAnchors || [];
    activeDirectionBadges = anchors.map((d) => ({ ...d, worldPos: d.pos }));
    if (!layer) return;
    layer.innerHTML = "";
    activeDirectionBadges.forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dir-sign-badge";
      btn.dataset.dirId = d.id;
      btn.dataset.arrowDeg = "0";
      btn.setAttribute("aria-label", `${d.title} (${d.sub})`);
      btn.innerHTML = `<span class="dir-arrow"><svg class="dir-arrow-svg" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M4 12h14m0 0-5.5-5.5M18 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="dir-txt"><strong>${d.title}</strong><span>${d.sub}</span></span>`;
      btn.addEventListener("click", () => {
        flyCameraTo(d.camPos, d.camTgt, 760);
        showToast(`${d.title} (${d.sub})`, 3600);
      });
      layer.appendChild(btn);
    });
  }

  // Camera-Adaptive 360-deg Screen-Space Arrow Rotation for All Direction Badges!
  function updateDirectionArrows() {
    const layer = document.getElementById("directionLayer");
    if (!layer || !CFG.showDirectionSigns || !camera) return;
    const w = cachedWrapW;
    const h = cachedWrapH;
    const els = layer.children;
    for (let i = 0; i < activeDirectionBadges.length; i++) {
      const d = activeDirectionBadges[i];
      const el = els[i];
      if (!el || !d.dirVec || el.style.display === "none") continue;
      _projVec.copy(d.worldPos).project(camera);
      // Sample ahead along 3D corridor direction; shrink step if near camera plane to prevent perspective flip
      const distCam = camera.position.distanceTo(d.worldPos);
      const step = Math.max(3.5, Math.min(22.0, distCam * 0.14));
      _projVec2.copy(d.worldPos).addScaledVector(d.dirVec, step).project(camera);
      if (_projVec2.z > 1.0) {
        _projVec2.copy(d.worldPos).addScaledVector(d.dirVec, 2.5).project(camera);
      }
      const dxPx = (_projVec2.x - _projVec.x) * 0.5 * w;
      const dyPx = -(_projVec2.y - _projVec.y) * 0.5 * h;
      if (Math.hypot(dxPx, dyPx) < 0.4) continue;
      const deg = (Math.atan2(dyPx, dxPx) * 180) / Math.PI;
      const degStr = deg.toFixed(1);
      if (el.dataset.arrowDeg !== degStr) {
        el.dataset.arrowDeg = degStr;
        const svg = el.querySelector(".dir-arrow-svg");
        if (svg) svg.style.rotate = `${degStr}deg`;
      }
    }
  }

  function showHazardHovercard(hz, anchorEl) {
    const hc = document.getElementById("hotspotHovercard");
    if (!hc || !hz || !anchorEl) return;
    clearTimeout(hovercardHideTimer);
    activeHoverTrigger = anchorEl;
    const hw = window.SIM3D.HazardWeather;
    const rt = hw?.realtime;
    const imp = hw ? hw.getRainTrafficImpact(CFG.weatherMode, CFG.scenario) : null;
    const luasTxt = hz.luas_m2 > 0 ? ` · Luas ${Number(hz.luas_m2).toLocaleString("id-ID")} m2` : "";
    const rtLine = rt?.openMeteo?.ok
      ? `Cuaca Live: ${rt.openMeteo.desc} (${rt.openMeteo.tempC.toFixed(1).replace(".", ",")}°C, hujan ${rt.openMeteo.rainMm.toFixed(1).replace(".", ",")} mm/j)`
      : (rt?.bmkg?.ok ? `BMKG Live: ${rt.bmkg.desc} (${rt.bmkg.tempC}°C)` : "Status Realtime: Terhubung portal resmi BMKG/BPBD/PetaBencana");
    const srcList = (hz.sumber_data || []).join(" · ");

    document.getElementById("hcTag").textContent = `KEBENCANAAN · ${hz.id}`;
    document.getElementById("hcLoc").textContent = `${hz.kedalaman}${luasTxt}`;
    document.getElementById("hcTitle").textContent = hz.nama;
    document.getElementById("hcDesc").textContent = `${hz.deskripsi} Mitigasi: ${hz.mitigasi_detail}. ${rtLine}.`;
    document.getElementById("hcImpact").textContent = `Sumber Data: ${srcList} · Dampak Skenario: ${imp?.depthText || "Kondisi Normal"}`;

    const hazardRefMap = {
      GEN_01: ["bpbd_depok", "inarisk_bnpb", "bmkg_depok", "dpupr_depok", "perda9_2022"],
      GEN_02: ["bpbd_depok", "inarisk_bnpb", "bmkg_depok", "dpupr_depok"],
      SMP_KB: ["pupr28_2015", "bpbd_depok", "inarisk_bnpb", "perda9_2022"],
      EVAC_MED: ["bpbd_depok", "petabencana", "dpupr_depok", "inarisk_bnpb"],
    };
    const hcFoot = document.getElementById("hcFoot");
    if (hcFoot) hcFoot.textContent = "Klik pin kebencanaan untuk fokus kamera ke zona ini";
    const hcRefsWrap = document.getElementById("hcRefsWrap");
    const hcRefsEl = document.getElementById("hcRefs");
    if (hcRefsWrap && hcRefsEl && window.SIM3D.Glossary?.renderRefLinksHtml) {
      const refHtml = window.SIM3D.Glossary.renderRefLinksHtml(hazardRefMap[hz.id] || ["bpbd_depok", "bmkg_depok", "inarisk_bnpb"]);
      hcRefsEl.innerHTML = refHtml;
      hcRefsWrap.hidden = !refHtml;
    }
    window.SIM3D.Glossary?.decorate?.(hc);

    if (typeof hc.showPopover === "function") {
      try { if (!hc.matches(":popover-open")) hc.showPopover(); } catch (e) { hc.style.display = "block"; }
    } else {
      hc.classList.add(":popover-open");
      hc.style.display = "block";
    }
    const r = anchorEl.getBoundingClientRect();
    const hwBox = hc.offsetWidth || 320;
    const hhBox = hc.offsetHeight || 190;
    let left = Math.max(12, Math.min(window.innerWidth - hwBox - 12, r.left + r.width * 0.5 - hwBox * 0.5));
    let top = r.bottom + 10;
    if (top + hhBox > window.innerHeight - 12) top = Math.max(12, r.top - hhBox - 10);
    hc.style.left = `${Math.round(left)}px`;
    hc.style.top = `${Math.round(top)}px`;
  }

  function buildHazardPins() {
    const layer = document.getElementById("hazardPinLayer");
    const anchors = worldRefs?.hazardAnchors || [];
    activeHazardPins = anchors.map((hz) => ({ ...hz, worldPos: hz.pos }));
    if (!layer) return;
    layer.innerHTML = "";
    activeHazardPins.forEach((hz) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hazard-pin tone-${hz.tone || "flood"}`;
      btn.dataset.hazardId = hz.id;
      btn.setAttribute("aria-label", `Zona Kebencanaan ${hz.id}: ${hz.nama}`);
      const shortLbl = hz.id === "GEN_01"
        ? "Genangan Margonda-Kartini (20-40 cm)"
        : hz.id === "GEN_02"
          ? "Genangan Siliwangi (20-35 cm)"
          : hz.id === "SMP_KB"
            ? "Sempadan Kali Baru (30 m)"
            : "Evakuasi Medis RS Harapan";
      btn.innerHTML = `<span class="hazard-pin-tag">${hz.id}</span><span>${shortLbl}</span>`;
      btn.addEventListener("pointerenter", () => showHazardHovercard(hz, btn));
      btn.addEventListener("pointerleave", () => hideHotspotHovercard(false));
      btn.addEventListener("focus", () => showHazardHovercard(hz, btn));
      btn.addEventListener("blur", () => hideHotspotHovercard(false));
      btn.addEventListener("click", () => {
        flyCameraTo(hz.camPos, hz.camTgt, 760);
        showToast(`${hz.id}: ${hz.nama} (${hz.kedalaman})`, 4200);
      });
      layer.appendChild(btn);
    });
  }

  function renderHazardPanel() {
    const hw = window.SIM3D.HazardWeather;
    if (!hw) return;
    const rt = hw.realtime;
    const imp = hw.getRainTrafficImpact(CFG.weatherMode, CFG.scenario);
    const badge = document.getElementById("hazardWeatherBadge");
    if (badge) {
      badge.textContent = imp.levelLabel;
      badge.className = `hazard-status-pill${imp.mode === "heavy" ? " is-heavy" : imp.mode === "light" ? " is-rain" : ""}`;
    }
    const fmt1 = (n) => Number(n || 0).toFixed(1).replace(".", ",");
    setTextCached("hzWeatherVal", rt.openMeteo?.ok
      ? `${rt.openMeteo.desc} · ${fmt1(rt.openMeteo.tempC)}°C (${fmt1(rt.openMeteo.rainMm)} mm/j)`
      : (rt.loading ? "Memuat..." : "Offline / Cek Portal"));
    setTextCached("hzRiverVal", rt.glofas?.ok
      ? `${fmt1(rt.glofas.dischargeM3s)} m3/dt (${rt.glofas.status})`
      : (rt.loading ? "Memuat..." : "Tidak terjangkau"));
    setTextCached("hzFloodRepVal", rt.petaBencana?.ok
      ? rt.petaBencana.status
      : (rt.loading ? "Memuat..." : "Pantau via PetaBencana"));
    setTextCached("hzBmkgVal", rt.bmkg?.ok
      ? `${rt.bmkg.desc} · ${rt.bmkg.tempC}°C (${rt.bmkg.humidityPct}%)`
      : (rt.loading ? "Memuat..." : "Akses Portal Resmi BMKG"));
    const spdPct = Math.round((imp.floodSpeedFactor || 1.0) * 100);
    setTextCached("hzTrafficImpactVal", imp.mode === "clear"
      ? "Normal (100%)"
      : `${spdPct}% di Zona Genangan (${imp.depthText})`);

    const listEl = document.getElementById("hazardZonesList");
    if (listEl && worldRefs?.hazardAnchors?.length && listEl.childElementCount !== worldRefs.hazardAnchors.length) {
      listEl.innerHTML = "";
      worldRefs.hazardAnchors.forEach((hz) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "hazard-zone-btn";
        b.dataset.hazardId = hz.id;
        const luas = hz.luas_m2 > 0 ? `${Math.round(hz.luas_m2).toLocaleString("id-ID")} m2` : "411-420 m";
        b.innerHTML = `<span>${hz.id}: ${hz.id === "GEN_01" ? "Genangan Margonda-Kartini" : hz.id === "GEN_02" ? "Genangan Mulut Siliwangi" : hz.id === "SMP_KB" ? "Sempadan Kali Baru" : "Evakuasi Medis"}</span><small>${hz.kedalaman} · ${luas}</small>`;
        b.addEventListener("click", () => {
          if (!CFG.showDisasterLayer) setDisasterLayer(true);
          flyCameraTo(hz.camPos, hz.camTgt, 780);
          showToast(`${hz.id}: ${hz.nama} | Inventarisasi DPUPR & BPBD Kota Depok`, 4200);
        });
        listEl.appendChild(b);
      });
    }
    window.SIM3D.Glossary?.decorate?.(document.getElementById("hazardLiveBox"));
  }

  function setDisasterLayer(on) {
    CFG.showDisasterLayer = Boolean(on);
    const chk = document.getElementById("chkDisasterLayer");
    if (chk) chk.checked = CFG.showDisasterLayer;
    if (worldRefs?.hazardLayerGroup) worldRefs.hazardLayerGroup.visible = CFG.showDisasterLayer;
    updateAllOverlays();
    renderHazardPanel();
  }

  function setWeatherMode(mode, announce = true) {
    CFG.weatherMode = mode || "clear";
    const sel = document.getElementById("weatherSelect");
    if (sel && sel.value !== CFG.weatherMode) sel.value = CFG.weatherMode;
    const hw = window.SIM3D.HazardWeather;
    const imp = hw ? hw.getRainTrafficImpact(CFG.weatherMode, CFG.scenario) : { mode: "clear", levelLabel: "Cerah" };
    if (imp.mode !== "clear" && !CFG.showDisasterLayer) {
      // Automatically show hazard pins & water puddles during rain so flood impact is immediately clear!
      CFG.showDisasterLayer = true;
      const chk = document.getElementById("chkDisasterLayer");
      if (chk) chk.checked = true;
      if (worldRefs?.hazardLayerGroup) worldRefs.hazardLayerGroup.visible = true;
    } else if (imp.mode === "clear" && CFG.showDisasterLayer) {
      // Automatically uncheck & hide disaster layer when user switches Weather back to Cerah
      CFG.showDisasterLayer = false;
      const chk = document.getElementById("chkDisasterLayer");
      if (chk) chk.checked = false;
      if (worldRefs?.hazardLayerGroup) worldRefs.hazardLayerGroup.visible = false;
    }
    window.SIM3D.World.applySceneLighting(CFG.lighting, scene, lights, worldRefs, CFG.weatherMode);
    window.SIM3D.World.updateWeatherVisuals(worldRefs, 0.016, CFG.weatherMode, CFG.scenario, controls?.target, lights, scene, CFG.lighting);
    if (engine?.syncVehicleInstances) engine.syncVehicleInstances(CFG);
    updateAllOverlays();
    renderHazardPanel();
    if (announce) {
      showToast(`Cuaca 3D: ${imp.levelLabel}`, 3800);
    }
  }

  function updateAllOverlays() {
    if (!camera || !controls || !worldRefs) return;
    const camDist = camera.position.distanceTo(controls.target);
    _occupiedRects.length = 0;

    // Priority order: 1. Direction Badges -> 2. Hazard Info Pins -> 3. Hotspot Pins -> 4. CCTV Pins -> 5. TC Pins -> 6. Main Labels -> 7. Detail Labels
    projectOverlayGroup(activeDirectionBadges, document.getElementById("directionLayer"), CFG.showDirectionSigns, "inline-flex", _occupiedRects, false);
    updateDirectionArrows();
    projectOverlayGroup(activeHazardPins, document.getElementById("hazardPinLayer"), CFG.showDisasterLayer, "inline-flex", _occupiedRects, false);
    projectOverlayGroup(activeHotspots, document.getElementById("hotspotLayer"), CFG.showScenarioHotspots, "inline-flex", _occupiedRects, false);
    projectOverlayGroup(activeCctvPins, document.getElementById("cctvPinLayer"), CFG.showCctvPins, "inline-flex", _occupiedRects, false);
    projectOverlayGroup(activeTcPins, document.getElementById("tcPinLayer"), CFG.showTcPins, "inline-flex", _occupiedRects, camDist > 340);

    const lblLayer = ensureLabelDomBuilt();
    const anchors = worldRefs.labelAnchors || [];
    projectOverlayGroup(
      anchors,
      lblLayer,
      CFG.showLabelsMain || CFG.showLabelsDetail,
      "block",
      _occupiedRects,
      true,
      (la) => (la.tier === "main" && CFG.showLabelsMain) || (la.tier === "detail" && CFG.showLabelsDetail)
    );
  }

  function update2DLabels() { updateAllOverlays(); }
  function updateDirectionBadges() { updateAllOverlays(); }

  /* ------------------------------------------------------------------------
     Smooth Camera Fly-To, Scenario Info Card & Interactive 3D Hotspot Pins
     ------------------------------------------------------------------------ */
  function cancelCamAnim() {
    activeCamAnim = null;
  }

  function flyCameraTo(posArr, tgtArr, durationMs = 820) {
    if (!camera || !controls) return;
    if (CFG.freezeRender || durationMs <= 0) {
      activeCamAnim = null;
      camera.position.set(posArr[0], posArr[1], posArr[2]);
      controls.target.set(tgtArr[0], tgtArr[1], tgtArr[2]);
      controls.update();
      return;
    }
    activeCamAnim = {
      startTime: performance.now(),
      duration: durationMs,
      fromPos: camera.position.clone(),
      toPos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
      fromTgt: controls.target.clone(),
      toTgt: new THREE.Vector3(tgtArr[0], tgtArr[1], tgtArr[2]),
    };
  }

  function stepCameraAnim(now) {
    if (!activeCamAnim) return;
    const t = Math.min(1, (now - activeCamAnim.startTime) / activeCamAnim.duration);
    // Smooth cubic ease-out
    const ease = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(activeCamAnim.fromPos, activeCamAnim.toPos, ease);
    controls.target.lerpVectors(activeCamAnim.fromTgt, activeCamAnim.toTgt, ease);
    if (t >= 1) activeCamAnim = null;
  }

  function buildScenarioGuide(sc) {
    const ssot = window.SIM3D.SSOT.ssot || {};
    const idxMap = { alt0: 0, alt1: 1, alt2: 2, alt3: 3, alt4: 4 };
    const sIdx = idxMap[sc] ?? 2;
    const pr = ssot.proyeksi?.[sIdx] || {};
    const mg = ssot.kinerja_merge_underpass?.[sIdx] || {};
    const ek = sIdx >= 1 ? ssot.ekonomi?.[sIdx - 1] : null;
    const mcaVal = sIdx >= 1 ? ssot.mca_totals?.[`alt${sIdx}`] : null;
    const dynHr = engine?.state?.dynamicHour ?? 17;
    const met = window.SIM3D.SSOT.getScenarioMetricsForYear(sc, CFG.year, CFG.period, dynHr, CFG.volScale);
    const snap = met.snapshot;
    const fmt = (v, d = 2) => (v === undefined || v === null ? "-" : Number(v).toFixed(d).replace(".", ","));
    const invTxt = ek ? `Rp${(ek.investasi / 1e9).toFixed(2).replace(".", ",")} M` : "Rp0";
    const npvTxt = ek ? `${ek.npv < 0 ? "-" : ""}Rp${(Math.abs(ek.npv) / 1e9).toFixed(2).replace(".", ",")} M` : "-";
    const irrTxt = ek ? (ek.irr_pct <= -15 ? "<0%" : `${fmt(ek.irr_pct, 1)}%`) : "-";
    const yrLbl = met.year;
    const dj46Val = pr.dj_2046 ?? pr.dj_2041;
    const djTxt = `${fmt(met.djEff, 3)} (${met.losEff})`;
    const tunTxt = `${fmt(met.tEff, 1)} det`;
    const mergeTxt = `${fmt(met.vcEff, 3)} (${met.mergeLosEff})`;
    const bcrTxt = ek ? `${fmt(ek.bcr, 2)}${mcaVal ? ` | MCA ${fmt(mcaVal, 2)}` : ""}` : "Baseline";
    const alt3LandM2 = Number(ssot.alternatif?.[2]?.lahan_m2 || 2200).toLocaleString("id-ID");

    const [jx, jy] = worldRefs?.juncXY || [5.0, -5.5];
    const [mx, my] = worldRefs?.mergeXY || [109.83, 178.96];
    const { pt } = window.SIM3D.World;

    const commonKpis = [
      { lbl: `DJ ${yrLbl}`, val: djTxt, mKey: "dj" },
      { lbl: `Tundaan ${yrLbl}`, val: tunTxt, mKey: "tundaan" },
      { lbl: `Merge ${yrLbl}`, val: mergeTxt, mKey: "merge_vc" },
      { lbl: "BCR / MCA", val: bcrTxt, mKey: ek ? "ekonomi_bcr" : "mca_skor" },
    ];
    const ctxLine = `Tahun ${snap.year}${snap.growthPct > 0.1 ? ` (+${fmt(snap.growthPct, 1)}%)` : " (Dasar)"} · ${snap.periodLabel} · ${snap.simpKendHr.toLocaleString("id-ID")} kend/j | Investasi ${invTxt}`;

    if (sc === "alt0") {
      return {
        badge: "BASELINE KRITIS",
        tone: "tone-red",
        title: "Alt 0: Kondisi Eksisting (S=115d)",
        desc: `${ctxLine}: Simpang 3 bersinyal 3 fase murni (S=115d) tanpa Pelican, bukaan median ditutup water barrier, dan zona merge Underpass belum memiliki taper 1:15.`,
        kpis: commonKpis,
        defaultCam: { pos: [jx + 70, 74, -jy + 98], tgt: [jx + 22, 0, -jy - 24] },
        hotspots: [
          {
            id: "a0_simpang", num: 1, label: "Kejenuhan APILL 3 Fase", area: "Simpang 3 Margonda-Siliwangi",
            worldPos: pt(jx + 4, jy + 2, 2.8), camPos: [jx + 48, 50, -jy + 74], camTgt: [jx + 6, 0, -jy - 2],
            desc: "Siklus panjang 115 detik tanpa fase overlap memicu antrean panjang di Jl. Margonda SB & Jl. Siliwangi WB serta gesekan penyeberang.",
            impact: `Database Kajian ${yrLbl} (${snap.periodLabel}): DJ = ${fmt(met.djEff, 3)} | Tundaan ${fmt(met.tEff, 2)} det (LOS ${met.losEff}).`,
            refs: ["pkji2023", "pm96", "pm49"],
          },
          {
            id: "a0_merge", num: 2, label: "Konflik Merge Underpass", area: "INTERAKSI SPACE (170,9 m N)",
            worldPos: pt(mx - 4, my - 8, 2.8), camPos: [mx + 34, 58, -my + 102], camTgt: [mx - 14, 0, -my + 26],
            desc: "Penyatuan mendadak 2 lajur keluar Underpass + 2 lajur Margonda NB menjadi 3 lajur tanpa taper panjang memicu antrean balik.",
            impact: `V/C Merge ${yrLbl} = ${fmt(met.vcEff, 3)} (LOS ${met.mergeLosEff}, Taper eksisting ${mg.taper_m || 20} m).`,
            refs: ["pkji2023", "pdgj2021", "damayanto"],
          },
          {
            id: "a0_sil", num: 3, label: "Water Barrier & Bottleneck", area: "Mulut Jl. Siliwangi",
            worldPos: pt(98, -24, 2.4), camPos: [56, 68, 56], camTgt: [165, 0, 30],
            desc: "Pembagi sementara water barrier di depan KPP Pratama serta angkot ngetem di mulut penyempitan 4 -> 2/2-TT menurunkan kapasitas efektif.",
            impact: "Skor Hambatan Samping Eksisting = 724,0 (Kelas Tinggi).",
            refs: ["pkji2023", "rahmat", "panjaitan"],
          },
        ],
      };
    }

    if (sc === "alt1") {
      return {
        badge: "ALTERNATIF MRLL",
        tone: "tone-amber",
        title: "Alt 1: MRLL + Re-timing 3 Fase (S=100d)",
        desc: `${ctxLine}: Penyesuaian waktu siklus APILL ke 100 detik (3 fase murni), penertiban larangan parkir 25 m & rambu MRLL tanpa pekerjaan fisik Rumija.`,
        kpis: commonKpis,
        defaultCam: { pos: [jx + 54, 56, -jy + 78], tgt: [jx + 6, 0, -jy - 2] },
        hotspots: [
          {
            id: "a1_apill", num: 1, label: "Re-timing APILL S=100d", area: "Simpang 3 APILL",
            worldPos: pt(jx + 4, jy + 2, 2.8), camPos: [jx + 46, 48, -jy + 72], camTgt: [jx + 6, 0, -jy - 2],
            desc: "Pemangkasan siklus dari 115d menjadi 100d (F1 Utara 35d, F2 Selatan 27d, F3 Timur 23d) memperbaiki tundaan tetapi belum memakai fase overlap.",
            impact: `Database Kajian ${yrLbl} (${snap.periodLabel}): DJ = ${fmt(met.djEff, 3)} | Tundaan ${fmt(met.tEff, 2)} det (LOS ${met.losEff}) | Investasi ${invTxt}.`,
            refs: ["pkji2023", "pm49", "pm96"],
          },
          {
            id: "a1_mrll", num: 2, label: "Penertiban Parkir & Marka", area: "Mulut Jl. Siliwangi & Merge",
            worldPos: pt(85, -22, 2.4), camPos: [56, 68, 56], camTgt: [165, 0, 30],
            desc: "Penerapan rambu larangan parkir 25 m dan marka chevron awal (35 m) menekan hambatan samping, namun kapasitas simpang tetap jenuh.",
            impact: `BCR ${fmt(ek?.bcr, 2)} | IRR ${fmt(ek?.irr_pct, 1)}% | MCA ${fmt(mcaVal, 2)} (Peringkat #2).`,
            refs: ["pm96", "pm13_2014", "pm34", "pdt19"],
          },
        ],
      };
    }

    if (sc === "alt3") {
      return {
        badge: "TIDAK LAYAK EKONOMI",
        tone: "tone-blue",
        title: "Alt 3: Paket Alt 2 + Pelebaran Siliwangi 4/2-T",
        desc: `${ctxLine}: Menambahkan pelebaran fisik Jl. Siliwangi dari 2/2-TT menjadi 4/2-T (4 lajur bermedian) sepanjang segmen bottleneck dengan pembebasan lahan ${alt3LandM2} m2.`,
        kpis: commonKpis,
        defaultCam: { pos: [56, 68, 56], tgt: [175, 0, 30] },
        hotspots: [
          {
            id: "a3_widen", num: 1, label: `Pelebaran 4/2-T (+${alt3LandM2} m2)`, area: "Koridor Jl. Siliwangi Timur",
            worldPos: pt(155, -29, 2.4), camPos: [56, 68, 56], camTgt: [178, 0, 32],
            desc: `Penambahan 2 lajur + median ganda pada koridor Jl. Siliwangi membutuhkan akuisisi lahan ruko padat (${alt3LandM2} m2) sehingga biaya melonjak tajam.`,
            impact: `Investasi ${invTxt} | NPV ${npvTxt} | BCR ${fmt(ek?.bcr, 2)} | IRR ${irrTxt} (20 Thn, Tidak Layak APBD).`,
            refs: ["pdt19", "pedomanFs2026", "perda9_2022", "pupr8"],
          },
          {
            id: "a3_simpang", num: 2, label: "Paket APILL Overlap S=90d", area: "Simpang 3 Margonda-Siliwangi",
            worldPos: pt(jx + 4, jy + 2, 2.8), camPos: [jx + 50, 52, -jy + 76], camTgt: [jx + 6, 0, -jy - 2],
            desc: "Manfaat tambahan penurunan DJ dibanding Alt 2 hanya 0,028 (0,659 -> 0,631), tidak sebanding dengan lonjakan biaya pembebasan lahan.",
            impact: `Database Kajian ${yrLbl} (${snap.periodLabel}): DJ = ${fmt(met.djEff, 3)} | Tundaan ${fmt(met.tEff, 2)} det (LOS ${met.losEff}) | MCA ${fmt(mcaVal, 2)}.`,
            refs: ["pkji2023", "pm49", "pedomanFs2026"],
          },
        ],
      };
    }

    if (sc === "alt4") {
      return {
        badge: "ROADMAP >2036 (APBN/KPBU)",
        tone: "tone-purple",
        title: "Alt 4: Flyover Utara-Selatan 550 m (+6,8 m)",
        desc: `${ctxLine}: Konstruksi jalan layang 4/2-T sepanjang 550 m melintasi Simpang 3 Margonda-Kartini untuk memisahkan arus menerus Utara-Selatan bebas APILL.`,
        kpis: commonKpis,
        defaultCam: { pos: [88, 128, 175], tgt: [18, 4, -22] },
        hotspots: [
          {
            id: "a4_deck", num: 1, label: "Dek Flyover 4/2-T (+6,8 m)", area: "Atas Simpang 3 Margonda-Kartini",
            worldPos: pt(jx + 2, jy + 6, 8.2), camPos: [76, 78, 118], camTgt: [8, 5, -8],
            desc: "Arus lurus Margonda <-> Kartini melintas bebas hambatan di atas 12 pier T beton prategang, sementara Simpang 3 bawah hanya melayani belok Siliwangi.",
            impact: `Database Kajian ${yrLbl} (${snap.periodLabel}): DJ = ${fmt(met.djEff, 3)} (LOS ${met.losEff}) | Tundaan ${fmt(met.tEff, 2)} det (2046 puncak: ${fmt(dj46Val, 3)}).`,
            refs: ["pdgj2021", "pkji2023", "se07"],
          },
          {
            id: "a4_ramp", num: 2, label: "Kelayakan APBN / KPBU >2036", area: "Ramp Utara & Selatan (550 m)",
            worldPos: pt(76, 108, 7.2), camPos: [115, 92, -35], camTgt: [48, 4, -95],
            desc: `Investasi ${invTxt} melampaui kapasitas APBD Depok dengan BCR ${fmt(ek?.bcr, 2)} pada horizon 20 tahun -> direkomendasikan sebagai Roadmap Jangka Panjang pasca-2036.`,
            impact: `Investasi ${invTxt} | NPV ${npvTxt} | BCR ${fmt(ek?.bcr, 2)} | MCA ${fmt(mcaVal, 2)} (Roadmap >2036).`,
            refs: ["pdt19", "pedomanFs2026", "pupr8", "lkpp3"],
          },
        ],
      };
    }

    // Default: Alt 2 [REKOMENDASI 2026-2036]
    return {
      badge: "REKOMENDASI 2026-2036",
      tone: "tone-teal",
      title: "Alt 2: Rumija (0 m2) + Tugu Jam + Overlap + Merge",
      desc: `${ctxLine}: Optimasi penuh di dalam Rumija (0 m2 pembebasan lahan): ATCS 3-Fase Overlap 95d + Pelican 5d, penataan Pulau Tugu Jam/Slip Lane, Zipper Merge 60 m, median permanen & teluk halte.`,
      kpis: commonKpis,
      defaultCam: { pos: [58, 165, 220], tgt: [32, 0, -40] },
      hotspots: [
        {
          id: "a2_apill", num: 1, label: "ATCS Overlap 95d + Pelican 5d", area: "Simpang 3 & RHK Motor",
          worldPos: pt(jx + 6, jy + 6, 2.8), camPos: [jx + 52, 54, -jy + 78], camTgt: [jx + 6, 0, -jy - 4],
          desc: "Fase 1 Overlap menjalankan Utara & Selatan Lurus simultan (35d) + jendela All-Red Pelican 5d (PV2 > 1,7x10^9) dan RHK Motor presisi.",
          impact: `Database Kajian ${yrLbl} (${snap.periodLabel}): DJ = ${fmt(met.djEff, 3)} | Tundaan ${fmt(met.tEff, 2)} det (LOS ${met.losEff}; puncak 2046: ${fmt(dj46Val, 3)}).`,
          refs: ["pm49", "pkji2023", "pm34"],
        },
        {
          id: "a2_tugu", num: 2, label: "Pulau Tugu Jam & Slip Lane", area: "Sudut Tenggara Simpang 3",
          worldPos: pt(7.2, -20.5, 7.8), camPos: [42, 38, 56], camTgt: [12, 2, 16],
          desc: "Penataan radius kanalisasi Pulau Segitiga Tugu Jam memisahkan arus Free Left Siliwangi -> Kartini secara aman dari antrean RHK Siliwangi WB.",
          impact: "0 m2 Pembebasan Lahan | Mengurangi konflik silang sudut Tenggara.",
          refs: ["pdgj2021", "pm34", "pm13_2014"],
        },
        {
          id: "a2_merge", num: 3, label: "Zipper Merge 60 m + Teluk Halte", area: "INTERAKSI SPACE (170,9 m N)",
          worldPos: pt(mx - 4, my - 6, 2.8), camPos: [mx + 34, 58, -my + 102], camTgt: [mx - 14, 0, -my + 26],
          desc: "Deliniator & marka Zipper Merge 1:15 (60 m) plus Teluk Halte Biskita mengurai penyatuan 2 lajur Underpass + 2 lajur Margonda NB -> 3 lajur.",
          impact: `V/C Merge ${yrLbl} = ${fmt(met.vcEff, 3)} (LOS ${met.mergeLosEff}; 2026 puncak: ${fmt(mg.vc_2026, 3)}).`,
          refs: ["pkji2023", "pdgj2021", "damayanto"],
        },
        {
          id: "a2_med", num: 4, label: "Median Permanen & Drainase", area: "Jl. Siliwangi & Jl. Kartini",
          worldPos: pt(94, -24, 2.4), camPos: [56, 68, 56], camTgt: [165, 0, 30],
          desc: "Penggantian water barrier menjadi median beton permanen, marka garis kuning ganda Siliwangi, teluk halte Biskita, serta normalisasi drainase Kali Baru.",
          impact: `Investasi ${invTxt} | NPV ${npvTxt} | BCR ${fmt(ek?.bcr, 2)} | IRR ${irrTxt} | MCA ${fmt(mcaVal, 2)} (#1, 20 Thn).`,
          refs: ["pdgj2021", "pupr28_2015", "pdt19", "pedomanFs2026", "pupr8"],
        },
      ],
    };
  }

  function hideHotspotHovercard(immediate = false) {
    const hc = document.getElementById("hotspotHovercard");
    if (!hc) return;
    clearTimeout(hovercardHideTimer);
    const doHide = () => {
      activeHoverTrigger = null;
      if (typeof hc.hidePopover === "function") {
        try { if (hc.matches(":popover-open")) hc.hidePopover(); } catch (e) { hc.style.display = "none"; }
      } else {
        hc.classList.remove(":popover-open");
        hc.style.display = "none";
      }
    };
    if (immediate) doHide();
    else hovercardHideTimer = setTimeout(doHide, 170);
  }

  function showHotspotHovercard(hotspot, anchorEl) {
    const hc = document.getElementById("hotspotHovercard");
    if (!hc || !hotspot || !anchorEl) return;
    clearTimeout(hovercardHideTimer);
    activeHoverTrigger = anchorEl;
    document.getElementById("hcTag").textContent =
      hotspot.tag || (hotspot.num != null ? `TITIK #${hotspot.num}` : "TITIK INTERVENSI");
    document.getElementById("hcLoc").textContent = hotspot.area || "";
    document.getElementById("hcTitle").textContent = hotspot.title || hotspot.label || "";
    document.getElementById("hcDesc").textContent = hotspot.desc || "";
    document.getElementById("hcImpact").textContent = hotspot.impact || "";
    const hcFoot = document.getElementById("hcFoot");
    if (hcFoot) {
      hcFoot.textContent = hotspot.foot || "Klik pin / tombol untuk terbang (zoom) ke lokasi ini";
    }
    const hcRefsWrap = document.getElementById("hcRefsWrap");
    const hcRefsEl = document.getElementById("hcRefs");
    if (hcRefsWrap && hcRefsEl && window.SIM3D.Glossary?.renderRefLinksHtml) {
      const refIds = Array.isArray(hotspot.refs) ? hotspot.refs : [];
      const refHtml = refIds.length ? window.SIM3D.Glossary.renderRefLinksHtml(refIds) : "";
      hcRefsEl.innerHTML = refHtml;
      hcRefsWrap.hidden = !refHtml;
    }
    window.SIM3D.Glossary?.decorate?.(hc);

    if (typeof hc.showPopover === "function") {
      try { if (!hc.matches(":popover-open")) hc.showPopover(); } catch (e) { hc.style.display = "block"; }
    } else {
      hc.classList.add(":popover-open");
      hc.style.display = "block";
    }

    const r = anchorEl.getBoundingClientRect();
    const hw = hc.offsetWidth || 312;
    const hh = hc.offsetHeight || 168;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = r.left + r.width * 0.5 - hw * 0.5;
    left = Math.max(12, Math.min(vw - hw - 12, left));
    let top = r.bottom + 10;
    if (top + hh > vh - 12) top = r.top - hh - 10;
    if (top < 12) top = 12;
    hc.style.left = `${Math.round(left)}px`;
    hc.style.top = `${Math.round(top)}px`;
  }

  function focusHotspot(hotspotId) {
    const hs = activeHotspots.find((h) => h.id === hotspotId);
    if (!hs) return;
    hideHotspotHovercard(true);
    flyCameraTo(hs.camPos, hs.camTgt, 820);
    showToast(`Fokus #${hs.num}: ${hs.label} (${hs.area}).`, 3600);
  }

  function describeFlowStateAwam(dj, los) {
    if (los === "A" || los === "B" || dj <= 0.55) return "masih sangat lancar dengan antrean pendek";
    if (los === "C" || dj <= 0.75) return "mengalir stabil dan terkendali";
    if (los === "D" || dj <= 0.85) return "ramai namun masih terkendali pada jam sibuk";
    if (los === "E" || dj <= 1.0) return "mendekati titik jenuh dengan antrean panjang dan mulai tersendat";
    return "melampaui daya tampung jalan sehingga terjadi kemacetan berat dan antrean meluap";
  }

  function renderPublicNarrative(sc) {
    const box = document.getElementById("scNarrativeBox");
    if (!box || !window.SIM3D.SSOT?.getComparisonVsAlt0) return;
    const dynHr = engine?.state?.dynamicHour ?? 17;
    const cmp = window.SIM3D.SSOT.getComparisonVsAlt0(sc, CFG.year, CFG.period, dynHr, CFG.volScale);
    const snap = cmp.snapshot;
    const cur = cmp.cur;
    const base = cmp.base;
    const fmt = (v, d = 1) => Number(v || 0).toFixed(d).replace(".", ",");
    const mTip = (key, txt, ctx = "") => {
      const safeCtx = String(ctx || "").replace(/"/g, "&quot;");
      return `<span class="metric-tip" tabindex="0" data-metric-key="${key}"${safeCtx ? ` data-metric-ctx="${safeCtx}"` : ""}>${txt}</span>`;
    };

    const flowAwam = describeFlowStateAwam(cur.djEff, cur.losEff);
    const mergeAwam = cur.vcEff > 1.0
      ? "sangat padat dan rawan antrean balik ke terowongan"
      : cur.vcEff > 0.85
        ? "padat dan rawan saling potong lajur"
        : cur.vcEff > 0.70
          ? "ramai namun masih mengalir"
          : "lancar dan tertata rapi";

    const locBtn = (locId, label) => `<span role="button" tabindex="0" class="nar-loc-link" data-loc-focus="${locId}" title="Klik untuk mengarahkan peta 3D ke ${label}">${label}</span>`;

    const kondisiTxt =
      `Pada <strong>Tahun ${snap.year}, ${snap.periodLabel}</strong>, sekitar <strong>${mTip("volume_lhr", `${snap.simpKendHr.toLocaleString("id-ID")}&nbsp;kend/jam`)}</strong> melintasi ${locBtn("simpang", "Simpang 3 Margonda-Siliwangi")} ditambah <strong>${mTip("volume_lhr", `${snap.upKendHr.toLocaleString("id-ID")}&nbsp;kend/jam`)}</strong> dari ${locBtn("underpass", "Underpass Dewi Sartika")} (<strong>total koridor ${snap.corridorKendHr.toLocaleString("id-ID")}&nbsp;kend/jam</strong>). Lalu lintas simpang <strong>${flowAwam}</strong>, sementara titik pertemuan keluar Underpass depan ${locBtn("merge", "INTERAKSI SPACE")} terpantau <strong>${mergeAwam}</strong>.`;

    const solusiMap = {
      alt0: `<strong>Tidak ada perbaikan baru (Without Project)</strong>: lampu lalu lintas di ${locBtn("simpang", "Simpang 3")} berjalan <strong>siklus tetap 115&nbsp;detik</strong> tanpa jeda khusus pejalan kaki, pembatas jalan ${locBtn("siliwangi", "Jl. Siliwangi")} masih memakai <strong>water barrier sementara</strong>, dan pertemuan lajur keluar ${locBtn("merge", "Underpass")} belum dilengkapi lajur penyatuan bertahap.`,
      alt1: `<strong>Penataan ringan tanpa konstruksi berat (Rp1,61&nbsp;M)</strong>: pemendekan siklus lampu lalu lintas ${locBtn("simpang", "Simpang 3")} menjadi <strong>100&nbsp;detik (3 fase)</strong> serta pemasangan <strong>rambu larangan parkir 25&nbsp;meter</strong> di mulut ${locBtn("siliwangi", "Jl. Siliwangi")} untuk menekan gangguan tepi jalan.`,
      alt2: `<strong>Paket Rekomendasi tanpa pembebasan lahan warga (0&nbsp;m2, Rp6,75&nbsp;M)</strong>: penerapan <strong>ATCS Overlap 95&nbsp;detik + jeda aman pejalan kaki Pelican 5&nbsp;detik</strong>, penataan ${locBtn("tugu_jam", "Pulau Tugu Jam &amp; jalur belok kiri langsung")}, penyatuan lajur bergantian ${locBtn("merge", "Zipper Merge 60&nbsp;meter")}, 2 teluk halte Biskita, median beton permanen ${locBtn("siliwangi", "Jl. Siliwangi")}, serta perbaikan saluran menuju ${locBtn("kalibaru", "Kali Baru")}.`,
      alt3: `Seluruh perbaikan Alt 2 ditambah <strong>pelebaran ${locBtn("siliwangi", "Jl. Siliwangi")} menjadi 4 lajur bermedian</strong>. Namun kebutuhan <strong>pembebasan 2.200&nbsp;m2 lahan pertokoan</strong> membuat biaya melonjak ke <strong>Rp52,12&nbsp;M (tidak layak ekonomi untuk APBD)</strong>.`,
      alt4: `Pembangunan ${locBtn("flyover", "jalan layang (Flyover) Utara-Selatan 550&nbsp;m")} agar arus lurus Margonda-Kartini melintas bebas lampu merah. <strong>Sangat efektif meredam kemacetan jangka panjang</strong>, namun biaya <strong>Rp252,54&nbsp;M</strong> direkomendasikan sebagai <strong>peta jalan pasca-2036 (APBN/KPBU)</strong>.`,
    };
    const solusiTxt = solusiMap[sc] || solusiMap.alt2;

    let cmpHtml = "";
    if (cmp.isBaseline) {
      const alt2Ref = window.SIM3D.SSOT.getComparisonVsAlt0("alt2", CFG.year, CFG.period, dynHr, CFG.volScale);
      cmpHtml = `
        <div class="nar-cmp-grid">
          <div class="nar-cmp-card is-bad">
            <span class="nar-cmp-lbl">Beban Kejenuhan (DJ)</span>
            <span class="nar-cmp-val">${mTip("dj", `${fmt(cur.djEff, 3)} (LOS ${cur.losEff})`, "Kondisi dasar Alt 0 tanpa penanganan.")}</span>
            <span class="nar-cmp-sub">Batas sehat <= 0,85</span>
          </div>
          <div class="nar-cmp-card is-bad">
            <span class="nar-cmp-lbl">Waktu Tunggu Rata-Rata</span>
            <span class="nar-cmp-val">${mTip("tundaan", `${fmt(cur.tEff, 1)} detik`, "Rata-rata waktu tunggu tiap kendaraan di simpang.")}</span>
            <span class="nar-cmp-sub">Alt 2 hemat ${fmt(alt2Ref.delayDeltaS, 1)} det (-${fmt(alt2Ref.delayDropPct, 1)}%)</span>
          </div>
          <div class="nar-cmp-card is-bad">
            <span class="nar-cmp-lbl">Estimasi Ekor Antrean</span>
            <span class="nar-cmp-val">${mTip("antrean", `${fmt(cur.qEff, 0)} meter`, "Perkiraan panjang antrean kendaraan saat fase merah.")}</span>
            <span class="nar-cmp-sub">Alt 2 pangkas -${fmt(alt2Ref.queueDeltaM, 0)} m (-${fmt(alt2Ref.queueDropPct, 1)}%)</span>
          </div>
          <div class="nar-cmp-card is-warn">
            <span class="nar-cmp-lbl">Kepadatan Merge Underpass</span>
            <span class="nar-cmp-val">${mTip("merge_vc", `${fmt(cur.vcEff, 3)} (LOS ${cur.mergeLosEff})`, "Pertemuan 2 lajur Underpass + 2 lajur Margonda NB -> 3 lajur.")}</span>
            <span class="nar-cmp-sub">Alt 2 turunkan -${fmt(alt2Ref.mergeDropPct, 1)}%</span>
          </div>
        </div>
      `;
    } else {
      const djTone = cur.djEff <= 0.85 ? "is-good" : cur.djEff <= 1.0 ? "is-warn" : "is-bad";
      const mgTone = cur.vcEff <= 0.85 ? "is-good" : cur.vcEff <= 1.0 ? "is-warn" : "is-bad";
      cmpHtml = `
        <div class="nar-cmp-grid">
          <div class="nar-cmp-card ${djTone}">
            <span class="nar-cmp-lbl">Perubahan Kejenuhan (DJ)</span>
            <span class="nar-cmp-val">${mTip("dj", `${fmt(base.djEff, 3)} &rarr; ${fmt(cur.djEff, 3)}`, `Penurunan kejenuhan sebesar ${fmt(cmp.djDropPct, 1)}% dibanding kondisi tanpa penanganan.`)}</span>
            <span class="nar-cmp-sub">Turun ${fmt(cmp.djDropPct, 1)}% (LOS ${cmp.losFrom} &rarr; ${cmp.losTo})</span>
          </div>
          <div class="nar-cmp-card is-good">
            <span class="nar-cmp-lbl">Penghematan Waktu Tunggu</span>
            <span class="nar-cmp-val">${mTip("tundaan", `-${fmt(cmp.delayDeltaS, 1)} det (${fmt(cur.tEff, 1)} d)`, `Dari ${fmt(base.tEff, 1)} det (Alt 0) turun menjadi ${fmt(cur.tEff, 1)} det.`)}</span>
            <span class="nar-cmp-sub">Lebih cepat ${fmt(cmp.delayDropPct, 1)}%</span>
          </div>
          <div class="nar-cmp-card is-good">
            <span class="nar-cmp-lbl">Pemendekan Antrean</span>
            <span class="nar-cmp-val">${mTip("antrean", `-${fmt(cmp.queueDeltaM, 0)} m (${fmt(cur.qEff, 0)} m)`, `Dari ${fmt(base.qEff, 0)} m (Alt 0) memendek menjadi ${fmt(cur.qEff, 0)} m.`)}</span>
            <span class="nar-cmp-sub">Antrean susut ${fmt(cmp.queueDropPct, 1)}%</span>
          </div>
          <div class="nar-cmp-card ${mgTone}">
            <span class="nar-cmp-lbl">Perubahan Merge Underpass</span>
            <span class="nar-cmp-val">${mTip("merge_vc", `${fmt(base.vcEff, 3)} &rarr; ${fmt(cur.vcEff, 3)}`, `Taper ${cur.taperM} m memperbaiki kelancaran pertemuan arus Underpass.`)}</span>
            <span class="nar-cmp-sub">Turun ${fmt(cmp.mergeDropPct, 1)}% (LOS ${cmp.mergeLosFrom} &rarr; ${cmp.mergeLosTo})</span>
          </div>
        </div>
      `;
    }

    const growthTag = snap.growthPct > 0.1 ? `+${fmt(snap.growthPct, 1)}% dibanding 2026` : "Tahun Dasar";
    box.innerHTML = `
      <div class="nar-meta-bar">
        <span class="nar-pill">Tahun ${snap.year} (${growthTag})</span>
        <span class="nar-pill">${snap.periodLabel}</span>
      </div>
      <div class="nar-block">
        <span class="nar-lbl">1. Kondisi &amp; Situasi Lalu Lintas</span>
        <p class="nar-txt">${kondisiTxt}</p>
      </div>
      <div class="nar-block">
        <span class="nar-lbl">2. Penanganan pada Skenario Ini</span>
        <p class="nar-txt">${solusiTxt}</p>
      </div>
      <div class="nar-block">
        <span class="nar-lbl">3. Perbandingan Kinerja terhadap Kondisi Eksisting (Alt 0)</span>
        ${cmpHtml}
        <div class="nar-hover-hint">Klik nama ruas berwarna biru untuk fokus peta, atau arahkan kursor ke angka bergaris bawah untuk melihat rumus &amp; rujukan resmi.</div>
      </div>
    `;
    const [jx, jy] = worldRefs?.juncXY || [5.0, -5.5];
    const [mx, my] = worldRefs?.mergeXY || [109.83, 178.96];
    const locCamMap = {
      simpang: { pos: [jx + 56, 56, -jy + 80], tgt: [jx + 8, 0, -jy - 4], label: "Simpang 3 Margonda - Siliwangi" },
      underpass: { pos: [-92, 54, 72], tgt: [-18, 0, -16], label: "Underpass Dewi Sartika (1-Arah)" },
      merge: { pos: [mx + 34, 58, -my + 102], tgt: [mx - 14, 0, -my + 26], label: "Zona Merge Underpass (INTERAKSI SPACE)" },
      tugu_jam: { pos: [42, 38, 56], tgt: [10, 2, 16], label: "Pulau Segitiga Tugu Jam & Slip Lane" },
      siliwangi: { pos: [56, 68, 56], tgt: [172, 0, 30], label: "Koridor Jl. Siliwangi" },
      kalibaru: { pos: [-115, 76, -32], tgt: [-46, 0, -120], label: "Kali Baru & Sempadan Drainase" },
      flyover: { pos: [88, 128, 175], tgt: [18, 4, -22], label: "Flyover Utara-Selatan 550 m" },
    };
    box.querySelectorAll(".nar-loc-link").forEach((btn) => {
      const triggerFocus = () => {
        const target = locCamMap[btn.dataset.locFocus];
        if (!target) return;
        flyCameraTo(target.pos, target.tgt, 780);
        showToast(`Fokus lokasi: ${target.label}`, 3400);
      };
      btn.addEventListener("click", triggerFocus);
      btn.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          triggerFocus();
        }
      });
    });
  }

  function setScenarioCardTab(tabName) {
    CFG.scCardTab = tabName === "teknis" ? "teknis" : "awam";
    const tabAwam = document.getElementById("scTabAwam");
    const tabTeknis = document.getElementById("scTabTeknis");
    const btnAwam = document.getElementById("btnScTabAwam");
    const btnTeknis = document.getElementById("btnScTabTeknis");
    const isAwam = CFG.scCardTab === "awam";
    if (tabAwam) tabAwam.hidden = !isAwam;
    if (tabTeknis) tabTeknis.hidden = isAwam;
    btnAwam?.classList.toggle("active", isAwam);
    btnAwam?.setAttribute("aria-selected", isAwam ? "true" : "false");
    btnTeknis?.classList.toggle("active", !isAwam);
    btnTeknis?.setAttribute("aria-selected", !isAwam ? "true" : "false");
  }

  function renderScenarioSpotlight(sc) {
    const guide = buildScenarioGuide(sc);
    activeHotspots = guide.hotspots || [];

    const badge = document.getElementById("scCardBadge");
    const title = document.getElementById("scCardTitle");
    const desc = document.getElementById("scCardDesc");
    const kpis = document.getElementById("scCardKpis");
    const chips = document.getElementById("scCardChips");
    if (badge) {
      badge.textContent = guide.badge;
      badge.className = `sc-badge ${guide.tone}`;
    }
    if (title) title.textContent = guide.title;
    if (desc) desc.textContent = guide.desc;
    if (kpis) {
      kpis.innerHTML = guide.kpis
        .map((k) => `<div class="sc-kpi-pill"><span>${k.lbl}</span><strong class="metric-tip" tabindex="0" data-metric-key="${k.mKey || "dj"}">${k.val}</strong></div>`)
        .join("");
    }
    if (chips) {
      chips.innerHTML = "";
      activeHotspots.forEach((hs) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sc-hotspot-chip";
        btn.dataset.hotspotId = hs.id;
        btn.innerHTML = `<span class="sc-chip-num">${hs.num}</span><span>${hs.label}</span>`;
        btn.addEventListener("pointerenter", () => showHotspotHovercard(hs, btn));
        btn.addEventListener("pointerleave", () => hideHotspotHovercard(false));
        btn.addEventListener("focus", () => showHotspotHovercard(hs, btn));
        btn.addEventListener("blur", () => hideHotspotHovercard(false));
        btn.addEventListener("click", () => focusHotspot(hs.id));
        chips.appendChild(btn);
      });
    }

    renderPublicNarrative(sc);
    setScenarioCardTab(CFG.scCardTab);

    // Build 3D projected pins in #hotspotLayer
    const layer = document.getElementById("hotspotLayer");
    if (layer) {
      layer.innerHTML = "";
      activeHotspots.forEach((hs) => {
        const pin = document.createElement("button");
        pin.type = "button";
        pin.className = `hotspot-pin ${guide.tone}`;
        pin.dataset.hotspotId = hs.id;
        pin.setAttribute("aria-label", `Titik ${hs.num}: ${hs.label}`);
        pin.innerHTML = `<span class="hotspot-num">${hs.num}</span><span>${hs.label}</span>`;
        pin.addEventListener("pointerenter", () => showHotspotHovercard(hs, pin));
        pin.addEventListener("pointerleave", () => hideHotspotHovercard(false));
        pin.addEventListener("focus", () => showHotspotHovercard(hs, pin));
        pin.addEventListener("blur", () => hideHotspotHovercard(false));
        pin.addEventListener("click", () => focusHotspot(hs.id));
        layer.appendChild(pin);
      });
    }
    window.SIM3D.Glossary?.decorate?.(document.getElementById("scenarioSpotlightCard"));
    updateAllOverlays();
    return guide;
  }

  function updateHotspotPins() { updateAllOverlays(); }

  /* ------------------------------------------------------------------------
     v5.1: 10 Traffic Counting Survey Station Pins (TC-01..TC-10) & Quick Input
     ------------------------------------------------------------------------ */
  function buildTcPins() {
    const layer = document.getElementById("tcPinLayer");
    const stations = window.SIM3D.SSOT?.getTcStations?.() || [];
    const obsList = window.SIM3D.SSOT?.state?.tcObservations || [];
    activeTcPins = stations.map((st) => {
      const obs = obsList.find((o) => o.stationId === st.id);
      return {
        ...st,
        obs,
        worldPos: window.SIM3D.World.pt(st.dx, st.dy, 1.8),
        camPos: [st.dx + 44, 52, -st.dy + 64],
        camTgt: [st.dx, 0, -st.dy],
      };
    });
    if (!layer) return;
    layer.innerHTML = "";
    activeTcPins.forEach((st) => {
      const pCls = st.priority.toLowerCase();
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `tc-pin ${pCls}${st.obs ? " has-data" : ""}`;
      btn.dataset.tcId = st.id;
      btn.setAttribute("aria-label", `Pos Survei ${st.id}: ${st.name}`);
      btn.innerHTML = st.obs
        ? `<span class="tc-pin-badge">${st.id}</span><span>${st.obs.totalKend.toLocaleString("id-ID")}</span>`
        : `<span class="tc-pin-badge">${st.id}</span>`;
      const hsCompat = {
        tag: `POS SURVEI ${st.id} (${st.priorityLabel})`,
        area: `WGS84: ${st.lat.toFixed(6)}, ${st.lng.toFixed(6)}`,
        title: st.name,
        desc: `${st.desc} (${st.form}, ${st.crew}).`,
        impact: st.obs
          ? `Data terinput (Jam ${String(st.obs.hour).padStart(2, "0")}:00): ${st.obs.totalKend.toLocaleString("id-ID")} kend/jam (SM ${st.obs.sm}, MP ${st.obs.mp}, AU ${st.obs.au}, KB ${st.obs.kb}, Bus ${st.obs.bus}).`
          : "Klik pin untuk fokus lokasi di 3D & membuka form input survei pada pos ini.",
        refs: ["pkji2023", "pedomanFs2026"],
        foot: "Klik pin pos survei untuk terbang ke lokasi & buka form input",
      };
      btn.addEventListener("pointerenter", () => showHotspotHovercard(hsCompat, btn));
      btn.addEventListener("pointerleave", () => hideHotspotHovercard(false));
      btn.addEventListener("focus", () => showHotspotHovercard(hsCompat, btn));
      btn.addEventListener("blur", () => hideHotspotHovercard(false));
      btn.addEventListener("click", () => {
        hideHotspotHovercard(true);
        focusTcStation(st.id, true);
      });
      layer.appendChild(btn);
    });
    updateAllOverlays();
  }

  function updateTcPins() { updateAllOverlays(); }

  function focusTcStation(stationId, openDialogAfter = false) {
    const st = activeTcPins.find((s) => s.id === stationId);
    if (!st) return;
    if (!CFG.showTcPins) {
      CFG.showTcPins = true;
      const chk = document.getElementById("chkTcPins");
      if (chk) chk.checked = true;
      updateTcPins();
    }
    flyCameraTo(st.camPos, st.camTgt, 780);
    const sel = document.getElementById("tcStationSelect");
    if (sel) {
      sel.value = st.id;
      updateTcStationMetaUI();
    }
    showToast(`Lokasi Survei ${st.id}: ${st.name} (${st.lat.toFixed(5)}, ${st.lng.toFixed(5)}).`, 3800);
    if (openDialogAfter) {
      const dlg = document.getElementById("dataSyncDialog");
      if (dlg && !dlg.open) {
        setTcDialogTab("manual");
        refreshDataStatusUI();
        dlg.showModal();
      }
    }
  }

  function setTcDialogTab(tab) {
    const isManual = tab !== "upload";
    const pM = document.getElementById("tcPaneManual");
    const pU = document.getElementById("tcPaneUpload");
    const bM = document.getElementById("btnTcTabManual");
    const bU = document.getElementById("btnTcTabUpload");
    if (pM) pM.hidden = !isManual;
    if (pU) pU.hidden = isManual;
    bM?.classList.toggle("active", isManual);
    bM?.setAttribute("aria-selected", isManual ? "true" : "false");
    bU?.classList.toggle("active", !isManual);
    bU?.setAttribute("aria-selected", !isManual ? "true" : "false");
  }

  function updateTcStationMetaUI() {
    const sel = document.getElementById("tcStationSelect");
    const hrSel = document.getElementById("tcHourSelect");
    const metaEl = document.getElementById("tcStationMeta");
    const stations = window.SIM3D.SSOT?.getTcStations?.() || [];
    const st = stations.find((s) => s.id === sel?.value) || stations[0];
    if (!st) return;
    if (metaEl) {
      metaEl.innerHTML = `<strong>${st.id} (${st.priorityLabel})</strong>: ${st.desc}<br/>Koordinat WGS84: <code>${st.lat.toFixed(6)}, ${st.lng.toFixed(6)}</code> &middot; Formulir: <strong>${st.form}</strong> (${st.crew})`;
    }
    const h = parseInt(hrSel?.value || "17", 10);
    const hRow = window.SIM3D.SSOT?.ssot?.hourly_24h?.[h];
    if (hRow) {
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = Math.round(v || 0); };
      setVal("inTcSm", hRow.sm);
      setVal("inTcMp", hRow.mp);
      setVal("inTcAu", hRow.au);
      setVal("inTcKb", hRow.kb);
      setVal("inTcBus", hRow.bus);
    }
  }

  function renderTcHistoryUI() {
    const wrap = document.getElementById("tcHistoryWrap");
    const listEl = document.getElementById("tcHistoryList");
    const obsList = window.SIM3D.SSOT?.state?.tcObservations || [];
    if (!wrap || !listEl) return;
    if (!obsList.length) {
      wrap.hidden = true;
      listEl.innerHTML = "";
      return;
    }
    wrap.hidden = false;
    listEl.innerHTML = obsList
      .map((o) => `
        <div class="tc-hist-row">
          <span><strong>${o.stationId}</strong> (Jam ${String(o.hour).padStart(2, "0")}:00) &middot; <strong>${o.totalKend.toLocaleString("id-ID")} kend/j</strong> (SM ${o.sm}, MP ${o.mp}, AU ${o.au}, KB ${o.kb}, Bus ${o.bus})</span>
          <button type="button" class="btn btn-neu btn-sm" data-focus-tc="${o.stationId}">Lihat di 3D</button>
        </div>`)
      .join("");
    listEl.querySelectorAll("[data-focus-tc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("dataSyncDialog")?.close();
        focusTcStation(btn.dataset.focusTc, false);
      });
    });
  }

  /* ------------------------------------------------------------------------
     v6.7: 9 Kamera CCTV Dishub Depok (2 Pin 3D Akurat 500 m + 7 Referensi Sidebar)
     Mendukung pemutar live on-demand penuh via proxy lokal FastAPI + Portal Popup
     ------------------------------------------------------------------------ */
  function getCctvProxyBase() {
    if (window.SIM3D?.SSOT?.state?.hasFastApiBackend) return "";
    try {
      const q = new URLSearchParams(window.location.search).get("cctvProxy");
      if (q && /^https?:\/\//i.test(q)) return q.replace(/\/+$/, "");
    } catch (_e) {}
    if (typeof window.SIM3D_CCTV_PROXY_BASE === "string" && /^https?:\/\//i.test(window.SIM3D_CCTV_PROXY_BASE)) {
      return window.SIM3D_CCTV_PROXY_BASE.replace(/\/+$/, "");
    }
    return null;
  }

  function buildCctvPins() {
    const layer = document.getElementById("cctvPinLayer");
    const cams = (window.SIM3D.SSOT?.getCctvCameras?.() || []).filter((c) => c.showPin !== false);
    activeCctvPins = cams.map((c) => ({
      ...c,
      worldPos: window.SIM3D.World.pt(c.pinDx, c.pinDy, 4.6),
      camPos: [c.pinDx + 46, 56, -c.pinDy + 68],
      camTgt: [c.pinDx, 0, -c.pinDy],
    }));
    if (!layer) return;
    layer.innerHTML = "";
    activeCctvPins.forEach((cam) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cctv-pin ${cam.portalStatus}`;
      btn.dataset.cctvId = cam.id;
      btn.setAttribute("aria-label", `CCTV ${cam.name}`);
      btn.innerHTML = `<span class="cctv-pin-dot"></span><span>&#128249; ${cam.name}</span>`;
      const hsCompat = {
        tag: `CCTV DISHUB DEPOK (${cam.portalStatus === "online" ? "PORTAL ONLINE" : "PORTAL OFFLINE"})`,
        area: `Pin 3D (500 m) · Jarak ${cam.distKm.toFixed(2).replace(".", ",")} km · ${cam.lat.toFixed(5)}, ${cam.lng.toFixed(5)}`,
        title: cam.name,
        desc: `Lokasi: ${cam.area}. Kamera pemantauan lalu lintas resmi Dinas Perhubungan Kota Depok (IP ${cam.ip || cam.id}).`,
        impact: "Klik pin kamera untuk membuka popup pemutar siaran langsung HLS & 7 kamera koridor sekitar.",
        refs: ["dishub_depok"],
        foot: "Klik pin kamera untuk membuka popup siaran CCTV Dishub Depok",
      };
      btn.addEventListener("pointerenter", () => showHotspotHovercard(hsCompat, btn));
      btn.addEventListener("pointerleave", () => hideHotspotHovercard(false));
      btn.addEventListener("focus", () => showHotspotHovercard(hsCompat, btn));
      btn.addEventListener("blur", () => hideHotspotHovercard(false));
      btn.addEventListener("click", () => {
        hideHotspotHovercard(true);
        openCctvModal(cam.id);
      });
      layer.appendChild(btn);
    });
    updateAllOverlays();
  }

  function updateCctvPins() { updateAllOverlays(); }

  function ensureHlsLib() {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (hlsScriptPromise) return hlsScriptPromise;
    hlsScriptPromise = new Promise((resolve) => {
      const sc = document.createElement("script");
      sc.src = "https://cdn.jsdelivr.net/npm/hls.js@1.5.15/dist/hls.min.js";
      sc.async = true;
      sc.onload = () => resolve(window.Hls || null);
      sc.onerror = () => resolve(null);
      document.head.appendChild(sc);
    });
    return hlsScriptPromise;
  }

  function stopCctvStream() {
    if (cctvHeartbeatTimer) {
      clearInterval(cctvHeartbeatTimer);
      cctvHeartbeatTimer = null;
    }
    if (activeCctvStreamIp) {
      const prevIp = activeCctvStreamIp;
      activeCctvStreamIp = null;
      const proxyBase = getCctvProxyBase();
      if (proxyBase !== null) {
        fetch(`${proxyBase}/api/cctv-stop/${encodeURIComponent(prevIp)}`, { method: "POST", keepalive: true }).catch(() => {});
      }
    }
    if (activeHlsInstance) {
      try { activeHlsInstance.destroy(); } catch (e) {}
      activeHlsInstance = null;
    }
    const vid = document.getElementById("cctvVideo");
    if (vid) {
      vid.pause();
      vid.removeAttribute("src");
      vid.load();
    }
  }

  function renderCctvSidebarList() {
    const listEl = document.getElementById("cctvCamList");
    const cams = window.SIM3D.SSOT?.getCctvCameras?.() || [];
    if (!listEl) return;
    listEl.innerHTML = cams
      .map((c) => `
        <button type="button" class="cctv-cam-btn${c.id === activeCctvCamId ? " active" : ""}" data-cam-id="${c.id}">
          <span class="cctv-cam-top">
            <strong>${c.name}</strong>
            <span class="cctv-pill ${c.portalStatus}">${c.portalStatus === "online" ? "Online" : "Offline"}</span>
          </span>
          <span class="cctv-cam-sub">${c.showPin === false ? "Koridor (Luar 500 m)" : "Pin 3D (500 m)"} &middot; ${c.distKm.toFixed(2).replace(".", ",")} km &middot; ${c.ip || c.id}</span>
        </button>`)
      .join("");
    listEl.querySelectorAll(".cctv-cam-btn").forEach((b) => {
      b.addEventListener("click", () => selectCctvCamera(b.dataset.camId));
    });
  }

  async function refreshLiveCctvStatuses() {
    const proxyBase = getCctvProxyBase();
    if (proxyBase === null) return;
    try {
      const res = await fetch(`${proxyBase}/api/cctv-statuses`, { cache: "no-store" });
      if (!res.ok) return;
      const j = await res.json();
      if (!j?.ok || !j?.by_ip) return;
      const cams = window.SIM3D.SSOT?.getCctvCameras?.() || [];
      let changed = false;
      cams.forEach((c) => {
        const live = j.by_ip[c.ip];
        if (!live) return;
        const st = Number(live.status_on) === 1 || Number(live.exists) === 1 ? "online" : "offline";
        if (c.portalStatus !== st) {
          c.portalStatus = st;
          changed = true;
        }
      });
      if (changed) {
        renderCctvSidebarList();
        buildCctvPins();
      }
    } catch (_e) {}
  }

  function setCctvTab(tab) {
    const isHls = tab !== "portal";
    const pH = document.getElementById("cctvPaneHls");
    const pP = document.getElementById("cctvPanePortal");
    const bH = document.getElementById("btnCctvTabHls");
    const bP = document.getElementById("btnCctvTabPortal");
    if (pH) pH.hidden = !isHls;
    if (pP) pP.hidden = isHls;
    bH?.classList.toggle("active", isHls);
    bH?.setAttribute("aria-selected", isHls ? "true" : "false");
    bP?.classList.toggle("active", !isHls);
    bP?.setAttribute("aria-selected", !isHls ? "true" : "false");
    if (!isHls) {
      const frame = document.getElementById("cctvPortalFrame");
      if (frame && !frame.src) frame.src = "https://dishub.depok.go.id/cctv";
    }
  }

  async function selectCctvCamera(camId) {
    const cams = window.SIM3D.SSOT?.getCctvCameras?.() || [];
    const cam = cams.find((c) => c.id === camId) || cams[0];
    if (!cam) return;
    const reqSeq = ++cctvSelectSeq;
    activeCctvCamId = cam.id;

    document.querySelectorAll("#cctvCamList .cctv-cam-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.camId === cam.id);
    });
    const nameEl = document.getElementById("cctvActiveName");
    const metaEl = document.getElementById("cctvActiveMeta");
    const hintEl = document.getElementById("cctvPortalHint");
    const noteEl = document.getElementById("cctvStreamNote");
    const focusBtn = document.getElementById("btnCctvFocus3d");
    const ov = document.getElementById("cctvStreamOverlay");
    const ovTitle = document.getElementById("cctvOverlayTitle");
    const ovDesc = document.getElementById("cctvOverlayDesc");

    if (nameEl) nameEl.textContent = cam.name;
    if (metaEl) metaEl.textContent = `${cam.area} · ${cam.showPin === false ? "Referensi Luar 500 m" : "Pin 3D (500 m)"} · Jarak ${cam.distKm.toFixed(2).replace(".", ",")} km · WGS84: ${cam.lat.toFixed(5)}, ${cam.lng.toFixed(5)}`;
    if (hintEl) hintEl.textContent = cam.name;
    if (focusBtn) focusBtn.hidden = cam.showPin === false;
    if (noteEl) {
      noteEl.innerHTML = `<strong>Sumber Stream Resmi:</strong> <code>${cam.streamUrl}</code> &middot; IP: <code>${cam.ip || cam.id}</code> &middot; Status Audit 8 Des 2026: <strong>${cam.portalStatus === "online" ? "Online / LIVE" : "Offline"}</strong>.`;
    }

    stopCctvStream();
    if (ov) ov.hidden = false;

    const proxyBase = getCctvProxyBase();
    const vid = document.getElementById("cctvVideo");

    if (proxyBase === null) {
      // Mode Statis GitHub Pages: coba native HLS jika didukung browser (Safari/iOS),
      // jika diblokir CORS dishub.depok.go.id tampilkan panduan & tombol pindah ke Tab Portal di dalam popup.
      if (vid && vid.canPlayType("application/vnd.apple.mpegurl") && cam.portalStatus === "online") {
        vid.src = cam.streamUrl;
        vid.play().then(() => { if (ov) ov.hidden = true; }).catch(() => {});
      }
      if (ovTitle) {
        ovTitle.textContent = cam.portalStatus === "online"
          ? `Kamera "${cam.name}" Aktif LIVE di Portal Dishub Depok`
          : `Kamera "${cam.name}" Terpantau Offline pada Audit 8 Des 2026`;
      }
      if (ovDesc) {
        ovDesc.textContent = cam.portalStatus === "online"
          ? `Server dishub.depok.go.id mengunci header CORS khusus domain dsw.depok.go.id serta memulai aliran HLS secara on-demand, sehingga mode statis GitHub Pages tidak dapat memutar .m3u8 langsung. Klik "Tampilkan Portal di Popup" di bawah untuk memantau di dalam jendela ini, atau jalankan server lokal FastAPI (localhost:8765) untuk pemutaran video LIVE otomatis.`
          : `Kamera ini belum merespons RTSP pada audit 8 Des 2026. Anda dapat memilih kamera koridor aktif LIVE di daftar kiri (JPO Ramayana 1, Simpang GDC 1/2, Jembatan Panus) atau memeriksa langsung pada Tab Portal Resmi Dishub di dalam popup ini.`;
      }
      return;
    }

    // Mode Server Lokal FastAPI (atau custom proxy): picu siklus resmi on-demand Dishub Depok!
    if (ovTitle) ovTitle.textContent = `Memulai Siaran On-Demand "${cam.name}"...`;
    if (ovDesc) ovDesc.textContent = `Menghubungi server resmi dishub.depok.go.id untuk mengaktifkan aliran HLS kamera ${cam.ip || cam.id} (maks. ~10 detik).`;

    try {
      const startRes = await fetch(`${proxyBase}/api/cctv-start/${encodeURIComponent(cam.ip || cam.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama: cam.name }),
      });
      if (reqSeq !== cctvSelectSeq) return;
      const startJson = await startRes.json();
      if (!startJson?.ok || !startJson?.proxy_url) {
        if (ovTitle) ovTitle.textContent = `Kamera "${cam.name}" Sedang Tidak Merespons RTSP`;
        if (ovDesc) ovDesc.textContent = `${startJson?.error || "Server Dishub Depok belum dapat mengaktifkan siaran untuk kamera ini."} Coba kamera aktif LIVE lain di daftar kiri atau klik "Coba Muat Ulang Stream".`;
        return;
      }

      activeCctvStreamIp = cam.ip || cam.id;
      if (cam.portalStatus !== "online") {
        cam.portalStatus = "online";
        renderCctvSidebarList();
        buildCctvPins();
      }
      const streamSrc = `${proxyBase}${startJson.proxy_url}?t=${Date.now()}`;
      cctvHeartbeatTimer = setInterval(() => {
        if (!activeCctvStreamIp) return;
        fetch(`${proxyBase}/api/cctv-heartbeat/${encodeURIComponent(activeCctvStreamIp)}`, { method: "POST" }).catch(() => {});
      }, 20000);

      const HlsCtor = await ensureHlsLib();
      if (reqSeq !== cctvSelectSeq) return;
      if (HlsCtor && HlsCtor.isSupported() && vid) {
        const hls = new HlsCtor({ lowLatencyMode: true, maxBufferLength: 10, liveSyncDurationCount: 2 });
        activeHlsInstance = hls;
        hls.loadSource(streamSrc);
        hls.attachMedia(vid);
        hls.on(HlsCtor.Events.MANIFEST_PARSED, () => {
          if (ov) ov.hidden = true;
          vid.play().catch(() => {});
        });
        hls.on(HlsCtor.Events.ERROR, (_ev, data) => {
          if (data?.fatal) {
            if (ov) ov.hidden = false;
            if (ovTitle) ovTitle.textContent = `Gagal Mendekode Stream "${cam.name}"`;
            if (ovDesc) ovDesc.textContent = "Koneksi segmen video HLS terputus dari server Dishub Depok. Klik Coba Muat Ulang Stream atau buka Tab Portal di popup ini.";
          }
        });
      } else if (vid && vid.canPlayType("application/vnd.apple.mpegurl")) {
        vid.src = streamSrc;
        if (ov) ov.hidden = true;
        vid.play().catch(() => {});
      }
    } catch (_err) {
      if (reqSeq !== cctvSelectSeq) return;
      if (ovTitle) ovTitle.textContent = `Tidak Dapat Terhubung ke Stream "${cam.name}"`;
      if (ovDesc) ovDesc.textContent = "Gunakan Tab Portal Resmi Dishub Depok di dalam popup ini untuk memantau status terkini.";
    }
  }

  function openCctvModal(camId = null) {
    const dlg = document.getElementById("cctvDialog");
    const listEl = document.getElementById("cctvCamList");
    const cams = window.SIM3D.SSOT?.getCctvCameras?.() || [];
    if (!dlg || !listEl) return;
    const firstOnline = cams.find((c) => c.portalStatus === "online");
    const targetId = camId || activeCctvCamId || firstOnline?.id || cams[0]?.id;
    activeCctvCamId = targetId;
    renderCctvSidebarList();
    setCctvTab("hls");
    if (!dlg.open) {
      dlg.showModal();
      dlg.querySelector('button[type="submit"]')?.focus();
    }
    refreshLiveCctvStatuses();
    selectCctvCamera(targetId);
  }

  function hideScenarioOverlays(hidden) {
    const card = document.getElementById("scenarioSpotlightCard");
    if (card) card.hidden = Boolean(hidden);
    CFG.showScenarioHotspots = !hidden;
    CFG.showTcPins = false;
    CFG.showCctvPins = !hidden;
    updateHotspotPins();
    updateTcPins();
    updateCctvPins();
    if (hidden) hideHotspotHovercard(true);
  }

  /* ------------------------------------------------------------------------
     v6.6: Pola Kemacetan 24 Jam (Hasil Survei) & TC 7 Hari x 3 Sesi Bina Marga
     ------------------------------------------------------------------------ */
  function loadPrimaryTc7dFromStorage() {
    try {
      const raw = localStorage.getItem(TC7D_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.slots && Object.keys(parsed.slots).length > 0) {
          primaryTc7dOverride = parsed;
        }
      }
    } catch (_e) {
      primaryTc7dOverride = null;
    }
  }

  async function loadGmapsTrafficData() {
    loadPrimaryTc7dFromStorage();
    try {
      const res = await fetch(`data/gmaps_traffic_timeseries.json?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) gmapsTrafficData = await res.json();
    } catch (_e) {
      gmapsTrafficData = null;
    }
    return gmapsTrafficData;
  }

  function getActiveWeeklyTc7d() {
    const base = gmapsTrafficData?.weekly_tc_7d;
    if (!base || !base.days) return null;
    if (!primaryTc7dOverride || !primaryTc7dOverride.slots) {
      return { ...base, isPrimary: false, primaryFileName: null, primaryCount: 0 };
    }
    const emp = base.meta?.emp_pkji_2023 || { sm: 0.2, mp: 1.0, au: 1.0, bus: 1.8, kb: 1.8 };
    const shares = base.meta?.rasio_lokasi || {
      simpang3: 1.0,
      koridor_terpadu: 1.58242,
      utara: 0.47619,
      selatan: 0.28571,
      timur: 0.23810,
      underpass: 0.58242,
    };
    const ratio24 = Number(base.meta?.rasio_24j_ke_9j ?? 1.81393);
    const base9h = Number(base.meta?.baseline_ssot?.total_9h_kend ?? 41220);
    const ovSlots = primaryTc7dOverride.slots;

    const mergedDays = {};
    for (const dk of base.day_order || Object.keys(base.days)) {
      const origDay = base.days[dk];
      const newSessions = {};
      let day9hK = 0;
      let day9hS = 0;
      let peakK = 0;
      let peakH = 17;

      for (const sMeta of base.sessions_meta || []) {
        const sid = sMeta.id;
        const origSes = origDay.sessions[sid];
        let sSm = 0, sMp = 0, sAu = 0, sBus = 0, sKb = 0, sK = 0, sSmp = 0, spdSum = 0, ciSum = 0;
        const newSlots = origSes.slots.map((sl) => {
          const ov = ovSlots[`${dk}_${sl.hour}`];
          const sm = ov ? ov.sm : sl.sm;
          const mp = ov ? ov.mp : sl.mp;
          const au = ov ? ov.au : sl.au;
          const bus = ov ? ov.bus : sl.bus;
          const kb = ov ? ov.kb : sl.kb;
          const totK = sm + mp + au + bus + kb;
          const totS = Number((sm * emp.sm + mp * emp.mp + au * emp.au + bus * emp.bus + kb * emp.kb).toFixed(1));
          sSm += sm; sMp += mp; sAu += au; sBus += bus; sKb += kb;
          sK += totK; sSmp += totS;
          spdSum += sl.avg_speed_kmj; ciSum += sl.avg_ci;
          if (totK > peakK) { peakK = totK; peakH = sl.hour; }
          return {
            ...sl,
            sm, mp, au, bus, kb,
            total_kend: totK,
            total_smp: totS,
            koridor_terpadu_kend: Math.round(totK * shares.koridor_terpadu),
            koridor_terpadu_smp: Number((totS * shares.koridor_terpadu).toFixed(1)),
            utara_kend: Math.round(totK * shares.utara),
            utara_smp: Number((totS * shares.utara).toFixed(1)),
            selatan_kend: Math.round(totK * shares.selatan),
            selatan_smp: Number((totS * shares.selatan).toFixed(1)),
            timur_kend: Math.round(totK * shares.timur),
            timur_smp: Number((totS * shares.timur).toFixed(1)),
            underpass_kend: Math.round(totK * shares.underpass),
            underpass_smp: Number((totS * shares.underpass).toFixed(1)),
            isPrimarySlot: Boolean(ov),
          };
        });
        const sSmpR = Number(sSmp.toFixed(1));
        newSessions[sid] = {
          ...origSes,
          subtotal: {
            sm: sSm, mp: sMp, au: sAu, bus: sBus, kb: sKb,
            total_kend: sK,
            total_smp: sSmpR,
            koridor_terpadu_kend: Math.round(sK * shares.koridor_terpadu),
            koridor_terpadu_smp: Number((sSmpR * shares.koridor_terpadu).toFixed(1)),
            utara_kend: Math.round(sK * shares.utara),
            utara_smp: Number((sSmpR * shares.utara).toFixed(1)),
            selatan_kend: Math.round(sK * shares.selatan),
            selatan_smp: Number((sSmpR * shares.selatan).toFixed(1)),
            timur_kend: Math.round(sK * shares.timur),
            timur_smp: Number((sSmpR * shares.timur).toFixed(1)),
            underpass_kend: Math.round(sK * shares.underpass),
            underpass_smp: Number((sSmpR * shares.underpass).toFixed(1)),
            avg_speed_kmj: Number((spdSum / Math.max(1, newSlots.length)).toFixed(1)),
            avg_ci: Number((ciSum / Math.max(1, newSlots.length)).toFixed(2)),
          },
          slots: newSlots,
        };
        day9hK += sK;
        day9hS += sSmp;
      }
      mergedDays[dk] = {
        ...origDay,
        dayFactor: Number((day9hK / Math.max(1, base9h)).toFixed(4)),
        total_9h_kend: day9hK,
        total_9h_smp: Number(day9hS.toFixed(1)),
        lhr_est_kend: Math.round(day9hK * ratio24),
        lhr_est_smp: Number((day9hS * ratio24).toFixed(1)),
        peak_hour: peakH,
        peak_kend: peakK,
        sessions: newSessions,
      };
    }

    return {
      ...base,
      days: mergedDays,
      isPrimary: true,
      primaryFileName: primaryTc7dOverride.fileName || "CSV Primer 7 Hari",
      primaryCount: Object.keys(ovSlots).length,
      primaryImportedAt: primaryTc7dOverride.importedAt || "",
    };
  }

  function importPrimaryTc7dCsv(csvText, fileName = "tc_primer_7hari.csv") {
    const lines = String(csvText || "").replace(/\r\n/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return { ok: false, count: 0, message: "Berkas CSV kosong atau hanya berisi header." };
    const delim = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
    const hdr = lines[0].split(delim).map((h) => h.trim().toLowerCase().replace(/[^a-z0-9_]/g, ""));
    const idxHari = hdr.findIndex((h) => h === "hari" || h === "day");
    const idxJam = hdr.findIndex((h) => h === "jam" || h === "hour" || h === "waktu");
    const idxSm = hdr.findIndex((h) => h === "sm" || h === "motor" || h === "sepeda_motor");
    const idxMp = hdr.findIndex((h) => h === "mp" || h === "mobil" || h === "mpv");
    const idxAu = hdr.findIndex((h) => h === "au" || h === "angkot");
    const idxBus = hdr.findIndex((h) => h === "bus" || h === "biskita");
    const idxKb = hdr.findIndex((h) => h === "kb" || h === "truk" || h === "kend_berat");
    if (idxHari < 0 || idxJam < 0 || idxSm < 0 || idxMp < 0) {
      return { ok: false, count: 0, message: "Header wajib minimal: hari, jam, sm, mp (opsional: au, bus, kb)." };
    }
    const dayAlias = {
      senin: "senin", sen: "senin", mon: "senin", monday: "senin",
      selasa: "selasa", sel: "selasa", tue: "selasa", tuesday: "selasa",
      rabu: "rabu", rab: "rabu", wed: "rabu", wednesday: "rabu",
      kamis: "kamis", kam: "kamis", thu: "kamis", thursday: "kamis",
      jumat: "jumat", jum: "jumat", fri: "jumat", friday: "jumat",
      sabtu: "sabtu", sab: "sabtu", sat: "sabtu", saturday: "sabtu",
      minggu: "minggu", min: "minggu", sun: "minggu", sunday: "minggu",
    };
    const validHours = new Set([6, 7, 8, 11, 12, 13, 16, 17, 18]);
    const parsedSlots = {};
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(delim).map((c) => c.trim());
      const dk = dayAlias[String(cols[idxHari] || "").toLowerCase()];
      const hrMatch = String(cols[idxJam] || "").match(/^(\d{1,2})/);
      const hr = hrMatch ? Number(hrMatch[1]) : -1;
      if (!dk || !validHours.has(hr)) continue;
      const sm = Math.max(0, Math.round(Number(cols[idxSm]) || 0));
      const mp = Math.max(0, Math.round(Number(cols[idxMp]) || 0));
      const au = idxAu >= 0 ? Math.max(0, Math.round(Number(cols[idxAu]) || 0)) : 0;
      const bus = idxBus >= 0 ? Math.max(0, Math.round(Number(cols[idxBus]) || 0)) : 0;
      const kb = idxKb >= 0 ? Math.max(0, Math.round(Number(cols[idxKb]) || 0)) : 0;
      if (sm + mp + au + bus + kb <= 0) continue;
      parsedSlots[`${dk}_${hr}`] = { sm, mp, au, bus, kb };
    }
    const cnt = Object.keys(parsedSlots).length;
    if (cnt === 0) {
      return { ok: false, count: 0, message: "Tidak ditemukan baris slot jam sibuk valid (Pagi 06-08, Siang 11-13, Sore 16-18)." };
    }
    primaryTc7dOverride = {
      fileName,
      importedAt: new Date().toISOString().slice(0, 19).replace("T", " "),
      slots: parsedSlots,
    };
    try { localStorage.setItem(TC7D_STORAGE_KEY, JSON.stringify(primaryTc7dOverride)); } catch (_e) {}
    updateGmapsTrafficOverlay();
    window.SIM3D.Dashboard?.refresh?.();
    showToast(`Berhasil memuat ${cnt} slot jam sibuk Data Survei Primer (${fileName}).`, 3800);
    return { ok: true, count: cnt, message: `Berhasil memuat ${cnt} slot jam sibuk Data Survei Primer (${fileName}).` };
  }

  function resetPrimaryTc7d() {
    primaryTc7dOverride = null;
    try { localStorage.removeItem(TC7D_STORAGE_KEY); } catch (_e) {}
    updateGmapsTrafficOverlay();
    window.SIM3D.Dashboard?.refresh?.();
    showToast("Estimasi profil 7 hari dikembalikan ke Analisis Database Kajian.", 3200);
  }

  function computeGmapsSnapshot(hourArg = null, scenarioOverride = null, modeOverride = null, dayOverride = null) {
    if (!gmapsTrafficData || !gmapsTrafficData.profiles) return null;
    const hr = Math.max(0, Math.min(23, Math.round(hourArg !== null ? hourArg : CFG.gmapsHour)));
    const dayKey = dayOverride !== null ? dayOverride : (CFG.gmapsDay || "all");
    const wk7 = getActiveWeeklyTc7d();
    const dayObj = dayKey !== "all" && wk7?.days?.[dayKey] ? wk7.days[dayKey] : null;

    const profKey = dayObj
      ? (dayKey === "sabtu" || dayKey === "minggu" ? "weekend" : "weekday")
      : (gmapsTrafficData.profiles[CFG.gmapsProfile] ? CFG.gmapsProfile : "peak_observed");
    const prof = gmapsTrafficData.profiles[profKey];
    const row = prof.hourly?.[hr] || prof.hourly?.[17];
    if (!row) return null;

    let daySlot = null;
    if (dayObj) {
      for (const sKey of ["pagi", "siang", "sore"]) {
        const found = dayObj.sessions?.[sKey]?.slots?.find((sl) => sl.hour === hr);
        if (found) { daySlot = found; break; }
      }
    }

    const sc = scenarioOverride || CFG.scenario || "alt0";
    const mode = modeOverride || CFG.gmapsMode || "scenario";
    const scFactor = mode === "observed"
      ? 1.0
      : Number(gmapsTrafficData.scenario_improvement_factors?.[sc]?.sevMul ?? 1.0);
    const yrMul = mode === "observed"
      ? 1.0
      : Math.pow(window.SIM3D.SSOT?.getYearGrowthFactor?.(CFG.year || "2026") || 1.0, 0.55);
    const volMul = mode === "observed" ? 1.0 : Math.max(0.75, Math.min(1.35, Number(CFG.volScale || 1.0)));

    const segMap = {};
    let spdSum = 0, ciSum = 0, cnt = 0, maxLvl = 1;
    const segDefs = gmapsTrafficData.segments || [];
    for (const sd of segDefs) {
      const vb = Number(sd.freeFlowKmh || 44);
      const raw = (daySlot?.segments?.[sd.id]) || row.segments?.[sd.id] || { lvl: 1, sev: 1.0, spdKmh: vb, ci: 1.0 };
      const dayScale = dayObj && !daySlot ? Number(dayObj.dayFactor || 1.0) : 1.0;
      const rawSpd = Math.max(4.0, Number(raw.spdKmh || vb));
      const rawCi = Math.max(1.0, Number(raw.ci || (vb / rawSpd)));
      const baseExcess = Math.max(0, rawCi - 1.0) * dayScale;
      const adjCi = Number(Math.max(1.0, Math.min(6.0, 1.0 + baseExcess * scFactor * yrMul * volMul)).toFixed(2));
      const spdKmh = Number(Math.max(4.5, Math.min(vb * 0.95, vb / adjCi)).toFixed(1));
      const ci = Number(Math.max(1.0, vb / Math.max(4.5, spdKmh)).toFixed(2));
      const lvl = ci > 2.60 ? 4 : ci > 1.75 ? 3 : ci > 1.25 ? 2 : 1;
      segMap[sd.id] = { lvl, sev: ci, spdKmh, ci, obsTypicalLvl: raw.obsTypicalLvl ?? null };
      spdSum += spdKmh;
      ciSum += ci;
      if (lvl > maxLvl) maxLvl = lvl;
      cnt++;
    }

    const ssotHrRow = window.SIM3D.SSOT?.ssot?.hourly_24h?.[hr];
    const tcKend = daySlot
      ? daySlot.total_kend
      : Math.round((row.ssotKend || ssotHrRow?.total_kend || 0) * (dayObj ? dayObj.dayFactor : 1.0));
    const tcSmp = daySlot
      ? daySlot.total_smp
      : Number(((ssotHrRow?.total_smp ?? tcKend * 0.592) * (dayObj ? dayObj.dayFactor : 1.0)).toFixed(1));

    return {
      profileKey: profKey,
      profileLabel: dayObj ? `${dayObj.label} (${dayObj.kind})` : prof.label,
      dayKey,
      dayLabel: dayObj ? dayObj.label : "Rata-rata 7 Hari",
      isPrimaryTc: Boolean(daySlot?.isPrimarySlot || wk7?.isPrimary),
      mode,
      scenario: sc,
      hour: hr,
      label: `${String(hr).padStart(2, "0")}:00`,
      periode: row.periode || "Normal",
      ssotKend: tcKend,
      tcKend,
      tcSmp,
      avgSpeedKmh: cnt ? Number((spdSum / cnt).toFixed(1)) : 32.0,
      avgCi: cnt ? Number((ciSum / cnt).toFixed(2)) : 1.0,
      maxLvl,
      segments: segMap,
    };
  }

  function updateGmapsTrafficOverlay() {
    const snap = computeGmapsSnapshot();
    const rng = document.getElementById("rngTrafficHour");
    const lblH = document.getElementById("lblGmapsHour");
    const lblS = document.getElementById("lblGmapsAvgSpd");
    const lblC = document.getElementById("lblGmapsAvgCi");
    const lblTc = document.getElementById("lblGmapsTcVol");
    const lblSrc = document.getElementById("lblGmapsTcStatus");
    const selDay = document.getElementById("selGmapsDay");
    const selSes = document.getElementById("selGmapsSession");
    if (selDay && selDay.value !== CFG.gmapsDay) selDay.value = CFG.gmapsDay;
    if (selSes && selSes.value !== CFG.gmapsSession) selSes.value = CFG.gmapsSession;
    const hrStr = `${String(CFG.gmapsHour).padStart(2, "0")}:00 WIB`;
    if (rng) {
      rng.value = String(CFG.gmapsHour);
      rng.setAttribute("aria-valuetext", hrStr);
      rng.style.setProperty("--attr-min", rng.min || "0");
      rng.style.setProperty("--attr-max", rng.max || "23");
      rng.style.setProperty("--control-value", String(CFG.gmapsHour));
    }
    if (lblH) lblH.textContent = hrStr;
    if (snap) {
      if (lblS) lblS.textContent = `Kecepatan: ${snap.avgSpeedKmh.toFixed(1).replace(".", ",")} km/j`;
      if (lblC) lblC.textContent = `Indeks CI: ${snap.avgCi.toFixed(2).replace(".", ",")}`;
      if (lblTc) lblTc.textContent = `TC (${snap.dayKey === "all" ? "Rata2 7H" : snap.dayLabel}): ${snap.tcKend.toLocaleString("id-ID")} kend/j (${Math.round(snap.tcSmp).toLocaleString("id-ID")} smp/j)`;
      if (lblSrc) {
        lblSrc.textContent = snap.isPrimaryTc ? "Primer CSV" : "Analisis Database Kajian";
        lblSrc.classList.toggle("is-primary", Boolean(snap.isPrimaryTc));
      }
      if (worldRefs && window.SIM3D.World?.updateGmapsTrafficLayer) {
        window.SIM3D.World.updateGmapsTrafficLayer(worldRefs, snap.segments, CFG.showGmapsTraffic);
      }
    } else if (worldRefs?.gmapsTrafficGroup) {
      worldRefs.gmapsTrafficGroup.visible = Boolean(CFG.showGmapsTraffic);
    }
  }

  function stopGmapsSweep() {
    if (gmapsSweepTimer) {
      clearInterval(gmapsSweepTimer);
      gmapsSweepTimer = null;
    }
    const btn = document.getElementById("btnGmapsSweep");
    if (btn) btn.textContent = "Putar 24J";
  }

  function startGmapsSweep() {
    stopGmapsSweep();
    const btn = document.getElementById("btnGmapsSweep");
    if (btn) btn.textContent = "Hentikan";
    if (CFG.gmapsHour < 6 || CFG.gmapsHour >= 22) CFG.gmapsHour = 6;
    syncPeriodFromGmapsHour(CFG.gmapsHour);
    gmapsSweepTimer = setInterval(() => {
      const nextHr = CFG.gmapsHour >= 22 ? 6 : CFG.gmapsHour + 1;
      syncPeriodFromGmapsHour(nextHr);
    }, 850);
  }

  /* ------------------------------------------------------------------------
     Scenario & Camera Presets (5 Scenarios + 6 Unobstructed Camera Presets)
     ------------------------------------------------------------------------ */
  function applyScenarioSettings(sc, opts = {}) {
    const prevWasFlyover = CFG.scenario === "alt4";
    const nextIsFlyover = sc === "alt4";
    CFG.scenario = sc;
    const scSel = document.getElementById("scenarioSelect");
    if (scSel && scSel.value !== sc) scSel.value = sc;
    const sig = window.SIM3D.SSOT.getScenarioSignalDesign(sc);
    CFG.cycleLen = sig.cycle_s;
    CFG.greenNorth = sig.gNorth;
    CFG.pelicanSec = sig.pelican;
    CFG.overlapEnabled = sig.overlap;

    if (sc === "alt0") {
      CFG.frictionPct = 75;
      worldRefs.waterBarrierGroup.visible = true;
      worldRefs.permanentMedianGroup.visible = false;
      worldRefs.mergeTaperGroup.visible = false;
      worldRefs.laybyGroup.visible = false;
      worldRefs.wideningGroup.visible = false;
      worldRefs.flyoverGroup.visible = false;
    } else if (sc === "alt1") {
      CFG.frictionPct = 40;
      worldRefs.waterBarrierGroup.visible = true;
      worldRefs.permanentMedianGroup.visible = false;
      worldRefs.mergeTaperGroup.visible = false;
      worldRefs.laybyGroup.visible = false;
      worldRefs.wideningGroup.visible = false;
      worldRefs.flyoverGroup.visible = false;
    } else if (sc === "alt2") {
      CFG.frictionPct = 25;
      worldRefs.waterBarrierGroup.visible = false;
      worldRefs.permanentMedianGroup.visible = true;
      worldRefs.mergeTaperGroup.visible = true;
      worldRefs.laybyGroup.visible = true;
      worldRefs.wideningGroup.visible = false;
      worldRefs.flyoverGroup.visible = false;
    } else if (sc === "alt3") {
      CFG.frictionPct = 20;
      worldRefs.waterBarrierGroup.visible = false;
      worldRefs.permanentMedianGroup.visible = true;
      worldRefs.mergeTaperGroup.visible = true;
      worldRefs.laybyGroup.visible = true;
      worldRefs.wideningGroup.visible = true;
      worldRefs.flyoverGroup.visible = false;
    } else {
      // Alt 4: Flyover Utara-Selatan 550m 4/2-T (Roadmap >2036)
      CFG.frictionPct = 18;
      worldRefs.waterBarrierGroup.visible = false;
      worldRefs.permanentMedianGroup.visible = true;
      worldRefs.mergeTaperGroup.visible = true;
      worldRefs.laybyGroup.visible = true;
      worldRefs.wideningGroup.visible = false;
      worldRefs.flyoverGroup.visible = true;
    }

    window.SIM3D.World.updateRoadMarkingStyle(worldRefs, sc);
    window.SIM3D.World.updateWeatherVisuals(worldRefs, 0.016, CFG.weatherMode, sc, controls?.target, lights, scene, CFG.lighting);
    // TASK 3: Instant Steady-State Density on EVERY scenario switch (not just Alt 4)!
    if (engine && (opts.reseed !== false)) {
      const curHr = CFG.period === "cycle24"
        ? (engine.state.dynamicHour || 7.0)
        : window.SIM3D.SSOT.getRepresentativeHour(CFG.period, 7);
      telemetryHistory = [];
      const st = engine.reseedForContext(CFG, worldRefs, curHr, 64);
      lastHudUpdate = -1;
      updateSignalVisuals();
      if (st) updateTelemetryUI(st);
    }
    renderer.shadowMap.needsUpdate = true;

    document.getElementById("rngFriction").value = CFG.frictionPct;
    document.getElementById("lblFriction").textContent = `${CFG.frictionPct}%`;
    updatePhaseBreakdown();
    renderSSOTBox();

    const guide = renderScenarioSpotlight(sc);
    renderHazardPanel();
    updateGmapsTrafficOverlay();
    window.SIM3D.Dashboard?.refresh?.();
    if (opts.autoFly && CFG.autoZoomScenario && guide?.defaultCam) {
      flyCameraTo(guide.defaultCam.pos, guide.defaultCam.tgt, 860);
      showToast(`Skenario aktif: ${guide.title} - arahkan kursor pada angka atau pin untuk detail.`, 4200);
    }
  }

  function setCameraPreset(preset, animate = false) {
    CFG.camPreset = preset;
    document.querySelectorAll(".btn-cam").forEach((b) => b.classList.toggle("active", b.dataset.cam === preset));

    const [jx, jy] = worldRefs.juncXY;
    const [mx, my] = worldRefs.mergeXY;
    let pos, tgt;

    if (preset === "iso") {
      pos = [55, 195, 255];
      tgt = [35, 0, -45];
    } else if (preset === "top") {
      pos = [25, 440, -15];
      tgt = [25, 0, -25];
    } else if (preset === "simpang") {
      pos = [jx + 52, 54, -jy + 78];
      tgt = [jx + 6, 0, -jy - 4];
    } else if (preset === "merge") {
      pos = [mx + 34, 58, -my + 102];
      tgt = [mx - 14, 0, -my + 26];
    } else if (preset === "siliwangi") {
      // Unobstructed elevated corridor sightline looking straight along Jl. Siliwangi (4 -> 2/2-TT, ZERO building obstruction!)
      pos = [56, 68, 56];
      tgt = [178, 0, 30];
    } else if (preset === "kartini") {
      pos = [-15, 68, 215];
      tgt = [-55, 0, 125];
    } else {
      return;
    }

    if (animate) flyCameraTo(pos, tgt, 680);
    else {
      cancelCamAnim();
      camera.position.set(pos[0], pos[1], pos[2]);
      controls.target.set(tgt[0], tgt[1], tgt[2]);
      controls.update();
    }
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */
  function setupDialogClosedByFallback() {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const outside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dlg) => {
      let downOut = false;
      dlg.addEventListener("pointerdown", (e) => (downOut = outside(e, dlg)));
      dlg.addEventListener("pointerup", (e) => { if (downOut && outside(e, dlg)) dlg.close(); });
    });
  }

  function handleUploadedFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const res = window.SIM3D.SSOT.importTrafficDataFile(file.name, String(reader.result || ""));
        const out = document.getElementById("tcImportResult");
        out.hidden = false;
        const expStr = (res.expansionFactor || window.SIM3D.SSOT.getExpansionFactor()).toFixed(4).replace(".", ",");
        out.innerHTML = `
          <strong>Berhasil mengimpor ${res.fileName}</strong> (${res.mode})<br/>
          Arus Harian Terhitung: <strong>${res.totalKend.toLocaleString("id-ID")} kend/hari</strong> |
          Jam Puncak: <strong>${res.peakKend.toLocaleString("id-ID")} kend/jam</strong>
          ${res.peakRatioPct ? `(Rasio ${res.peakRatioPct}% terhadap baseline)` : ""}
          ${res.expanded3SessionEst ? `<br/>Estimasi Ekspansi 3 Sesi (&times;${expStr}): <strong>${res.expanded3SessionEst.toLocaleString("id-ID")} kend/hari</strong>` : ""}
        `;
        showToast(`Data Traffic Counting "${file.name}" diterapkan ke simulasi 3D & Mini Dashboard.`);
      } catch (err) {
        const out = document.getElementById("tcImportResult");
        out.hidden = false;
        out.innerHTML = `<strong style="color:var(--accent-red)">Gagal mengimpor berkas:</strong> ${err.message}`;
      }
    };
    reader.readAsText(file);
  }

  function setupEvents(wrap) {
    setupDialogClosedByFallback();

    document.getElementById("btnCompassNorth").addEventListener("click", resetNorthUp);
    document.getElementById("btnNavMode").addEventListener("click", () => {
      const next = CFG.navMode === "orbit" ? "pan" : "orbit";
      setNavMode(next);
      showToast(next === "pan" ? "Mode Geser Layar (Pan) aktif." : "Mode Putar 3D (Orbit) aktif.");
    });
    document.getElementById("btnZoomIn").addEventListener("click", () => zoomCamera(0.78));
    document.getElementById("btnZoomOut").addEventListener("click", () => zoomCamera(1.28));

    function syncAudioButtonUI() {
      const btn = document.getElementById("btnAudioToggle");
      if (!btn) return;
      const enabled = Boolean(window.SIM3D.KrlAudio?.state?.enabled ?? true);
      btn.classList.toggle("is-muted", !enabled);
      btn.setAttribute("aria-pressed", enabled ? "true" : "false");
      btn.setAttribute("aria-label", enabled ? "Suara Kereta KRL: Aktif" : "Suara Kereta KRL: Dibisukan");
      btn.title = enabled ? "Bisukan suara kereta KRL" : "Aktifkan suara kereta KRL";
    }
    syncAudioButtonUI();

    const unlockAudioOnce = () => {
      window.SIM3D.KrlAudio?.unlock?.();
    };
    document.addEventListener("pointerdown", unlockAudioOnce, { once: true, passive: true });
    document.addEventListener("keydown", unlockAudioOnce, { once: true, passive: true });
    document.addEventListener("wheel", unlockAudioOnce, { once: true, passive: true });

    document.getElementById("btnAudioToggle")?.addEventListener("click", () => {
      const ka = window.SIM3D.KrlAudio;
      if (!ka) return;
      const next = !ka.state.enabled;
      ka.setEnabled(next);
      syncAudioButtonUI();
      showToast(next ? "Suara kereta KRL aktif." : "Suara kereta KRL dibisukan.", 2800);
    });

    document.getElementById("btnThemeToggle").addEventListener("click", () => {
      const next = getActiveTheme() === "dark" ? "light" : "dark";
      CFG.lightingManualOverride = true;
      applyTheme(next, true);
      showToast(next === "dark" ? "Mode Gelap aktif." : "Mode Terang aktif.");
    });

    const ws = document.getElementById("mainWorkspace");
    const btnL = document.getElementById("btnToggleLeft");
    const btnR = document.getElementById("btnToggleRight");
    const btnMobL = document.getElementById("btnMobileLeft");
    const btnMobR = document.getElementById("btnMobileRight");
    const backdrop = document.getElementById("drawerBackdrop");

    const setScenarioCardCollapsed = (collapsed) => {
      const card = document.getElementById("scenarioSpotlightCard");
      const btnCol = document.getElementById("btnScToggleCollapse");
      if (!card || !btnCol) return;
      card.classList.toggle("collapsed", Boolean(collapsed));
      btnCol.innerHTML = collapsed ? "+" : "&minus;";
      btnCol.setAttribute("aria-expanded", collapsed ? "false" : "true");
    };

    const setMobileDrawer = (side) => {
      const next = side === activeMobileDrawer ? null : side;
      activeMobileDrawer = next;
      ws?.classList.toggle("mobile-left-open", next === "left");
      ws?.classList.toggle("mobile-right-open", next === "right");
      if (backdrop) backdrop.hidden = !next;
      btnMobL?.setAttribute("aria-expanded", next === "left" ? "true" : "false");
      btnMobR?.setAttribute("aria-expanded", next === "right" ? "true" : "false");
    };

    const applyResponsiveLayout = () => {
      const vw = window.innerWidth;
      if (vw > 1024 && activeMobileDrawer) {
        setMobileDrawer(null);
      }
      if (!userToggledScenarioCard) {
        setScenarioCardCollapsed(vw <= 1480);
      }
    };

    const triggerResize = () => {
      setTimeout(() => {
        const w = wrap.clientWidth, h = wrap.clientHeight;
        if (w > 10 && h > 10) {
          cachedWrapW = w;
          cachedWrapH = h;
          cameraDirty = true;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }, 280);
    };
    btnL?.addEventListener("click", () => { const col = ws.classList.toggle("left-collapsed"); btnL.innerHTML = col ? "&#9654;" : "&#9664;"; triggerResize(); });
    btnR?.addEventListener("click", () => { const col = ws.classList.toggle("right-collapsed"); btnR.innerHTML = col ? "&#9664;" : "&#9654;"; triggerResize(); });
    btnMobL?.addEventListener("click", () => setMobileDrawer("left"));
    btnMobR?.addEventListener("click", () => setMobileDrawer("right"));
    backdrop?.addEventListener("click", () => setMobileDrawer(null));
    document.querySelectorAll(".mobile-drawer-close").forEach((b) => b.addEventListener("click", () => setMobileDrawer(null)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activeMobileDrawer) setMobileDrawer(null);
    });
    applyResponsiveLayout();
    window._simApplyResponsive = applyResponsiveLayout;
    window._simSetMobileDrawer = setMobileDrawer;
    window._simSetScenarioCollapsed = setScenarioCardCollapsed;

    document.getElementById("scenarioSelect").addEventListener("change", (e) => applyScenarioSettings(e.target.value, { autoFly: true, reseed: true }));
    document.getElementById("btnScTabAwam")?.addEventListener("click", () => setScenarioCardTab("awam"));
    document.getElementById("btnScTabTeknis")?.addEventListener("click", () => setScenarioCardTab("teknis"));
    document.getElementById("btnScZoomMain")?.addEventListener("click", () => {
      const g = buildScenarioGuide(CFG.scenario);
      if (g?.defaultCam) flyCameraTo(g.defaultCam.pos, g.defaultCam.tgt, 760);
    });
    document.getElementById("btnScToggleCollapse")?.addEventListener("click", () => {
      userToggledScenarioCard = true;
      const card = document.getElementById("scenarioSpotlightCard");
      const nextCollapsed = !card.classList.contains("collapsed");
      setScenarioCardCollapsed(nextCollapsed);
    });
    const hcEl = document.getElementById("hotspotHovercard");
    hcEl?.addEventListener("pointerenter", () => clearTimeout(hovercardHideTimer));
    hcEl?.addEventListener("pointerleave", () => hideHotspotHovercard(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") hideHotspotHovercard(true); });
    renderer.domElement.addEventListener("pointerdown", cancelCamAnim);
    renderer.domElement.addEventListener("wheel", cancelCamAnim, { passive: true });
    document.getElementById("lightSelect").addEventListener("change", (e) => {
      CFG.lighting = e.target.value;
      CFG.lightingManualOverride = true;
      window.SIM3D.World.applySceneLighting(CFG.lighting, scene, lights, worldRefs, CFG.weatherMode);
      if (engine?.setEnvironmentMap && window.SIM3D.VehicleModels?.getProceduralEnvMap) {
        engine.setEnvironmentMap(window.SIM3D.VehicleModels.getProceduralEnvMap(renderer, CFG.lighting));
      }
      if (engine?.syncVehicleInstances) engine.syncVehicleInstances(CFG);
      renderer.shadowMap.needsUpdate = true;
      showToast(`Pencahayaan 3D diatur manual: ${e.target.options[e.target.selectedIndex]?.text || CFG.lighting}.`);
    });
    document.getElementById("weatherSelect")?.addEventListener("change", (e) => {
      setWeatherMode(e.target.value, true);
    });
    document.getElementById("chkDisasterLayer")?.addEventListener("change", (e) => {
      setDisasterLayer(e.target.checked);
    });
    document.getElementById("btnRefreshHazard")?.addEventListener("click", async () => {
      showToast("Memuat ulang data cuaca & kebencanaan realtime...", 2400);
      await window.SIM3D.HazardWeather?.refreshRealtime?.();
      if (CFG.weatherMode === "live") setWeatherMode("live", false);
      renderHazardPanel();
    });
    document.getElementById("yearSelect").addEventListener("change", (e) => {
      CFG.year = e.target.value;
      applyTimeContext({ reseed: true, announce: true });
    });
    document.getElementById("periodSelect").addEventListener("change", (e) => {
      CFG.period = e.target.value;
      CFG.lightingManualOverride = false;
      applyTimeContext({ reseed: true, announce: true });
    });
    document.getElementById("speedSelect").addEventListener("change", (e) => (CFG.speedMul = parseFloat(e.target.value)));

    document.getElementById("btnPlayPause").addEventListener("click", (e) => {
      CFG.playing = !CFG.playing;
      e.target.textContent = CFG.playing ? "Jeda" : "Mulai";
    });
    document.getElementById("btnReset").addEventListener("click", () => {
      applyTimeContext({ reseed: true, announce: false });
      showToast(`Simulasi diatur ulang untuk Tahun ${CFG.year} (${document.getElementById("periodSelect")?.selectedOptions?.[0]?.text || CFG.period}).`);
    });

    document.querySelectorAll(".btn-cam").forEach((btn) => btn.addEventListener("click", () => setCameraPreset(btn.dataset.cam, true)));

    document.getElementById("chkOverlap").addEventListener("change", (e) => {
      CFG.overlapEnabled = e.target.checked;
      updatePhaseBreakdown();
      updateSignalVisuals();
    });
    document.getElementById("rngCycle").addEventListener("input", (e) => {
      CFG.cycleLen = parseInt(e.target.value, 10);
      updatePhaseBreakdown();
      updateSignalVisuals();
    });
    document.getElementById("rngGreenNorth").addEventListener("input", (e) => {
      CFG.greenNorth = parseInt(e.target.value, 10);
      updatePhaseBreakdown();
      updateSignalVisuals();
    });
    document.getElementById("rngPelican").addEventListener("input", (e) => {
      CFG.pelicanSec = parseInt(e.target.value, 10);
      updatePhaseBreakdown();
      updateSignalVisuals();
    });
    document.getElementById("btnResetApill")?.addEventListener("click", () => {
      const sig = window.SIM3D.SSOT?.getScenarioSignalDesign?.(CFG.scenario);
      if (sig) {
        CFG.cycleLen = Number(sig.cycle_s);
        CFG.greenNorth = Number(sig.gNorth);
        CFG.pelicanSec = Number(sig.pelican);
        CFG.overlapEnabled = Boolean(sig.overlap);
      }
      updatePhaseBreakdown();
      updateSignalVisuals();
      showToast(`Pengaturan APILL & Pelican dikembalikan ke desain Database Kajian (${CFG.scenario.toUpperCase()}).`, 3200);
    });
    document.getElementById("rngVolScale").addEventListener("input", (e) => {
      CFG.volScale = parseFloat(e.target.value);
      document.getElementById("lblVolScale").textContent = `${CFG.volScale.toFixed(2).replace(".", ",")}x`;
      applyTimeContext({ reseed: false, announce: false });
    });
    document.getElementById("rngFriction").addEventListener("input", (e) => { CFG.frictionPct = parseInt(e.target.value, 10); document.getElementById("lblFriction").textContent = `${CFG.frictionPct}%`; });

    document.getElementById("chkSatellite").addEventListener("change", (e) => {
      CFG.showSatellite = e.target.checked;
      window.SIM3D.World.setSatelliteVisible(worldRefs, CFG.showSatellite);
    });
    document.getElementById("chkAutoZoomScenario")?.addEventListener("change", (e) => (CFG.autoZoomScenario = e.target.checked));
    document.getElementById("chkScenarioHotspots")?.addEventListener("change", (e) => {
      CFG.showScenarioHotspots = e.target.checked;
      updateHotspotPins();
    });
    document.getElementById("chkTcPins")?.addEventListener("change", (e) => {
      CFG.showTcPins = e.target.checked;
      updateTcPins();
    });
    document.getElementById("chkCctvPins")?.addEventListener("change", (e) => {
      CFG.showCctvPins = e.target.checked;
      updateAllOverlays();
    });
    document.getElementById("chkDirectionSigns")?.addEventListener("change", (e) => {
      CFG.showDirectionSigns = e.target.checked;
      updateAllOverlays();
    });
    document.getElementById("chkLabelsMain").addEventListener("change", (e) => {
      CFG.showLabelsMain = e.target.checked;
      updateAllOverlays();
    });
    document.getElementById("chkLabelsDetail").addEventListener("change", (e) => {
      CFG.showLabelsDetail = e.target.checked;
      updateAllOverlays();
    });
    document.getElementById("chkBuildings").addEventListener("change", (e) => {
      CFG.showBuildings = e.target.checked;
      if (worldRefs.osmBuildingsMesh) worldRefs.osmBuildingsMesh.visible = CFG.showBuildings;
      if (worldRefs.osmNightWindowsMesh) worldRefs.osmNightWindowsMesh.visible = CFG.showBuildings;
      renderer.shadowMap.needsUpdate = true;
    });
    document.getElementById("chkKrl").addEventListener("change", (e) => {
      CFG.showKrl = e.target.checked;
      worldRefs.krlTrainGroup.visible = CFG.showKrl;
    });
    document.getElementById("chkHeatmap").addEventListener("change", (e) => {
      CFG.showHeatmap = e.target.checked;
      worldRefs.heatmapGroup.visible = CFG.showHeatmap;
    });
    document.getElementById("chkGmapsTraffic")?.addEventListener("change", (e) => {
      CFG.showGmapsTraffic = e.target.checked;
      updateGmapsTrafficOverlay();
    });
    document.getElementById("selGmapsProfile")?.addEventListener("change", (e) => {
      CFG.gmapsProfile = e.target.value;
      if (CFG.gmapsDay !== "all") {
        CFG.gmapsDay = "all";
        CFG.tcDashDay = "avg7";
      }
      updateGmapsTrafficOverlay();
      window.SIM3D.Dashboard?.refresh?.();
    });
    document.getElementById("selGmapsMode")?.addEventListener("change", (e) => {
      CFG.gmapsMode = e.target.value;
      updateGmapsTrafficOverlay();
      window.SIM3D.Dashboard?.refresh?.();
    });
    document.getElementById("selGmapsDay")?.addEventListener("change", (e) => {
      CFG.gmapsDay = e.target.value || "all";
      CFG.tcDashDay = CFG.gmapsDay === "all" ? "avg7" : CFG.gmapsDay;
      updateGmapsTrafficOverlay();
      window.SIM3D.Dashboard?.refresh?.();
    });
    document.getElementById("selGmapsSession")?.addEventListener("change", (e) => {
      stopGmapsSweep();
      CFG.gmapsSession = e.target.value || "all";
      if (CFG.gmapsSession === "all") {
        CFG.period = "cycle24";
        CFG.lightingManualOverride = false;
        applyTimeContext({ reseed: false, announce: false });
        return;
      }
      const nextHr = CFG.gmapsSession === "pagi" ? 7 : CFG.gmapsSession === "siang" ? 12 : CFG.gmapsSession === "malam" ? 20 : 17;
      syncPeriodFromGmapsHour(nextHr, { keepSession: true });
    });
    document.getElementById("rngTrafficHour")?.addEventListener("input", (e) => {
      stopGmapsSweep();
      syncPeriodFromGmapsHour(parseInt(e.target.value, 10));
    });
    document.getElementById("btnGmapsSweep")?.addEventListener("click", () => {
      if (gmapsSweepTimer) stopGmapsSweep();
      else {
        if (!CFG.showGmapsTraffic) {
          CFG.showGmapsTraffic = true;
          const chk = document.getElementById("chkGmapsTraffic");
          if (chk) chk.checked = true;
        }
        startGmapsSweep();
      }
    });
    document.getElementById("btnOpenTimeseriesTab")?.addEventListener("click", () => {
      window.SIM3D.Dashboard?.open?.();
      window.SIM3D.Dashboard?.setTab?.("kemacetan", true);
    });

    document.querySelectorAll(".mini-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        CFG.ssotMiniTab = tab.dataset.ssotNode;
        document.querySelectorAll(".mini-tab").forEach((t) => {
          const on = t === tab;
          t.classList.toggle("active", on);
          t.setAttribute("aria-selected", on ? "true" : "false");
        });
        renderSSOTBox();
      });
    });

    document.getElementById("btnSnapshot")?.addEventListener("click", () => {
      renderer.render(scene, camera);
      const fn = `capture_visual_margonda_siliwangi_${CFG.scenario}_${CFG.year}.png`;
      const a = document.createElement("a");
      a.href = renderer.domElement.toDataURL("image/png");
      a.download = fn;
      a.click();
      showToast(`Capture visual 3D berhasil disimpan: ${fn}`);
    });

    const dataDlg = document.getElementById("dataSyncDialog");
    // Populate 10 TC survey stations dropdown inside Data & TC dialog
    const tcSel = document.getElementById("tcStationSelect");
    if (tcSel) {
      const stations = window.SIM3D.SSOT?.getTcStations?.() || [];
      tcSel.innerHTML = stations
        .map((st) => `<option value="${st.id}">${st.id} [${st.priority}] - ${st.name}</option>`)
        .join("");
      tcSel.addEventListener("change", updateTcStationMetaUI);
      document.getElementById("tcHourSelect")?.addEventListener("change", updateTcStationMetaUI);
      updateTcStationMetaUI();
    }
    document.getElementById("btnTcTabManual")?.addEventListener("click", () => setTcDialogTab("manual"));
    document.getElementById("btnTcTabUpload")?.addEventListener("click", () => setTcDialogTab("upload"));
    document.getElementById("btnFocusTcStation")?.addEventListener("click", () => {
      const stId = document.getElementById("tcStationSelect")?.value;
      dataDlg?.close();
      focusTcStation(stId, false);
    });
    document.getElementById("btnExportSsotJson")?.addEventListener("click", () => {
      const tag = window.SIM3D.SSOT.exportCurrentSsotJson();
      if (tag) showToast(`Berkas Database Kajian terbaru (${tag}) berhasil diunduh: ssot_sim_data.json.`);
    });
    document.getElementById("tcManualForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const out = document.getElementById("tcImportResult");
      try {
        const res = window.SIM3D.SSOT.addManualTcObservation({
          stationId: document.getElementById("tcStationSelect")?.value,
          hour: document.getElementById("tcHourSelect")?.value,
          sm: document.getElementById("inTcSm")?.value,
          mp: document.getElementById("inTcMp")?.value,
          au: document.getElementById("inTcAu")?.value,
          kb: document.getElementById("inTcKb")?.value,
          bus: document.getElementById("inTcBus")?.value,
        });
        const pInfo = await res.persistPromise;
        if (out) {
          out.hidden = false;
          out.innerHTML = `
            <strong>Data ${res.entry.stationId} (Jam ${String(res.entry.hour).padStart(2, "0")}:00 WIB) diterapkan langsung ke simulasi 3D!</strong><br/>
            Volume Pos: <strong>${res.entry.totalKend.toLocaleString("id-ID")} kend/jam</strong> |
            Arus Harian Database Kajian Baru: <strong>${res.summary.totalKend.toLocaleString("id-ID")} kend/hari</strong> (Puncak <strong>${res.summary.peakKend.toLocaleString("id-ID")} kend/j</strong>)<br/>
            <span style="font-size:0.74rem">${pInfo?.message || "Tersimpan pada sesi aktif."}</span>
          `;
        }
        showToast(`Data ${res.entry.stationId} diterapkan langsung ke simulasi 3D & Database Kajian!`);
      } catch (err) {
        if (out) {
          out.hidden = false;
          out.innerHTML = `<strong style="color:var(--accent-red)">Gagal menyimpan data survei:</strong> ${err.message}`;
        }
      }
    });

    document.getElementById("btnDataSync").addEventListener("click", () => {
      refreshDataStatusUI();
      updateTcStationMetaUI();
      window.SIM3D.Glossary?.decorate?.(dataDlg);
      dataDlg.showModal();
    });
    document.getElementById("chkAutoPoll").addEventListener("change", (e) => window.SIM3D.SSOT.setAutoPoll(e.target.checked));
    document.getElementById("btnReloadSsot").addEventListener("click", async () => {
      const res = await window.SIM3D.SSOT.checkAndReload(true);
      showToast(res.error ? `Gagal memuat ulang Database Kajian: ${res.error}` : "Database Kajian berhasil dimuat ulang.");
    });
    document.getElementById("btnResetBaseline").addEventListener("click", async () => {
      await window.SIM3D.SSOT.resetToBaseline();
      document.getElementById("tcImportResult").hidden = true;
      document.getElementById("btnReloadSsot")?.focus();
      showToast("Data dikembalikan ke Baseline Database Kajian 2026.");
    });

    // CCTV Dishub Depok Modal Controls (triggered directly from 3D Map CCTV Pins)
    const cctvDlg = document.getElementById("cctvDialog");
    document.getElementById("btnCctvTabHls")?.addEventListener("click", () => setCctvTab("hls"));
    document.getElementById("btnCctvTabPortal")?.addEventListener("click", () => setCctvTab("portal"));
    document.getElementById("btnCctvSwitchPortal")?.addEventListener("click", () => setCctvTab("portal"));
    document.getElementById("btnCctvRetryHls")?.addEventListener("click", () => selectCctvCamera(activeCctvCamId));
    document.getElementById("btnCctvCopyName")?.addEventListener("click", () => {
      const nm = document.getElementById("cctvActiveName")?.textContent || "";
      if (nm && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(nm).then(() => showToast(`Nama kamera "${nm}" disalin ke papan klip.`, 2600)).catch(() => {});
      }
    });
    document.getElementById("btnCctvFocus3d")?.addEventListener("click", () => {
      const camPin = activeCctvPins.find((c) => c.id === activeCctvCamId);
      const cams = window.SIM3D.SSOT?.getCctvCameras?.() || [];
      const cam = cams.find((c) => c.id === activeCctvCamId);
      cctvDlg?.close();
      if (camPin) {
        flyCameraTo(camPin.camPos, camPin.camTgt, 780);
        showToast(`Fokus lokasi CCTV ${camPin.name} di koridor 3D.`);
      } else if (cam) {
        flyCameraTo([cam.pinDx + 56, 72, -cam.pinDy + 74], [cam.pinDx, 0, -cam.pinDy], 780);
        showToast(`Arah kamera ${cam.name} (${cam.distKm.toFixed(2).replace(".", ",")} km dari simpang).`);
      }
    });
    cctvDlg?.addEventListener("close", () => stopCctvStream());

    const dz = document.getElementById("tcDropzone");
    const fileInput = document.getElementById("tcFileInput");
    dz.addEventListener("click", () => fileInput.click());
    dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } });
    dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("dragover"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
    dz.addEventListener("drop", (e) => { e.preventDefault(); dz.classList.remove("dragover"); if (e.dataTransfer?.files?.[0]) handleUploadedFile(e.dataTransfer.files[0]); });
    fileInput.addEventListener("change", () => { if (fileInput.files?.[0]) handleUploadedFile(fileInput.files[0]); fileInput.value = ""; });

    document.getElementById("btnDownloadSampleTc").addEventListener("click", () => {
      const csv = window.SIM3D.SSOT.generateSampleTrafficCountingCsv();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
      a.download = "template_counts_15min_margonda_siliwangi.csv";
      a.click();
    });

    document.getElementById("btnVissimExport")?.addEventListener("click", () => window.SIM3D.VissimExporter.openDialog(CFG));
    document.getElementById("btnDownloadVissimZip")?.addEventListener("click", () => {
      const res = window.SIM3D.VissimExporter.exportSelectedFormat(CFG, telemetryHistory);
      const lbl = res.format === "csv" ? "Paket Data CSV" : res.format === "vissim" ? "Paket PTV VISSIM" : "Paket Lengkap CSV + PTV VISSIM";
      showToast(`${lbl} (${res.fileCount} berkas) berhasil diunduh: ${res.zipName}`);
    });
    document.getElementById("btnDownloadCsvOnly")?.addEventListener("click", () => {
      const res = window.SIM3D.VissimExporter.exportCsvTelemetryOnly(CFG, telemetryHistory);
      showToast(`Data CSV telemetri simulasi berhasil diunduh: ${res.fileName}`);
    });
    document.getElementById("btnDownloadInpxOnly")?.addEventListener("click", () => {
      const fn = window.SIM3D.VissimExporter.exportInpxOnly(CFG);
      showToast(`Berkas jaringan XML PTV VISSIM diunduh: ${fn}`);
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap WebGL + Simulation Loop
     ------------------------------------------------------------------------ */
  async function init() {
    try {
      await Promise.all([
        window.SIM3D.SSOT.loadInitial(),
        window.SIM3D.HazardWeather ? window.SIM3D.HazardWeather.loadDisasterData() : Promise.resolve(null),
        loadGmapsTrafficData(),
      ]);
    } catch (err) {
      console.error("SSOT initial load error:", err);
      showToast("Peringatan: Gagal memuat ssot_sim_data.json.");
    }

    const canvas = document.getElementById("simCanvas");
    const wrap = canvas.parentElement;
    cachedWrapW = wrap.clientWidth || 800;
    cachedWrapH = wrap.clientHeight || 600;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false });
    // Fixed crisp GPU-light DPR locked once at init -> eliminates WebGL backbuffer reallocation blitz/jitter!
    const lockedDpr = Math.min(window.devicePixelRatio || 1, 1.2);
    renderer.setPixelRatio(lockedDpr);
    renderer.setSize(cachedWrapW, cachedWrapH);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;

    scene = new THREE.Scene();
    // near=1.4 (minDistance=10) supports close-up vehicle interior inspection while maintaining clean depth precision
    camera = new THREE.PerspectiveCamera(44, cachedWrapW / cachedWrapH, 1.4, 1850);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 10;
    controls.maxDistance = 680;
    controls.screenSpacePanning = false;
    controls.addEventListener("change", () => { cameraDirty = true; });

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.28);
    const hemiLight = new THREE.HemisphereLight(0xe8f4fd, 0x5b7060, 0.6);
    const sunLight = new THREE.DirectionalLight(0xfffaf0, 0.94);
    sunLight.position.set(170, 250, 130);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    sunLight.shadow.camera.left = -460;
    sunLight.shadow.camera.right = 460;
    sunLight.shadow.camera.top = 460;
    sunLight.shadow.camera.bottom = -460;
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 960;
    scene.add(ambientLight, hemiLight, sunLight);
    lights = { ambientLight, hemiLight, sunLight };

    worldRefs = window.SIM3D.World.buildWorld(scene, window.SIM3D.SSOT.geometry);
    engine = window.SIM3D.Engine.createEngine(worldRefs.vehicleGroup, worldRefs);
    if (engine?.setEnvironmentMap && window.SIM3D.VehicleModels?.getProceduralEnvMap) {
      engine.setEnvironmentMap(window.SIM3D.VehicleModels.getProceduralEnvMap(renderer, CFG.lighting));
    }

    worldRefs.heatmapGroup.visible = CFG.showHeatmap;
    worldRefs.gmapsTrafficGroup.visible = CFG.showGmapsTraffic;
    worldRefs.krlTrainGroup.visible = CFG.showKrl;
    window.SIM3D.World.setSatelliteVisible(worldRefs, CFG.showSatellite);
    applyScenarioSettings(CFG.scenario);
    updateGmapsTrafficOverlay();
    applyTheme(getActiveTheme(), true);
    setNavMode("orbit");
    setCameraPreset("iso");
    renderer.shadowMap.needsUpdate = true;

    window.SIM3D.Dashboard.init();
    window.SIM3D.TooltipsTour.init();
    setupEvents(wrap);

    window.SIM3D.SSOT.subscribe((_bundle, reason) => {
      refreshDataStatusUI();
      if (reason === "import-tc" || reason === "manual-tc" || reason === "import-json" || reason === "reset-baseline" || reason === "auto-update") {
        applyTimeContext({ reseed: true, announce: false });
      }
      if (reason === "auto-update") showToast("Pembaruan otomatis Database Kajian terdeteksi dan diterapkan!");
    });
    buildDirectionBadges();
    buildTcPins();
    buildCctvPins();
    refreshDataStatusUI();

    // Build verified report flood delineation polygons synchronously & start non-blocking realtime feeds
    if (window.SIM3D.HazardWeather) {
      window.SIM3D.HazardWeather.subscribe(() => {
        renderHazardPanel();
        if (CFG.weatherMode === "live") setWeatherMode("live", false);
      });
      if (window.SIM3D.HazardWeather.data) {
        window.SIM3D.World.buildHazardLayer(worldRefs, window.SIM3D.HazardWeather.data);
        worldRefs.hazardLayerGroup.visible = CFG.showDisasterLayer;
        buildHazardPins();
        renderHazardPanel();
      }
      setTimeout(() => window.SIM3D.HazardWeather.refreshRealtime(), 400);
    }

    window.addEventListener("resize", () => {
      window._simApplyResponsive?.();
      const w = wrap.clientWidth, h = wrap.clientHeight;
      if (w > 10 && h > 10) {
        cachedWrapW = w;
        cachedWrapH = h;
        cameraDirty = true;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });

    window.SIM3D.App = {
      getConfig: () => CFG,
      getEngine: () => engine,
      getWorldRefs: () => worldRefs,
      getTelemetryHistory: () => telemetryHistory,
      setMobileDrawer: (side) => window._simSetMobileDrawer?.(side),
      setScenarioCardCollapsed: (c) => {
        userToggledScenarioCard = true;
        window._simSetScenarioCollapsed?.(c);
      },
      applyResponsiveLayout: () => window._simApplyResponsive?.(),
      getRenderStats: () => ({
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        fps: lastMeasuredFps,
      }),
      getFrameTiming: () => {
        if (!frameSamplesMs.length) return { count: 0, avgMs: 0, p95Ms: 0, maxMs: 0 };
        const sorted = frameSamplesMs.slice().sort((a, b) => a - b);
        const sum = sorted.reduce((a, b) => a + b, 0);
        return {
          count: sorted.length,
          avgMs: Number((sum / sorted.length).toFixed(2)),
          p95Ms: Number(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))].toFixed(2)),
          maxMs: Number(sorted[sorted.length - 1].toFixed(2)),
        };
      },
      setScenarioCardTab,
      setCameraPreset,
      flyCameraTo,
      focusHotspot,
      focusTcStation,
      openCctvModal,
      setWeatherMode,
      setDisasterLayer,
      hideScenarioOverlays,
      getActiveHotspots: () => activeHotspots,
      getActiveTcPins: () => activeTcPins,
      getActiveCctvPins: () => activeCctvPins,
      getActiveHazardPins: () => activeHazardPins,
      getDirectionBadges: () => activeDirectionBadges,
      getAudioState: () => {
        const st = window.SIM3D.KrlAudio?.state;
        return st ? {
          enabled: st.enabled,
          unlocked: st.unlocked,
          samplePassLoaded: st.samplePassLoaded,
          sampleHornLoaded: st.sampleHornLoaded,
          sampleLoaded: st.sampleLoaded,
          nearestDistM: Number((st.nearestDistM || 9999).toFixed(2)),
          dopplerRatio: Number((st.dopplerRatio || 1.0).toFixed(4)),
          activeGain: Number((st.activeGain || 0).toFixed(4)),
          hornCount: st.hornCount || 0,
          clackCount: st.clackCount || 0,
        } : null;
      },
      getGmapsTrafficData: () => gmapsTrafficData,
      getWeeklyTc7d: getActiveWeeklyTc7d,
      getGmapsSnapshot: computeGmapsSnapshot,
      importPrimaryTc7dCsv,
      resetPrimaryTc7d,
      updateGmapsTrafficOverlay,
      setGmapsHour: (hr) => {
        stopGmapsSweep();
        syncPeriodFromGmapsHour(hr);
      },
      getRoutePolylines: () =>
        (engine?.routes || []).map((r) => ({
          id: r.id,
          onlyMode: r.onlyMode,
          pts: (r.poly?.pts || []).map((p) => [Number(p.x.toFixed(2)), Number((-p.z).toFixed(2))]),
        })),
      getGmapsTrafficRibbonMeta: () => worldRefs?.gmapsTrafficRibbonMeta || [],
      getPedWaitCoords: () =>
        (worldRefs?.zebraMeta || []).map((z) => ({
          id: z.id,
          waitA: [Number(z.pA.x.toFixed(2)), Number((-z.pA.z).toFixed(2))],
          waitB: [Number(z.pB.x.toFixed(2)), Number((-z.pB.z).toFixed(2))],
          curbA: [Number(z.curbA.x.toFixed(2)), Number((-z.curbA.z).toFixed(2))],
          curbB: [Number(z.curbB.x.toFixed(2)), Number((-z.curbB.z).toFixed(2))],
        })),
      setGmapsDay: (dk) => {
        CFG.gmapsDay = dk || "all";
        CFG.tcDashDay = CFG.gmapsDay === "all" ? "avg7" : CFG.gmapsDay;
        updateGmapsTrafficOverlay();
        window.SIM3D.Dashboard?.refresh?.();
      },
      setGmapsTrafficVisible: (on) => {
        CFG.showGmapsTraffic = Boolean(on);
        const chk = document.getElementById("chkGmapsTraffic");
        if (chk) chk.checked = CFG.showGmapsTraffic;
        updateGmapsTrafficOverlay();
      },
      setCustomCamera: (pos, tgt) => {
        cancelCamAnim();
        camera.position.set(pos[0], pos[1], pos[2]);
        controls.target.set(tgt[0], tgt[1], tgt[2]);
        controls.update();
        cameraDirty = true;
      },
      applyScenarioSettings,
      applyTimeContext,
      renderOnce: (stats) => {
        updateSignalVisuals();
        if (stats) {
          lastHudUpdate = -1;
          updateTelemetryUI(stats);
        }
        if (engine?.syncVehicleInstances) engine.syncVehicleInstances(CFG);
        window.SIM3D.World.updateWeatherVisuals(worldRefs, 0.016, CFG.weatherMode, CFG.scenario, controls.target, lights, scene, CFG.lighting);
        controls.update();
        updateCompassNeedle();
        renderer.render(scene, camera);
        updateAllOverlays();
      },
    };

    // Sync initial DOM select states (guards against browser form restoration or early user interaction during load)
    const domPeriod = document.getElementById("periodSelect")?.value;
    if (domPeriod && ["pagi", "siang", "sore", "malam", "cycle24"].includes(domPeriod)) CFG.period = domPeriod;
    const domYear = document.getElementById("yearSelect")?.value;
    if (domYear) CFG.year = domYear;
    const initTargetHour = CFG.period === "cycle24" ? 5.5 : window.SIM3D.SSOT.getRepresentativeHour(CFG.period, 7);
    CFG.gmapsHour = Math.floor(initTargetHour);
    CFG.gmapsSession = CFG.period === "cycle24" ? "all" : CFG.period;
    syncCycle24LightingIfAuto(true);

    // Instant steady-state population on initial frame
    const initStats = engine.reseedForContext(CFG, worldRefs, initTargetHour, 64);
    updateTimeContextBadges();
    renderSSOTBox();
    if (worldRefs) renderScenarioSpotlight(CFG.scenario);
    updateGmapsTrafficOverlay();
    updateSignalVisuals();
    if (initStats) { lastHudUpdate = -1; updateTelemetryUI(initStats); }
    updateAllOverlays();

    let lastTime = performance.now();
    let fpsFrames = 0;
    let fpsTimer = lastTime;

    function animate(now) {
      requestAnimationFrame(animate);
      const rawMs = Math.max(1, now - lastTime);
      lastTime = now;
      if (CFG.freezeRender) return;
      if (frameSamplesMs.length >= 180) frameSamplesMs.shift();
      frameSamplesMs.push(rawMs);

      const dtClamped = Math.min(0.05, Math.max(0.001, rawMs / 1000));
      dtSmooth = CFG.speedMul <= 1.1 ? (dtSmooth * 0.72 + dtClamped * 0.28) : dtClamped;
      const rawDt = Math.min(0.05, dtSmooth);

      if (CFG.playing) {
        const dt = rawDt * CFG.speedMul;
        const subSteps = dt > 0.045 ? Math.min(12, Math.ceil(dt / 0.038)) : 1;
        let stats;
        for (let s = 0; s < subSteps; s++) {
          stats = engine.step(dt / subSteps, CFG, worldRefs, s < subSteps - 1);
        }
        updateSignalVisuals(false);
        if (stats) updateTelemetryUI(stats);
      } else {
        updateSignalVisuals(false);
      }

      if (activeCamAnim) {
        stepCameraAnim(now);
        cameraDirty = true;
      }
      window.SIM3D.World.updateWeatherVisuals(worldRefs, rawDt, CFG.weatherMode, CFG.scenario, controls.target, lights, scene, CFG.lighting);
      if (window.SIM3D.KrlAudio && engine?.state?.krlTrains) {
        camera.getWorldDirection(_tmpCamDir);
        window.SIM3D.KrlAudio.update({
          trains: engine.state.krlTrains,
          camPos: camera.position,
          camDir: _tmpCamDir,
          playing: CFG.playing,
          showKrl: CFG.showKrl,
          speedMul: CFG.speedMul,
          dt: rawDt,
        });
      }
      controls.update();
      renderer.render(scene, camera);

      if (cameraDirty) {
        updateCompassNeedle();
        updateAllOverlays();
        cameraDirty = false;
      }

      fpsFrames++;
      if (now - fpsTimer >= 600) {
        const fps = Math.round((fpsFrames * 1000) / (now - fpsTimer));
        lastMeasuredFps = fps;
        setTextCached("lblFps", `${fps} FPS`);
        fpsFrames = 0;
        fpsTimer = now;
      }
    }
    requestAnimationFrame(animate);
  }

  window.addEventListener("DOMContentLoaded", init);
})();
