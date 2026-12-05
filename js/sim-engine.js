/* ==========================================================================
   js/sim-engine.js - KAJIAN_1 (Simpang 3 Margonda-Siliwangi + Underpass + KRL)
   GENERASI v5.0:
   - Ultra-Fast InstancedMesh Vehicle & Lighting Renderer (<15 draw calls untuk
     hingga 420 kendaraan, 0 alokasi GC di render loop, O(N) headway!)
   - Instant Steady-State Density Pre-Warmer saat ganti Tahun/Skenario/Periode
   - Realisme Lampu Malam (Headlight + Sorot Aspal, Taillight/Rem + Pendar,
     Lampu Sein Belok & Zipper Merge, serta Hazard Ganda Bus/Truk)
   - Perbaikan Rute Alt 4 Flyover: kendaraan masuk penuh dari ujung utara
     Jl. Margonda Raya / selatan Jl. Raya Kartini (tidak muncul mendadak di ramp)
   - Lajur Kiri Indonesia (LHT) Mutlak + APILL Zero Red Violations + Pejalan
     Kaki 3D Steril (pedVehicleCollisions == 0) + KRL Commuter Line SF8
   ========================================================================== */
(() => {
  "use strict";

  window.SIM3D = window.SIM3D || {};

  const MAX_VEH_INST = 420;
  const MAX_LIGHT_INST = 900;
  const POOL = { ready: false, geo: {}, mat: {} };

  /* ------------------------------------------------------------------------
     Utility: Merge Static Colored Sub-Parts into 1 Non-Indexed BufferGeometry
     ------------------------------------------------------------------------ */
  function mergeColoredParts(parts) {
    let totalVerts = 0;
    const baked = [];
    const tmpCol = new THREE.Color();
    const tmpMat = new THREE.Matrix4();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3(1, 1, 1);
    const tmpPos = new THREE.Vector3();
    const tmpEuler = new THREE.Euler();

    for (const part of parts) {
      let g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
      tmpPos.set(part.x || 0, part.y || 0, part.z || 0);
      tmpEuler.set(part.rx || 0, part.ry || 0, part.rz || 0);
      tmpQuat.setFromEuler(tmpEuler);
      tmpScale.set(part.sx || 1, part.sy || 1, part.sz || 1);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      g.applyMatrix4(tmpMat);
      if (!g.attributes.normal) g.computeVertexNormals();
      const posAttr = g.attributes.position;
      const normAttr = g.attributes.normal;
      totalVerts += posAttr.count;
      tmpCol.setHex(part.color ?? 0xffffff);
      baked.push({ posAttr, normAttr, r: tmpCol.r, g: tmpCol.g, b: tmpCol.b });
      g.dispose();
    }

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);
    let offset = 0;

    for (const b of baked) {
      const n = b.posAttr.count;
      for (let i = 0; i < n; i++) {
        const j = (offset + i) * 3;
        positions[j] = b.posAttr.getX(i);
        positions[j + 1] = b.posAttr.getY(i);
        positions[j + 2] = b.posAttr.getZ(i);
        normals[j] = b.normAttr.getX(i);
        normals[j + 1] = b.normAttr.getY(i);
        normals[j + 2] = b.normAttr.getZ(i);
        colors[j] = b.r;
        colors[j + 1] = b.g;
        colors[j + 2] = b.b;
      }
      offset += n;
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    merged.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    merged.computeBoundingSphere();
    return merged;
  }

  /* ------------------------------------------------------------------------
     Procedural Light Textures for Night Realism (Balanced Visibility)
     ------------------------------------------------------------------------ */
  function makeHeadlightBeamTexture() {
    const cvs = document.createElement("canvas");
    cvs.width = 128;
    cvs.height = 128;
    const ctx = cvs.getContext("2d");
    ctx.clearRect(0, 0, 128, 128);
    // Soft twin-beam cone widening forward from bottom (y=124) toward top (y=4)
    const grad = ctx.createLinearGradient(0, 124, 0, 6);
    grad.addColorStop(0.0, "rgba(255, 252, 224, 0.85)");
    grad.addColorStop(0.28, "rgba(254, 243, 199, 0.44)");
    grad.addColorStop(0.70, "rgba(253, 230, 138, 0.14)");
    grad.addColorStop(1.0, "rgba(253, 230, 138, 0.0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(42, 126);
    ctx.lineTo(86, 126);
    ctx.lineTo(124, 8);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fill();
    return new THREE.CanvasTexture(cvs);
  }

  function makeRadialGlowTexture(innerRgba, midRgba, outerRgba) {
    const cvs = document.createElement("canvas");
    cvs.width = 64;
    cvs.height = 64;
    const ctx = cvs.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0.0, innerRgba);
    g.addColorStop(0.42, midRgba);
    g.addColorStop(1.0, outerRgba);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cvs);
  }

  function initPool() {
    if (POOL.ready) return;
    POOL.ready = true;
    const g = POOL.geo;
    const m = POOL.mat;

    // Shared Fast Lambert & Basic Materials (3x cheaper fragment ALU than PBR Standard on iGPUs!)
    m.vehPainted = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    m.vehTrim = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    m.vehFixed = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });

    m.headBulbMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    m.brakeBulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    m.turnHaloMat = new THREE.MeshBasicMaterial({
      map: makeRadialGlowTexture("rgba(255,210,30,1.0)", "rgba(255,165,0,0.68)", "rgba(255,140,0,0.0)"),
      color: 0xffb703,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    m.headBeamMat = new THREE.MeshBasicMaterial({
      map: makeHeadlightBeamTexture(),
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    m.tailGlowMat = new THREE.MeshBasicMaterial({
      map: makeRadialGlowTexture("rgba(255,60,60,0.95)", "rgba(239,35,35,0.45)", "rgba(220,20,20,0.0)"),
      color: 0xff2a2a,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Color palettes for per-instance tinting (MP & SM)
    m.mpPalette = [0xf8fafc, 0xcbd5e1, 0x475569, 0x1e293b, 0x991b1b, 0x1e3a8a].map((h) => new THREE.Color(h));
    m.smPalette = [0x1e293b, 0xdc2626, 0x0284c7, 0xfacc15, 0xf8fafc].map((h) => new THREE.Color(h));

    // Pedestrian materials
    m.pedShirts = [0x0284c7, 0xea580c, 0x16a34a, 0x9333ea, 0xe11d48, 0xf59e0b].map(
      (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.75 })
    );
    m.pedPants = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    m.pedSkin = new THREE.MeshStandardMaterial({ color: 0xd9a074, roughness: 0.7 });

    // KRL Commuter Line materials
    m.krlSteel = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.28, metalness: 0.68 });
    m.krlRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.25 });
    m.krlYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.15 });
    m.krlRoof = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55, metalness: 0.35 });
    m.krlUnder = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    m.krlWindow = new THREE.MeshStandardMaterial({ color: 0x0f2942, roughness: 0.12, metalness: 0.78 });
    m.krlGangway = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
    m.krlPanto = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 });
    m.krlLedFront = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    m.krlLedRear = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
    m.krlDestBoard = new THREE.MeshBasicMaterial({ color: 0xf97316 });

    // Base Wheel primitives
    const wCar = new THREE.CylinderGeometry(0.30, 0.30, 0.20, 8); wCar.rotateZ(Math.PI / 2);
    const wHeavy = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 8); wHeavy.rotateZ(Math.PI / 2);
    const wSm = new THREE.CylinderGeometry(0.23, 0.23, 0.11, 7); wSm.rotateZ(Math.PI / 2);

    const makeWheelParts = (wGeo, hx, zs, yc) => {
      const arr = [];
      for (const sx of [-hx, hx]) {
        for (const sz of zs) arr.push({ geo: wGeo, x: sx, y: yc, z: sz, color: 0x111827 });
      }
      return arr;
    };

    // 1. SM (Sepeda Motor) - Split Painted Body + Trim/Rider
    g.smBody = mergeColoredParts([
      { geo: new THREE.BoxGeometry(0.42, 0.44, 1.50), y: 0.46, color: 0xffffff },
      { geo: new THREE.BoxGeometry(0.48, 0.54, 0.40), y: 0.74, z: 0.50, color: 0xffffff },
    ]);
    g.smTrim = mergeColoredParts([
      { geo: new THREE.BoxGeometry(0.64, 0.06, 0.07), y: 1.00, z: 0.42, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(0.42, 0.56, 0.32), y: 1.09, z: -0.06, rx: 0.14, color: 0x15803d },
      { geo: new THREE.SphereGeometry(0.19, 7, 6), y: 1.52, z: -0.02, color: 0x111827 },
      { geo: wSm, y: 0.23, z: 0.60, color: 0x111827 },
      { geo: wSm, y: 0.23, z: -0.60, color: 0x111827 },
    ]);

    // 2. MP (Mobil Pribadi / MPV) - Split Painted Body + Trim/Glass/Wheels
    g.mpBody = mergeColoredParts([
      { geo: new THREE.BoxGeometry(1.70, 0.62, 4.15), y: 0.60, color: 0xffffff },
      { geo: new THREE.BoxGeometry(1.50, 0.56, 2.30), y: 1.16, z: -0.20, color: 0xffffff },
    ]);
    g.mpTrim = mergeColoredParts([
      { geo: new THREE.BoxGeometry(1.52, 0.42, 2.10), y: 1.14, z: -0.16, color: 0x1e3a5f },
      { geo: new THREE.BoxGeometry(1.74, 0.22, 0.20), y: 0.42, z: 2.02, color: 0x1e293b },
      ...makeWheelParts(wCar, 0.78, [-1.28, 1.28], 0.30),
    ]);

    // 3. AU (Angkot Biru Depok) - Single Merged Colored Mesh!
    g.auFull = mergeColoredParts([
      { geo: new THREE.BoxGeometry(1.58, 0.88, 3.85), y: 0.76, color: 0x0ea5e9 },
      { geo: new THREE.BoxGeometry(1.50, 0.68, 3.25), y: 1.50, z: -0.14, color: 0x38bdf8 },
      { geo: new THREE.BoxGeometry(1.53, 0.48, 2.85), y: 1.48, z: -0.11, color: 0x1e3a5f },
      { geo: new THREE.BoxGeometry(1.61, 0.17, 3.87), y: 0.94, color: 0xfacc15 },
      ...makeWheelParts(wCar, 0.72, [-1.20, 1.20], 0.30),
    ]);

    // 4. Bus Biskita Trans Depok - Single Merged Colored Mesh!
    g.busFull = mergeColoredParts([
      { geo: new THREE.BoxGeometry(2.20, 1.05, 8.10), y: 0.92, color: 0x0284c7 },
      { geo: new THREE.BoxGeometry(2.16, 1.30, 7.95), y: 2.08, color: 0xf8fafc },
      { geo: new THREE.BoxGeometry(2.21, 0.88, 7.30), y: 2.08, z: 0.12, color: 0x1e3a5f },
      { geo: new THREE.BoxGeometry(2.23, 0.26, 8.12), y: 1.38, color: 0xf97316 },
      { geo: new THREE.BoxGeometry(1.30, 0.26, 2.60), y: 2.84, z: 0.20, color: 0xdbeafe },
      ...makeWheelParts(wHeavy, 1.02, [-2.55, 2.55], 0.42),
    ]);

    // 5. KB (Truk / Kendaraan Berat) - Single Merged Colored Mesh!
    g.kbFull = mergeColoredParts([
      { geo: new THREE.BoxGeometry(1.80, 0.40, 6.90), y: 0.54, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(2.05, 1.88, 2.05), y: 1.50, z: 2.40, color: 0xea580c },
      { geo: new THREE.BoxGeometry(2.08, 0.68, 1.15), y: 1.85, z: 2.74, color: 0x1e3a5f },
      { geo: new THREE.BoxGeometry(2.16, 2.35, 4.90), y: 1.82, z: -1.10, color: 0xdbe3ec },
      ...makeWheelParts(wHeavy, 0.98, [-2.40, -1.45, 2.35], 0.42),
    ]);

    // Light primitive geometries (instanced!)
    g.lightBulb = new THREE.BoxGeometry(0.32, 0.14, 0.10);
    g.beamPlane = new THREE.PlaneGeometry(1, 1);
    g.beamPlane.rotateX(-Math.PI / 2);
    g.beamPlane.rotateY(Math.PI);
    g.glowQuad = new THREE.PlaneGeometry(1, 1);
    g.glowQuad.rotateX(-Math.PI / 2);
    // Crossed billboard halo for turn/hazard bulbs so visible from top-down AND oblique Ikhtisar!
    const hPlane1 = new THREE.PlaneGeometry(0.92, 0.92);
    const hPlane2 = new THREE.PlaneGeometry(0.92, 0.92);
    hPlane2.rotateX(-Math.PI / 2);
    const hPlane3 = new THREE.PlaneGeometry(0.92, 0.92);
    hPlane3.rotateY(Math.PI / 2);
    g.turnHalo = mergeColoredParts([
      { geo: hPlane1, color: 0xffffff },
      { geo: hPlane2, color: 0xffffff },
      { geo: hPlane3, color: 0xffffff },
    ]);
    // Keep UVs on crossed halo cleanly using simple horizontal + vertical sphere glow
    g.turnHalo.dispose();
    g.turnHalo = new THREE.SphereGeometry(0.28, 7, 6);

    wCar.dispose();
    wHeavy.dispose();
    wSm.dispose();
    hPlane1.dispose();
    hPlane2.dispose();
    hPlane3.dispose();
  }

  const VEH_DIMS = {
    sm: { length: 1.85, width: 0.68, ly: 0.72, beamW: 2.6, beamL: 6.5 },
    mp: { length: 4.20, width: 1.72, ly: 0.64, beamW: 4.6, beamL: 10.5 },
    au: { length: 3.90, width: 1.60, ly: 0.64, beamW: 4.4, beamL: 9.8 },
    kb: { length: 7.20, width: 2.18, ly: 0.88, beamW: 5.8, beamL: 12.8 },
    bus: { length: 8.20, width: 2.22, ly: 0.88, beamW: 6.0, beamL: 13.5 },
  };

  /* ------------------------------------------------------------------------
     Realistic 8-Car KAI Commuter Line (KRL Jabodetabek JR 205) - Merged 1 Draw Call/Car!
     ------------------------------------------------------------------------ */
  function createKrlCarGeo(isLeadCab, isTailCab, hasPantograph) {
    initPool();
    const carLen = 18.8;
    const carW = 2.86;
    const parts = [
      { geo: new THREE.BoxGeometry(carW * 0.86, 0.55, carLen - 0.6), y: 0.72, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(2.2, 0.52, 2.7), y: 0.48, z: -6.2, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(2.2, 0.52, 2.7), y: 0.48, z: 6.2, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(carW, 2.78, carLen), y: 2.38, color: 0xdbe2ea },
      { geo: new THREE.BoxGeometry(carW + 0.04, 0.62, carLen + 0.02), y: 1.48, color: 0xdc2626 },
      { geo: new THREE.BoxGeometry(carW + 0.05, 0.14, carLen + 0.03), y: 1.84, color: 0xfacc15 },
      { geo: new THREE.BoxGeometry(carW + 0.04, 0.22, carLen + 0.02), y: 3.55, color: 0xdc2626 },
      { geo: new THREE.BoxGeometry(carW + 0.03, 0.98, carLen - 1.4), y: 2.62, color: 0x0f2942 },
      { geo: new THREE.BoxGeometry(carW * 0.92, 0.34, carLen - 0.2), y: 3.92, color: 0x94a3b8 },
      { geo: new THREE.BoxGeometry(1.78, 0.38, 3.4), y: 4.24, z: -3.6, color: 0xdbe2ea },
      { geo: new THREE.BoxGeometry(1.78, 0.38, 3.4), y: 4.24, z: 3.6, color: 0xdbe2ea },
    ];
    for (const dz of [-6.6, -2.2, 2.2, 6.6]) {
      parts.push({ geo: new THREE.BoxGeometry(carW + 0.05, 2.05, 1.32), y: 2.15, z: dz, color: 0xdbe2ea });
      parts.push({ geo: new THREE.BoxGeometry(carW + 0.07, 0.88, 0.96), y: 2.58, z: dz, color: 0x0f2942 });
    }
    if (hasPantograph) {
      parts.push(
        { geo: new THREE.BoxGeometry(1.1, 0.14, 1.1), y: 4.14, color: 0x1e293b },
        { geo: new THREE.BoxGeometry(0.1, 1.45, 0.1), y: 4.78, z: -0.35, rx: 0.48, color: 0x475569 },
        { geo: new THREE.BoxGeometry(0.1, 1.45, 0.1), y: 4.78, z: 0.35, rx: -0.48, color: 0x475569 },
        { geo: new THREE.BoxGeometry(1.65, 0.08, 0.18), y: 5.42, color: 0x475569 }
      );
    }
    if (!isTailCab) {
      parts.push({ geo: new THREE.BoxGeometry(1.7, 2.35, 0.9), y: 2.25, z: -carLen * 0.5 - 0.35, color: 0x334155 });
    }
    const pushCab = (zSign, isFront) => {
      parts.push(
        { geo: new THREE.BoxGeometry(carW + 0.02, 2.82, 0.25), y: 2.38, z: zSign * (carLen * 0.5), color: 0xdc2626 },
        { geo: new THREE.BoxGeometry(carW * 0.84, 1.02, 0.3), y: 2.75, z: zSign * (carLen * 0.5 + 0.03), color: 0x0f2942 },
        { geo: new THREE.BoxGeometry(1.3, 0.24, 0.32), y: 3.45, z: zSign * (carLen * 0.5 + 0.04), color: 0xf97316 },
        { geo: new THREE.BoxGeometry(carW + 0.04, 0.52, 0.28), y: 1.45, z: zSign * (carLen * 0.5 + 0.03), color: 0xfacc15 },
        { geo: new THREE.BoxGeometry(carW * 0.88, 0.52, 0.4), y: 0.72, z: zSign * (carLen * 0.5 + 0.08), color: 0x1e293b },
        { geo: new THREE.BoxGeometry(0.36, 0.22, 0.14), x: -0.92, y: 1.75, z: zSign * (carLen * 0.5 + 0.14), color: isFront ? 0xfef08a : 0xff1e1e },
        { geo: new THREE.BoxGeometry(0.36, 0.22, 0.14), x: 0.92, y: 1.75, z: zSign * (carLen * 0.5 + 0.14), color: isFront ? 0xfef08a : 0xff1e1e }
      );
    };
    if (isLeadCab) pushCab(1, true);
    if (isTailCab) pushCab(-1, false);

    const mergedGeo = mergeColoredParts(parts);
    parts.forEach((p) => p.geo.dispose());
    return mergedGeo;
  }

  function createKrlInstances(krlTrainGroup) {
    initPool();
    const instLead = new THREE.InstancedMesh(createKrlCarGeo(true, false, false), POOL.mat.vehFixed, 4);
    const instPanto = new THREE.InstancedMesh(createKrlCarGeo(false, false, true), POOL.mat.vehFixed, 8);
    const instMid = new THREE.InstancedMesh(createKrlCarGeo(false, false, false), POOL.mat.vehFixed, 8);
    const instTail = new THREE.InstancedMesh(createKrlCarGeo(false, true, false), POOL.mat.vehFixed, 4);

    // Realistic KRL Night Lighting (warm glowing passenger windows + LED cab lights + forward track headlight cone!)
    const winParts = [
      { geo: new THREE.BoxGeometry(2.96, 0.86, 17.2), y: 2.62, color: 0xfef3c7 },
    ];
    for (const dz of [-6.6, -2.2, 2.2, 6.6]) {
      winParts.push({ geo: new THREE.BoxGeometry(2.99, 0.84, 0.94), y: 2.58, z: dz, color: 0xfffbeb });
    }
    const cabinGlowGeo = mergeColoredParts(winParts);
    winParts.forEach((p) => p.geo.dispose());
    const cabinGlowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.95 });
    const instCabinGlow = new THREE.InstancedMesh(cabinGlowGeo, cabinGlowMat, 18);

    const cabLampParts = [
      { geo: new THREE.BoxGeometry(0.46, 0.28, 0.20), x: -0.92, y: 1.75, z: 9.58, color: 0xffffff },
      { geo: new THREE.BoxGeometry(0.46, 0.28, 0.20), x: 0.92, y: 1.75, z: 9.58, color: 0xffffff },
      { geo: new THREE.BoxGeometry(1.36, 0.26, 0.16), x: 0, y: 3.45, z: 9.56, color: 0xfb923c },
    ];
    const cabLampGeo = mergeColoredParts(cabLampParts);
    cabLampParts.forEach((p) => p.geo.dispose());
    const instCabLamp = new THREE.InstancedMesh(cabLampGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }), 8);
    const instTrackBeam = new THREE.InstancedMesh(POOL.geo.beamPlane, POOL.mat.headBeamMat, 4);

    [instLead, instPanto, instMid, instTail, instCabinGlow, instCabLamp, instTrackBeam].forEach((im) => {
      im.count = 0;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      krlTrainGroup.add(im);
    });
    [instLead, instPanto, instMid, instTail].forEach((im) => { im.castShadow = true; });
    instCabLamp.setColorAt(0, new THREE.Color(0xfffbeb));
    return {
      lead: instLead,
      panto: instPanto,
      mid: instMid,
      tail: instTail,
      cabinGlow: instCabinGlow,
      cabinGlowMat,
      cabLamp: instCabLamp,
      trackBeam: instTrackBeam,
    };
  }

  function createKrlTrainset(trackHelper, startS, speedMs) {
    const numCars = 8;
    const carPitch = 19.4;
    const carKinds = [];
    const cars = [];
    for (let i = 0; i < numCars; i++) {
      carKinds.push(i === 0 ? "lead" : i === numCars - 1 ? "tail" : (i === 1 || i === 3 || i === 6) ? "panto" : "mid");
      cars.push({ visible: false });
    }
    return { trackHelper, headS: startS, speedMs, carPitch, carKinds, cars };
  }

  /* ------------------------------------------------------------------------
     3D Articulated Pedestrian InstancedMesh Renderer (4 Draw Calls Total!)
     ------------------------------------------------------------------------ */
  function createPedestrianInstances(pedestrianGroup, maxPeds = 32) {
    const legGeo = new THREE.BoxGeometry(0.14, 0.78, 0.16);
    legGeo.translate(0, -0.39, 0);
    const armGeo = new THREE.BoxGeometry(0.11, 0.50, 0.12);
    armGeo.translate(0, -0.22, 0);
    const torsoGeo = new THREE.BoxGeometry(0.38, 0.58, 0.24);
    const headGeo = new THREE.SphereGeometry(0.15, 7, 6);

    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a074, roughness: 0.7 });

    const instTorso = new THREE.InstancedMesh(torsoGeo, shirtMat, maxPeds);
    const instHead = new THREE.InstancedMesh(headGeo, skinMat, maxPeds);
    const instLegs = new THREE.InstancedMesh(legGeo, pantsMat, maxPeds * 2);
    const instArms = new THREE.InstancedMesh(armGeo, shirtMat, maxPeds * 2);
    [instTorso, instHead, instLegs, instArms].forEach((im) => {
      im.count = 0;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      pedestrianGroup.add(im);
    });
    const palette = [0x0284c7, 0xea580c, 0x16a34a, 0x9333ea, 0xe11d48, 0xf59e0b].map((c) => new THREE.Color(c));
    return { instTorso, instHead, instLegs, instArms, palette };
  }

  /* ------------------------------------------------------------------------
     Zero-Allocation Polyline Sampling & Route Builders
     ------------------------------------------------------------------------ */
  function buildVariableOffsetPolyline3D(pts3D, latFn, sampleStep = 2.2) {
    const curve = new THREE.CatmullRomCurve3(pts3D, false, "centripetal", 0.35);
    const len = Math.max(1, curve.getLength());
    const n = Math.max(28, Math.round(len / sampleStep));
    const dense = curve.getPoints(n);

    const rawCum = [0];
    for (let i = 1; i < dense.length; i++) {
      rawCum.push(rawCum[i - 1] + dense[i].distanceTo(dense[i - 1]));
    }
    const rawTotal = Math.max(1, rawCum[rawCum.length - 1]);

    const out = [];
    for (let i = 0; i < dense.length; i++) {
      const pPrev = dense[Math.max(0, i - 1)];
      const pNext = dense[Math.min(dense.length - 1, i + 1)];
      const dir = new THREE.Vector3().subVectors(pNext, pPrev);
      dir.y = 0;
      if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
      dir.normalize();
      const leftVec = new THREE.Vector3(dir.z, 0, -dir.x);
      const lat = typeof latFn === "function" ? latFn(rawCum[i], rawTotal, dense[i]) : Number(latFn || 0);
      out.push(dense[i].clone().addScaledVector(leftVec, lat));
    }

    const cum = [0];
    for (let i = 1; i < out.length; i++) {
      cum.push(cum[i - 1] + out[i].distanceTo(out[i - 1]));
    }
    return { pts: out, cum, totalLen: cum[cum.length - 1] };
  }

  function buildOffsetPolyline3D(pts3D, laneOffsetLeft = 0, sampleStep = 2.2) {
    return buildVariableOffsetPolyline3D(pts3D, () => laneOffsetLeft, sampleStep);
  }

  function sampleRouteInto(poly, s, lateralLeftShift, outPos, outDir) {
    const cl = Math.max(0, Math.min(poly.totalLen, s));
    const cum = poly.cum;
    let lo = 0, hi = cum.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (cum[mid] <= cl) lo = mid;
      else hi = mid - 1;
    }
    const segLen = Math.max(0.001, cum[lo + 1] - cum[lo]);
    const t = (cl - cum[lo]) / segLen;
    const pA = poly.pts[lo];
    const pB = poly.pts[lo + 1];
    outPos.set(
      pA.x + (pB.x - pA.x) * t,
      pA.y + (pB.y - pA.y) * t,
      pA.z + (pB.z - pA.z) * t
    );
    let dx = pB.x - pA.x;
    let dy = pB.y - pA.y;
    let dz = pB.z - pA.z;
    const dLen = Math.hypot(dx, dy, dz) || 1;
    dx /= dLen; dy /= dLen; dz /= dLen;
    outDir.set(dx, dy, dz);

    if (lateralLeftShift !== 0) {
      const hLen = Math.hypot(dx, dz) || 1;
      const hx = dx / hLen;
      const hz = dz / hLen;
      outPos.x += hz * lateralLeftShift;
      outPos.z += -hx * lateralLeftShift;
    }
  }

  function sampleRoute(poly, s, lateralLeftShift = 0) {
    const pos = new THREE.Vector3();
    const dir = new THREE.Vector3();
    sampleRouteInto(poly, s, lateralLeftShift, pos, dir);
    return { pos, dir };
  }

  function sliceHelper(helper, sStart, sEnd, step = 10) {
    const arr = [];
    if (sStart <= sEnd) {
      for (let s = sStart; s < sEnd; s += step) arr.push(helper.sampleAtS(s).pos.clone());
      arr.push(helper.sampleAtS(sEnd).pos.clone());
    } else {
      for (let s = sStart; s > sEnd; s -= step) arr.push(helper.sampleAtS(s).pos.clone());
      arr.push(helper.sampleAtS(sEnd).pos.clone());
    }
    return arr;
  }

  function offsetPointsLeft(pts, latOffset) {
    if (!pts.length) return [];
    return pts.map((p, idx, arr) => {
      const pPrev = arr[Math.max(0, idx - 1)];
      const pNext = arr[Math.min(arr.length - 1, idx + 1)];
      const dx = pNext.x - pPrev.x;
      const dz = pNext.z - pPrev.z;
      const hLen = Math.hypot(dx, dz);
      if (hLen < 1e-5) return p.clone();
      const leftX = dz / hLen;
      const leftZ = -dx / hLen;
      return new THREE.Vector3(p.x + leftX * latOffset, p.y, p.z + leftZ * latOffset);
    });
  }

  function findClosestS(poly, targetVec3) {
    let bestS = 0, bestD = 1e9;
    const p = new THREE.Vector3();
    const d = new THREE.Vector3();
    for (let s = 0; s <= poly.totalLen; s += 1.5) {
      sampleRouteInto(poly, s, 0, p, d);
      const dist = Math.hypot(p.x - targetVec3.x, p.z - targetVec3.z);
      if (dist < bestD) { bestD = dist; bestS = s; }
    }
    return bestS;
  }

  function buildCorridorRoutes(worldRefs) {
    const h = worldRefs.helpers;
    const { pt } = window.SIM3D.World;
    const mergePt = pt(worldRefs.mergeXY[0], worldRefs.mergeXY[1], 0.08);
    const rhk = worldRefs.rhkStopMeta || {};
    const northSmStopPt = rhk.north?.smStopPt || h.margondaSB.sampleAtS(h.margondaSB.totalLen - 32.0).pos;
    const northCarStopPt = rhk.north?.carStopPt || h.margondaSB.sampleAtS(h.margondaSB.totalLen - 37.0).pos;
    const southStopPt = rhk.south?.carStopPt || h.kartiniNB.sampleAtS(h.kartiniNB.totalLen - 28.0).pos;
    const eastSmStopPt = rhk.east?.smStopPt || pt(25.2, -17.0, 0.08);
    const eastCarStopPt = rhk.east?.carStopPt || pt(29.8, -19.2, 0.08);

    const routes = [];
    const smoothStep = (s, s0, s1) => {
      if (s <= s0) return 0;
      if (s >= s1) return 1;
      const u = (s - s0) / Math.max(1, s1 - s0);
      return u * u * (3 - 2 * u);
    };

    // 1A & 1B. UTARA LURUS (Jl. Margonda SB -> Jl. Raya Kartini SB; at-grade in Alt 0-3!)
    const utaraLurusBase = [
      ...sliceHelper(h.margondaSB, 0, h.margondaSB.totalLen, 12),
      ...sliceHelper(h.kartiniSB, 6, h.kartiniSB.totalLen, 12),
    ];
    const sbLen = h.margondaSB.totalLen;
    for (const [lid, latStart, latEnd, share, mKey] of [
      ["UTARA_LURUS_L1", 0.2, 1.5, 0.18, "kartini_sb_l1"],
      ["UTARA_LURUS_L2", -2.35, -1.55, 0.16, "kartini_sb_l2"],
    ]) {
      const poly = buildVariableOffsetPolyline3D(
        utaraLurusBase,
        (s) => latStart + (latEnd - latStart) * smoothStep(s, sbLen - 25, sbLen + 35)
      );
      const stopSm = findClosestS(poly, northSmStopPt);
      const stopCar = Math.min(stopSm - 4.2, findClosestS(poly, northCarStopPt));
      routes.push({
        id: lid, group: "simpang", onlyMode: "atgrade", rateShare: share, maxVeh: 26, poly, turnType: null,
        phaseGroup: "north", mergeLaneKey: mKey,
        stops: [{ s: stopCar, sSm: stopSm, leg: "north" }],
        juncBox: [stopSm + 1.0, stopSm + 36.0],
        frictionZone: [stopCar - 115, stopCar - 25],
        mergeS: null,
      });
    }

    // 1C. UTARA BKi (Jl. Margonda SB outer east lane -> Jl. Siliwangi EB -> 2/2-TT North/Left lane!)
    const silEBpts = offsetPointsLeft(sliceHelper(h.siliwangiEast, 4, h.siliwangiEast.totalLen, 12), 1.85);
    const utaraBkiPts = [
      ...offsetPointsLeft(sliceHelper(h.margondaSB, 0, h.margondaSB.totalLen - 22, 12), 2.95),
      ...sliceHelper(h.margondaBKi, 2, h.margondaBKi.totalLen, 6),
      ...sliceHelper(h.siliwangiMouthEB, 2, h.siliwangiMouthEB.totalLen, 8),
      ...silEBpts,
    ];
    const polyUBki = buildOffsetPolyline3D(utaraBkiPts, 0);
    const stopUBkiSm = findClosestS(polyUBki, northSmStopPt);
    const stopUBkiCar = Math.min(stopUBkiSm - 4.2, findClosestS(polyUBki, northCarStopPt));
    routes.push({
      id: "UTARA_BKI", group: "simpang", onlyMode: "all", rateShare: 0.14, maxVeh: 22, poly: polyUBki,
      phaseGroup: "north", mergeLaneKey: "siliwangi_eb",
      turnType: "left", turnWindow: [stopUBkiSm - 26, stopUBkiSm + 38],
      stops: [{ s: stopUBkiCar, sSm: stopUBkiSm, leg: "north" }],
      juncBox: [stopUBkiSm + 1.0, stopUBkiSm + 30.0],
      frictionZone: [stopUBkiSm + 45, stopUBkiSm + 150],
      mergeS: null,
    });

    // 2A & 2B. SELATAN LURUS 2-LAJUR (Kartini NB -> Margonda NB -> Zipper Merge!)
    const selLurusBase = [
      ...sliceHelper(h.kartiniNB, 0, h.kartiniNB.totalLen, 12),
      ...sliceHelper(h.margondaNB, 6, h.margondaNB.totalLen, 12),
    ];
    const sMergeOnSel = h.kartiniNB.totalLen + worldRefs.sMergeOnMargondaNB;
    for (const [lid, latPre, latPost, share, mKey] of [
      ["SELATAN_LURUS_L1", 1.45, 0.0, 0.11, "margonda_nb_l2"],
      ["SELATAN_LURUS_L2", -1.45, -2.15, 0.09, "margonda_nb_l3"],
    ]) {
      const poly = buildVariableOffsetPolyline3D(
        selLurusBase,
        (s) => latPre + (latPost - latPre) * smoothStep(s, sMergeOnSel - 18, sMergeOnSel + 45)
      );
      const stopSel = findClosestS(poly, southStopPt);
      const mergeSel = findClosestS(poly, mergePt);
      routes.push({
        id: lid, group: "simpang", onlyMode: "atgrade", rateShare: share, maxVeh: 22, poly,
        turnType: lid === "SELATAN_LURUS_L1" ? "right" : null,
        turnWindow: lid === "SELATAN_LURUS_L1" ? [mergeSel - 22, mergeSel + 32] : null,
        phaseGroup: "southStraight", mergeLaneKey: mKey,
        stops: [{ s: stopSel, sSm: stopSel, leg: "southStraight" }],
        juncBox: [stopSel + 1.0, stopSel + 34.0],
        frictionZone: null,
        mergeS: lid === "SELATAN_LURUS_L1" ? mergeSel : null,
      });
    }

    // 2C. SELATAN BKa (Jl. Raya Kartini NB right lane -> protected BKa to Jl. Siliwangi EB!)
    const selBkaPts = [
      ...offsetPointsLeft(sliceHelper(h.kartiniNB, 0, h.kartiniNB.totalLen - 10, 12), -1.55),
      pt(worldRefs.juncXY[0] + 6, worldRefs.juncXY[1] - 4, 0.08),
      ...sliceHelper(h.siliwangiMouthEB, 0, h.siliwangiMouthEB.totalLen, 8),
      ...silEBpts,
    ];
    const polySelBka = buildOffsetPolyline3D(selBkaPts, 0);
    const stopSelR = findClosestS(polySelBka, southStopPt);
    routes.push({
      id: "SELATAN_BKA", group: "simpang", onlyMode: "all", rateShare: 0.09, maxVeh: 18, poly: polySelBka,
      phaseGroup: "southRight", mergeLaneKey: "siliwangi_eb",
      turnType: "right", turnWindow: [stopSelR - 24, stopSelR + 40],
      stops: [{ s: stopSelR, sSm: stopSelR, leg: "southRight" }],
      juncBox: [stopSelR + 1.0, stopSelR + 36.0],
      frictionZone: null,
      mergeS: null,
    });

    // 3A. TIMUR BKi - FREE LEFT SLIP LANE (Siliwangi WB -> south of Pulau Tugu Jam -> Kartini SB!)
    const silWBpts = offsetPointsLeft(sliceHelper(h.siliwangiEast, h.siliwangiEast.totalLen, 6, 12), 1.85);
    const timurBkiPts = [
      ...silWBpts,
      pt(46.0, -21.8, 0.08),
      ...sliceHelper(h.siliwangiBKi, 0, h.siliwangiBKi.totalLen, 5),
      ...offsetPointsLeft(sliceHelper(h.kartiniSB, 32, h.kartiniSB.totalLen, 12), 1.5),
    ];
    const polyTBki = buildOffsetPolyline3D(timurBkiPts, 0.1);
    const stopTBki = findClosestS(polyTBki, pt(24.0, -22.5, 0.08));
    routes.push({
      id: "TIMUR_BKI", group: "simpang", onlyMode: "all", rateShare: 0.10, maxVeh: 18, poly: polyTBki,
      phaseGroup: "freeLeft", mergeLaneKey: "kartini_sb_l1",
      turnType: "left", turnWindow: [stopTBki - 22, stopTBki + 34],
      stops: [],
      juncBox: null,
      frictionZone: [stopTBki - 110, stopTBki - 30],
      mergeS: null,
    });

    // 3B. TIMUR BKa (Jl. Siliwangi WB -> RHK Box -> BKa to Jl. Margonda NB Lane 3!)
    const timurBkaPts = [
      ...silWBpts,
      ...sliceHelper(h.siliwangiMouthWB, 6, h.siliwangiMouthWB.totalLen, 8),
      ...sliceHelper(h.margondaNB, 6, h.margondaNB.totalLen, 12),
    ];
    const polyTBka = buildVariableOffsetPolyline3D(timurBkaPts, (s, total) => {
      const mApprox = total - (h.margondaNB.totalLen - worldRefs.sMergeOnMargondaNB);
      return -0.25 + (-2.15 - -0.25) * smoothStep(s, mApprox - 70, mApprox + 25);
    });
    const stopTBkaSm = findClosestS(polyTBka, eastSmStopPt);
    const stopTBkaCar = Math.min(stopTBkaSm - 4.0, findClosestS(polyTBka, eastCarStopPt));
    const mergeTBka = findClosestS(polyTBka, mergePt);
    routes.push({
      id: "TIMUR_BKA", group: "simpang", onlyMode: "all", rateShare: 0.13, maxVeh: 22, poly: polyTBka,
      phaseGroup: "east", mergeLaneKey: "margonda_nb_l3",
      turnType: "right", turnWindow: [stopTBkaSm - 24, stopTBkaSm + 44],
      stops: [{ s: stopTBkaCar, sSm: stopTBkaSm, leg: "east" }],
      juncBox: [stopTBkaSm + 1.0, stopTBkaSm + 36.0],
      frictionZone: [stopTBkaCar - 110, stopTBkaCar - 25],
      mergeS: mergeTBka,
    });

    const midblockPt = pt(82.0, 127.0, 0.08);
    // 4A & 4B. UNDERPASS DEWI SARTIKA 1-ARAH
    const margPostMergePts = sliceHelper(h.margondaNB, worldRefs.sMergeOnMargondaNB + 6, h.margondaNB.totalLen, 12);
    const upFullBase = [
      ...sliceHelper(h.upSurfaceW, 0, h.upSurfaceW.totalLen, 10),
      ...sliceHelper(h.upTunnel, 4, h.upTunnel.totalLen - 4, 14),
      ...sliceHelper(h.upRamp, 2, h.upRamp.totalLen, 8),
      ...margPostMergePts,
    ];
    const tunnelStartSApprox = h.upSurfaceW.totalLen + 1.0;
    const tunnelEndSApprox = h.upSurfaceW.totalLen + Math.max(20, h.upTunnel.totalLen - 54.0);
    const upMergeApprox = h.upSurfaceW.totalLen + h.upTunnel.totalLen + h.upRamp.totalLen;
    for (const [uid, latPre, latPost, share, mKey] of [
      ["UNDERPASS_L1", 1.65, 2.35, 0.52, "margonda_nb_l1"],
      ["UNDERPASS_L2", -1.65, 0.0, 0.48, "margonda_nb_l2"],
    ]) {
      const poly = buildVariableOffsetPolyline3D(
        upFullBase,
        (s) => latPre + (latPost - latPre) * smoothStep(s, upMergeApprox - 24, upMergeApprox + 42)
      );
      const mergeS = findClosestS(poly, mergePt);
      const midStopS = findClosestS(poly, midblockPt) - 3.2;
      routes.push({
        id: uid, group: "underpass", onlyMode: "all", rateShare: share, maxVeh: 42, poly,
        turnType: uid === "UNDERPASS_L2" ? "right" : null,
        turnWindow: uid === "UNDERPASS_L2" ? [mergeS - 24, mergeS + 28] : null,
        phaseGroup: "underpass", mergeLaneKey: mKey,
        tunnelHideRange: [tunnelStartSApprox, tunnelEndSApprox],
        stops: [{ s: midStopS, sSm: midStopS, leg: "midblock" }],
        juncBox: null,
        frictionZone: null,
        mergeS: uid === "UNDERPASS_L2" ? mergeS : null,
      });
    }

    // Synchronized Midblock Pelican at Zebra INTERAKSI SPACE
    for (const rt of routes) {
      if (rt.id.startsWith("SELATAN_LURUS") || rt.id === "TIMUR_BKA" || rt.id.startsWith("UTARA_LURUS") || rt.id === "UTARA_BKI") {
        const ms = findClosestS(rt.poly, midblockPt) - 3.6;
        if (ms > 18 && ms < rt.poly.totalLen - 18) {
          rt.stops.push({ s: ms, sSm: ms, leg: "midblock" });
        }
      }
    }

    // 5A-5D. ALT 4 FLYOVER UTARA-SELATAN (FIXED v5.0: FULL CONTINUOUS CORRIDOR APPROACH & DEPARTURE!)
    // Vehicles spawn cleanly at the far north edge of Jl. Margonda Raya (or far south edge of Jl. Raya Kartini),
    // drive along surface lanes, climb seamlessly onto the +6.8m Flyover ramp, cross Simpang 3, descend, and exit!
    if (h.flyoverCenter && h.margMedian && h.kartMedian) {
      const foSBBase = sliceHelper(h.flyoverCenter, 0, h.flyoverCenter.totalLen, 10);
      const foNBBase = sliceHelper(h.flyoverCenter, h.flyoverCenter.totalLen, 0, 10);
      const fo0 = foSBBase[0];
      const fo1 = foSBBase[foSBBase.length - 1];
      const sMargMouth = h.margMedian.closestS(fo0.x, -fo0.z);
      const sKartMouth = h.kartMedian.closestS(fo1.x, -fo1.z);

      const margApproachSB = sliceHelper(h.margMedian, h.margMedian.totalLen, Math.min(h.margMedian.totalLen, sMargMouth + 8), 12);
      const kartDepartSB = sliceHelper(h.kartMedian, Math.min(h.kartMedian.totalLen, sKartMouth + 8), h.kartMedian.totalLen, 12);
      const kartApproachNB = sliceHelper(h.kartMedian, h.kartMedian.totalLen, Math.min(h.kartMedian.totalLen, sKartMouth + 8), 12);
      const margDepartNB = sliceHelper(h.margMedian, Math.min(h.margMedian.totalLen, sMargMouth + 8), h.margMedian.totalLen, 12);

      // Exact aligned lanes: +4.95m (outer lane between 3.40m dash and 6.41m edge) and +1.75m (inner lane between 0m center and 3.40m dash)
      const foSbL1Pts = [
        ...offsetPointsLeft(margApproachSB, 4.95),
        ...offsetPointsLeft(foSBBase, 4.95),
        ...offsetPointsLeft(kartDepartSB, 4.95),
      ];
      const foSbL2Pts = [
        ...offsetPointsLeft(margApproachSB, 1.75),
        ...offsetPointsLeft(foSBBase, 1.75),
        ...offsetPointsLeft(kartDepartSB, 1.75),
      ];
      const foNbL1Pts = [
        ...offsetPointsLeft(kartApproachNB, 4.95),
        ...offsetPointsLeft(foNBBase, 4.95),
        ...offsetPointsLeft(margDepartNB, 4.95),
      ];
      const foNbL2Pts = [
        ...offsetPointsLeft(kartApproachNB, 1.75),
        ...offsetPointsLeft(foNBBase, 1.75),
        ...offsetPointsLeft(margDepartNB, 1.75),
      ];

      routes.push({
        id: "FLYOVER_SB_L1", group: "simpang", onlyMode: "flyover", rateShare: 0.18, maxVeh: 28,
        poly: buildOffsetPolyline3D(foSbL1Pts, 0), phaseGroup: "flyover", mergeLaneKey: "fo_sb_1",
        turnType: null, stops: [], juncBox: null, frictionZone: null, mergeS: null,
      });
      routes.push({
        id: "FLYOVER_SB_L2", group: "simpang", onlyMode: "flyover", rateShare: 0.16, maxVeh: 28,
        poly: buildOffsetPolyline3D(foSbL2Pts, 0), phaseGroup: "flyover", mergeLaneKey: "fo_sb_2",
        turnType: null, stops: [], juncBox: null, frictionZone: null, mergeS: null,
      });
      routes.push({
        id: "FLYOVER_NB_L1", group: "simpang", onlyMode: "flyover", rateShare: 0.11, maxVeh: 26,
        poly: buildOffsetPolyline3D(foNbL1Pts, 0), phaseGroup: "flyover", mergeLaneKey: "fo_nb_1",
        turnType: null, stops: [], juncBox: null, frictionZone: null, mergeS: null,
      });
      routes.push({
        id: "FLYOVER_NB_L2", group: "simpang", onlyMode: "flyover", rateShare: 0.09, maxVeh: 26,
        poly: buildOffsetPolyline3D(foNbL2Pts, 0), phaseGroup: "flyover", mergeLaneKey: "fo_nb_2",
        turnType: null, stops: [], juncBox: null, frictionZone: null, mergeS: null,
      });
    }

    return routes;
  }

  /* ------------------------------------------------------------------------
     Exact 3-Leg APILL Phase Engine
     ------------------------------------------------------------------------ */
  function computePhaseDurations(cfg) {
    const amber = 3;
    const allRed = 2;
    const lost = 3 * (amber + allRed);
    const pelican = Math.max(0, Math.min(10, Number(cfg.pelicanSec || 0)));
    const cycleLen = Math.max(70, Number(cfg.cycleLen || 95));
    const availGreen = Math.max(36, cycleLen - lost - pelican);
    const gNorth = Math.max(20, Math.min(availGreen - 20, Number(cfg.greenNorth || 35)));
    const rem = availGreen - gNorth;
    const gSouth = cfg.overlapEnabled
      ? Math.max(12, Math.round(rem * 0.375))
      : Math.max(14, Math.round(rem * 0.52));
    const gEast = Math.max(12, rem - gSouth);
    return { cycleLen, gNorth, gSouth, gEast, amber, allRed, lost, pelican, overlap: Boolean(cfg.overlapEnabled) };
  }

  function getSignalState(simTime, cfg, leg) {
    const p = computePhaseDurations(cfg);
    const C = p.cycleLen;
    const t = ((simTime % C) + C) % C;

    const f1End = p.gNorth;
    const f1Amb = f1End + p.amber;
    const f1Clr = f1Amb + p.allRed;
    const f2End = f1Clr + p.gSouth;
    const f2Amb = f2End + p.amber;
    const f2Clr = f2Amb + p.allRed;
    const f3End = f2Clr + p.gEast;
    const f3Amb = f3End + p.amber;
    const f3Clr = f3Amb + p.allRed;
    const pedActive = p.pelican > 0 && t >= f3Clr;
    const pedRem = pedActive ? Math.max(0, C - t) : 0;

    if (leg === "north") {
      if (t < f1End) return { state: "GREEN", rem: Math.ceil(f1End - t), pedActive: false, pedRem: 0 };
      if (t < f1Amb) return { state: "AMBER", rem: Math.ceil(f1Amb - t), pedActive: false, pedRem: 0 };
      return { state: "RED", rem: Math.ceil(C - t), pedActive, pedRem };
    }
    if (leg === "southStraight") {
      if (p.overlap) {
        if (t < f2End) return { state: "GREEN", rem: Math.ceil(f2End - t), pedActive: false, pedRem: 0 };
        if (t < f2Amb) return { state: "AMBER", rem: Math.ceil(f2Amb - t), pedActive: false, pedRem: 0 };
        return { state: "RED", rem: Math.ceil(C - t), pedActive, pedRem };
      }
      if (t >= f1Clr && t < f2End) return { state: "GREEN", rem: Math.ceil(f2End - t), pedActive: false, pedRem: 0 };
      if (t >= f2End && t < f2Amb) return { state: "AMBER", rem: Math.ceil(f2Amb - t), pedActive: false, pedRem: 0 };
      const rem = t < f1Clr ? f1Clr - t : C - t + f1Clr;
      return { state: "RED", rem: Math.ceil(rem), pedActive, pedRem };
    }
    if (leg === "southRight") {
      if (t >= f1Clr && t < f2End) return { state: "GREEN", rem: Math.ceil(f2End - t), pedActive: false, pedRem: 0 };
      if (t >= f2End && t < f2Amb) return { state: "AMBER", rem: Math.ceil(f2Amb - t), pedActive: false, pedRem: 0 };
      const rem = t < f1Clr ? f1Clr - t : C - t + f1Clr;
      return { state: "RED", rem: Math.ceil(rem), pedActive, pedRem };
    }
    if (leg === "midblock") {
      const mC = 48;
      const mt = ((simTime % mC) + mC) % mC;
      if (mt < 34) return { state: "GREEN", rem: Math.ceil(34 - mt), pedActive: false, pedRem: 0 };
      if (mt < 37) return { state: "AMBER", rem: Math.ceil(37 - mt), pedActive: false, pedRem: 0 };
      const midPedOn = mt >= 38.2 && mt < 47.2;
      return { state: "RED", rem: Math.ceil(mC - mt), pedActive: midPedOn, pedRem: midPedOn ? Math.max(0, 47.2 - mt) : 0 };
    }
    if (t >= f2Clr && t < f3End) return { state: "GREEN", rem: Math.ceil(f3End - t), pedActive: false, pedRem: 0 };
    if (t >= f3End && t < f3Amb) return { state: "AMBER", rem: Math.ceil(f3Amb - t), pedActive: false, pedRem: 0 };
    const rem = t < f2Clr ? f2Clr - t : C - t + f2Clr;
    return { state: "RED", rem: Math.ceil(rem), pedActive, pedRem };
  }

  /* ------------------------------------------------------------------------
     Main Simulation Engine (InstancedMesh Vehicles + Lights + Instant Pre-Warm)
     ------------------------------------------------------------------------ */
  function createEngine(vehicleGroup, worldRefs) {
    initPool();
    const routes = buildCorridorRoutes(worldRefs);
    const g = POOL.geo;
    const m = POOL.mat;

    // 7 InstancedMeshes for ALL vehicle bodies (SM, MP, AU, Bus, KB) -> 7 draw calls total!
    const inst = {
      smBody: new THREE.InstancedMesh(g.smBody, m.vehPainted, MAX_VEH_INST),
      smTrim: new THREE.InstancedMesh(g.smTrim, m.vehTrim, MAX_VEH_INST),
      mpBody: new THREE.InstancedMesh(g.mpBody, m.vehPainted, MAX_VEH_INST),
      mpTrim: new THREE.InstancedMesh(g.mpTrim, m.vehTrim, MAX_VEH_INST),
      auFull: new THREE.InstancedMesh(g.auFull, m.vehFixed, MAX_VEH_INST),
      busFull: new THREE.InstancedMesh(g.busFull, m.vehFixed, 64),
      kbFull: new THREE.InstancedMesh(g.kbFull, m.vehFixed, 96),
      // 5 InstancedMeshes for ALL vehicle lights & night beams -> 5 draw calls total!
      headBulbs: new THREE.InstancedMesh(g.lightBulb, m.headBulbMat, MAX_LIGHT_INST),
      brakeBulbs: new THREE.InstancedMesh(g.lightBulb, m.brakeBulbMat, MAX_LIGHT_INST),
      turnHalos: new THREE.InstancedMesh(g.turnHalo, m.turnHaloMat, MAX_LIGHT_INST),
      headBeams: new THREE.InstancedMesh(g.beamPlane, m.headBeamMat, MAX_VEH_INST),
      tailGlows: new THREE.InstancedMesh(g.glowQuad, m.tailGlowMat, MAX_VEH_INST),
    };
    Object.values(inst).forEach((im) => {
      im.count = 0;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      vehicleGroup.add(im);
    });
    // Pre-init instanceColor on tinted meshes
    const whiteCol = new THREE.Color(0xffffff);
    const brakeColOn = new THREE.Color(0xff1e1e);
    const brakeColNight = new THREE.Color(0xb91c1c);
    const brakeColOff = new THREE.Color(0x521212);
    inst.smBody.setColorAt(0, whiteCol);
    inst.mpBody.setColorAt(0, whiteCol);
    inst.brakeBulbs.setColorAt(0, brakeColOff);

    // Pedestrians (20 articulated off-asphalt rendered in ONLY 4 InstancedMesh draw calls!)
    const pedInst = createPedestrianInstances(worldRefs.pedestrianGroup, 32);
    const pedestrians = [];
    (worldRefs.zebraMeta || []).forEach((zm, zIdx) => {
      for (let i = 0; i < 5; i++) {
        const startAtA = i < 3;
        const laneShift = ((i % 3) - 1) * 0.62;
        const pStart = startAtA ? zm.pA.clone() : zm.pB.clone();
        pStart.addScaledVector(zm.dir, laneShift);
        const yWait = startAtA ? (zm.waitAY || 0.18) : (zm.waitBY || 0.18);
        const posVec = new THREE.Vector3(pStart.x, yWait, pStart.z);
        pedestrians.push({
          zebraId: zm.id,
          zm,
          colorIdx: (zIdx * 5 + i) % pedInst.palette.length,
          mesh: { position: posVec },
          dirSign: startAtA ? 1 : -1,
          u: startAtA ? 0.0 : 1.0,
          laneShift,
          speedMs: 1.45 + (i % 3) * 0.18,
          staggerDelay: (i % 3) * 0.65,
          waitTimer: 0,
          crossing: false,
          walkPhase: i * 1.4,
          onAsphalt: false,
        });
      }
    });

    // KRL Commuter Line SF8 trainsets (4 InstancedMesh total for ALL 16 cars!)
    const krlInst = createKrlInstances(worldRefs.krlTrainGroup);
    const krlTrains = [
      createKrlTrainset(worldRefs.helpers.krlSB, 430, 15.2),
      createKrlTrainset(worldRefs.helpers.krlNB, 360, 14.5),
    ];

    const state = {
      simTime: 0,
      dynamicHour: 17.0,
      vehicles: [],
      pedestrians,
      krlTrains,
      lastSpawn: {},
      nextVehId: 1,
      throughputCount: 0,
      totalDelayAccum: 0,
      passedCount: 0,
      simpangDelayAccum: 0,
      simpangPassedCount: 0,
      followVehicle: null,
      lightMetrics: {
        headlightBeams: 0,
        brakeCount: 0,
        turnActiveCount: 0,
        hazardActiveCount: 0,
      },
    };

    // Reusable scratch objects (ZERO per-frame allocation!)
    const _dummy = new THREE.Object3D();
    const _pedPos = new THREE.Vector3();
    const _spawnPos = new THREE.Vector3();
    const _spawnDir = new THREE.Vector3();
    const _upVec = new THREE.Vector3(0, 1, 0);
    const _originVec = new THREE.Vector3(0, 0, 0);
    const _lookMtx = new THREE.Matrix4();
    const _qBase = new THREE.Quaternion();
    const _vForward = new THREE.Vector3();

    function createVehicleData(route, vType, sStart, vInit) {
      const dims = VEH_DIMS[vType] || VEH_DIMS.mp;
      const v0Base = route.group === "underpass"
        ? (vType === "sm" ? 14.8 : 13.4)
        : (vType === "sm" ? 13.6 : vType === "kb" || vType === "bus" ? 10.8 : 12.4);
      const baseLat = vType === "sm" ? (Math.random() < 0.5 ? 0.36 : -0.36) : 0;
      const pos = new THREE.Vector3();
      const dir = new THREE.Vector3(0, 0, 1);
      sampleRouteInto(route.poly, sStart, baseLat, pos, dir);
      const colorIdx = vType === "sm"
        ? Math.floor(Math.random() * m.smPalette.length)
        : Math.floor(Math.random() * m.mpPalette.length);
      const veh = {
        id: state.nextVehId++,
        type: vType,
        route,
        s: sStart,
        v: Number.isFinite(vInit) ? vInit : v0Base * 0.85,
        v0: v0Base * (0.93 + Math.random() * 0.14),
        acc: 0,
        len: dims.length,
        width: dims.width,
        colorIdx,
        _pos: pos,
        _dir: dir,
        visible: true,
        // Lightweight compatibility proxy for scripts inspecting v.mesh.position / v.mesh.visible
        mesh: { position: pos, visible: true },
        baseLat,
        lateralOffset: baseLat,
        pauseTimer: 0,
        pausedDone: false,
        waitTime: 0,
        braking: false,
        turnSignal: null, // "left" | "right" | null
        hazard: false,
      };
      if (route.tunnelHideRange) {
        const vis = sStart < route.tunnelHideRange[0] || sStart > route.tunnelHideRange[1];
        veh.visible = vis;
        veh.mesh.visible = vis;
      }
      return veh;
    }

    function reset(initialHour = 17.0) {
      state.vehicles = [];
      state.simTime = 0;
      state.dynamicHour = Number.isFinite(initialHour) ? initialHour : 17.0;
      state.lastSpawn = {};
      state.throughputCount = 0;
      state.totalDelayAccum = 0;
      state.passedCount = 0;
      state.simpangDelayAccum = 0;
      state.simpangPassedCount = 0;
      state.followVehicle = null;
      state.pedestrians.forEach((ped, idx) => {
        const startAtA = idx % 5 < 3;
        ped.dirSign = startAtA ? 1 : -1;
        ped.u = startAtA ? 0.0 : 1.0;
        ped.crossing = false;
        ped.waitTimer = 0;
        ped.onAsphalt = false;
      });
    }

    function pickVehicleType() {
      const comp = window.SIM3D.SSOT.getComposition();
      const r = Math.random();
      if (r < comp.sm) return "sm";
      if (r < comp.sm + comp.mp) return "mp";
      if (r < comp.sm + comp.mp + comp.au) return "au";
      if (r < comp.sm + comp.mp + comp.au + comp.kb) return "kb";
      return "bus";
    }

    function getDemandIntensity(cfg) {
      const snap = window.SIM3D.SSOT.getPeriodSnapshot
        ? window.SIM3D.SSOT.getPeriodSnapshot(cfg.year, cfg.period, cfg.volScale, state.dynamicHour)
        : { totalFactor: 1.0 };
      return Math.max(0.08, Number(snap.totalFactor || 1.0));
    }

    /* ----------------------------------------------------------------------
       TASK 3: INSTANT STEADY-STATE DENSITY SEEDER (Pre-Warm Instan Frame #1!)
       Directly populates every active route according to (Scenario, Year, Period)
       then runs fast headless physics settle so queues & density are 100% live immediately!
       ---------------------------------------------------------------------- */
    function reseedForContext(cfg, wRefs, targetHour, settleSteps = 72) {
      reset(targetHour);
      // Start at a realistic mid-cycle timestamp so red queues & green discharge are both visibly active!
      state.simTime = 28.0;

      const intensity = getDemandIntensity(cfg);
      const isFlyover = cfg.scenario === "alt4";
      const met = window.SIM3D.SSOT.getScenarioMetricsForYear
        ? window.SIM3D.SSOT.getScenarioMetricsForYear(cfg.scenario, cfg.year, cfg.period, state.dynamicHour, cfg.volScale)
        : { djEff: 0.7 };
      const congestionMul = Math.max(0.55, Math.min(1.65, 0.65 + (met.djEff || 0.7) * 0.55));
      const maxActive = Math.round(Math.max(48, Math.min(390, 220 * Math.pow(intensity, 0.92))));
      const routeCapMul = Math.max(0.32, Math.min(1.85, Math.pow(intensity, 0.95)));

      // Deterministic direct spatial placement along every active route
      for (const route of routes) {
        if (route.onlyMode === "flyover" && !isFlyover) continue;
        if (route.onlyMode === "atgrade" && isFlyover) continue;

        const dynMaxVeh = Math.max(3, Math.round((route.maxVeh || 24) * routeCapMul));
        const targetCount = Math.min(
          dynMaxVeh,
          Math.max(3, Math.round(dynMaxVeh * Math.min(0.92, 0.44 * Math.pow(intensity, 0.65) * congestionMul)))
        );

        const st0 = route.stops.find((st) => st.leg !== "midblock") || null;
        const sig0 = st0 ? getSignalState(state.simTime, cfg, st0.leg) : { state: "GREEN" };
        const isRedNow = st0 && sig0.state === "RED";

        // Build safe candidate positions (skipping conflict juncBox to guarantee 0 collisions & 0 red violations!)
        const placedS = [];
        const baseStep = Math.max(9.5, (route.poly.totalLen - 35) / Math.max(1, targetCount));

        // If leg is currently RED, pack a realistic queue behind its stop line first!
        if (isRedNow && st0) {
          const queueTarget = Math.min(Math.ceil(targetCount * 0.58), Math.max(2, Math.round(5 * intensity * congestionMul)));
          let qCursor = st0.s - 3.5;
          for (let q = 0; q < queueTarget && qCursor > 18; q++) {
            const vType = q === 0 && st0.sSm > st0.s + 1.5 ? "sm" : pickVehicleType();
            const vLen = (VEH_DIMS[vType] || VEH_DIMS.mp).length;
            const sPos = q === 0 && vType === "sm" && st0.sSm ? st0.sSm - vLen * 0.5 - 0.6 : qCursor;
            if (placedS.every((ps) => Math.abs(ps - sPos) > vLen + 2.6)) {
              const veh = createVehicleData(route, vType, sPos, 0.0);
              veh.waitTime = 6.0 + q * 1.4;
              veh.braking = true;
              state.vehicles.push(veh);
              placedS.push(sPos);
              qCursor = sPos - vLen - 2.8;
            }
          }
        }

        // Distribute remaining cruising vehicles cleanly along the full route
        for (let k = 0; k < targetCount && state.vehicles.length < maxActive; k++) {
          const frac = (k + 0.35 + (k % 3) * 0.12) / Math.max(1, targetCount);
          const sPos = 14.0 + frac * (route.poly.totalLen - 32.0);
          // Skip inside junction conflict box or right across a RED stop line
          if (route.juncBox && sPos >= route.juncBox[0] - 5 && sPos <= route.juncBox[1] + 5) continue;
          if (st0 && Math.abs(sPos - st0.s) < 9.0) continue;
          if (placedS.some((ps) => Math.abs(ps - sPos) < Math.min(10.5, baseStep * 0.55))) continue;

          const vType = pickVehicleType();
          const veh = createVehicleData(route, vType, sPos, undefined);
          // Avoid spawning on top of another cross-route vehicle at merge/shared exit
          const overlap = state.vehicles.some((ov) =>
            Math.abs(ov._pos.y - veh._pos.y) < 1.8 &&
            Math.hypot(ov._pos.x - veh._pos.x, ov._pos.z - veh._pos.z) < 7.8
          );
          if (!overlap) {
            state.vehicles.push(veh);
            placedS.push(sPos);
          }
        }
      }

      // Stage 2: Fast headless physics settle (skip GPU matrix upload until final step!)
      let lastStats = null;
      const steps = Math.max(24, Number(settleSteps) || 72);
      for (let i = 0; i < steps; i++) {
        lastStats = step(0.25, cfg, wRefs, i < steps - 1);
      }
      return lastStats;
    }

    function spawnVehicles(cfg) {
      const demandSimp = window.SIM3D.SSOT.getEffectiveDemandRate(cfg.year, cfg.period, cfg.volScale, state.dynamicHour);
      const demandUp = window.SIM3D.SSOT.getUnderpassDemandRate(cfg.year, cfg.period, cfg.volScale, state.dynamicHour);
      const intensity = getDemandIntensity(cfg);
      const maxActive = Math.round(Math.max(40, Math.min(390, 215 * Math.pow(intensity, 0.92))));
      if (state.vehicles.length >= maxActive) return;

      const routeCounts = {};
      for (let i = 0; i < state.vehicles.length; i++) {
        const rid = state.vehicles[i].route.id;
        routeCounts[rid] = (routeCounts[rid] || 0) + 1;
      }

      const isFlyover = cfg.scenario === "alt4";
      const routeCapMul = Math.max(0.32, Math.min(1.85, Math.pow(intensity, 0.95)));
      const minSpawnClear = Math.max(6.2, 10.2 - Math.max(0, intensity - 1.0) * 3.8);

      for (let rIdx = 0; rIdx < routes.length; rIdx++) {
        const route = routes[rIdx];
        if (route.onlyMode === "flyover" && !isFlyover) continue;
        if (route.onlyMode === "atgrade" && isFlyover) continue;
        const dynMaxVeh = Math.max(3, Math.round((route.maxVeh || 24) * routeCapMul));
        if ((routeCounts[route.id] || 0) >= dynMaxVeh) continue;

        const baseDemand = route.group === "underpass" ? demandUp : demandSimp;
        const ratePerSec = (baseDemand * route.rateShare * 0.88) / 3600.0;
        const minGapTime = 1.0 / Math.max(0.03, ratePerSec);
        const last = state.lastSpawn[route.id] || -10;
        if (state.simTime - last >= minGapTime * (0.76 + Math.random() * 0.48)) {
          sampleRouteInto(route.poly, 1.0, 0, _spawnPos, _spawnDir);
          let blocked = false;
          for (let j = 0; j < state.vehicles.length; j++) {
            const v = state.vehicles[j];
            if (v.route.id === route.id && v.s < minSpawnClear + 2.2) { blocked = true; break; }
            if (Math.abs(v._pos.y - _spawnPos.y) > 2.0) continue;
            const dx = v._pos.x - _spawnPos.x;
            const dz = v._pos.z - _spawnPos.z;
            if (dx * dx + dz * dz < minSpawnClear * minSpawnClear) { blocked = true; break; }
          }
          if (!blocked) {
            const vType = pickVehicleType();
            const veh = createVehicleData(route, vType, 1.0, undefined);
            state.vehicles.push(veh);
            routeCounts[route.id] = (routeCounts[route.id] || 0) + 1;
            state.lastSpawn[route.id] = state.simTime;
          }
        }
      }
    }

    function getZebraPedGreenWindow(zebraId, cfg) {
      const sN = getSignalState(state.simTime, cfg, "north");
      const sSL = getSignalState(state.simTime, cfg, "southStraight");
      const sSR = getSignalState(state.simTime, cfg, "southRight");
      const sE = getSignalState(state.simTime, cfg, "east");
      const sMid = getSignalState(state.simTime, cfg, "midblock");

      if (zebraId === "zebra_interaksi") return { green: sMid.pedActive, rem: sMid.pedRem };
      if (zebraId === "zebra_selatan") {
        if (sN.pedActive) return { green: true, rem: sN.pedRem };
        const safe = sSL.state === "RED" && sSR.state === "RED" && sN.state === "RED";
        return { green: safe, rem: safe ? Math.min(sSL.rem, sSR.rem, sN.rem) : 0 };
      }
      if (zebraId === "zebra_utara") {
        if (sN.pedActive) return { green: true, rem: sN.pedRem };
        const safe = sN.state === "RED" && sSL.state === "RED" && sE.state === "RED";
        return { green: safe, rem: safe ? Math.min(sN.rem, sE.rem) : 0 };
      }
      if (zebraId === "zebra_timur") {
        if (sN.pedActive) return { green: true, rem: sN.pedRem };
        const safe = sE.state === "RED";
        return { green: safe, rem: safe ? sE.rem : 0 };
      }
      return { green: Boolean(sN.pedActive), rem: sN.pedRem || 0 };
    }

    function isZebraClearOfVehicles(zm) {
      for (let i = 0; i < state.vehicles.length; i++) {
        const v = state.vehicles[i];
        if (!v.visible || v._pos.y > 1.5 || v.v <= 0.8) continue;
        const dx = v._pos.x - zm.center.x;
        const dz = v._pos.z - zm.center.z;
        const alongD = Math.abs(dx * zm.along.x + dz * zm.along.z);
        const perpD = Math.abs(dx * zm.dir.x + dz * zm.dir.z);
        if (alongD < zm.halfWidth + 4.5 && perpD < 12.5) return false;
      }
      return true;
    }

    function updatePedestrians(dt, cfg) {
      const zebraGreenState = {};
      const zmList = worldRefs.zebraMeta || [];
      for (let i = 0; i < zmList.length; i++) {
        const zm = zmList[i];
        const zg = getZebraPedGreenWindow(zm.id, cfg);
        zebraGreenState[zm.id] = zg;
        const mats = worldRefs.pedSignalByZebra?.[zm.id] || [];
        for (let j = 0; j < mats.length; j++) mats[j].color.setHex(zg.green ? 0x22ff66 : 0xef4444);
      }

      for (let i = 0; i < state.pedestrians.length; i++) {
        const ped = state.pedestrians[i];
        const zm = ped.zm;
        const totalSpan = Math.max(6.0, zm.span || zm.pA.distanceTo(zm.pB));
        const zg = zebraGreenState[ped.zebraId] || { green: false, rem: 0 };

        if (!ped.crossing) {
          ped.waitTimer += dt;
          const timeNeeded = totalSpan / Math.max(1.2, ped.speedMs);
          const hasEnoughTime = zg.rem >= Math.min(timeNeeded * 0.65, 3.2);
          if (zg.green && hasEnoughTime && ped.waitTimer >= ped.staggerDelay && isZebraClearOfVehicles(zm)) {
            ped.crossing = true;
          }
        }

        if (ped.crossing) {
          const briskMul = zg.green ? 1.0 : 1.45;
          const du = (ped.speedMs * briskMul * dt) / totalSpan;
          ped.u += ped.dirSign * du;
          ped.walkPhase += dt * 9.5 * briskMul;
          if (ped.dirSign === 1 && ped.u >= 1.0) {
            ped.u = 1.0; ped.dirSign = -1; ped.crossing = false; ped.waitTimer = -1.5;
          } else if (ped.dirSign === -1 && ped.u <= 0.0) {
            ped.u = 0.0; ped.dirSign = 1; ped.crossing = false; ped.waitTimer = -1.5;
          }
        }

        ped.onAsphalt = ped.u > 0.07 && ped.u < 0.93;

        _pedPos.lerpVectors(zm.pA, zm.pB, ped.u);
        _pedPos.addScaledVector(zm.dir, ped.laneShift);
        let yBase = 0.085;
        if (ped.u <= 0.07) yBase = zm.waitAY || 0.18;
        else if (ped.u >= 0.93) yBase = zm.waitBY || 0.18;
        const bob = ped.crossing ? Math.abs(Math.sin(ped.walkPhase)) * 0.06 : 0;
        ped.mesh.position.set(_pedPos.x, yBase + bob, _pedPos.z);

        const target = ped.dirSign === 1 ? zm.pB : zm.pA;
        const yaw = Math.atan2(target.x - _pedPos.x, target.z - _pedPos.z);
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        const rightX = cosY;
        const rightZ = -sinY;
        const swing = ped.crossing ? Math.sin(ped.walkPhase) * 0.52 : 0;
        const shirtCol = pedInst.palette[ped.colorIdx];

        // Torso
        _dummy.position.set(_pedPos.x, yBase + bob + 1.07, _pedPos.z);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        pedInst.instTorso.setMatrixAt(i, _dummy.matrix);
        pedInst.instTorso.setColorAt(i, shirtCol);

        // Head
        _dummy.position.set(_pedPos.x, yBase + bob + 1.52, _pedPos.z);
        _dummy.updateMatrix();
        pedInst.instHead.setMatrixAt(i, _dummy.matrix);

        // Left & Right Legs (articulated stride!)
        _dummy.position.set(_pedPos.x - rightX * 0.10, yBase + bob + 0.78, _pedPos.z - rightZ * 0.10);
        _dummy.rotation.set(swing, yaw, 0, "YXZ");
        _dummy.updateMatrix();
        pedInst.instLegs.setMatrixAt(i * 2, _dummy.matrix);

        _dummy.position.set(_pedPos.x + rightX * 0.10, yBase + bob + 0.78, _pedPos.z + rightZ * 0.10);
        _dummy.rotation.set(-swing, yaw, 0, "YXZ");
        _dummy.updateMatrix();
        pedInst.instLegs.setMatrixAt(i * 2 + 1, _dummy.matrix);

        // Left & Right Arms (articulated counter-swing!)
        _dummy.position.set(_pedPos.x - rightX * 0.25, yBase + bob + 1.28, _pedPos.z - rightZ * 0.25);
        _dummy.rotation.set(-swing * 0.7, yaw, 0, "YXZ");
        _dummy.updateMatrix();
        pedInst.instArms.setMatrixAt(i * 2, _dummy.matrix);
        pedInst.instArms.setColorAt(i * 2, shirtCol);

        _dummy.position.set(_pedPos.x + rightX * 0.25, yBase + bob + 1.28, _pedPos.z + rightZ * 0.25);
        _dummy.rotation.set(swing * 0.7, yaw, 0, "YXZ");
        _dummy.updateMatrix();
        pedInst.instArms.setMatrixAt(i * 2 + 1, _dummy.matrix);
        pedInst.instArms.setColorAt(i * 2 + 1, shirtCol);
      }
      const nPed = state.pedestrians.length;
      pedInst.instTorso.count = nPed; pedInst.instTorso.instanceMatrix.needsUpdate = true; if (pedInst.instTorso.instanceColor) pedInst.instTorso.instanceColor.needsUpdate = true;
      pedInst.instHead.count = nPed; pedInst.instHead.instanceMatrix.needsUpdate = true;
      pedInst.instLegs.count = nPed * 2; pedInst.instLegs.instanceMatrix.needsUpdate = true;
      pedInst.instArms.count = nPed * 2; pedInst.instArms.instanceMatrix.needsUpdate = true; if (pedInst.instArms.instanceColor) pedInst.instArms.instanceColor.needsUpdate = true;
    }

    const krlHeadCol = new THREE.Color(0xfffbeb);
    const krlTailCol = new THREE.Color(0xff2a2a);

    function updateKrlTrains(dt, cfg) {
      if (!worldRefs.krlTrainGroup.visible) return;
      const isNight = cfg?.lighting === "night";
      const isSunset = cfg?.lighting === "sunset";
      const litMode = isNight || isSunset;
      krlInst.cabinGlowMat.opacity = isNight ? 0.96 : isSunset ? 0.48 : 0.0;

      const counts = { lead: 0, panto: 0, mid: 0, tail: 0 };
      let cGlow = 0, cLamp = 0, cBeam = 0;

      for (let tIdx = 0; tIdx < state.krlTrains.length; tIdx++) {
        const tr = state.krlTrains[tIdx];
        const totalTrack = tr.trackHelper.totalLen;
        const trainLen = tr.carKinds.length * tr.carPitch;
        const loopLen = totalTrack + trainLen + 140;
        tr.headS = (tr.headS + tr.speedMs * dt) % loopLen;

        for (let idx = 0; idx < tr.carKinds.length; idx++) {
          const carS = tr.headS - idx * tr.carPitch;
          if (carS < -10 || carS > totalTrack + 10) {
            tr.cars[idx].visible = false;
            continue;
          }
          tr.cars[idx].visible = true;
          const clampedS = Math.max(0.5, Math.min(totalTrack - 0.5, carS));
          const smp = tr.trackHelper.sampleAtS(clampedS);
          const smpFront = tr.trackHelper.sampleAtS(Math.min(totalTrack, clampedS + 3.0));
          const kind = tr.carKinds[idx];
          const im = krlInst[kind];
          const ci = counts[kind];
          _dummy.position.set(smp.pos.x, 0.28, smp.pos.z);
          _dummy.scale.set(1, 1, 1);
          _dummy.lookAt(smpFront.pos.x, 0.28, smpFront.pos.z);
          _dummy.updateMatrix();
          if (ci < im.instanceMatrix.count) {
            im.setMatrixAt(ci, _dummy.matrix);
            counts[kind] = ci + 1;
          }
          if (litMode && cGlow < krlInst.cabinGlow.instanceMatrix.count) {
            krlInst.cabinGlow.setMatrixAt(cGlow++, _dummy.matrix);
          }
          if (litMode && kind === "lead") {
            if (cLamp < krlInst.cabLamp.instanceMatrix.count) {
              krlInst.cabLamp.setMatrixAt(cLamp, _dummy.matrix);
              krlInst.cabLamp.setColorAt(cLamp, krlHeadCol);
              cLamp++;
            }
            if (cBeam < krlInst.trackBeam.instanceMatrix.count) {
              const dx = smpFront.pos.x - smp.pos.x;
              const dz = smpFront.pos.z - smp.pos.z;
              const hLen = Math.hypot(dx, dz) || 1;
              const fx = dx / hLen, fz = dz / hLen;
              const yaw = Math.atan2(fx, fz);
              _dummy.position.set(smp.pos.x + fx * 20.5, 0.42, smp.pos.z + fz * 20.5);
              _dummy.rotation.set(0, yaw, 0);
              _dummy.scale.set(6.4, 1, 24.0);
              _dummy.updateMatrix();
              krlInst.trackBeam.setMatrixAt(cBeam++, _dummy.matrix);
            }
          } else if (litMode && kind === "tail" && cLamp < krlInst.cabLamp.instanceMatrix.count) {
            // Rotate tail lamp 180 deg around Y so bulbs sit on rear end (-Z)
            _dummy.position.set(smp.pos.x, 0.28, smp.pos.z);
            _dummy.scale.set(1, 1, 1);
            _dummy.lookAt(smp.pos.x - (smpFront.pos.x - smp.pos.x), 0.28, smp.pos.z - (smpFront.pos.z - smp.pos.z));
            _dummy.updateMatrix();
            krlInst.cabLamp.setMatrixAt(cLamp, _dummy.matrix);
            krlInst.cabLamp.setColorAt(cLamp, krlTailCol);
            cLamp++;
          }
        }
      }
      for (const k of ["lead", "panto", "mid", "tail"]) {
        krlInst[k].count = counts[k];
        krlInst[k].instanceMatrix.needsUpdate = true;
      }
      krlInst.cabinGlow.count = cGlow;
      krlInst.cabinGlow.instanceMatrix.needsUpdate = true;
      krlInst.cabLamp.count = cLamp;
      krlInst.cabLamp.instanceMatrix.needsUpdate = true;
      if (krlInst.cabLamp.instanceColor) krlInst.cabLamp.instanceColor.needsUpdate = true;
      krlInst.trackBeam.count = cBeam;
      krlInst.trackBeam.instanceMatrix.needsUpdate = true;
      state.krlNightLitCount = cGlow;
    }

    /* ----------------------------------------------------------------------
       TASK 4 & 6: Ultra-Fast Single-Pass InstancedMesh Upload (Vehicles + Lights)
       ---------------------------------------------------------------------- */
    function syncVehicleInstances(cfg) {
      updateKrlTrains(0, cfg);
      const isNight = cfg.lighting === "night";
      const isSunset = cfg.lighting === "sunset";
      const beamsOn = isNight || isSunset;
      const blinkOn = Math.floor(state.simTime * 3.6) % 2 === 0; // ~1.8 Hz turn/hazard blink!

      // Tune light opacities cleanly per lighting mode (Balanced Visibility)
      m.headBeamMat.opacity = isNight ? 0.58 : isSunset ? 0.26 : 0.0;
      m.tailGlowMat.opacity = isNight ? 0.72 : isSunset ? 0.42 : 0.28;
      m.turnHaloMat.opacity = isNight ? 0.98 : 0.88;

      let cSm = 0, cMp = 0, cAu = 0, cBus = 0, cKb = 0;
      let cHead = 0, cBrake = 0, cTurn = 0, cBeam = 0, cTailGlow = 0;
      let brakeCount = 0, turnActiveCount = 0, hazardActiveCount = 0;

      for (let i = 0; i < state.vehicles.length; i++) {
        const v = state.vehicles[i];
        if (!v.visible) continue;
        const pos = v._pos;
        const dir = v._dir;

        // Compute vehicle orientation quaternion matching mesh.lookAt(pos + dir) (+Z forward, zero alloc!)
        _vForward.set(dir.x, dir.y, dir.z).normalize();
        _lookMtx.lookAt(_vForward, _originVec, _upVec);
        _qBase.setFromRotationMatrix(_lookMtx);

        // Horizontal right vector (for left/right lamp offsets; +X local is left in Three.js lookAt +Z!)
        const hLen = Math.hypot(dir.x, dir.z) || 1;
        const fwdX = dir.x / hLen;
        const fwdZ = dir.z / hLen;
        // In Three.js when +Z = forward, local +X = (-fwdZ, 0, fwdX) [vehicle LEFT in driver view!]
        const leftX = fwdZ;
        const leftZ = -fwdX;
        const yawY = Math.atan2(fwdX, fwdZ);

        // 1. Body Instance
        _dummy.position.copy(pos);
        _dummy.quaternion.copy(_qBase);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();

        if (v.type === "sm") {
          if (cSm < MAX_VEH_INST) {
            inst.smBody.setMatrixAt(cSm, _dummy.matrix);
            inst.smBody.setColorAt(cSm, m.smPalette[v.colorIdx % m.smPalette.length]);
            inst.smTrim.setMatrixAt(cSm, _dummy.matrix);
            cSm++;
          }
        } else if (v.type === "mp") {
          if (cMp < MAX_VEH_INST) {
            inst.mpBody.setMatrixAt(cMp, _dummy.matrix);
            inst.mpBody.setColorAt(cMp, m.mpPalette[v.colorIdx % m.mpPalette.length]);
            inst.mpTrim.setMatrixAt(cMp, _dummy.matrix);
            cMp++;
          }
        } else if (v.type === "au") {
          if (cAu < MAX_VEH_INST) {
            inst.auFull.setMatrixAt(cAu, _dummy.matrix);
            cAu++;
          }
        } else if (v.type === "bus") {
          if (cBus < 64) {
            inst.busFull.setMatrixAt(cBus, _dummy.matrix);
            cBus++;
          }
        } else if (v.type === "kb") {
          if (cKb < 96) {
            inst.kbFull.setMatrixAt(cKb, _dummy.matrix);
            cKb++;
          }
        }

        const dims = VEH_DIMS[v.type] || VEH_DIMS.mp;
        const halfL = dims.length * 0.495;
        const ly = dims.ly;
        const isSm = v.type === "sm";

        // 2. Headlight Bulbs (1 for SM, 2 for 4-wheelers)
        if (cHead + 2 < MAX_LIGHT_INST) {
          if (isSm) {
            _dummy.position.set(pos.x + fwdX * 0.74, pos.y + 0.84, pos.z + fwdZ * 0.74);
            _dummy.quaternion.copy(_qBase);
            _dummy.scale.set(0.65, 0.9, 1);
            _dummy.updateMatrix();
            inst.headBulbs.setMatrixAt(cHead++, _dummy.matrix);
          } else {
            const hx = dims.width * 0.33;
            for (const sgn of [-1, 1]) {
              _dummy.position.set(pos.x + fwdX * halfL + leftX * (hx * sgn), pos.y + ly, pos.z + fwdZ * halfL + leftZ * (hx * sgn));
              _dummy.quaternion.copy(_qBase);
              _dummy.scale.set(1, 1, 1);
              _dummy.updateMatrix();
              inst.headBulbs.setMatrixAt(cHead++, _dummy.matrix);
            }
          }
        }

        // 3. Brake / Taillight Bulbs + Red Rear Glow Halo
        if (v.braking) brakeCount++;
        const bCol = v.braking ? brakeColOn : beamsOn ? brakeColNight : brakeColOff;
        if (cBrake + 2 < MAX_LIGHT_INST) {
          if (isSm) {
            _dummy.position.set(pos.x - fwdX * 0.78, pos.y + 0.66, pos.z - fwdZ * 0.78);
            _dummy.quaternion.copy(_qBase);
            _dummy.scale.set(0.62, 0.9, 1);
            _dummy.updateMatrix();
            inst.brakeBulbs.setMatrixAt(cBrake, _dummy.matrix);
            inst.brakeBulbs.setColorAt(cBrake, bCol);
            cBrake++;
          } else {
            const hx = dims.width * 0.33;
            for (const sgn of [-1, 1]) {
              _dummy.position.set(pos.x - fwdX * halfL + leftX * (hx * sgn), pos.y + ly + 0.04, pos.z - fwdZ * halfL + leftZ * (hx * sgn));
              _dummy.quaternion.copy(_qBase);
              _dummy.scale.set(1.08, 1.08, 1);
              _dummy.updateMatrix();
              inst.brakeBulbs.setMatrixAt(cBrake, _dummy.matrix);
              inst.brakeBulbs.setColorAt(cBrake, bCol);
              cBrake++;
            }
          }
        }

        // 4. Night / Sunset Headlight Ground Beams (Additive Cone on Asphalt!)
        if (beamsOn && cBeam < MAX_VEH_INST) {
          const beamOffset = halfL + dims.beamL * 0.48;
          _dummy.position.set(pos.x + fwdX * beamOffset, pos.y + 0.14, pos.z + fwdZ * beamOffset);
          _dummy.rotation.set(0, yawY, 0);
          _dummy.scale.set(dims.beamW, 1, dims.beamL);
          _dummy.updateMatrix();
          inst.headBeams.setMatrixAt(cBeam++, _dummy.matrix);
        }

        // 5. Taillight / Brake Ground Glow (always visible when braking at night/sunset, subtle when braking by day)
        if ((v.braking || isNight) && cTailGlow < MAX_VEH_INST) {
          const gScale = v.braking ? (isSm ? 2.1 : 3.6) : (isSm ? 1.2 : 2.2);
          _dummy.position.set(pos.x - fwdX * (halfL + 0.75), pos.y + 0.15, pos.z - fwdZ * (halfL + 0.75));
          _dummy.rotation.set(0, yawY, 0);
          _dummy.scale.set(gScale, 1, gScale * 1.15);
          _dummy.updateMatrix();
          inst.tailGlows.setMatrixAt(cTailGlow++, _dummy.matrix);
        }

        // 6. Dynamic Turn Signals & Heavy-Vehicle Dual Hazard Lights (Blinking ~1.8 Hz, Balanced Visibility!)
        if (v.hazard) hazardActiveCount++;
        else if (v.turnSignal) turnActiveCount++;

        if (blinkOn && (v.hazard || v.turnSignal) && cTurn + 4 < MAX_LIGHT_INST) {
          const sides = v.hazard ? [1, -1] : v.turnSignal === "left" ? [1] : [-1];
          const hx = isSm ? 0.34 : dims.width * 0.48;
          const hz = isSm ? 0.56 : dims.length * 0.47;
          const haloScale = v.hazard ? 1.55 : isSm ? 0.85 : 1.18;
          for (const sgn of sides) {
            for (const fSign of [1, -1]) {
              _dummy.position.set(
                pos.x + fwdX * (hz * fSign) + leftX * (hx * sgn),
                pos.y + ly + 0.14,
                pos.z + fwdZ * (hz * fSign) + leftZ * (hx * sgn)
              );
              _dummy.rotation.set(0, 0, 0);
              _dummy.scale.set(haloScale, haloScale, haloScale);
              _dummy.updateMatrix();
              inst.turnHalos.setMatrixAt(cTurn++, _dummy.matrix);
            }
          }
        }
      }

      inst.smBody.count = cSm; inst.smBody.instanceMatrix.needsUpdate = true; if (inst.smBody.instanceColor) inst.smBody.instanceColor.needsUpdate = true;
      inst.smTrim.count = cSm; inst.smTrim.instanceMatrix.needsUpdate = true;
      inst.mpBody.count = cMp; inst.mpBody.instanceMatrix.needsUpdate = true; if (inst.mpBody.instanceColor) inst.mpBody.instanceColor.needsUpdate = true;
      inst.mpTrim.count = cMp; inst.mpTrim.instanceMatrix.needsUpdate = true;
      inst.auFull.count = cAu; inst.auFull.instanceMatrix.needsUpdate = true;
      inst.busFull.count = cBus; inst.busFull.instanceMatrix.needsUpdate = true;
      inst.kbFull.count = cKb; inst.kbFull.instanceMatrix.needsUpdate = true;
      inst.headBulbs.count = cHead; inst.headBulbs.instanceMatrix.needsUpdate = true;
      inst.brakeBulbs.count = cBrake; inst.brakeBulbs.instanceMatrix.needsUpdate = true; if (inst.brakeBulbs.instanceColor) inst.brakeBulbs.instanceColor.needsUpdate = true;
      inst.turnHalos.count = cTurn; inst.turnHalos.instanceMatrix.needsUpdate = true;
      inst.headBeams.count = cBeam; inst.headBeams.instanceMatrix.needsUpdate = true;
      inst.tailGlows.count = cTailGlow; inst.tailGlows.instanceMatrix.needsUpdate = true;

      state.lightMetrics.headlightBeams = cBeam;
      state.lightMetrics.brakeCount = brakeCount;
      state.lightMetrics.turnActiveCount = turnActiveCount;
      state.lightMetrics.hazardActiveCount = hazardActiveCount;
    }

    function step(dt, cfg, wRefs, skipRenderSync = false) {
      state.simTime += dt;
      if (cfg.period === "cycle24") {
        state.dynamicHour = (state.dynamicHour + dt / 20.0) % 24.0;
      }

      spawnVehicles(cfg);
      updatePedestrians(dt, cfg);
      updateKrlTrains(dt, cfg);

      const juncXY = wRefs.juncXY || [8.5, -6.0];
      const mergeXY = wRefs.mergeXY || [109.83, 178.96];
      const frictionFactor = cfg.frictionPct / 100.0;
      const hasLayby = cfg.scenario === "alt2" || cfg.scenario === "alt3" || cfg.scenario === "alt4";
      const hasZipperMerge = cfg.scenario === "alt2" || cfg.scenario === "alt3" || cfg.scenario === "alt4";
      const intensity = getDemandIntensity(cfg);
      const overloadPenalty = intensity > 1.05 ? Math.max(0.68, 1.0 - (intensity - 1.05) * 0.34) : Math.min(1.12, 1.0 + (1.0 - intensity) * 0.14);
      const capacityBonus = (cfg.scenario === "alt4" ? 1.24 : cfg.scenario === "alt3" ? 1.18 : cfg.scenario === "alt2" ? 1.14 : cfg.scenario === "alt1" ? 0.96 : 0.80) * overloadPenalty;

      // Pre-compute signal states ONCE per substep (5 lookups instead of 1,500!)
      const sigCache = {
        north: getSignalState(state.simTime, cfg, "north"),
        southStraight: getSignalState(state.simTime, cfg, "southStraight"),
        southRight: getSignalState(state.simTime, cfg, "southRight"),
        east: getSignalState(state.simTime, cfg, "east"),
        midblock: getSignalState(state.simTime, cfg, "midblock"),
      };

      // Pre-cache positions, active junction box occupancy, and O(N) grouping by route AND mergeLaneKey!
      const activeInJuncBox = { north: false, southStraight: false, southRight: false, east: false };
      const byRoute = {};
      const byMergeKey = {};
      let mergeBusyCount = 0;

      for (let i = 0; i < state.vehicles.length; i++) {
        const v = state.vehicles[i];
        sampleRouteInto(v.route.poly, v.s, v.lateralOffset, v._pos, v._dir);
        if (v.route.juncBox && v.s >= v.route.juncBox[0] && v.s <= v.route.juncBox[1]) {
          if (v.route.phaseGroup && v.route.phaseGroup in activeInJuncBox) {
            activeInJuncBox[v.route.phaseGroup] = true;
          }
        }
        if (v.route.mergeS !== null && Math.abs(v.s - v.route.mergeS) < 26) mergeBusyCount++;

        const rid = v.route.id;
        if (!byRoute[rid]) byRoute[rid] = [];
        byRoute[rid].push(v);

        const mk = v.route.mergeLaneKey;
        if (mk) {
          if (!byMergeKey[mk]) byMergeKey[mk] = [];
          byMergeKey[mk].push(v);
        }
      }
      for (const rid in byRoute) byRoute[rid].sort((a, b) => b.s - a.s);

      // Collect currently crossing pedestrians ONCE per substep (usually 0..6)
      const activePeds = [];
      for (let i = 0; i < state.pedestrians.length; i++) {
        if (state.pedestrians[i].onAsphalt) activePeds.push(state.pedestrians[i]);
      }

      function phasesConflict(pgA, pgB) {
        if (!pgA || !pgB || pgA === pgB) return false;
        if ((pgA === "north" && pgB === "southStraight") || (pgA === "southStraight" && pgB === "north")) return false;
        if ((pgA === "southStraight" && pgB === "southRight") || (pgA === "southRight" && pgB === "southStraight")) return false;
        return true;
      }

      const toRemove = [];
      let speedSum = 0;
      let simpQ = 0;
      let mergeQ = 0;

      for (const rid in byRoute) {
        const list = byRoute[rid];
        for (let i = 0; i < list.length; i++) {
          const v = list[i];
          const lead = i > 0 ? list[i - 1] : null;
          const isHeavy = v.type === "bus" || v.type === "kb";

          // 1. Side friction pause (Angkot ngetem / Bus berhenti di teluk halte)
          const inJunc = v.route.juncBox && v.s >= v.route.juncBox[0] - 8 && v.s <= v.route.juncBox[1] + 6;
          if (!inJunc && !v.pausedDone && v.route.frictionZone && v.s > v.route.frictionZone[0] && v.s < v.route.frictionZone[1]) {
            const prob = v.type === "bus" ? 0.55 : (v.type === "au" && !hasLayby ? 0.35 : 0.03) * frictionFactor;
            if (Math.random() < prob * dt * 0.32) {
              v.pauseTimer = v.type === "bus" ? 3.2 + Math.random() * 2.5 : v.type === "au" && !hasLayby ? 2.4 + Math.random() * 2.4 : 1.0 + Math.random() * 1.2;
              v.pausedDone = true;
            }
          }

          let targetLat = v.baseLat;
          let nearStopOrConflict = false;
          if (v.pauseTimer > 0) {
            targetLat = 0.72;
            v.pauseTimer -= dt;
            const prevV = v.v;
            v.v = Math.max(0, v.v - 5.0 * dt);
            v.acc = (v.v - prevV) / Math.max(0.01, dt);
            v.waitTime += dt;
            v.braking = true;
          } else {
            let gap = 999;
            let dv = 0;

            // Active RHK Motor Behavior
            let effectiveLead = lead;
            if (v.type === "sm" && lead && lead.type !== "sm" && v.route.stops.length > 0) {
              const st0 = v.route.stops[0];
              if (st0.sSm > st0.s + 1.5 && lead.v < 0.8 && lead.s <= st0.s + 0.5 && v.s > st0.s - 28.0) {
                const sig0 = sigCache[st0.leg] || getSignalState(state.simTime, cfg, st0.leg);
                if (sig0.state === "RED") {
                  let nextSmLead = null;
                  for (let j = i - 1; j >= 0; j--) {
                    if (list[j].type === "sm") { nextSmLead = list[j]; break; }
                  }
                  effectiveLead = nextSmLead;
                  targetLat = (v.id % 2 === 0) ? 0.62 : -0.62;
                }
              }
            }

            if (effectiveLead) {
              gap = Math.max(0.25, effectiveLead.s - v.s - (effectiveLead.len * 0.5 + v.len * 0.5));
              dv = v.v - effectiveLead.v;
            }

            // 1B. O(N) DEADLOCK-FREE SINGLE-WINNER CROSS-ROUTE FOLLOWING (Only vehicles in same mergeLaneKey!)
            if (v.route.mergeLaneKey) {
              const bucket = byMergeKey[v.route.mergeLaneKey];
              if (bucket && bucket.length > 1) {
                for (let b = 0; b < bucket.length; b++) {
                  const ov = bucket[b];
                  if (ov === v || ov.route.id === v.route.id) continue;
                  if (Math.abs(ov._pos.y - v._pos.y) > 2.0) continue;
                  const dot = v._dir.x * ov._dir.x + v._dir.z * ov._dir.z;
                  if (dot < 0.86) continue;
                  const dx = ov._pos.x - v._pos.x;
                  const dz = ov._pos.z - v._pos.z;
                  const fwd = dx * v._dir.x + dz * v._dir.z;
                  if (fwd > 22.0) continue;
                  const lat = Math.abs(dx * v._dir.z - dz * v._dir.x);
                  if (lat < 1.85) {
                    const ovHasPriority = fwd > 1.2 || (fwd > -0.35 && ov.id < v.id);
                    if (ovHasPriority) {
                      const crossGap = Math.max(0.25, Math.max(0.4, fwd) - (ov.len * 0.5 + v.len * 0.5));
                      if (crossGap < gap) {
                        gap = crossGap;
                        dv = v.v - ov.v;
                      }
                    }
                  }
                }
              }
            }

            // 2. STRICT 3-LEG APILL COMPLIANCE + ACTIVE RHK + CONFLICT CLEARANCE
            let hardStopAt = null;
            for (let si = 0; si < v.route.stops.length; si++) {
              const st = v.route.stops[si];
              const stopLineS = v.type === "sm" && st.sSm ? st.sSm : st.s;
              const distToLine = stopLineS - (v.s + v.len * 0.5);
              if (distToLine > -0.6 && distToLine < 85) {
                if (distToLine < 38) nearStopOrConflict = true;
                const sig = sigCache[st.leg] || getSignalState(state.simTime, cfg, st.leg);
                let mustStop = sig.state === "RED" || (sig.state === "AMBER" && distToLine > 6.5);

                if (!mustStop && sig.state === "GREEN" && distToLine > 0.0 && distToLine < 14.0) {
                  for (const pg in activeInJuncBox) {
                    if (activeInJuncBox[pg] && phasesConflict(v.route.phaseGroup, pg)) {
                      mustStop = true;
                      break;
                    }
                  }
                  if (!mustStop && lead && lead.v < 0.8 && v.route.juncBox && lead.s >= v.route.juncBox[0] && lead.s <= v.route.juncBox[1] && (lead.s - stopLineS) < v.len + 3.5) {
                    mustStop = true;
                  }
                }

                if (mustStop && distToLine < gap) {
                  gap = Math.max(0.05, distToLine);
                  dv = v.v;
                  hardStopAt = stopLineS - v.len * 0.5;
                }
              }
            }

            // 2B. TWO-WAY PEDESTRIAN SAFETY YIELD (0% Pedestrian-Vehicle Collisions!)
            let pedEmergencyYield = false;
            if (activePeds.length > 0 && v._pos.y < 1.5) {
              for (let pi = 0; pi < activePeds.length; pi++) {
                const ped = activePeds[pi];
                const pdx = ped.mesh.position.x - v._pos.x;
                const pdz = ped.mesh.position.z - v._pos.z;
                const pfwd = pdx * v._dir.x + pdz * v._dir.z;
                if (pfwd > -0.4 && pfwd < 24.0) {
                  const plat = Math.abs(pdx * v._dir.z - pdz * v._dir.x);
                  if (plat < 3.6) {
                    const pGap = Math.max(0.05, pfwd - v.len * 0.5 - 3.0);
                    if (pGap < gap) {
                      gap = pGap;
                      dv = v.v;
                      if (pGap < 5.0) hardStopAt = Math.min(hardStopAt ?? 1e9, v.s + Math.max(0, pGap));
                      if (pGap < 1.4) pedEmergencyYield = true;
                    }
                  }
                }
              }
            }

            // 3. Cooperative Zipper Merge Moderation
            let mergeSlowFactor = 1.0;
            if (v.route.mergeS !== null) {
              const dMerge = v.route.mergeS - v.s;
              if (dMerge > -12 && dMerge < 36) {
                nearStopOrConflict = true;
                if (!hasZipperMerge && mergeBusyCount >= 3) mergeSlowFactor = 0.58;
                else if (hasZipperMerge && mergeBusyCount >= 5) mergeSlowFactor = 0.88;
              }
            }

            // 4. IDM Car-Following
            const s0 = hardStopAt !== null ? 0.45 : 1.65;
            const T = (v.type === "sm" ? 0.92 : 1.08) / capacityBonus;
            const aMax = (v.type === "sm" ? 3.25 : 2.65) * capacityBonus;
            const bComf = 3.2;
            const sStar = s0 + Math.max(0, v.v * T + (v.v * dv) / (2 * Math.sqrt(aMax * bComf)));
            const vDes = v.v0 * mergeSlowFactor * (1.0 - 0.14 * frictionFactor * (hasLayby ? 0.35 : 1.0));
            let acc = aMax * (1 - Math.pow(v.v / Math.max(2.5, vDes), 4) - Math.pow(sStar / Math.max(0.25, gap), 2));

            if (hardStopAt === null && gap > 3.5 && v.v < 2.0 && acc < 1.2) {
              acc = Math.max(acc, 1.8);
            }

            const prevV = v.v;
            v.v = pedEmergencyYield ? 0 : Math.max(0, Math.min(vDes * 1.12, v.v + acc * dt));
            v.acc = (v.v - prevV) / Math.max(0.01, dt);
            let nextS = v.s + v.v * dt;
            if (hardStopAt !== null && v.s <= hardStopAt + 0.45 && nextS > hardStopAt) {
              nextS = hardStopAt;
              v.v = 0;
            }
            v.s = nextS;
            v.braking = v.v < prevV - 0.05 || v.v < 0.85;
          }

          v.lateralOffset += (targetLat - v.lateralOffset) * Math.min(1, dt * 4.5);

          // TASK 4: Dynamic Turn Signals & Heavy-Vehicle Dual Hazard Lights
          const inTurnWin = v.route.turnType && v.route.turnWindow && v.s >= v.route.turnWindow[0] && v.s <= v.route.turnWindow[1];
          const pullingOver = v.pauseTimer > 0 && !isHeavy;
          v.hazard = isHeavy && (
            v.pauseTimer > 0 ||
            v.acc < -1.1 ||
            (v.v < 1.8 && (nearStopOrConflict || inTurnWin))
          );
          v.turnSignal = v.hazard ? null : (inTurnWin ? v.route.turnType : pullingOver ? "left" : null);

          if (v.v < 2.3) {
            v.waitTime += dt;
            if (Math.hypot(v._pos.x - juncXY[0], -v._pos.z - juncXY[1]) < 150) simpQ += v.len + 1.6;
            if (Math.hypot(v._pos.x - mergeXY[0], -v._pos.z - mergeXY[1]) < 85) mergeQ += v.len + 1.6;
          }
          speedSum += v.v;

          if (v.s >= v.route.poly.totalLen) {
            toRemove.push(v);
            state.throughputCount++;
            state.totalDelayAccum += v.waitTime;
            state.passedCount++;
            if (v.route.stops && v.route.stops.some((st) => st.leg !== "midblock")) {
              const geomDelay = v.route.turnType ? 6.8 : 4.6;
              state.simpangDelayAccum += v.waitTime + geomDelay;
              state.simpangPassedCount++;
            }
          } else {
            sampleRouteInto(v.route.poly, v.s, v.lateralOffset, v._pos, v._dir);
            if (v.route.tunnelHideRange) {
              const vis = v.s < v.route.tunnelHideRange[0] || v.s > v.route.tunnelHideRange[1];
              v.visible = vis;
              v.mesh.visible = vis;
            } else {
              v.visible = true;
              v.mesh.visible = true;
            }
          }
        }
      }

      if (toRemove.length > 0) {
        const remSet = new Set(toRemove);
        if (state.followVehicle && remSet.has(state.followVehicle)) state.followVehicle = null;
        state.vehicles = state.vehicles.filter((v) => !remSet.has(v));
      }

      if (!skipRenderSync) {
        syncVehicleInstances(cfg);
      }

      if (cfg.showHeatmap && wRefs.heatmapGroup?.userData?.hmSimp) {
        wRefs.heatmapGroup.userData.hmSimp.material.opacity = Math.min(0.65, 0.14 + simpQ / 190);
        wRefs.heatmapGroup.userData.hmMerge.material.opacity = Math.min(0.65, 0.12 + mergeQ / 120);
      }

      let activeSigWait = 0, activeSigCount = 0;
      const classCounts = { sm: 0, mp: 0, au: 0, kb: 0, bus: 0 };
      for (let i = 0; i < state.vehicles.length; i++) {
        const v = state.vehicles[i];
        if (v.type in classCounts) classCounts[v.type]++;
        if (v.route.stops && v.route.stops.some((st) => st.leg !== "midblock") && v.waitTime > 0.5) {
          activeSigWait += v.waitTime + (v.route.turnType ? 6.8 : 4.6);
          activeSigCount++;
        }
      }
      const delayDenom = state.simpangPassedCount + activeSigCount * 0.45;
      const delayNumer = state.simpangDelayAccum + activeSigWait * 0.45;
      const avgDelayS = delayDenom > 0 ? delayNumer / delayDenom : (cfg.scenario === "alt4" ? 16.3 : 24.0);

      return {
        active: state.vehicles.length,
        avgSpeedKmh: state.vehicles.length ? (speedSum / state.vehicles.length) * 3.6 : 0,
        avgDelayS,
        simpangQueueM: Math.min(340, simpQ * 0.42),
        mergeQueueM: Math.min(180, mergeQ * 0.5),
        classCounts,
      };
    }

    return {
      state,
      routes,
      reset,
      reseedForContext,
      step,
      syncVehicleInstances,
      getSignalState: (cfg, leg) => getSignalState(state.simTime, cfg, leg),
      computePhaseDurations,
    };
  }

  window.SIM3D.Engine = {
    createEngine,
    computePhaseDurations,
    getSignalState,
  };
})();
