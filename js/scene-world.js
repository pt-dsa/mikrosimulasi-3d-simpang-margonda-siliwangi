/* ==========================================================================
   js/scene-world.js - KAJIAN_1 (Simpang Jl. Margonda Raya - Jl. Siliwangi)
   REVISI V2: 1:1 IDENTIK GOOGLE MAPS SATELIT & STREET VIEW (5 SKENARIO ALT 0-4)
   - Citra Satelit 1:1 UTM EPSG:32748 (Esri World Imagery Z19, toggleable)
   - Poligon Aspal Menyatu (Shapely unary_union) - ZERO celah & ZERO YBJ palsu!
   - Pulau Segitiga Tugu Jam Margonda + Menara 4-Pilar Berongga + Free Left Slip
   - RHK Merah Non-Mirrored (100% terbaca) + 5 Zebra Cross Steril (0 di median)
   - Underpass Dewi Sartika (Aspal 2-Lajur Gelap + 18 Kisi Beton Melengkung SW
     + Parapet + Chevron Gore + Zebra INTERAKSI SPACE + Zipper Taper 60m)
   - Taman Ra. Tribhuana Linear + Kali Baru Barat & Bendung 1 + Rel Ganda KRL
   - Alt 4 Flyover Utara-Selatan 550m 4/2-T (+6.8m) sebagai pembanding >2036
   ========================================================================== */
