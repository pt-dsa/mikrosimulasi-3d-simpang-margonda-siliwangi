/* ==========================================================================
   js/vissim-exporter.js - KAJIAN_1 (Simpang Jl. Margonda Raya - Jl. Siliwangi)
   Generator Paket Siap-Buka PTV VISSIM (.inpx XML + CSV + JSON + README)
   Pure Client-Side ZIP Encoder (STORE + IEEE CRC-32, Zero External Deps)
   ========================================================================== */
(() => {
  "use strict";

  window.SIM3D = window.SIM3D || {};

  function xmlEsc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  const CRC_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      tbl[n] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZipBlob(files) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const f of files) {
      const nameBytes = enc.encode(f.name);
      const dataBytes = enc.encode(f.content);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true);
      lh.setUint16(8, 0, true);
      lh.setUint16(10, 0, true);
      lh.setUint16(12, 0x5d81, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, size, true);
      lh.setUint32(22, size, true);
      lh.setUint16(26, nameBytes.length, true);
      lh.setUint16(28, 0, true);
      localParts.push(new Uint8Array(lh.buffer), nameBytes, dataBytes);

      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, 0, true);
      ch.setUint16(14, 0x5d81, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, size, true);
      ch.setUint32(24, size, true);
      ch.setUint16(28, nameBytes.length, true);
      ch.setUint16(30, 0, true);
      ch.setUint16(32, 0, true);
      ch.setUint16(34, 0, true);
      ch.setUint16(36, 0, true);
      ch.setUint32(38, 0, true);
      ch.setUint32(42, offset, true);
      centralParts.push(new Uint8Array(ch.buffer), nameBytes);
      offset += 30 + nameBytes.length + size;
    }

    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true);
    eocd.setUint16(4, 0, true);
    eocd.setUint16(6, 0, true);
    eocd.setUint16(8, files.length, true);
    eocd.setUint16(10, files.length, true);
    eocd.setUint32(12, centralSize, true);
    eocd.setUint32(16, offset, true);
    eocd.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, new Uint8Array(eocd.buffer)], { type: "application/zip" });
  }

  function buildInpxXml(cfg) {
    const ssot = window.SIM3D.SSOT.ssot || {};
    const meta = window.SIM3D.SSOT.meta || {};
    const comp = window.SIM3D.SSOT.getComposition();
    const demandSimp = Math.round(window.SIM3D.SSOT.getEffectiveDemandRate(cfg.year, cfg.period, cfg.volScale));
    const demandUp = Math.round(window.SIM3D.SSOT.getUnderpassDemandRate(cfg.year, cfg.period, cfg.volScale));
    const p = window.SIM3D.Engine.computePhaseDurations(cfg);

    const volNorth = Math.round(demandSimp * 0.476);
    const volSouth = Math.round(demandSimp * 0.286);
    const volEast = Math.round(demandSimp * 0.238);

    const f1End = p.gNorth;
    const f2Start = f1End + p.amber + p.allRed;
    const f2End = f2Start + p.gSouth;
    const f3Start = f2End + p.amber + p.allRed;
    const f3End = f3Start + p.gEast;
    const pedStart = p.cycleLen - p.pelican;

    const southLurusStart = p.overlap ? 0 : f2Start;
    const southLurusGreen = p.overlap ? f2End : p.gSouth;

    const turningComment = (ssot.turning || [])
      .map((t) => `${t.pendekat}: BKi=${t.bki_kend}, Lurus=${t.lurus_kend}, BKa=${t.bka_kend}`)
      .join(" | ");

    return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Paket Jaringan PTV VISSIM - Studi Kelayakan Simpang Jl. Margonda Raya - Jl. Siliwangi (ABT TA. 2026) -->
<!-- Pemberi Tugas: Bidang Bina Marga, DPUPR Kota Depok | Konsultan: PT. Dipha Spasia Aksata -->
<!-- Skenario: ${xmlEsc(cfg.scenario.toUpperCase())} | Tahun: ${xmlEsc(cfg.year)} | Periode: ${xmlEsc(cfg.period)} | Merge Underpass: ${meta.underpass_merge_m || 170.92} m -->
<!-- Matriks Arus Belok SSOT: ${xmlEsc(turningComment)} -->
<network version="1102" vissimVersion="2024.00">
  <simulation simPeriod="4200" simRes="10" randSeed="42" useMaxSimSpeed="false">
    <comment>Warm-up 600 det + Evaluasi 3600 det | Kalibrasi Target GEH &lt; 5.0 | Multi-seed: 42, 77, 101, 205, 309</comment>
  </simulation>

  <drivingBehaviors>
    <drivingBehavior no="1" name="Urban Depok (Wiedemann 74)" carFollowModType="WIEDEMANN74" w74ax="2.00" w74bxAdd="2.00" w74bxMult="3.00" latDirChgMinTm="0.50" />
  </drivingBehaviors>

  <vehicleTypes>
    <vehicleType no="100" name="MP (Mobil Pribadi)" category="CAR" length="4.30" width="1.80" />
    <vehicleType no="200" name="KB (Truk / Kendaraan Berat)" category="HGV" length="7.50" width="2.30" />
    <vehicleType no="300" name="Bus (Biskita Trans Depok)" category="BUS" length="8.50" width="2.36" />
    <vehicleType no="400" name="AU (Angkot Biru Depok)" category="CAR" length="4.05" width="1.68" />
    <vehicleType no="600" name="SM (Sepeda Motor)" category="BIKE" length="1.90" width="0.72" />
  </vehicleTypes>

  <vehicleCompositions>
    <vehicleComposition no="1" name="Komposisi 5 Golongan Simpang Margonda-Siliwangi">
      <vehCompRelFlows>
        <vehicleCompositionRelativeFlow vehType="600" relFlow="${comp.sm.toFixed(4)}" desSpeedDistr="45" />
        <vehicleCompositionRelativeFlow vehType="100" relFlow="${comp.mp.toFixed(4)}" desSpeedDistr="42" />
        <vehicleCompositionRelativeFlow vehType="400" relFlow="${comp.au.toFixed(4)}" desSpeedDistr="36" />
        <vehicleCompositionRelativeFlow vehType="200" relFlow="${comp.kb.toFixed(4)}" desSpeedDistr="34" />
        <vehicleCompositionRelativeFlow vehType="300" relFlow="${comp.bus.toFixed(4)}" desSpeedDistr="36" />
      </vehCompRelFlows>
    </vehicleComposition>
  </vehicleCompositions>

  <links>
    <!-- Koordinat metrik lokal berpusat di Simpang 3 Margonda-Siliwangi (EPSG:32748: 701274.54, 9292323.09) -->
    <link no="1" name="Jl. Margonda Raya Southbound (Kaki Utara Masuk, 3 Lajur + RHK)" linkBehavType="1">
      <geometry>
        <points3D>
          <point3D x="280.40" y="413.80" zOffset="0" />
          <point3D x="150.50" y="232.30" zOffset="0" />
          <point3D x="24.70" y="13.30" zOffset="0" />
          <point3D x="9.30" y="-8.80" zOffset="0" />
        </points3D>
      </geometry>
      <lanes><lane width="3.50" /><lane width="3.50" /><lane width="3.50" /></lanes>
    </link>
    <link no="2" name="Jl. Margonda Raya Northbound (Kaki Utara Keluar -> Zona Merge 2+2->3)" linkBehavType="1">
      <geometry>
        <points3D>
          <point3D x="0.70" y="-2.20" zOffset="0" />
          <point3D x="50.80" y="69.70" zOffset="0" />
          <point3D x="109.83" y="178.96" zOffset="0" />
          <point3D x="269.30" y="420.80" zOffset="0" />
        </points3D>
      </geometry>
      <lanes><lane width="3.50" /><lane width="3.50" /><lane width="3.50" /></lanes>
    </link>
    <link no="3" name="Jl. Raya Kartini Northbound (Kaki Selatan Masuk 4/2-T)" linkBehavType="1">
      <geometry>
        <points3D>
          <point3D x="-81.60" y="-460.00" zOffset="0" />
          <point3D x="-87.50" y="-93.20" zOffset="0" />
          <point3D x="-25.60" y="-31.40" zOffset="0" />
          <point3D x="0.70" y="-2.20" zOffset="0" />
        </points3D>
      </geometry>
      <lanes><lane width="3.50" /><lane width="3.50" /></lanes>
    </link>
    <link no="4" name="Jl. Raya Kartini Southbound (Kaki Selatan Keluar 4/2-T)" linkBehavType="1">
      <geometry>
        <points3D>
          <point3D x="9.30" y="-8.80" zOffset="0" />
          <point3D x="-11.20" y="-32.20" zOffset="0" />
          <point3D x="-76.20" y="-95.00" zOffset="0" />
          <point3D x="-70.50" y="-460.00" zOffset="0" />
        </points3D>
      </geometry>
      <lanes><lane width="3.50" /><lane width="3.50" /></lanes>
    </link>
    <link no="5" name="Jl. Siliwangi Westbound (Kaki Timur Masuk 2/2-TT -> Mulut 4 Lajur)" linkBehavType="1">
      <geometry>
        <points3D>
          <point3D x="460.00" y="-80.00" zOffset="0" />
          <point3D x="187.50" y="-33.40" zOffset="0" />
          <point3D x="64.00" y="-20.90" zOffset="0" />
          <point3D x="9.30" y="-8.80" zOffset="0" />
        </points3D>
      </geometry>
      <lanes><lane width="3.40" /><lane width="3.40" /></lanes>
    </link>
    <link no="6" name="Jl. Siliwangi Eastbound (Kaki Timur Keluar -> Mardi Yuana / RS Hermina)" linkBehavType="1">
      <geometry>
        <points3D>
          <point3D x="34.40" y="-12.60" zOffset="0" />
          <point3D x="64.00" y="-20.90" zOffset="0" />
          <point3D x="187.50" y="-33.40" zOffset="0" />
          <point3D x="460.00" y="-80.00" zOffset="0" />
        </points3D>
      </geometry>
      <lanes><lane width="3.50" /></lanes>
    </link>
    <link no="7" name="Underpass Dewi Sartika (1-Arah Non-Sebidang Sisi Barat -> Merge Nose)" linkBehavType="1">
      <geometry>
        <points3D>
          <point3D x="-206.00" y="-69.30" zOffset="-3.80" />
          <point3D x="-51.54" y="-39.17" zOffset="-3.60" />
          <point3D x="-19.30" y="0.30" zOffset="-2.20" />
          <point3D x="63.80" y="123.10" zOffset="-0.40" />
          <point3D x="109.83" y="178.96" zOffset="0" />
        </points3D>
      </geometry>
      <lanes><lane width="3.50" /><lane width="3.50" /></lanes>
    </link>${
      cfg.scenario === "alt4"
        ? `
    <link no="8" name="Flyover Utara-Selatan Jl. Margonda - Jl. Kartini (550m 4/2-T Elevasi +6.8m, Alt 4)" linkBehavType="1">
      <geometry>
        <points3D>
          <point3D x="155.00" y="218.00" zOffset="0" />
          <point3D x="65.00" y="75.00" zOffset="6.80" />
          <point3D x="5.00" y="-5.50" zOffset="6.80" />
          <point3D x="-62.00" y="-110.00" zOffset="6.80" />
          <point3D x="-80.00" y="-235.00" zOffset="0" />
        </points3D>
      </geometry>
      <lanes><lane width="3.50" /><lane width="3.50" /><lane width="3.50" /><lane width="3.50" /></lanes>
    </link>`
        : ""
    }
    <!-- Connectors Simpang 3 & Titik Merge Underpass -->
    <link no="101" name="Connector Utara Lurus (Margonda SB -> Kartini SB)" linkBehavType="1"><fromLinkEndSpec lane="1 1" pos="485.0" /><toLinkEndSpec lane="4 1" pos="15.0" /></link>
    <link no="102" name="Connector Utara BKi (Margonda SB -> Siliwangi EB)" linkBehavType="1"><fromLinkEndSpec lane="1 3" pos="470.0" /><toLinkEndSpec lane="6 1" pos="10.0" /></link>
    <link no="103" name="Connector Selatan Lurus (Kartini NB -> Margonda NB)" linkBehavType="1"><fromLinkEndSpec lane="3 1" pos="465.0" /><toLinkEndSpec lane="2 2" pos="12.0" /></link>
    <link no="104" name="Connector Selatan BKa (Kartini NB -> Siliwangi EB)" linkBehavType="1"><fromLinkEndSpec lane="3 2" pos="465.0" /><toLinkEndSpec lane="6 1" pos="10.0" /></link>
    <link no="105" name="Connector Timur BKi (Siliwangi WB -> Kartini SB)" linkBehavType="1"><fromLinkEndSpec lane="5 1" pos="445.0" /><toLinkEndSpec lane="4 2" pos="25.0" /></link>
    <link no="106" name="Connector Timur BKa (Siliwangi WB -> Margonda NB)" linkBehavType="1"><fromLinkEndSpec lane="5 2" pos="445.0" /><toLinkEndSpec lane="2 2" pos="15.0" /></link>
    <link no="107" name="Connector Zipper Merge Underpass Dewi Sartika -> Margonda NB (INTERAKSI SPACE)" linkBehavType="1"><fromLinkEndSpec lane="7 1" pos="425.0" /><toLinkEndSpec lane="2 1" pos="210.0" /></link>
  </links>

  <vehicleInputs>
    <vehicleInput no="1" name="Pendekat Utara (Jl. Margonda Raya SB)" link="1"><timeIntVehVols><timeIntervalVehVolume timeInt="1 0" volume="${volNorth}" vehComp="1" /></timeIntVehVols></vehicleInput>
    <vehicleInput no="2" name="Pendekat Selatan (Jl. Raya Kartini NB)" link="3"><timeIntVehVols><timeIntervalVehVolume timeInt="1 0" volume="${volSouth}" vehComp="1" /></timeIntVehVols></vehicleInput>
    <vehicleInput no="3" name="Pendekat Timur (Jl. Siliwangi WB)" link="5"><timeIntVehVols><timeIntervalVehVolume timeInt="1 0" volume="${volEast}" vehComp="1" /></timeIntVehVols></vehicleInput>
    <vehicleInput no="4" name="Underpass Dewi Sartika (1-Arah Barat -> Utara)" link="7"><timeIntVehVols><timeIntervalVehVolume timeInt="1 0" volume="${demandUp}" vehComp="1" /></timeIntVehVols></vehicleInput>
  </vehicleInputs>

  <vehicleRoutingDecisionsStatic>
    <vehicleRoutingDecisionStatic no="1" name="Routing Utara Margonda SB" link="1" pos="410.0">
      <vehRoutSta>
        <vehicleRouteStatic no="1" name="Lurus ke Jl. Kartini" destLink="4" destPos="420.0" relFlow="0.715" />
        <vehicleRouteStatic no="2" name="BKi ke Jl. Siliwangi" destLink="6" destPos="400.0" relFlow="0.285" />
      </vehRoutSta>
    </vehicleRoutingDecisionStatic>
    <vehicleRoutingDecisionStatic no="2" name="Routing Selatan Kartini NB" link="3" pos="410.0">
      <vehRoutSta>
        <vehicleRouteStatic no="1" name="Lurus ke Jl. Margonda" destLink="2" destPos="480.0" relFlow="0.692" />
        <vehicleRouteStatic no="2" name="BKa ke Jl. Siliwangi" destLink="6" destPos="400.0" relFlow="0.308" />
      </vehRoutSta>
    </vehicleRoutingDecisionStatic>
    <vehicleRoutingDecisionStatic no="3" name="Routing Timur Siliwangi WB" link="5" pos="385.0">
      <vehRoutSta>
        <vehicleRouteStatic no="1" name="BKi ke Jl. Kartini" destLink="4" destPos="420.0" relFlow="0.431" />
        <vehicleRouteStatic no="2" name="BKa ke Jl. Margonda" destLink="2" destPos="480.0" relFlow="0.569" />
      </vehRoutSta>
    </vehicleRoutingDecisionStatic>
  </vehicleRoutingDecisionsStatic>

  <signalControllers>
    <signalController no="1" name="APILL ATCS Simpang 3 Margonda-Siliwangi (${p.overlap ? "Overlap Adaptif" : "3 Fase Murni"}, S=${p.cycleLen}d)" type="FIXEDTIME" cycTm="${p.cycleLen}" offset="0">
      <sgs>
        <signalGroup no="1" name="SG1 Utara Jl. Margonda Raya (Lurus + BKi)" minGreen="${p.gNorth}" amber="${p.amber}" redAmber="0" greenStart="0" greenEnd="${f1End}" />
        <signalGroup no="2" name="SG2 Selatan Jl. Kartini Lurus (${p.overlap ? "Overlap F1+F2" : "Fase 2"})" minGreen="${southLurusGreen}" amber="${p.amber}" redAmber="0" greenStart="${southLurusStart}" greenEnd="${f2End}" />
        <signalGroup no="3" name="SG3 Selatan Jl. Kartini BKa Terlindung" minGreen="${p.gSouth}" amber="${p.amber}" redAmber="0" greenStart="${f2Start}" greenEnd="${f2End}" />
        <signalGroup no="4" name="SG4 Timur Jl. Siliwangi (BKi + BKa)" minGreen="${p.gEast}" amber="${p.amber}" redAmber="0" greenStart="${f3Start}" greenEnd="${f3End}" />${
      p.pelican > 0
        ? `
        <signalGroup no="5" name="SG5 Proteksi Pejalan Kaki Pelican (All-Red ${p.pelican}d)" minGreen="${p.pelican}" amber="0" redAmber="0" greenStart="${pedStart}" greenEnd="${p.cycleLen}" />`
        : ""
    }
      </sgs>
    </signalController>
  </signalControllers>

  <signalHeads>
    <signalHead no="1" name="SH_UTARA_L1" lane="1 1" pos="472.0" sg="1 1" />
    <signalHead no="2" name="SH_UTARA_L2" lane="1 2" pos="472.0" sg="1 1" />
    <signalHead no="3" name="SH_UTARA_BKI" lane="1 3" pos="472.0" sg="1 1" />
    <signalHead no="4" name="SH_SELATAN_LURUS" lane="3 1" pos="452.0" sg="1 2" />
    <signalHead no="5" name="SH_SELATAN_BKA" lane="3 2" pos="452.0" sg="1 3" />
    <signalHead no="6" name="SH_TIMUR_BKI" lane="5 1" pos="432.0" sg="1 4" />
    <signalHead no="7" name="SH_TIMUR_BKA" lane="5 2" pos="432.0" sg="1 4" />
  </signalHeads>
</network>
`;
  }

  function toCsv(rows) {
    if (!Array.isArray(rows) || rows.length === 0) return "";
    const keys = Object.keys(rows[0]);
    return [keys.join(","), ...rows.map((r) => keys.map((k) => `"${String(r[k] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
  }

  function buildReadme(cfg, inpxName) {
    const p = window.SIM3D.Engine.computePhaseDurations(cfg);
    const demandSimp = Math.round(window.SIM3D.SSOT.getEffectiveDemandRate(cfg.year, cfg.period, cfg.volScale));
    const demandUp = Math.round(window.SIM3D.SSOT.getUnderpassDemandRate(cfg.year, cfg.period, cfg.volScale));
    return [
      "================================================================================",
      "PAKET IMPOR PTV VISSIM - STUDI KELAYAKAN SIMPANG MARGONDA - SILIWANGI (ABT 2026)",
      "Objek: Simpang 3 Jl. Margonda Raya - Jl. Siliwangi + Underpass Dewi Sartika",
      "Instansi: Bidang Bina Marga, DPUPR Kota Depok | Konsultan: PT. Dipha Spasia Aksata",
      "================================================================================",
      "",
      `Skenario Aktif       : ${cfg.scenario.toUpperCase()}`,
      `Tahun Proyeksi       : ${cfg.year}`,
      `Periode Jam          : ${cfg.period.toUpperCase()}`,
      `Volume Simpang 3     : ${demandSimp.toLocaleString("id-ID")} kend/jam`,
      `Volume Underpass 1A  : ${demandUp.toLocaleString("id-ID")} kend/jam`,
      `Konfigurasi APILL    : Siklus ${p.cycleLen}d (${p.overlap ? "Overlap Adaptif" : "3 Fase Murni"}) | Utara ${p.gNorth}d | Selatan ${p.gSouth}d | Timur ${p.gEast}d | Pelican ${p.pelican}d`,
      "",
      "LANGKAH IMPOR KE PTV VISSIM (v2022 - v2025):",
      "1. Ekstrak seluruh berkas ZIP ini ke satu folder kerja lokal.",
      `2. Buka PTV VISSIM -> File -> Open -> pilih '${inpxName}'.`,
      "3. Periksa Signal Control -> Signal Controllers untuk memverifikasi fase Overlap & Pelican.",
      "4. Verifikasi Link 7 -> Connector 107 (Zona Zipper Merge Underpass di INTERAKSI SPACE).",
      "5. Jalankan simulasi multi-seed (5 random seed: 42, 77, 101, 205, 309) dengan warm-up 600 det",
      "   dan evaluasi 3600 det, lalu cek kalibrasi target GEH < 5,0 pada minimal 85% titik pengamatan.",
      "",
    ].join("\r\n");
  }

  function triggerDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function buildTelemetryCsv(telemetryHistory) {
    const cols = ["t", "active", "throughput", "speed", "delay", "qSimpang", "qMerge", "los"];
    const rows = Array.isArray(telemetryHistory) ? telemetryHistory : [];
    return [cols.join(","), ...rows.map((r) => cols.map((c) => r[c] ?? "").join(","))].join("\n");
  }

  function buildSsotSummaryCsv() {
    const ssot = window.SIM3D.SSOT.ssot || {};
    const proj = ssot.proyeksi || [];
    const ek = ssot.ekonomi || [];
    const norm = (s) => (window.SIM3D.SSOT?.normalizeConsultantLabel ? window.SIM3D.SSOT.normalizeConsultantLabel(s) : String(s || ""));
    const merged = proj.map((p, idx) => {
      const e = idx > 0 ? ek[idx - 1] || {} : {};
      return {
        skenario: norm(p.skenario),
        dj_2026: p.dj_2026 ?? "",
        dj_2031: p.dj_2031 ?? "",
        dj_2036: p.dj_2036 ?? "",
        dj_2041: p.dj_2041 ?? "",
        dj_2046: p.dj_2046 ?? "",
        los_2026: p.los_2026 ?? "",
        los_2046: p.los_2046 ?? "",
        investasi_rp: e.investasi ?? 0,
        npv_rp: e.npv ?? 0,
        bcr: e.bcr ?? "",
        irr_pct: e.irr_pct ?? "",
        status_ekonomi: e.status ?? "BASELINE",
      };
    });
    return toCsv(merged);
  }

  function getSelectedDownloadFormat() {
    const checked = document.querySelector('#vissimDialog input[name="downloadFormat"]:checked');
    return checked ? checked.value : "both";
  }

  function updateDownloadDialogPreview(cfg) {
    const fmt = getSelectedDownloadFormat();
    const heading = document.getElementById("dlFilesHeading");
    const listEl = document.getElementById("dlFilesList");
    const btnCsv = document.getElementById("btnDownloadCsvOnly");
    const btnInpx = document.getElementById("btnDownloadInpxOnly");
    const btnMain = document.getElementById("btnDownloadVissimZip");
    const inpxName = `simpang_margonda_siliwangi_${cfg.scenario}_${cfg.year}.inpx`;

    document.querySelectorAll("#vissimDialog .dl-opt-card").forEach((card) => {
      const inp = card.querySelector('input[type="radio"]');
      card.classList.toggle("is-selected", Boolean(inp?.checked));
    });

    const csvItems = [
      `<li><code>telemetri_simulasi_live.csv</code> : Rekaman telemetri simulasi berjalan (kendaraan aktif, throughput, kecepatan, tundaan, antrean, LOS)</li>`,
      `<li><code>vissim_hourly_profile.csv</code> : Profil arus lalu lintas 24 jam (SM, MP, AU, Bus, KB, Total Kend &amp; SMP)</li>`,
      `<li><code>vissim_turning_volumes.csv</code> : Matriks pergerakan belok (BKi, Lurus, BKa) 3 kaki simpang + Underpass Dewi Sartika</li>`,
      `<li><code>ringkasan_kinerja_ssot_20thn.csv</code> : Ringkasan proyeksi kinerja 20 tahun (2026-2046) &amp; kelayakan ekonomi Database Kajian</li>`,
    ];
    const vissimItems = [
      `<li><code id="vissimInpxFilename">${xmlEsc(inpxName)}</code> : Jaringan XML lengkap PTV VISSIM (Simpang 3 + Underpass + Merge Nose, 5 golongan, APILL + Pelican, Wiedemann-74)</li>`,
      `<li><code>vissim_network_spec.json</code> : Spesifikasi parameter teknis, multi-seed, dan target kalibrasi GEH &lt; 5,0</li>`,
      `<li><code>README_IMPOR_VISSIM.txt</code> : Panduan praktis membuka file dan menjalankan simulasi di PTV VISSIM</li>`,
    ];

    if (fmt === "csv") {
      if (heading) heading.textContent = "Isi Unduhan Data CSV (.ZIP)";
      if (listEl) listEl.innerHTML = csvItems.join("");
      if (btnCsv) btnCsv.hidden = false;
      if (btnInpx) btnInpx.hidden = true;
      if (btnMain) btnMain.textContent = "Unduh Paket Data CSV (.ZIP)";
    } else if (fmt === "vissim") {
      if (heading) heading.textContent = "Isi Paket Format PTV VISSIM (.ZIP)";
      if (listEl) listEl.innerHTML = [
        vissimItems[0],
        csvItems[1],
        csvItems[2],
        vissimItems[1],
        vissimItems[2],
      ].join("");
      if (btnCsv) btnCsv.hidden = true;
      if (btnInpx) btnInpx.hidden = false;
      if (btnMain) btnMain.textContent = "Unduh Paket PTV VISSIM (.ZIP)";
    } else {
      if (heading) heading.textContent = "Isi Paket Lengkap CSV + PTV VISSIM (.ZIP)";
      if (listEl) listEl.innerHTML = [vissimItems[0], ...csvItems, vissimItems[1], vissimItems[2]].join("");
      if (btnCsv) btnCsv.hidden = false;
      if (btnInpx) btnInpx.hidden = false;
      if (btnMain) btnMain.textContent = "Unduh Keduanya (CSV + VISSIM .ZIP)";
    }
    window.SIM3D.Glossary?.decorate?.(listEl);
  }

  let _lastDialogCfg = null;
  let _dialogRadioBound = false;

  function openDialog(cfg) {
    const dlg = document.getElementById("vissimDialog");
    const grid = document.getElementById("vissimSummaryGrid");
    if (!dlg || !grid) return;

    _lastDialogCfg = cfg;
    const p = window.SIM3D.Engine.computePhaseDurations(cfg);
    const demandSimp = Math.round(window.SIM3D.SSOT.getEffectiveDemandRate(cfg.year, cfg.period, cfg.volScale));
    const demandUp = Math.round(window.SIM3D.SSOT.getUnderpassDemandRate(cfg.year, cfg.period, cfg.volScale));

    grid.innerHTML = `
      <div class="vissim-stat"><span>Skenario &amp; Tahun</span><strong>${cfg.scenario.toUpperCase()} - Tahun ${cfg.year} (${cfg.period.toUpperCase()})</strong></div>
      <div class="vissim-stat"><span>Volume Simpang + Underpass</span><strong>${demandSimp.toLocaleString("id-ID")} + ${demandUp.toLocaleString("id-ID")} kend/j</strong></div>
      <div class="vissim-stat"><span>Pengaturan APILL ATCS</span><strong>S=${p.cycleLen}d (${p.overlap ? "Overlap" : "3 Fase"} | F1 ${p.gNorth}d / F2 ${p.gSouth}d / F3 ${p.gEast}d)</strong></div>
      <div class="vissim-stat"><span>Pelican &amp; Car-Following</span><strong>Pelican ${p.pelican}d | Wiedemann-74</strong></div>
    `;

    if (!_dialogRadioBound) {
      _dialogRadioBound = true;
      dlg.querySelectorAll('input[name="downloadFormat"]').forEach((inp) => {
        inp.addEventListener("change", () => {
          if (_lastDialogCfg) updateDownloadDialogPreview(_lastDialogCfg);
        });
      });
    }

    updateDownloadDialogPreview(cfg);
    window.SIM3D.Glossary?.decorate?.(dlg);
    dlg.showModal();
  }

  function buildCsvFiles(cfg, telemetryHistory) {
    const ssot = window.SIM3D.SSOT.ssot || {};
    return {
      zipName: `Data_CSV_MargondaSiliwangi_${cfg.scenario}_${cfg.year}.zip`,
      telemetryName: `telemetri_margonda_siliwangi_${cfg.scenario}_${cfg.year}.csv`,
      files: [
        { name: "telemetri_simulasi_live.csv", content: buildTelemetryCsv(telemetryHistory) },
        { name: "vissim_hourly_profile.csv", content: toCsv(ssot.hourly_24h || []) },
        { name: "vissim_turning_volumes.csv", content: toCsv(ssot.turning || []) },
        { name: "ringkasan_kinerja_ssot_20thn.csv", content: buildSsotSummaryCsv() },
      ],
    };
  }

  function buildPackageFiles(cfg, telemetryHistory = null) {
    const ssot = window.SIM3D.SSOT.ssot || {};
    const meta = window.SIM3D.SSOT.meta || {};
    const inpxName = `simpang_margonda_siliwangi_${cfg.scenario}_${cfg.year}.inpx`;
    const p = window.SIM3D.Engine.computePhaseDurations(cfg);

    const specJson = JSON.stringify(
      {
        proyek: "Studi Kelayakan Simpang Jl. Margonda Raya - Jl. Siliwangi (ABT TA. 2026)",
        instansi: "Bidang Bina Marga, DPUPR Kota Depok",
        konsultan: "PT. Dipha Spasia Aksata",
        skenario_aktif: cfg.scenario,
        tahun: cfg.year,
        periode: cfg.period,
        jarak_merge_underpass_m: meta.underpass_merge_m || 170.92,
        radius_jaringan_m: 500,
        car_following: { model: "Wiedemann 74", ax: 2.0, bx_add: 2.0, bx_mult: 3.0 },
        signal: {
          overlap: p.overlap,
          cycle_s: p.cycleLen,
          utara_green_s: p.gNorth,
          selatan_protected_s: p.gSouth,
          timur_green_s: p.gEast,
          amber_s: p.amber,
          all_red_s: p.allRed,
          pedestrian_protect_s: p.pelican,
        },
        random_seeds: [42, 77, 101, 205, 309],
        version_hash: meta.version_hash || "",
        sumber_data: "Analisis Database Kajian (2026)",
      },
      null,
      2
    );

    const files = [
      { name: inpxName, content: buildInpxXml(cfg) },
      { name: "vissim_hourly_profile.csv", content: toCsv(ssot.hourly_24h || []) },
      { name: "vissim_turning_volumes.csv", content: toCsv(ssot.turning || []) },
      { name: "vissim_network_spec.json", content: specJson },
      { name: "README_IMPOR_VISSIM.txt", content: buildReadme(cfg, inpxName) },
    ];

    if (telemetryHistory !== null) {
      files.splice(1, 0, { name: "telemetri_simulasi_live.csv", content: buildTelemetryCsv(telemetryHistory) });
      files.splice(4, 0, { name: "ringkasan_kinerja_ssot_20thn.csv", content: buildSsotSummaryCsv() });
    }

    return {
      inpxName,
      zipName: telemetryHistory !== null
        ? `Paket_Lengkap_CSV_VISSIM_MargondaSiliwangi_${cfg.scenario}_${cfg.year}.zip`
        : `PTV_VISSIM_MargondaSiliwangi_${cfg.scenario}_${cfg.year}.zip`,
      files,
    };
  }

  function exportCsvTelemetryOnly(cfg, telemetryHistory) {
    const csv = buildTelemetryCsv(telemetryHistory);
    const fn = `telemetri_margonda_siliwangi_${cfg.scenario}_${cfg.year}.csv`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    triggerDownload(blob, fn);
    return { fileName: fn, sizeBytes: blob.size };
  }

  function exportCsvBundleZip(cfg, telemetryHistory) {
    const pkg = buildCsvFiles(cfg, telemetryHistory);
    const blob = buildZipBlob(pkg.files);
    triggerDownload(blob, pkg.zipName);
    return { zipName: pkg.zipName, fileCount: pkg.files.length, sizeBytes: blob.size };
  }

  function exportZipPackage(cfg) {
    const pkg = buildPackageFiles(cfg, null);
    const blob = buildZipBlob(pkg.files);
    triggerDownload(blob, pkg.zipName);
    return { zipName: pkg.zipName, fileCount: pkg.files.length, sizeBytes: blob.size };
  }

  function exportCombinedZip(cfg, telemetryHistory) {
    const pkg = buildPackageFiles(cfg, telemetryHistory || []);
    const blob = buildZipBlob(pkg.files);
    triggerDownload(blob, pkg.zipName);
    return { zipName: pkg.zipName, fileCount: pkg.files.length, sizeBytes: blob.size };
  }

  function exportSelectedFormat(cfg, telemetryHistory) {
    const fmt = getSelectedDownloadFormat();
    if (fmt === "csv") return { format: "csv", ...exportCsvBundleZip(cfg, telemetryHistory) };
    if (fmt === "vissim") return { format: "vissim", ...exportZipPackage(cfg) };
    return { format: "both", ...exportCombinedZip(cfg, telemetryHistory) };
  }

  function exportInpxOnly(cfg) {
    const inpxName = `simpang_margonda_siliwangi_${cfg.scenario}_${cfg.year}.inpx`;
    const blob = new Blob([buildInpxXml(cfg)], { type: "application/xml;charset=utf-8;" });
    triggerDownload(blob, inpxName);
    return inpxName;
  }

  window.SIM3D.VissimExporter = {
    openDialog,
    updateDownloadDialogPreview,
    getSelectedDownloadFormat,
    buildInpxXml,
    buildTelemetryCsv,
    buildSsotSummaryCsv,
    buildCsvFiles,
    buildPackageFiles,
    buildZipBlob,
    exportCsvTelemetryOnly,
    exportCsvBundleZip,
    exportZipPackage,
    exportCombinedZip,
    exportSelectedFormat,
    exportInpxOnly,
  };
})();
