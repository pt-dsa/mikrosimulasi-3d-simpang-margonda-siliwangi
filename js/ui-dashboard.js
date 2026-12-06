/* ==========================================================================
   js/ui-dashboard.js - KAJIAN_1 (Simpang Jl. Margonda Raya - Jl. Siliwangi)
   Mini Dashboard Analitik 5 Tab Dinamis 100% dari ssot_sim_data.json:
   1. Kinerja APILL & Merge   2. Proyeksi 2026-2046   3. Hambatan & Ruas
   4. Ekonomi & Sensitivitas  5. MCA & PTV Vissim
   ========================================================================== */
(() => {
  "use strict";

  window.SIM3D = window.SIM3D || {};

  let activeTab = "apill_merge";
  let isOpen = false;
  let isDockSide = false;
  let isExpanded = false;

  const fmtId = (n, dec = 0) =>
    Number(n || 0).toLocaleString("id-ID", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });

  const fmtRpM = (val) => {
    const num = Number(val || 0) / 1e9;
    return num < 0 ? `-Rp${fmtId(Math.abs(num), 2)} M` : `Rp${fmtId(num, 2)} M`;
  };

  const normLbl = (s) => (window.SIM3D.SSOT?.normalizeConsultantLabel ? window.SIM3D.SSOT.normalizeConsultantLabel(s) : String(s || ""));
  const mTip = (key, text, ctx = "") => {
    const safeCtx = String(ctx || "").replace(/"/g, "&quot;");
    return `<span class="metric-tip" tabindex="0" data-metric-key="${key}"${safeCtx ? ` data-metric-ctx="${safeCtx}"` : ""}>${text}</span>`;
  };

  function losClass(los) {
    if (los === "A" || los === "B" || los === "C") return "los-ok";
    if (los === "D") return "los-warn";
    return "los-bad";
  }

  function getThemeColors() {
    const isDark = document.querySelector('meta[name="color-scheme"]')?.content === "dark";
    return {
      isDark,
      bg: isDark ? "#101724" : "#dde5ef",
      grid: isDark ? "rgba(148,163,184,0.18)" : "rgba(51,78,104,0.15)",
      text: isDark ? "#e2e8f0" : "#1e3a5f",
      muted: isDark ? "#94a3b8" : "#56708a",
      altCols: ["#ef4444", "#f59e0b", "#0d9488", "#3b82f6", "#8b5cf6"],
    };
  }

  function prepCanvas(canvas, cssH = 190) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(280, canvas.parentElement?.clientWidth - 24 || 420);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.height = `${cssH}px`;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const tc = getThemeColors();
    ctx.fillStyle = tc.bg;
    ctx.fillRect(0, 0, w, cssH);
    return { ctx, w, h: cssH, tc };
  }

  function drawProjectionLineChart(canvas, rows, keyPrefix = "dj", maxY = 1.85, critVal = 0.85, critLabel = "Batas Ideal 0,85", activeYear = "2026") {
    if (!canvas || !Array.isArray(rows) || rows.length === 0) return;
    const { ctx, w, h, tc } = prepCanvas(canvas, 188);
    const pad = { l: 42, r: 18, t: 26, b: 30 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const years = ["2026", "2031", "2036", "2041", "2046"];
    const activeIdx = Math.max(0, years.indexOf(String(activeYear || "2026")));

    // Highlight active projection year vertical band!
    const ax = pad.l + (activeIdx / (years.length - 1)) * pw;
    ctx.save();
    ctx.fillStyle = tc.isDark ? "rgba(56,189,248,0.16)" : "rgba(2,132,199,0.13)";
    ctx.fillRect(ax - 12, pad.t, 24, ph);
    ctx.strokeStyle = "#0284c7";
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(ax, pad.t); ctx.lineTo(ax, pad.t + ph); ctx.stroke();
    ctx.restore();

    ctx.font = "600 10px Calibri, sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const v = (maxY / 4) * i;
      const y = pad.t + ph - (v / maxY) * ph;
      ctx.strokeStyle = tc.grid;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.fillStyle = tc.muted;
      ctx.fillText(v.toFixed(2).replace(".", ","), pad.l - 6, y + 3);
    }

    const yCrit = pad.t + ph - (critVal / maxY) * ph;
    ctx.save();
    ctx.strokeStyle = "#dc2626";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(pad.l, yCrit); ctx.lineTo(w - pad.r, yCrit); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#dc2626";
    ctx.textAlign = "right";
    ctx.fillText(critLabel, w - pad.r - 4, yCrit - 4);

    ctx.textAlign = "center";
    years.forEach((yr, idx) => {
      const x = pad.l + (idx / (years.length - 1)) * pw;
      ctx.fillStyle = idx === activeIdx ? "#0284c7" : tc.text;
      ctx.font = idx === activeIdx ? "800 11px Calibri, sans-serif" : "600 10px Calibri, sans-serif";
      ctx.fillText(idx === activeIdx ? `[${yr}]` : yr, x, h - 10);
    });
    ctx.font = "600 10px Calibri, sans-serif";

    const labels = ["Alt 0", "Alt 1", "Alt 2*", "Alt 3", "Alt 4"];
    rows.forEach((row, rIdx) => {
      const vals = years.map((yr) => Number(row[`${keyPrefix}_${yr}`] || 0));
      const col = tc.altCols[rIdx % tc.altCols.length];
      ctx.strokeStyle = col;
      ctx.lineWidth = rIdx === 2 ? 3.2 : 2.0;
      ctx.beginPath();
      vals.forEach((val, idx) => {
        const x = pad.l + (idx / (years.length - 1)) * pw;
        const y = pad.t + ph - (Math.min(maxY, val) / maxY) * ph;
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();

      vals.forEach((val, idx) => {
        const x = pad.l + (idx / (years.length - 1)) * pw;
        const y = pad.t + ph - (Math.min(maxY, val) / maxY) * ph;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y, rIdx === 2 ? 4 : 3, 0, Math.PI * 2); ctx.fill();
      });

      const lx = pad.l + rIdx * 54;
      ctx.fillStyle = col;
      ctx.fillRect(lx, 8, 10, 6);
      ctx.fillStyle = tc.text;
      ctx.textAlign = "left";
      ctx.fillText(labels[rIdx] || `Alt ${rIdx}`, lx + 13, 14);
    });
  }

  function drawHorizontalBars(canvas, items, maxVal, unit = "", highlightIdx = -1, refLine = null) {
    if (!canvas || !items.length) return;
    const { ctx, w, h, tc } = prepCanvas(canvas, Math.max(175, items.length * 29 + 26));
    const pad = { l: 158, r: 62, t: 16, b: 18 };
    const pw = Math.max(60, w - pad.l - pad.r);
    const barH = Math.min(18, (h - pad.t - pad.b) / items.length - 7);

    if (refLine && refLine.val <= maxVal) {
      const rx = pad.l + (refLine.val / maxVal) * pw;
      ctx.save();
      ctx.strokeStyle = "#dc2626";
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(rx, pad.t - 4); ctx.lineTo(rx, h - pad.b + 4); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#dc2626";
      ctx.font = "700 9px Calibri, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(refLine.label, rx, 11);
    }

    items.forEach((it, idx) => {
      const y = pad.t + idx * ((h - pad.t - pad.b) / items.length) + 4;
      const bw = Math.max(2, (Math.min(maxVal, Math.max(0, it.val)) / maxVal) * pw);

      ctx.fillStyle = tc.text;
      ctx.font = idx === highlightIdx ? "800 10.5px Calibri, sans-serif" : "600 10.5px Calibri, sans-serif";
      ctx.textAlign = "right";
      const lbl = it.label.length > 26 ? `${it.label.slice(0, 25)}…` : it.label;
      ctx.fillText(lbl, pad.l - 8, y + barH * 0.78);

      ctx.fillStyle = it.color || (idx === highlightIdx ? "#0d9488" : "#0284c7");
      ctx.beginPath();
      ctx.roundRect(pad.l, y, bw, barH, 4);
      ctx.fill();

      ctx.fillStyle = tc.text;
      ctx.textAlign = "left";
      ctx.fillText(`${fmtId(it.val, it.dec ?? 2)}${unit}`, pad.l + bw + 6, y + barH * 0.78);
    });
  }

  function drawHourly24Chart(canvas, hourly, activeHour = 17) {
    if (!canvas || !hourly?.length) return;
    const { ctx, w, h, tc } = prepCanvas(canvas, 188);
    const pad = { l: 46, r: 16, t: 24, b: 28 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const maxK = Math.max(...hourly.map((x) => x.total_kend), 5600) * 1.1;

    const sessions = [[6, 8], [11, 14], [16, 19]];
    ctx.fillStyle = tc.isDark ? "rgba(56,189,248,0.12)" : "rgba(2,132,199,0.11)";
    sessions.forEach(([s, e]) => {
      const x1 = pad.l + (s / 24) * pw;
      const x2 = pad.l + (e / 24) * pw;
      ctx.fillRect(x1, pad.t, x2 - x1, ph);
    });

    ctx.font = "600 10px Calibri, sans-serif";
    for (let i = 0; i <= 4; i++) {
      const val = (maxK / 4) * i;
      const y = pad.t + ph - (i / 4) * ph;
      ctx.strokeStyle = tc.grid;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.fillStyle = tc.muted;
      ctx.textAlign = "right";
      ctx.fillText(Math.round(val).toLocaleString("id-ID"), pad.l - 6, y + 3);
    }

    const barW = Math.max(4, pw / 24 - 3);
    hourly.forEach((row, i) => {
      const x = pad.l + (i / 24) * pw + 1.5;
      const bh = (row.total_kend / maxK) * ph;
      const y = pad.t + ph - bh;
      const isPeak = (i >= 6 && i < 8) || (i >= 11 && i < 14) || (i >= 16 && i < 19);
      const isActiveHr = i === activeHour;
      ctx.fillStyle = isActiveHr ? "#0d9488" : isPeak ? "#0284c7" : tc.isDark ? "#475569" : "#94a3b8";
      ctx.beginPath(); ctx.roundRect(x, y, barW, bh, [3, 3, 0, 0]); ctx.fill();
      if (isActiveHr) {
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 1, y - 1, barW + 2, bh + 1);
      }
      if (i % 3 === 0 || isActiveHr) {
        ctx.fillStyle = isActiveHr ? "#0d9488" : tc.text;
        ctx.font = isActiveHr ? "800 10px Calibri, sans-serif" : "600 10px Calibri, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(String(i).padStart(2, "0"), x + barW / 2, h - 9);
      }
    });
    ctx.font = "600 10px Calibri, sans-serif";

    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    hourly.forEach((row, i) => {
      const x = pad.l + ((i + 0.5) / 24) * pw;
      const y = pad.t + ph - (row.total_smp / maxK) * ph;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#0284c7";
    ctx.fillText("■ Kend/Jam (Arsir = 3 Sesi Survei)", pad.l, 14);
    ctx.fillStyle = "#f97316";
    ctx.fillText("- SMP/Jam (PKJI 2023)", pad.l + 195, 14);
  }

  /* ------------------------------------------------------------------------
     5-Tab Renderers (100% Dynamic SSOT, Sticky Responsive Tables)
     ------------------------------------------------------------------------ */
  function renderTabContent() {
    const body = document.getElementById("dashboardBody");
    const ssot = window.SIM3D.SSOT.ssot;
    const meta = window.SIM3D.SSOT.meta || {};
    if (!body || !ssot) return;
    const appCfg = window.SIM3D.App?.getConfig?.() || { year: "2026", period: "sore", volScale: 1.0 };
    const activeYear = String(appCfg.year || "2026");
    const dynHr = window.SIM3D.App?.getEngine?.()?.state?.dynamicHour ?? 17;
    const activeHour = window.SIM3D.SSOT.getRepresentativeHour
      ? window.SIM3D.SSOT.getRepresentativeHour(appCfg.period || "sore", dynHr)
      : 17;

    if (activeTab === "apill_merge") {
      const apill = ssot.kinerja_apill_2026 || [];
      const merge = ssot.kinerja_merge_underpass || [];
      const agg0 = apill[3] || {};
      const agg2 = apill[11] || {};
      const m0 = merge[0] || {};
      const m2 = merge[2] || {};
      const tDrop = (agg0.t_total_det || 0) - (agg2.t_total_det || 0);

      body.innerHTML = `
        <div class="dash-pane">
          <div class="dash-kpi-strip">
            <div class="dash-kpi"><span>DJ Simpang 2026 (Alt 0 &rarr; Alt 2)</span><strong style="color:var(--accent-green)">${mTip("dj", `${fmtId(agg0.dj, 3)} &rarr; ${fmtId(agg2.dj, 3)}`, "Nilai DJ agregat 2026 Alt 0 (0,982) turun ke Alt 2 Rekomendasi (0,659) di bawah ambang ideal 0,85.")}</strong></div>
            <div class="dash-kpi"><span>Tundaan Simpang 2026 (Turun ${fmtId(tDrop, 2)} d)</span><strong>${mTip("tundaan", `${fmtId(agg0.t_total_det, 2)} &rarr; ${fmtId(agg2.t_total_det, 2)} det`, "Penghematan tundaan 17,06 det/smp pada tahun dasar 2026 (LOS E -> D).")}</strong></div>
            <div class="dash-kpi"><span>Merge Underpass V/C (Alt 0 &rarr; Alt 2)</span><strong style="color:var(--accent-green)">${mTip("merge_vc", `${fmtId(m0.vc_2026, 3)} (${m0.los_2026}) &rarr; ${fmtId(m2.vc_2026, 3)} (${m2.los_2026})`, "Zipper Merge Taper 1:15 (60 m) menaikkan kapasitas merge 3.450 -> 4.350 smp/jam.")}</strong></div>
            <div class="dash-kpi"><span>Jarak Simpang ke Merge Nose</span><strong>${mTip("merge_vc", `${fmtId(meta.underpass_merge_m || 170.92, 2)} m (Taper ${m2.taper_m || 60} m)`, "Jarak aktual EPSG:32748 pusat Simpang 3 ke titik merge depan INTERAKSI SPACE.")}</strong></div>
          </div>
          <div class="dash-grid-2">
            <div class="dash-card">
              <h3>Evaluasi 3 Pendekat &amp; Agregat Simpang APILL 2026 (PKJI 2023)</h3>
              <canvas id="chartApill2026" class="dash-canvas"></canvas>
              <div class="table-wrapper" tabindex="0" role="region" aria-label="Tabel Kinerja APILL 2026">
                <table class="dash-table">
                  <thead><tr><th>Skenario / Pendekat</th><th>WH/S</th><th>C (smp)</th><th>DJ</th><th>Tundaan</th><th>LOS</th></tr></thead>
                  <tbody>
                    ${apill.map((r, i) => `
                      <tr class="${i >= 8 && i <= 11 ? "row-best" : ""}">
                        <td>${normLbl(r.skenario_pendekat)}</td>
                        <td>${mTip("pelican_apill", `${fmtId(r.wh_det, 0)}/${r.s_det}d`)}</td>
                        <td>${mTip("dj", fmtId(r.c_smp, 0))}</td>
                        <td><strong>${mTip("dj", fmtId(r.dj, 3))}</strong></td>
                        <td>${mTip("tundaan", `${fmtId(r.t_total_det, 2)} d`)}</td>
                        <td><span class="badge-los ${losClass(r.los)}">${r.los}</span></td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
            <div class="dash-card">
              <h3>Kinerja Zona Merge Keluaran Underpass (INTERAKSI SPACE)</h3>
              <canvas id="chartMerge2026" class="dash-canvas"></canvas>
              <div class="table-wrapper" tabindex="0" role="region" aria-label="Tabel Kinerja Merge Underpass">
                <table class="dash-table">
                  <thead><tr><th>Skenario Merge</th><th>C (smp)</th><th>V/C 26</th><th>V/C 46</th><th>Taper</th><th>LOS 26</th></tr></thead>
                  <tbody>
                    ${merge.map((m, i) => `
                      <tr class="${i === 2 ? "row-best" : ""}">
                        <td>${normLbl(m.skenario)}</td>
                        <td>${mTip("merge_vc", fmtId(m.c_merge_smp, 0))}</td>
                        <td><strong>${mTip("merge_vc", fmtId(m.vc_2026, 3))}</strong></td>
                        <td>${mTip("merge_vc", fmtId(m.vc_2046 ?? m.vc_2041, 3))}</td>
                        <td>${m.taper_m} m</td>
                        <td><span class="badge-los ${losClass(m.los_2026)}">${m.los_2026}</span></td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>`;

      const aggRows = [apill[3], apill[7], apill[11], apill[15], apill[19]].filter(Boolean);
      drawHorizontalBars(
        document.getElementById("chartApill2026"),
        aggRows.map((r, idx) => ({
          label: ["Alt 0 (S=115d)", "Alt 1 (S=100d)", "Alt 2* (S=95d)", "Alt 3 (S=90d)", "Alt 4 Flyover"][idx] || `Alt ${idx}`,
          val: r.dj, dec: 3, color: ["#ef4444", "#f59e0b", "#0d9488", "#3b82f6", "#8b5cf6"][idx],
        })),
        1.1, "", 2, { val: 0.85, label: "Batas DJ 0,85" }
      );
      drawHorizontalBars(
        document.getElementById("chartMerge2026"),
        merge.map((m, idx) => ({
          label: ["Alt 0 (Tanpa Taper)", "Alt 1 (Taper 35m)", "Alt 2* (Zipper 60m)", "Alt 3 (Taper 70m)", "Alt 4 (Ramp FO)"][idx] || `Alt ${idx}`,
          val: m.vc_2026, dec: 3, color: ["#ef4444", "#f59e0b", "#0d9488", "#3b82f6", "#8b5cf6"][idx],
        })),
        1.0, "", 2, { val: 0.85, label: "Batas V/C 0,85" }
      );
    } else if (activeTab === "proyeksi") {
      const proj = ssot.proyeksi || [];
      const merge = ssot.kinerja_merge_underpass || [];
      const p0 = proj[0] || {};
      const p2 = proj[2] || {};
      const p4 = proj[4] || {};

      const yrCols = ["2026", "2031", "2036", "2041", "2046"];
      const clsYr = (y) => (y === activeYear ? "col-active-year" : "");

      body.innerHTML = `
        <div class="dash-pane">
          <div class="dash-kpi-strip">
            <div class="dash-kpi"><span>DJ Simpang ${activeYear} / 2046 (Alt 0)</span><strong style="color:var(--accent-red)">${mTip("dj", `${fmtId(p0[`dj_${activeYear}`], 3)} / ${fmtId(p0.dj_2046, 3)} (LOS ${p0.los_2046})`, "Proyeksi Without Project +2,8%/thn selama 20 tahun.")}</strong></div>
            <div class="dash-kpi"><span>DJ Simpang ${activeYear} / 2046 (Alt 2*)</span><strong style="color:var(--accent-green)">${mTip("dj", `${fmtId(p2[`dj_${activeYear}`], 3)} / ${fmtId(p2.dj_2046, 3)} (Alt 4: ${fmtId(p4.dj_2046, 3)})`, "Alt 2 Rekomendasi sehat hingga 2036 (DJ 0,869); Alt 4 Flyover roadmap >2036.")}</strong></div>
            <div class="dash-kpi"><span>Panjang Antrean 2046 (Alt 0 dibanding Alt 2)</span><strong>${mTip("antrean", `${fmtId(p0.q_len_2046_m, 1)} m &rarr; ${fmtId(p2.q_len_2046_m, 1)} m`, "Alt 2 memendekkan ekor antrean 2046 sebesar 297,3 m (-57,7%).")}</strong></div>
            <div class="dash-kpi"><span>Tundaan 2046 (Alt 0 dibanding Alt 2)</span><strong style="color:var(--accent-green)">${mTip("tundaan", `${fmtId(p0.t_2046, 1)} d &rarr; ${fmtId(p2.t_2046, 2)} d`, "Penghematan tundaan 2046 sebesar 260,14 det/smp (-71,9%).")}</strong></div>
          </div>
          <div class="dash-grid-2">
            <div class="dash-card">
              <h3>Proyeksi Derajat Kejenuhan (DJ) Simpang 3 (2026-2046 &middot; Aktif: ${activeYear})</h3>
              <canvas id="chartProjSimp" class="dash-canvas"></canvas>
              <div class="table-wrapper" tabindex="0" role="region" aria-label="Tabel Proyeksi Simpang 20 Tahun">
                <table class="dash-table">
                  <thead><tr><th>Skenario</th>${yrCols.map((y) => `<th class="${clsYr(y)}">DJ ${y.slice(-2)}</th>`).join("")}<th>LOS</th></tr></thead>
                  <tbody>
                    ${proj.map((p, i) => `
                      <tr class="${i === 2 ? "row-best" : ""}">
                        <td>${["Alt 0 (Without)", "Alt 1 (MRLL)", "Alt 2 [Rekomendasi]", "Alt 3 (Pelebaran)", "Alt 4 (Flyover >2036)"][i] || normLbl(p.skenario)}</td>
                        ${yrCols.map((y) => `<td class="${clsYr(y)}">${y === "2046" || y === activeYear ? `<strong>${mTip("dj", fmtId(p[`dj_${y}`], 3))}</strong>` : mTip("dj", fmtId(p[`dj_${y}`], 3))}</td>`).join("")}
                        <td><span class="badge-los ${losClass(p.los_2026)}">${p.los_2026}</span> &rarr; <span class="badge-los ${losClass(p.los_2046)}">${p.los_2046}</span></td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
            <div class="dash-card">
              <h3>Proyeksi Rasio V/C Zona Merge Underpass (2026-2046 &middot; Aktif: ${activeYear})</h3>
              <canvas id="chartProjMerge" class="dash-canvas"></canvas>
              <div class="table-wrapper" tabindex="0" role="region" aria-label="Tabel Proyeksi Merge Underpass 20 Tahun">
                <table class="dash-table">
                  <thead><tr><th>Skenario</th>${yrCols.map((y) => `<th class="${clsYr(y)}">V/C ${y.slice(-2)}</th>`).join("")}<th>Tundaan 26/46</th></tr></thead>
                  <tbody>
                    ${merge.map((m, i) => `
                      <tr class="${i === 2 ? "row-best" : ""}">
                        <td>${["Alt 0 (Tanpa Taper)", "Alt 1 (Marka 35m)", "Alt 2 [Zipper 60m]", "Alt 3 (Akselerasi)", "Alt 4 (Ramp FO)"][i] || normLbl(m.skenario)}</td>
                        ${yrCols.map((y) => `<td class="${clsYr(y)}">${y === "2046" || y === activeYear ? `<strong>${mTip("merge_vc", fmtId(m[`vc_${y}`], 3))}</strong>` : mTip("merge_vc", fmtId(m[`vc_${y}`], 3))}</td>`).join("")}
                        <td>${mTip("merge_vc", `${fmtId(m.t_merge_2026_det, 2)} / ${fmtId(m.t_merge_2046_det, 2)} d`)}</td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>`;

      drawProjectionLineChart(document.getElementById("chartProjSimp"), proj, "dj", 1.85, 0.85, "Batas Ideal DJ = 0,85", activeYear);
      drawProjectionLineChart(document.getElementById("chartProjMerge"), merge, "vc", 1.60, 0.85, "Batas Ideal V/C = 0,85", activeYear);
    } else if (activeTab === "hambatan_ruas") {
      const ruas = ssot.kinerja_ruas_2026 || [];
      const hamb = ssot.hambatan || [];
      const ht = ssot.hambatan_total || {};
      const t24 = ssot.totals_24h || {};
      const upRow = (ssot.turning || []).find((x) => String(x.simpang || "").includes("Underpass")) || {};
      const dropPct = ht.skor_eksisting ? (((ht.skor_eksisting - ht.skor_terkelola) / ht.skor_eksisting) * 100).toFixed(1).replace(".", ",") : "52,8";

      body.innerHTML = `
        <div class="dash-pane">
          <div class="dash-kpi-strip">
            <div class="dash-kpi"><span>Volume Harian Simpang 3 (24 Jam)</span><strong>${mTip("volume_lhr", `${fmtId(t24.total_kend)} kend/hari`)}</strong></div>
            <div class="dash-kpi"><span>Puncak Sore Simpang + Underpass</span><strong>${mTip("volume_lhr", `${fmtId(t24.peak_kend)} kend/j + ${fmtId(upRow.total_smp || 1882.4, 1)} smp`)}</strong></div>
            <div class="dash-kpi"><span>Hambatan Samping Eksisting</span><strong style="color:var(--accent-red)">${mTip("hambatan_samping", `${fmtId(ht.skor_eksisting, 1)} (${ht.kelas_eksisting})`)}</strong></div>
            <div class="dash-kpi"><span>Terkelola Alt 2 (Turun ${dropPct}%)</span><strong style="color:var(--accent-green)">${mTip("hambatan_samping", `${fmtId(ht.skor_terkelola, 1)} (${ht.kelas_terkelola})`)}</strong></div>
          </div>
          <div class="dash-grid-2">
            <div class="dash-card">
              <h3>Kinerja 6 Segmen Ruas Pendekat &amp; Underpass (PKJI 2023)</h3>
              <canvas id="chartRuas6" class="dash-canvas"></canvas>
              <div class="table-wrapper" tabindex="0" role="region" aria-label="Tabel Kinerja 6 Ruas">
                <table class="dash-table">
                  <thead><tr><th>Segmen Ruas</th><th>Tipe</th><th>VB</th><th>C (smp)</th><th>V/C</th><th>LOS</th></tr></thead>
                  <tbody>
                    ${ruas.map((r) => `
                      <tr>
                        <td>${r.segmen}</td><td>${r.tipe}</td><td>${mTip("ruas_vc", fmtId(r.vb_kmj, 1))}</td>
                        <td>${mTip("ruas_vc", fmtId(r.c_smp, 0))}</td><td><strong>${mTip("ruas_vc", fmtId(r.vc_ratio, 3))}</strong></td>
                        <td><span class="badge-los ${losClass(r.los)}">${r.los}</span></td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
            <div class="dash-card">
              <h3>Profil Arus 24 Jam &amp; Reduksi Hambatan Samping</h3>
              <canvas id="chartHourly24" class="dash-canvas"></canvas>
              <div class="table-wrapper" tabindex="0" role="region" aria-label="Tabel Hambatan Samping">
                <table class="dash-table">
                  <thead><tr><th>Komponen Hambatan</th><th>Eksisting</th><th>Terkelola</th><th>Mitigasi Alt 2</th></tr></thead>
                  <tbody>
                    ${hamb.map((h) => `
                      <tr>
                        <td>${h.komponen}</td><td>${mTip("hambatan_samping", fmtId(h.skor_eksisting, 1))}</td>
                        <td style="color:var(--accent-green);font-weight:700">${mTip("hambatan_samping", fmtId(h.skor_terkelola, 1))}</td>
                        <td>${h.mitigasi}</td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>`;

      drawHorizontalBars(
        document.getElementById("chartRuas6"),
        ruas.map((r) => ({ label: r.segmen, val: r.vc_ratio, dec: 3, color: r.vc_ratio >= 0.75 ? "#f59e0b" : "#0284c7" })),
        0.95, "", -1, { val: 0.85, label: "Batas V/C 0,85" }
      );
      drawHourly24Chart(document.getElementById("chartHourly24"), ssot.hourly_24h || [], activeHour);
    } else if (activeTab === "ekonomi") {
      const ek = ssot.ekonomi || [];
      const sens = ssot.sensitivitas || [];
      const rab = ssot.rab_items || [];
      const alt2 = ek[1] || {};
      const minBcr = sens.length ? Math.min(...sens.map((s) => s.bcr)) : 2.15;

      const buildEconReason = (e, idx) => {
        const pvB = fmtRpM(e.pv_biaya);
        const pvM = fmtRpM(e.pv_manfaat);
        const npvS = fmtRpM(e.npv);
        const bcrS = fmtId(e.bcr, 2);
        const irrS = `${fmtId(e.irr_pct, 1)}%`;
        const isLayak = Number(e.bcr) >= 1 && Number(e.npv) > 0;
        let shortTxt = "";
        if (idx === 0) {
          shortTxt = `Investasi rendah (${fmtRpM(e.investasi)}, 0 m2 lahan); PV Manfaat (${pvM}) > PV Biaya (${pvB}), memenuhi NPV > 0, BCR > 1,0, & IRR > SDR 10%, namun belum mengatasi titik merge Underpass.`;
        } else if (idx === 1) {
          shortTxt = `Tanpa pembebasan lahan (0 m2, ${fmtRpM(e.investasi)}); PV Manfaat (${pvM}) hampir 3x PV Biaya (${pvB}) menghasilkan NPV tertinggi (+${npvS}) & tahan 6/6 uji sensitivitas.`;
        } else if (idx === 2) {
          shortTxt = `Terbebani biaya pembebasan lahan CBD 2.200 m2 (${fmtRpM(e.investasi)}); PV Biaya (${pvB}) jauh melampaui PV Manfaat (${pvM}) sehingga NPV negatif, BCR < 1,0, & IRR < SDR 10%.`;
        } else if (idx === 3) {
          shortTxt = `Belanja modal struktur Flyover 550 m sangat besar (${fmtRpM(e.investasi)}); PV Biaya (${pvB}) jauh di atas PV Manfaat (${pvM}) sehingga hanya tepat sebagai peta jalan >2036 (APBN/KPBU).`;
        } else {
          shortTxt = isLayak
            ? `PV Manfaat (${pvM}) melampaui PV Biaya (${pvB}) dengan NPV > 0, BCR ${bcrS} > 1,0, & IRR ${irrS} > SDR 10%.`
            : `PV Biaya (${pvB}) melebihi PV Manfaat (${pvM}) sehingga NPV < 0, BCR ${bcrS} < 1,0, & IRR ${irrS} < SDR 10%.`;
        }
        const tipTitle = `${e.status} - ${normLbl(e.alternatif)}`;
        const tipBody = `Perbandingan 20 Tahun (Pd T-19-2005-B, SDR 10%): PV Manfaat ${pvM} dibanding PV Biaya ${pvB} | NPV ${npvS} | BCR ${bcrS} | IRR ${irrS}. ${isLayak ? "Memenuhi seluruh ambang kelayakan (NPV > Rp0, BCR > 1,0, IRR > 10%)." : "Tidak memenuhi ambang kelayakan ekonomi karena biaya investasi dan O&M jauh melampaui manfaat penghematan waktu perjalanan dan BOK."}`;
        return { shortTxt, tipTitle, tipBody };
      };

      body.innerHTML = `
        <div class="dash-pane">
          <div class="dash-kpi-strip">
            <div class="dash-kpi"><span>Investasi Awal Alt 2 (0 m&sup2; Lahan)</span><strong>${mTip("rab_investasi", fmtRpM(alt2.investasi))}</strong></div>
            <div class="dash-kpi"><span>NPV Alt 2 (20 Thn, SDR 10%)</span><strong style="color:var(--accent-green)">${mTip("ekonomi_npv", fmtRpM(alt2.npv))}</strong></div>
            <div class="dash-kpi"><span>BCR &amp; IRR Alt 2 Rekomendasi</span><strong style="color:var(--accent-green)">${mTip("ekonomi_bcr", `BCR ${fmtId(alt2.bcr, 2)} | IRR ${fmtId(alt2.irr_pct, 1)}%`)}</strong></div>
            <div class="dash-kpi"><span>Ketahanan 6 Uji Sensitivitas</span><strong style="color:var(--accent-green)">${mTip("sensitivitas", `6/6 Layak (Min BCR ${fmtId(minBcr, 2)})`)}</strong></div>
          </div>
          <div class="dash-grid-2">
            <div class="dash-card">
              <h3>Perbandingan Kelayakan Ekonomi 20 Tahun (Pd T-19-2005-B)</h3>
              <canvas id="chartEkonomiBcr" class="dash-canvas"></canvas>
              <div class="table-wrapper" tabindex="0" role="region" aria-label="Tabel Kelayakan Ekonomi">
                <table class="dash-table">
                  <thead><tr><th>Alternatif</th><th>Investasi</th><th>NPV</th><th>BCR</th><th>IRR</th><th>Status</th></tr></thead>
              <div class="table-wrapper econ-table-wrap" tabindex="0" role="region" aria-label="Tabel Kelayakan Ekonomi">
                <table class="dash-table econ-table">
                  <thead><tr><th>Alternatif</th><th>Investasi</th><th>NPV</th><th>BCR</th><th>IRR</th><th>Status</th><th>Keterangan Kelayakan</th></tr></thead>
                  <tbody>
                    ${ek.map((e, i) => {
                      const info = buildEconReason(e, i);
                      const safeTitle = info.tipTitle.replace(/"/g, "&quot;");
                      const safeTip = info.tipBody.replace(/"/g, "&quot;");
                      return `
                      <tr class="${i === 1 ? "row-best" : ""}">
                        <td>${normLbl(e.alternatif)}</td>
                        <td>${mTip("rab_investasi", fmtRpM(e.investasi))}</td>
                        <td>${mTip("ekonomi_npv", fmtRpM(e.npv))}</td>
                        <td><strong>${mTip("ekonomi_bcr", fmtId(e.bcr, 2))}</strong></td>
                        <td>${mTip("ekonomi_bcr", `${fmtId(e.irr_pct, 1)}%`)}</td>
                        <td><span class="badge-los ${e.bcr >= 1 ? "los-ok" : "los-bad"} status-tip" tabindex="0" data-tip-title="${safeTitle}" data-tip="${safeTip}" data-tip-refs="pdt19,pedomanFs2026,pdt15">${e.status}</span></td>
                        <td class="econ-reason-cell">${info.shortTxt}</td>
                      </tr>`;
                    }).join("")}
                  </tbody>
                </table>
              </div>
              <div class="econ-criteria-note" role="note" aria-label="Kriteria Penentuan Status Kelayakan Ekonomi">
                <strong>Dasar Penentuan Status (Pd T-19-2005-B, Horizon 20 Tahun, SDR 10%):</strong>
                <ul>
                  <li><span class="badge-los los-ok">LAYAK EKONOMI</span> Memenuhi seluruh syarat ambang: <strong>NPV &gt; Rp0</strong>, <strong>BCR &gt; 1,0</strong>, dan <strong>IRR &gt; 10%</strong> (PV Manfaat penghematan waktu perjalanan / VOT &amp; BOK melampaui PV Biaya investasi + O&amp;M).</li>
                  <li><span class="badge-los los-bad">TIDAK LAYAK</span> <strong>PV Biaya</strong> melampaui <strong>PV Manfaat</strong> (<strong>NPV &lt; Rp0</strong>, <strong>BCR &lt; 1,0</strong>, <strong>IRR &lt; 10%</strong>), umumnya dipicu tingginya biaya pengadaan lahan CBD (Alt 3) atau belanja modal struktur Flyover skala besar (Alt 4).</li>
                </ul>
              </div>
            </div>
            <div class="dash-card">
              <h3>Uji Sensitivitas Alt 2 (20 Thn) &amp; ${rab.length || 13} Item RAB</h3>
              <canvas id="chartSensitivitas" class="dash-canvas"></canvas>
              <div class="table-wrapper" tabindex="0" role="region" aria-label="Tabel Sensitivitas dan RAB">
                <table class="dash-table">
                  <thead><tr><th>Skenario Sensitivitas Alt 2</th><th>PV Biaya</th><th>PV Manfaat</th><th>NPV</th><th>BCR</th></tr></thead>
                  <tbody>
                    ${sens.map((s, i) => `
                      <tr class="${i === 0 ? "row-best" : ""}">
                        <td>${s.skenario}</td><td>${mTip("sensitivitas", fmtRpM(s.pv_biaya))}</td><td>${mTip("sensitivitas", fmtRpM(s.pv_manfaat))}</td>
                        <td>${mTip("sensitivitas", fmtRpM(s.npv))}</td><td><strong>${mTip("sensitivitas", fmtId(s.bcr, 2))}</strong></td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>`;

      const landAlt3 = rab.find((it) => String(it.uraian || "").includes("Pengadaan Tanah"))?.vol3 || 2200;
      drawHorizontalBars(
        document.getElementById("chartEkonomiBcr"),
        ek.map((e, i) => ({
          label: ["Alt 1 (MRLL)", "Alt 2* [Rekomendasi]", `Alt 3 (+Lahan ${fmtId(landAlt3, 0)}m2)`, "Alt 4 (Flyover 550m)"][i] || normLbl(e.alternatif),
          val: e.bcr, dec: 2, color: ["#f59e0b", "#0d9488", "#dc2626", "#8b5cf6"][i],
        })),
        3.4, "", 1, { val: 1.0, label: "Batas Layak BCR = 1,0" }
      );
      drawHorizontalBars(
        document.getElementById("chartSensitivitas"),
        sens.map((s, i) => ({ label: s.skenario, val: s.bcr, dec: 2, color: i === 0 ? "#0d9488" : "#0284c7" })),
        3.3, "", 0, { val: 1.0, label: "BCR 1,0" }
      );
    } else if (activeTab === "mca_vissim") {
      const mca = ssot.mca_kriteria || [];
      const mt = ssot.mca_totals || {};
      const rambu = ssot.rambu_rows || [];
      const s2 = meta.signal_alt2 || {};

      body.innerHTML = `
        <div class="dash-pane">
          <div class="dash-kpi-strip">
            <div class="dash-kpi"><span>Skor MCA Alt 2 [Rekomendasi #1]</span><strong style="color:var(--accent-green)">${mTip("mca_skor", `${fmtId(mt.alt2, 2)} / 5,00`)}</strong></div>
            <div class="dash-kpi"><span>Skor Alt 1 / Alt 3 / Alt 4</span><strong>${mTip("mca_skor", `${fmtId(mt.alt1, 2)} / ${fmtId(mt.alt3, 2)} / ${fmtId(mt.alt4, 2)}`)}</strong></div>
            <div class="dash-kpi"><span>Parameter PTV VISSIM</span><strong>${mTip("vissim_geh", "Wiedemann-74 | 5 Seed | GEH &lt; 5")}</strong></div>
            <div class="dash-kpi"><span>Siklus ATCS Rekomendasi</span><strong>${mTip("pelican_apill", `S = ${s2.cycle_s || 95}d (Pelican ${s2.pedestrian_protect_s || 5}d)`)}</strong></div>
          </div>
          <div class="dash-grid-2">
            <div class="dash-card">
              <h3>Evaluasi Multikriteria (MCA 7 Kriteria Bina Marga)</h3>
              <canvas id="chartMcaBars" class="dash-canvas"></canvas>
              <div class="table-wrapper" tabindex="0" role="region" aria-label="Tabel MCA 7 Kriteria">
                <table class="dash-table">
                  <thead><tr><th>Kriteria Evaluasi</th><th>Bobot</th><th>Alt 0</th><th>Alt 1</th><th>Alt 2*</th><th>Alt 3</th><th>Alt 4</th></tr></thead>
                  <tbody>
                    ${mca.map((c) => `
                      <tr>
                        <td>${c.kriteria}</td><td>${Math.round(c.bobot * 100)}%</td>
                        <td>${mTip("mca_skor", fmtId(c.alt0, 1))}</td><td>${mTip("mca_skor", fmtId(c.alt1, 1))}</td>
                        <td style="color:var(--accent-green);font-weight:800">${mTip("mca_skor", fmtId(c.alt2, 1))}</td>
                        <td>${mTip("mca_skor", fmtId(c.alt3, 1))}</td><td>${mTip("mca_skor", fmtId(c.alt4, 1))}</td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
            <div class="dash-card">
              <h3>
                <span>Perlengkapan Jalan &amp; Paket PTV VISSIM</span>
                <button type="button" id="btnDashOpenVissim" class="btn btn-teal btn-sm">Buka Ekspor VISSIM (.ZIP)</button>
                <button type="button" id="btnDashOpenVissim" class="btn btn-teal btn-sm">Buka Menu Download (CSV / VISSIM)</button>
              </h3>
              <div class="table-wrapper" tabindex="0" role="region" aria-label="Tabel Perlengkapan Jalan">
                <table class="dash-table">
                  <thead><tr><th>Jenis Perlengkapan</th><th>Kebutuhan</th><th>Regulasi Acuan</th></tr></thead>
                  <tbody>
                    ${rambu.map((rb) => `
                      <tr>
                        <td>${rb.jenis}</td>
                        <td><strong>${rb.kebutuhan} ${rb.satuan}</strong></td>
                        <td>${rb.regulasi}</td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>`;

      drawHorizontalBars(
        document.getElementById("chartMcaBars"),
        [
          { label: "Alt 1: MRLL + Re-timing", val: mt.alt1 || 3.6, dec: 2, color: "#f59e0b" },
          { label: "Alt 2*: Rumija + Tugu Jam + Merge", val: mt.alt2 || 4.58, dec: 2, color: "#0d9488" },
          { label: "Alt 3: + Pelebaran Siliwangi", val: mt.alt3 || 3.5, dec: 2, color: "#3b82f6" },
          { label: "Alt 4: Flyover 550m (>2036)", val: mt.alt4 || 3.1, dec: 2, color: "#8b5cf6" },
        ],
        5.0, "", 1
      );
      document.getElementById("btnDashOpenVissim")?.addEventListener("click", () => {
        document.getElementById("btnVissimExport")?.click();
      });
    }
    window.SIM3D.Glossary?.decorate?.(body);
  }

  function setActiveTab(tabId, focusTab = false) {
    activeTab = tabId;
    const tabs = Array.from(document.querySelectorAll(".dash-tab"));
    tabs.forEach((btn) => {
      const on = btn.dataset.tab === tabId;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      if (on) {
        btn.scrollIntoView({ block: "nearest", inline: "nearest" });
        if (focusTab) btn.focus();
      }
    });
    renderTabContent();
  }

  function setDrawerOpen(next) {
    isOpen = Boolean(next);
    const drawer = document.getElementById("dashboardDrawer");
    const btn = document.getElementById("btnDashboard");
    if (!drawer) return;
    if (!isOpen && drawer.contains(document.activeElement)) {
      btn?.focus();
    }
    drawer.classList.toggle("open", isOpen);
    drawer.setAttribute("aria-hidden", isOpen ? "false" : "true");
    btn?.setAttribute("aria-expanded", isOpen ? "true" : "false");
    if (isOpen) renderTabContent();
  }

  function init() {
    document.getElementById("btnDashboard")?.addEventListener("click", () => setDrawerOpen(!isOpen));
    document.getElementById("btnDrawerClose")?.addEventListener("click", () => setDrawerOpen(false));
    document.getElementById("btnDrawerDock")?.addEventListener("click", (e) => {
      isDockSide = !isDockSide;
      document.getElementById("dashboardDrawer")?.classList.toggle("dock-side", isDockSide);
      e.target.textContent = isDockSide ? "Mode Bawah" : "Mode Samping";
      setTimeout(renderTabContent, 320);
    });
    document.getElementById("btnDrawerExpand")?.addEventListener("click", (e) => {
      isExpanded = !isExpanded;
      document.getElementById("dashboardDrawer")?.classList.toggle("expanded", isExpanded);
      e.target.textContent = isExpanded ? "Normal" : "Perluas";
      setTimeout(renderTabContent, 320);
    });

    const tabs = Array.from(document.querySelectorAll(".dash-tab"));
    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => setActiveTab(tab.dataset.tab));
      // Accessible keyboard navigation (ArrowLeft / ArrowRight / Home / End)
      tab.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          setActiveTab(tabs[(idx + 1) % tabs.length].dataset.tab, true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          setActiveTab(tabs[(idx - 1 + tabs.length) % tabs.length].dataset.tab, true);
        } else if (e.key === "Home") {
          e.preventDefault();
          setActiveTab(tabs[0].dataset.tab, true);
        } else if (e.key === "End") {
          e.preventDefault();
          setActiveTab(tabs[tabs.length - 1].dataset.tab, true);
        }
      });
    });

    window.addEventListener("resize", () => {
      if (isOpen) renderTabContent();
    });
  }

  window.SIM3D.Dashboard = {
    init,
    open: () => setDrawerOpen(true),
    close: () => setDrawerOpen(false),
    setTab: setActiveTab,
    refresh: () => { if (isOpen) renderTabContent(); },
  };
})();
