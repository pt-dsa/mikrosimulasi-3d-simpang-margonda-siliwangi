/* ==========================================================================
   js/scene-world.js — KAJIAN_1 (Simpang Jl. Margonda Raya - Jl. Siliwangi)
   - Geometri Real OSM EPSG:32748: Simpang 3 Bersinyal (Utara Margonda, Selatan
     Kartini 4/2-T, Timur Siliwangi 4->2/2-TT) + Underpass Dewi Sartika 1-Arah
     (Terowongan + Open U-Trough Ramp 2 Lajur + Jalur Sepeda Hijau + Merge Nose)
   - Rel Ganda KRL Jakarta Kota-Bogor (Ballast, Bantalan Beton, Rel Baja, Tiang
     & Kawat LAA Catenary, Jembatan di atas Underpass) + Kali Baru
   - Landmark Real: Tugu Jam Margonda, Pos Polisi & ATCS, Taman Ra. Tribhuana,
     INTERAKSI SPACE & Bendung 1 Kalibaru, KPP Pratama, Shell, Mardi Yuana
   - Ekstrusi 1.300+ Bangunan OSM (ZERO overlap badan jalan)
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

  /* ------------------------------------------------------------------------
     Procedural Street-View Accurate Textures
     ------------------------------------------------------------------------ */
  function makeMultiLaneOneWayTexture(numLanes = 2, hasBikeLane = false) {
    const cvs = document.createElement("canvas");
    cvs.width = 512;
    cvs.height = 512;
    const ctx = cvs.getContext("2d");

    ctx.fillStyle = "#2d343e";
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 4800; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 36 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 8})`;
      ctx.fillRect(x, y, 2, 2);
    }

    let leftStart = 0;
    if (hasBikeLane) {
      // Emerald green bicycle lane on outer left (West) side of Underpass Dewi Sartika
      leftStart = 112;
      ctx.fillStyle = "#15803d";
      ctx.fillRect(14, 0, leftStart - 18, 512);
      ctx.fillStyle = "rgba(248, 250, 252, 0.9)";
      ctx.fillRect(leftStart - 4, 0, 8, 512);
      // Subtle bike symbol ticks
      ctx.fillStyle = "rgba(240, 253, 244, 0.72)";
      ctx.fillRect(54, 180, 12, 62);
      ctx.fillRect(46, 200, 28, 8);
    }

    const usableW = 512 - leftStart - 16;
    const laneW = usableW / numLanes;

    // Tire wear tracks
    ctx.fillStyle = "rgba(15, 20, 28, 0.22)";
    for (let l = 0; l < numLanes; l++) {
      const cx = leftStart + (l + 0.5) * laneW;
      ctx.fillRect(cx - laneW * 0.24, 0, laneW * 0.14, 512);
      ctx.fillRect(cx + laneW * 0.1, 0, laneW * 0.14, 512);
    }

    // Solid white edge lines
    ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
    ctx.fillRect(10, 0, 9, 512);
    ctx.fillRect(493, 0, 9, 512);

    // Dashed lane dividers
    ctx.fillStyle = "rgba(248, 250, 252, 0.9)";
    for (let l = 1; l < numLanes; l++) {
      const lx = leftStart + l * laneW - 4;
      for (let y = 18; y < 512; y += 116) {
        ctx.fillRect(lx, y, 8, 56);
      }
    }

    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function makeAsphalt2TTTexture(centerStyle = "single_white") {
    const cvs = document.createElement("canvas");
    cvs.width = 512;
    cvs.height = 512;
    const ctx = cvs.getContext("2d");

    ctx.fillStyle = "#2f3640";
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 4800; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 38 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
      ctx.fillRect(x, y, 2, 2);
    }

    ctx.fillStyle = "rgba(15, 20, 28, 0.2)";
    [138, 374].forEach((cx) => {
      ctx.fillRect(cx - 32, 0, 18, 512);
      ctx.fillRect(cx + 14, 0, 18, 512);
    });

    ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
    ctx.fillRect(16, 0, 10, 512);
    ctx.fillRect(486, 0, 10, 512);

    if (centerStyle === "double_yellow") {
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(243, 0, 9, 512);
      ctx.fillRect(260, 0, 9, 512);
    } else {
      ctx.fillStyle = "rgba(248, 250, 252, 0.92)";
      ctx.fillRect(250, 0, 12, 512);
    }

    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function makeSidewalkTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 256;
    cvs.height = 256;
    const ctx = cvs.getContext("2d");

    ctx.fillStyle = "#9aa6b5";
    ctx.fillRect(0, 0, 256, 256);

    // Yellow guiding block strip (real Jl. Margonda Raya!)
    ctx.fillStyle = "#eab308";
    ctx.fillRect(120, 0, 16, 256);

    ctx.strokeStyle = "rgba(51, 65, 85, 0.22)";
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    for (let y = 0; y < 256; y += 32) {
      const col = (y / 32) % 2 === 0 ? "#f8fafc" : "#1e293b";
      ctx.fillStyle = col;
      ctx.fillRect(0, y, 14, 32);
      ctx.fillRect(242, y, 14, 32);
    }

    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function makeYellowBoxTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 256;
    cvs.height = 256;
    const ctx = cvs.getContext("2d");
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 240);
    ctx.lineWidth = 6;
    for (let i = -256; i < 512; i += 44) {
      ctx.beginPath(); ctx.moveTo(i, 8); ctx.lineTo(i + 240, 248); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + 240, 8); ctx.lineTo(i, 248); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cvs);
    tex.anisotropy = 4;
    return tex;
  }

  function makeRhkRedTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 256;
    cvs.height = 128;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "#b91c1c";
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 8;
    ctx.strokeRect(5, 5, 246, 118);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 34px Calibri, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("RHK MOTOR", 128, 64);
    const tex = new THREE.CanvasTexture(cvs);
    tex.anisotropy = 4;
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
    ctx.font = "900 40px Calibri, Segoe UI, sans-serif";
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
    ctx.fillStyle = "#fefce8";
    ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#7c2d12";
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = "#1e293b";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.lineWidth = i % 3 === 0 ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
      ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
      ctx.stroke();
    }
    // Clock hands at 17:00 peak hour
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128, 52); ctx.stroke();
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(168, 186); ctx.stroke();
    return new THREE.CanvasTexture(cvs);
  }

  /* ------------------------------------------------------------------------
     Polyline & Textured Ribbon Builders (Supports 3D Elevation Profiles!)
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
      // Left vector (dir.z, 0, -dir.x) -> U=0 is Left edge, U=1 is Right edge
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

  function createExtrudedWallAlongHelper(helper, lateralOffsetLeft, wallThickness, topY, bottomYFn, mat) {
    const pts = helper.samples;
    if (!pts || pts.length < 2) return new THREE.Group();
    const grp = new THREE.Group();
    const halfT = wallThickness * 0.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const d = new THREE.Vector3().subVectors(p1, p0);
      const horizLen = Math.hypot(d.x, d.z);
      if (horizLen < 0.1) continue;
      const dir = new THREE.Vector3(d.x, 0, d.z).normalize();
      const leftVec = new THREE.Vector3(dir.z, 0, -dir.x);
      const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5).addScaledVector(leftVec, lateralOffsetLeft);
      const botY = bottomYFn((p0.y + p1.y) * 0.5);
      const h = Math.max(0.45, topY - botY);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(horizLen + 0.12, h, wallThickness), mat);
      seg.position.set(mid.x, botY + h * 0.5, mid.z);
      seg.rotation.y = rotYFromTangent(dir.x, dir.z);
      seg.castShadow = true;
      seg.receiveShadow = true;
      grp.add(seg);
    }
    return grp;
  }

  function createSolidRibbon(coords2D, width, y, mat) {
    if (!coords2D || coords2D.length < 2) return null;
    const pts = coords2D.map(([dx, dy]) => pt(dx, dy, y));
    const pos = [], idx = [];
    for (let i = 0; i < pts.length; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[Math.min(pts.length - 1, i + 1)];
      const d = new THREE.Vector3().subVectors(p1, p0);
      if (d.lengthSq() < 1e-6) continue;
      d.normalize();
      const perp = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(width * 0.5);
      const l = pts[i].clone().add(perp);
      const r = pts[i].clone().sub(perp);
      pos.push(l.x, l.y, l.z, r.x, r.y, r.z);
      if (i < pts.length - 1) {
        const b = i * 2;
        idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  /* ------------------------------------------------------------------------
     Build Complete Real-World OSM 3D Corridor for KAJIAN_1
     ------------------------------------------------------------------------ */
  function buildWorld(scene, geomData) {
    const mr = geomData?.main_roads || {};
    const juncXY = geomData?.junction_center || [8.5, -6.0];
    const mergeXY = geomData?.merge_nose || [109.83, 178.96];
    const portalExitXY = geomData?.portal_exit || [-51.54, -39.17];
    const portalEntryXY = geomData?.portal_entry || [-206.0, -69.3];

    // Build polyline helpers for every arterial/collector/underpass & KRL track
    const helpers = {
      margondaNB: buildPolylineHelper(mr.margonda_nb || [[0.7, -2.2], mergeXY, [269, 420]], () => 0.065),
      margondaSB: buildPolylineHelper(mr.margonda_sb || [[280, 413], [24.7, 13.3], [9.3, -8.8]], () => 0.065),
      margondaBKi: buildPolylineHelper(mr.margonda_bki || [[24.7, 13.3], [34.4, -12.6]], () => 0.062),
      kartiniNB: buildPolylineHelper(mr.kartini_nb || [[-82, -460], [-87.5, -93.2], [0.7, -2.2]], () => 0.065),
      kartiniSB: buildPolylineHelper(mr.kartini_sb || [[9.3, -8.8], [-11.2, -32.2], [-70, -460]], () => 0.065),
      siliwangiMouthEB: buildPolylineHelper(mr.siliwangi_mouth_eb || [[34.4, -12.6], [64.0, -20.9]], () => 0.062),
      siliwangiMouthWB: buildPolylineHelper(mr.siliwangi_mouth_wb || [[64.0, -20.9], [34.4, -20.7], [9.3, -8.8], [0.7, -2.2]], () => 0.062),
      siliwangiBKi: buildPolylineHelper(mr.siliwangi_bki || [[34.4, -20.7], [-11.2, -32.2]], () => 0.06),
      siliwangiEast: buildPolylineHelper(mr.siliwangi_east || [[64.0, -20.9], [460, -80]], () => 0.064),
      upSurfaceW: buildPolylineHelper(mr.underpass_surface_w || [[-460, -48], [-206, -69.3]], () => 0.068),
      upTunnel: buildPolylineHelper(mr.underpass_tunnel || [[-206, -69.3], [-51.54, -39.17]], () => 0.068),
      upRamp: buildPolylineHelper(mr.underpass_ramp || [[-51.54, -39.17], [-19.3, 0.3], [21.0, 57.2], [63.8, 123.1], [109.83, 178.96]], () => 0.068),
      krlSB: buildPolylineHelper(geomData?.railway_tracks?.krl_sb || [[53.7, 468], [-209.9, -212.5], [-266.7, -422]], () => 0.28),
      krlNB: buildPolylineHelper(geomData?.railway_tracks?.krl_nb || [[-243.6, -436], [-175.0, -117.7], [59.3, 468]], () => 0.28),
    };

    const sMergeOnMargondaNB = helpers.margondaNB.closestS(mergeXY[0], mergeXY[1]);

    const refs = {
      juncXY,
      mergeXY,
      portalExitXY,
      portalEntryXY,
      helpers,
      sMergeOnMargondaNB,
      groundMat: null,
      gridHelper: null,
      osmBuildingsMesh: null,
      siliwangiEastMesh: null,
      tex2TTSingleWhite: null,
      tex2TTDoubleYellow: null,
      waterBarrierGroup: new THREE.Group(),
      permanentMedianGroup: new THREE.Group(),
      mergeTaperGroup: new THREE.Group(),
      laybyGroup: new THREE.Group(),
      wideningGroup: new THREE.Group(),
      signalGroup: new THREE.Group(),
      heatmapGroup: new THREE.Group(),
      vehicleGroup: new THREE.Group(),
      pedestrianGroup: new THREE.Group(),
      krlTrainGroup: new THREE.Group(),
      pjuLampMat: null,
      signalBulbs: { north: [], southStraight: [], southRight: [], east: [] },
      pedSignalMats: [],
      zebraMeta: [],
      labelAnchors: [],
    };

    // 1. Ground Plane, Subtle Grid & 500m Study Radius Ring
    refs.groundMat = new THREE.MeshStandardMaterial({ color: 0x98b292, roughness: 0.98 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1320, 1280), refs.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    refs.gridHelper = new THREE.GridHelper(1120, 56, 0x8ea6be, 0xb2c5d8);
    refs.gridHelper.position.y = 0.012;
    refs.gridHelper.material.transparent = true;
    refs.gridHelper.material.opacity = 0.2;
    scene.add(refs.gridHelper);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(497.5, 500, 128),
      new THREE.MeshBasicMaterial({ color: 0x0284c7, side: THREE.DoubleSide, transparent: true, opacity: 0.34 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    scene.add(ring);

    // 2. Kali Baru Waterway + Concrete Embankment + Bendung 1 Kalibaru
    const riverMat = new THREE.MeshStandardMaterial({ color: 0x1d7a9c, roughness: 0.24, metalness: 0.22, side: THREE.DoubleSide });
    const bankMat = new THREE.MeshStandardMaterial({ color: 0x7c8691, roughness: 0.9, side: THREE.DoubleSide });
    (geomData?.river_kalibaru || []).forEach((rv) => {
      if (!rv.pts || rv.pts.length < 2) return;
      const bank = createSolidRibbon(rv.pts, 8.2, 0.016, bankMat);
      const water = createSolidRibbon(rv.pts, 5.8, 0.024, riverMat);
      if (bank) scene.add(bank);
      if (water) scene.add(water);
    });

    // Bendung 1 Kalibaru (Weir gate structure near merge zone)
    const weir = new THREE.Group();
    const wDeck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.8, 4.2), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 }));
    wDeck.position.y = 0.4;
    const wGate1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 0.4), new THREE.MeshStandardMaterial({ color: 0x0369a1, metalness: 0.5 }));
    wGate1.position.set(-2.2, 1.3, 0);
    const wGate2 = wGate1.clone();
    wGate2.position.set(2.2, 1.3, 0);
    weir.add(wDeck, wGate1, wGate2);
    weir.position.copy(pt(64, 148, 0));
    weir.rotation.y = 0.52;
    scene.add(weir);

    // 3. ALL Real OSM Local Roads (Merged into 1 draw call)
    const localPos = [], localIdx = [];
    let vOff = 0;
    (geomData?.local_roads || []).forEach((lr) => {
      if (!lr.pts || lr.pts.length < 2) return;
      const pts = lr.pts.map(([dx, dy]) => pt(dx, dy, 0.036));
      const halfW = (lr.w || 4.4) * 0.5;
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[Math.min(pts.length - 1, i + 1)];
        const d = new THREE.Vector3().subVectors(p1, p0);
        if (d.lengthSq() < 1e-6) continue;
        d.normalize();
        const perp = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(halfW);
        const l = pts[i].clone().add(perp);
        const r = pts[i].clone().sub(perp);
        localPos.push(l.x, l.y, l.z, r.x, r.y, r.z);
      }
      const nPts = (localPos.length / 3 - vOff) / 2;
      for (let i = 0; i < nPts - 1; i++) {
        const b = vOff + i * 2;
        localIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
      vOff = localPos.length / 3;
    });
    if (localPos.length > 0) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute("position", new THREE.Float32BufferAttribute(localPos, 3));
      lg.setIndex(localIdx);
      lg.computeVertexNormals();
      const lMesh = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0x47515e, roughness: 0.92, side: THREE.DoubleSide }));
      lMesh.receiveShadow = true;
      scene.add(lMesh);
    }

    // 4. Primary Arterials, Collector & Underpass Dewi Sartika (Exact Real Widths!)
    const texSidewalk = makeSidewalkTexture();
    const tex2LaneOneWay = makeMultiLaneOneWayTexture(2, false);
    const tex3LaneOneWay = makeMultiLaneOneWayTexture(3, false);
    const texUnderpass = makeMultiLaneOneWayTexture(2, true); // 2 motor lanes + green bike lane!
    refs.tex2TTSingleWhite = makeAsphalt2TTTexture("single_white");
    refs.tex2TTDoubleYellow = makeAsphalt2TTTexture("double_yellow");

    // 4A. Jl. Margonda Raya (Kaki Utara — Dual Carriageway, 100% Continuous Asphalt across Merge Nose!)
    const nbPreCoords = [];
    const nbPostCoords = [];
    for (let s = 0; s <= Math.min(helpers.margondaNB.totalLen, sMergeOnMargondaNB + 10); s += 8) {
      const p = helpers.margondaNB.sampleAtS(s).pos;
      nbPreCoords.push([p.x, -p.z]);
    }
    const pMergeEnd = helpers.margondaNB.sampleAtS(Math.min(helpers.margondaNB.totalLen, sMergeOnMargondaNB + 10)).pos;
    nbPreCoords.push([pMergeEnd.x, -pMergeEnd.z]);

    for (let s = Math.max(0, sMergeOnMargondaNB - 10); s <= helpers.margondaNB.totalLen; s += 8) {
      const p = helpers.margondaNB.sampleAtS(s).pos;
      nbPostCoords.push([p.x, -p.z]);
    }
    const pNbEnd = helpers.margondaNB.sampleAtS(helpers.margondaNB.totalLen).pos;
    nbPostCoords.push([pNbEnd.x, -pNbEnd.z]);

    if (nbPreCoords.length >= 2) {
      const hPre = buildPolylineHelper(nbPreCoords, () => 0.065);
      scene.add(createTexturedRibbon3D(hPre, 9.4, texSidewalk, 0.08, -0.025));
      scene.add(createTexturedRibbon3D(hPre, 7.4, tex2LaneOneWay, 0.055, 0));
    }
    if (nbPostCoords.length >= 2) {
      const hPost = buildPolylineHelper(nbPostCoords, () => 0.067);
      scene.add(createTexturedRibbon3D(hPost, 12.8, texSidewalk, 0.08, -0.025));
      scene.add(createTexturedRibbon3D(hPost, 10.6, tex3LaneOneWay, 0.055, 0));
    }

    // Southbound (East of median): 3 incoming lanes + BKi slip curve
    scene.add(createTexturedRibbon3D(helpers.margondaSB, 12.6, texSidewalk, 0.08, -0.025));
    scene.add(createTexturedRibbon3D(helpers.margondaSB, 10.4, tex3LaneOneWay, 0.055, 0));
    scene.add(createTexturedRibbon3D(helpers.margondaBKi, 4.6, tex2LaneOneWay, 0.07, 0.002));

    // Concrete Median strip between Margonda NB & SB
    const medMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.72 });
    const medTurfMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.88 });
    const medPts = [];
    for (let s = 26; s < helpers.margondaNB.totalLen - 12; s += 14) {
      const snb = helpers.margondaNB.sampleAtS(s);
      const rightOfNB = new THREE.Vector3(-snb.dir.z, 0, snb.dir.x);
      const midPt = snb.pos.clone().addScaledVector(rightOfNB, s < sMergeOnMargondaNB ? 5.6 : 6.6);
      medPts.push([midPt.x, -midPt.z]);
    }
    if (medPts.length >= 2) {
      const medH = buildPolylineHelper(medPts, () => 0.14);
      scene.add(createExtrudedWallAlongHelper(medH, 0, 1.35, 0.34, () => 0.05, medMat));
      scene.add(createExtrudedWallAlongHelper(medH, 0, 0.75, 0.38, () => 0.32, medTurfMat));
    }

    // 4B. Jl. Raya Kartini (Kaki Selatan — 4/2-T Bermedian)
    scene.add(createTexturedRibbon3D(helpers.kartiniNB, 9.2, texSidewalk, 0.08, -0.025));
    scene.add(createTexturedRibbon3D(helpers.kartiniNB, 7.2, tex2LaneOneWay, 0.055, 0));
    scene.add(createTexturedRibbon3D(helpers.kartiniSB, 9.2, texSidewalk, 0.08, -0.025));
    scene.add(createTexturedRibbon3D(helpers.kartiniSB, 7.2, tex2LaneOneWay, 0.055, 0));

    // Concrete Median Kartini (leaving opening near ±100m for Water Barrier vs Permanent Concrete!)
    const kartMedUpper = [];
    const kartMedGap = [];
    const kartMedLower = [];
    for (let s = 32; s < helpers.kartiniSB.totalLen - 18; s += 12) {
      const sk = helpers.kartiniSB.sampleAtS(s);
      const rightOfSB = new THREE.Vector3(-sk.dir.z, 0, sk.dir.x);
      const mp = sk.pos.clone().addScaledVector(rightOfSB, 4.9);
      const xy = [mp.x, -mp.z];
      if (s < 85) kartMedUpper.push(xy);
      else if (s <= 118) kartMedGap.push(xy);
      else if (Math.abs(s - 205) > 14 && Math.abs(s - 295) > 14) kartMedLower.push(xy);
    }
    if (kartMedUpper.length >= 2) {
      const hKU = buildPolylineHelper(kartMedUpper, () => 0.14);
      scene.add(createExtrudedWallAlongHelper(hKU, 0, 1.25, 0.34, () => 0.05, medMat));
    }
    if (kartMedLower.length >= 2) {
      const hKL = buildPolylineHelper(kartMedLower, () => 0.14);
      scene.add(createExtrudedWallAlongHelper(hKL, 0, 1.25, 0.34, () => 0.05, medMat));
    }

    // 4C. Jl. Siliwangi (Kaki Timur — Mulut 4 Lajur Bermedian Pendek -> 2/2-TT!)
    scene.add(createTexturedRibbon3D(helpers.siliwangiMouthEB, 7.2, tex2LaneOneWay, 0.06, 0.002));
    scene.add(createTexturedRibbon3D(helpers.siliwangiMouthWB, 7.2, tex2LaneOneWay, 0.06, 0.002));
    scene.add(createTexturedRibbon3D(helpers.siliwangiBKi, 4.8, tex2LaneOneWay, 0.06, 0));
    scene.add(createTexturedRibbon3D(helpers.siliwangiEast, 10.2, texSidewalk, 0.08, -0.025));
    refs.siliwangiEastMesh = createTexturedRibbon3D(helpers.siliwangiEast, 7.6, refs.tex2TTDoubleYellow, 0.055, 0);
    scene.add(refs.siliwangiEastMesh);

    // Short Concrete Median at Jl. Siliwangi Mouth (0-30m) + Water Barrier (30-60m)
    const silMedShort = buildPolylineHelper([[28, -14.5], [46, -17.5]], () => 0.14);
    scene.add(createExtrudedWallAlongHelper(silMedShort, 0, 0.9, 0.32, () => 0.05, medMat));

    // Orange Water Barriers (Alt 0 / Alt 1) vs Permanent Concrete Median (Alt 2 / Alt 3)
    const wbMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    const silGapH = buildPolylineHelper([[46, -17.5], [64, -20.8]], () => 0.14);
    for (let s = 1.2; s < silGapH.totalLen; s += 2.2) {
      const smp = silGapH.sampleAtS(s);
      const wb = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.78, 0.48), wbMat);
      wb.position.set(smp.pos.x, 0.42, smp.pos.z);
      wb.rotation.y = rotYFromTangent(smp.dir.x, smp.dir.z);
      refs.waterBarrierGroup.add(wb);
    }
    refs.permanentMedianGroup.add(createExtrudedWallAlongHelper(silGapH, 0, 0.9, 0.36, () => 0.05, medMat));
    if (kartMedGap.length >= 2) {
      const kGapH = buildPolylineHelper(kartMedGap, () => 0.14);
      for (let s = 1.2; s < kGapH.totalLen; s += 2.5) {
        const smp = kGapH.sampleAtS(s);
        const wb = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.8, 0.5), wbMat);
        wb.position.set(smp.pos.x, 0.42, smp.pos.z);
        wb.rotation.y = rotYFromTangent(smp.dir.x, smp.dir.z);
        refs.waterBarrierGroup.add(wb);
      }
      refs.permanentMedianGroup.add(createExtrudedWallAlongHelper(kGapH, 0, 1.25, 0.36, () => 0.05, medMat));
    }

    // 4D. Underpass Dewi Sartika (1-Arah Barat -> Timur -> Utara: Open U-Trough + Retaining Walls + Portal)
    scene.add(createTexturedRibbon3D(helpers.upSurfaceW, 8.6, texUnderpass, 0.055, 0));
    scene.add(createTexturedRibbon3D(helpers.upRamp, 8.6, texUnderpass, 0.055, 0));

    // Concrete Retaining Walls & Safety Fence along Open U-Trough Ramp (clearly visible above ground!)
    const retWallMat = new THREE.MeshStandardMaterial({ color: 0xaab5c2, roughness: 0.78 });
    const railMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
    const upRampWallPts = helpers.upRamp.samples.slice(0, Math.floor(helpers.upRamp.samples.length * 0.84)).map((v) => [v.x, -v.z]);
    const upWallH = buildPolylineHelper(upRampWallPts, () => 0.068);
    scene.add(createExtrudedWallAlongHelper(upWallH, -4.65, 0.52, 1.35, () => 0.04, retWallMat));
    scene.add(createExtrudedWallAlongHelper(upWallH, 4.65, 0.52, 1.35, () => 0.04, retWallMat));
    scene.add(createExtrudedWallAlongHelper(upWallH, -4.65, 0.1, 1.9, () => 1.35, railMetalMat));
    scene.add(createExtrudedWallAlongHelper(upWallH, 4.65, 0.1, 1.9, () => 1.35, railMetalMat));

    // Tunnel Exit Portal Headwall & Overhead Sign at (-51.54, -39.17)
    const exitSmp = helpers.upRamp.sampleAtS(2.0);
    const portalGrp = new THREE.Group();
    const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.9, 11.4), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 }));
    portalFrame.position.set(0, 2.45, 0);
    const portalDark = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.6, 8.8), new THREE.MeshBasicMaterial({ color: 0x090d16 }));
    portalDark.position.set(-0.15, 1.85, 0);
    const portalSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 1.25, 8.6),
      new THREE.MeshBasicMaterial({ map: makeSignTexture("#065f46", "#ffffff", "UNDERPASS DEWI SARTIKA", "1 ARAH -> JL. MARGONDA RAYA (UTARA)") })
    );
    portalSign.position.set(1.45, 4.25, 0);
    portalSign.rotation.y = Math.PI / 2;
    portalGrp.add(portalFrame, portalDark, portalSign);
    portalGrp.position.set(exitSmp.pos.x, 0, exitSmp.pos.z);
    portalGrp.rotation.y = rotYFromTangent(exitSmp.dir.x, exitSmp.dir.z);
    scene.add(portalGrp);

    // West Tunnel Entry Portal at (-206, -69.3)
    const entrySmp = helpers.upSurfaceW.sampleAtS(helpers.upSurfaceW.totalLen - 2.0);
    const entryPortal = portalGrp.clone();
    entryPortal.position.set(entrySmp.pos.x, 0, entrySmp.pos.z);
    entryPortal.rotation.y = rotYFromTangent(entrySmp.dir.x, entrySmp.dir.z);
    scene.add(entryPortal);

    // 4E. Simpang 3 Junction Apron (Clean Aligned Box), Yellow Box Junction, RHK Motor Merah & 3 Zebra Crosses
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x2d343e, roughness: 0.88 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.055, 25.0), apronMat);
    apron.position.copy(pt(juncXY[0] + 1.5, juncXY[1] - 0.5, 0.044));
    apron.rotation.y = 0.52;
    apron.receiveShadow = true;
    scene.add(apron);

    const ybj = new THREE.Mesh(
      new THREE.PlaneGeometry(16.5, 15.0),
      new THREE.MeshBasicMaterial({ map: makeYellowBoxTexture(), transparent: true, opacity: 0.86 })
    );
    ybj.rotation.x = -Math.PI / 2;
    ybj.rotation.z = 0.52;
    ybj.position.copy(pt(juncXY[0] + 1.0, juncXY[1] - 0.5, 0.078));
    scene.add(ybj);

    // RHK Merah Sepeda Motor (North Margonda SB & East Siliwangi WB!)
    const rhkMat = new THREE.MeshBasicMaterial({ map: makeRhkRedTexture() });
    const northStopSmp = helpers.margondaSB.sampleAtS(helpers.margondaSB.totalLen - 28.0);
    const rhkNorth = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 9.6), rhkMat);
    rhkNorth.rotation.x = -Math.PI / 2;
    rhkNorth.rotation.z = rotYFromTangent(northStopSmp.dir.x, northStopSmp.dir.z);
    rhkNorth.position.set(northStopSmp.pos.x, 0.082, northStopSmp.pos.z);
    scene.add(rhkNorth);

    const eastStopSmp = helpers.siliwangiMouthWB.sampleAtS(16.0);
    const rhkEast = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 6.2), rhkMat);
    rhkEast.rotation.x = -Math.PI / 2;
    rhkEast.rotation.z = rotYFromTangent(eastStopSmp.dir.x, eastStopSmp.dir.z);
    rhkEast.position.set(eastStopSmp.pos.x, 0.082, eastStopSmp.pos.z);
    scene.add(rhkEast);

    // 3 Zebra Crossings + Stop Lines (strictly perpendicular to each leg, stores exact endpoints for Pelican pedestrians!)
    const zMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    function addZebraLeg(id, smp, span, hasStopLine = true) {
      const g = new THREE.Group();
      for (let t = -span / 2 + 0.55; t < span / 2; t += 1.15) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.52), zMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(0, 0.081, t);
        g.add(stripe);
      }
      if (hasStopLine) {
        const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.45, span * 0.92), zMat);
        sl.rotation.x = -Math.PI / 2;
        sl.position.set(-2.3, 0.083, 0);
        g.add(sl);
      }
      g.position.set(smp.pos.x, 0, smp.pos.z);
      g.rotation.y = rotYFromTangent(smp.dir.x, smp.dir.z);
      scene.add(g);

      // Compute exact world start/end points behind sidewalks for sterile Pelican pedestrian simulation!
      const leftVec = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x).normalize();
      const curbOffset = span * 0.5 + 1.6;
      refs.zebraMeta.push({
        id,
        center: smp.pos.clone(),
        dir: smp.dir.clone(),
        pA: smp.pos.clone().addScaledVector(leftVec, curbOffset),
        pB: smp.pos.clone().addScaledVector(leftVec, -curbOffset),
        halfWidth: span * 0.5,
      });
    }

    const northZebraSmp = helpers.margondaSB.sampleAtS(helpers.margondaSB.totalLen - 22.0);
    const southZebraSmp = helpers.kartiniNB.sampleAtS(helpers.kartiniNB.totalLen - 25.0);
    const eastZebraSmp = helpers.siliwangiMouthWB.sampleAtS(22.0);
    addZebraLeg("zebra_utara", northZebraSmp, 9.8, true);
    addZebraLeg("zebra_selatan", southZebraSmp, 7.2, true);
    addZebraLeg("zebra_timur", eastZebraSmp, 6.8, true);

    // 5. REALISTIC KRL COMMUTER LINE DOUBLE-TRACK RAILWAY + OVERHEAD CATENARY (LAA) + OVERPASS BRIDGE!
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x6b6f75, roughness: 0.96, side: THREE.DoubleSide });
    const railSteelMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe3, metalness: 0.82, roughness: 0.25 });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 });
    const catenaryPoleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

    // Ballast bed under double tracks + sidings
    const krlMidCoords = [];
    for (let i = 0; i < helpers.krlNB.samples.length; i += 2) {
      const pN = helpers.krlNB.samples[i];
      krlMidCoords.push([pN.x - 2.6, -pN.z]);
    }
    const ballastMesh = createSolidRibbon(krlMidCoords, 11.8, 0.08, ballastMat);
    if (ballastMesh) scene.add(ballastMesh);
    (geomData?.railway_tracks?.sidings || []).forEach((sCoords) => {
      const sb = createSolidRibbon(sCoords, 3.2, 0.075, ballastMat);
      if (sb) scene.add(sb);
    });

    // Concrete sleepers (InstancedMesh) & Twin Steel Rails along BOTH KRL main tracks!
    const sleeperTransforms = [];
    [helpers.krlSB, helpers.krlNB].forEach((trk) => {
      const leftRailPts = [];
      const rightRailPts = [];
      for (let s = 0; s <= trk.totalLen; s += 1.35) {
        const smp = trk.sampleAtS(s);
        const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
        sleeperTransforms.push({ pos: smp.pos.clone(), rotY: rotYFromTangent(smp.dir.x, smp.dir.z) });
        if (Math.round(s) % 4 === 0 || s >= trk.totalLen - 1.5) {
          const lr = smp.pos.clone().addScaledVector(leftV, 0.56);
          const rr = smp.pos.clone().addScaledVector(leftV, -0.56);
          leftRailPts.push([lr.x, -lr.z]);
          rightRailPts.push([rr.x, -rr.z]);
        }
      }
      const rL = createSolidRibbon(leftRailPts, 0.14, 0.31, railSteelMat);
      const rR = createSolidRibbon(rightRailPts, 0.14, 0.31, railSteelMat);
      if (rL) scene.add(rL);
      if (rR) scene.add(rR);
    });

    const sleeperGeo = new THREE.BoxGeometry(0.28, 0.16, 2.2);
    const instSleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperTransforms.length);
    const dummy = new THREE.Object3D();
    sleeperTransforms.forEach((st, i) => {
      dummy.position.set(st.pos.x, 0.18, st.pos.z);
      dummy.rotation.set(0, st.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      instSleepers.setMatrixAt(i, dummy.matrix);
    });
    scene.add(instSleepers);

    // Overhead Catenary (LAA) Portal Gantries & Contact Wires spanning both tracks!
    const contactWirePtsSB = [];
    const contactWirePtsNB = [];
    for (let s = 18; s < helpers.krlNB.totalLen - 18; s += 46) {
      const smp = helpers.krlNB.sampleAtS(s);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const center = smp.pos.clone().addScaledVector(leftV, 2.6);
      const portal = new THREE.Group();
      for (const side of [-5.2, 5.2]) {
        const mast = new THREE.Mesh(new THREE.BoxGeometry(0.26, 7.6, 0.26), catenaryPoleMat);
        mast.position.set(0, 3.8, side);
        portal.add(mast);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 10.8), catenaryPoleMat);
      beam.position.set(0, 6.8, 0);
      portal.add(beam);
      // Ceramic insulators above each track
      for (const tz of [-2.6, 2.6]) {
        const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 6), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
        drop.position.set(0, 6.18, tz);
        portal.add(drop);
      }
      portal.position.set(center.x, 0, center.z);
      portal.rotation.y = rotYFromTangent(smp.dir.x, smp.dir.z);
      scene.add(portal);
    }
    for (let s = 0; s <= helpers.krlSB.totalLen; s += 20) {
      const p = helpers.krlSB.sampleAtS(s).pos;
      contactWirePtsSB.push(new THREE.Vector3(p.x, 5.58, p.z));
    }
    for (let s = 0; s <= helpers.krlNB.totalLen; s += 20) {
      const p = helpers.krlNB.sampleAtS(s).pos;
      contactWirePtsNB.push(new THREE.Vector3(p.x, 5.58, p.z));
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(contactWirePtsSB), new THREE.LineBasicMaterial({ color: 0x1e293b })));
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(contactWirePtsNB), new THREE.LineBasicMaterial({ color: 0x1e293b })));

    // Concrete Railway Overpass Bridge Deck right above Underpass Dewi Sartika closed tunnel!
    const bridgeCenter = helpers.upTunnel.sampleAtS(helpers.upTunnel.totalLen * 0.42);
    const bridgeDeck = new THREE.Group();
    const bSlab = new THREE.Mesh(new THREE.BoxGeometry(16, 0.55, 13.5), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 }));
    bSlab.position.y = -0.15;
    for (const pz of [-6.4, 6.4]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(16.2, 1.1, 0.45), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 }));
      parapet.position.set(0, 0.55, pz);
      bridgeDeck.add(parapet);
    }
    bridgeDeck.add(bSlab);
    bridgeDeck.position.set(bridgeCenter.pos.x, 0, bridgeCenter.pos.z);
    bridgeDeck.rotation.y = 1.24;
    scene.add(bridgeDeck);

    // 6. EXACT OSM Polygon Buildings (1.300+ Buildings, ZERO overlaps with roads/rail!)
    if (geomData && Array.isArray(geomData.buildings)) {
      const positions = [], normals = [], colors = [];
      const wallPalette = [
        new THREE.Color(0xdce3ec), new THREE.Color(0xe7dfd3), new THREE.Color(0xd1dce7),
        new THREE.Color(0xdfd8cf), new THREE.Color(0xd5dee8),
      ];
      const roofPalette = [
        new THREE.Color(0xa14d3c), new THREE.Color(0x64748b), new THREE.Color(0x835542), new THREE.Color(0x4b5c70),
      ];

      const blds = geomData.buildings;
      for (let i = 0; i < blds.length; i++) {
        const b = blds[i];
        if (!b.poly || b.poly.length < 3) continue;
        const shape = new THREE.Shape();
        shape.moveTo(b.poly[0][0], b.poly[0][1]);
        for (let k = 1; k < b.poly.length; k++) shape.lineTo(b.poly[k][0], b.poly[k][1]);
        shape.closePath();

        const h = b.area > 380 ? 11.5 : b.area > 160 ? 7.4 : 4.2 + (i % 3) * 0.7;
        let eg;
        try {
          eg = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 1 });
        } catch (e) { continue; }
        eg.rotateX(-Math.PI / 2);
        eg.computeVertexNormals();
        const nonIdx = eg.index ? eg.toNonIndexed() : eg;
        const pArr = nonIdx.attributes.position.array;
        const nArr = nonIdx.attributes.normal.array;
        const wallCol = wallPalette[i % wallPalette.length];
        const roofCol = roofPalette[(i * 7) % roofPalette.length];
        for (let k = 0; k < pArr.length; k += 3) {
          positions.push(pArr[k], pArr[k + 1], pArr[k + 2]);
          normals.push(nArr[k], nArr[k + 1], nArr[k + 2]);
          const c = nArr[k + 1] > 0.7 ? roofCol : wallCol;
          colors.push(c.r, c.g, c.b);
        }
        eg.dispose();
        if (nonIdx !== eg) nonIdx.dispose();
      }
      if (positions.length > 0) {
        const mergedGeo = new THREE.BufferGeometry();
        mergedGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        mergedGeo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
        mergedGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        refs.osmBuildingsMesh = new THREE.Mesh(
          mergedGeo,
          new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.05 })
        );
        refs.osmBuildingsMesh.castShadow = true;
        refs.osmBuildingsMesh.receiveShadow = true;
        scene.add(refs.osmBuildingsMesh);
      }
    }

    // 7. REAL Verified Depok Landmarks around Simpang Margonda-Siliwangi!
    // 7A. TUGU JAM MARGONDA (Southeast Corner — Iconic Depok Clock Tower!)
    const tugu = new THREE.Group();
    const tPlinth = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 0.8, 8), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 }));
    tPlinth.position.y = 0.4;
    const tGrass = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 }));
    tGrass.position.y = 0.9;
    const tShaft = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.2, 2.4), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 }));
    tShaft.position.y = 5.1; tShaft.castShadow = true;
    const tClockBox = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.85, 2.85), new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.5 }));
    tClockBox.position.y = 10.3;
    const clockTex = makeClockFaceTexture();
    const clockMat = new THREE.MeshBasicMaterial({ map: clockTex });
    [[0, 0, 1.44, 0], [0, 0, -1.44, Math.PI], [1.44, 0, 0, Math.PI / 2], [-1.44, 0, 0, -Math.PI / 2]].forEach(([x, y, z, ry]) => {
      const cf = new THREE.Mesh(new THREE.CircleGeometry(1.12, 20), clockMat);
      cf.position.set(x, 10.3 + y, z);
      cf.rotation.y = ry;
      tugu.add(cf);
    });
    const tRoof = new THREE.Mesh(new THREE.ConeGeometry(2.45, 3.0, 4), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.55 }));
    tRoof.position.y = 13.2; tRoof.rotation.y = Math.PI / 4;
    tugu.add(tPlinth, tGrass, tShaft, tClockBox, tRoof);
    tugu.position.copy(pt(24.0, -36.5, 0));
    scene.add(tugu);

    // 7B. Pos Polisi (Kontainer Putih-Biru) + Tiang Kamera & Horn Speaker ATCS (Timur Laut)
    const posPol = new THREE.Group();
    const ppBody = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.9, 3.2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
    ppBody.position.y = 1.45; ppBody.castShadow = true;
    const ppStripe = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.72, 3.26), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }));
    ppStripe.position.y = 0.7;
    const ppSign = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.78, 0.16),
      new THREE.MeshBasicMaterial({ map: makeSignTexture("#1e3a8a", "#ffffff", "POS POLISI", "MARGONDA - SILIWANGI") })
    );
    ppSign.position.set(0, 3.3, 1.55);
    // Tall ATCS camera & twin horn speaker pole next to Pos Polisi
    const atcsPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 8.8, 8), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 }));
    atcsPole.position.set(-4.2, 4.4, 0);
    const atcsCam = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    atcsCam.position.set(-4.2, 8.9, 0);
    const horn1 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    horn1.position.set(-4.2, 7.8, 0.45); horn1.rotation.x = Math.PI / 2;
    const horn2 = horn1.clone(); horn2.position.set(-4.2, 7.8, -0.45); horn2.rotation.x = -Math.PI / 2;
    posPol.add(ppBody, ppStripe, ppSign, atcsPole, atcsCam, horn1, horn2);
    posPol.position.copy(pt(42.0, 12.0, 0));
    posPol.rotation.y = -0.5;
    scene.add(posPol);

    // 7C. Taman Ra. Tribhuana Wijayatungga Dewi (Barat Laut di balik dinding Underpass)
    const taman = new THREE.Group();
    const tmPad = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 14.0, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0x228b49, roughness: 0.92 }));
    tmPad.position.y = 0.09;
    const tmWalk = new THREE.Mesh(new THREE.RingGeometry(4.5, 6.2, 16), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85, side: THREE.DoubleSide }));
    tmWalk.rotation.x = -Math.PI / 2; tmWalk.position.y = 0.2;
    const tmSign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.7, 0.35),
      new THREE.MeshBasicMaterial({ map: makeSignTexture("#065f46", "#fef08a", "TAMAN RA. TRIBHUANA", "WIJAYATUNGGA DEWI") })
    );
    tmSign.position.set(0, 1.35, 8.2);
    taman.add(tmPad, tmWalk, tmSign);
    taman.position.copy(pt(-34.0, 38.0, 0));
    scene.add(taman);

    // 7D. INTERAKSI SPACE (East of Merge Nose — Modern Steel/Glass Hub)
    const interaksi = new THREE.Group();
    const iBody = new THREE.Mesh(new THREE.BoxGeometry(24, 8.2, 16), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 }));
    iBody.position.y = 4.1; iBody.castShadow = true;
    const iGlass = new THREE.Mesh(new THREE.BoxGeometry(20, 4.4, 0.35), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.5 }));
    iGlass.position.set(0, 3.2, 8.1);
    const iSign = new THREE.Mesh(
      new THREE.BoxGeometry(15, 2.2, 0.4),
      new THREE.MeshBasicMaterial({ map: makeSignTexture("#0f172a", "#38bdf8", "INTERAKSI SPACE", "ZONA MERGE UNDERPASS") })
    );
    iSign.position.set(0, 7.6, 8.25);
    interaksi.add(iBody, iGlass, iSign);
    interaksi.position.copy(pt(146.0, 168.0, 0));
    interaksi.rotation.y = -1.05;
    scene.add(interaksi);

    // 7E. KPP Pratama Depok Sawangan (Southeast) + Shell Siliwangi + Mardi Yuana
    const kpp = new THREE.Group();
    const kppB = new THREE.Mesh(new THREE.BoxGeometry(22, 11.5, 15), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 }));
    kppB.position.y = 5.75; kppB.castShadow = true;
    const kppTrim = new THREE.Mesh(new THREE.BoxGeometry(22.4, 1.4, 15.4), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45 }));
    kppTrim.position.y = 11.2;
    const kppS = new THREE.Mesh(
      new THREE.BoxGeometry(14, 1.9, 0.35),
      new THREE.MeshBasicMaterial({ map: makeSignTexture("#1e3a8a", "#facc15", "KPP PRATAMA", "DEPOK SAWANGAN") })
    );
    kppS.position.set(0, 9.6, -7.7); kppS.rotation.y = Math.PI;
    kpp.add(kppB, kppTrim, kppS);
    kpp.position.copy(pt(60.0, -52.0, 0));
    scene.add(kpp);

    const shell = new THREE.Group();
    const shPad = new THREE.Mesh(new THREE.BoxGeometry(20, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0x475569 }));
    shPad.position.y = 0.07;
    const shCan = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }));
    shCan.position.y = 5.2; shCan.castShadow = true;
    const shEdge = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.45, 10.2), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    shEdge.position.y = 4.75;
    const shSign = new THREE.Mesh(
      new THREE.BoxGeometry(11, 1.0, 0.25),
      new THREE.MeshBasicMaterial({ map: makeSignTexture("#dc2626", "#facc15", "SHELL SILIWANGI", "SPBU KORIDOR TIMUR") })
    );
    shSign.position.set(0, 5.25, 5.15);
    shell.add(shPad, shCan, shEdge, shSign);
    shell.position.copy(pt(277.0, -13.0, 0));
    shell.rotation.y = -0.15;
    scene.add(shell);

    const my = new THREE.Group();
    const myB = new THREE.Mesh(new THREE.BoxGeometry(26, 9.2, 16), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 }));
    myB.position.y = 4.6; myB.castShadow = true;
    const myR = new THREE.Mesh(new THREE.ConeGeometry(16, 3.8, 4), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 }));
    myR.position.y = 11.1; myR.rotation.y = Math.PI / 4;
    const myS = new THREE.Mesh(
      new THREE.BoxGeometry(15, 2.0, 0.35),
      new THREE.MeshBasicMaterial({ map: makeSignTexture("#1e40af", "#ffffff", "MARDI YUANA DEPOK", "KORIDOR JL. SILIWANGI") })
    );
    myS.position.set(0, 7.6, 8.2);
    my.add(myB, myR, myS);
    my.position.copy(pt(359.0, -36.0, 0));
    my.rotation.y = -0.15;
    scene.add(my);

    // 8. Instanced Tropical Trees & LED PJU Streetlights
    const treePositions = [];
    const pjuPositions = [];
    const addCorridorFurnishings = (helper, step, latTree, latPju, skipNearStart = 35) => {
      for (let s = skipNearStart; s < helper.totalLen - 25; s += step) {
        const smp = helper.sampleAtS(s);
        const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
        pjuPositions.push({ pos: smp.pos.clone().addScaledVector(leftV, latPju), inward: leftV.clone().multiplyScalar(-Math.sign(latPju)) });
        if (latTree !== 0) {
          treePositions.push({ pos: smp.pos.clone().addScaledVector(leftV, latTree), scale: 0.8 + ((Math.round(s) * 11) & 5) * 0.06 });
        }
      }
    };
    addCorridorFurnishings(helpers.margondaSB, 38, -8.2, -6.2, 42);
    addCorridorFurnishings(helpers.kartiniSB, 42, -6.8, -5.2, 42);
    addCorridorFurnishings(helpers.siliwangiEast, 44, 6.8, 5.2, 32);
    // Extra shade trees in Taman Ra. Tribhuana
    [[-39, 34], [-29, 43], [-37, 45], [-26, 33]].forEach(([tx, ty]) => {
      treePositions.push({ pos: pt(tx, ty, 0), scale: 1.05 });
    });

    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 2.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.9 });
    const canopyGeo = new THREE.IcosahedronGeometry(2.1, 1);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x227a3d, roughness: 0.85 });
    const canopyTopGeo = new THREE.IcosahedronGeometry(1.5, 1);
    const canopyTopMat = new THREE.MeshStandardMaterial({ color: 0x35964e, roughness: 0.82 });

    const instTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const instCanopy = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
    const instCanopyTop = new THREE.InstancedMesh(canopyTopGeo, canopyTopMat, treePositions.length);
    treePositions.forEach((tp, i) => {
      const sc = tp.scale;
      dummy.position.set(tp.pos.x, 1.4 * sc, tp.pos.z); dummy.scale.set(sc, sc, sc); dummy.rotation.set(0, i * 0.8, 0); dummy.updateMatrix();
      instTrunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tp.pos.x, 3.8 * sc, tp.pos.z); dummy.scale.set(sc * 1.05, sc * 0.82, sc * 1.05); dummy.updateMatrix();
      instCanopy.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tp.pos.x + 0.4, 5.0 * sc, tp.pos.z - 0.3); dummy.scale.set(sc * 0.85, sc * 0.78, sc * 0.85); dummy.updateMatrix();
      instCanopyTop.setMatrixAt(i, dummy.matrix);
    });
    scene.add(instTrunks, instCanopy, instCanopyTop);

    const pjuPoleGeo = new THREE.CylinderGeometry(0.1, 0.15, 6.4, 7);
    const pjuPoleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.55, roughness: 0.4 });
    const pjuLampGeo = new THREE.BoxGeometry(0.7, 0.16, 0.34);
    refs.pjuLampMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfacc15, emissiveIntensity: 0.12 });
    const instPjuPole = new THREE.InstancedMesh(pjuPoleGeo, pjuPoleMat, pjuPositions.length);
    const instPjuLamp = new THREE.InstancedMesh(pjuLampGeo, refs.pjuLampMat, pjuPositions.length);
    pjuPositions.forEach((pp, i) => {
      dummy.position.set(pp.pos.x, 3.2, pp.pos.z); dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      instPjuPole.setMatrixAt(i, dummy.matrix);
      const lp = pp.pos.clone().addScaledVector(pp.inward, 1.0);
      dummy.position.set(lp.x, 6.35, lp.z); dummy.updateMatrix();
      instPjuLamp.setMatrixAt(i, dummy.matrix);
    });
    scene.add(instPjuPole, instPjuLamp);

    // 9. Scenario-Switchable Engineering Groups (Alt 0 / 1 / 2 / 3)
    scene.add(
      refs.waterBarrierGroup, refs.permanentMedianGroup, refs.mergeTaperGroup,
      refs.laybyGroup, refs.wideningGroup, refs.signalGroup, refs.heatmapGroup,
      refs.vehicleGroup, refs.pedestrianGroup, refs.krlTrainGroup
    );

    // 9A. Alt 2/3 Zipper Merge Taper 65m (1:15) + Orange-White Delineators at INTERAKSI SPACE!
    const delMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
    const delRefMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let d = -26; d <= 38; d += 4.5) {
      const smp = helpers.margondaNB.sampleAtS(sMergeOnMargondaNB + d);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      // Taper line separating Underpass ramp & Margonda NB then converging smoothly
      const lat = d < 0 ? 4.2 : Math.max(2.2, 4.2 - (d / 38) * 2.0);
      if (d <= 8) {
        const dp = smp.pos.clone().addScaledVector(leftV, lat);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.9, 8), delMat);
        post.position.set(dp.x, 0.48, dp.z);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 8), delRefMat);
        band.position.set(dp.x, 0.72, dp.z);
        refs.mergeTaperGroup.add(post, band);
      }
      // White zipper chevron strips along 65m taper zone
      const chev = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.42), zMat);
      chev.rotation.x = -Math.PI / 2;
      chev.rotation.z = rotYFromTangent(smp.dir.x, smp.dir.z) + 0.35;
      const cp = smp.pos.clone().addScaledVector(leftV, d < 0 ? 4.2 : 1.7);
      chev.position.set(cp.x, 0.084, cp.z);
      refs.mergeTaperGroup.add(chev);
    }

    // 9B. 2 Teluk Halte (Bus Lay-By) Biskita Trans Depok (Alt 2 / Alt 3)
    const bayMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.78 });
    const bayBorderMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const addBusLayby = (helper, sPos, sideSign) => {
      const smp = helper.sampleAtS(sPos);
      const leftV = new THREE.Vector3(smp.dir.z, 0, -smp.dir.x);
      const bayPos = smp.pos.clone().addScaledVector(leftV, sideSign * 6.8);
      const g = new THREE.Group();
      const bay = new THREE.Mesh(new THREE.BoxGeometry(16, 0.08, 2.8), bayMat); bay.position.y = 0.06;
      const border = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.09, 0.18), bayBorderMat); border.position.set(0, 0.065, -sideSign * 1.4);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.28, 2.5), new THREE.MeshStandardMaterial({ color: 0x0284c7 })); roof.position.set(0, 2.95, sideSign * 0.9);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.22, 2.54), new THREE.MeshStandardMaterial({ color: 0xf97316 })); stripe.position.set(0, 2.75, sideSign * 0.9);
      const back = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.4, 0.14), new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })); back.position.set(0, 1.45, sideSign * 1.9);
      g.add(bay, border, roof, stripe, back);
      g.position.set(bayPos.x, 0, bayPos.z);
      g.rotation.y = rotYFromTangent(smp.dir.x, smp.dir.z);
      refs.laybyGroup.add(g);
    };
    addBusLayby(helpers.margondaSB, helpers.margondaSB.totalLen - 115, 1); // Halte Apotek II / Margonda
    addBusLayby(helpers.siliwangiEast, 110, 1); // Halte Koridor Jl. Siliwangi

    // 9C. Alt 3 Widening of Jl. Siliwangi East (2/2-TT -> 4/2-T)
    const tex4LaneWide = makeMultiLaneOneWayTexture(4, false);
    refs.wideningGroup.add(createTexturedRibbon3D(helpers.siliwangiEast, 14.2, tex4LaneWide, 0.055, 0.008));
    refs.wideningGroup.add(createExtrudedWallAlongHelper(helpers.siliwangiEast, 0, 1.0, 0.34, () => 0.06, medMat));

    // 9D. Driver-Facing APILL ATCS Gantries (3 Legs + Pelican Pedestrian Signals!)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.35 });
    const houseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });

    function createGantry(stopSmp, roadHalfW, dualHead = false) {
      const travelDir = stopSmp.dir.clone().setY(0).normalize();
      const leftVec = new THREE.Vector3(travelDir.z, 0, -travelDir.x).normalize();
      const gantryPos = stopSmp.pos.clone().addScaledVector(travelDir, 2.0).addScaledVector(leftVec, roadHalfW + 1.15);

      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 6.0, 8), poleMat);
      post.position.y = 3.0;
      g.add(post);

      const armLen = Math.min(5.2, roadHalfW + 1.6);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.22, 0.22), poleMat);
      arm.position.set(armLen * 0.5, 5.75, 0);
      g.add(arm);

      const makeHead = (xOff) => {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.92, 0.52), houseMat);
        housing.position.set(xOff, 5.0, 0);
        g.add(housing);
        const cols = [0xef4444, 0xf59e0b, 0x22c55e];
        const bulbs = [];
        for (let i = 0; i < 3; i++) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), new THREE.MeshBasicMaterial({ color: cols[i] }));
          b.position.set(xOff, 5.56 - i * 0.56, 0.28);
          g.add(b);
          bulbs.push(b);
        }
        return bulbs;
      };

      const bulbsA = makeHead(armLen - 0.45);
      const bulbsB = dualHead ? makeHead(armLen - 1.75) : null;

      // Pelican Pedestrian Countdown Box on pole
      const pedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const pedBox = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.72, 0.34), houseMat);
      pedBox.position.set(0, 2.55, 0.22);
      const pedBulb = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.44), pedMat);
      pedBulb.position.set(0, 2.55, 0.4);
      g.add(pedBox, pedBulb);
      refs.pedSignalMats.push(pedMat);

      g.position.set(gantryPos.x, 0, gantryPos.z);
      g.lookAt(gantryPos.clone().sub(travelDir));
      refs.signalGroup.add(g);
      return { bulbsA, bulbsB };
    }

    const gNorth = createGantry(northZebraSmp, 5.2, false);
    const gSouth = createGantry(southZebraSmp, 3.8, true); // Dual head: Straight (Overlap) + Right-Turn Protected!
    const gEast = createGantry(eastZebraSmp, 3.6, false);
    refs.signalBulbs.north.push(gNorth.bulbsA);
    refs.signalBulbs.southStraight.push(gSouth.bulbsA);
    refs.signalBulbs.southRight.push(gSouth.bulbsB);
    refs.signalBulbs.east.push(gEast.bulbsA);

    // 9E. Queue & Merge Heatmap Indicators
    const hmSimp = new THREE.Mesh(
      new THREE.CircleGeometry(30, 28),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    hmSimp.rotation.x = -Math.PI / 2;
    hmSimp.position.copy(pt(juncXY[0], juncXY[1], 0.11));

    const hmMerge = new THREE.Mesh(
      new THREE.CircleGeometry(26, 28),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    hmMerge.rotation.x = -Math.PI / 2;
    hmMerge.position.copy(pt(mergeXY[0], mergeXY[1], 0.11));
    refs.heatmapGroup.add(hmSimp, hmMerge);
    refs.heatmapGroup.userData = { hmSimp, hmMerge };

    // 10. 2-Layer Real Toponymy Labels (100% KAJIAN_1 Verified Landmarks!)
    refs.labelAnchors = [
      // MAIN LAYER
      { text: "Simpang 3 Jl. Margonda - Jl. Siliwangi", pos: pt(juncXY[0], juncXY[1], 11.5), tier: "main", kind: "landmark" },
      { text: "Titik Merge Underpass (INTERAKSI SPACE)", pos: pt(mergeXY[0], mergeXY[1], 10.5), tier: "main", kind: "landmark" },
      { text: "Underpass Dewi Sartika (1-Arah)", pos: pt(-24, 10, 6.8), tier: "main", kind: "road" },
      { text: "Tugu Jam Margonda", pos: pt(24, -36.5, 16.0), tier: "main", kind: "landmark" },
      { text: "Pos Polisi & ATCS", pos: pt(42, 12, 10.2), tier: "main", kind: "landmark" },
      { text: "Taman Ra. Tribhuana", pos: pt(-34, 38, 7.5), tier: "main", kind: "landmark" },
      { text: "Rel Ganda KRL (Jakarta-Bogor)", pos: pt(-142, -52, 9.0), tier: "main", kind: "landmark" },
      { text: "Kali Baru & Bendung 1", pos: pt(64, 148, 6.5), tier: "main", kind: "landmark" },
      { text: "Jl. Margonda Raya (3+2)", pos: pt(98, 128, 3.8), tier: "main", kind: "road" },
      { text: "Jl. Raya Kartini (4/2-T)", pos: pt(-62, -175, 3.8), tier: "main", kind: "road" },
      { text: "Jl. Siliwangi (4 -> 2/2-TT)", pos: pt(175, -34, 3.8), tier: "main", kind: "road" },

      // DETAIL LAYER
      { text: "Portal Keluar Underpass", pos: pt(portalExitXY[0], portalExitXY[1], 6.0), tier: "detail", kind: "landmark" },
      { text: "KPP Pratama Depok Sawangan", pos: pt(60, -52, 14.0), tier: "detail", kind: "landmark" },
      { text: "Shell Siliwangi", pos: pt(277, -13, 8.5), tier: "detail", kind: "landmark" },
      { text: "Sekolah Mardi Yuana", pos: pt(359, -36, 13.5), tier: "detail", kind: "landmark" },
      { text: "Halte Biskita Margonda", pos: pt(85, 110, 5.2), tier: "detail", kind: "landmark" },
      { text: "Halte Biskita Siliwangi", pos: pt(172, -24, 5.2), tier: "detail", kind: "landmark" },
      { text: "U-Turn Kartini (~200 m)", pos: pt(-82, -210, 4.0), tier: "detail", kind: "road" },
      { text: "Arah Stasiun Depok Lama (479 m)", pos: pt(-235, -380, 6.0), tier: "detail", kind: "road" },
      { text: "Arah RS Hermina Depok", pos: pt(435, -76, 5.0), tier: "detail", kind: "road" },
    ];

    return refs;
  }

  function applySceneLighting(mode, scene, lights, worldRefs) {
    const { sunLight, hemiLight, ambientLight } = lights;
    if (mode === "day") {
      scene.background = new THREE.Color(0xc2dcf2);
      scene.fog = new THREE.FogExp2(0xc2dcf2, 0.00062);
      sunLight.color.setHex(0xfffaf0);
      sunLight.intensity = 0.94;
      sunLight.position.set(170, 250, 130);
      hemiLight.color.setHex(0xe8f4fd);
      hemiLight.groundColor.setHex(0x5b7060);
      hemiLight.intensity = 0.6;
      ambientLight.intensity = 0.28;
      if (worldRefs.groundMat) worldRefs.groundMat.color.setHex(0x98b292);
      if (worldRefs.pjuLampMat) worldRefs.pjuLampMat.emissiveIntensity = 0.1;
    } else if (mode === "sunset") {
      scene.background = new THREE.Color(0x3a2d4c);
      scene.fog = new THREE.FogExp2(0x3a2d4c, 0.00084);
      sunLight.color.setHex(0xfb923c);
      sunLight.intensity = 0.96;
      sunLight.position.set(-220, 74, 130);
      hemiLight.color.setHex(0xfdba74);
      hemiLight.groundColor.setHex(0x1e293b);
      hemiLight.intensity = 0.54;
      ambientLight.intensity = 0.28;
      if (worldRefs.groundMat) worldRefs.groundMat.color.setHex(0x4b554c);
      if (worldRefs.pjuLampMat) worldRefs.pjuLampMat.emissiveIntensity = 0.95;
    } else {
      scene.background = new THREE.Color(0x0b1324);
      scene.fog = new THREE.FogExp2(0x0b1324, 0.00092);
      sunLight.color.setHex(0x93c5fd);
      sunLight.intensity = 0.45;
      sunLight.position.set(60, 180, 90);
      hemiLight.color.setHex(0x334155);
      hemiLight.groundColor.setHex(0x0f172a);
      hemiLight.intensity = 0.42;
      ambientLight.intensity = 0.3;
      if (worldRefs.groundMat) worldRefs.groundMat.color.setHex(0x1a2634);
      if (worldRefs.pjuLampMat) worldRefs.pjuLampMat.emissiveIntensity = 1.9;
    }
  }

  function updateRoadMarkingStyle(worldRefs, scenario) {
    if (!worldRefs.siliwangiEastMesh) return;
    const useDoubleYellow = scenario === "alt2" || scenario === "alt3";
    const targetTex = useDoubleYellow ? worldRefs.tex2TTDoubleYellow : worldRefs.tex2TTSingleWhite;
    if (worldRefs.siliwangiEastMesh.material.map !== targetTex) {
      worldRefs.siliwangiEastMesh.material.map = targetTex;
      worldRefs.siliwangiEastMesh.material.needsUpdate = true;
    }
  }

  window.SIM3D.World = {
    pt,
    rotYFromTangent,
    buildWorld,
    applySceneLighting,
    updateRoadMarkingStyle,
  };
})();