(() => {
  "use strict";

  window.SIM3D = window.SIM3D || {};

  function pt(dx, dy, y = 0) {
    return new THREE.Vector3(dx, y, -dy);
  }

  function rotYFromTangent(dirX, dirZ) {
    return Math.atan2(-dirZ, dirX);
  }

  function makeReadablePlaneRotZ(dirX, dirZ) {
    // Normalizes plane rotationZ (after rotation.x = -PI/2) so text is NEVER upside-down from North-Up view!
    let a = Math.atan2(-dirZ, dirX);
    while (a > Math.PI * 0.5) a -= Math.PI;
    while (a <= -Math.PI * 0.5) a += Math.PI;
    return a;
  }

  /* ------------------------------------------------------------------------
     Procedural High-Fidelity Surface & Landmark Textures
     ------------------------------------------------------------------------ */
  function makeAsphaltSeamlessTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 512;
    cvs.height = 512;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "#363c44";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 42 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
      ctx.fillRect(x, y, 2, 2);
    }
    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function makeMultiLaneOneWayTexture(numLanes = 2) {
    const cvs = document.createElement("canvas");
    cvs.width = 512;
    cvs.height = 512;
    const ctx = cvs.getContext("2d");

    ctx.fillStyle = "#363c44";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5200; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 42 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
      ctx.fillRect(x, y, 2, 2);
    }

    const usableW = 480;
    const laneW = usableW / numLanes;

    ctx.fillStyle = "rgba(15, 20, 28, 0.22)";
    for (let l = 0; l < numLanes; l++) {
      const cx = 16 + (l + 0.5) * laneW;
      ctx.fillRect(cx - laneW * 0.24, 0, laneW * 0.14, 512);
      ctx.fillRect(cx + laneW * 0.1, 0, laneW * 0.14, 512);
    }

    ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
    ctx.fillRect(10, 0, 9, 512);
    ctx.fillRect(493, 0, 9, 512);

    ctx.fillStyle = "rgba(248, 250, 252, 0.88)";
    for (let l = 1; l < numLanes; l++) {
      const lx = 16 + l * laneW - 4;
      for (let y = 18; y < 512; y += 116) ctx.fillRect(lx, y, 8, 56);
    }

    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function makeFlyover4LaneTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 512;
    cvs.height = 512;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "#363c44";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3200; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 44 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Double yellow median line down center
    ctx.fillStyle = "#facc15";
    ctx.fillRect(247, 0, 6, 512);
    ctx.fillRect(259, 0, 6, 512);
    // White edge lines
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(14, 0, 8, 512);
    ctx.fillRect(490, 0, 8, 512);
    // Crisp 3.2m-scale dashed lane splits for 2+2 lanes
    for (const lx of [130, 382]) {
      for (let y = 24; y < 512; y += 256) ctx.fillRect(lx - 3, y, 6, 114);
    }
    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function makeRhkRedTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 512;
    cvs.height = 256;
    const ctx = cvs.getContext("2d");
    // Crisp Dishub Indonesia Red RHK Box with solid white front/rear stop bars
    ctx.fillStyle = "#b91c1c";
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 498, 242);
    // Extra thick white front stop line (top edge = downstream toward zebra) & rear car stop line (bottom edge)
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 512, 22);
    ctx.fillRect(0, 236, 512, 20);
    // Crisp motorcycle pictogram + RHK MOTOR text
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.font = "900 58px Calibri, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("RHK MOTOR", 256, 134);
    const tex = new THREE.CanvasTexture(cvs);
    tex.anisotropy = 8;
    return tex;
  }

  function makeSignTexture(bgHex, textHex, title, subtitle = "") {
    const cvs = document.createElement("canvas");
    cvs.width = 512;
    cvs.height = 128;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = textHex;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 38px Calibri, Segoe UI, sans-serif";
    ctx.fillText(title, 256, subtitle ? 46 : 64);
    if (subtitle) {
      ctx.font = "700 22px Calibri, Segoe UI, sans-serif";
      ctx.fillText(subtitle, 256, 94);
    }
    return new THREE.CanvasTexture(cvs);
  }

  // 3x2 Atlas Texture for PM 34/2014 Pavement Lane Arrows (1 Single Draw Call!)
  // Canvas +X = Forward along road; Canvas -Y (top) = Left of travel; Canvas +Y (bottom) = Right of travel
  function makeArrowAtlasTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 768;
    cvs.height = 512;
    const ctx = cvs.getContext("2d");
    ctx.clearRect(0, 0, 768, 512);

    function drawArrowTile(col, row, drawFn) {
      ctx.save();
      ctx.translate(col * 256, row * 256);
      ctx.fillStyle = "rgba(241, 245, 249, 0.94)";
      ctx.strokeStyle = "rgba(241, 245, 249, 0.94)";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      drawFn(ctx);
      ctx.restore();
    }

    const head = (c, tipX, tipY, ang, sz = 36) => {
      c.beginPath();
      c.moveTo(tipX, tipY);
      c.lineTo(tipX - Math.cos(ang - 0.52) * sz, tipY - Math.sin(ang - 0.52) * sz);
      c.lineTo(tipX - Math.cos(ang + 0.52) * sz, tipY - Math.sin(ang + 0.52) * sz);
      c.closePath();
      c.fill();
    };

    // Tile 0 (0,0): Straight
    drawArrowTile(0, 0, (c) => {
      c.lineWidth = 22;
      c.beginPath(); c.moveTo(32, 128); c.lineTo(204, 128); c.stroke();
      head(c, 228, 128, 0, 44);
    });
    // Tile 1 (1,0): Left turn (toward -Y canvas = Left of LHT road)
    drawArrowTile(1, 0, (c) => {
      c.lineWidth = 22;
      c.beginPath(); c.moveTo(34, 164); c.lineTo(118, 164); c.quadraticCurveTo(158, 164, 158, 118); c.lineTo(158, 56); c.stroke();
      head(c, 158, 30, -Math.PI / 2, 42);
    });
    // Tile 2 (2,0): Right turn (toward +Y canvas = Right of LHT road)
    drawArrowTile(2, 0, (c) => {
      c.lineWidth = 22;
      c.beginPath(); c.moveTo(34, 92); c.lineTo(118, 92); c.quadraticCurveTo(158, 92, 158, 138); c.lineTo(158, 200); c.stroke();
      head(c, 158, 226, Math.PI / 2, 42);
    });
    // Tile 3 (0,1): Straight + Right
    drawArrowTile(0, 1, (c) => {
      c.lineWidth = 20;
      c.beginPath(); c.moveTo(28, 108); c.lineTo(202, 108); c.stroke();
      head(c, 226, 108, 0, 38);
      c.beginPath(); c.moveTo(86, 108); c.quadraticCurveTo(142, 108, 142, 160); c.lineTo(142, 202); c.stroke();
      head(c, 142, 226, Math.PI / 2, 36);
    });
    // Tile 4 (1,1): Straight + Left
    drawArrowTile(1, 1, (c) => {
      c.lineWidth = 20;
      c.beginPath(); c.moveTo(28, 148); c.lineTo(202, 148); c.stroke();
      head(c, 226, 148, 0, 38);
      c.beginPath(); c.moveTo(86, 148); c.quadraticCurveTo(142, 148, 142, 96); c.lineTo(142, 54); c.stroke();
      head(c, 142, 30, -Math.PI / 2, 36);
    });
    // Tile 5 (2,1): Merge Right (taper cue)
    drawArrowTile(2, 1, (c) => {
      c.lineWidth = 22;
      c.beginPath(); c.moveTo(32, 72); c.quadraticCurveTo(116, 76, 198, 182); c.stroke();
      head(c, 218, 206, 0.72, 42);
    });

    const tex = new THREE.CanvasTexture(cvs);
    tex.anisotropy = 4;
    return tex;
  }

  function buildPavementArrowsMesh(specs) {
    if (!specs.length) return null;
    const pos = [];
    const norm = [];
    const uvs = [];
    const idx = [];
    let vOff = 0;

    for (const sp of specs) {
      const smp = sp.helper.sampleAtS(Math.max(2, Math.min(sp.helper.totalLen - 2, sp.s)));
      const fwdX = smp.dir.x;
      const fwdZ = smp.dir.z;
      const leftX = fwdZ;
      const leftZ = -fwdX;
      const cx = smp.pos.x + leftX * (sp.lat || 0);
      const cz = smp.pos.z + leftZ * (sp.lat || 0);
      const y = sp.y || 0.081;
      const hw = (sp.len || 4.8) * 0.5;
      const hh = (sp.wid || 2.1) * 0.5;

      // Quad: Canvas +X -> fwd, Canvas -Y (top, v1) -> +left, Canvas +Y (bot, v0) -> -left
      const p00 = [cx - fwdX * hw - leftX * hh, y, cz - fwdZ * hw - leftZ * hh]; // bot-left (u0, v0)
      const p10 = [cx + fwdX * hw - leftX * hh, y, cz + fwdZ * hw - leftZ * hh]; // bot-right (u1, v0)
      const p11 = [cx + fwdX * hw + leftX * hh, y, cz + fwdZ * hw + leftZ * hh]; // top-right (u1, v1)
      const p01 = [cx - fwdX * hw + leftX * hh, y, cz - fwdZ * hw + leftZ * hh]; // top-left (u0, v1)

      pos.push(...p00, ...p10, ...p11, ...p01);
      for (let n = 0; n < 4; n++) norm.push(0, 1, 0);

      const tile = sp.tile || 0;
      const col = tile % 3;
      const row = Math.floor(tile / 3);
      const u0 = col / 3 + 0.008;
      const u1 = (col + 1) / 3 - 0.008;
      const v1 = 1 - row / 2 - 0.01;
      const v0 = 1 - (row + 1) / 2 + 0.01;
      uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
      idx.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
      vOff += 4;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({
      map: makeArrowAtlasTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    return mesh;
  }

  // 2x2 Atlas Texture for 4 Green 3D RPPJ Overhead Gantries (1 Single Draw Call!)
  function makeRppjAtlasTexture(entries) {
    const cvs = document.createElement("canvas");
    cvs.width = 2048;
    cvs.height = 1024;
    const ctx = cvs.getContext("2d");
    entries.slice(0, 4).forEach((ent, i) => {
      const ox = (i % 2) * 1024;
      const oy = Math.floor(i / 2) * 512;
      ctx.save();
      ctx.translate(ox, oy);
      // High-contrast Indonesian RPPJ green (PM 13/2014)
      ctx.fillStyle = "#046c4e";
      ctx.fillRect(0, 0, 1024, 512);
      // Outer dark rim + crisp double white border
      ctx.strokeStyle = "#022c22";
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 1014, 502);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 14;
      ctx.strokeRect(24, 24, 976, 464);

      function drawRow(lineText, subText, yMain, ySub, subColor) {
        const parts = String(lineText || "").trim().split(/\s+/);
        const arrowSym = parts[0] || "↑";
        const roadTxt = parts.slice(1).join(" ");
        // High-contrast arrow pill
        ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
        ctx.fillRect(54, yMain - 46, 92, 92);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
        ctx.lineWidth = 4;
        ctx.strokeRect(54, yMain - 46, 92, 92);
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "900 62px Segoe UI, Calibri, Arial, sans-serif";
        ctx.fillText(arrowSym, 100, yMain + 2);

        ctx.textAlign = "left";
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 56px Segoe UI, Calibri, Arial, sans-serif";
        ctx.fillText(roadTxt, 168, yMain - 6);

        ctx.fillStyle = subColor;
        ctx.font = "700 36px Segoe UI, Calibri, Arial, sans-serif";
        ctx.fillText(subText || "", 168, ySub);
      }

      drawRow(ent.line1, ent.sub1, 132, 198, "#d1fae5");

      // Crisp horizontal divider
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(52, 256);
      ctx.lineTo(972, 256);
      ctx.stroke();

      drawRow(ent.line2, ent.sub2, 344, 412, "#fde68a");
      ctx.restore();
    });
    const tex = new THREE.CanvasTexture(cvs);
    tex.anisotropy = 16;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  function makeWaterRippleTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 256;
    cvs.height = 256;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "#0369a1";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 48; i++) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      const r = 10 + (i % 4) * 8;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(186,230,253,0.45)" : "rgba(56,189,248,0.38)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    return tex;
  }

  function makeClockFaceTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 256;
    cvs.height = 256;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = "#0f172a";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.lineWidth = i % 3 === 0 ? 7 : 3;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
      ctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
      ctx.stroke();
    }
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128, 52); ctx.stroke();
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(168, 186); ctx.stroke();
    return new THREE.CanvasTexture(cvs);
  }

  function makeDepokEmblemTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 256;
    cvs.height = 256;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "#1d4ed8";
    ctx.beginPath(); ctx.arc(128, 128, 105, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(128, 128, 72, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1d4ed8";
    ctx.font = "900 32px Calibri, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DEPOK", 128, 128);
    return new THREE.CanvasTexture(cvs);
  }

  /* ------------------------------------------------------------------------
     Polyline, Unified Shape Polygon & Ribbon Helpers
     ------------------------------------------------------------------------ */
  function buildPolylineHelper(coords2D, yFn = () => 0.08) {
    const pts2 = coords2D.map(([dx, dy]) => pt(dx, dy, 0.08));
    const curve = new THREE.CatmullRomCurve3(pts2, false, "centripetal", 0.35);
    const approx = Math.max(1, curve.getLength());
    const steps = Math.max(24, Math.round(approx / 2.2));
    const samples = curve.getPoints(steps);
    const cum = [0];
    for (let i = 1; i < samples.length; i++) {
      cum.push(cum[i - 1] + samples[i].distanceTo(samples[i - 1]));
    }
    const totalLen = cum[cum.length - 1];
    for (let i = 0; i < samples.length; i++) {
      const frac = totalLen > 0 ? cum[i] / totalLen : 0;
      samples[i].y = yFn(frac, cum[i], totalLen);
    }

    function sampleAtS(s) {
      const cl = Math.max(0, Math.min(totalLen, s));
      let lo = 0, hi = cum.length - 2;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (cum[mid] <= cl) lo = mid;
        else hi = mid - 1;
      }
      const seg = Math.max(0.001, cum[lo + 1] - cum[lo]);
      const t = (cl - cum[lo]) / seg;
      const pos = new THREE.Vector3().lerpVectors(samples[lo], samples[lo + 1], t);
      const dir = new THREE.Vector3().subVectors(samples[lo + 1], samples[lo]).normalize();
      return { pos, dir };
    }

    function closestS(dx, dy) {
      const target = pt(dx, dy, 0.08);
      let bestS = 0, bestD = 1e9;
      for (let s = 0; s <= totalLen; s += 1.5) {
        const p = sampleAtS(s).pos;
        const d = Math.hypot(p.x - target.x, p.z - target.z);
        if (d < bestD) { bestD = d; bestS = s; }
      }
      return bestS;
    }

    return { samples, cum, totalLen, sampleAtS, closestS };
  }

  function createUnifiedPolygonMesh(polyDict, yHeight, mat, uvScale = 0.055) {
    if (!polyDict || !polyDict.ext || polyDict.ext.length < 3) return null;
    const shape = new THREE.Shape();
    polyDict.ext.forEach(([x, y], i) => {
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();

    (polyDict.holes || []).forEach((hPts) => {
      if (hPts.length >= 3) {
        const path = new THREE.Path();
        hPts.forEach(([x, y], i) => {
          if (i === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
        });
        path.closePath();
        shape.holes.push(path);
      }
    });

    const geo = new THREE.ShapeGeometry(shape, 1);
    // Normalize world-scale UVs so asphalt grain tiles uniformly without stretching!
    const posAttr = geo.attributes.position;
    const uvs = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvs[i * 2] = posAttr.getX(i) * uvScale;
      uvs[i * 2 + 1] = posAttr.getY(i) * uvScale;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    // rotateX(-PI/2) maps Shape (x, y, 0) -> World (x, 0, -y), matching pt(dx, dy) 100%!
    geo.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = yHeight;
    mesh.receiveShadow = true;
    return mesh;
  }

  function createTexturedRibbon3D(helper, width, texture, repeatPerMeter = 0.06, yOffset = 0) {
    const pts = helper.samples;
    if (!pts || pts.length < 2) return new THREE.Group();
    const positions = [];
    const uvs = [];
    const indices = [];
    let dist = 0;

    for (let i = 0; i < pts.length; i++) {
      if (i > 0) dist += pts[i].distanceTo(pts[i - 1]);
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(pts.length - 1, i + 1)];
      const dir = new THREE.Vector3().subVectors(pNext, pPrev);
      dir.y = 0;
      if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
      dir.normalize();
      const leftVec = new THREE.Vector3(dir.z, 0, -dir.x).multiplyScalar(width * 0.5);
      const l = pts[i].clone().add(leftVec);
      const r = pts[i].clone().sub(leftVec);
      positions.push(l.x, l.y + yOffset, l.z, r.x, r.y + yOffset, r.z);
      uvs.push(0, dist * repeatPerMeter, 1, dist * repeatPerMeter);
      if (i < pts.length - 1) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const texClone = texture.clone();
    texClone.needsUpdate = true;
    const mat = new THREE.MeshLambertMaterial({
      map: texClone,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  function makeQueueCorridorTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 128;
    cvs.height = 128;
    const ctx = cvs.getContext("2d");
    ctx.clearRect(0, 0, 128, 128);
    // Lateral soft edge fade (0 at road edges, rich core inside lanes)
    const latGrad = ctx.createLinearGradient(0, 0, 128, 0);
    latGrad.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
    latGrad.addColorStop(0.16, "rgba(255, 255, 255, 0.78)");
    latGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.92)");
    latGrad.addColorStop(0.84, "rgba(255, 255, 255, 0.78)");
    latGrad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = latGrad;
    ctx.fillRect(0, 0, 128, 128);
    // Subtle directional chevron cue pointing toward stop line (-V / bottom)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const cy of [34, 98]) {
      ctx.beginPath();
      ctx.moveTo(36, cy - 14);
      ctx.lineTo(64, cy + 8);
      ctx.lineTo(92, cy - 14);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function makeSoftRadialHeatTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 256;
    cvs.height = 256;
    const ctx = cvs.getContext("2d");
    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
    grad.addColorStop(0.0, "rgba(255, 255, 255, 0.92)");
    grad.addColorStop(0.38, "rgba(255, 255, 255, 0.56)");
    grad.addColorStop(0.72, "rgba(255, 255, 255, 0.18)");
    grad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(cvs);
  }

  function buildQueueCorridorMesh(ptsHeadToTail, widthM, yHeight, tex, usePointY = false) {
    if (!ptsHeadToTail || ptsHeadToTail.length < 2) return null;
    const curve = new THREE.CatmullRomCurve3(ptsHeadToTail, false, "centripetal", 0.35);
    const totalLen = Math.max(4, curve.getLength());
    const segCount = Math.max(12, Math.round(totalLen / 3.5));
    const samples = curve.getPoints(segCount);

    const pos = [];
    const uvs = [];
    const idx = [];
    let dist = 0;

    for (let i = 0; i < samples.length; i++) {
      if (i > 0) dist += samples[i].distanceTo(samples[i - 1]);
      const p0 = samples[Math.max(0, i - 1)];
      const p1 = samples[Math.min(samples.length - 1, i + 1)];
      const d = new THREE.Vector3().subVectors(p1, p0);
      d.y = 0;
      if (d.lengthSq() < 1e-6) d.set(1, 0, 0);
      d.normalize();
      const perp = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(widthM * 0.5);
      const l = samples[i].clone().add(perp);
      const r = samples[i].clone().sub(perp);
      const vy = usePointY ? (samples[i].y + yHeight) : yHeight;
      pos.push(l.x, vy, l.z, r.x, vy, r.z);
      uvs.push(0, dist * 0.09, 1, dist * 0.09);
      if (i < samples.length - 1) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0x10b981,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2.5,
      polygonOffsetUnits: -5,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 5;
    mesh.userData = { totalLen, segCount };
    return mesh;
  }

  function makePjuPoolTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 128;
    cvs.height = 128;
    const ctx = cvs.getContext("2d");
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0.0, "rgba(255, 245, 200, 0.92)");
    grad.addColorStop(0.32, "rgba(254, 224, 138, 0.52)");
    grad.addColorStop(0.68, "rgba(251, 191, 36, 0.16)");
    grad.addColorStop(1.0, "rgba(251, 191, 36, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cvs);
  }

  function makePjuConeTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 64;
    cvs.height = 128;
    const ctx = cvs.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, "rgba(255, 248, 210, 0.65)");
    grad.addColorStop(0.35, "rgba(254, 228, 150, 0.24)");
    grad.addColorStop(0.85, "rgba(251, 191, 36, 0.06)");
    grad.addColorStop(1.0, "rgba(251, 191, 36, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
    return new THREE.CanvasTexture(cvs);
  }

  const UNIT_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
  const UNIT_PLANE_GEO = new THREE.PlaneGeometry(1, 1);
  UNIT_PLANE_GEO.rotateX(-Math.PI / 2);

  function mergeStaticPartsToMesh(parts, roughness = 0.72, metalness = 0.08) {
    const pos = [];
    const norm = [];
    const col = [];
    const c = new THREE.Color();
    const vPos = new THREE.Vector3();
    const vNorm = new THREE.Vector3();
    const m4 = new THREE.Matrix4();
    const nMat = new THREE.Matrix3();
    const q = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const tPos = new THREE.Vector3();
    const tScale = new THREE.Vector3();

    for (let pIdx = 0; pIdx < parts.length; pIdx++) {
      const p = parts[pIdx];
      const src = p.geo.index ? p.geo.toNonIndexed() : p.geo;
      const pAttr = src.attributes.position;
      const nAttr = src.attributes.normal;
      c.setHex(p.color);
      tPos.set(p.x || 0, p.y || 0, p.z || 0);
      euler.set(p.rx || 0, p.ry || 0, p.rz || 0, "YXZ");
      q.setFromEuler(euler);
      tScale.set(p.sx || 1, p.sy || 1, p.sz || 1);
      m4.compose(tPos, q, tScale);
      if (p.parentMatrix) m4.premultiply(p.parentMatrix);
      nMat.getNormalMatrix(m4);

      for (let i = 0; i < pAttr.count; i++) {
        vPos.fromBufferAttribute(pAttr, i).applyMatrix4(m4);
        pos.push(vPos.x, vPos.y, vPos.z);
        if (nAttr) {
          vNorm.fromBufferAttribute(nAttr, i).applyMatrix3(nMat).normalize();
          norm.push(vNorm.x, vNorm.y, vNorm.z);
        } else {
          norm.push(0, 1, 0);
        }
        col.push(c.r, c.g, c.b);
      }
      if (src !== p.geo) src.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function pushExtrudedWallMatrices(bucket, helper, lateralOffsetLeft, wallThickness, topYOrFn, bottomYFn) {
    const pts = helper.samples;
    if (!pts || pts.length < 2) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const d = new THREE.Vector3().subVectors(p1, p0);
      const horizLen = Math.hypot(d.x, d.z);
      if (horizLen < 0.1) continue;
      const dir = new THREE.Vector3(d.x, 0, d.z).normalize();
      const leftVec = new THREE.Vector3(dir.z, 0, -dir.x);
      const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5).addScaledVector(leftVec, lateralOffsetLeft);
      const midY = (p0.y + p1.y) * 0.5;
      const topY = typeof topYOrFn === "function" ? topYOrFn(midY) : topYOrFn;
      const botY = bottomYFn(midY);
      const h = Math.max(0.28, topY - botY);
      dummy.position.set(mid.x, botY + h * 0.5, mid.z);
      dummy.rotation.set(0, rotYFromTangent(dir.x, dir.z), 0);
      dummy.scale.set(horizLen + 0.14, h, wallThickness);
      dummy.updateMatrix();
      bucket.push(dummy.matrix.clone());
    }
  }

  function flushBoxBucket(parent, matrices, mat, castShadow = true) {
    if (!matrices.length) return null;
    const inst = new THREE.InstancedMesh(UNIT_BOX_GEO, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    parent.add(inst);
    return inst;
  }

  function createExtrudedWallAlongHelper(helper, lateralOffsetLeft, wallThickness, topYOrFn, bottomYFn, mat) {
    const matrices = [];
    pushExtrudedWallMatrices(matrices, helper, lateralOffsetLeft, wallThickness, topYOrFn, bottomYFn);
    if (!matrices.length) return new THREE.Group();
    const inst = new THREE.InstancedMesh(UNIT_BOX_GEO, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    return inst;
  }

  function createPlaneWithCutout(width, height, holePolyLocal, mat, uvExtent = null) {
    const hw = width * 0.5;
    const hh = height * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, -hh);
    shape.lineTo(hw, -hh);
    shape.lineTo(hw, hh);
    shape.lineTo(-hw, hh);
    shape.closePath();

    if (Array.isArray(holePolyLocal) && holePolyLocal.length >= 3) {
      const hole = new THREE.Path();
      holePolyLocal.forEach(([x, y], i) => {
        if (i === 0) hole.moveTo(x, y);
        else hole.lineTo(x, y);
      });
      hole.closePath();
      shape.holes.push(hole);
    }

    const geo = new THREE.ShapeGeometry(shape, 1);
    const posAttr = geo.attributes.position;
    const uvs = new Float32Array(posAttr.count * 2);
    const spanX = uvExtent ? uvExtent * 2 : width;
    const spanY = uvExtent ? uvExtent * 2 : height;
    const offX = uvExtent ? uvExtent : hw;
    const offY = uvExtent ? uvExtent : hh;
    for (let i = 0; i < posAttr.count; i++) {
      uvs[i * 2] = (posAttr.getX(i) + offX) / spanX;
      uvs[i * 2 + 1] = (posAttr.getY(i) + offY) / spanY;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  function createSolidRibbon(coords2D, width, y, mat) {
    if (!coords2D || coords2D.length < 2) return null;
    // Deduplicate near-identical consecutive vertices to guarantee ZERO folded/out-of-bounds triangles!
    const rawPts = coords2D.map(([dx, dy]) => pt(dx, dy, y));
    const pts = [rawPts[0]];
    for (let i = 1; i < rawPts.length; i++) {
      if (rawPts[i].distanceTo(pts[pts.length - 1]) > 0.18) {
        pts.push(rawPts[i]);
      }
    }
    if (pts.length < 2) return null;

    const pos = [];
    const idx = [];
    for (let i = 0; i < pts.length; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[Math.min(pts.length - 1, i + 1)];
      const d = new THREE.Vector3().subVectors(p1, p0);
      d.y = 0;
      if (d.lengthSq() < 1e-6) {
        d.set(1, 0, 0);
      } else {
        d.normalize();
      }
      const perp = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(width * 0.5);
      const l = pts[i].clone().add(perp);
      const r = pts[i].clone().sub(perp);
      pos.push(l.x, l.y, l.z, r.x, r.y, r.z);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const b = i * 2;
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  function addDashedLineAlongHelper(groupOrBucket, helper, sStart, sEnd, lateralLeft, dashLen, gapLen, width, y, mat) {
    const useBucket = Array.isArray(groupOrBucket);
    for (let s = sStart; s < sEnd - dashLen * 0.5; s += dashLen + gapLen) {
      const smp = helper.sampleAtS(s + dashLen * 0.5);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const p = smp.pos.clone().addScaledVector(leftV, lateralLeft);
      const rotY = rotYFromTangent(smp.dir.x, smp.dir.z);
      if (useBucket) {
        groupOrBucket.push({ x: p.x, y, z: p.z, rotY, sx: dashLen, sz: width });
      } else {
        const seg = new THREE.Mesh(new THREE.PlaneGeometry(dashLen, width), mat);
        seg.rotation.x = -Math.PI / 2;
        seg.rotation.z = rotY;
        seg.position.set(p.x, y, p.z);
        groupOrBucket.add(seg);
      }
    }
  }

  function flushPlaneBucket(sceneOrGroup, bucket, mat) {
    if (!bucket.length) return null;
    const inst = new THREE.InstancedMesh(UNIT_PLANE_GEO, mat, bucket.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < bucket.length; i++) {
      const b = bucket[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.sx, 1, b.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    sceneOrGroup.add(inst);
    return inst;
  }

  function addVariableDashedLine(bucket, helper, sStart, sEnd, latFn, dashLen, gapLen, width, y) {
    const span = Math.max(1, sEnd - sStart);
    for (let s = sStart; s < sEnd - dashLen * 0.5; s += dashLen + gapLen) {
      const sMid = s + dashLen * 0.5;
      const frac = Math.max(0, Math.min(1, (sMid - sStart) / span));
      const smp = helper.sampleAtS(Math.max(0, Math.min(helper.totalLen, sMid)));
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const lat = typeof latFn === "function" ? latFn(frac, sMid) : Number(latFn || 0);
      const p = smp.pos.clone().addScaledVector(leftV, lat);
      bucket.push({ x: p.x, y, z: p.z, rotY: rotYFromTangent(smp.dir.x, smp.dir.z), sx: dashLen, sz: width });
    }
  }

  function addVariableSolidLine(group, helper, sStart, sEnd, latFn, width, y, mat) {
    const coords = [];
    const span = Math.max(1, sEnd - sStart);
    for (let s = sStart; s <= sEnd; s += 4.0) {
      const frac = Math.max(0, Math.min(1, (s - sStart) / span));
      const smp = helper.sampleAtS(Math.max(0, Math.min(helper.totalLen, s)));
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const lat = typeof latFn === "function" ? latFn(frac, s) : Number(latFn || 0);
      const p = smp.pos.clone().addScaledVector(leftV, lat);
      coords.push([p.x, -p.z]);
    }
    const smpEnd = helper.sampleAtS(Math.max(0, Math.min(helper.totalLen, sEnd)));
    const leftEnd = new THREE.Vector3(smpEnd.dir.z, 0, -smpEnd.dir.x);
    const latEnd = typeof latFn === "function" ? latFn(1, sEnd) : Number(latFn || 0);
    const pEnd = smpEnd.pos.clone().addScaledVector(leftEnd, latEnd);
    coords.push([pEnd.x, -pEnd.z]);
    const mesh = createSolidRibbon(coords, width, y, mat);
    if (mesh) {
      mesh.renderOrder = 2;
      group.add(mesh);
    }
  }

  function addSolidLineAlongHelper(group, helper, sStart, sEnd, lateralLeft, width, y, mat) {
    addVariableSolidLine(group, helper, sStart, sEnd, () => lateralLeft, width, y, mat);
  }

  /* ------------------------------------------------------------------------
     Build Complete 1:1 Google Maps Satellite + OSM 3D Corridor (Alt 0-4)
     ------------------------------------------------------------------------ */
  function buildWorld(scene, geomData) {
    const mr = geomData?.main_roads || {};
    const juncXY = geomData?.junction_center || [5.0, -5.5];
    const mergeXY = geomData?.merge_nose || [109.83, 178.96];
    const portalExitXY = geomData?.portal_exit || [-51.54, -39.17];
    const portalEntryXY = geomData?.portal_entry || [-206.0, -69.3];
    const satExtent = Number(geomData?.satellite_extent_m || 520.0);

    const helpers = {
      margondaNB: buildPolylineHelper(mr.margonda_nb || [[0.7, -2.2], mergeXY, [269, 420]], () => 0.072),
      margondaSB: buildPolylineHelper(mr.margonda_sb || [[280, 413], [24.7, 13.3], [9.3, -8.8]], () => 0.072),
      margondaBKi: buildPolylineHelper(mr.margonda_bki || [[24.7, 13.3], [34.4, -12.6]], () => 0.072),
      kartiniNB: buildPolylineHelper(mr.kartini_nb || [[-82, -460], [-87.5, -93.2], [0.7, -2.2]], () => 0.072),
      kartiniSB: buildPolylineHelper(mr.kartini_sb || [[9.3, -8.8], [-11.2, -32.2], [-70, -460]], () => 0.072),
      siliwangiMouthEB: buildPolylineHelper(mr.siliwangi_mouth_eb || [[34.4, -12.6], [64.0, -20.9]], () => 0.072),
      siliwangiMouthWB: buildPolylineHelper(mr.siliwangi_mouth_wb || [[64.0, -20.9], [34.4, -20.7], [9.3, -8.8], [0.7, -2.2]], () => 0.072),
      siliwangiBKi: buildPolylineHelper(mr.siliwangi_bki || [[34.4, -20.7], [-11.2, -32.2]], () => 0.072),
      siliwangiEast: buildPolylineHelper(mr.siliwangi_east || [[64.0, -20.9], [460, -80]], () => 0.072),
      upSurfaceW: buildPolylineHelper(mr.underpass_surface_w || [[-460, -48], [-206, -69.3]], () => 0.072),
      upTunnel: buildPolylineHelper(mr.underpass_tunnel || [[-206, -69.3], [-51.54, -39.17]], () => -1.8),
      // Smooth realistic vertical climb from Underpass portal (-2.2m) up to grade (0.075m) before INTERAKSI SPACE zebra!
      upRamp: buildPolylineHelper(
        mr.underpass_ramp || [[-51.54, -39.17], [-19.3, 0.3], [21.0, 57.2], [63.8, 123.1], [109.83, 178.96]],
        (frac) => {
          if (frac >= 0.72) return 0.074;
          const u = frac / 0.72;
          return -1.45 * (1 - u) * (1 - u) + 0.074;
        }
      ),
      krlSB: buildPolylineHelper(geomData?.railway_tracks?.krl_sb || [[53.7, 468], [-209.9, -212.5], [-266.7, -422]], () => 0.28),
      krlNB: buildPolylineHelper(geomData?.railway_tracks?.krl_nb || [[-243.6, -436], [-175.0, -117.7], [59.3, 468]], () => 0.28),
    };

    const sMergeOnMargondaNB = helpers.margondaNB.closestS(mergeXY[0], mergeXY[1]);
    const FO_NORTH_RAMP_S = 278;
    const FO_SOUTH_RAMP_S = 278;

    // Exact Road Median Helpers (shared 1:1 between surface concrete/turf medians AND Alt 4 Flyover centerline!)
    const margMedianPts = [];
    for (let s = 30; s < helpers.margondaNB.totalLen - 8; s += 12) {
      const snb = helpers.margondaNB.sampleAtS(s);
      const rightOfNB = new THREE.Vector3(-snb.dir.z, 0, snb.dir.x);
      const midPt = snb.pos.clone().addScaledVector(rightOfNB, s < sMergeOnMargondaNB ? 5.2 : 6.0);
      margMedianPts.push([midPt.x, -midPt.z]);
    }
    const margMedianH = buildPolylineHelper(margMedianPts, () => 0.08);
    helpers.margMedian = margMedianH;

    const kartMedianPts = [];
    for (let s = 32; s < helpers.kartiniSB.totalLen - 8; s += 10) {
      const sk = helpers.kartiniSB.sampleAtS(s);
      const rightOfSB = new THREE.Vector3(-sk.dir.z, 0, sk.dir.x);
      const mp = sk.pos.clone().addScaledVector(rightOfSB, 4.65);
      kartMedianPts.push([mp.x, -mp.z]);
    }
    const kartMedianH = buildPolylineHelper(kartMedianPts, () => 0.08);
    helpers.kartMedian = kartMedianH;

    // Build Flyover 550m 4/2-T Centerline Helper strictly COAXIAL with Margonda & Kartini medians!
    const foCoords = [];
    for (let s = FO_NORTH_RAMP_S; s >= 30; s -= 16) {
      const snb = helpers.margondaNB.sampleAtS(Math.min(helpers.margondaNB.totalLen, s));
      const rightOfNB = new THREE.Vector3(-snb.dir.z, 0, snb.dir.x);
      const mp = snb.pos.clone().addScaledVector(rightOfNB, s < sMergeOnMargondaNB ? 5.2 : 6.0);
      foCoords.push([mp.x, -mp.z]);
    }
    foCoords.push([juncXY[0] - 0.8, juncXY[1] + 0.4]);
    for (let s = 32; s <= FO_SOUTH_RAMP_S; s += 16) {
      const sk = helpers.kartiniSB.sampleAtS(Math.min(helpers.kartiniSB.totalLen, s));
      const rightOfSB = new THREE.Vector3(-sk.dir.z, 0, sk.dir.x);
      const mp = sk.pos.clone().addScaledVector(rightOfSB, 4.65);
      foCoords.push([mp.x, -mp.z]);
    }
    if ((FO_SOUTH_RAMP_S - 32) % 16 !== 0) {
      const skEnd = helpers.kartiniSB.sampleAtS(Math.min(helpers.kartiniSB.totalLen, FO_SOUTH_RAMP_S));
      const rightEnd = new THREE.Vector3(-skEnd.dir.z, 0, skEnd.dir.x);
      const mpEnd = skEnd.pos.clone().addScaledVector(rightEnd, 4.65);
      foCoords.push([mpEnd.x, -mpEnd.z]);
    }
    const flyoverHelper = buildPolylineHelper(foCoords, (frac) => {
      // Zero-slope flush touchdown (0.072m) -> smooth S-curve ramp up -> +6.8m bridge deck -> zero-slope touchdown!
      if (frac < 0.24) {
        const u = frac / 0.24;
        return 0.072 + 6.728 * (u * u * (3 - 2 * u));
      }
      if (frac > 0.76) {
        const u = (1 - frac) / 0.24;
        return 0.072 + 6.728 * (u * u * (3 - 2 * u));
      }
      return 6.8;
    });
    helpers.flyoverCenter = flyoverHelper;

    const refs = {
      juncXY,
      mergeXY,
      portalExitXY,
      portalEntryXY,
      helpers,
      sMergeOnMargondaNB,
      foNorthRampS: FO_NORTH_RAMP_S,
      foSouthRampS: FO_SOUTH_RAMP_S,
      groundMat: null,
      satelliteMesh: null,
      localRoadMat: null,
      gridHelper: null,
      osmBuildingsMesh: null,
      siliwangiCenterSingleGroup: new THREE.Group(),
      siliwangiCenterDoubleGroup: new THREE.Group(),
      atGradeRampMarkingsGroup: new THREE.Group(),
      waterBarrierGroup: new THREE.Group(),
      permanentMedianGroup: new THREE.Group(),
      mergeTaperGroup: new THREE.Group(),
      laybyGroup: new THREE.Group(),
      wideningGroup: new THREE.Group(),
      flyoverGroup: new THREE.Group(),
      signalGroup: new THREE.Group(),
      heatmapGroup: new THREE.Group(),
      gmapsTrafficGroup: new THREE.Group(),
      gmapsTrafficMesh: null,
      gmapsTrafficRanges: {},
      vehicleGroup: new THREE.Group(),
      pedestrianGroup: new THREE.Group(),
      krlTrainGroup: new THREE.Group(),
      pjuGlowGroup: new THREE.Group(),
      nightBuildingsGroup: new THREE.Group(),
      hazardLayerGroup: new THREE.Group(),
      hazardFloodGroup: new THREE.Group(),
      hazardFloodMats: [],
      hazardWaterTex: null,
      hazardAnchors: [],
      rainGroup: new THREE.Group(),
      rainState: null,
      asphaltMat: null,
      osmNightWindowsMesh: null,
      nightWinMat: null,
      pjuLampMat: null,
      pjuPoolMat: null,
      pjuConeMat: null,
      pjuBulbGlowMat: null,
      pjuPositions: [],
      signalBulbs: { north: [], southStraight: [], southRight: [], east: [], midblock: [] },
      pedSignalMats: [],
      pedSignalByZebra: {},
      poleAuditCoords: [],
      zebraMeta: [],
      rhkStopMeta: {},
      labelAnchors: [],
      directionAnchors: [],
    };

    const upCutoutPoly = geomData?.underpass_cutout_poly || null;

    // 1. Base Ground + 1:1 Orthorectified Esri/Google-Matched Satellite Basemap WITH Exact Underpass Trench Cutout!
    refs.groundMat = new THREE.MeshLambertMaterial({
      color: 0x8ea38a,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });
    const ground = createPlaneWithCutout(1320, 1280, upCutoutPoly, refs.groundMat);
    ground.position.y = -0.35;
    ground.renderOrder = 0;
    scene.add(ground);

    // Dark recessed concrete subfloor beneath the Underpass cutout (prevents any sky/void peek at -1.85m!)
    const subFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshLambertMaterial({ color: 0x262c34 })
    );
    subFloor.rotation.x = -Math.PI / 2;
    subFloor.position.set(10, -1.85, -35);
    scene.add(subFloor);

    const satLoader = new THREE.TextureLoader();
    const satTex = satLoader.load("./assets/satellite_basemap_500m.jpg");
    satTex.anisotropy = 4;
    const satMat = new THREE.MeshLambertMaterial({
      map: satTex,
    });
    refs.satelliteMesh = createPlaneWithCutout(satExtent * 2, satExtent * 2, upCutoutPoly, satMat, satExtent);
    refs.satelliteMesh.position.y = 0.0;
    refs.satelliteMesh.renderOrder = 1;
    scene.add(refs.satelliteMesh);

    refs.gridHelper = new THREE.GridHelper(1120, 56, 0x8ea6be, 0xb2c5d8);
    refs.gridHelper.position.y = 0.018;
    refs.gridHelper.material.transparent = true;
    refs.gridHelper.material.opacity = 0.14;
    refs.gridHelper.visible = false; // Hidden when 1:1 Satellite is ON for crisp Google Maps realism!
    scene.add(refs.gridHelper);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(498.0, 500.5, 128),
      new THREE.MeshBasicMaterial({ color: 0x0284c7, side: THREE.DoubleSide, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -1 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.036;
    ring.renderOrder = 1;
    scene.add(ring);

    // 2. Kali Baru Waterway (Seamless Shapely unary_union polygons - ZERO carpet-fold spikes!) + Bendung 1 Kalibaru
    const riverMat = new THREE.MeshStandardMaterial({
      color: 0x16607d, roughness: 0.28, metalness: 0.22, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -1,
    });
    if (Array.isArray(geomData?.river_kalibaru_polygons) && geomData.river_kalibaru_polygons.length > 0) {
      geomData.river_kalibaru_polygons.forEach((pDict) => {
        const rm = createUnifiedPolygonMesh(pDict, 0.045, riverMat, 0.04);
        if (rm) scene.add(rm);
      });
    } else {
      (geomData?.river_kalibaru || []).forEach((rv) => {
        if (!rv.pts || rv.pts.length < 2) return;
        const water = createSolidRibbon(rv.pts, 3.8, 0.045, riverMat);
        if (water) scene.add(water);
      });
    }

    // Shared static landmark parts accumulator -> merged into ONE single BufferGeometry draw call!
    const staticLandmarkParts = [];
    const _lmDummy = new THREE.Object3D();
    function makeGroupMatrix(pos3, rotY = 0) {
      _lmDummy.position.copy(pos3);
      _lmDummy.rotation.set(0, rotY, 0);
      _lmDummy.scale.set(1, 1, 1);
      _lmDummy.updateMatrix();
      return _lmDummy.matrix.clone();
    }

    // Bendung 1 Kalibaru at exact satellite location (~[116, 240], West of northern taper!)
    const bendPos = geomData?.landmarks?.bendung_kalibaru || { dx: 116, dy: 240 };
    const weirMat4 = makeGroupMatrix(pt(bendPos.dx, bendPos.dy, 0), 0.52);
    staticLandmarkParts.push(
      { geo: UNIT_BOX_GEO, sx: 9.0, sy: 0.8, sz: 3.6, y: 0.4, color: 0x64748b, parentMatrix: weirMat4 },
      { geo: UNIT_BOX_GEO, sx: 2.0, sy: 2.0, sz: 0.36, x: -2.0, y: 1.25, color: 0x0369a1, parentMatrix: weirMat4 },
      { geo: UNIT_BOX_GEO, sx: 2.0, sy: 2.0, sz: 0.36, x: 2.0, y: 1.25, color: 0x0369a1, parentMatrix: weirMat4 }
    );

    // 3. Local OSM Roads (Seamless Shapely polygons - shown cleanly when Satellite OFF; zero overdraw when Satellite ON!)
    refs.localRoadMat = new THREE.MeshLambertMaterial({
      color: 0x47515e, side: THREE.DoubleSide,
    });
    refs.localRoadGroup = new THREE.Group();
    if (Array.isArray(geomData?.local_road_polygons) && geomData.local_road_polygons.length > 0) {
      geomData.local_road_polygons.forEach((pDict) => {
        const lm = createUnifiedPolygonMesh(pDict, 0.032, refs.localRoadMat, 0.05);
        if (lm) refs.localRoadGroup.add(lm);
      });
    } else {
      (geomData?.local_roads || []).forEach((lr) => {
        const rm = createSolidRibbon(lr.pts, lr.w || 4.4, 0.032, refs.localRoadMat);
        if (rm) refs.localRoadGroup.add(rm);
      });
    }
    refs.localRoadGroup.visible = false; // Crisp Esri Satellite already depicts all local alleys 1:1!
    scene.add(refs.localRoadGroup);

    // 4. SEAMLESS UNIFIED ASPHALT SURFACE (Shapely unary_union - ZERO white gaps, ZERO cut-offs, ZERO YBJ!)
    const texSeamlessAsphalt = makeAsphaltSeamlessTexture();
    const unifiedAsphaltMat = new THREE.MeshLambertMaterial({
      map: texSeamlessAsphalt,
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    refs.asphaltMat = unifiedAsphaltMat;
    (geomData?.unified_road_polygons || []).forEach((pDict) => {
      const m = createUnifiedPolygonMesh(pDict, 0.064, unifiedAsphaltMat, 0.075);
      if (m) {
        m.renderOrder = 1;
        scene.add(m);
      }
    });

    // Crisp White & Yellow Road Markings over the seamless asphalt (y = 0.076..0.078)
    // Batched into ONE single InstancedMesh for ultra-low draw calls!
    const markWhiteMat = new THREE.MeshBasicMaterial({
      color: 0xf1f5f9, side: THREE.DoubleSide,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    });
    const markYellowMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15, side: THREE.DoubleSide,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    });
    const markingsGrp = new THREE.Group();
    const whiteDashBucket = [];
    const rampOverlapDashBucket = [];
    const sMargRampOuter = FO_NORTH_RAMP_S + 88;
    const sMargRampInner = FO_NORTH_RAMP_S - 20;
    const ptMargOuter = helpers.margMedian.sampleAtS(Math.max(30, sMargRampOuter - 30)).pos;
    const ptMargInner = helpers.margMedian.sampleAtS(Math.max(30, sMargRampInner - 30)).pos;
    const sbMargRampStart = Math.max(8, helpers.margondaSB.closestS(ptMargOuter.x, -ptMargOuter.z));
    const sbMargRampEnd = Math.max(sbMargRampStart + 10, helpers.margondaSB.closestS(ptMargInner.x, -ptMargInner.z));
    const sKartRampOuter = FO_SOUTH_RAMP_S + 88;
    const sKartRampInner = FO_SOUTH_RAMP_S - 20;
    const ptKartOuter = helpers.kartMedian.sampleAtS(Math.max(30, sKartRampOuter - 32)).pos;
    const ptKartInner = helpers.kartMedian.sampleAtS(Math.max(30, sKartRampInner - 32)).pos;
    const nbKartRampStart = Math.max(8, helpers.kartiniNB.closestS(ptKartOuter.x, -ptKartOuter.z));
    const nbKartRampEnd = Math.max(nbKartRampStart + 10, helpers.kartiniNB.closestS(ptKartInner.x, -ptKartInner.z));

    // Margonda NB dashed lane divider (2 lanes before merge, 3 lanes after merge; ramp transition slice toggleable for Alt 4!)
    addDashedLineAlongHelper(whiteDashBucket, helpers.margondaNB, 28, sMergeOnMargondaNB - 12, 0.0, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(whiteDashBucket, helpers.margondaNB, sMargRampOuter, helpers.margondaNB.totalLen - 8, -1.6, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(whiteDashBucket, helpers.margondaNB, sMergeOnMargondaNB + 58, helpers.margondaNB.totalLen - 8, 1.6, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(rampOverlapDashBucket, helpers.margondaNB, sMergeOnMargondaNB + 58, sMargRampOuter, -1.6, 3.2, 4.2, 0.16, 0.076, markWhiteMat);

    // Margonda SB 3-lane dashed dividers (stopping cleanly before RHK box; inner lane split in ramp zone toggleable!)
    addDashedLineAlongHelper(whiteDashBucket, helpers.margondaSB, 8, sbMargRampStart, -1.55, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(rampOverlapDashBucket, helpers.margondaSB, sbMargRampStart, sbMargRampEnd, -1.55, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(whiteDashBucket, helpers.margondaSB, sbMargRampEnd, helpers.margondaSB.totalLen - 34, -1.55, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(whiteDashBucket, helpers.margondaSB, 8, helpers.margondaSB.totalLen - 34, 1.55, 3.2, 4.2, 0.16, 0.076, markWhiteMat);

    // Kartini NB & SB 2-lane dashed dividers (ramp transition slices toggleable for Alt 4!)
    addDashedLineAlongHelper(whiteDashBucket, helpers.kartiniNB, 8, nbKartRampStart, 0.0, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(rampOverlapDashBucket, helpers.kartiniNB, nbKartRampStart, nbKartRampEnd, 0.0, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(whiteDashBucket, helpers.kartiniNB, nbKartRampEnd, helpers.kartiniNB.totalLen - 30, 0.0, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(whiteDashBucket, helpers.kartiniSB, 32, sKartRampInner, 0.0, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(rampOverlapDashBucket, helpers.kartiniSB, sKartRampInner, sKartRampOuter, 0.0, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(whiteDashBucket, helpers.kartiniSB, sKartRampOuter, helpers.kartiniSB.totalLen - 8, 0.0, 3.2, 4.2, 0.16, 0.076, markWhiteMat);

    // Jl. Siliwangi East 2/2-TT centerline (after median/water-barrier ends at ~95m along siliwangiEast -> total ~150m E)
    addSolidLineAlongHelper(refs.siliwangiCenterSingleGroup, helpers.siliwangiEast, 58, helpers.siliwangiEast.totalLen - 6, 0.0, 0.18, 0.077, markWhiteMat);
    addSolidLineAlongHelper(refs.siliwangiCenterDoubleGroup, helpers.siliwangiEast, 58, helpers.siliwangiEast.totalLen - 6, -0.14, 0.14, 0.077, markYellowMat);
    addSolidLineAlongHelper(refs.siliwangiCenterDoubleGroup, helpers.siliwangiEast, 58, helpers.siliwangiEast.totalLen - 6, 0.14, 0.14, 0.077, markYellowMat);
    scene.add(markingsGrp, refs.atGradeRampMarkingsGroup, refs.siliwangiCenterSingleGroup, refs.siliwangiCenterDoubleGroup);

    // 4B. PM 34/2014 Pavement Lane Arrows (1 Single Batched Draw Call!)
    const arrowSpecs = [
      // Margonda SB approach (3 lanes before RHK)
      { helper: helpers.margondaSB, s: helpers.margondaSB.totalLen - 52, lat: 0.2, tile: 0 },
      { helper: helpers.margondaSB, s: helpers.margondaSB.totalLen - 84, lat: 0.2, tile: 0 },
      { helper: helpers.margondaSB, s: helpers.margondaSB.totalLen - 52, lat: -2.35, tile: 0 },
      { helper: helpers.margondaSB, s: helpers.margondaSB.totalLen - 84, lat: -2.35, tile: 0 },
      { helper: helpers.margondaSB, s: helpers.margondaSB.totalLen - 52, lat: 2.95, tile: 1 },
      { helper: helpers.margondaSB, s: helpers.margondaSB.totalLen - 84, lat: 2.95, tile: 1 },
      // Kartini NB approach (2 lanes before stop line)
      { helper: helpers.kartiniNB, s: helpers.kartiniNB.totalLen - 44, lat: 1.45, tile: 0 },
      { helper: helpers.kartiniNB, s: helpers.kartiniNB.totalLen - 76, lat: 1.45, tile: 0 },
      { helper: helpers.kartiniNB, s: helpers.kartiniNB.totalLen - 44, lat: -1.45, tile: 3 },
      { helper: helpers.kartiniNB, s: helpers.kartiniNB.totalLen - 76, lat: -1.45, tile: 3 },
      // Siliwangi WB approach & Free Left Slip Lane
      { helper: helpers.siliwangiMouthWB, s: 24, lat: -0.25, tile: 2 },
      { helper: helpers.siliwangiBKi, s: helpers.siliwangiBKi.totalLen * 0.48, lat: 0, tile: 1 },
      { helper: helpers.siliwangiEast, s: 120, lat: 1.85, tile: 0 },
      // Margonda NB & Underpass Ramp Merge Arrows
      { helper: helpers.margondaNB, s: 64, lat: 0.0, tile: 0 },
      { helper: helpers.margondaNB, s: sMergeOnMargondaNB - 28, lat: 1.45, tile: 5 },
      { helper: helpers.margondaNB, s: sMergeOnMargondaNB + 75, lat: -2.15, tile: 0 },
      { helper: helpers.margondaNB, s: sMergeOnMargondaNB + 75, lat: 2.35, tile: 0 },
      { helper: helpers.upRamp, s: helpers.upRamp.totalLen - 28, lat: -1.65, tile: 5 },
      { helper: helpers.upRamp, s: helpers.upRamp.totalLen - 28, lat: 1.65, tile: 0 },
    ];
    const arrowMesh = buildPavementArrowsMesh(arrowSpecs);
    if (arrowMesh) markingsGrp.add(arrowMesh);

    // 5. MEDIANS & WATER BARRIERS (Satellite-Exact Positions across 500 m, InstancedMesh Batched!)
    const medMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
    const medTurfMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.88 });
    const wbMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    const wbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const medConcreteBucket = [];
    const medTurfBucket = [];
    const permMedBucket = [];
    const wbOrangeBucket = [];
    const wbWhiteBucket = [];
    const wbDummy = new THREE.Object3D();

    // 5A. Margonda North Concrete + Planted Median (with clean ramp-touchdown gap toggled for Alt 4)
    const medNorthBefore = [];
    const medNorthRampGap = [];
    const medNorthAfter = [];
    for (let s = 30; s < helpers.margondaNB.totalLen - 10; s += 14) {
      const snb = helpers.margondaNB.sampleAtS(s);
      const rightOfNB = new THREE.Vector3(-snb.dir.z, 0, snb.dir.x);
      const midPt = snb.pos.clone().addScaledVector(rightOfNB, s < sMergeOnMargondaNB ? 5.2 : 6.0);
      const xy = [midPt.x, -midPt.z];
      if (s < FO_NORTH_RAMP_S - 28) medNorthBefore.push(xy);
      else if (s <= FO_NORTH_RAMP_S + 18) medNorthRampGap.push(xy);
      else medNorthAfter.push(xy);
    }
    [medNorthBefore, medNorthAfter].forEach((seg) => {
      if (seg.length >= 2) {
        const hSeg = buildPolylineHelper(seg, () => 0.14);
        pushExtrudedWallMatrices(medConcreteBucket, hSeg, 0, 1.3, 0.34, () => 0.05);
        pushExtrudedWallMatrices(medTurfBucket, hSeg, 0, 0.72, 0.38, () => 0.32);
      }
    });
    const rampGapConcBucket = [];
    const rampGapTurfBucket = [];
    if (medNorthRampGap.length >= 2) {
      const hGapN = buildPolylineHelper(medNorthRampGap, () => 0.14);
      pushExtrudedWallMatrices(rampGapConcBucket, hGapN, 0, 1.3, 0.34, () => 0.05);
      pushExtrudedWallMatrices(rampGapTurfBucket, hGapN, 0, 0.72, 0.38, () => 0.32);
    }

    // 5B. Jl. Raya Kartini South Median (with clean ramp-touchdown gap at FO_SOUTH_RAMP_S toggled for Alt 4)
    const kartMedSegs = [[], [], [], [], []];
    const kartMedRampGap = [];
    const kartBarrierGap = [];
    for (let s = 32; s < helpers.kartiniSB.totalLen - 12; s += 10) {
      const sk = helpers.kartiniSB.sampleAtS(s);
      const rightOfSB = new THREE.Vector3(-sk.dir.z, 0, sk.dir.x);
      const mp = sk.pos.clone().addScaledVector(rightOfSB, 4.65);
      const xy = [mp.x, -mp.z];
      if (s < 102) kartMedSegs[0].push(xy);
      else if (s <= 128) kartBarrierGap.push(xy); // Jl. Kemuning (~115m) closed by water barriers!
      else if (s < FO_SOUTH_RAMP_S - 28) kartMedSegs[1].push(xy);
      else if (s <= FO_SOUTH_RAMP_S + 14) kartMedRampGap.push(xy);
      else if (s > FO_SOUTH_RAMP_S + 14 && s < 432) kartMedSegs[2].push(xy); // Solid past Wuling Depok (~355m) up to U-Turn #2 (~445m)!
      else if (s > 456) kartMedSegs[3].push(xy);
    }
    kartMedSegs.forEach((seg) => {
      if (seg.length >= 2) {
        const hSeg = buildPolylineHelper(seg, () => 0.14);
        pushExtrudedWallMatrices(medConcreteBucket, hSeg, 0, 1.2, 0.34, () => 0.05);
        pushExtrudedWallMatrices(medTurfBucket, hSeg, 0, 0.65, 0.38, () => 0.32);
      }
    });
    if (kartMedRampGap.length >= 2) {
      const hGapS = buildPolylineHelper(kartMedRampGap, () => 0.14);
      pushExtrudedWallMatrices(rampGapConcBucket, hGapS, 0, 1.2, 0.34, () => 0.05);
      pushExtrudedWallMatrices(rampGapTurfBucket, hGapS, 0, 0.65, 0.38, () => 0.32);
    }
    flushBoxBucket(refs.atGradeRampMarkingsGroup, rampGapConcBucket, medMat);
    flushBoxBucket(refs.atGradeRampMarkingsGroup, rampGapTurfBucket, medTurfMat);
    if (kartBarrierGap.length >= 2) {
      const kGapH = buildPolylineHelper(kartBarrierGap, () => 0.14);
      let idxB = 0;
      for (let s = 1.2; s < kGapH.totalLen; s += 2.3) {
        const smp = kGapH.sampleAtS(s);
        wbDummy.position.set(smp.pos.x, 0.42, smp.pos.z);
        wbDummy.rotation.set(0, rotYFromTangent(smp.dir.x, smp.dir.z), 0);
        wbDummy.scale.set(1.85, 0.78, 0.48);
        wbDummy.updateMatrix();
        (idxB++ % 2 === 0 ? wbOrangeBucket : wbWhiteBucket).push(wbDummy.matrix.clone());
      }
      pushExtrudedWallMatrices(permMedBucket, kGapH, 0, 1.2, 0.36, () => 0.05);
    }

    // 5C. Jl. Siliwangi Median (Satellite-verified: concrete median ~55m to Tirta Bangunan,
    //     then water barriers ~45m in front of KPP Pratama! Starts strictly EAST of zebra_timur!)
    const silConcreteH = buildPolylineHelper([[34.0, -16.2], [54.0, -19.4], [74.0, -21.8]], () => 0.14);
    pushExtrudedWallMatrices(medConcreteBucket, silConcreteH, 0, 0.85, 0.32, () => 0.05);
    const silWbH = buildPolylineHelper([[74.0, -21.8], [96.0, -24.1], [118.0, -26.2]], () => 0.14);
    let idxSw = 0;
    for (let s = 1.2; s < silWbH.totalLen; s += 2.2) {
      const smp = silWbH.sampleAtS(s);
      wbDummy.position.set(smp.pos.x, 0.42, smp.pos.z);
      wbDummy.rotation.set(0, rotYFromTangent(smp.dir.x, smp.dir.z), 0);
      wbDummy.scale.set(1.75, 0.78, 0.46);
      wbDummy.updateMatrix();
      (idxSw++ % 2 === 0 ? wbOrangeBucket : wbWhiteBucket).push(wbDummy.matrix.clone());
    }
    pushExtrudedWallMatrices(permMedBucket, silWbH, 0, 0.85, 0.34, () => 0.05);
    medConcreteBucket.forEach((mtx) => staticLandmarkParts.push({ geo: UNIT_BOX_GEO, color: 0xe2e8f0, parentMatrix: mtx }));
    medTurfBucket.forEach((mtx) => staticLandmarkParts.push({ geo: UNIT_BOX_GEO, color: 0x2f855a, parentMatrix: mtx }));
    flushBoxBucket(refs.permanentMedianGroup, permMedBucket, medMat);
    flushBoxBucket(refs.waterBarrierGroup, wbOrangeBucket, wbMat, false);
    flushBoxBucket(refs.waterBarrierGroup, wbWhiteBucket, wbWhiteMat, false);

    // 6. UNDERPASS DEWI SARTIKA (True Recessed 3D U-Trough through Cutout Trench -> Seamless Grade Merge!)
    const texUnderpass2Lane = makeMultiLaneOneWayTexture(2);
    scene.add(createTexturedRibbon3D(helpers.upSurfaceW, 8.2, texUnderpass2Lane, 0.055, 0));

    // Only draw separate depressed 2-lane ribbon for the recessed ramp portion (0..70%);
    // beyond 68%, unified_road_polygons handles the grade-level asphalt seamlessly (ZERO carpet-edge overlap!)
    const depressedEndIdx = Math.min(helpers.upRamp.samples.length, Math.floor(helpers.upRamp.samples.length * 0.70) + 1);
    const upDepressedPts = helpers.upRamp.samples.slice(0, depressedEndIdx).map((v) => [v.x, -v.z]);
    if (upDepressedPts.length >= 2) {
      const upDepressedH = buildPolylineHelper(upDepressedPts, (f) => {
        const sOrig = f * helpers.upRamp.totalLen * 0.70;
        const fracOrig = sOrig / Math.max(1, helpers.upRamp.totalLen);
        if (fracOrig >= 0.68) return 0.062;
        const u = fracOrig / 0.68;
        return -1.45 * (1 - u) * (1 - u) + 0.062;
      });
      scene.add(createTexturedRibbon3D(upDepressedH, 8.4, texUnderpass2Lane, 0.055, 0));
    }

    // Continue crisp dashed lane divider + White Chevron Gore Markings into the SAME whiteDashBucket!
    addDashedLineAlongHelper(
      whiteDashBucket,
      helpers.upRamp,
      helpers.upRamp.totalLen * 0.68,
      helpers.upRamp.totalLen * 0.98,
      0.0,
      3.0,
      3.8,
      0.16,
      0.076,
      markWhiteMat
    );
    for (let k = 0; k < 6; k++) {
      const s = helpers.upRamp.totalLen * (0.69 + k * 0.024);
      const smp = helpers.upRamp.sampleAtS(s);
      const rightV = new THREE.Vector3(-smp.dir.z, 0, smp.dir.x);
      const gPos = smp.pos.clone().addScaledVector(rightV, 4.1 - k * 0.28);
      whiteDashBucket.push({
        x: gPos.x,
        y: 0.082,
        z: gPos.z,
        rotY: rotYFromTangent(smp.dir.x, smp.dir.z) + 0.35,
        sx: 0.7,
        sz: 3.0 - k * 0.34,
      });
    }
    const dashInstMain = flushPlaneBucket(markingsGrp, whiteDashBucket, markWhiteMat);
    if (dashInstMain) dashInstMain.renderOrder = 2;
    const dashInstRamp = flushPlaneBucket(refs.atGradeRampMarkingsGroup, rampOverlapDashBucket, markWhiteMat);
    if (dashInstRamp) dashInstRamp.renderOrder = 2;

    // Retaining Parapet Walls & Louver Walls batched into ONLY 2 InstancedMesh!
    const retWallMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.74 });
    const railMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
    const retWallBucket = [];
    const railMetalBucket = [];
    const wallEndIdx = Math.floor(helpers.upRamp.samples.length * 0.68);
    const upWallPts = helpers.upRamp.samples.slice(0, wallEndIdx).map((v) => [v.x, -v.z]);
    if (upWallPts.length >= 2) {
      const upWallH = buildPolylineHelper(upWallPts, (f) => helpers.upRamp.sampleAtS(f * helpers.upRamp.totalLen * 0.68).pos.y);
      pushExtrudedWallMatrices(retWallBucket, upWallH, -4.45, 0.56, 1.15, (y) => y - 0.35);
      pushExtrudedWallMatrices(retWallBucket, upWallH, 4.45, 0.56, 1.15, (y) => y - 0.35);
      pushExtrudedWallMatrices(railMetalBucket, upWallH, -4.45, 0.09, 1.65, () => 1.15);
      pushExtrudedWallMatrices(railMetalBucket, upWallH, 4.45, 0.09, 1.65, () => 1.15);
    }

    // 18 CURVED CONCRETE LOUVER / PERGOLA RIBS at Underpass SW Exit Mouth (in front of Revo Billiard, exact Google Maps!)
    const louverCoords = geomData?.underpass_louvers_curve || [[-92, -68], [-74, -58], [-58, -45], [-51.5, -39.2]];
    const louverH = buildPolylineHelper(louverCoords, () => 0.08);
    const louverMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.68 });
    const louverDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 });
    // Dark recessed tunnel trough beneath louvers
    scene.add(createTexturedRibbon3D(louverH, 8.2, texUnderpass2Lane, 0.06, -1.6));
    pushExtrudedWallMatrices(retWallBucket, louverH, -4.5, 0.52, 1.4, () => -1.7);
    pushExtrudedWallMatrices(retWallBucket, louverH, 4.5, 0.52, 1.4, () => -1.7);
    retWallBucket.forEach((mtx) => staticLandmarkParts.push({ geo: UNIT_BOX_GEO, color: 0xcbd5e1, parentMatrix: mtx }));
    railMetalBucket.forEach((mtx) => staticLandmarkParts.push({ geo: UNIT_BOX_GEO, color: 0x334155, parentMatrix: mtx }));
    const numRibs = 18;
    const ribInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.65, 9.6), louverMat, numRibs);
    const ribDummy = new THREE.Object3D();
    for (let i = 0; i < numRibs; i++) {
      const s = (i / (numRibs - 1)) * louverH.totalLen;
      const smp = louverH.sampleAtS(s);
      ribDummy.position.set(smp.pos.x, 1.55, smp.pos.z);
      ribDummy.rotation.set(0, rotYFromTangent(smp.dir.x, smp.dir.z), 0);
      ribDummy.updateMatrix();
      ribInst.setMatrixAt(i, ribDummy.matrix);
    }
    ribInst.instanceMatrix.needsUpdate = true;
    ribInst.castShadow = true;
    scene.add(ribInst);

    // West Tunnel Entry Portal & Box Tunnel Entrance under KRL tracks (structural boxes merged, flush sign face separate!)
    const entrySmp = helpers.upSurfaceW.sampleAtS(helpers.upSurfaceW.totalLen - 1.5);
    const entryRotY = rotYFromTangent(entrySmp.dir.x, entrySmp.dir.z);
    const entryMat4 = makeGroupMatrix(new THREE.Vector3(entrySmp.pos.x, 0, entrySmp.pos.z), entryRotY);
    staticLandmarkParts.push(
      { geo: UNIT_BOX_GEO, sx: 2.6, sy: 4.6, sz: 1.4, y: 2.3, z: -4.9, color: 0x94a3b8, parentMatrix: entryMat4 },
      { geo: UNIT_BOX_GEO, sx: 2.6, sy: 4.6, sz: 1.4, y: 2.3, z: 4.9, color: 0x94a3b8, parentMatrix: entryMat4 },
      { geo: UNIT_BOX_GEO, sx: 2.7, sy: 1.5, sz: 11.2, y: 3.95, color: 0xe2e8f0, parentMatrix: entryMat4 },
      { geo: UNIT_BOX_GEO, sx: 0.14, sy: 3.25, sz: 8.5, x: 1.25, y: 1.62, color: 0x1e293b, parentMatrix: entryMat4 },
      { geo: UNIT_BOX_GEO, sx: 0.14, sy: 1.18, sz: 8.7, x: -1.4, y: 3.92, color: 0x064e3b, parentMatrix: entryMat4 },
      { geo: UNIT_BOX_GEO, sx: 14.0, sy: 1.05, sz: 0.45, x: -8.2, y: 0.52, z: -4.55, color: 0x94a3b8, parentMatrix: entryMat4 },
      { geo: UNIT_BOX_GEO, sx: 14.0, sy: 1.05, sz: 0.45, x: -8.2, y: 0.52, z: 4.55, color: 0x94a3b8, parentMatrix: entryMat4 }
    );
    const pSignTex = makeSignTexture("#065f46", "#ffffff", "UNDERPASS DEWI SARTIKA", "1 ARAH -> JL. MARGONDA RAYA");
    const pSignFace = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.08), new THREE.MeshBasicMaterial({ map: pSignTex }));
    pSignFace.position.set(-1.49, 3.92, 0);
    pSignFace.rotation.y = -Math.PI / 2;
    const entrySignHolder = new THREE.Group();
    entrySignHolder.add(pSignFace);
    entrySignHolder.position.set(entrySmp.pos.x, 0, entrySmp.pos.z);
    entrySignHolder.rotation.y = entryRotY;
    scene.add(entrySignHolder);

    // 7. PULAU SEGITIGA TUGU JAM MARGONDA & ICONIC 4-PILLAR HOLLOW TOWER (100% Exact Gmaps & Street View!)
    const pulauPoly = geomData?.pulau_tugu_jam_poly || [[2.2, -16.8], [15.8, -19.2], [13.4, -21.9], [4.8, -23.6], [-3.4, -25.8]];
    const pulauShape = new THREE.Shape();
    pulauPoly.forEach(([x, y], i) => (i === 0 ? pulauShape.moveTo(x, y) : pulauShape.lineTo(x, y)));
    pulauShape.closePath();

    const pulauCurbGeo = new THREE.ExtrudeGeometry(pulauShape, { depth: 0.24, bevelEnabled: false });
    pulauCurbGeo.rotateX(-Math.PI / 2);
    const pulauCurbMesh = new THREE.Mesh(pulauCurbGeo, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 }));
    pulauCurbMesh.position.y = 0.05;
    pulauCurbMesh.receiveShadow = true;
    scene.add(pulauCurbMesh);

    const pulauGrassGeo = new THREE.ShapeGeometry(pulauShape);
    pulauGrassGeo.rotateX(-Math.PI / 2);
    const pulauGrass = new THREE.Mesh(pulauGrassGeo, new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.9 }));
    const pCx = pulauPoly.reduce((s, p) => s + p[0], 0) / pulauPoly.length;
    const pCy = pulauPoly.reduce((s, p) => s + p[1], 0) / pulauPoly.length;
    pulauGrass.scale.set(0.92, 1, 0.92);
    pulauGrass.position.set(pCx * 0.08, 0.30, -pCy * 0.08);
    scene.add(pulauGrass);

    // Low green perimeter fence posts around Pulau Segitiga Tugu Jam (with pedestrian refuge gaps facing zebra_timur [edge 0] & zebra_selatan [edge 4]!)
    for (let i = 0; i < pulauPoly.length; i++) {
      const a = pulauPoly[i];
      const b = pulauPoly[(i + 1) % pulauPoly.length];
      const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ry = Math.atan2(b[1] - a[1], b[0] - a[0]);
      // Edge 0 (North: [2.2,-16.8]->[15.8,-19.2]) faces zebra_timur (~t=0.60..0.82); Edge 4 (NW: [-3.4,-25.8]->[2.2,-16.8]) faces zebra_selatan (~t=0.62..0.90)
      const subRanges = i === 0
        ? [[0.06, 0.56], [0.84, 0.96]]
        : i === 4
          ? [[0.06, 0.58], [0.91, 0.96]]
          : [[0.06, 0.94]];
      for (const [u0, u1] of subRanges) {
        const subLen = segLen * (u1 - u0);
        if (subLen < 0.35) continue;
        const uMid = (u0 + u1) * 0.5;
        const midP = pt(a[0] + (b[0] - a[0]) * uMid, a[1] + (b[1] - a[1]) * uMid, 0.52);
        staticLandmarkParts.push({
          geo: UNIT_BOX_GEO,
          sx: subLen,
          sy: 0.42,
          sz: 0.08,
          x: midP.x,
          y: midP.y,
          z: midP.z,
          ry,
          color: 0x15803d,
        });
      }
    }

    // ICONIC 4-PILLAR HOLLOW TUGU JAM MARGONDA (Structural body merged into staticLandmarkParts, 4 clock+emblem Instanced!)
    const tuguPos = geomData?.landmarks?.tugu_jam || { dx: 6.2, dy: -20.5 };
    const tuguMat4 = makeGroupMatrix(pt(tuguPos.dx, tuguPos.dy, 0.24), 0.52);
    staticLandmarkParts.push(
      { geo: UNIT_BOX_GEO, sx: 2.8, sy: 0.5, sz: 2.8, y: 0.25, color: 0xf1f5f9, parentMatrix: tuguMat4 },
      { geo: UNIT_BOX_GEO, sx: 2.15, sy: 3.2, sz: 2.15, y: 6.5, color: 0xf1f5f9, parentMatrix: tuguMat4 },
      { geo: UNIT_BOX_GEO, sx: 2.75, sy: 0.26, sz: 2.75, y: 8.22, color: 0xd97706, parentMatrix: tuguMat4 },
      { geo: UNIT_BOX_GEO, sx: 2.35, sy: 0.65, sz: 2.35, y: 8.68, color: 0x451a03, parentMatrix: tuguMat4 }
    );
    const tuguConeGeo = new THREE.ConeGeometry(2.15, 1.45, 4);
    staticLandmarkParts.push({ geo: tuguConeGeo, y: 9.72, ry: Math.PI / 4, color: 0x78350f, parentMatrix: tuguMat4 });
    for (const px of [-0.92, 0.92]) {
      for (const pz of [-0.92, 0.92]) {
        staticLandmarkParts.push(
          { geo: UNIT_BOX_GEO, sx: 0.42, sy: 1.2, sz: 0.42, x: px, y: 1.1, z: pz, color: 0x86efac, parentMatrix: tuguMat4 },
          { geo: UNIT_BOX_GEO, sx: 0.38, sy: 6.4, sz: 0.38, x: px, y: 4.9, z: pz, color: 0xf1f5f9, parentMatrix: tuguMat4 }
        );
      }
    }
    for (const px of [-1.02, 1.02]) {
      for (const pz of [-1.02, 1.02]) {
        staticLandmarkParts.push({ geo: UNIT_BOX_GEO, sx: 0.2, sy: 2.9, sz: 0.2, x: px, y: 6.45, z: pz, color: 0xd97706, parentMatrix: tuguMat4 });
      }
    }
    const clockMat = new THREE.MeshBasicMaterial({ map: makeClockFaceTexture() });
    const emblemMat = new THREE.MeshBasicMaterial({ map: makeDepokEmblemTexture() });
    const clockInst = new THREE.InstancedMesh(new THREE.CircleGeometry(0.56, 16), clockMat, 4);
    const emblemInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.86, 0.86), emblemMat, 4);
    const tuguFaceDummy = new THREE.Object3D();
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const sx = Math.sin(ang);
      const sz = Math.cos(ang);
      tuguFaceDummy.position.set(sx * 1.11, 7.35, sz * 1.11);
      tuguFaceDummy.rotation.set(0, ang, 0);
      tuguFaceDummy.scale.set(1, 1, 1);
      tuguFaceDummy.updateMatrix();
      clockInst.setMatrixAt(side, tuguFaceDummy.matrix.clone().premultiply(tuguMat4));
      tuguFaceDummy.position.set(sx * 1.10, 5.85, sz * 1.10);
      tuguFaceDummy.updateMatrix();
      emblemInst.setMatrixAt(side, tuguFaceDummy.matrix.clone().premultiply(tuguMat4));
    }
    clockInst.instanceMatrix.needsUpdate = true;
    emblemInst.instanceMatrix.needsUpdate = true;
    scene.add(clockInst, emblemInst);

    // 8. PRECISION ALIGNED RED RHK MOTOR BOXES (STRICTLY UPSTREAM OF ZEBRA CROSS, ZERO OVERLAP!)
    const rhkMat = new THREE.MeshBasicMaterial({
      map: makeRhkRedTexture(),
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1.5,
      polygonOffsetUnits: -3,
    });

    function placeAlignedRhkBox(helper, sCenter, widthAcross, depthAlong, lateralLeftOffset = 0) {
      const smp = helper.sampleAtS(Math.max(2, Math.min(helper.totalLen - 2, sCenter)));
      const dir = smp.dir.clone().setY(0).normalize();
      const leftV = new THREE.Vector3(dir.z, 0, -dir.x);
      // Center of RHK box
      const center = smp.pos.clone().addScaledVector(leftV, lateralLeftOffset);
      // PlaneGeometry(widthAcross, depthAlong): local +X = across road (left-to-right text), local +Y = along road
      // Compute rotation.z so local +X aligns with road cross-axis AND text reads right-side-up (never upside down)!
      let rotZ = Math.atan2(-leftV.z, leftV.x);
      while (rotZ > Math.PI * 0.5) rotZ -= Math.PI;
      while (rotZ <= -Math.PI * 0.5) rotZ += Math.PI;

      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthAcross, depthAlong), rhkMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = rotZ;
      mesh.position.set(center.x, 0.082, center.z);
      mesh.renderOrder = 3;
      scene.add(mesh);

      // Exact stop positions for sim-engine (SM stops at front of RHK box; Cars/Trucks stop behind rear of RHK box!)
      const smStopPt = center.clone().addScaledVector(dir, depthAlong * 0.5 - 0.3);
      const carStopPt = center.clone().addScaledVector(dir, -(depthAlong * 0.5 + 0.8));
      return { center, dir, smStopPt, carStopPt };
    }

    // RHK North: Jl. Margonda SB (3 incoming lanes, strictly inside asphalt curb-to-curb & 2.3m clear behind zebra_utara!)
    const sZebraNorth = helpers.margondaSB.closestS(22.2, 15.6);
    const northRhkSmp = helpers.margondaSB.sampleAtS(Math.max(4, sZebraNorth - 5.6));
    const rhkNorthMeta = placeAlignedRhkBox(helpers.margondaSB, sZebraNorth - 5.8, 7.4, 4.4, -0.35);

    // RHK East: Jl. Siliwangi WB (strictly upstream of zebra_timur, aligned with WB approach, clear of Pulau Tugu Jam!)
    const sZebraEast = helpers.siliwangiMouthWB.closestS(20.6, -14.2);
    const rhkEastMeta = placeAlignedRhkBox(helpers.siliwangiMouthWB, Math.max(4, sZebraEast - 6.8), 5.6, 4.4, -0.35);

    // South stop reference (Jl. Kartini NB, strictly 2.2m upstream of zebra_selatan center!)
    const sZebraSouth = helpers.kartiniNB.closestS(-4.8, -13.1);
    const southStopSmp = helpers.kartiniNB.sampleAtS(Math.max(4, sZebraSouth - 3.0));
    refs.rhkStopMeta = {
      north: rhkNorthMeta,
      east: rhkEastMeta,
      south: {
        smStopPt: southStopSmp.pos.clone(),
        carStopPt: southStopSmp.pos.clone(),
      },
    };

    // Zebra Crossings with Mathematically Verified Off-Asphalt Sidewalk / Island Waiting Bays (Batched!)
    const zMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    const zebraStripeBucket = [];
    const pedLensDualGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.36, 8);
    pedLensDualGeo.rotateZ(Math.PI / 2);

    function addSidewalkPadAndPedSignal(zebraId, waitPos, alongZebra, perpRoad, isOnIsland, customPoleXY = null) {
      const yPad = isOnIsland ? 0.34 : 0.18;
      const yaw = rotYFromTangent(alongZebra.x, alongZebra.z);
      const padMat4 = makeGroupMatrix(new THREE.Vector3(waitPos.x, 0, waitPos.z), yaw);
      if (!isOnIsland) {
        staticLandmarkParts.push(
          { geo: UNIT_BOX_GEO, sx: 3.2, sy: 0.20, sz: 2.8, y: 0.09, color: 0xcbd5e1, parentMatrix: padMat4 },
          { geo: UNIT_BOX_GEO, sx: 0.42, sy: 0.21, sz: 2.4, x: 0.9, y: 0.10, color: 0xfacc15, parentMatrix: padMat4 }
        );
      } else {
        // Dedicated concrete refuge pad + yellow tactile strip inside Pulau Segitiga Tugu Jam (>= 1.0 m clear of curb!)
        staticLandmarkParts.push(
          { geo: UNIT_BOX_GEO, sx: 2.2, sy: 0.08, sz: 2.0, y: 0.31, color: 0xcbd5e1, parentMatrix: padMat4 },
          { geo: UNIT_BOX_GEO, sx: 0.36, sy: 0.09, sz: 1.75, x: 0.65, y: 0.315, color: 0xfacc15, parentMatrix: padMat4 }
        );
      }
      // Compact Pelican pedestrian signal pole beside waiting pad (post/head merged, 1 dual-face lens mesh per pole!)
      const polePos = customPoleXY
        ? pt(customPoleXY[0], customPoleXY[1], 0)
        : waitPos.clone().addScaledVector(perpRoad, 1.45);
      refs.poleAuditCoords.push({ kind: "pelican_ped", id: zebraId, x: polePos.x, y: -polePos.z });
      const pMat4 = makeGroupMatrix(new THREE.Vector3(polePos.x, 0, polePos.z), yaw);
      staticLandmarkParts.push(
        { geo: UNIT_BOX_GEO, sx: 0.14, sy: 2.9, sz: 0.14, y: 1.45, color: 0x334155, parentMatrix: pMat4 },
        { geo: UNIT_BOX_GEO, sx: 0.28, sy: 0.52, sz: 0.26, y: 2.68, color: 0x0f172a, parentMatrix: pMat4 }
      );
      const lensMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const lensMesh = new THREE.Mesh(pedLensDualGeo, lensMat);
      lensMesh.position.set(polePos.x, 2.68, polePos.z);
      lensMesh.rotation.y = yaw;
      scene.add(lensMesh);
      if (!refs.pedSignalByZebra[zebraId]) refs.pedSignalByZebra[zebraId] = [];
      refs.pedSignalByZebra[zebraId].push(lensMat);
      refs.pedSignalMats.push(lensMat);
      return yPad;
    }

    // Safe interior refuge coordinates inside Pulau Segitiga Tugu Jam (>= 1.89 m inside curb, >= 4.5 m from UTARA_LURUS_L1, clear of Tugu Jam tower)
    const ISLAND_WAIT_OVERRIDES = {
      zebra_selatan: { waitB: [3.0, -20.6], poleB: [1.6, -21.8] },
      zebra_timur: { waitB: [10.6, -20.2], poleB: [11.5, -19.8] },
    };

    function addZebraCrossing(cfgZ, registerPed = true) {
      const pA = pt(cfgZ.curbA[0], cfgZ.curbA[1], 0.083);
      const pB = pt(cfgZ.curbB[0], cfgZ.curbB[1], 0.083);
      const diff = new THREE.Vector3().subVectors(pB, pA);
      const span = diff.length();
      const alongZebra = diff.clone().normalize();
      const perpRoad = new THREE.Vector3(-alongZebra.z, 0, alongZebra.x).normalize();
      const center = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const stripeWidth = cfgZ.stripeWidth || 2.8;
      const zRotY = rotYFromTangent(perpRoad.x, perpRoad.z);

      const numStripes = Math.max(4, Math.floor(span / 1.05));
      for (let i = 0; i < numStripes; i++) {
        const u = (i + 0.5) / numStripes - 0.5;
        const sp = center.clone().addScaledVector(alongZebra, u * (span - 0.7));
        zebraStripeBucket.push({ x: sp.x, y: 0.085, z: sp.z, rotY: zRotY, sx: stripeWidth, sz: 0.52 });
      }
      if (cfgZ.hasStopLine) {
        const slPos = center.clone().addScaledVector(perpRoad, (cfgZ.stopDirSign || 1) * (stripeWidth * 0.5 + 1.1));
        zebraStripeBucket.push({ x: slPos.x, y: 0.086, z: slPos.z, rotY: zRotY, sx: 0.42, sz: span * 0.88 });
      }

      if (registerPed) {
        const ov = ISLAND_WAIT_OVERRIDES[cfgZ.id] || null;
        const waitA = cfgZ.waitA ? pt(cfgZ.waitA[0], cfgZ.waitA[1], 0.083) : pA.clone().addScaledVector(alongZebra, -1.6);
        const waitB = ov?.waitB
          ? pt(ov.waitB[0], ov.waitB[1], 0.083)
          : (cfgZ.waitB ? pt(cfgZ.waitB[0], cfgZ.waitB[1], 0.083) : pB.clone().addScaledVector(alongZebra, 1.6));
        const waitAY = addSidewalkPadAndPedSignal(cfgZ.id, waitA, alongZebra, perpRoad, false, null);
        const waitBY = addSidewalkPadAndPedSignal(cfgZ.id, waitB, alongZebra.clone().negate(), perpRoad, Boolean(cfgZ.endOnPulauB), ov?.poleB || null);
        refs.zebraMeta.push({
          id: cfgZ.id,
          center,
          dir: perpRoad,
          along: alongZebra,
          curbA: pA,
          curbB: pB,
          pA: waitA,
          pB: waitB,
          waitAY,
          waitBY,
          span,
          halfWidth: span * 0.5,
        });
      }
    }

    const verifiedCrossings = Array.isArray(geomData?.pedestrian_crossings) && geomData.pedestrian_crossings.length >= 4
      ? geomData.pedestrian_crossings
      : [
          { id: "zebra_utara", curbA: [13.0, 22.4], curbB: [28.9, 10.7], waitA: [11.8, 23.3], waitB: [30.2, 9.7], stripeWidth: 3.0, hasStopLine: true, stopDirSign: 1, endOnPulauB: false },
          { id: "zebra_selatan", curbA: [-10.9, -8.6], curbB: [1.5, -17.8], waitA: [-12.2, -7.6], waitB: [2.5, -18.6], stripeWidth: 2.9, hasStopLine: true, stopDirSign: -1, endOnPulauB: true },
          { id: "zebra_timur", curbA: [31.1, -3.4], curbB: [12.7, -18.6], waitA: [32.3, -2.4], waitB: [11.7, -19.5], stripeWidth: 2.8, hasStopLine: false, stopDirSign: 1, endOnPulauB: true },
          { id: "zebra_interaksi", curbA: [68.0, 134.8], curbB: [95.5, 118.5], waitA: [66.6, 135.6], waitB: [97.0, 117.6], stripeWidth: 3.4, hasStopLine: false, stopDirSign: 1, endOnPulauB: false },
        ];
    verifiedCrossings.forEach((zc) => addZebraCrossing(zc, true));
    // Slip Lane Zebra south of Pulau Tugu Jam (visual marking only, no stationary walkers on slip lane!)
    addZebraCrossing({ id: "zebra_slip_tugu", curbA: [11.2, -21.8], curbB: [12.8, -28.2], stripeWidth: 2.2, hasStopLine: false }, false);
    const zebraInst = flushPlaneBucket(scene, zebraStripeBucket, zMat);
    if (zebraInst) zebraInst.renderOrder = 4;

    // 9. KRL COMMUTER LINE DOUBLE-TRACK RAILWAY + OVERHEAD CATENARY + OVERPASS BRIDGE OVER UNDERPASS!
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x6b6f75, roughness: 0.96, side: THREE.DoubleSide });
    const railSteelMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe3, metalness: 0.82, roughness: 0.25 });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 });
    const catenaryPoleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

    const krlMidCoords = [];
    for (let i = 0; i < helpers.krlNB.samples.length; i += 2) {
      const pN = helpers.krlNB.samples[i];
      krlMidCoords.push([pN.x - 2.6, -pN.z]);
    }
    const ballastMesh = createSolidRibbon(krlMidCoords, 11.4, 0.08, ballastMat);
    if (ballastMesh) scene.add(ballastMesh);
    (geomData?.railway_tracks?.sidings || []).forEach((sCoords) => {
      const sb = createSolidRibbon(sCoords, 3.0, 0.075, ballastMat);
      if (sb) scene.add(sb);
    });

    const sleeperTransforms = [];
    [helpers.krlSB, helpers.krlNB].forEach((trk) => {
      const leftRailPts = [];
      const rightRailPts = [];
      for (let s = 0; s <= trk.totalLen; s += 1.35) {
        const smp = trk.sampleAtS(s);
        const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
        sleeperTransforms.push({ pos: smp.pos.clone(), rotY: rotYFromTangent(smp.dir.x, smp.dir.z) });
        if (Math.round(s) % 2 === 0) {
          const pL = smp.pos.clone().addScaledVector(leftV, 0.56);
          const pR = smp.pos.clone().addScaledVector(leftV, -0.56);
          leftRailPts.push([pL.x, -pL.z]);
          rightRailPts.push([pR.x, -pR.z]);
        }
      }
      const rL = createSolidRibbon(leftRailPts, 0.14, 0.30, railSteelMat);
      const rR = createSolidRibbon(rightRailPts, 0.14, 0.30, railSteelMat);
      if (rL) scene.add(rL);
      if (rR) scene.add(rR);
    });

    const slGeo = new THREE.BoxGeometry(0.24, 0.14, 2.25);
    const slInst = new THREE.InstancedMesh(slGeo, sleeperMat, sleeperTransforms.length);
    const dummy = new THREE.Object3D();
    sleeperTransforms.forEach((tr, i) => {
      dummy.position.set(tr.pos.x, 0.17, tr.pos.z);
      dummy.rotation.set(0, tr.rotY, 0);
      dummy.updateMatrix();
      slInst.setMatrixAt(i, dummy.matrix);
    });
    slInst.instanceMatrix.needsUpdate = true;
    scene.add(slInst);

    const catWireLeft = [];
    const catWireRight = [];
    const catBoxTransforms = [];
    const catDummy = new THREE.Object3D();
    for (let s = 15; s < helpers.krlNB.totalLen - 15; s += 38) {
      const smp = helpers.krlNB.sampleAtS(s);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const pRight = smp.pos.clone().addScaledVector(leftV, -3.2);
      const pLeft = smp.pos.clone().addScaledVector(leftV, 7.6);
      const midPortal = pLeft.clone().add(pRight).multiplyScalar(0.5);
      const portalRot = rotYFromTangent(smp.dir.x, smp.dir.z);
      catDummy.position.set(pRight.x, 3.6, pRight.z); catDummy.rotation.set(0, 0, 0); catDummy.scale.set(0.28, 7.2, 0.28); catDummy.updateMatrix();
      catBoxTransforms.push(catDummy.matrix.clone());
      catDummy.position.set(pLeft.x, 3.6, pLeft.z); catDummy.rotation.set(0, 0, 0); catDummy.scale.set(0.28, 7.2, 0.28); catDummy.updateMatrix();
      catBoxTransforms.push(catDummy.matrix.clone());
      catDummy.position.set(midPortal.x, 6.95, midPortal.z); catDummy.rotation.set(0, portalRot, 0); catDummy.scale.set(0.24, 0.32, 11.2); catDummy.updateMatrix();
      catBoxTransforms.push(catDummy.matrix.clone());
      const wNB = smp.pos.clone();
      const wSB = smp.pos.clone().addScaledVector(leftV, 4.4);
      catWireRight.push([wNB.x, -wNB.z]);
      catWireLeft.push([wSB.x, -wSB.z]);
    }
    if (catBoxTransforms.length > 0) {
      const catInst = new THREE.InstancedMesh(UNIT_BOX_GEO, catenaryPoleMat, catBoxTransforms.length);
      catBoxTransforms.forEach((mtx, i) => catInst.setMatrixAt(i, mtx));
      catInst.instanceMatrix.needsUpdate = true;
      scene.add(catInst);
    }
    const cw1 = createSolidRibbon(catWireRight, 0.08, 5.65, wireMat);
    const cw2 = createSolidRibbon(catWireLeft, 0.08, 5.65, wireMat);
    if (cw1) scene.add(cw1);
    if (cw2) scene.add(cw2);

    // KRL Concrete Overpass Bridge Deck directly UNDER double-track ballast/rails over Underpass tunnel!
    const krlX = geomData?.landmarks?.krl_underpass_crossing || { dx: -163.21, dy: -72.22, rot_y: 1.2535 };
    const krlBrMat4 = makeGroupMatrix(pt(krlX.dx, krlX.dy, 0), Number(krlX.rot_y || 1.2535));
    staticLandmarkParts.push(
      { geo: UNIT_BOX_GEO, sx: 16.0, sy: 0.72, sz: 13.6, y: -0.305, color: 0x64748b, parentMatrix: krlBrMat4 },
      { geo: UNIT_BOX_GEO, sx: 16.0, sy: 0.85, sz: 0.42, y: 0.42, z: 6.55, color: 0x0f766e, parentMatrix: krlBrMat4 },
      { geo: UNIT_BOX_GEO, sx: 16.0, sy: 0.85, sz: 0.42, y: 0.42, z: -6.55, color: 0x0f766e, parentMatrix: krlBrMat4 }
    );

    // 10. APILL 3-LEG CANTILEVER GANTRIES & PELICAN PEDESTRIAN SIGNALS (Structures Merged, Dual-Face Bulbs = 1 Mesh/Lamp!)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.34 });
    const bulbDualGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.72, 8);
    bulbDualGeo.rotateZ(Math.PI / 2);
    const gantryPedLensGeo = new THREE.SphereGeometry(0.1, 7, 6);

    function addTrafficGantry(pos3, rotY, bulbBucket, poleId = "apill") {
      refs.poleAuditCoords.push({ kind: "apill_gantry", id: poleId, x: pos3.x, y: -pos3.z });
      const gMat4 = makeGroupMatrix(pos3, rotY);
      staticLandmarkParts.push(
        { geo: UNIT_BOX_GEO, sx: 0.32, sy: 6.2, sz: 0.32, y: 3.1, color: 0x334155, parentMatrix: gMat4 },
        { geo: UNIT_BOX_GEO, sx: 0.20, sy: 0.20, sz: 5.2, y: 5.95, z: 2.5, color: 0x334155, parentMatrix: gMat4 },
        { geo: UNIT_BOX_GEO, sx: 0.55, sy: 1.55, sz: 0.52, y: 5.45, z: 3.85, color: 0x0f172a, parentMatrix: gMat4 },
        { geo: UNIT_BOX_GEO, sx: 0.28, sy: 0.42, sz: 0.28, y: 2.75, z: 0.24, color: 0x0f172a, parentMatrix: gMat4 }
      );
      const g = new THREE.Group();
      const lamps = [];
      [0.44, 0, -0.44].forEach((dy, i) => {
        const bm = new THREE.MeshBasicMaterial({ color: i === 0 ? 0xff2a2a : 0x1e293b });
        const bDual = new THREE.Mesh(bulbDualGeo, bm);
        bDual.position.set(0, 5.45 + dy, 3.85);
        g.add(bDual);
        lamps.push(bDual);
      });
      bulbBucket.push([lamps[0], lamps[1], lamps[2]]);

      const pedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const pedLens = new THREE.Mesh(gantryPedLensGeo, pedMat);
      pedLens.position.set(0, 2.75, 0.4);
      g.add(pedLens);
      refs.pedSignalMats.push(pedMat);

      g.position.copy(pos3);
      g.rotation.y = rotY;
      refs.signalGroup.add(g);
    }

    // North Margonda SB gantry (East sidewalk cleanly clear of RHK North & Pos Polisi)
    addTrafficGantry(pt(33.2, 13.85, 0), rotYFromTangent(northRhkSmp.dir.x, northRhkSmp.dir.z), refs.signalBulbs.north, "North_SB");
    // South Kartini NB gantries (West parapet & Pulau Tugu Jam NW corner, arms reaching cleanly over Kartini NB)
    const southSmp = helpers.kartiniNB.sampleAtS(helpers.kartiniNB.totalLen - 25.0);
    addTrafficGantry(pt(-13.8, -9.8, 0), rotYFromTangent(southSmp.dir.x, southSmp.dir.z), refs.signalBulbs.southStraight, "South_NB_W");
    addTrafficGantry(pt(3.4, -18.0, 0), rotYFromTangent(southSmp.dir.x, southSmp.dir.z) + Math.PI, refs.signalBulbs.southRight, "South_NB_E");
    // East Siliwangi WB gantry (South sidewalk cleanly behind RHK East - ZERO overlap over RHK box or asphalt!)
    const eastSmp = helpers.siliwangiMouthWB.sampleAtS(16.0);
    addTrafficGantry(pt(34.0, -26.5, 0), rotYFromTangent(eastSmp.dir.x, eastSmp.dir.z), refs.signalBulbs.east, "East_WB");
    // Midblock Pelican Gantries at Zebra INTERAKSI SPACE (strictly on sidewalks outside asphalt!)
    const midSmpNB = helpers.margondaNB.sampleAtS(helpers.margondaNB.closestS(78, 127));
    addTrafficGantry(pt(64.5, 134.5, 0), rotYFromTangent(midSmpNB.dir.x, midSmpNB.dir.z), refs.signalBulbs.midblock, "Mid_W");
    addTrafficGantry(pt(99.0, 118.5, 0), rotYFromTangent(midSmpNB.dir.x, midSmpNB.dir.z) + Math.PI, refs.signalBulbs.midblock, "Mid_E");

    // 11. SCENARIO-DEPENDENT GROUPS: ALT 2 ZIPPER MERGE 60m, BUS LAY-BYS, ALT 3 WIDENING, ALT 4 FLYOVER!
    // 11A. Alt 2/3/4 Zipper Merge Taper 60m + Green Delineator Cones (InstancedMesh!)
    const delinMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 });
    const delinWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const delinPosList = [];
    for (let s = sMergeOnMargondaNB - 14; s <= sMergeOnMargondaNB + 48; s += 5.5) {
      const smp = helpers.margondaNB.sampleAtS(Math.max(0, Math.min(helpers.margondaNB.totalLen, s)));
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const frac = Math.max(0, (s - (sMergeOnMargondaNB - 14)) / 62);
      const lat = 6.2 * (1 - frac) + 4.8 * frac;
      delinPosList.push(smp.pos.clone().addScaledVector(leftV, lat));
    }
    if (delinPosList.length > 0) {
      const dDummy = new THREE.Object3D();
      const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.14, 0.88, 8), delinMat, delinPosList.length);
      const bandInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 8), delinWhiteMat, delinPosList.length);
      delinPosList.forEach((p, i) => {
        dDummy.position.set(p.x, 0.46, p.z); dDummy.rotation.set(0, 0, 0); dDummy.scale.set(1, 1, 1); dDummy.updateMatrix();
        postInst.setMatrixAt(i, dDummy.matrix);
        dDummy.position.set(p.x, 0.72, p.z); dDummy.updateMatrix();
        bandInst.setMatrixAt(i, dDummy.matrix);
      });
      postInst.instanceMatrix.needsUpdate = true;
      bandInst.instanceMatrix.needsUpdate = true;
      refs.mergeTaperGroup.add(postInst, bandInst);
    }
    const mergeSign = new THREE.Group();
    const msPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 5.2, 8), poleMat);
    msPost.position.y = 2.6;
    const msBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 1.3, 4.6),
      new THREE.MeshBasicMaterial({ map: makeSignTexture("#0f766e", "#ffffff", "ZIPPER MERGE 1:15 (60 m)", "BERGANTIAN MASUK LAJUR KIRI") })
    );
    msBoard.position.set(0, 4.6, 0);
    mergeSign.add(msPost, msBoard);
    mergeSign.position.copy(pt(mergeXY[0] - 8.5, mergeXY[1] + 4.0, 0));
    mergeSign.position.copy(pt(mergeXY[0] - 11.5, mergeXY[1] + 5.5, 0));
    mergeSign.rotation.y = 0.55;
    refs.poleAuditCoords.push({ kind: "merge_sign", id: "merge_sign", x: mergeXY[0] - 11.5, y: mergeXY[1] + 5.5 });
    refs.mergeTaperGroup.add(mergeSign);

    // 11B. Alt 2/3/4 Biskita Trans Depok Bus Lay-Bys (Structural boxes merged into 1 draw call!)
    const laybyParts = [];
    function addBusLayby(helper, sPos, sideSign, labelText) {
      const smp = helper.sampleAtS(Math.max(4, Math.min(helper.totalLen - 4, sPos)));
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const baseP = smp.pos.clone().addScaledVector(leftV, sideSign * 5.8);
      const yaw = rotYFromTangent(smp.dir.x, smp.dir.z);
      const lbMat4 = makeGroupMatrix(new THREE.Vector3(baseP.x, 0, baseP.z), yaw);
      laybyParts.push(
        { geo: UNIT_BOX_GEO, sx: 15.0, sy: 0.08, sz: 3.0, y: 0.06, color: 0x3b4859, parentMatrix: lbMat4 },
        { geo: UNIT_BOX_GEO, sx: 6.8, sy: 0.22, sz: 2.1, y: 2.75, z: sideSign * 1.9, color: 0x0284c7, parentMatrix: lbMat4 },
        { geo: UNIT_BOX_GEO, sx: 6.4, sy: 2.2, sz: 0.14, y: 1.3, z: sideSign * 2.7, color: 0xe2e8f0, parentMatrix: lbMat4 }
      );
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.55, 0.16),
        new THREE.MeshBasicMaterial({ map: makeSignTexture("#0369a1", "#ffffff", labelText) })
      );
      sign.position.set(0, 2.8, sideSign * 0.9);
      const sHolder = new THREE.Group();
      sHolder.add(sign);
      sHolder.position.set(baseP.x, 0, baseP.z);
      sHolder.rotation.y = yaw;
      refs.laybyGroup.add(sHolder);
    }
    addBusLayby(helpers.margondaSB, helpers.margondaSB.totalLen - 135, 1, "TELUK HALTE BISKITA MARGONDA");
    addBusLayby(helpers.siliwangiEast, 95, -1, "TELUK HALTE BISKITA SILIWANGI");
    refs.laybyGroup.add(mergeStaticPartsToMesh(laybyParts, 0.65, 0.15));

    // 11C. Alt 3 Visual Widening on Jl. Siliwangi East (2/2-TT -> 4/2-T + Visible 2.200 m2 CBD Land Acquisition Footprint!)
    const silWideStrip = createTexturedRibbon3D(helpers.siliwangiEast, 14.2, makeFlyover4LaneTexture(), 0.055, -0.004);
    refs.wideningGroup.add(silWideStrip);
    {
      // Build 2.200 m2 CBD acquisition bands (North & South outer flanks of Jl. Siliwangi East, s=82..398m) merged into 1 mesh + 1 LineSegments
      const landPos = [];
      const landIdx = [];
      const edgePos = [];
      let vOff = 0;
      const addLandBand = (sStart, sEnd, innerLat, outerLat) => {
        const ptsIn = [];
        const ptsOut = [];
        const step = 8.0;
        for (let s = sStart; s <= sEnd + 0.1; s += step) {
          const sc = Math.min(s, sEnd);
          const smp = helpers.siliwangiEast.sampleAtS(sc);
          const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
          ptsIn.push(smp.pos.clone().addScaledVector(leftV, innerLat));
          ptsOut.push(smp.pos.clone().addScaledVector(leftV, outerLat));
          if (sc >= sEnd) break;
        }
        const n = ptsIn.length;
        if (n < 2) return;
        for (let i = 0; i < n; i++) {
          landPos.push(ptsIn[i].x, 0.088, ptsIn[i].z, ptsOut[i].x, 0.088, ptsOut[i].z);
          if (i < n - 1) {
            const a = vOff + i * 2;
            landIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
            edgePos.push(
              ptsIn[i].x, 0.11, ptsIn[i].z, ptsIn[i + 1].x, 0.11, ptsIn[i + 1].z,
              ptsOut[i].x, 0.11, ptsOut[i].z, ptsOut[i + 1].x, 0.11, ptsOut[i + 1].z
            );
          }
        }
        // End caps of acquisition corridor
        edgePos.push(
          ptsIn[0].x, 0.11, ptsIn[0].z, ptsOut[0].x, 0.11, ptsOut[0].z,
          ptsIn[n - 1].x, 0.11, ptsIn[n - 1].z, ptsOut[n - 1].x, 0.11, ptsOut[n - 1].z
        );
        vOff += n * 2;
      };
      const maxSilS = Math.min(helpers.siliwangiEast.totalLen - 8, 398);
      addLandBand(82, maxSilS, 4.1, 7.6);
      addLandBand(82, maxSilS, -4.1, -7.6);
      if (landIdx.length > 0) {
        const landGeo = new THREE.BufferGeometry();
        landGeo.setAttribute("position", new THREE.Float32BufferAttribute(landPos, 3));
        landGeo.setIndex(landIdx);
        landGeo.computeVertexNormals();
        const landMat = new THREE.MeshBasicMaterial({
          color: 0x3b82f6,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1.6,
          polygonOffsetUnits: -3.2,
          side: THREE.DoubleSide,
        });
        const landMesh = new THREE.Mesh(landGeo, landMat);
        landMesh.name = "alt3_land_acquisition_2200m2";
        landMesh.renderOrder = 3;
        refs.wideningGroup.add(landMesh);

        const edgeGeo = new THREE.BufferGeometry();
        edgeGeo.setAttribute("position", new THREE.Float32BufferAttribute(edgePos, 3));
        const edgeMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 });
        const edgeMesh = new THREE.LineSegments(edgeGeo, edgeMat);
        edgeMesh.name = "alt3_land_acquisition_border";
        edgeMesh.renderOrder = 4;
        refs.wideningGroup.add(edgeMesh);
      }
    }

    // 11D. ALT 4: FLYOVER UTARA-SELATAN MARGONDA-KARTINI (550m 4/2-T Elevasi +6.8m, Flush Ramp Touchdown & Seamless Markings!)
    const foDeckTex = makeFlyover4LaneTexture();
    const foDeckRibbon = createTexturedRibbon3D(flyoverHelper, 13.8, foDeckTex, 0.055, 0.0);
    foDeckRibbon.material.polygonOffset = true;
    foDeckRibbon.material.polygonOffsetFactor = -1;
    foDeckRibbon.material.polygonOffsetUnits = -1;
    refs.flyoverGroup.add(foDeckRibbon);
    // Prestressed Concrete Box Girder Underside + Tapered Parapets & Center Barrier (only rising once y >= 0.25m!)
    const foConcMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const foGirderMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const foGirderBucket = [];
    const foConcBucket = [];
    {
      const gPts = flyoverHelper.samples;
      const gDummy = new THREE.Object3D();
      for (let i = 0; i < gPts.length - 1; i++) {
        const p0 = gPts[i];
        const p1 = gPts[i + 1];
        const midY = (p0.y + p1.y) * 0.5;
        const d = new THREE.Vector3().subVectors(p1, p0);
        const horizLen = Math.hypot(d.x, d.z);
        if (horizLen < 0.1) continue;
        const dir = new THREE.Vector3(d.x, 0, d.z).normalize();
        const leftV = new THREE.Vector3(dir.z, 0, -dir.x);
        const rotY = rotYFromTangent(dir.x, dir.z);
        const slopePitch = Math.atan2(p1.y - p0.y, horizLen);

        if (midY >= 0.45) {
          const topY = midY - 0.28;
          const botY = Math.max(0.04, midY - 1.45);
          const h = Math.max(0.24, topY - botY);
          gDummy.position.set((p0.x + p1.x) * 0.5, botY + h * 0.5, (p0.z + p1.z) * 0.5);
          gDummy.rotation.set(0, rotY, slopePitch, "YXZ");
          gDummy.scale.set(horizLen + 0.18, h, 12.6);
          gDummy.updateMatrix();
          foGirderBucket.push(gDummy.matrix.clone());
        }

        // Taper parapets and center barrier smoothly after touchdown zone (midY >= 0.24m)
        if (midY >= 0.24) {
          const rampUpFactor = Math.min(1.0, (midY - 0.24) / 0.55);
          const sideH = 0.28 + 0.78 * rampUpFactor;
          const midX = (p0.x + p1.x) * 0.5;
          const midZ = (p0.z + p1.z) * 0.5;
          for (const lat of [-6.95, 6.95]) {
            gDummy.position.set(midX + leftV.x * lat, midY + sideH * 0.42, midZ + leftV.z * lat);
            gDummy.rotation.set(0, rotY, slopePitch, "YXZ");
            gDummy.scale.set(horizLen + 0.14, sideH, 0.48);
            gDummy.updateMatrix();
            foConcBucket.push(gDummy.matrix.clone());
          }
          const cenH = 0.22 + 0.52 * rampUpFactor;
          gDummy.position.set(midX, midY + cenH * 0.48, midZ);
          gDummy.rotation.set(0, rotY, slopePitch, "YXZ");
          gDummy.scale.set(horizLen + 0.14, cenH, 0.52);
          gDummy.updateMatrix();
          foConcBucket.push(gDummy.matrix.clone());
        }
      }
    }

    // Seamless Ground-Level Approach & Departure Markings Connected 100% Flush to Both Ramp Mouths!
    const foApronMat = new THREE.MeshLambertMaterial({ color: 0x363c44, side: THREE.DoubleSide });
    const foMarkWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const foMarkYellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const foMarkBucket = [];
    const lerp = (a, b, f) => a + (b - a) * f;

    // 11D-North: Connect Flyover North Ramp Mouth (s = FO_NORTH_RAMP_S) seamlessly out to s = FO_NORTH_RAMP_S + 88m on Margonda
    const sMargStart = Math.max(30, helpers.margMedian.closestS(foCoords[0][0], foCoords[0][1]));
    const sMargEnd = Math.min(helpers.margMedian.totalLen - 8, sMargStart + 88);
    // Flush asphalt transition apron reaching straight to concrete median nose (ZERO grass strip gap!)
    const apronNCrds = [];
    for (let s = sMargStart - 2; s <= Math.min(helpers.margMedian.totalLen - 8, sMargStart + 24); s += 3) {
      const smp = helpers.margMedian.sampleAtS(s);
      apronNCrds.push([smp.pos.x, -smp.pos.z]);
    }
    const apronNMesh = createSolidRibbon(apronNCrds, 13.8, 0.067, foApronMat);
    if (apronNMesh) refs.flyoverGroup.add(apronNMesh);
    // Center double-yellow median flares smoothly around the concrete median nose
    addVariableSolidLine(refs.flyoverGroup, helpers.margMedian, sMargStart - 2, sMargStart + 22, (f) => lerp(0.16, 0.62, Math.max(0, (f - 0.5) * 2)), 0.16, 0.082, foMarkYellowMat);
    addVariableSolidLine(refs.flyoverGroup, helpers.margMedian, sMargStart - 2, sMargStart + 22, (f) => -lerp(0.16, 0.62, Math.max(0, (f - 0.5) * 2)), 0.16, 0.082, foMarkYellowMat);
    // Outer solid white edge lines stay along outer pavement edge (NEVER crossing traffic lanes!)
    addVariableSolidLine(refs.flyoverGroup, helpers.margMedian, sMargStart - 1, sMargStart + 24, (f) => lerp(6.41, 6.75, f), 0.22, 0.083, foMarkWhiteMat);
    addVariableSolidLine(refs.flyoverGroup, helpers.margMedian, sMargStart - 1, sMargStart + 24, (f) => lerp(-6.41, -6.75, f), 0.22, 0.083, foMarkWhiteMat);
    // Continuous dashed lane dividers matching Flyover (+3.40m NB West, -3.40m SB East) blending seamlessly into outer surface lanes!
    addVariableDashedLine(foMarkBucket, helpers.margMedian, sMargStart, sMargEnd, (f) => lerp(3.40, 4.40, f), 3.2, 4.2, 0.16, 0.083);
    addVariableDashedLine(foMarkBucket, helpers.margMedian, sMargStart, sMargEnd, (f) => lerp(-3.40, -2.98, f), 3.2, 4.2, 0.16, 0.083);

    // 11D-South: Connect Flyover South Ramp Mouth (s = FO_SOUTH_RAMP_S) seamlessly out to s = FO_SOUTH_RAMP_S + 88m on Kartini
    const lastFoPt = foCoords[foCoords.length - 1];
    const sKartStart = Math.max(30, helpers.kartMedian.closestS(lastFoPt[0], lastFoPt[1]));
    const sKartEnd = Math.min(helpers.kartMedian.totalLen - 8, sKartStart + 88);
    const apronSCrds = [];
    for (let s = sKartStart - 2; s <= Math.min(helpers.kartMedian.totalLen - 8, sKartStart + 24); s += 3) {
      const smp = helpers.kartMedian.sampleAtS(s);
      apronSCrds.push([smp.pos.x, -smp.pos.z]);
    }
    const apronSMesh = createSolidRibbon(apronSCrds, 13.8, 0.067, foApronMat);
    if (apronSMesh) refs.flyoverGroup.add(apronSMesh);
    addVariableSolidLine(refs.flyoverGroup, helpers.kartMedian, sKartStart - 2, sKartStart + 20, (f) => lerp(0.16, 0.58, Math.max(0, (f - 0.5) * 2)), 0.16, 0.082, foMarkYellowMat);
    addVariableSolidLine(refs.flyoverGroup, helpers.kartMedian, sKartStart - 2, sKartStart + 20, (f) => -lerp(0.16, 0.58, Math.max(0, (f - 0.5) * 2)), 0.16, 0.082, foMarkYellowMat);
    addVariableSolidLine(refs.flyoverGroup, helpers.kartMedian, sKartStart - 1, sKartStart + 24, (f) => lerp(6.41, 6.65, f), 0.22, 0.083, foMarkWhiteMat);
    addVariableSolidLine(refs.flyoverGroup, helpers.kartMedian, sKartStart - 1, sKartStart + 24, (f) => lerp(-6.41, -6.65, f), 0.22, 0.083, foMarkWhiteMat);
    addVariableDashedLine(foMarkBucket, helpers.kartMedian, sKartStart, sKartEnd, (f) => lerp(3.40, 4.65, f), 3.2, 4.2, 0.16, 0.083);
    addVariableDashedLine(foMarkBucket, helpers.kartMedian, sKartStart, sKartEnd, (f) => lerp(-3.40, -3.67, f), 3.2, 4.2, 0.16, 0.083);
    flushPlaneBucket(refs.flyoverGroup, foMarkBucket, foMarkWhiteMat);

    const pierDummy = new THREE.Object3D();
    for (let s = 75; s < flyoverHelper.totalLen - 75; s += 34) {
      const smp = flyoverHelper.sampleAtS(s);
      if (smp.pos.y < 2.4) continue;
      if (Math.hypot(smp.pos.x - juncXY[0], -smp.pos.z - juncXY[1]) < 19) continue;
      const colH = smp.pos.y - 1.3;
      const pRot = rotYFromTangent(smp.dir.x, smp.dir.z);
      pierDummy.position.set(smp.pos.x, colH * 0.5, smp.pos.z);
      pierDummy.rotation.set(0, pRot, 0);
      pierDummy.scale.set(2.6, colH, 3.0);
      pierDummy.updateMatrix();
      foGirderBucket.push(pierDummy.matrix.clone());
      pierDummy.position.set(smp.pos.x, colH + 0.3, smp.pos.z);
      pierDummy.scale.set(2.8, 1.25, 11.8);
      pierDummy.updateMatrix();
      foConcBucket.push(pierDummy.matrix.clone());
    }
    flushBoxBucket(refs.flyoverGroup, foGirderBucket, foGirderMat);
    flushBoxBucket(refs.flyoverGroup, foConcBucket, foConcMat);
    refs.flyoverGroup.visible = false;

    // 12. REALISTIC CONTEXT LANDMARKS (Pos Polisi, Linear Taman Tribhuana, INTERAKSI SPACE, KPP, Shell - Merged!)
    const posPos = { dx: 35.5, dy: 13.8 };
    const posPolMat4 = makeGroupMatrix(pt(posPos.dx, posPos.dy, 0), 0.52);
    const ppRoofCone = new THREE.ConeGeometry(3.4, 1.2, 4);
    staticLandmarkParts.push(
      { geo: UNIT_BOX_GEO, sx: 4.2, sy: 3.0, sz: 3.2, y: 1.5, color: 0xf8fafc, parentMatrix: posPolMat4 },
      { geo: UNIT_BOX_GEO, sx: 4.3, sy: 0.6, sz: 3.3, y: 2.65, color: 0x1d4ed8, parentMatrix: posPolMat4 },
      { geo: ppRoofCone, y: 3.55, ry: Math.PI / 4, color: 0x1e3a8a, parentMatrix: posPolMat4 }
    );

    // LINEAR TAMAN RA. TRIBHUANA WIJAYATUNGGA DEWI (Blends naturally over Satellite foliage!)
    const tamanPoly = geomData?.taman_tribhuana_poly || [[-48, -24], [-38, -14], [4, 44], [24, 74], [15, 81], [-7, 50], [-48, -6], [-56, -18]];
    const tamanShape = new THREE.Shape();
    tamanPoly.forEach(([x, y], i) => (i === 0 ? tamanShape.moveTo(x, y) : tamanShape.lineTo(x, y)));
    tamanShape.closePath();
    const tamanGeo = new THREE.ShapeGeometry(tamanShape);
    tamanGeo.rotateX(-Math.PI / 2);
    const tamanMesh = new THREE.Mesh(tamanGeo, new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.94, transparent: true, opacity: 0.24 }));
    tamanMesh.position.y = 0.036;
    scene.add(tamanMesh);

    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
    const treeCrownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const treePlacements = [];
    function addTree(dx, dy, scale = 1.0) {
      treePlacements.push({ pos: pt(dx, dy, 0), scale });
    }

    // Lush linear trees along Taman Ra. Tribhuana (west of Underpass)
    for (let i = 0; i < 12; i++) {
      const f = i / 11;
      const tx = -46 + f * 66;
      const ty = -14 + f * 90;
      addTree(tx, ty, 1.05 + (i % 3) * 0.18);
    }
    // Signature Big Shade Trees on NE corner (behind Pos Polisi / Margonda BKi, clearly visible on Google Maps!)
    addTree(32.5, 4.0, 1.75);
    addTree(38.0, 0.5, 1.55);
    addTree(28.5, 8.0, 1.35);
    // Trees on SE edge along Free Left Slip Lane & Siliwangi south sidewalk
    addTree(2.0, -32.0, 1.25);
    addTree(14.0, -32.0, 1.3);
    addTree(25.0, -30.5, 1.25);

    if (treePlacements.length > 0) {
      const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6), treeTrunkMat, treePlacements.length);
      const crownInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.9, 1), treeCrownMat, treePlacements.length);
      crownInst.castShadow = true;
      const tDummy = new THREE.Object3D();
      const colDark = new THREE.Color(0x1f6f43);
      const colLight = new THREE.Color(0x2d8a52);
      treePlacements.forEach((tp, i) => {
        tDummy.position.set(tp.pos.x, 1.2 * tp.scale, tp.pos.z);
        tDummy.rotation.set(0, i * 0.7, 0);
        tDummy.scale.set(tp.scale, tp.scale, tp.scale);
        tDummy.updateMatrix();
        trunkInst.setMatrixAt(i, tDummy.matrix);
        tDummy.position.set(tp.pos.x, 3.2 * tp.scale, tp.pos.z);
        tDummy.updateMatrix();
        crownInst.setMatrixAt(i, tDummy.matrix);
        crownInst.setColorAt(i, tp.scale > 1.2 ? colDark : colLight);
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
      scene.add(trunkInst, crownInst);
    }

    // Contextual Landmark Buildings (INTERAKSI SPACE, KPP Pratama, Shell Siliwangi -> Merged into staticLandmarkParts!)
    const interPos = geomData?.landmarks?.interaksi_space || { dx: 128, dy: 146 };
    const interMat4 = makeGroupMatrix(pt(interPos.dx, interPos.dy, 0), 0.54);
    staticLandmarkParts.push(
      { geo: UNIT_BOX_GEO, sx: 20, sy: 7.5, sz: 13, y: 3.75, color: 0xf8fafc, parentMatrix: interMat4 },
      { geo: UNIT_BOX_GEO, sx: 20.6, sy: 0.7, sz: 3.2, y: 4.4, z: -7.0, color: 0x0f172a, parentMatrix: interMat4 }
    );
    const iSign = new THREE.Mesh(
      new THREE.BoxGeometry(10.0, 1.35, 0.25),
      new THREE.MeshBasicMaterial({ map: makeSignTexture("#111827", "#f8fafc", "INTERAKSI SPACE", "COFFEE & MERGE ZONE") })
    );
    iSign.position.set(0, 6.4, -6.7);
    const interSignGrp = new THREE.Group();
    interSignGrp.add(iSign);
    interSignGrp.position.copy(pt(interPos.dx, interPos.dy, 0));
    interSignGrp.rotation.y = 0.54;
    scene.add(interSignGrp);

    const kppPos = geomData?.landmarks?.kpp_sawangan || { dx: 125, dy: -52 };
    const kppMat4 = makeGroupMatrix(pt(kppPos.dx, kppPos.dy, 0), 0);
    staticLandmarkParts.push(
      { geo: UNIT_BOX_GEO, sx: 24, sy: 10.5, sz: 15, y: 5.25, color: 0xe2e8f0, parentMatrix: kppMat4 },
      { geo: UNIT_BOX_GEO, sx: 24.6, sy: 1.0, sz: 15.6, y: 10.8, color: 0x1d4ed8, parentMatrix: kppMat4 }
    );

    const shellPos = geomData?.landmarks?.shell_siliwangi || { dx: 274, dy: -26 };
    const shellMat4 = makeGroupMatrix(pt(shellPos.dx, shellPos.dy, 0), 0);
    staticLandmarkParts.push(
      { geo: UNIT_BOX_GEO, sx: 14, sy: 0.8, sz: 9, y: 5.0, color: 0xfacc15, parentMatrix: shellMat4 },
      { geo: UNIT_BOX_GEO, sx: 14.2, sy: 0.3, sz: 9.2, y: 5.55, color: 0xdc2626, parentMatrix: shellMat4 },
      { geo: UNIT_BOX_GEO, sx: 0.65, sy: 5.0, sz: 0.65, x: -4.2, y: 2.5, color: 0xf8fafc, parentMatrix: shellMat4 },
      { geo: UNIT_BOX_GEO, sx: 0.65, sy: 5.0, sz: 0.65, x: 4.2, y: 2.5, color: 0xf8fafc, parentMatrix: shellMat4 }
    );

    // 12B. 4 GREEN 3D RPPJ OVERHEAD CANTILEVER SIGNS (Poles in staticLandmarkParts, Faces in 1 Single Atlas Draw Call!)
    const rppjSpecs = [
      {
        helper: helpers.margondaSB, s: helpers.margondaSB.totalLen - 78, latPost: 5.8, armDir: -1,
        line1: "↓  JL. RAYA KARTINI", sub1: "St. Depok Lama · GDC · Citayam",
        line2: "←  JL. SILIWANGI", sub2: "RS Hermina · Jemb. Panus · Sukmajaya",
      },
      {
        helper: helpers.kartiniNB, s: helpers.kartiniNB.totalLen - 72, latPost: -5.2, armDir: 1,
        line1: "↑  JL. MARGONDA RAYA", sub1: "Balai Kota · ITC Depok · UI · Jakarta",
        line2: "→  JL. SILIWANGI", sub2: "RS Hermina · Jemb. Panus · Sukmajaya",
      },
      {
        helper: helpers.siliwangiEast, s: 58, latPost: -6.6, armDir: -1, flipHeading: true,
        line1: "→  JL. MARGONDA RAYA", sub1: "Balai Kota · Depok Baru · Jakarta",
        line2: "←  JL. RAYA KARTINI", sub2: "Belok Kiri Langsung · GDC · Citayam",
      },
      {
        helper: helpers.margondaNB, s: sMergeOnMargondaNB - 12, latPost: 13.0, armDir: -1,
        line1: "↑  JL. MARGONDA RAYA", sub1: "Balai Kota · UI · Jakarta",
        line2: "↗  PENYATUAN UNDERPASS", sub2: "Dari Jl. Dewi Sartika · Zipper Merge",
      },
    ];
    const rppjPos = [], rppjNorm = [], rppjUv = [], rppjIdx = [];
    let rppjV = 0;
    const rppjTmpMat = new THREE.Matrix4();
    const rppjBoxGeo = new THREE.PlaneGeometry(6.6, 2.6);
    rppjSpecs.forEach((rp, ti) => {
      const smp = rp.helper.sampleAtS(Math.max(8, Math.min(rp.helper.totalLen - 8, rp.s)));
      const dX = rp.flipHeading ? -smp.dir.x : smp.dir.x;
      const dZ = rp.flipHeading ? -smp.dir.z : smp.dir.z;
      const leftX = dZ;
      const leftZ = -dX;
      const postPos = new THREE.Vector3(smp.pos.x + leftX * rp.latPost, 0, smp.pos.z + leftZ * rp.latPost);
      refs.poleAuditCoords.push({ kind: "rppj", id: `rppj_${ti}`, x: postPos.x + dZ * 0.0, y: -postPos.z });
      const rotY = rotYFromTangent(dX, dZ);
      const rpMat4 = makeGroupMatrix(postPos, rotY);
      const armZ = rp.armDir * 2.8;
      // Pole & cantilever arm placed strictly BEHIND sign panel (x = +0.28) so ZERO bar crosses the text face!
      staticLandmarkParts.push(
        { geo: UNIT_BOX_GEO, sx: 0.30, sy: 7.4, sz: 0.30, x: 0.28, y: 3.7, color: 0x334155, parentMatrix: rpMat4 },
        { geo: UNIT_BOX_GEO, sx: 0.22, sy: 0.22, sz: 6.0, x: 0.28, y: 7.15, z: armZ, color: 0x334155, parentMatrix: rpMat4 },
        { geo: UNIT_BOX_GEO, sx: 0.18, sy: 0.18, sz: 5.8, x: 0.26, y: 5.65, z: armZ, color: 0x475569, parentMatrix: rpMat4 },
        { geo: UNIT_BOX_GEO, sx: 0.14, sy: 2.74, sz: 6.76, x: 0.04, y: 6.4, z: armZ * 1.12, color: 0x064e3b, parentMatrix: rpMat4 }
      );
      // Sign face strictly in front of backing (-X in local rotY frame -> rotation.y = -PI/2)
      const faceLocal = new THREE.Object3D();
      faceLocal.position.set(-0.05, 6.4, armZ * 1.12);
      faceLocal.rotation.y = -Math.PI / 2;
      faceLocal.updateMatrix();
      rppjTmpMat.multiplyMatrices(rpMat4, faceLocal.matrix);
      const fGeo = rppjBoxGeo.clone();
      fGeo.applyMatrix4(rppjTmpMat);
      const pAttr = fGeo.attributes.position;
      const nAttr = fGeo.attributes.normal;
      const uAttr = fGeo.attributes.uv;
      const col = ti % 2;
      const row = Math.floor(ti / 2);
      const u0 = col * 0.5 + 0.002, u1 = (col + 1) * 0.5 - 0.002;
      const v1 = 1 - row * 0.5 - 0.003, v0 = 1 - (row + 1) * 0.5 + 0.003;
      for (let k = 0; k < pAttr.count; k++) {
        rppjPos.push(pAttr.getX(k), pAttr.getY(k), pAttr.getZ(k));
        rppjNorm.push(nAttr.getX(k), nAttr.getY(k), nAttr.getZ(k));
        rppjUv.push(u0 + uAttr.getX(k) * (u1 - u0), v0 + uAttr.getY(k) * (v1 - v0));
      }
      const fIdx = fGeo.index;
      for (let k = 0; k < fIdx.count; k++) rppjIdx.push(rppjV + fIdx.getX(k));
      rppjV += pAttr.count;
      fGeo.dispose();
    });
    rppjBoxGeo.dispose();
    if (rppjV > 0) {
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute("position", new THREE.Float32BufferAttribute(rppjPos, 3));
      rGeo.setAttribute("normal", new THREE.Float32BufferAttribute(rppjNorm, 3));
      rGeo.setAttribute("uv", new THREE.Float32BufferAttribute(rppjUv, 2));
      rGeo.setIndex(rppjIdx);
      const rMat = new THREE.MeshBasicMaterial({ map: makeRppjAtlasTexture(rppjSpecs) });
      scene.add(new THREE.Mesh(rGeo, rMat));
    }

    tuguConeGeo.dispose();
    ppRoofCone.dispose();

    // 13. PJU LED STREETLIGHTS (Poles & arms merged into staticLandmarkParts -> ZERO extra draw calls!) + NIGHT GLOW
    refs.pjuLampMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const pjuSpecs = [];
    function queuePjuPole(pos3, rotY, dualArm = false) {
      pjuSpecs.push({ pos: pos3.clone(), rotY, dualArm });
    }
    // Median Jl. Margonda Raya (Utara, termasuk area Simpang 3 & Zona Merge INTERAKSI SPACE)
    for (let s = 38; s < helpers.margondaNB.totalLen - 25; s += 46) {
      const smp = helpers.margondaNB.sampleAtS(s);
      const rightV = new THREE.Vector3(-smp.dir.z, 0, smp.dir.x);
      queuePjuPole(smp.pos.clone().addScaledVector(rightV, s < sMergeOnMargondaNB ? 5.2 : 6.0), rotYFromTangent(smp.dir.x, smp.dir.z), true);
    }
    // Median Jl. Raya Kartini (Selatan)
    for (let s = 48; s < helpers.kartiniSB.totalLen - 30; s += 54) {
      const smp = helpers.kartiniSB.sampleAtS(s);
      const rightV = new THREE.Vector3(-smp.dir.z, 0, smp.dir.x);
      queuePjuPole(smp.pos.clone().addScaledVector(rightV, 4.65), rotYFromTangent(smp.dir.x, smp.dir.z), true);
    }
    // Sisi Jl. Siliwangi (Timur, dari mulut simpang hingga koridor timur)
    for (let s = 22; s < helpers.siliwangiEast.totalLen - 25; s += 52) {
      const smp = helpers.siliwangiEast.sampleAtS(s);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      queuePjuPole(smp.pos.clone().addScaledVector(leftV, -6.2), rotYFromTangent(smp.dir.x, smp.dir.z) + Math.PI, false);
    }
    // Tepi Barat Underpass Dewi Sartika & Sudut Simpang 3 / Pulau Tugu Jam (0 tiang di badan aspal!)
    for (let s = 24; s < helpers.upRamp.totalLen - 20; s += 52) {
      const smp = helpers.upRamp.sampleAtS(s);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const latOut = s > 200 ? 7.5 : 5.4;
      const pPos = smp.pos.clone().addScaledVector(leftV, latOut);
      refs.poleAuditCoords.push({ kind: "pju_side", id: `up_${s}`, x: pPos.x, y: -pPos.z });
      queuePjuPole(pPos, rotYFromTangent(smp.dir.x, smp.dir.z), false);
    }
    refs.poleAuditCoords.push({ kind: "pju_side", id: "pulau_pju", x: 14.5, y: -18.5 });
    queuePjuPole(pt(14.5, -18.5, 0.24), 0.52, false);
    refs.poleAuditCoords.push({ kind: "pju_side", id: "north_corner_pju", x: 33.8, y: 8.5 });
    queuePjuPole(pt(33.8, 8.5, 0), 2.1, false);

    refs.pjuPositions = pjuSpecs;
    if (pjuSpecs.length > 0) {
      const pDummy = new THREE.Object3D();
      const lampList = [];
      pjuSpecs.forEach((sp) => {
        pDummy.position.set(sp.pos.x, sp.pos.y + 3.6, sp.pos.z);
        pDummy.rotation.set(0, sp.rotY, 0);
        pDummy.scale.set(0.20, 7.2, 0.20);
        pDummy.updateMatrix();
        staticLandmarkParts.push({ geo: UNIT_BOX_GEO, color: 0x334155, parentMatrix: pDummy.matrix.clone() });

        const armSides = sp.dualArm ? [1, -1] : [1];
        for (const sgn of armSides) {
          const sinR = Math.sin(sp.rotY);
          const cosR = Math.cos(sp.rotY);
          const ax = sp.pos.x + sinR * (0.95 * sgn);
          const az = sp.pos.z + cosR * (0.95 * sgn);
          pDummy.position.set(ax, sp.pos.y + 7.1, az);
          pDummy.rotation.set(0, sp.rotY, 0);
          pDummy.scale.set(0.12, 0.10, 2.2);
          pDummy.updateMatrix();
          staticLandmarkParts.push({ geo: UNIT_BOX_GEO, color: 0x334155, parentMatrix: pDummy.matrix.clone() });

          const lx = sp.pos.x + sinR * (2.0 * sgn);
          const lz = sp.pos.z + cosR * (2.0 * sgn);
          lampList.push({ x: lx, y: sp.pos.y + 6.96, z: lz, groundY: Math.max(0.098, sp.pos.y + 0.098), rotY: sp.rotY });
        }
      });

      const lampInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.38, 0.16, 0.82), refs.pjuLampMat, lampList.length);
      refs.pjuPoolMat = new THREE.MeshBasicMaterial({
        map: makePjuPoolTexture(),
        color: 0xffe49a,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      refs.pjuConeMat = new THREE.MeshBasicMaterial({
        map: makePjuConeTexture(),
        color: 0xfef08a,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      refs.pjuBulbGlowMat = new THREE.MeshBasicMaterial({
        map: makePjuPoolTexture(),
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const lmExtraPools = [
        { p: pt(shellPos.dx, shellPos.dy, 0.11), s: 24.0 },
        { p: pt(interPos.dx, interPos.dy, 0.11), s: 26.0 },
        { p: pt(posPos.dx, posPos.dy, 0.11), s: 12.0 },
        { p: pt(tuguPos.dx, tuguPos.dy, 0.34), s: 14.0 },
      ];
      const poolInst = new THREE.InstancedMesh(UNIT_PLANE_GEO, refs.pjuPoolMat, lampList.length + lmExtraPools.length);
      const coneGeo = new THREE.CylinderGeometry(0.32, 5.4, 6.85, 12, 1, true);
      const coneInst = new THREE.InstancedMesh(coneGeo, refs.pjuConeMat, lampList.length);
      const bulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.46, 8, 6), refs.pjuBulbGlowMat, lampList.length);

      lampList.forEach((lp, i) => {
        pDummy.position.set(lp.x, lp.y, lp.z);
        pDummy.rotation.set(0, lp.rotY, 0);
        pDummy.scale.set(1, 1, 1);
        pDummy.updateMatrix();
        lampInst.setMatrixAt(i, pDummy.matrix);

        pDummy.position.set(lp.x, lp.groundY, lp.z);
        pDummy.rotation.set(0, 0, 0);
        pDummy.scale.set(22.0, 1, 22.0);
        pDummy.updateMatrix();
        poolInst.setMatrixAt(i, pDummy.matrix);

        pDummy.position.set(lp.x, lp.groundY + 3.42, lp.z);
        pDummy.rotation.set(0, 0, 0);
        pDummy.scale.set(1, 1, 1);
        pDummy.updateMatrix();
        coneInst.setMatrixAt(i, pDummy.matrix);

        pDummy.position.set(lp.x, lp.y - 0.08, lp.z);
        pDummy.scale.set(1, 0.55, 1);
        pDummy.updateMatrix();
        bulbInst.setMatrixAt(i, pDummy.matrix);
      });
      lmExtraPools.forEach((ep, k) => {
        pDummy.position.copy(ep.p);
        pDummy.rotation.set(0, 0, 0);
        pDummy.scale.set(ep.s, 1, ep.s);
        pDummy.updateMatrix();
        poolInst.setMatrixAt(lampList.length + k, pDummy.matrix);
      });
      lampInst.instanceMatrix.needsUpdate = true;
      poolInst.instanceMatrix.needsUpdate = true;
      coneInst.instanceMatrix.needsUpdate = true;
      bulbInst.instanceMatrix.needsUpdate = true;

      scene.add(lampInst);
      refs.pjuGlowGroup.add(poolInst, coneInst, bulbInst);
      refs.pjuGlowGroup.visible = false;
      scene.add(refs.pjuGlowGroup);
    }

    // Flush ALL static landmarks, medians, retaining walls, gantries, RPPJ & PJU poles into ONE single Mesh draw call!
    scene.add(mergeStaticPartsToMesh(staticLandmarkParts, 0.65, 0.12));

    // 14. 1,300+ EXACT OSM BUILDING FOOTPRINTS + REALISTIC NIGHT LIT WINDOWS (1 Batched Mesh!)
    const wallPos = [], wallNorm = [], wallCol = [];
    const winPos = [], winCol = [];
    const palettes = [
      [0.88, 0.90, 0.92], [0.83, 0.86, 0.90], [0.90, 0.85, 0.79], [0.79, 0.83, 0.88],
    ];
    const roofPal = [
      [0.64, 0.32, 0.24], [0.56, 0.36, 0.27], [0.44, 0.49, 0.56], [0.58, 0.41, 0.28],
    ];
    const winPal = [
      [1.0, 0.91, 0.62],  // Warm tungsten residential yellow
      [0.99, 0.84, 0.46], // Cozy amber house light
      [1.0, 0.97, 0.84],  // Warm shopfront white
      [0.86, 0.94, 1.0],  // Soft office cool white
    ];

    function pushQuadVerts(posArr, colArr, pA, pB, pC, pD, rgb) {
      posArr.push(
        pA[0], pA[1], pA[2], pB[0], pB[1], pB[2], pC[0], pC[1], pC[2],
        pA[0], pA[1], pA[2], pC[0], pC[1], pC[2], pD[0], pD[1], pD[2]
      );
      for (let k = 0; k < 6; k++) colArr.push(rgb[0], rgb[1], rgb[2]);
    }

    (geomData?.buildings || []).forEach((b, idx) => {
      const ring = b.poly;
      if (!ring || ring.length < 3) return;
      const area = b.area || 45;
      const dist = Math.hypot(b.cx || 0, b.cy || 0);
      // Realistic shophouse / commercial building heights (keeps Siliwangi corridor views open & realistic!)
      const isNearSiliwangiSouth = (b.cx || 0) > 25 && (b.cx || 0) < 280 && (b.cy || 0) < -15 && (b.cy || 0) > -115;
      let h = area > 400 ? 8.8 + (idx % 3) * 1.4 : area > 140 ? 6.2 + (idx % 3) * 1.0 : dist < 240 ? 4.6 + (idx % 3) * 0.9 : 4.0 + (idx % 2) * 0.9;
      if (isNearSiliwangiSouth) h = Math.min(h, 7.6);
      const wCol = palettes[idx % palettes.length];
      const rCol = roofPal[idx % roofPal.length];
      const pts3 = ring.map(([dx, dy]) => pt(dx, dy, 0));

      // Compute centroid to orient outward facade normals accurately for night windows
      let cX = 0, cZ = 0;
      for (let i = 0; i < pts3.length; i++) { cX += pts3[i].x; cZ += pts3[i].z; }
      cX /= pts3.length; cZ /= pts3.length;
      const floors = Math.max(1, Math.min(4, Math.floor((h - 0.8) / 2.65)));

      for (let i = 0; i < pts3.length; i++) {
        const p0 = pts3[i];
        const p1 = pts3[(i + 1) % pts3.length];
        const ex = p1.x - p0.x, ez = p1.z - p0.z;
        const len = Math.hypot(ex, ez) || 1;
        let nx = ez / len, nz = -ex / len;
        const shade = 0.88 + 0.12 * Math.abs(nx);
        const verts = [
          [p0.x, 0, p0.z], [p1.x, 0, p1.z], [p1.x, h, p1.z],
          [p0.x, 0, p0.z], [p1.x, h, p1.z], [p0.x, h, p0.z],
        ];
        verts.forEach((v) => {
          wallPos.push(v[0], v[1], v[2]);
          wallNorm.push(nx, 0, nz);
          wallCol.push(wCol[0] * shade, wCol[1] * shade, wCol[2] * shade);
        });

        // Generate realistic glowing windows along exterior facade walls (skip short edges < 2.6m)
        if (len >= 2.6) {
          const midX = (p0.x + p1.x) * 0.5;
          const midZ = (p0.z + p1.z) * 0.5;
          if ((midX - cX) * nx + (midZ - cZ) * nz < 0) { nx = -nx; nz = -nz; }
          const tx = ex / len, tz = ez / len;
          const bayPitch = 2.6;
          const bays = Math.min(9, Math.floor((len - 0.9) / bayPitch));
          const startOff = (len - bays * bayPitch) * 0.5 + bayPitch * 0.5;
          const litThreshold = dist < 240 ? 62 : 48;

          for (let fl = 0; fl < floors; fl++) {
            const y0 = 1.15 + fl * 2.55;
            const y1 = Math.min(h - 0.55, y0 + 1.12);
            if (y1 - y0 < 0.55) continue;
            for (let bIdx = 0; bIdx < bays; bIdx++) {
              const seed = ((idx * 37 + i * 19 + fl * 29 + bIdx * 13) & 0x7fffffff) % 100;
              if (seed >= litThreshold) continue;
              const along = startOff + bIdx * bayPitch;
              const hw = 0.58;
              const ax = p0.x + tx * (along - hw) + nx * 0.11;
              const az = p0.z + tz * (along - hw) + nz * 0.11;
              const bx = p0.x + tx * (along + hw) + nx * 0.11;
              const bz = p0.z + tz * (along + hw) + nz * 0.11;
              const cPick = winPal[(idx + fl + bIdx) % (area > 220 ? 4 : 3)];
              pushQuadVerts(winPos, winCol, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], cPick);
            }
          }
        }
      }

      // Ear-clipping triangulation handles ALL concave (L/U/notched) OSM footprints with ZERO z-fighting artifacts!
      const contour = pts3.map((p) => new THREE.Vector2(p.x, p.z));
      const faces = THREE.ShapeUtils.triangulateShape(contour, []);
      for (let f = 0; f < faces.length; f++) {
        const [ia, ib, ic] = faces[f];
        const pa = pts3[ia], pb = pts3[ib], pc = pts3[ic];
        if (!pa || !pb || !pc) continue;
        [[pa.x, h, pa.z], [pb.x, h, pb.z], [pc.x, h, pc.z]].forEach((v) => {
          wallPos.push(v[0], v[1], v[2]);
          wallNorm.push(0, 1, 0);
          wallCol.push(rCol[0], rCol[1], rCol[2]);
        });
      }
    });

    if (wallPos.length > 0) {
      const bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.Float32BufferAttribute(wallPos, 3));
      bg.setAttribute("normal", new THREE.Float32BufferAttribute(wallNorm, 3));
      bg.setAttribute("color", new THREE.Float32BufferAttribute(wallCol, 3));
      const bMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      refs.osmBuildingsMesh = new THREE.Mesh(bg, bMat);
      refs.osmBuildingsMesh.castShadow = true;
      refs.osmBuildingsMesh.receiveShadow = true;
      scene.add(refs.osmBuildingsMesh);
    }

    // 14B. REALISTIC NIGHT LIGHTING FOR HOUSES, BUILDINGS & KEY LANDMARKS (ONLY 2 DRAW CALLS!)
    refs.nightWinMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    if (winPos.length > 0) {
      const wg = new THREE.BufferGeometry();
      wg.setAttribute("position", new THREE.Float32BufferAttribute(winPos, 3));
      wg.setAttribute("color", new THREE.Float32BufferAttribute(winCol, 3));
      refs.osmNightWindowsMesh = new THREE.Mesh(wg, refs.nightWinMat);
      refs.nightBuildingsGroup.add(refs.osmNightWindowsMesh);
    }

    // Illuminated Landmark Windows & Architectural Accent Glow (INTERAKSI, KPP, Shell, Pos Polisi, Tugu Jam -> 1 Mesh!)
    const lmGlowParts = [];
    // INTERAKSI SPACE warm cafe storefront glass + canopy under-glow
    lmGlowParts.push(
      { geo: UNIT_BOX_GEO, sx: 18.2, sy: 2.3, sz: 13.24, y: 2.0, color: 0xfef3c7, parentMatrix: interMat4 },
      { geo: UNIT_BOX_GEO, sx: 17.8, sy: 1.5, sz: 13.24, y: 5.5, color: 0xfde68a, parentMatrix: interMat4 },
      { geo: UNIT_BOX_GEO, sx: 19.8, sy: 0.14, sz: 2.6, y: 4.02, z: -7.0, color: 0xfffbeb, parentMatrix: interMat4 }
    );
    // KPP Pratama Depok Sawangan 3-floor office window bands
    for (const fy of [2.3, 5.4, 8.3]) {
      lmGlowParts.push({ geo: UNIT_BOX_GEO, sx: 22.4, sy: 1.35, sz: 15.22, y: fy, color: fy > 7 ? 0xe0f2fe : 0xfef3c7, parentMatrix: kppMat4 });
    }
    // SPBU Shell Siliwangi bright LED canopy underside
    lmGlowParts.push({ geo: UNIT_BOX_GEO, sx: 13.4, sy: 0.18, sz: 8.4, y: 4.56, color: 0xfffbeb, parentMatrix: shellMat4 });
    // Pos Polisi glowing guard booth windows
    lmGlowParts.push({ geo: UNIT_BOX_GEO, sx: 3.6, sy: 1.05, sz: 3.36, y: 1.65, color: 0xe0f2fe, parentMatrix: posPolMat4 });
    // Tugu Jam Margonda warm architectural uplight collar
    lmGlowParts.push(
      { geo: UNIT_BOX_GEO, sx: 2.28, sy: 0.24, sz: 2.28, y: 4.92, color: 0xfde68a, parentMatrix: tuguMat4 },
      { geo: UNIT_BOX_GEO, sx: 2.55, sy: 0.22, sz: 2.55, y: 8.15, color: 0xfef08a, parentMatrix: tuguMat4 }
    );
    const lmGlowMesh = mergeStaticPartsToMesh(lmGlowParts, 1.0, 0.0);
    lmGlowMesh.material = refs.nightWinMat;
    lmGlowMesh.castShadow = false;
    lmGlowMesh.receiveShadow = false;
    refs.nightBuildingsGroup.add(lmGlowMesh);

    refs.nightBuildingsGroup.visible = false;
    scene.add(refs.nightBuildingsGroup);

    // 15. QUEUE & MERGE CORRIDOR HEATMAP OVERLAY (3 Approach Strips + Soft Radial Merge Halo, Default ON!)
    const queueTex = makeQueueCorridorTexture();
    const mergeHaloTex = makeSoftRadialHeatTexture();

    // 15A. North approach (Jl. Margonda SB): behind RHK North upstream 140m
    const qNorthPts = [];
    const sNorthHead = Math.max(12, sZebraNorth - 9.2);
    const sNorthTail = Math.max(4, sNorthHead - 140.0);
    for (let s = sNorthHead; s >= sNorthTail; s -= 4.5) {
      const smp = helpers.margondaSB.sampleAtS(s);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      qNorthPts.push(smp.pos.clone().addScaledVector(leftV, -0.35));
    }
    // (qNorthMesh merged into qCombinedMesh below)

    // 15B. South approach (Jl. Raya Kartini NB): behind stop line upstream 135m
    const qSouthPts = [];
    const sSouthHead = Math.max(12, sZebraSouth - 4.2);
    const sSouthTail = Math.max(4, sSouthHead - 135.0);
    for (let s = sSouthHead; s >= sSouthTail; s -= 4.5) {
      const smp = helpers.kartiniNB.sampleAtS(s);
      qSouthPts.push(smp.pos.clone());
    }
    // (qSouthMesh merged into qCombinedMesh below)

    // 15C. East approach (Jl. Siliwangi WB): behind RHK East along WB lanes upstream 135m
    const qEastPts = [];
    const sEastHead = Math.max(4, sZebraEast - 10.2);
    for (let s = sEastHead; s >= 2; s -= 4.5) {
      const smp = helpers.siliwangiMouthWB.sampleAtS(s);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      qEastPts.push(smp.pos.clone().addScaledVector(leftV, -0.35));
    }
    for (let s = 4; s <= 135; s += 5.0) {
      const smp = helpers.siliwangiEast.sampleAtS(s);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const latShift = -0.35 + (-2.05 - -0.35) * Math.min(1, s / 22.0);
      qEastPts.push(smp.pos.clone().addScaledVector(leftV, latShift));
    }
    // (qEastMesh merged into qCombinedMesh below)

    // 15C2. Underpass Dewi Sartika exit ramp queue corridor (1:1 physical queue upstream from Merge Nose!)
    const qMergeUpPts = [];
    const sUpHead = Math.max(4, helpers.upRamp.totalLen - 2.0);
    const sUpTail = Math.max(4, sUpHead - 168.0);
    for (let s = sUpHead; s >= sUpTail; s -= 4.5) {
      const smp = helpers.upRamp.sampleAtS(s);
      qMergeUpPts.push(smp.pos.clone());
    }
    // 15C3. Combine all 4 queue ribbons into ONE single draw-call vertex-color mesh (-3 draw calls on Day/Sunset/Night/Rain!)
    function buildCombinedQueueMesh(slotDefs, tex) {
      const posArr = [];
      const uvArr = [];
      const colArr = [];
      const idxArr = [];
      const slots = {};
      let vCursor = 0;

      for (const def of slotDefs) {
        if (!def.pts || def.pts.length < 2) continue;
        const curve = new THREE.CatmullRomCurve3(def.pts, false, "centripetal", 0.35);
        const totalLen = Math.max(4, curve.getLength());
        const segCount = Math.max(12, Math.round(totalLen / 3.5));
        const samples = curve.getPoints(segCount);
        const startVert = vCursor;
        let dist = 0;

        for (let i = 0; i < segCount; i++) {
          const pA = samples[i];
          const pB = samples[i + 1];
          const segLen = pA.distanceTo(pB);
          const d = new THREE.Vector3().subVectors(pB, pA);
          d.y = 0;
          if (d.lengthSq() < 1e-6) d.set(1, 0, 0);
          d.normalize();
          const perp = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(def.widthM * 0.5);
          const yA = def.usePointY ? (pA.y + def.yHeight) : def.yHeight;
          const yB = def.usePointY ? (pB.y + def.yHeight) : def.yHeight;

          const aL = [pA.x + perp.x, yA, pA.z + perp.z];
          const aR = [pA.x - perp.x, yA, pA.z - perp.z];
          const bL = [pB.x + perp.x, yB, pB.z + perp.z];
          const bR = [pB.x - perp.x, yB, pB.z - perp.z];

          posArr.push(...aL, ...aR, ...bL, ...bR);
          const v0 = dist * 0.09;
          dist += segLen;
          const v1 = dist * 0.09;
          uvArr.push(0, v0, 1, v0, 0, v1, 1, v1);
          for (let k = 0; k < 4; k++) colArr.push(0.96, 0.62, 0.04);
          idxArr.push(vCursor, vCursor + 1, vCursor + 2, vCursor + 1, vCursor + 3, vCursor + 2);
          vCursor += 4;
        }
        slots[def.key] = {
          key: def.key,
          startVert,
          segCount,
          totalLen,
          visible: false,
          activeSegs: 0,
          renderOrder: 5,
        };
      }

      const geo = new THREE.BufferGeometry();
      const basePos = new Float32Array(posArr);
      const livePos = new Float32Array(posArr.length); // starts hidden (collapsed to 0)
      const colBuf = new Float32Array(colArr);
      geo.setAttribute("position", new THREE.BufferAttribute(livePos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvArr, 2));
      geo.setAttribute("color", new THREE.BufferAttribute(colBuf, 3));
      geo.setIndex(idxArr);
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 600);

      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        vertexColors: true,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2.5,
        polygonOffsetUnits: -5,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 5;
      mesh.frustumCulled = false;
      mesh.userData = { basePos, slots };
      return mesh;
    }

    const qCombinedMesh = buildCombinedQueueMesh([
      { key: "qNorth", pts: qNorthPts, widthM: 7.8, yHeight: 0.096, usePointY: false },
      { key: "qSouth", pts: qSouthPts, widthM: 5.8, yHeight: 0.096, usePointY: false },
      { key: "qEast", pts: qEastPts, widthM: 4.4, yHeight: 0.096, usePointY: false },
      { key: "qMergeUp", pts: qMergeUpPts, widthM: 5.6, yHeight: 0.036, usePointY: true },
    ], queueTex);

    // 15D. Soft Radial Gradient Halo at Merge Underpass (INTERAKSI SPACE) - ZERO hard circle edges!
    const heatMerge = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 34),
      new THREE.MeshBasicMaterial({
        map: mergeHaloTex,
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2.5,
        polygonOffsetUnits: -5,
        side: THREE.DoubleSide,
      })
    );
    heatMerge.rotation.x = -Math.PI / 2;
    heatMerge.position.copy(pt(mergeXY[0], mergeXY[1], 0.098));
    heatMerge.renderOrder = 5;

    if (qCombinedMesh) refs.heatmapGroup.add(qCombinedMesh);
    refs.heatmapGroup.add(heatMerge);
    const qSlots = qCombinedMesh?.userData?.slots || {};
    refs.heatmapGroup.userData = {
      qCombined: qCombinedMesh,
      qNorth: qSlots.qNorth || null,
      qSouth: qSlots.qSouth || null,
      qEast: qSlots.qEast || null,
      qMergeUp: qSlots.qMergeUp || null,
      hmSimp: qCombinedMesh,
      hmMerge: heatMerge,
    };

    // 15E. Directional Traffic Congestion Pattern Layer (8 Margonda-Siliwangi Corridor Segments merged into 1 Vertex-Color Mesh = +1 Draw Call!)
    // Tightly calibrated widths (0.72-0.74m) & curb-inset offsets so 100.0% stays cleanly inside asphalt without spilling onto sidewalks!
    {
      const gmPos = [];
      const gmCol = [];
      const gmIdx = [];
      let vCursor = 0;
      refs.gmapsTrafficRibbonMeta = [];

      const appendTrafficBand = (segId, helper, s0, s1, latLeft, ribbonW = 0.74, isUnderpass = false) => {
        if (!helper || helper.totalLen < 10) return;
        const lo = Math.max(2, Math.min(helper.totalLen - 2, Math.min(s0, s1)));
        const hi = Math.max(2, Math.min(helper.totalLen - 2, Math.max(s0, s1)));
        if (hi - lo < 4) return;
        const pts = [];
        const step = 4.2;
        for (let s = lo; s < hi; s += step) {
          const smp = helper.sampleAtS(s);
          const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
          pts.push({ p: smp.pos.clone().addScaledVector(leftV, latLeft), leftV });
        }
        const smpEnd = helper.sampleAtS(hi);
        const leftEnd = new THREE.Vector3(smpEnd.dir.z, 0, -smpEnd.dir.x);
        pts.push({ p: smpEnd.pos.clone().addScaledVector(leftEnd, latLeft), leftV: leftEnd });

        const n = pts.length;
        if (n < 2) return;
        const startVertex = vCursor;
        const halfW = ribbonW * 0.5;
        const yBand = 0.090;
        const leftEdge2d = [];
        const rightEdge2d = [];
        for (let i = 0; i < n; i++) {
          const { p, leftV } = pts[i];
          const pL = p.clone().addScaledVector(leftV, halfW);
          const pR = p.clone().addScaledVector(leftV, -halfW);
          gmPos.push(pL.x, yBand, pL.z, pR.x, yBand, pR.z);
          leftEdge2d.push([Number(pL.x.toFixed(2)), Number((-pL.z).toFixed(2))]);
          rightEdge2d.push([Number(pR.x.toFixed(2)), Number((-pR.z).toFixed(2))]);
          // Default green (#22c55e)
          gmCol.push(0.133, 0.773, 0.369, 0.133, 0.773, 0.369);
          if (i < n - 1) {
            const a = vCursor + i * 2;
            gmIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          }
        }
        const count = n * 2;
        vCursor += count;
        if (!refs.gmapsTrafficRanges[segId]) refs.gmapsTrafficRanges[segId] = [];
        refs.gmapsTrafficRanges[segId].push({ startVertex, count });
        refs.gmapsTrafficRibbonMeta.push({
          segId,
          isUnderpass,
          ring: [...leftEdge2d, ...rightEdge2d.reverse()],
        });
      };

      // 8 corridor segments hugging exact inner asphalt curb edge (100% inside asphalt, crisp & clean, zero sidewalk bleed!)
      appendTrafficBand("margonda_utara_sb", helpers.margondaSB, 18, helpers.margondaSB.totalLen - 34, 4.05, 0.74, false);
      appendTrafficBand("margonda_utara_nb", helpers.margondaNB, 28, helpers.margondaNB.totalLen - 16, 3.55, 0.74, false);
      appendTrafficBand("kartini_selatan_nb", helpers.kartiniNB, 16, helpers.kartiniNB.totalLen - 34, 3.35, 0.74, false);
      appendTrafficBand("kartini_selatan_sb", helpers.kartiniSB, 34, helpers.kartiniSB.totalLen - 16, 3.25, 0.74, false);
      appendTrafficBand("siliwangi_mulut_wb", helpers.siliwangiMouthWB, 4, helpers.siliwangiMouthWB.totalLen - 4, 2.30, 0.74, false);
      appendTrafficBand("siliwangi_mulut_eb", helpers.siliwangiMouthEB, 4, helpers.siliwangiMouthEB.totalLen - 4, 2.30, 0.74, false);
      appendTrafficBand("siliwangi_mulut_wb", helpers.siliwangiEast, 2, 94, -3.85, 0.74, false);
      appendTrafficBand("siliwangi_mulut_eb", helpers.siliwangiEast, 2, 94, 3.85, 0.74, false);
      appendTrafficBand("siliwangi_timur_2tt", helpers.siliwangiEast, 96, helpers.siliwangiEast.totalLen - 14, 3.35, 0.72, false);
      appendTrafficBand("siliwangi_timur_2tt", helpers.siliwangiEast, 96, helpers.siliwangiEast.totalLen - 14, -3.35, 0.72, false);
      appendTrafficBand("underpass_merge_nb", helpers.upSurfaceW, 14, helpers.upSurfaceW.totalLen - 8, 3.25, 0.72, true);
      appendTrafficBand("underpass_merge_nb", helpers.upRamp, helpers.upRamp.totalLen * 0.70, helpers.upRamp.totalLen - 4, 3.25, 0.72, true);

      if (gmIdx.length > 0) {
        const gmGeo = new THREE.BufferGeometry();
        gmGeo.setAttribute("position", new THREE.Float32BufferAttribute(gmPos, 3));
        gmGeo.setAttribute("color", new THREE.Float32BufferAttribute(gmCol, 3));
        gmGeo.setIndex(gmIdx);
        const gmMat = new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.84,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2.4,
          polygonOffsetUnits: -4.8,
          side: THREE.DoubleSide,
        });
        const gmMesh = new THREE.Mesh(gmGeo, gmMat);
        gmMesh.name = "gmaps_traffic_merged_ms";
        gmMesh.renderOrder = 6;
        refs.gmapsTrafficGroup.add(gmMesh);
        refs.gmapsTrafficMesh = gmMesh;
      }
    }

    scene.add(
      refs.waterBarrierGroup,
      refs.permanentMedianGroup,
      refs.mergeTaperGroup,
      refs.laybyGroup,
      refs.wideningGroup,
      refs.flyoverGroup,
      refs.signalGroup,
      refs.heatmapGroup,
      refs.gmapsTrafficGroup,
      refs.vehicleGroup,
      refs.pedestrianGroup,
      refs.krlTrainGroup,
      refs.hazardLayerGroup,
      refs.hazardFloodGroup,
      refs.rainGroup
    );
    refs.hazardLayerGroup.visible = false;
    refs.hazardFloodGroup.visible = false;
    refs.rainGroup.visible = false;

    // 15B. REALISTIC GPU-LIGHT RAIN STREAKS + GROUND SPLASH RIPPLES (2 Draw Calls Total!)
    buildRainSystem(refs);

    // 16. VERIFIED TOPONYMY LABELS (Exact Road/Rail Centerline Sampled Coordinates - Zero Offset Drift!)
    const kartLabelSmp = helpers.kartMedian.sampleAtS(Math.min(helpers.kartMedian.totalLen - 40, 128));
    const margLabelSmp = helpers.margMedian.sampleAtS(Math.min(helpers.margMedian.totalLen - 80, 215));
    const silLabelSmp = helpers.siliwangiEast.sampleAtS(Math.min(helpers.siliwangiEast.totalLen - 40, 115));
    const krlS = helpers.krlNB.closestS(-185, -135);
    const krlLabelNb = helpers.krlNB.sampleAtS(krlS);
    const krlLabelPos = new THREE.Vector3(krlLabelNb.pos.x - 2.6, 2.8, krlLabelNb.pos.z);

    refs.labelAnchors = [
      // Main tier (ground-hugging proportional elevations 1.8m - 7.6m, strictly on real corridor objects!)
      { text: "Simpang 3 Jl. Margonda - Jl. Siliwangi", pos: pt(juncXY[0], juncXY[1], 3.0), kind: "road", tier: "main" },
      { text: "Tugu Jam Margonda (Pulau Segitiga)", pos: pt(tuguPos.dx, tuguPos.dy, 7.6), kind: "landmark", tier: "main" },
      { text: "Underpass Dewi Sartika (1-Arah)", pos: pt(-32, -4, 1.8), kind: "road", tier: "main" },
      { text: "Titik Merge Underpass (INTERAKSI SPACE)", pos: pt(mergeXY[0], mergeXY[1], 3.0), kind: "road", tier: "main" },
      { text: "Jl. Margonda Raya (Utara)", pos: new THREE.Vector3(margLabelSmp.pos.x, 2.4, margLabelSmp.pos.z), kind: "road", tier: "main" },
      { text: "Jl. Raya Kartini (Selatan 4/2-T)", pos: new THREE.Vector3(kartLabelSmp.pos.x, 2.4, kartLabelSmp.pos.z), kind: "road", tier: "main" },
      { text: "Jl. Siliwangi (4 -> 2/2-TT)", pos: new THREE.Vector3(silLabelSmp.pos.x, 2.4, silLabelSmp.pos.z), kind: "road", tier: "main" },
      { text: "Rel Ganda KRL Jakarta Kota - Bogor", pos: krlLabelPos, kind: "road", tier: "main" },
      // Detail tier
      { text: "Pos Polisi & Tiang ATCS", pos: pt(posPos.dx, posPos.dy, 3.4), kind: "landmark", tier: "detail" },
      { text: "Taman Ra. Tribhuana", pos: pt(-14, 22, 2.2), kind: "landmark", tier: "detail" },
      { text: "Kisi Beton Mulut Underpass (Revo Billiard)", pos: pt(-72, -55, 2.5), kind: "landmark", tier: "detail" },
      { text: "Zebra Cross INTERAKSI SPACE", pos: pt(82, 128, 2.0), kind: "landmark", tier: "detail" },
      { text: "Bendung 1 Kalibaru (Kali Baru)", pos: pt(bendPos.dx, bendPos.dy, 2.4), kind: "landmark", tier: "detail" },
      { text: "KPP Pratama Depok Sawangan", pos: pt(kppPos.dx, kppPos.dy, 5.2), kind: "landmark", tier: "detail" },
      { text: "SPBU Shell Siliwangi", pos: pt(shellPos.dx, shellPos.dy, 4.2), kind: "landmark", tier: "detail" },
      { text: "Kompleks Mardi Yuana (Utara Jl. Cempaka)", pos: pt(392, 42, 4.5), kind: "landmark", tier: "detail" },
      { text: "U-Turn Aktif Kartini (Jl. Puri Permata)", pos: new THREE.Vector3(helpers.kartMedian.sampleAtS(Math.min(helpers.kartMedian.totalLen - 30, 235)).pos.x, 2.2, helpers.kartMedian.sampleAtS(Math.min(helpers.kartMedian.totalLen - 30, 235)).pos.z), kind: "landmark", tier: "detail" },
    ];

    // 17. GOOGLE-MAPS-VERIFIED CORRIDOR DIRECTION BADGES (Exact Road Sampled + 3D World Direction Vectors for 360-deg Camera-Adaptive Arrows!)
    const dirNSmp = helpers.margMedian.sampleAtS(Math.min(helpers.margMedian.totalLen - 110, 285));
    const dirSSmp = helpers.kartMedian.sampleAtS(Math.min(helpers.kartMedian.totalLen - 95, 210));
    const dirESmp = helpers.siliwangiEast.sampleAtS(Math.min(helpers.siliwangiEast.totalLen - 65, 235));
    const dirWSmp = helpers.upSurfaceW.sampleAtS(Math.min(helpers.upSurfaceW.totalLen - 20, 92));
    const dirUpSmp = helpers.upRamp.sampleAtS(Math.min(helpers.upRamp.totalLen - 14, 48));

    refs.directionAnchors = [
      {
        id: "dir_north",
        arrow: "↑",
        title: "Ke Arah Jl. Margonda Raya",
        sub: "Balai Kota · UI · Jakarta",
        pos: new THREE.Vector3(dirNSmp.pos.x, 2.4, dirNSmp.pos.z),
        dirVec: dirNSmp.dir.clone().setY(0).normalize(),
        camPos: [dirNSmp.pos.x + 28, 76, dirNSmp.pos.z + 82],
        camTgt: [dirNSmp.pos.x, 0, dirNSmp.pos.z - 25],
      },
      {
        id: "dir_south",
        arrow: "↓",
        title: "Ke Arah Jl. Raya Kartini",
        sub: "St. Depok Lama · GDC · Citayam",
        pos: new THREE.Vector3(dirSSmp.pos.x, 2.4, dirSSmp.pos.z),
        dirVec: dirSSmp.dir.clone().setY(0).normalize(),
        camPos: [dirSSmp.pos.x + 42, 74, dirSSmp.pos.z - 75],
        camTgt: [dirSSmp.pos.x - 10, 0, dirSSmp.pos.z + 25],
      },
      {
        id: "dir_east",
        arrow: "→",
        title: "Ke Arah Jl. Siliwangi",
        sub: "RS Hermina · Jemb. Panus · Sukmajaya",
        pos: new THREE.Vector3(dirESmp.pos.x, 2.4, dirESmp.pos.z),
        dirVec: dirESmp.dir.clone().setY(0).normalize(),
        camPos: [dirESmp.pos.x - 80, 74, dirESmp.pos.z + 62],
        camTgt: [dirESmp.pos.x + 20, 0, dirESmp.pos.z],
      },
      {
        id: "dir_west_in",
        arrow: "→",
        title: "Dari Jl. Dewi Sartika / Sawangan",
        sub: "Masuk Underpass (1-Arah)",
        pos: new THREE.Vector3(dirWSmp.pos.x, 2.4, dirWSmp.pos.z),
        dirVec: dirWSmp.dir.clone().setY(0).normalize(),
        camPos: [dirWSmp.pos.x - 65, 68, dirWSmp.pos.z + 75],
        camTgt: [dirWSmp.pos.x + 25, 0, dirWSmp.pos.z],
      },
      {
        id: "dir_up_out",
        arrow: "↗",
        title: "Keluar Underpass Dewi Sartika",
        sub: "1-Arah ke Jl. Margonda Raya",
        pos: new THREE.Vector3(dirUpSmp.pos.x, 2.2, dirUpSmp.pos.z),
        dirVec: dirUpSmp.dir.clone().setY(0).normalize(),
        camPos: [dirUpSmp.pos.x - 58, 52, dirUpSmp.pos.z + 68],
        camTgt: [dirUpSmp.pos.x + 28, 0, dirUpSmp.pos.z - 38],
      },
    ];

    return refs;
  }

  /* ------------------------------------------------------------------------
     18. LAYER KEBENCANAAN 3D (POLIGON TERVALIDASI LAPORAN + GENANGAN AIR)
     ------------------------------------------------------------------------ */
  function buildHazardLayer(refs, hazardData) {
    if (!refs || !hazardData || !Array.isArray(hazardData.zones)) return;
    while (refs.hazardLayerGroup.children.length > 0) refs.hazardLayerGroup.remove(refs.hazardLayerGroup.children[0]);
    while (refs.hazardFloodGroup.children.length > 0) refs.hazardFloodGroup.remove(refs.hazardFloodGroup.children[0]);
    refs.hazardFloodMats = [];
    refs.hazardAnchors = [];

    if (!refs.hazardWaterTex) refs.hazardWaterTex = makeWaterRippleTexture();

    function makeFlatPolyGeo(ring) {
      if (!ring || ring.length < 3) return null;
      const shape = new THREE.Shape();
      shape.moveTo(ring[0][0], -ring[0][1]);
      for (let i = 1; i < ring.length; i++) shape.lineTo(ring[i][0], -ring[i][1]);
      shape.closePath();
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(Math.PI / 2);
      // World-scale UV mapping for ripple texture
      const p = geo.attributes.position;
      const uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) {
        uv[i * 2] = p.getX(i) * 0.045;
        uv[i * 2 + 1] = p.getZ(i) * 0.045;
      }
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      return geo;
    }

    function mergeTriangleGeos(geos) {
      let totalVerts = 0;
      const expanded = [];
      for (const g of geos) {
        const p = g.attributes.position;
        const u = g.attributes.uv;
        const idx = g.index;
        const cnt = idx ? idx.count : p.count;
        totalVerts += cnt;
        expanded.push({ p, u, idx, cnt });
      }
      if (totalVerts === 0) return null;
      const posArr = new Float32Array(totalVerts * 3);
      const uvArr = new Float32Array(totalVerts * 2);
      let off = 0;
      for (const item of expanded) {
        for (let k = 0; k < item.cnt; k++) {
          const vi = item.idx ? item.idx.getX(k) : k;
          posArr[off * 3] = item.p.getX(vi);
          posArr[off * 3 + 1] = item.p.getY(vi);
          posArr[off * 3 + 2] = item.p.getZ(vi);
          uvArr[off * 2] = item.u.getX(vi);
          uvArr[off * 2 + 1] = item.u.getY(vi);
          off++;
        }
        item.p.array = item.p.array;
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
      merged.setAttribute("uv", new THREE.BufferAttribute(uvArr, 2));
      merged.computeVertexNormals();
      return merged;
    }

    const floodDelGeos = [];
    const floodEdgeSegs = [];
    const riverDelGeos = [];
    const riverEdgeSegs = [];

    for (const z of hazardData.zones) {
      const isFlood = z.id === "GEN_01" || z.id === "GEN_02";
      const baseY = isFlood ? 0.110 : 0.056;
      const zoneFloodGeos = [];

      for (const ring of z.rings || []) {
        const geo = makeFlatPolyGeo(ring);
        if (!geo) continue;
        if (isFlood) {
          floodDelGeos.push(geo);
          zoneFloodGeos.push(geo);
          for (let i = 0; i < ring.length; i++) {
            const a = ring[i];
            const b = ring[(i + 1) % ring.length];
            floodEdgeSegs.push(a[0], baseY + 0.014, -a[1], b[0], baseY + 0.014, -b[1]);
          }
        } else {
          riverDelGeos.push(geo);
          for (let i = 0; i < ring.length; i++) {
            const a = ring[i];
            const b = ring[(i + 1) % ring.length];
            riverEdgeSegs.push(a[0], baseY + 0.014, -a[1], b[0], baseY + 0.014, -b[1]);
          }
        }
      }

      if (isFlood && zoneFloodGeos.length > 0) {
        const mergedFlood = mergeTriangleGeos(zoneFloodGeos);
        if (mergedFlood) {
          const wMat = new THREE.MeshBasicMaterial({
            map: refs.hazardWaterTex,
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -3.5,
            polygonOffsetUnits: -7,
            side: THREE.DoubleSide,
          });
          const wMesh = new THREE.Mesh(mergedFlood, wMat);
          wMesh.position.y = 0.122;
          wMesh.renderOrder = 7;
          refs.hazardFloodGroup.add(wMesh);
          refs.hazardFloodMats.push({ mat: wMat, mesh: wMesh, zoneId: z.id });
        }
      }

      if (Array.isArray(z.anchor_xy) && z.anchor_xy.length >= 2) {
        refs.hazardAnchors.push({
          id: z.id,
          nama: z.nama,
          kategori: z.kategori,
          kedalaman: z.kedalaman,
          luas_m2: z.luas_m2,
          solusi_alt: z.solusi_alt,
          mitigasi_detail: z.mitigasi_detail,
          deskripsi: z.deskripsi,
          sumber_data: z.sumber_data || [],
          tone: isFlood ? "flood" : "river",
          pos: pt(z.anchor_xy[0], z.anchor_xy[1], 2.6),
          camPos: [z.anchor_xy[0] + 62, 68, -z.anchor_xy[1] + 74],
          camTgt: [z.anchor_xy[0], 0, -z.anchor_xy[1]],
        });
      }
    }

    const addMergedHazardBucket = (geos, segs, baseColor, edgeColor, baseY, opacity) => {
      const mGeo = mergeTriangleGeos(geos);
      if (mGeo) {
        const delMat = new THREE.MeshBasicMaterial({
          color: baseColor,
          transparent: true,
          opacity,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -6,
          side: THREE.DoubleSide,
        });
        const delMesh = new THREE.Mesh(mGeo, delMat);
        delMesh.position.y = baseY;
        delMesh.renderOrder = 6;
        refs.hazardLayerGroup.add(delMesh);
      }
      if (segs.length >= 6) {
        const lGeo = new THREE.BufferGeometry();
        lGeo.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
        const lines = new THREE.LineSegments(
          lGeo,
          new THREE.LineBasicMaterial({ color: edgeColor, transparent: true, opacity: 0.92 })
        );
        lines.renderOrder = 6;
        refs.hazardLayerGroup.add(lines);
      }
    };
    addMergedHazardBucket(floodDelGeos, floodEdgeSegs, 0xf59e0b, 0xd97706, 0.110, 0.34);
    addMergedHazardBucket(riverDelGeos, riverEdgeSegs, 0x38bdf8, 0x0284c7, 0.056, 0.24);

    const ev = hazardData.evacuation_anchor;
    if (ev && Array.isArray(ev.anchor_xy)) {
      refs.hazardAnchors.push({
        id: ev.id,
        nama: ev.nama,
        kategori: ev.kategori,
        kedalaman: ev.kedalaman,
        luas_m2: 0,
        solusi_alt: "Jalur Evakuasi Medis Koridor Selatan",
        mitigasi_detail: "Prioritas kelancaran koridor Kartini - Jl. Pemuda menuju RS Harapan Depok (411 m) & Puskesmas Pancoranmas (420 m).",
        deskripsi: ev.deskripsi,
        sumber_data: ev.sumber_data || [],
        tone: "evac",
        pos: pt(ev.anchor_xy[0], ev.anchor_xy[1], 2.6),
        camPos: [ev.anchor_xy[0] + 65, 72, -ev.anchor_xy[1] + 80],
        camTgt: [ev.anchor_xy[0], 0, -ev.anchor_xy[1]],
      });
    }
  }

  /* ------------------------------------------------------------------------
     19. ANIMASI HUJAN REALISTIS 3D (2 DRAW CALLS: STREAKS + RIPPLE SPLASHES)
     ------------------------------------------------------------------------ */
  function buildRainSystem(refs) {
    const MAX_DROPS = 2600;
    const BOX_W = 190;
    const BOX_H = 82;
    const positions = new Float32Array(MAX_DROPS * 2 * 3);
    const speeds = new Float32Array(MAX_DROPS);
    const lengths = new Float32Array(MAX_DROPS);
    const basePos = new Float32Array(MAX_DROPS * 3);

    for (let i = 0; i < MAX_DROPS; i++) {
      const rx = (Math.random() - 0.5) * BOX_W;
      const ry = Math.random() * BOX_H;
      const rz = (Math.random() - 0.5) * BOX_W;
      basePos[i * 3] = rx;
      basePos[i * 3 + 1] = ry;
      basePos[i * 3 + 2] = rz;
      speeds[i] = 0.82 + Math.random() * 0.36;
      lengths[i] = 1.65 + Math.random() * 1.15;
    }

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(lineGeo, lineMat);
    rainLines.frustumCulled = false;
    refs.rainGroup.add(rainLines);

    // Instanced ground splash ripples (1 draw call!)
    const MAX_SPLASH = 110;
    const splashGeo = new THREE.RingGeometry(0.18, 0.30, 12);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const splashInst = new THREE.InstancedMesh(splashGeo, splashMat, MAX_SPLASH);
    splashInst.frustumCulled = false;
    splashInst.count = 0;
    refs.rainGroup.add(splashInst);

    const splashes = [];
    for (let i = 0; i < MAX_SPLASH; i++) {
      splashes.push({
        ox: (Math.random() - 0.5) * 140,
        oz: (Math.random() - 0.5) * 140,
        phase: Math.random(),
        rate: 1.4 + Math.random() * 1.2,
      });
    }

    refs.rainState = {
      MAX_DROPS,
      BOX_W,
      BOX_H,
      positions,
      speeds,
      lengths,
      basePos,
      lineGeo,
      lineMat,
      rainLines,
      splashInst,
      splashMat,
      splashes,
      dummy: new THREE.Object3D(),
      rippleOffset: 0,
    };
  }

  function updateWeatherVisuals(refs, dt, weatherMode, scenario, cameraTarget, lights, scene, lightMode) {
    if (!refs || !refs.rainState) return;
    const hw = window.SIM3D.HazardWeather;
    const impact = hw ? hw.getRainTrafficImpact(weatherMode, scenario) : { mode: "clear", floodDepthRatio: 0 };
    const effective = impact.mode;
    const isRain = effective === "light" || effective === "heavy";
    refs.rainGroup.visible = isRain;

    // Update animated flood puddle intensity on GEN_01 & GEN_02!
    const fRatio = impact.floodDepthRatio || 0;
    refs.hazardFloodGroup.visible = fRatio > 0.02;
    if (fRatio > 0.02 && refs.hazardWaterTex) {
      refs.rainState.rippleOffset = (refs.rainState.rippleOffset + dt * (effective === "heavy" ? 0.42 : 0.22)) % 1.0;
      refs.hazardWaterTex.offset.set(refs.rainState.rippleOffset, refs.rainState.rippleOffset * 0.65);
      for (let i = 0; i < refs.hazardFloodMats.length; i++) {
        const entry = refs.hazardFloodMats[i];
        entry.mat.opacity = Math.min(0.72, 0.14 + fRatio * 0.56);
        entry.mesh.position.y = 0.114 + fRatio * 0.022;
      }
    }

    // Wet asphalt darkening + overcast atmosphere modulation
    if (refs.asphaltMat) {
      const wetHex = effective === "heavy" ? 0x9aa8b8 : effective === "light" ? 0xc2cdd8 : 0xffffff;
      refs.asphaltMat.color.setHex(wetHex);
    }

    if (isRain) {
      const rs = refs.rainState;
      const dropCount = effective === "heavy" ? rs.MAX_DROPS : 1150;
      const fallSpeed = effective === "heavy" ? 42.0 : 26.0;
      const windX = effective === "heavy" ? 0.20 : 0.10;
      const windZ = effective === "heavy" ? 0.08 : 0.04;
      const cx = cameraTarget ? cameraTarget.x : 0;
      const cz = cameraTarget ? cameraTarget.z : 0;

      rs.lineMat.opacity = effective === "heavy" ? 0.66 : 0.42;
      rs.lineMat.color.setHex(lightMode === "night" ? 0x93c5fd : 0xe2e8f0);
      rs.lineGeo.setDrawRange(0, dropCount * 2);

      const posArr = rs.positions;
      const bp = rs.basePos;
      for (let i = 0; i < dropCount; i++) {
        let y = bp[i * 3 + 1] - fallSpeed * rs.speeds[i] * dt;
        if (y < 0.1) y += rs.BOX_H;
        bp[i * 3 + 1] = y;
        const x = cx + bp[i * 3];
        const z = cz + bp[i * 3 + 2];
        const len = rs.lengths[i] * (effective === "heavy" ? 1.25 : 0.9);
        const idx = i * 6;
        posArr[idx] = x;
        posArr[idx + 1] = y;
        posArr[idx + 2] = z;
        posArr[idx + 3] = x + windX * len;
        posArr[idx + 4] = y + len;
        posArr[idx + 5] = z + windZ * len;
      }
      rs.lineGeo.attributes.position.needsUpdate = true;

      const spCount = effective === "heavy" ? rs.splashes.length : 48;
      rs.splashInst.count = spCount;
      rs.splashMat.opacity = effective === "heavy" ? 0.56 : 0.34;
      for (let i = 0; i < spCount; i++) {
        const sp = rs.splashes[i];
        sp.phase += dt * sp.rate * (effective === "heavy" ? 1.35 : 0.9);
        if (sp.phase >= 1.0) {
          sp.phase -= 1.0;
          sp.ox = (Math.random() - 0.5) * 145;
          sp.oz = (Math.random() - 0.5) * 145;
        }
        const sScale = 0.45 + sp.phase * (effective === "heavy" ? 2.4 : 1.5);
        rs.dummy.position.set(cx + sp.ox, 0.11, cz + sp.oz);
        rs.dummy.scale.set(sScale, 1, sScale);
        rs.dummy.rotation.set(0, 0, 0);
        rs.dummy.updateMatrix();
        rs.splashInst.setMatrixAt(i, rs.dummy.matrix);
      }
      rs.splashInst.instanceMatrix.needsUpdate = true;
    }
  }

  function updateRoadMarkingStyle(refs, scenario) {
    const isUpgraded = scenario === "alt2" || scenario === "alt3" || scenario === "alt4";
    refs.siliwangiCenterSingleGroup.visible = !isUpgraded;
    refs.siliwangiCenterDoubleGroup.visible = isUpgraded;
    if (refs.atGradeRampMarkingsGroup) {
      refs.atGradeRampMarkingsGroup.visible = scenario !== "alt4";
    }
  }

  function setSatelliteVisible(refs, visible) {
    const on = Boolean(visible);
    if (refs.satelliteMesh) refs.satelliteMesh.visible = on;
    if (refs.gridHelper) refs.gridHelper.visible = !on;
    if (refs.localRoadGroup) refs.localRoadGroup.visible = !on;
  }

  function applySceneLighting(mode, scene, lights, refs, weatherMode = "clear") {
    const hw = window.SIM3D.HazardWeather;
    const effWeather = hw ? hw.getRainTrafficImpact(weatherMode, "alt2").mode : weatherMode;
    const isHeavy = effWeather === "heavy";
    const isLight = effWeather === "light";
    if (mode === "night") {
      scene.background = new THREE.Color(isHeavy ? 0x050914 : 0x070d1a);
      scene.fog = new THREE.FogExp2(isHeavy ? 0x050914 : 0x070d1a, isHeavy ? 0.00095 : isLight ? 0.00072 : 0.00058);
      lights.ambientLight.color.setHex(0x475569); lights.ambientLight.intensity = isHeavy ? 0.24 : 0.28;
      lights.hemiLight.color.setHex(0x1e293b); lights.hemiLight.groundColor.setHex(0x090f1d); lights.hemiLight.intensity = 0.30;
      lights.sunLight.color.setHex(0x93c5fd); lights.sunLight.intensity = isHeavy ? 0.16 : 0.22;
      if (refs.groundMat) refs.groundMat.color.setHex(0x131c2e);
      if (refs.pjuLampMat) refs.pjuLampMat.color.setHex(0xfffbeb);
      if (refs.pjuGlowGroup) refs.pjuGlowGroup.visible = true;
      if (refs.nightBuildingsGroup) refs.nightBuildingsGroup.visible = true;
      if (refs.nightWinMat) refs.nightWinMat.opacity = 0.94;
      if (refs.pjuPoolMat) refs.pjuPoolMat.opacity = 0.64;
      if (refs.pjuConeMat) refs.pjuConeMat.opacity = 0.22;
      if (refs.pjuBulbGlowMat) refs.pjuBulbGlowMat.opacity = 0.94;
    } else if (mode === "sunset") {
      scene.background = new THREE.Color(isHeavy ? 0x6b7280 : isLight ? 0xb8a395 : 0xf1c29b);
      scene.fog = new THREE.FogExp2(isHeavy ? 0x6b7280 : isLight ? 0xb8a395 : 0xf1c29b, isHeavy ? 0.00090 : isLight ? 0.00062 : 0.00045);
      lights.ambientLight.color.setHex(isHeavy ? 0xcbd5e1 : 0xffe4c4); lights.ambientLight.intensity = isHeavy ? 0.30 : 0.36;
      lights.hemiLight.color.setHex(isHeavy ? 0x94a3b8 : 0xffd7a8); lights.hemiLight.groundColor.setHex(0x4b5563); lights.hemiLight.intensity = isHeavy ? 0.45 : 0.58;
      lights.sunLight.color.setHex(isHeavy ? 0x94a3b8 : 0xfb923c); lights.sunLight.intensity = isHeavy ? 0.42 : isLight ? 0.68 : 0.95;
      if (refs.groundMat) refs.groundMat.color.setHex(isHeavy ? 0x5c6e60 : 0x8fa382);
      if (refs.pjuLampMat) refs.pjuLampMat.color.setHex(0xfef08a);
      if (refs.pjuGlowGroup) refs.pjuGlowGroup.visible = true;
      if (refs.nightBuildingsGroup) refs.nightBuildingsGroup.visible = true;
      if (refs.nightWinMat) refs.nightWinMat.opacity = isHeavy ? 0.62 : 0.42;
      if (refs.pjuPoolMat) refs.pjuPoolMat.opacity = isHeavy ? 0.38 : 0.24;
      if (refs.pjuConeMat) refs.pjuConeMat.opacity = isHeavy ? 0.14 : 0.09;
      if (refs.pjuBulbGlowMat) refs.pjuBulbGlowMat.opacity = isHeavy ? 0.68 : 0.52;
    } else {
      scene.background = new THREE.Color(isHeavy ? 0x64748b : isLight ? 0x94a3b8 : 0xcce2f5);
      scene.fog = new THREE.FogExp2(isHeavy ? 0x64748b : isLight ? 0x94a3b8 : 0xcce2f5, isHeavy ? 0.00088 : isLight ? 0.00056 : 0.00032);
      lights.ambientLight.color.setHex(isHeavy ? 0xcbd5e1 : 0xffffff); lights.ambientLight.intensity = isHeavy ? 0.30 : 0.32;
      lights.hemiLight.color.setHex(isHeavy ? 0x94a3b8 : 0xf0f7ff); lights.hemiLight.groundColor.setHex(0x526152); lights.hemiLight.intensity = isHeavy ? 0.46 : 0.64;
      lights.sunLight.color.setHex(isHeavy ? 0xcbd5e1 : 0xfffaf0); lights.sunLight.intensity = isHeavy ? 0.38 : isLight ? 0.64 : 0.92;
      if (refs.groundMat) refs.groundMat.color.setHex(isHeavy ? 0x66786a : isLight ? 0x7c907c : 0x8ea38a);
      if (refs.pjuLampMat) refs.pjuLampMat.color.setHex(isHeavy ? 0xfef3c7 : 0xe2e8f0);
      if (refs.pjuGlowGroup) refs.pjuGlowGroup.visible = isHeavy;
      if (refs.nightBuildingsGroup) refs.nightBuildingsGroup.visible = isHeavy;
      if (isHeavy) {
        if (refs.nightWinMat) refs.nightWinMat.opacity = 0.36;
        if (refs.pjuPoolMat) refs.pjuPoolMat.opacity = 0.26;
        if (refs.pjuConeMat) refs.pjuConeMat.opacity = 0.11;
        if (refs.pjuBulbGlowMat) refs.pjuBulbGlowMat.opacity = 0.54;
      }
    }
  }

  const GMAPS_LEVEL_RGB = {
    1: [0.133, 0.773, 0.369], // Lancar (#22c55e)
    2: [0.961, 0.620, 0.043], // Ramai / Tersendat (#f59e0b)
    3: [0.863, 0.149, 0.149], // Padat / Macet (#dc2626)
    4: [0.498, 0.114, 0.114], // Macet Parah (#7f1d1d)
  };

  function updateGmapsTrafficLayer(refs, segmentStates, visible = true) {
    if (!refs || !refs.gmapsTrafficGroup) return;
    refs.gmapsTrafficGroup.visible = Boolean(visible);
    if (!segmentStates || !refs.gmapsTrafficMesh || !refs.gmapsTrafficRanges) return;
    const colAttr = refs.gmapsTrafficMesh.geometry?.attributes?.color;
    if (!colAttr) return;
    const arr = colAttr.array;
    let maxLvl = 1;
    Object.keys(refs.gmapsTrafficRanges).forEach((segId) => {
      const st = segmentStates[segId];
      if (!st) return;
      const lvl = Math.max(1, Math.min(4, Number(st.lvl || 1)));
      if (lvl > maxLvl) maxLvl = lvl;
      const rgb = GMAPS_LEVEL_RGB[lvl] || GMAPS_LEVEL_RGB[1];
      const ranges = refs.gmapsTrafficRanges[segId];
      for (let r = 0; r < ranges.length; r++) {
        const { startVertex, count } = ranges[r];
        for (let v = startVertex; v < startVertex + count; v++) {
          const i3 = v * 3;
          arr[i3] = rgb[0];
          arr[i3 + 1] = rgb[1];
          arr[i3 + 2] = rgb[2];
        }
      }
    });
    colAttr.needsUpdate = true;
    if (refs.gmapsTrafficMesh.material) {
      refs.gmapsTrafficMesh.material.opacity = maxLvl >= 4 ? 0.86 : maxLvl === 3 ? 0.82 : 0.76;
    }
  }

  window.SIM3D.World = {
    pt,
    buildWorld,
    buildHazardLayer,
    updateWeatherVisuals,
    updateRoadMarkingStyle,
    updateGmapsTrafficLayer,
    setSatelliteVisible,
    applySceneLighting,
  };
})();
