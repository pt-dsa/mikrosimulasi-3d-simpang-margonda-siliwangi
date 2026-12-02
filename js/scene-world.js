/* ==========================================================================
   js/scene-world.js — KAJIAN_1 (Simpang Jl. Margonda Raya - Jl. Siliwangi)
   REVISI V2: 1:1 IDENTIK GOOGLE MAPS SATELIT & STREET VIEW (5 SKENARIO ALT 0-4)
   - Citra Satelit 1:1 UTM EPSG:32748 (Esri World Imagery Z19, toggleable)
   - Poligon Aspal Menyatu (Shapely unary_union) — ZERO celah & ZERO YBJ palsu!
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
    ctx.fillStyle = "#343b46";
    ctx.fillRect(0, 0, 512, 512);
    // Double yellow median line down center
    ctx.fillStyle = "#facc15";
    ctx.fillRect(246, 0, 7, 512);
    ctx.fillRect(259, 0, 7, 512);
    // White edge lines
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(14, 0, 8, 512);
    ctx.fillRect(490, 0, 8, 512);
    // Dashed lane splits for 2+2 lanes
    for (const lx of [130, 382]) {
      for (let y = 18; y < 512; y += 112) ctx.fillRect(lx - 3, y, 6, 54);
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
    const mat = new THREE.MeshStandardMaterial({
      map: texClone,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  function createExtrudedWallAlongHelper(helper, lateralOffsetLeft, wallThickness, topYOrFn, bottomYFn, mat) {
    const pts = helper.samples;
    if (!pts || pts.length < 2) return new THREE.Group();
    const grp = new THREE.Group();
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
      const seg = new THREE.Mesh(new THREE.BoxGeometry(horizLen + 0.14, h, wallThickness), mat);
      seg.position.set(mid.x, botY + h * 0.5, mid.z);
      seg.rotation.y = rotYFromTangent(dir.x, dir.z);
      seg.castShadow = true;
      seg.receiveShadow = true;
      grp.add(seg);
    }
    return grp;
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

  function addDashedLineAlongHelper(group, helper, sStart, sEnd, lateralLeft, dashLen, gapLen, width, y, mat) {
    for (let s = sStart; s < sEnd - dashLen * 0.5; s += dashLen + gapLen) {
      const smp = helper.sampleAtS(s + dashLen * 0.5);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const p = smp.pos.clone().addScaledVector(leftV, lateralLeft);
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(dashLen, width), mat);
      seg.rotation.x = -Math.PI / 2;
      seg.rotation.z = rotYFromTangent(smp.dir.x, smp.dir.z);
      seg.position.set(p.x, y, p.z);
      group.add(seg);
    }
  }

  function addSolidLineAlongHelper(group, helper, sStart, sEnd, lateralLeft, width, y, mat) {
    const coords = [];
    for (let s = sStart; s <= sEnd; s += 4.5) {
      const smp = helper.sampleAtS(s);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const p = smp.pos.clone().addScaledVector(leftV, lateralLeft);
      coords.push([p.x, -p.z]);
    }
    const last = helper.sampleAtS(sEnd);
    const lLast = new THREE.Vector3(last.dir.z, 0, -last.dir.x);
    const pLast = last.pos.clone().addScaledVector(lLast, lateralLeft);
    coords.push([pLast.x, -pLast.z]);
    const mesh = createSolidRibbon(coords, width, y, mat);
    if (mesh) group.add(mesh);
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

    // Build Flyover 550m 4/2-T Centerline Helper (Alt 4 Roadmap >2036: North Margonda -> over Simpang 3 -> South Kartini)
    const foCoords = [];
    for (let s = 275; s >= 8; s -= 18) {
      const pSB = helpers.margondaSB.sampleAtS(helpers.margondaSB.totalLen - s).pos;
      const pNB = helpers.margondaNB.sampleAtS(Math.min(helpers.margondaNB.totalLen, s)).pos;
      foCoords.push([(pSB.x + pNB.x) * 0.5, -(pSB.z + pNB.z) * 0.5]);
    }
    foCoords.push([juncXY[0] - 1.0, juncXY[1] + 0.5]);
    for (let s = 12; s <= 275; s += 18) {
      const pSB = helpers.kartiniSB.sampleAtS(Math.min(helpers.kartiniSB.totalLen, s)).pos;
      const pNB = helpers.kartiniNB.sampleAtS(Math.max(0, helpers.kartiniNB.totalLen - s)).pos;
      foCoords.push([(pSB.x + pNB.x) * 0.5, -(pSB.z + pNB.z) * 0.5]);
    }
    const flyoverHelper = buildPolylineHelper(foCoords, (frac) => {
      // Smooth 1:18 ramp up over 22%, flat +6.8m bridge deck across 56% over Simpang 3, 1:18 ramp down 22%
      if (frac < 0.22) {
        const u = frac / 0.22;
        return 0.08 + 6.72 * (u * u * (3 - 2 * u));
      }
      if (frac > 0.78) {
        const u = (1 - frac) / 0.22;
        return 0.08 + 6.72 * (u * u * (3 - 2 * u));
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
      groundMat: null,
      satelliteMesh: null,
      localRoadMat: null,
      gridHelper: null,
      osmBuildingsMesh: null,
      siliwangiCenterSingleGroup: new THREE.Group(),
      siliwangiCenterDoubleGroup: new THREE.Group(),
      waterBarrierGroup: new THREE.Group(),
      permanentMedianGroup: new THREE.Group(),
      mergeTaperGroup: new THREE.Group(),
      laybyGroup: new THREE.Group(),
      wideningGroup: new THREE.Group(),
      flyoverGroup: new THREE.Group(),
      signalGroup: new THREE.Group(),
      heatmapGroup: new THREE.Group(),
      vehicleGroup: new THREE.Group(),
      pedestrianGroup: new THREE.Group(),
      krlTrainGroup: new THREE.Group(),
      pjuLampMat: null,
      signalBulbs: { north: [], southStraight: [], southRight: [], east: [], midblock: [] },
      pedSignalMats: [],
      pedSignalByZebra: {},
      zebraMeta: [],
      rhkStopMeta: {},
      labelAnchors: [],
    };

    const upCutoutPoly = geomData?.underpass_cutout_poly || null;

    // 1. Base Ground + 1:1 Orthorectified Esri/Google-Matched Satellite Basemap WITH Exact Underpass Trench Cutout!
    refs.groundMat = new THREE.MeshStandardMaterial({ color: 0xa2b69c, roughness: 0.98 });
    const ground = createPlaneWithCutout(1320, 1280, upCutoutPoly, refs.groundMat);
    ground.position.y = 0.0;
    scene.add(ground);

    // Dark recessed concrete subfloor beneath the Underpass cutout (prevents any sky/void peek at -1.85m!)
    const subFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.95 })
    );
    subFloor.rotation.x = -Math.PI / 2;
    subFloor.position.set(10, -1.85, -35);
    scene.add(subFloor);

    const satLoader = new THREE.TextureLoader();
    const satTex = satLoader.load("./assets/satellite_basemap_500m.jpg");
    satTex.anisotropy = 8;
    const satMat = new THREE.MeshStandardMaterial({
      map: satTex,
      roughness: 0.94,
      metalness: 0.0,
    });
    refs.satelliteMesh = createPlaneWithCutout(satExtent * 2, satExtent * 2, upCutoutPoly, satMat, satExtent);
    refs.satelliteMesh.position.y = 0.012;
    scene.add(refs.satelliteMesh);

    refs.gridHelper = new THREE.GridHelper(1120, 56, 0x8ea6be, 0xb2c5d8);
    refs.gridHelper.position.y = 0.016;
    refs.gridHelper.material.transparent = true;
    refs.gridHelper.material.opacity = 0.14;
    refs.gridHelper.visible = false; // Hidden when 1:1 Satellite is ON for crisp Google Maps realism!
    scene.add(refs.gridHelper);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(498.0, 500.5, 128),
      new THREE.MeshBasicMaterial({ color: 0x0284c7, side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.028;
    scene.add(ring);

    // 2. Kali Baru Waterway (Seamless Shapely unary_union polygons — ZERO carpet-fold spikes!) + Bendung 1 Kalibaru
    const riverMat = new THREE.MeshStandardMaterial({ color: 0x16607d, roughness: 0.28, metalness: 0.22, side: THREE.DoubleSide });
    if (Array.isArray(geomData?.river_kalibaru_polygons) && geomData.river_kalibaru_polygons.length > 0) {
      geomData.river_kalibaru_polygons.forEach((pDict) => {
        const rm = createUnifiedPolygonMesh(pDict, 0.026, riverMat, 0.04);
        if (rm) scene.add(rm);
      });
    } else {
      (geomData?.river_kalibaru || []).forEach((rv) => {
        if (!rv.pts || rv.pts.length < 2) return;
        const water = createSolidRibbon(rv.pts, 3.8, 0.026, riverMat);
        if (water) scene.add(water);
      });
    }

    // Bendung 1 Kalibaru at exact satellite location (~[116, 240], West of northern taper!)
    const bendPos = geomData?.landmarks?.bendung_kalibaru || { dx: 116, dy: 240 };
    const weir = new THREE.Group();
    const wDeck = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.8, 3.6), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 }));
    wDeck.position.y = 0.4;
    const wGate1 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.0, 0.36), new THREE.MeshStandardMaterial({ color: 0x0369a1, metalness: 0.5 }));
    wGate1.position.set(-2.0, 1.25, 0);
    const wGate2 = wGate1.clone();
    wGate2.position.set(2.0, 1.25, 0);
    weir.add(wDeck, wGate1, wGate2);
    weir.position.copy(pt(bendPos.dx, bendPos.dy, 0));
    weir.rotation.y = 0.52;
    scene.add(weir);

    // 3. Local OSM Roads (Seamless Shapely polygons — shown cleanly when Satellite OFF; zero overdraw when Satellite ON!)
    refs.localRoadMat = new THREE.MeshStandardMaterial({
      color: 0x47515e, roughness: 0.92, side: THREE.DoubleSide,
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

    // 4. SEAMLESS UNIFIED ASPHALT SURFACE (Shapely unary_union — ZERO white gaps, ZERO cut-offs, ZERO YBJ!)
    const texSeamlessAsphalt = makeAsphaltSeamlessTexture();
    const unifiedAsphaltMat = new THREE.MeshStandardMaterial({
      map: texSeamlessAsphalt,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    (geomData?.unified_road_polygons || []).forEach((pDict) => {
      const m = createUnifiedPolygonMesh(pDict, 0.062, unifiedAsphaltMat, 0.075);
      if (m) scene.add(m);
    });

    // Crisp White & Yellow Road Markings over the seamless asphalt (y = 0.074..0.078)
    const markWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, side: THREE.DoubleSide });
    const markYellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
    const markingsGrp = new THREE.Group();

    // Margonda NB dashed lane divider (2 lanes before merge, 3 lanes after merge!)
    addDashedLineAlongHelper(markingsGrp, helpers.margondaNB, 28, sMergeOnMargondaNB - 12, 0.0, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(markingsGrp, helpers.margondaNB, sMergeOnMargondaNB + 58, helpers.margondaNB.totalLen - 8, -1.6, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(markingsGrp, helpers.margondaNB, sMergeOnMargondaNB + 58, helpers.margondaNB.totalLen - 8, 1.6, 3.2, 4.2, 0.16, 0.076, markWhiteMat);

    // Margonda SB 3-lane dashed dividers (stopping cleanly before RHK box!)
    addDashedLineAlongHelper(markingsGrp, helpers.margondaSB, 8, helpers.margondaSB.totalLen - 34, -1.55, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(markingsGrp, helpers.margondaSB, 8, helpers.margondaSB.totalLen - 34, 1.55, 3.2, 4.2, 0.16, 0.076, markWhiteMat);

    // Kartini NB & SB 2-lane dashed dividers
    addDashedLineAlongHelper(markingsGrp, helpers.kartiniNB, 8, helpers.kartiniNB.totalLen - 30, 0.0, 3.2, 4.2, 0.16, 0.076, markWhiteMat);
    addDashedLineAlongHelper(markingsGrp, helpers.kartiniSB, 32, helpers.kartiniSB.totalLen - 8, 0.0, 3.2, 4.2, 0.16, 0.076, markWhiteMat);

    // Jl. Siliwangi East 2/2-TT centerline (after median/water-barrier ends at ~95m along siliwangiEast -> total ~150m E)
    addSolidLineAlongHelper(refs.siliwangiCenterSingleGroup, helpers.siliwangiEast, 58, helpers.siliwangiEast.totalLen - 6, 0.0, 0.18, 0.077, markWhiteMat);
    addSolidLineAlongHelper(refs.siliwangiCenterDoubleGroup, helpers.siliwangiEast, 58, helpers.siliwangiEast.totalLen - 6, -0.14, 0.14, 0.077, markYellowMat);
    addSolidLineAlongHelper(refs.siliwangiCenterDoubleGroup, helpers.siliwangiEast, 58, helpers.siliwangiEast.totalLen - 6, 0.14, 0.14, 0.077, markYellowMat);
    scene.add(markingsGrp, refs.siliwangiCenterSingleGroup, refs.siliwangiCenterDoubleGroup);

    // 5. MEDIANS & WATER BARRIERS (Satellite-Exact Positions across 500 m!)
    const medMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
    const medTurfMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.88 });
    const wbMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    const wbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

    // 5A. Margonda North Concrete + Planted Median (starts cleanly north of Zebra Utara!)
    const medPts = [];
    for (let s = 30; s < helpers.margondaNB.totalLen - 10; s += 14) {
      const snb = helpers.margondaNB.sampleAtS(s);
      const rightOfNB = new THREE.Vector3(-snb.dir.z, 0, snb.dir.x);
      const midPt = snb.pos.clone().addScaledVector(rightOfNB, s < sMergeOnMargondaNB ? 5.2 : 6.0);
      medPts.push([midPt.x, -midPt.z]);
    }
    if (medPts.length >= 2) {
      const medH = buildPolylineHelper(medPts, () => 0.14);
      scene.add(createExtrudedWallAlongHelper(medH, 0, 1.3, 0.34, () => 0.05, medMat));
      scene.add(createExtrudedWallAlongHelper(medH, 0, 0.72, 0.38, () => 0.32, medTurfMat));
    }

    // 5B. Jl. Raya Kartini South Median (Satellite-verified: water barrier at Jl. Kemuning ~115m,
    //     Active U-Turn #1 at Jl. Puri Permata Asri ~270m, solid at Wuling ~355m, Active U-Turn #2 at Jl. Pemuda ~445m!)
    const kartMedSegs = [[], [], [], []];
    const kartBarrierGap = [];
    for (let s = 32; s < helpers.kartiniSB.totalLen - 12; s += 10) {
      const sk = helpers.kartiniSB.sampleAtS(s);
      const rightOfSB = new THREE.Vector3(-sk.dir.z, 0, sk.dir.x);
      const mp = sk.pos.clone().addScaledVector(rightOfSB, 4.65);
      const xy = [mp.x, -mp.z];
      if (s < 102) kartMedSegs[0].push(xy);
      else if (s <= 128) kartBarrierGap.push(xy); // Jl. Kemuning (~115m) closed by water barriers!
      else if (s < 258) kartMedSegs[1].push(xy); // Solid up to U-Turn #1 (~270m)
      else if (s > 282 && s < 432) kartMedSegs[2].push(xy); // Solid past Wuling Depok (~355m) up to U-Turn #2 (~445m)!
      else if (s > 456) kartMedSegs[3].push(xy);
    }
    kartMedSegs.forEach((seg) => {
      if (seg.length >= 2) {
        const hSeg = buildPolylineHelper(seg, () => 0.14);
        scene.add(createExtrudedWallAlongHelper(hSeg, 0, 1.2, 0.34, () => 0.05, medMat));
        scene.add(createExtrudedWallAlongHelper(hSeg, 0, 0.65, 0.38, () => 0.32, medTurfMat));
      }
    });
    if (kartBarrierGap.length >= 2) {
      const kGapH = buildPolylineHelper(kartBarrierGap, () => 0.14);
      let idxB = 0;
      for (let s = 1.2; s < kGapH.totalLen; s += 2.3) {
        const smp = kGapH.sampleAtS(s);
        const wb = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.78, 0.48), idxB++ % 2 === 0 ? wbMat : wbWhiteMat);
        wb.position.set(smp.pos.x, 0.42, smp.pos.z);
        wb.rotation.y = rotYFromTangent(smp.dir.x, smp.dir.z);
        refs.waterBarrierGroup.add(wb);
      }
      refs.permanentMedianGroup.add(createExtrudedWallAlongHelper(kGapH, 0, 1.2, 0.36, () => 0.05, medMat));
    }

    // 5C. Jl. Siliwangi Median (Satellite-verified: concrete median ~55m to Tirta Bangunan,
    //     then water barriers ~45m in front of KPP Pratama! Starts strictly EAST of zebra_timur!)
    const silConcreteH = buildPolylineHelper([[34.0, -16.2], [54.0, -19.4], [74.0, -21.8]], () => 0.14);
    scene.add(createExtrudedWallAlongHelper(silConcreteH, 0, 0.85, 0.32, () => 0.05, medMat));
    const silWbH = buildPolylineHelper([[74.0, -21.8], [96.0, -24.1], [118.0, -26.2]], () => 0.14);
    let idxSw = 0;
    for (let s = 1.2; s < silWbH.totalLen; s += 2.2) {
      const smp = silWbH.sampleAtS(s);
      const wb = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.78, 0.46), idxSw++ % 2 === 0 ? wbMat : wbWhiteMat);
      wb.position.set(smp.pos.x, 0.42, smp.pos.z);
      wb.rotation.y = rotYFromTangent(smp.dir.x, smp.dir.z);
      refs.waterBarrierGroup.add(wb);
    }
    refs.permanentMedianGroup.add(createExtrudedWallAlongHelper(silWbH, 0, 0.85, 0.34, () => 0.05, medMat));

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

    // Continue crisp dashed lane divider along grade-level merge segment (68..98% of upRamp) over unified asphalt
    addDashedLineAlongHelper(
      markingsGrp,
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

    // Retaining Parapet Walls ending smoothly BEFORE chevron gore & INTERAKSI SPACE zebra (~68% of upRamp!)
    const retWallMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.74 });
    const railMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
    const wallEndIdx = Math.floor(helpers.upRamp.samples.length * 0.68);
    const upWallPts = helpers.upRamp.samples.slice(0, wallEndIdx).map((v) => [v.x, -v.z]);
    if (upWallPts.length >= 2) {
      const upWallH = buildPolylineHelper(upWallPts, (f) => helpers.upRamp.sampleAtS(f * helpers.upRamp.totalLen * 0.68).pos.y);
      scene.add(createExtrudedWallAlongHelper(upWallH, -4.45, 0.56, 1.15, (y) => y - 0.35, retWallMat));
      scene.add(createExtrudedWallAlongHelper(upWallH, 4.45, 0.56, 1.15, (y) => y - 0.35, retWallMat));
      scene.add(createExtrudedWallAlongHelper(upWallH, -4.45, 0.09, 1.65, () => 1.15, railMetalMat));
      scene.add(createExtrudedWallAlongHelper(upWallH, 4.45, 0.09, 1.65, () => 1.15, railMetalMat));
    }

    // 18 CURVED CONCRETE LOUVER / PERGOLA RIBS at Underpass SW Exit Mouth (in front of Revo Billiard, exact Google Maps!)
    const louverCoords = geomData?.underpass_louvers_curve || [[-92, -68], [-74, -58], [-58, -45], [-51.5, -39.2]];
    const louverH = buildPolylineHelper(louverCoords, () => 0.08);
    const louverMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.68 });
    const louverDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 });
    // Dark recessed tunnel trough beneath louvers
    scene.add(createTexturedRibbon3D(louverH, 8.2, texUnderpass2Lane, 0.06, -1.6));
    scene.add(createExtrudedWallAlongHelper(louverH, -4.5, 0.52, 1.4, () => -1.7, retWallMat));
    scene.add(createExtrudedWallAlongHelper(louverH, 4.5, 0.52, 1.4, () => -1.7, retWallMat));
    const numRibs = 18;
    for (let i = 0; i < numRibs; i++) {
      const s = (i / (numRibs - 1)) * louverH.totalLen;
      const smp = louverH.sampleAtS(s);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 9.6), louverMat);
      rib.position.set(smp.pos.x, 1.55, smp.pos.z);
      rib.rotation.y = rotYFromTangent(smp.dir.x, smp.dir.z);
      rib.castShadow = true;
      scene.add(rib);
    }

    // West Tunnel Entry Portal & Box Tunnel Entrance under KRL tracks (flush sign, ZERO sideways shark-fin bug!)
    const entrySmp = helpers.upSurfaceW.sampleAtS(helpers.upSurfaceW.totalLen - 1.5);
    const entryPortal = new THREE.Group();
    const portalConcMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
    const portalTrimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
    // Left & right portal piers + overhead concrete lintel beam (hollow arch opening for real vehicles to drive in!)
    const pColL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.6, 1.4), portalConcMat);
    pColL.position.set(0, 2.3, -4.9);
    const pColR = pColL.clone();
    pColR.position.set(0, 2.3, 4.9);
    const pLintel = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.5, 11.2), portalTrimMat);
    pLintel.position.set(0, 3.95, 0);
    // Dark recessed interior backing plane slightly behind portal front (-X is West approach, +X is into tunnel)
    const pDark = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 3.25), louverDarkMat);
    pDark.position.set(1.25, 1.62, 0);
    pDark.rotation.y = -Math.PI / 2;
    // Sign backing plate flush on West (-X) face of portal lintel (parallel to Z, ZERO 90-deg rotation!)
    const pSignBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.18, 8.7), new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.5 }));
    pSignBack.position.set(-1.4, 3.92, 0);
    // Crisp front signboard facing West (-X) toward approaching Jl. Dewi Sartika drivers!
    const pSignTex = makeSignTexture("#065f46", "#ffffff", "UNDERPASS DEWI SARTIKA", "1 ARAH -> JL. MARGONDA RAYA");
    const pSignFace = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.08), new THREE.MeshBasicMaterial({ map: pSignTex }));
    pSignFace.position.set(-1.49, 3.92, 0);
    pSignFace.rotation.y = -Math.PI / 2;
    // Short flanking concrete wing walls guiding approach lanes cleanly into the portal mouth
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(14.0, 1.05, 0.45), portalConcMat);
    wingL.position.set(-8.2, 0.52, -4.55);
    const wingR = wingL.clone();
    wingR.position.set(-8.2, 0.52, 4.55);
    entryPortal.add(pColL, pColR, pLintel, pDark, pSignBack, pSignFace, wingL, wingR);
    entryPortal.position.set(entrySmp.pos.x, 0, entrySmp.pos.z);
    entryPortal.rotation.y = rotYFromTangent(entrySmp.dir.x, entrySmp.dir.z);
    scene.add(entryPortal);

    // White Chevron Gore Markings (>>>>>>) right where parapet ends before INTERAKSI SPACE zebra!
    for (let k = 0; k < 6; k++) {
      const s = helpers.upRamp.totalLen * (0.69 + k * 0.024);
      const smp = helpers.upRamp.sampleAtS(s);
      const rightV = new THREE.Vector3(-smp.dir.z, 0, smp.dir.x);
      const gPos = smp.pos.clone().addScaledVector(rightV, 4.1 - k * 0.28);
      const chev = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 3.0 - k * 0.34), markWhiteMat);
      chev.rotation.x = -Math.PI / 2;
      chev.rotation.z = rotYFromTangent(smp.dir.x, smp.dir.z) + 0.35;
      chev.position.set(gPos.x, 0.082, gPos.z);
      scene.add(chev);
    }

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
    pulauGrass.position.y = 0.30;
    pulauGrass.scale.set(0.92, 1, 0.92);
    // Re-center scale around centroid
    const pCx = pulauPoly.reduce((s, p) => s + p[0], 0) / pulauPoly.length;
    const pCy = pulauPoly.reduce((s, p) => s + p[1], 0) / pulauPoly.length;
    pulauGrass.position.set(pCx * 0.08, 0.30, -pCy * 0.08);
    scene.add(pulauGrass);

    // Low green perimeter fence posts & shrubs around Pulau Segitiga Tugu Jam
    const greenFenceMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
    for (let i = 0; i < pulauPoly.length; i++) {
      const a = pulauPoly[i];
      const b = pulauPoly[(i + 1) % pulauPoly.length];
      const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const midX = (a[0] + b[0]) * 0.5;
      const midY = (a[1] + b[1]) * 0.5;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen * 0.88, 0.42, 0.08), greenFenceMat);
      rail.position.copy(pt(midX, midY, 0.52));
      rail.rotation.y = Math.atan2(b[1] - a[1], b[0] - a[0]);
      scene.add(rail);
    }

    // ICONIC 4-PILLAR HOLLOW TUGU JAM MARGONDA (Matching Street View Images 5-6!)
    const tuguPos = geomData?.landmarks?.tugu_jam || { dx: 6.2, dy: -20.5 };
    const tugu = new THREE.Group();
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });
    const mintBaseMat = new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.7 });
    const goldAccentMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 });
    const louverRoofMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.72 });

    // Base plinth
    const tBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, 2.8), creamMat);
    tBase.position.y = 0.25;
    tugu.add(tBase);

    // 4 Slim Square Pillars (Hollow center opening below y=5.0m — signature architecture of Tugu Jam Margonda!)
    for (const px of [-0.92, 0.92]) {
      for (const pz of [-0.92, 0.92]) {
        const lowerCol = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.2, 0.42), mintBaseMat);
        lowerCol.position.set(px, 1.1, pz);
        const upperCol = new THREE.Mesh(new THREE.BoxGeometry(0.38, 6.4, 0.38), creamMat);
        upperCol.position.set(px, 4.9, pz);
        upperCol.castShadow = true;
        tugu.add(lowerCol, upperCol);
      }
    }
    // Upper Clock & Emblem Box (y = 4.9..8.1m)
    const upperBox = new THREE.Mesh(new THREE.BoxGeometry(2.15, 3.2, 2.15), creamMat);
    upperBox.position.y = 6.5;
    upperBox.castShadow = true;
    tugu.add(upperBox);

    // Vertical Gold-Yellow Corner Trim Strips + Depok Emblem + Circular White Clock Faces on all 4 sides!
    const clockMat = new THREE.MeshBasicMaterial({ map: makeClockFaceTexture() });
    const emblemMat = new THREE.MeshBasicMaterial({ map: makeDepokEmblemTexture() });
    for (let side = 0; side < 4; side++) {
      const ang = (side * Math.PI) / 2;
      const sx = Math.sin(ang);
      const sz = Math.cos(ang);
      const cf = new THREE.Mesh(new THREE.CircleGeometry(0.56, 20), clockMat);
      cf.position.set(sx * 1.11, 7.35, sz * 1.11);
      cf.rotation.y = ang;
      const emb = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), emblemMat);
      emb.position.set(sx * 1.10, 5.85, sz * 1.10);
      emb.rotation.y = ang;
      tugu.add(cf, emb);
    }
    for (const px of [-1.02, 1.02]) {
      for (const pz of [-1.02, 1.02]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.9, 0.2), goldAccentMat);
        strip.position.set(px, 6.45, pz);
        tugu.add(strip);
      }
    }
    // Tiered Louvered Pyramid Roof (Yellow cornice + Dark louvered frieze + Pyramid cap)
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.26, 2.75), goldAccentMat);
    cornice.position.y = 8.22;
    const louverBand = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.65, 2.35), louverRoofMat);
    louverBand.position.y = 8.68;
    const roofCap = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.45, 4), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 }));
    roofCap.position.y = 9.72;
    roofCap.rotation.y = Math.PI / 4;
    tugu.add(cornice, louverBand, roofCap);

    tugu.position.copy(pt(tuguPos.dx, tuguPos.dy, 0.24));
    tugu.rotation.y = 0.52;
    scene.add(tugu);

    // 8. PRECISION ALIGNED RED RHK MOTOR BOXES (STRICTLY UPSTREAM OF ZEBRA CROSS, ZERO OVERLAP!)
    const rhkMat = new THREE.MeshBasicMaterial({ map: makeRhkRedTexture() });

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

    // Zebra Crossings with Mathematically Verified Off-Asphalt Sidewalk / Island Waiting Bays (ZERO on asphalt!)
    const zMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
    const sidewalkPadMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82 });
    const tactileMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
    const pedPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 });
    const pedHeadMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });

    function addSidewalkPadAndPedSignal(zebraId, waitPos, alongZebra, perpRoad, isOnIsland) {
      const yPad = isOnIsland ? 0.28 : 0.18;
      if (!isOnIsland) {
        const pad = new THREE.Group();
        const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.20, 2.8), sidewalkPadMat);
        slab.position.y = 0.09;
        const guide = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.21, 2.4), tactileMat);
        guide.position.set(0.9, 0.10, 0);
        pad.add(slab, guide);
        pad.position.set(waitPos.x, 0, waitPos.z);
        pad.rotation.y = rotYFromTangent(alongZebra.x, alongZebra.z);
        scene.add(pad);
      }
      // Compact Pelican pedestrian signal pole beside waiting pad (per-zebra independent status!)
      const pGrp = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.9, 8), pedPoleMat);
      post.position.y = 1.45;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.26), pedHeadMat);
      head.position.set(0, 2.68, 0);
      const lensMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const lensF = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lensMat);
      lensF.position.set(0.15, 2.68, 0);
      const lensB = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lensMat);
      lensB.position.set(-0.15, 2.68, 0);
      pGrp.add(post, head, lensF, lensB);
      const polePos = waitPos.clone().addScaledVector(perpRoad, 1.45);
      pGrp.position.set(polePos.x, 0, polePos.z);
      pGrp.rotation.y = rotYFromTangent(alongZebra.x, alongZebra.z);
      scene.add(pGrp);
      if (!refs.pedSignalByZebra[zebraId]) refs.pedSignalByZebra[zebraId] = [];
      refs.pedSignalByZebra[zebraId].push(lensMat);
      refs.pedSignalMats.push(lensMat);
      return yPad;
    }

    function addZebraCrossing(cfgZ, registerPed = true) {
      const pA = pt(cfgZ.curbA[0], cfgZ.curbA[1], 0.083);
      const pB = pt(cfgZ.curbB[0], cfgZ.curbB[1], 0.083);
      const diff = new THREE.Vector3().subVectors(pB, pA);
      const span = diff.length();
      const alongZebra = diff.clone().normalize();
      const perpRoad = new THREE.Vector3(-alongZebra.z, 0, alongZebra.x).normalize();
      const center = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const stripeWidth = cfgZ.stripeWidth || 2.8;

      const g = new THREE.Group();
      const numStripes = Math.max(4, Math.floor(span / 1.05));
      for (let i = 0; i < numStripes; i++) {
        const u = (i + 0.5) / numStripes - 0.5;
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(stripeWidth, 0.52), zMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(0, 0.083, u * (span - 0.7));
        g.add(stripe);
      }
      if (cfgZ.hasStopLine) {
        const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, span * 0.88), zMat);
        sl.rotation.x = -Math.PI / 2;
        sl.position.set((cfgZ.stopDirSign || 1) * (stripeWidth * 0.5 + 1.1), 0.084, 0);
        g.add(sl);
      }
      g.position.set(center.x, 0, center.z);
      g.rotation.y = rotYFromTangent(perpRoad.x, perpRoad.z);
      scene.add(g);

      if (registerPed) {
        const waitA = cfgZ.waitA ? pt(cfgZ.waitA[0], cfgZ.waitA[1], 0.083) : pA.clone().addScaledVector(alongZebra, -1.6);
        const waitB = cfgZ.waitB ? pt(cfgZ.waitB[0], cfgZ.waitB[1], 0.083) : pB.clone().addScaledVector(alongZebra, 1.6);
        const waitAY = addSidewalkPadAndPedSignal(cfgZ.id, waitA, alongZebra, perpRoad, false);
        const waitBY = addSidewalkPadAndPedSignal(cfgZ.id, waitB, alongZebra.clone().negate(), perpRoad, Boolean(cfgZ.endOnPulauB));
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
    for (let s = 15; s < helpers.krlNB.totalLen - 15; s += 38) {
      const smp = helpers.krlNB.sampleAtS(s);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const pRight = smp.pos.clone().addScaledVector(leftV, -3.2);
      const pLeft = smp.pos.clone().addScaledVector(leftV, 7.6);
      const midPortal = pLeft.clone().add(pRight).multiplyScalar(0.5);
      const portalRot = rotYFromTangent(smp.dir.x, smp.dir.z);
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.2, 0.28), catenaryPoleMat);
      p1.position.set(pRight.x, 3.6, pRight.z);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.2, 0.28), catenaryPoleMat);
      p2.position.set(pLeft.x, 3.6, pLeft.z);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 11.2), catenaryPoleMat);
      beam.position.set(midPortal.x, 6.95, midPortal.z);
      beam.rotation.y = portalRot;
      scene.add(p1, p2, beam);
      const wNB = smp.pos.clone();
      const wSB = smp.pos.clone().addScaledVector(leftV, 4.4);
      catWireRight.push([wNB.x, -wNB.z]);
      catWireLeft.push([wSB.x, -wSB.z]);
    }
    const cw1 = createSolidRibbon(catWireRight, 0.08, 5.65, wireMat);
    const cw2 = createSolidRibbon(catWireLeft, 0.08, 5.65, wireMat);
    if (cw1) scene.add(cw1);
    if (cw2) scene.add(cw2);

    // KRL Concrete Overpass Bridge Deck directly UNDER double-track ballast/rails over Underpass tunnel!
    const krlX = geomData?.landmarks?.krl_underpass_crossing || { dx: -163.21, dy: -72.22, rot_y: 1.2535 };
    const krlBridge = new THREE.Group();
    // Deck top sits strictly at y = +0.055m (BELOW ballast 0.08m, sleepers 0.17m, steel rails 0.30m!)
    const bDeck = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.72, 13.6), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 }));
    bDeck.position.y = -0.305;
    // Left & right structural side parapets running strictly PARALLEL outside the 11.4m railway ballast!
    const bRail1 = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.85, 0.42), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 }));
    bRail1.position.set(0, 0.42, 6.55);
    const bRail2 = bRail1.clone();
    bRail2.position.z = -6.55;
    krlBridge.add(bDeck, bRail1, bRail2);
    krlBridge.position.copy(pt(krlX.dx, krlX.dy, 0));
    krlBridge.rotation.y = Number(krlX.rot_y || 1.2535);
    scene.add(krlBridge);

    // 10. APILL 3-LEG CANTILEVER GANTRIES & PELICAN PEDESTRIAN SIGNALS
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.34 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

    function addTrafficGantry(pos3, rotY, bulbBucket) {
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 10), poleMat);
      post.position.set(0, 3.1, 0);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.2, 8), poleMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(0, 5.95, 2.5);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.55, 0.52), housingMat);
      box.position.set(0, 5.45, 3.85);
      g.add(post, arm, box);

      const bulbs = [];
      [0.44, 0, -0.44].forEach((dy, i) => {
        const bm = new THREE.MeshBasicMaterial({ color: i === 0 ? 0xff2a2a : 0x1e293b });
        const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bm);
        b1.position.set(0.28, 5.45 + dy, 3.85);
        const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bm);
        b2.position.set(-0.28, 5.45 + dy, 3.85);
        g.add(b1, b2);
        bulbs.push(b1, b2);
      });
      bulbBucket.push([bulbs[0], bulbs[2], bulbs[4]], [bulbs[1], bulbs[3], bulbs[5]]);

      const pedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const pedBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.28), housingMat);
      pedBox.position.set(0, 2.75, 0.24);
      const pedLens = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), pedMat);
      pedLens.position.set(0, 2.75, 0.4);
      g.add(pedBox, pedLens);
      refs.pedSignalMats.push(pedMat);

      g.position.copy(pos3);
      g.rotation.y = rotY;
      refs.signalGroup.add(g);
    }

    // North Margonda SB gantry (East sidewalk cleanly clear of RHK North & Pos Polisi)
    addTrafficGantry(pt(29.2, 16.2, 0), rotYFromTangent(northRhkSmp.dir.x, northRhkSmp.dir.z), refs.signalBulbs.north);
    // South Kartini NB gantries (West parapet & Pulau Tugu Jam NW corner, arms reaching cleanly over Kartini NB)
    const southSmp = helpers.kartiniNB.sampleAtS(helpers.kartiniNB.totalLen - 25.0);
    addTrafficGantry(pt(-13.8, -9.8, 0), rotYFromTangent(southSmp.dir.x, southSmp.dir.z), refs.signalBulbs.southStraight);
    addTrafficGantry(pt(3.4, -18.0, 0), rotYFromTangent(southSmp.dir.x, southSmp.dir.z) + Math.PI, refs.signalBulbs.southRight);
    // East Siliwangi WB gantry (South sidewalk cleanly behind RHK East — ZERO overlap over RHK box!)
    const eastSmp = helpers.siliwangiMouthWB.sampleAtS(16.0);
    addTrafficGantry(pt(32.5, -24.4, 0), rotYFromTangent(eastSmp.dir.x, eastSmp.dir.z), refs.signalBulbs.east);
    // Midblock Pelican Gantries at Zebra INTERAKSI SPACE (stops NB/SB & Underpass traffic safely when pedestrians cross!)
    const midSmpNB = helpers.margondaNB.sampleAtS(helpers.margondaNB.closestS(78, 127));
    addTrafficGantry(pt(65.5, 132.0, 0), rotYFromTangent(midSmpNB.dir.x, midSmpNB.dir.z), refs.signalBulbs.midblock);
    addTrafficGantry(pt(97.5, 121.0, 0), rotYFromTangent(midSmpNB.dir.x, midSmpNB.dir.z) + Math.PI, refs.signalBulbs.midblock);

    // 11. SCENARIO-DEPENDENT GROUPS: ALT 2 ZIPPER MERGE 60m, BUS LAY-BYS, ALT 3 WIDENING, ALT 4 FLYOVER!
    // 11A. Alt 2/3/4 Zipper Merge Taper 60m + Green Delineator Cones (North of INTERAKSI SPACE zebra!)
    const delinMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 });
    const delinWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (let s = sMergeOnMargondaNB - 14; s <= sMergeOnMargondaNB + 48; s += 5.5) {
      const smp = helpers.margondaNB.sampleAtS(Math.max(0, Math.min(helpers.margondaNB.totalLen, s)));
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const frac = Math.max(0, (s - (sMergeOnMargondaNB - 14)) / 62);
      const lat = 6.2 * (1 - frac) + 4.8 * frac;
      const p = smp.pos.clone().addScaledVector(leftV, lat);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.88, 8), delinMat);
      post.position.set(p.x, 0.46, p.z);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 8), delinWhiteMat);
      band.position.set(p.x, 0.72, p.z);
      refs.mergeTaperGroup.add(post, band);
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
    mergeSign.rotation.y = 0.55;
    refs.mergeTaperGroup.add(mergeSign);

    // 11B. Alt 2/3/4 Biskita Trans Depok Bus Lay-Bys (Halte INTERAKSI SPACE & Jl. Siliwangi)
    const laybyMat = new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.85 });
    const shelterGlass = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.35 });
    function addBusLayby(helper, sPos, sideSign, labelText) {
      const smp = helper.sampleAtS(Math.max(4, Math.min(helper.totalLen - 4, sPos)));
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const g = new THREE.Group();
      const pad = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.08, 3.0), laybyMat);
      pad.position.set(0, 0.06, 0);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 2.1), shelterGlass);
      roof.position.set(0, 2.75, sideSign * 1.9);
      const back = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.2, 0.14), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
      back.position.set(0, 1.3, sideSign * 2.7);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.55, 0.16),
        new THREE.MeshBasicMaterial({ map: makeSignTexture("#0369a1", "#ffffff", labelText) })
      );
      sign.position.set(0, 2.8, sideSign * 0.9);
      g.add(pad, roof, back, sign);
      const baseP = smp.pos.clone().addScaledVector(leftV, sideSign * 5.8);
      g.position.set(baseP.x, 0, baseP.z);
      g.rotation.y = rotYFromTangent(smp.dir.x, smp.dir.z);
      refs.laybyGroup.add(g);
    }
    addBusLayby(helpers.margondaSB, helpers.margondaSB.totalLen - 135, 1, "TELUK HALTE BISKITA MARGONDA");
    addBusLayby(helpers.siliwangiEast, 95, -1, "TELUK HALTE BISKITA SILIWANGI");

    // 11C. Alt 3 Visual Widening on Jl. Siliwangi East (2/2-TT -> 4/2-T with Land Acquisition, clean y = 0.068)
    const silWideStrip = createTexturedRibbon3D(helpers.siliwangiEast, 14.2, makeFlyover4LaneTexture(), 0.055, -0.004);
    refs.wideningGroup.add(silWideStrip);

    // 11D. ALT 4: FLYOVER UTARA-SELATAN MARGONDA-KARTINI (550m 4/2-T Elevasi +6.8m, Roadmap >2036!)
    const foDeckTex = makeFlyover4LaneTexture();
    const foDeckRibbon = createTexturedRibbon3D(flyoverHelper, 13.8, foDeckTex, 0.055, 0.06);
    refs.flyoverGroup.add(foDeckRibbon);
    // Prestressed Concrete Box Girder Underside + Tall Parapets + Center Barrier following exact +6.8m elevation!
    const foConcMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68 });
    const foGirderMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.74 });
    refs.flyoverGroup.add(createExtrudedWallAlongHelper(flyoverHelper, 0, 12.8, (y) => y + 0.02, (y) => Math.max(0.05, y - 1.35), foGirderMat));
    refs.flyoverGroup.add(createExtrudedWallAlongHelper(flyoverHelper, -6.95, 0.5, (y) => y + 1.05, (y) => Math.max(0.05, y - 0.15), foConcMat));
    refs.flyoverGroup.add(createExtrudedWallAlongHelper(flyoverHelper, 6.95, 0.5, (y) => y + 1.05, (y) => Math.max(0.05, y - 0.15), foConcMat));
    refs.flyoverGroup.add(createExtrudedWallAlongHelper(flyoverHelper, 0, 0.55, (y) => y + 0.72, (y) => y + 0.02, foConcMat));

    // 12 Reinforced Concrete T-Piers supporting the Flyover span (only where deck y > 2.4m, clear of center junction!)
    for (let s = 75; s < flyoverHelper.totalLen - 75; s += 34) {
      const smp = flyoverHelper.sampleAtS(s);
      if (smp.pos.y < 2.4) continue;
      if (Math.hypot(smp.pos.x - juncXY[0], -smp.pos.z - juncXY[1]) < 19) continue;
      const pier = new THREE.Group();
      const colH = smp.pos.y - 1.3;
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.6, colH, 3.0), foGirderMat);
      col.position.y = colH * 0.5;
      col.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.25, 11.8), foConcMat);
      head.position.y = colH + 0.3;
      pier.add(col, head);
      pier.position.set(smp.pos.x, 0, smp.pos.z);
      pier.rotation.y = rotYFromTangent(smp.dir.x, smp.dir.z);
      refs.flyoverGroup.add(pier);
    }
    refs.flyoverGroup.visible = false;

    // 12. REALISTIC CONTEXT LANDMARKS (Pos Polisi clear of RHK North, Linear Taman Tribhuana, INTERAKSI SPACE, KPP, Shell!)
    const posPos = { dx: 35.5, dy: 13.8 };
    const posPol = new THREE.Group();
    const ppBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.0, 3.2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
    ppBody.position.y = 1.5;
    const ppBand = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.6, 3.3), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }));
    ppBand.position.y = 2.65;
    const ppRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.2, 4), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 }));
    ppRoof.position.y = 3.55; ppRoof.rotation.y = Math.PI / 4;
    posPol.add(ppBody, ppBand, ppRoof);
    posPol.position.copy(pt(posPos.dx, posPos.dy, 0));
    posPol.rotation.y = 0.52;
    scene.add(posPol);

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
    const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x1f6f43, roughness: 0.85 });
    const treeLeafMat2 = new THREE.MeshStandardMaterial({ color: 0x2d8a52, roughness: 0.85 });
    function addTree(dx, dy, scale = 1.0) {
      const tr = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 2.4 * scale, 6), treeTrunkMat);
      trunk.position.y = 1.2 * scale;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 * scale, 1), scale > 1.2 ? treeLeafMat : treeLeafMat2);
      crown.position.y = 3.2 * scale;
      crown.castShadow = true;
      tr.add(trunk, crown);
      tr.position.copy(pt(dx, dy, 0));
      scene.add(tr);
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

    // Contextual Landmark Buildings (INTERAKSI SPACE, KPP Pratama, Shell Siliwangi, Mardi Yuana)
    const interPos = geomData?.landmarks?.interaksi_space || { dx: 128, dy: 146 };
    const interGrp = new THREE.Group();
    const iMain = new THREE.Mesh(new THREE.BoxGeometry(20, 7.5, 13), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 }));
    iMain.position.y = 3.75;
    const iCanopy = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.7, 3.2), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
    iCanopy.position.set(0, 4.4, -7.0);
    const iSign = new THREE.Mesh(
      new THREE.BoxGeometry(10.0, 1.35, 0.25),
      new THREE.MeshBasicMaterial({ map: makeSignTexture("#111827", "#f8fafc", "INTERAKSI SPACE", "COFFEE & MERGE ZONE") })
    );
    iSign.position.set(0, 6.4, -6.7);
    interGrp.add(iMain, iCanopy, iSign);
    interGrp.position.copy(pt(interPos.dx, interPos.dy, 0));
    interGrp.rotation.y = 0.54;
    scene.add(interGrp);

    const kppPos = geomData?.landmarks?.kpp_sawangan || { dx: 125, dy: -52 };
    const kppGrp = new THREE.Group();
    const kppB = new THREE.Mesh(new THREE.BoxGeometry(24, 10.5, 15), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 }));
    kppB.position.y = 5.25;
    const kppRoof = new THREE.Mesh(new THREE.BoxGeometry(24.6, 1.0, 15.6), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 }));
    kppRoof.position.y = 10.8;
    kppGrp.add(kppB, kppRoof);
    kppGrp.position.copy(pt(kppPos.dx, kppPos.dy, 0));
    scene.add(kppGrp);

    const shellPos = geomData?.landmarks?.shell_siliwangi || { dx: 274, dy: -26 };
    const shellGrp = new THREE.Group();
    const shCan = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 9), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }));
    shCan.position.y = 5.0;
    const shRed = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.3, 9.2), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }));
    shRed.position.y = 5.55;
    shellGrp.add(shCan, shRed);
    for (const sx of [-4.2, 4.2]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.0, 0.65), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      col.position.set(sx, 2.5, 0);
      shellGrp.add(col);
    }
    shellGrp.position.copy(pt(shellPos.dx, shellPos.dy, 0));
    scene.add(shellGrp);

    // 13. PJU LED STREETLIGHTS (Median Margonda, Median Kartini, & Jl. Siliwangi)
    refs.pjuLampMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    function addPjuPole(pos3, rotY) {
      const p = new THREE.Group();
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 7.2, 6), poleMat);
      st.position.y = 3.6;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 2.2), poleMat);
      arm.position.set(0, 7.1, 0.9);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.72), refs.pjuLampMat);
      lamp.position.set(0, 7.0, 1.9);
      p.add(st, arm, lamp);
      p.position.copy(pos3);
      p.rotation.y = rotY;
      scene.add(p);
    }
    for (let s = 55; s < helpers.margondaNB.totalLen - 30; s += 55) {
      const smp = helpers.margondaNB.sampleAtS(s);
      const rightV = new THREE.Vector3(-smp.dir.z, 0, smp.dir.x);
      addPjuPole(smp.pos.clone().addScaledVector(rightV, 5.2), rotYFromTangent(smp.dir.x, smp.dir.z));
    }
    for (let s = 60; s < helpers.kartiniSB.totalLen - 35; s += 65) {
      const smp = helpers.kartiniSB.sampleAtS(s);
      const rightV = new THREE.Vector3(-smp.dir.z, 0, smp.dir.x);
      addPjuPole(smp.pos.clone().addScaledVector(rightV, 4.65), rotYFromTangent(smp.dir.x, smp.dir.z));
    }

    // 14. 1,300+ EXACT OSM BUILDING FOOTPRINTS (Ear-Clipping Concave Roof Triangulation — ZERO Roof Bugs!)
    const wallPos = [], wallNorm = [], wallCol = [];
    const palettes = [
      [0.88, 0.90, 0.92], [0.83, 0.86, 0.90], [0.90, 0.85, 0.79], [0.79, 0.83, 0.88],
    ];
    const roofPal = [
      [0.64, 0.32, 0.24], [0.56, 0.36, 0.27], [0.44, 0.49, 0.56], [0.58, 0.41, 0.28],
    ];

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

      for (let i = 0; i < pts3.length; i++) {
        const p0 = pts3[i];
        const p1 = pts3[(i + 1) % pts3.length];
        const ex = p1.x - p0.x, ez = p1.z - p0.z;
        const len = Math.hypot(ex, ez) || 1;
        const nx = ez / len, nz = -ex / len;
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
      const bMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide });
      refs.osmBuildingsMesh = new THREE.Mesh(bg, bMat);
      refs.osmBuildingsMesh.castShadow = true;
      refs.osmBuildingsMesh.receiveShadow = true;
      scene.add(refs.osmBuildingsMesh);
    }

    // 15. QUEUE & MERGE HEATMAP OVERLAY (Toggleable + Dynamic Opacity Bound!)
    const heatSimp = new THREE.Mesh(
      new THREE.CircleGeometry(28, 32),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
    );
    heatSimp.rotation.x = -Math.PI / 2;
    heatSimp.position.copy(pt(juncXY[0], juncXY[1], 0.14));
    const heatMerge = new THREE.Mesh(
      new THREE.CircleGeometry(24, 32),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    heatMerge.rotation.x = -Math.PI / 2;
    heatMerge.position.copy(pt(mergeXY[0], mergeXY[1], 0.14));
    refs.heatmapGroup.add(heatSimp, heatMerge);
    refs.heatmapGroup.userData = { hmSimp: heatSimp, hmMerge: heatMerge };

    scene.add(
      refs.waterBarrierGroup,
      refs.permanentMedianGroup,
      refs.mergeTaperGroup,
      refs.laybyGroup,
      refs.wideningGroup,
      refs.flyoverGroup,
      refs.signalGroup,
      refs.heatmapGroup,
      refs.vehicleGroup,
      refs.pedestrianGroup,
      refs.krlTrainGroup
    );

    // 16. VERIFIED TOPONYMY LABELS (Main vs Detail — Exact Satellite Positions!)
    refs.labelAnchors = [
      // Main tier
      { text: "Simpang 3 Jl. Margonda - Jl. Siliwangi", pos: pt(juncXY[0], juncXY[1] + 5, 11.5), kind: "road", tier: "main" },
      { text: "Tugu Jam Margonda (Pulau Segitiga)", pos: pt(tuguPos.dx, tuguPos.dy, 12.2), kind: "landmark", tier: "main" },
      { text: "Underpass Dewi Sartika (1-Arah)", pos: pt(-24, 10, 6.0), kind: "road", tier: "main" },
      { text: "Titik Merge Underpass (INTERAKSI SPACE)", pos: pt(mergeXY[0], mergeXY[1], 11.0), kind: "road", tier: "main" },
      { text: "Jl. Margonda Raya (Utara)", pos: pt(158, 252, 8.5), kind: "road", tier: "main" },
      { text: "Jl. Raya Kartini (Selatan 4/2-T)", pos: pt(-58, -145, 8.5), kind: "road", tier: "main" },
      { text: "Jl. Siliwangi (4 -> 2/2-TT)", pos: pt(168, -31, 8.5), kind: "road", tier: "main" },
      { text: "Rel Ganda KRL Jakarta Kota - Bogor", pos: pt(-158, -110, 10.5), kind: "road", tier: "main" },
      // Detail tier
      { text: "Pos Polisi & Tiang ATCS", pos: pt(posPos.dx, posPos.dy, 6.2), kind: "landmark", tier: "detail" },
      { text: "Taman Ra. Tribhuana", pos: pt(-14, 22, 6.5), kind: "landmark", tier: "detail" },
      { text: "Kisi Beton Mulut Underpass (Revo Billiard)", pos: pt(-72, -55, 6.5), kind: "landmark", tier: "detail" },
      { text: "Zebra Cross INTERAKSI SPACE", pos: pt(82, 128, 6.5), kind: "landmark", tier: "detail" },
      { text: "Bendung 1 Kalibaru (Kali Baru)", pos: pt(bendPos.dx, bendPos.dy, 6.5), kind: "landmark", tier: "detail" },
      { text: "KPP Pratama Depok Sawangan", pos: pt(kppPos.dx, kppPos.dy, 12.5), kind: "landmark", tier: "detail" },
      { text: "SPBU Shell Siliwangi", pos: pt(shellPos.dx, shellPos.dy, 8.0), kind: "landmark", tier: "detail" },
      { text: "Kompleks Mardi Yuana (Utara Jl. Cempaka)", pos: pt(392, 42, 10.5), kind: "landmark", tier: "detail" },
      { text: "U-Turn Aktif Kartini (Jl. Puri Permata)", pos: pt(-74, -252, 6.0), kind: "landmark", tier: "detail" },
    ];

    return refs;
  }

  function updateRoadMarkingStyle(refs, scenario) {
    const isUpgraded = scenario === "alt2" || scenario === "alt3" || scenario === "alt4";
    refs.siliwangiCenterSingleGroup.visible = !isUpgraded;
    refs.siliwangiCenterDoubleGroup.visible = isUpgraded;
  }

  function setSatelliteVisible(refs, visible) {
    const on = Boolean(visible);
    if (refs.satelliteMesh) refs.satelliteMesh.visible = on;
    if (refs.gridHelper) refs.gridHelper.visible = !on;
    if (refs.localRoadGroup) refs.localRoadGroup.visible = !on;
  }

  function applySceneLighting(mode, scene, lights, refs) {
    if (mode === "night") {
      scene.background = new THREE.Color(0x0b1222);
      scene.fog = new THREE.FogExp2(0x0b1222, 0.00055);
      lights.ambientLight.color.setHex(0x64748b); lights.ambientLight.intensity = 0.42;
      lights.hemiLight.color.setHex(0x1e293b); lights.hemiLight.groundColor.setHex(0x0f172a); lights.hemiLight.intensity = 0.45;
      lights.sunLight.color.setHex(0x93c5fd); lights.sunLight.intensity = 0.34;
      if (refs.groundMat) refs.groundMat.color.setHex(0x1e293b);
      if (refs.pjuLampMat) refs.pjuLampMat.color.setHex(0xfde047);
    } else if (mode === "sunset") {
      scene.background = new THREE.Color(0xf1c29b);
      scene.fog = new THREE.FogExp2(0xf1c29b, 0.00045);
      lights.ambientLight.color.setHex(0xffe4c4); lights.ambientLight.intensity = 0.36;
      lights.hemiLight.color.setHex(0xffd7a8); lights.hemiLight.groundColor.setHex(0x4b5563); lights.hemiLight.intensity = 0.58;
      lights.sunLight.color.setHex(0xfb923c); lights.sunLight.intensity = 0.95;
      if (refs.groundMat) refs.groundMat.color.setHex(0x8fa382);
      if (refs.pjuLampMat) refs.pjuLampMat.color.setHex(0xfef08a);
    } else {
      scene.background = new THREE.Color(0xcce2f5);
      scene.fog = new THREE.FogExp2(0xcce2f5, 0.00032);
      lights.ambientLight.color.setHex(0xffffff); lights.ambientLight.intensity = 0.32;
      lights.hemiLight.color.setHex(0xf0f7ff); lights.hemiLight.groundColor.setHex(0x6c806a); lights.hemiLight.intensity = 0.64;
      lights.sunLight.color.setHex(0xfffaf0); lights.sunLight.intensity = 0.92;
      if (refs.groundMat) refs.groundMat.color.setHex(0xa2b69c);
      if (refs.pjuLampMat) refs.pjuLampMat.color.setHex(0xe2e8f0);
    }
  }

  window.SIM3D.World = {
    pt,
    buildWorld,
    updateRoadMarkingStyle,
    setSatelliteVisible,
    applySceneLighting,
  };
})();
