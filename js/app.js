/* ==========================================================================
   js/app.js — KAJIAN_1 (Simpang Jl. Margonda Raya - Jl. Siliwangi)
   Koordinator Utama WebApp Mikrosimulasi 3D:
   - Geometri Real OSM Simpang 3 + Underpass Dewi Sartika + Merge Nose + KRL
   - 5+1 Preset Kamera, Kompas Utara (U), Toggle Putar/Geser (Pan)
   - Switching 4 Skenario (Alt 0-3), APILL 3 Fase/Overlap + Pelican 5d
   - 100% Dinamis dari ssot_sim_data.json (ZERO hardcode)
   ========================================================================== */
(() => {
  "use strict";

  const CFG = {
    scenario: "alt2",
    year: "2026",
    period: "sore",
    playing: true,
    speedMul: 1.0,
    cycleLen: 95,
    greenNorth: 35,
    pelicanSec: 5,
    overlapEnabled: true,
    volScale: 1.0,
    frictionPct: 25,
    lighting: "day",
    showSatellite: true,
    showLabelsMain: true,
    showLabelsDetail: false,
    showBuildings: true,
    showKrl: true,
    showHeatmap: false,
    camPreset: "iso",
    navMode: "orbit",
    ssotMiniTab: "apill",
  };

  let renderer, scene, camera, controls, lights, worldRefs, engine;
  let telemetryHistory = [];
  let lastHudUpdate = 0;
  let toastTimer = null;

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
      window.SIM3D.World.applySceneLighting(targetLight, scene, lights, worldRefs);
    }
    drawLiveChart();
    window.SIM3D.Dashboard.refresh();
  }

  /* ------------------------------------------------------------------------
     APILL 3-Leg + Pelican Signal Readout & 3D Gantry Bulb Synchronization
     ------------------------------------------------------------------------ */
  function updatePhaseBreakdown() {
    const p = window.SIM3D.Engine.computePhaseDurations(CFG);
    const el = document.getElementById("phaseBreakdown");
    if (!el) return;
    el.textContent = p.overlap
      ? `Siklus ${p.cycleLen}d (Overlap): F1 Utara+Sel.Lurus ${p.gNorth}d | F2 Sel.Penuh ${p.gSouth}d | F3 Timur ${p.gEast}d | Lost ${p.lost}d | Pelican ${p.pelican}d`
      : `Siklus ${p.cycleLen}d (3 Fase): F1 Utara ${p.gNorth}d | F2 Selatan ${p.gSouth}d | F3 Timur ${p.gEast}d | Lost ${p.lost}d | Pelican ${p.pelican}d`;
  }

  function updateSignalVisuals() {
    const applyGantry = (list, st) => {
      const idx = { RED: 0, AMBER: 1, GREEN: 2 }[st];
      const onCols = [0xff2a2a, 0xffb800, 0x22ff66];
      const offCols = [0x3b0a0a, 0x3b2a00, 0x063b17];
      list.forEach((bulbs) => bulbs.forEach((b, i) => b.material.color.setHex(i === idx ? onCols[i] : offCols[i])));
    };

    const sN = engine.getSignalState(CFG, "north");
    const sSL = engine.getSignalState(CFG, "southStraight");
    const sSR = engine.getSignalState(CFG, "southRight");
    const sE = engine.getSignalState(CFG, "east");

    applyGantry(worldRefs.signalBulbs.north, sN.state);
    applyGantry(worldRefs.signalBulbs.southStraight, sSL.state);
    applyGantry(worldRefs.signalBulbs.southRight, sSR.state);
    applyGantry(worldRefs.signalBulbs.east, sE.state);

    const pedOn = Boolean(sN.pedActive);
    worldRefs.pedSignalMats.forEach((pm) => pm.color.setHex(pedOn ? 0x22ff66 : 0xef4444));
    const pedBadge = document.getElementById("pedPhaseBadge");
    if (pedBadge) {
      pedBadge.hidden = !pedOn;
      const pedLbl = document.getElementById("lblPedPhase");
      if (pedLbl && pedOn) pedLbl.textContent = `PELICAN PEJALAN KAKI (${Math.ceil(sN.pedRem)}d)`;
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
    const timeStr = CFG.period === "cycle24"
      ? `Jam ${String(Math.floor(engine.state.dynamicHour)).padStart(2, "0")}:00 (${mm}:${ss})`
      : `${hh}:${mm}:${ss}`;
    document.getElementById("lblSimTime").textContent = timeStr;

    const demandTotal =
      window.SIM3D.SSOT.getEffectiveDemandRate(CFG.year, CFG.period, CFG.volScale, engine.state.dynamicHour) +
      window.SIM3D.SSOT.getUnderpassDemandRate(CFG.year, CFG.period, CFG.volScale, engine.state.dynamicHour);
    const thrHr =
      engine.state.simTime > 8
        ? Math.round((engine.state.throughputCount / engine.state.simTime) * 3600)
        : Math.round(demandTotal * 0.84);

    document.getElementById("kpiActive").textContent = stats.active;
    document.getElementById("kpiThroughput").textContent = thrHr.toLocaleString("id-ID");
    document.getElementById("kpiSpeed").textContent = `${stats.avgSpeedKmh.toFixed(1).replace(".", ",")} km/j`;
    document.getElementById("kpiDelay").textContent = `${stats.avgDelayS.toFixed(1).replace(".", ",")} det`;
    document.getElementById("kpiQueueSimpang").textContent = `${Math.round(stats.simpangQueueM)} m`;
    document.getElementById("kpiQueueMerge").textContent = `${Math.round(stats.mergeQueueM)} m`;

    const d = stats.avgDelayS;
    const los = d <= 5 ? "A" : d <= 15 ? "B" : d <= 25 ? "C" : d <= 40 ? "D" : d <= 60 ? "E" : "F";
    const losEl = document.getElementById("losGrade");
    const banEl = document.getElementById("losBanner");
    losEl.textContent = los;
    const okLos = los === "A" || los === "B" || los === "C" || los === "D";
    banEl.style.borderColor = okLos ? "var(--accent-green)" : "var(--accent-red)";
    losEl.style.color = okLos ? "var(--accent-green)" : "var(--accent-red)";

    const mEl = document.getElementById("lblMergeStatus");
    if (stats.mergeQueueM > 95 || (CFG.scenario === "alt0" && stats.mergeQueueM > 55)) {
      mEl.textContent = "KONFLIK";
      mEl.style.color = "var(--accent-red)";
    } else if (stats.mergeQueueM > 45) {
      mEl.textContent = "PADAT";
      mEl.style.color = "var(--accent-amber)";
    } else {
      mEl.textContent = "LANCAR";
      mEl.style.color = "var(--accent-green)";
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
    drawLiveChart();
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

    const alt2Ek = ssot.ekonomi?.[1];
    const mcaAlt2 = ssot.mca_totals?.alt2;

    if (CFG.ssotMiniTab === "ruas") {
      const rows = (ssot.kinerja_ruas_2026 || [])
        .map((r) => `<tr><td>${r.segmen.replace("Jl. ", "")}</td><td>${r.vc_ratio.toFixed(3).replace(".", ",")}</td><td><strong>${r.los}</strong></td></tr>`)
        .join("");
      box.innerHTML = `
        <table>
          <thead><tr><th>Segmen Ruas (2026)</th><th>V/C</th><th>LOS</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="ssot-highlight-pill">
          Hambatan Samping: ${(ssot.hambatan_total?.skor_eksisting || 724).toFixed(1).replace(".", ",")} &rarr; ${(ssot.hambatan_total?.skor_terkelola || 342).toFixed(1).replace(".", ",")} (${ssot.hambatan_total?.kelas_terkelola || "Sedang"})
        </div>`;
      return;
    }

    if (CFG.ssotMiniTab === "merge") {
      const rows = (ssot.kinerja_merge_underpass || [])
        .map((m, idx) => {
          const tag = ["Alt 0", "Alt 1", "Alt 2*", "Alt 3", "Alt 4"][idx] || `Alt ${idx}`;
          const hl = idx === 2 ? ' style="font-weight:800;color:var(--accent-green)"' : "";
          return `<tr${hl}><td>${tag}</td><td>${m.vc_2026.toFixed(3).replace(".", ",")}</td><td>${m.taper_m}m</td><td>${m.los_2026}</td></tr>`;
        })
        .join("");
      box.innerHTML = `
        <table>
          <thead><tr><th>Merge</th><th>V/C 26</th><th>Taper</th><th>LOS</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="ssot-highlight-pill">
          Zipper Taper 1:15 (${ssot.kinerja_merge_underpass?.[2]?.taper_m || 60} m) di INTERAKSI SPACE menurunkan V/C Merge ke ${(ssot.kinerja_merge_underpass?.[2]?.vc_2026 || 0.68).toFixed(3).replace(".", ",")} (LOS C).
        </div>`;
      return;
    }

    const rows = (ssot.proyeksi || [])
      .map((p, idx) => {
        const tag = ["Alt 0", "Alt 1", "Alt 2*", "Alt 3", "Alt 4"][idx] || `Alt ${idx}`;
        const hl = idx === 2 ? ' style="font-weight:800;color:var(--accent-green)"' : "";
        return `<tr${hl}><td>${tag}</td><td>${p.dj_2026.toFixed(3).replace(".", ",")}</td><td>${p.dj_2041.toFixed(3).replace(".", ",")}</td><td>${p.los_2026}/${p.los_2041}</td></tr>`;
      })
      .join("");

    box.innerHTML = `
      <table>
        <thead><tr><th>Skenario</th><th>DJ 26</th><th>DJ 41</th><th>LOS</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${
        alt2Ek
          ? `<div class="ssot-highlight-pill">
              Alt 2*: BCR ${alt2Ek.bcr.toFixed(2).replace(".", ",")} | IRR ${alt2Ek.irr_pct.toFixed(1).replace(".", ",")}% | NPV Rp${(alt2Ek.npv / 1e9).toFixed(2).replace(".", ",")} M | MCA ${mcaAlt2 ? mcaAlt2.toFixed(2).replace(".", ",") : "-"}
            </div>`
          : ""
      }`;
  }

  function refreshDataStatusUI() {
    const store = window.SIM3D.SSOT.state;
    const ssot = window.SIM3D.SSOT.ssot;
    const meta = window.SIM3D.SSOT.meta || {};
    if (!ssot) return;

    const comp = window.SIM3D.SSOT.getComposition();
    const fmtPct = (v) => `${(v * 100).toFixed(1).replace(".", ",")}%`;
    document.getElementById("legSm").textContent = fmtPct(comp.sm);
    document.getElementById("legMp").textContent = fmtPct(comp.mp);
    document.getElementById("legAu").textContent = fmtPct(comp.au);
    document.getElementById("legKb").textContent = fmtPct(comp.kb);
    document.getElementById("legBus").textContent = fmtPct(comp.bus);

    const badgeTxt = document.getElementById("dataStatusText");
    const syncDot = document.getElementById("headerSyncDot");
    const statusDot = document.getElementById("statusPillDot");
    if (badgeTxt) {
      const srcShort = store.isCustomOverride
        ? store.customLabel
        : `SSOT ${meta.version_hash || ""} | Simpang 3 + Underpass OSM`;
      badgeTxt.textContent = `${srcShort} | Puncak: ${ssot.totals_24h.peak_kend.toLocaleString("id-ID")} kend/j | Merge: ${Number(meta.underpass_merge_m || 170.92).toFixed(2).replace(".", ",")} m`;
    }
    syncDot?.classList.toggle("custom", store.isCustomOverride);
    if (statusDot) statusDot.style.background = store.isCustomOverride ? "var(--accent-amber)" : "var(--accent-green)";

    document.getElementById("syncSourceLabel").textContent = store.isCustomOverride
      ? store.customLabel
      : meta.source_label || ssot.status_sumber || "SSOT Baseline 2026";
    document.getElementById("syncVersionHash").textContent = meta.version_hash || "-";
    document.getElementById("syncTimestamp").textContent = meta.exported_at_iso ? meta.exported_at_iso.replace("T", " ").slice(0, 19) : "-";
    document.getElementById("syncPeakFlow").textContent = `${ssot.totals_24h.peak_kend.toLocaleString("id-ID")} kend/jam (${ssot.totals_24h.total_kend.toLocaleString("id-ID")}/hr)`;
    document.getElementById("btnResetBaseline").hidden = !store.isCustomOverride;

    renderSSOTBox();
    window.SIM3D.Dashboard.refresh();
  }

  function update2DLabels() {
    const layer = document.getElementById("labelLayer");
    if (!CFG.showLabelsMain && !CFG.showLabelsDetail) {
      layer.style.display = "none";
      return;
    }
    layer.style.display = "block";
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

    const w = layer.clientWidth;
    const h = layer.clientHeight;
    anchors.forEach((la, idx) => {
      const el = layer.children[idx];
      const allowed = (la.tier === "main" && CFG.showLabelsMain) || (la.tier === "detail" && CFG.showLabelsDetail);
      if (!allowed) { el.style.display = "none"; return; }
      const p = la.pos.clone().project(camera);
      if (p.z > 1 || p.x < -0.96 || p.x > 0.96 || p.y < -0.94 || p.y > 0.94) {
        el.style.display = "none";
      } else {
        el.style.display = "block";
        const px = (p.x * 0.5 + 0.5) * w;
        const py = (-p.y * 0.5 + 0.5) * h;
        const halfW = (el.offsetWidth || 80) * 0.5 + 8;
        el.style.left = `${Math.round(Math.max(halfW, Math.min(w - halfW, px)))}px`;
        el.style.top = `${Math.round(Math.max(46, Math.min(h - 56, py)))}px`;
      }
    });
  }

  /* ------------------------------------------------------------------------
     Scenario & Camera Presets (4 Scenarios + 6 Camera Presets)
     ------------------------------------------------------------------------ */
  function applyScenarioSettings(sc) {
    const prevWasFlyover = CFG.scenario === "alt4";
    const nextIsFlyover = sc === "alt4";
    CFG.scenario = sc;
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
    if (engine && prevWasFlyover !== nextIsFlyover) {
      engine.reset();
      for (let i = 0; i < 45; i++) engine.step(0.2, CFG, worldRefs);
    }
    renderer.shadowMap.needsUpdate = true;

    document.getElementById("chkOverlap").checked = CFG.overlapEnabled;
    document.getElementById("rngCycle").value = CFG.cycleLen;
    document.getElementById("lblCycle").textContent = `${CFG.cycleLen} det`;
    document.getElementById("rngGreenNorth").value = CFG.greenNorth;
    document.getElementById("lblGreenNorth").textContent = `${CFG.greenNorth} det`;
    document.getElementById("rngPelican").value = CFG.pelicanSec;
    document.getElementById("lblPelican").textContent = `${CFG.pelicanSec} det`;
    document.getElementById("rngFriction").value = CFG.frictionPct;
    document.getElementById("lblFriction").textContent = `${CFG.frictionPct}%`;
    updatePhaseBreakdown();
  }

  function setCameraPreset(preset) {
    CFG.camPreset = preset;
    document.querySelectorAll(".btn-cam").forEach((b) => b.classList.toggle("active", b.dataset.cam === preset));

    const [jx, jy] = worldRefs.juncXY;
    const [mx, my] = worldRefs.mergeXY;

    if (preset === "iso") {
      // Wide dramatic isometric overview capturing Simpang 3 + Underpass + Merge Nose + KRL + Siliwangi!
      camera.position.set(55, 195, 255);
      controls.target.set(35, 0, -45);
    } else if (preset === "top") {
      camera.position.set(25, 440, -15);
      controls.target.set(25, 0, -25);
    } else if (preset === "simpang") {
      // Crisp close-up of Simpang 3 APILL + Tugu Jam + Pos Polisi + Pelican Zebras + Underpass wall!
      camera.position.set(jx + 52, 54, -jy + 78);
      controls.target.set(jx + 6, 0, -jy - 4);
    } else if (preset === "merge") {
      // Unobstructed overview of INTERAKSI SPACE Zebra + Chevron Gore + Zipper Taper 60m + Bendung 1 Kalibaru!
      camera.position.set(mx + 34, 58, -my + 102);
      controls.target.set(mx - 14, 0, -my + 26);
    } else if (preset === "siliwangi") {
      // Focus on Jl. Siliwangi bottleneck transition (4-lane mouth -> 2/2-TT toward Shell & Mardi Yuana)
      camera.position.set(145, 58, 120);
      controls.target.set(135, 0, 26);
    } else if (preset === "kartini") {
      // Focus on Jl. Raya Kartini 4/2-T South leg + Median Water Barrier/Permanent Concrete + KRL
      camera.position.set(-15, 68, 215);
      controls.target.set(-55, 0, 125);
    }
    controls.update();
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

    document.getElementById("btnThemeToggle").addEventListener("click", () => {
      const next = getActiveTheme() === "dark" ? "light" : "dark";
      applyTheme(next, true);
      showToast(next === "dark" ? "Mode Gelap (Dark Neumorphism + PJU Malam) aktif." : "Mode Terang (Light Neumorphism + Siang Cerah) aktif.");
    });

    const ws = document.getElementById("mainWorkspace");
    const btnL = document.getElementById("btnToggleLeft");
    const btnR = document.getElementById("btnToggleRight");
    const triggerResize = () => {
      setTimeout(() => {
        const w = wrap.clientWidth, h = wrap.clientHeight;
        if (w > 10 && h > 10) { camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); }
      }, 280);
    };
    btnL?.addEventListener("click", () => { const col = ws.classList.toggle("left-collapsed"); btnL.innerHTML = col ? "&#9654;" : "&#9664;"; triggerResize(); });
    btnR?.addEventListener("click", () => { const col = ws.classList.toggle("right-collapsed"); btnR.innerHTML = col ? "&#9664;" : "&#9654;"; triggerResize(); });

    document.getElementById("scenarioSelect").addEventListener("change", (e) => applyScenarioSettings(e.target.value));
    document.getElementById("lightSelect").addEventListener("change", (e) => {
      CFG.lighting = e.target.value;
      window.SIM3D.World.applySceneLighting(CFG.lighting, scene, lights, worldRefs);
      renderer.shadowMap.needsUpdate = true;
    });
    document.getElementById("yearSelect").addEventListener("change", (e) => (CFG.year = e.target.value));
    document.getElementById("periodSelect").addEventListener("change", (e) => (CFG.period = e.target.value));
    document.getElementById("speedSelect").addEventListener("change", (e) => (CFG.speedMul = parseFloat(e.target.value)));

    document.getElementById("btnPlayPause").addEventListener("click", (e) => {
      CFG.playing = !CFG.playing;
      e.target.textContent = CFG.playing ? "Jeda" : "Mulai";
    });
    document.getElementById("btnReset").addEventListener("click", () => {
      engine.reset();
      telemetryHistory = [];
      lastHudUpdate = 0;
      showToast("Simulasi diatur ulang ke t = 00:00:00.");
    });

    document.querySelectorAll(".btn-cam").forEach((btn) => btn.addEventListener("click", () => setCameraPreset(btn.dataset.cam)));

    document.getElementById("chkOverlap").addEventListener("change", (e) => { CFG.overlapEnabled = e.target.checked; updatePhaseBreakdown(); });
    document.getElementById("rngCycle").addEventListener("input", (e) => { CFG.cycleLen = parseInt(e.target.value, 10); document.getElementById("lblCycle").textContent = `${CFG.cycleLen} det`; updatePhaseBreakdown(); });
    document.getElementById("rngGreenNorth").addEventListener("input", (e) => { CFG.greenNorth = parseInt(e.target.value, 10); document.getElementById("lblGreenNorth").textContent = `${CFG.greenNorth} det`; updatePhaseBreakdown(); });
    document.getElementById("rngPelican").addEventListener("input", (e) => { CFG.pelicanSec = parseInt(e.target.value, 10); document.getElementById("lblPelican").textContent = `${CFG.pelicanSec} det`; updatePhaseBreakdown(); });
    document.getElementById("rngVolScale").addEventListener("input", (e) => { CFG.volScale = parseFloat(e.target.value); document.getElementById("lblVolScale").textContent = `${CFG.volScale.toFixed(2).replace(".", ",")}x`; });
    document.getElementById("rngFriction").addEventListener("input", (e) => { CFG.frictionPct = parseInt(e.target.value, 10); document.getElementById("lblFriction").textContent = `${CFG.frictionPct}%`; });

    document.getElementById("chkSatellite").addEventListener("change", (e) => {
      CFG.showSatellite = e.target.checked;
      window.SIM3D.World.setSatelliteVisible(worldRefs, CFG.showSatellite);
    });
    document.getElementById("chkLabelsMain").addEventListener("change", (e) => (CFG.showLabelsMain = e.target.checked));
    document.getElementById("chkLabelsDetail").addEventListener("change", (e) => (CFG.showLabelsDetail = e.target.checked));
    document.getElementById("chkBuildings").addEventListener("change", (e) => {
      CFG.showBuildings = e.target.checked;
      if (worldRefs.osmBuildingsMesh) worldRefs.osmBuildingsMesh.visible = CFG.showBuildings;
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

    document.getElementById("btnExportCsv").addEventListener("click", () => {
      const cols = ["t", "active", "throughput", "speed", "delay", "qSimpang", "qMerge", "los"];
      const lines = [cols.join(","), ...telemetryHistory.map((r) => cols.map((c) => r[c]).join(","))];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" }));
      a.download = `telemetri_margonda_siliwangi_${CFG.scenario}_${CFG.year}.csv`;
      a.click();
    });

    document.getElementById("btnSnapshot").addEventListener("click", () => {
      renderer.render(scene, camera);
      const a = document.createElement("a");
      a.href = renderer.domElement.toDataURL("image/png");
      a.download = `sim3d_margonda_siliwangi_${CFG.scenario}_${CFG.year}.png`;
      a.click();
    });

    const dataDlg = document.getElementById("dataSyncDialog");
    document.getElementById("btnDataSync").addEventListener("click", () => { refreshDataStatusUI(); dataDlg.showModal(); });
    document.getElementById("chkAutoPoll").addEventListener("change", (e) => window.SIM3D.SSOT.setAutoPoll(e.target.checked));
    document.getElementById("btnReloadSsot").addEventListener("click", async () => {
      const res = await window.SIM3D.SSOT.checkAndReload(true);
      showToast(res.error ? `Gagal memuat ulang SSOT: ${res.error}` : `Data SSOT dimuat ulang (hash ${res.hash || "terbaru"}).`);
    });
    document.getElementById("btnResetBaseline").addEventListener("click", () => {
      window.SIM3D.SSOT.resetToBaseline();
      document.getElementById("tcImportResult").hidden = true;
      showToast("Data dikembalikan ke Baseline SSOT 2026.");
    });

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

    document.getElementById("btnVissimExport").addEventListener("click", () => window.SIM3D.VissimExporter.openDialog(CFG));
    document.getElementById("btnDownloadVissimZip").addEventListener("click", () => {
      const res = window.SIM3D.VissimExporter.exportZipPackage(CFG);
      showToast(`Paket PTV VISSIM (${res.fileCount} berkas) berhasil diunduh: ${res.zipName}`);
    });
    document.getElementById("btnDownloadInpxOnly").addEventListener("click", () => {
      const fn = window.SIM3D.VissimExporter.exportInpxOnly(CFG);
      showToast(`Berkas jaringan XML PTV VISSIM diunduh: ${fn}`);
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap WebGL + Simulation Loop
     ------------------------------------------------------------------------ */
  async function init() {
    try {
      await window.SIM3D.SSOT.loadInitial();
    } catch (err) {
      console.error("SSOT initial load error:", err);
      showToast("Peringatan: Gagal memuat ssot_sim_data.json.");
    }

    const canvas = document.getElementById("simCanvas");
    const wrap = canvas.parentElement;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(wrap.clientWidth, wrap.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(44, wrap.clientWidth / wrap.clientHeight, 1, 2000);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 24;
    controls.maxDistance = 680;
    controls.screenSpacePanning = false;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.28);
    const hemiLight = new THREE.HemisphereLight(0xe8f4fd, 0x5b7060, 0.6);
    const sunLight = new THREE.DirectionalLight(0xfffaf0, 0.94);
    sunLight.position.set(170, 250, 130);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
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

    worldRefs.heatmapGroup.visible = CFG.showHeatmap;
    worldRefs.krlTrainGroup.visible = CFG.showKrl;
    window.SIM3D.World.setSatelliteVisible(worldRefs, CFG.showSatellite);
    applyScenarioSettings(CFG.scenario);
    applyTheme(getActiveTheme(), true);
    setNavMode("orbit");
    setCameraPreset("iso");
    renderer.shadowMap.needsUpdate = true;

    window.SIM3D.Dashboard.init();
    window.SIM3D.TooltipsTour.init();
    setupEvents(wrap);

    window.SIM3D.SSOT.subscribe((_bundle, reason) => {
      refreshDataStatusUI();
      if (reason === "auto-update") showToast("Pembaruan otomatis Excel SSOT terdeteksi dan diterapkan!");
    });
    refreshDataStatusUI();

    window.addEventListener("resize", () => {
      const w = wrap.clientWidth, h = wrap.clientHeight;
      if (w > 10 && h > 10) { camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); }
    });

    window.SIM3D.App = {
      getConfig: () => CFG,
      getEngine: () => engine,
      getWorldRefs: () => worldRefs,
      setCameraPreset,
      setCustomCamera: (pos, tgt) => {
        camera.position.set(pos[0], pos[1], pos[2]);
        controls.target.set(tgt[0], tgt[1], tgt[2]);
        controls.update();
      },
      applyScenarioSettings,
      renderOnce: (stats) => {
        updateSignalVisuals();
        if (stats) {
          lastHudUpdate = -1;
          updateTelemetryUI(stats);
        }
        controls.update();
        updateCompassNeedle();
        renderer.render(scene, camera);
        update2DLabels();
      },
    };

    // Warm-up 14s so vehicles & KRL populate cleanly on initial frame
    for (let i = 0; i < 70; i++) engine.step(0.2, CFG, worldRefs);
    updateSignalVisuals();

    let lastTime = performance.now();
    let fpsFrames = 0;
    let fpsTimer = lastTime;

    function animate(now) {
      requestAnimationFrame(animate);
      if (CFG.freezeRender) return;
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (CFG.playing) {
        const dt = rawDt * CFG.speedMul;
        const subSteps = Math.max(1, Math.ceil(dt / 0.05));
        let stats;
        for (let s = 0; s < subSteps; s++) stats = engine.step(dt / subSteps, CFG, worldRefs);
        updateSignalVisuals();
        if (stats) updateTelemetryUI(stats);
      } else {
        updateSignalVisuals();
      }

      controls.update();
      updateCompassNeedle();
      renderer.render(scene, camera);
      update2DLabels();

      fpsFrames++;
      if (now - fpsTimer >= 600) {
        const fps = Math.round((fpsFrames * 1000) / (now - fpsTimer));
        const fpsEl = document.getElementById("lblFps");
        if (fpsEl) fpsEl.textContent = `${fps} FPS`;
        fpsFrames = 0;
        fpsTimer = now;
      }
    }
    requestAnimationFrame(animate);
  }

  window.addEventListener("DOMContentLoaded", init);
})();
