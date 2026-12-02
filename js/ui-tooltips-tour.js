/* ==========================================================================
   js/ui-tooltips-tour.js — KAJIAN_1 (Simpang Margonda - Siliwangi)
   Tooltip (i) WCAG 1.4.13 + Panduan Tur Interaktif 9 Langkah
   ========================================================================== */
(() => {
  "use strict";

  window.SIM3D = window.SIM3D || {};

  function initTooltips() {
    const tipEl = document.getElementById("appTooltip");
    const tipTitle = document.getElementById("appTooltipTitle");
    const tipBody = document.getElementById("appTooltipBody");
    if (!tipEl) return;

    const hasNativePopover = typeof tipEl.showPopover === "function";
    let activeTrigger = null;
    let hideTimer = null;

    function showFor(btn) {
      if (!btn) return;
      clearTimeout(hideTimer);
      activeTrigger = btn;
      tipTitle.textContent = btn.dataset.tipTitle || "Informasi";
      tipBody.textContent = btn.dataset.tip || "";

      if (hasNativePopover) {
        try { tipEl.showPopover(); } catch (e) { tipEl.style.display = "block"; }
      } else {
        tipEl.classList.add(":popover-open");
        tipEl.style.display = "block";
      }

      const rect = btn.getBoundingClientRect();
      const tw = tipEl.offsetWidth || 285;
      const th = tipEl.offsetHeight || 95;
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

    document.addEventListener("pointerenter", (e) => {
      const btn = e.target?.closest?.(".info-btn");
      if (btn) showFor(btn);
    }, true);
    document.addEventListener("pointerleave", (e) => {
      const btn = e.target?.closest?.(".info-btn");
      if (btn && btn === activeTrigger) scheduleHide();
    }, true);
    document.addEventListener("focusin", (e) => {
      const btn = e.target?.closest?.(".info-btn");
      if (btn) showFor(btn);
    });
    document.addEventListener("focusout", (e) => {
      const btn = e.target?.closest?.(".info-btn");
      if (btn && btn === activeTrigger) scheduleHide();
    });
    document.addEventListener("click", (e) => {
      const btn = e.target?.closest?.(".info-btn");
      if (btn) {
        e.preventDefault();
        e.stopPropagation();
        if (activeTrigger === btn) hideImmediate();
        else showFor(btn);
      } else if (!e.target?.closest?.("#appTooltip")) {
        hideImmediate();
      }
    });

    tipEl.addEventListener("pointerenter", () => clearTimeout(hideTimer));
    tipEl.addEventListener("pointerleave", scheduleHide);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") hideImmediate(); });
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
      body: "Bandingkan 5 skenario (Alt 0 Eksisting, Alt 1 MRLL, Alt 2 Terpilih 2026–2036, Alt 3 Pelebaran Siliwangi, hingga Alt 4 Flyover 550m Roadmap >2036). Memilih skenario otomatis memfokuskan kamera ke lokasi perubahan beserta kartu info & pin hotspot 3D yang bisa di-hover.",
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
      body: "Buka Mini Dashboard untuk memeriksa kinerja APILL & Merge, proyeksi 2026–2041, 6 ruas & hambatan samping, ekonomi & 6 uji sensitivitas, serta MCA & spesifikasi PTV VISSIM.",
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
