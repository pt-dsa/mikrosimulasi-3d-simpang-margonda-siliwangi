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

  /* ------------------------------------------------------------------------
     Procedural Contoured Vehicle Builder Helpers (Low-Poly Extrude + Alloy Wheels)
     ------------------------------------------------------------------------ */
  function makeSideProfileGeo(pts2D, width, bevel = 0.035) {
    const shape = new THREE.Shape();
    for (let i = 0; i < pts2D.length; i++) {
      const [z, y] = pts2D[i];
      if (i === 0) shape.moveTo(z, y);
      else shape.lineTo(z, y);
    }
    shape.closePath();
    const coreW = Math.max(0.06, width - bevel * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: coreW,
      bevelEnabled: bevel > 0.005,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 2,
      steps: 1,
    });
    geo.translate(0, 0, -coreW * 0.5);
    // Rotate -90deg around Y so Shape.x -> +Z (vehicle forward) and Shape.y -> +Y (up)
    geo.rotateY(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  function makeWheelParts(radius, tireW, hx, zs, yCenter, rimColor = 0xcbd5e1) {
    const tireGeo = new THREE.CylinderGeometry(radius, radius, tireW, 12);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, tireW + 0.018, 10);
    rimGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, tireW + 0.03, 8);
    hubGeo.rotateZ(Math.PI / 2);
    const arr = [];
    for (const sx of [-hx, hx]) {
      for (const sz of zs) {
        arr.push({ geo: tireGeo, x: sx, y: yCenter, z: sz, color: 0x111827 });
        arr.push({ geo: rimGeo, x: sx, y: yCenter, z: sz, color: rimColor });
        arr.push({ geo: hubGeo, x: sx, y: yCenter, z: sz, color: 0x334155 });
      }
    }
    return arr;
  }

  function makeMotoWheelParts(radius, tireW, zs, yCenter, rimColor = 0x334155) {
    const tireGeo = new THREE.CylinderGeometry(radius, radius, tireW, 12);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, tireW + 0.015, 10);
    rimGeo.rotateZ(Math.PI / 2);
    const arr = [];
    for (const sz of zs) {
      arr.push({ geo: tireGeo, x: 0, y: yCenter, z: sz, color: 0x111827 });
      arr.push({ geo: rimGeo, x: 0, y: yCenter, z: sz, color: rimColor });
    }
    return arr;
  }

  function makeRiderParts(seatY, leanFwd, jacketColor, helmetColor, handleZ, handleY) {
    const torsoGeo = new THREE.BoxGeometry(0.38, 0.48, 0.24);
    const armGeo = new THREE.BoxGeometry(0.10, 0.36, 0.10);
    const legGeo = new THREE.BoxGeometry(0.13, 0.38, 0.14);
    const headGeo = new THREE.SphereGeometry(0.175, 9, 7);
    const visorGeo = new THREE.BoxGeometry(0.24, 0.10, 0.10);
    const torsoY = seatY + 0.32;
    const torsoZ = -0.14;
    const headY = torsoY + 0.35;
    const headZ = torsoZ + Math.sin(leanFwd) * 0.26;
    return [
      // Pelvis & Torso
      { geo: new THREE.BoxGeometry(0.32, 0.16, 0.24), x: 0, y: seatY + 0.08, z: -0.18, color: 0x1e293b },
      { geo: torsoGeo, x: 0, y: torsoY, z: torsoZ, rx: leanFwd, color: jacketColor },
      // Arms reaching handlebar grips
      { geo: armGeo, x: -0.22, y: (torsoY + 0.14 + handleY) * 0.5, z: (torsoZ + handleZ) * 0.5, rx: 0.95, ry: -0.12, color: jacketColor },
      { geo: armGeo, x: 0.22, y: (torsoY + 0.14 + handleY) * 0.5, z: (torsoZ + handleZ) * 0.5, rx: 0.95, ry: 0.12, color: jacketColor },
      // Legs resting on floorboard/pegs
      { geo: legGeo, x: -0.15, y: seatY - 0.16, z: 0.04, rx: -0.45, color: 0x1e293b },
      { geo: legGeo, x: 0.15, y: seatY - 0.16, z: 0.04, rx: -0.45, color: 0x1e293b },
      // Helmet + dark tinted visor
      { geo: headGeo, x: 0, y: headY, z: headZ, color: helmetColor },
      { geo: visorGeo, x: 0, y: headY + 0.01, z: headZ + 0.14, color: 0x0f172a },
    ];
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

    // Realistic Indonesian Color Palettes (per-instance tinted!)
    m.mpPalette = [0xf8fafc, 0xcfd8e3, 0x4b5563, 0x1e293b, 0x881337, 0x1e3a8a, 0x7c5c43].map((h) => new THREE.Color(h));
    m.smPalette = [0x1f2937, 0xdc2626, 0xf8fafc, 0x1d4ed8, 0x0f766e, 0xe7d8c9].map((h) => new THREE.Color(h));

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

    // ------------------------------------------------------------------------
    // 1. SEPEDA MOTOR (4 Varian Khas Indonesia: BeAT/Vario, NMAX/PCX, Scoopy/Fazzio, Supra/Gear)
    // ------------------------------------------------------------------------
    const barGeo = new THREE.BoxGeometry(0.60, 0.05, 0.06);
    const mirrorStemGeo = new THREE.BoxGeometry(0.11, 0.08, 0.04);
    const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.62, 8);
    exhaustGeo.rotateX(Math.PI / 2);

    // 1A. sm_compact (Honda BeAT / Vario - lincah meruncing)
    g.smCompactBody = mergeColoredParts([
      { geo: makeSideProfileGeo([[0.64, 0.38], [0.56, 0.92], [0.36, 0.96], [0.28, 0.36], [-0.66, 0.56], [-0.82, 0.74], [-0.42, 0.78], [0.22, 0.34]], 0.40, 0.025), color: 0xffffff },
      { geo: new THREE.BoxGeometry(0.32, 0.14, 0.38), y: 0.96, z: 0.42, rx: -0.22, color: 0xffffff },
    ]);
    g.smCompactTrim = mergeColoredParts([
      { geo: new THREE.BoxGeometry(0.32, 0.09, 0.64), y: 0.76, z: -0.22, color: 0x1e293b }, // Saddle
      { geo: new THREE.BoxGeometry(0.34, 0.05, 0.46), y: 0.33, z: 0.02, color: 0x1e293b }, // Floorboard
      { geo: barGeo, y: 1.01, z: 0.38, color: 0x111827 },
      { geo: mirrorStemGeo, x: -0.24, y: 1.12, z: 0.38, color: 0x1e293b },
      { geo: mirrorStemGeo, x: 0.24, y: 1.12, z: 0.38, color: 0x1e293b },
      { geo: exhaustGeo, x: -0.22, y: 0.30, z: -0.38, color: 0x334155 },
      ...makeMotoWheelParts(0.22, 0.11, [-0.62, 0.62], 0.22, 0x475569),
      ...makeRiderParts(0.76, 0.16, 0x16a34a, 0x111827, 0.38, 1.01),
    ]);

    // 1B. sm_maxi (Yamaha NMAX / Honda PCX - bongsor + windshield gelap + jok bertingkat)
    g.smMaxiBody = mergeColoredParts([
      { geo: makeSideProfileGeo([[0.76, 0.40], [0.68, 0.98], [0.42, 1.04], [0.26, 0.38], [-0.74, 0.56], [-0.88, 0.78], [-0.46, 0.80], [0.24, 0.36]], 0.52, 0.03), color: 0xffffff },
      { geo: new THREE.BoxGeometry(0.46, 0.16, 0.46), y: 0.76, z: -0.26, color: 0xffffff },
    ]);
    g.smMaxiTrim = mergeColoredParts([
      { geo: new THREE.BoxGeometry(0.36, 0.34, 0.06), y: 1.16, z: 0.54, rx: -0.42, color: 0x0f172a }, // Tall smoked windshield
      { geo: new THREE.BoxGeometry(0.38, 0.11, 0.74), y: 0.79, z: -0.24, color: 0x111827 }, // Dual-step saddle
      { geo: new THREE.BoxGeometry(0.44, 0.07, 0.52), y: 0.36, z: 0.04, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(0.68, 0.05, 0.06), y: 1.03, z: 0.38, color: 0x1e293b },
      { geo: mirrorStemGeo, x: -0.28, y: 1.14, z: 0.42, color: 0x1e293b },
      { geo: mirrorStemGeo, x: 0.28, y: 1.14, z: 0.42, color: 0x1e293b },
      { geo: exhaustGeo, x: -0.27, y: 0.32, z: -0.44, color: 0x475569 },
      ...makeMotoWheelParts(0.24, 0.14, [-0.68, 0.68], 0.24, 0xd4af37),
      ...makeRiderParts(0.79, 0.10, 0x1e293b, 0xf8fafc, 0.38, 1.03),
    ]);

    // 1C. sm_retro (Honda Scoopy / Yamaha Fazzio - membulat retro + jok cokelat)
    g.smRetroBody = mergeColoredParts([
      { geo: makeSideProfileGeo([[0.64, 0.42], [0.62, 0.88], [0.40, 0.96], [0.24, 0.38], [-0.66, 0.52], [-0.80, 0.74], [-0.36, 0.76], [0.18, 0.34]], 0.48, 0.04), color: 0xffffff },
    ]);
    g.smRetroTrim = mergeColoredParts([
      { geo: new THREE.BoxGeometry(0.35, 0.10, 0.62), y: 0.76, z: -0.22, color: 0x92400e }, // Retro tan saddle
      { geo: new THREE.CylinderGeometry(0.10, 0.10, 0.10, 10), x: 0, y: 0.80, z: 0.63, rx: Math.PI / 2, color: 0xe2e8f0 }, // Round headlamp bezel
      { geo: barGeo, y: 1.00, z: 0.38, color: 0x94a3b8 },
      { geo: new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), x: -0.25, y: 1.13, z: 0.38, rx: Math.PI / 2, color: 0xcbd5e1 },
      { geo: new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), x: 0.25, y: 1.13, z: 0.38, rx: Math.PI / 2, color: 0xcbd5e1 },
      { geo: exhaustGeo, x: -0.23, y: 0.29, z: -0.38, color: 0x94a3b8 },
      ...makeMotoWheelParts(0.21, 0.12, [-0.62, 0.62], 0.21, 0xe2e8f0),
      ...makeRiderParts(0.76, 0.12, 0x0284c7, 0xe2e8f0, 0.38, 1.00),
    ]);

    // 1D. sm_bebek (Honda Supra X125 / Yamaha Gear - sayap ramping + roda 17")
    g.smBebekBody = mergeColoredParts([
      { geo: makeSideProfileGeo([[0.58, 0.56], [0.46, 0.94], [0.30, 0.92], [0.16, 0.44], [-0.66, 0.60], [-0.82, 0.78], [-0.30, 0.76], [0.22, 0.40]], 0.36, 0.025), color: 0xffffff },
      { geo: new THREE.BoxGeometry(0.42, 0.34, 0.22), y: 0.66, z: 0.30, rx: -0.28, color: 0xffffff }, // Sayap fairing
    ]);
    g.smBebekTrim = mergeColoredParts([
      { geo: new THREE.BoxGeometry(0.28, 0.09, 0.68), y: 0.77, z: -0.22, color: 0x111827 },
      { geo: new THREE.BoxGeometry(0.16, 0.10, 0.30), y: 0.44, z: 0.64, rx: -0.25, color: 0x1e293b }, // Front fender
      { geo: barGeo, y: 1.02, z: 0.38, color: 0x111827 },
      { geo: exhaustGeo, x: -0.20, y: 0.31, z: -0.40, color: 0xcbd5e1 },
      ...makeMotoWheelParts(0.24, 0.09, [-0.64, 0.64], 0.24, 0x94a3b8),
      ...makeRiderParts(0.77, 0.18, 0x334155, 0x1e293b, 0.38, 1.02),
    ]);

    // ------------------------------------------------------------------------
    // 2. MOBIL PRIBADI (4 Varian Indonesia: Avanza/Innova, BYD Atto 3 SUV, BYD Seal Sedan, Alphard)
    // ------------------------------------------------------------------------
    // 2A. mp_mpv (Avanza / Innova - 4.45m)
    g.mpMpvBody = mergeColoredParts([
      { geo: makeSideProfileGeo([[2.18, 0.28], [2.20, 0.72], [1.96, 0.88], [1.22, 1.02], [0.58, 1.62], [-1.72, 1.62], [-2.12, 1.04], [-2.18, 0.32]], 1.68, 0.045), color: 0xffffff },
    ]);
    g.mpMpvTrim = mergeColoredParts([
      { geo: makeSideProfileGeo([[1.12, 1.04], [0.56, 1.56], [-1.62, 1.56], [-2.02, 1.06]], 1.54, 0.02), color: 0x162a45 }, // Side glass greenhouse
      { geo: new THREE.BoxGeometry(1.44, 0.50, 2.38), y: 1.29, z: -0.42, color: 0x162a45 }, // Front/rear windshield tint
      { geo: new THREE.BoxGeometry(1.18, 0.28, 0.08), y: 0.62, z: 2.20, color: 0x1e293b }, // Front grille
      { geo: new THREE.BoxGeometry(1.68, 0.16, 0.14), y: 0.34, z: 2.16, color: 0x0f172a }, // Lower front lip
      { geo: new THREE.BoxGeometry(1.68, 0.16, 0.14), y: 0.36, z: -2.16, color: 0x0f172a }, // Rear bumper
      { geo: new THREE.BoxGeometry(0.18, 0.11, 0.12), x: -0.90, y: 1.06, z: 0.92, color: 0x1e293b }, // Left mirror
      { geo: new THREE.BoxGeometry(0.18, 0.11, 0.12), x: 0.90, y: 1.06, z: 0.92, color: 0x1e293b }, // Right mirror
      { geo: new THREE.BoxGeometry(0.07, 0.05, 1.85), x: -0.58, y: 1.65, z: -0.55, color: 0x334155 }, // Roof rail
      { geo: new THREE.BoxGeometry(0.07, 0.05, 1.85), x: 0.58, y: 1.65, z: -0.55, color: 0x334155 },
      ...makeWheelParts(0.32, 0.20, 0.78, [-1.34, 1.34], 0.32),
    ]);

    // 2B. mp_suv (BYD Atto 3 / SUV Kompak - 4.38m, cladding gelap & garis bahu tegas)
    g.mpSuvBody = mergeColoredParts([
      { geo: makeSideProfileGeo([[2.14, 0.34], [2.16, 0.80], [1.92, 0.98], [1.14, 1.08], [0.46, 1.66], [-1.52, 1.64], [-2.06, 1.08], [-2.14, 0.38]], 1.74, 0.05), color: 0xffffff },
    ]);
    g.mpSuvTrim = mergeColoredParts([
      { geo: makeSideProfileGeo([[1.04, 1.10], [0.46, 1.59], [-1.46, 1.58], [-1.94, 1.12]], 1.58, 0.02), color: 0x0f243d },
      { geo: new THREE.BoxGeometry(1.48, 0.48, 2.15), y: 1.33, z: -0.36, color: 0x0f243d },
      { geo: new THREE.BoxGeometry(1.78, 0.14, 4.24), y: 0.34, z: 0.0, color: 0x1e293b }, // Black lower SUV cladding
      { geo: new THREE.BoxGeometry(1.36, 0.22, 0.10), y: 0.74, z: 2.15, color: 0x94a3b8 }, // EV chrome front bar
      { geo: new THREE.BoxGeometry(1.42, 0.08, 0.26), y: 1.64, z: -1.96, rx: -0.14, color: 0x1e293b }, // Rear spoiler
      { geo: new THREE.BoxGeometry(0.19, 0.11, 0.12), x: -0.94, y: 1.12, z: 0.86, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(0.19, 0.11, 0.12), x: 0.94, y: 1.12, z: 0.86, color: 0x1e293b },
      ...makeWheelParts(0.35, 0.22, 0.80, [-1.32, 1.32], 0.35),
    ]);

    // 2C. mp_sedan (BYD Seal / Sedan EV - 4.68m, siluet fastback rendah aerodinamis)
    g.mpSedanBody = mergeColoredParts([
      { geo: makeSideProfileGeo([[2.30, 0.26], [2.32, 0.56], [1.96, 0.76], [1.14, 0.92], [0.36, 1.42], [-0.94, 1.41], [-1.86, 1.00], [-2.28, 0.88], [-2.32, 0.30]], 1.74, 0.045), color: 0xffffff },
    ]);
    g.mpSedanTrim = mergeColoredParts([
      { geo: makeSideProfileGeo([[1.02, 0.95], [0.36, 1.37], [-0.92, 1.36], [-1.74, 0.98]], 1.56, 0.02), color: 0x0f1f33 },
      { geo: new THREE.BoxGeometry(1.46, 0.42, 2.25), y: 1.16, z: -0.26, color: 0x0f1f33 },
      { geo: new THREE.BoxGeometry(1.76, 0.12, 0.16), y: 0.28, z: 2.26, color: 0x0f172a }, // Aero front splitter
      { geo: new THREE.BoxGeometry(1.74, 0.15, 0.16), y: 0.30, z: -2.26, color: 0x0f172a }, // Rear diffuser
      { geo: new THREE.BoxGeometry(0.18, 0.10, 0.12), x: -0.92, y: 0.96, z: 0.86, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(0.18, 0.10, 0.12), x: 0.92, y: 0.96, z: 0.86, color: 0x1e293b },
      ...makeWheelParts(0.31, 0.21, 0.81, [-1.40, 1.40], 0.31, 0xe2e8f0),
    ]);

    // 2D. mp_boxy (Toyota Alphard / Vellfire - 4.86m, MPV mewah tinggi & gril besar tegas)
    g.mpBoxyBody = mergeColoredParts([
      { geo: makeSideProfileGeo([[2.40, 0.30], [2.42, 0.96], [2.10, 1.10], [1.46, 1.16], [0.92, 1.88], [-2.18, 1.86], [-2.36, 1.12], [-2.40, 0.34]], 1.78, 0.045), color: 0xffffff },
    ]);
    g.mpBoxyTrim = mergeColoredParts([
      { geo: makeSideProfileGeo([[1.36, 1.16], [0.90, 1.80], [-2.10, 1.78], [-2.28, 1.14]], 1.80, 0.015), color: 0x0f1d32 }, // Continuous wrap greenhouse
      { geo: new THREE.BoxGeometry(1.52, 0.62, 2.75), y: 1.48, z: -0.45, color: 0x0f1d32 },
      { geo: new THREE.BoxGeometry(1.36, 0.62, 0.08), y: 0.68, z: 2.42, color: 0x334155 }, // Tall signature grille
      { geo: new THREE.BoxGeometry(1.38, 0.08, 0.10), y: 0.86, z: 2.43, color: 0xcbd5e1 },
      { geo: new THREE.BoxGeometry(1.38, 0.08, 0.10), y: 0.56, z: 2.43, color: 0xcbd5e1 },
      { geo: new THREE.BoxGeometry(0.19, 0.13, 0.13), x: -0.96, y: 1.18, z: 1.12, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(0.19, 0.13, 0.13), x: 0.96, y: 1.18, z: 1.12, color: 0x1e293b },
      ...makeWheelParts(0.34, 0.21, 0.82, [-1.46, 1.46], 0.34, 0xe2e8f0),
    ]);

    // ------------------------------------------------------------------------
    // 3. ANGKOT BIRU DEPOK (Suzuki Carry / Gran Max berkontur + strip kuning ikonik)
    // ------------------------------------------------------------------------
    g.auFull = mergeColoredParts([
      { geo: makeSideProfileGeo([[1.92, 0.28], [1.94, 0.92], [1.66, 1.14], [1.28, 1.82], [-1.72, 1.80], [-1.90, 1.06], [-1.92, 0.32]], 1.52, 0.04), color: 0x0284c7 },
      { geo: makeSideProfileGeo([[1.58, 1.12], [1.26, 1.74], [-1.64, 1.72], [-1.80, 1.12]], 1.54, 0.015), color: 0x1e3a5f }, // Dark windows
      { geo: new THREE.BoxGeometry(1.55, 0.18, 3.68), y: 0.92, z: 0.0, color: 0xfacc15 }, // Yellow Depok stripe
      { geo: new THREE.BoxGeometry(1.24, 0.24, 0.08), y: 0.62, z: 1.94, color: 0x1e293b }, // Front grille
      { geo: new THREE.BoxGeometry(1.54, 0.16, 0.14), y: 0.35, z: 1.91, color: 0x111827 },
      { geo: new THREE.BoxGeometry(0.17, 0.12, 0.11), x: -0.84, y: 1.16, z: 1.38, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(0.17, 0.12, 0.11), x: 0.84, y: 1.16, z: 1.38, color: 0x1e293b },
      ...makeWheelParts(0.29, 0.18, 0.71, [-1.18, 1.24], 0.29, 0x94a3b8),
    ]);

    // ------------------------------------------------------------------------
    // 4. BUS BISKITA TRANS DEPOK (Medium Bus Modern Berkontur + Unit AC Atap)
    // ------------------------------------------------------------------------
    g.busFull = mergeColoredParts([
      { geo: makeSideProfileGeo([[4.04, 0.42], [4.06, 1.38], [3.86, 2.74], [-3.94, 2.74], [-4.04, 1.32], [-4.04, 0.46]], 2.18, 0.05), color: 0xf8fafc },
      { geo: new THREE.BoxGeometry(2.20, 0.88, 8.06), y: 0.88, z: 0.0, color: 0x0284c7 }, // Blue lower skirt
      { geo: new THREE.BoxGeometry(2.22, 0.24, 8.08), y: 1.36, z: 0.0, color: 0xf97316 }, // Orange ribbon stripe
      { geo: makeSideProfileGeo([[3.88, 1.48], [3.74, 2.54], [-3.78, 2.54], [-3.86, 1.48]], 2.21, 0.015), color: 0x0f2942 }, // Flush panoramic glass
      { geo: new THREE.BoxGeometry(1.76, 0.24, 0.10), y: 2.58, z: 3.92, color: 0xf97316 }, // LED destination display
      { geo: new THREE.BoxGeometry(1.56, 0.36, 0.10), y: 0.72, z: 4.06, color: 0x1e293b }, // Front grille
      { geo: new THREE.BoxGeometry(1.34, 0.28, 2.80), y: 2.88, z: 0.20, color: 0xe2e8f0 }, // Sculpted AC roof pod
      { geo: new THREE.BoxGeometry(0.18, 0.26, 0.26), x: -1.16, y: 2.02, z: 3.96, color: 0x1e293b }, // Horn mirror L
      { geo: new THREE.BoxGeometry(0.18, 0.26, 0.26), x: 1.16, y: 2.02, z: 3.96, color: 0x1e293b }, // Horn mirror R
      ...makeWheelParts(0.43, 0.26, 1.02, [-2.55, 2.55], 0.43, 0xcbd5e1),
    ]);

    // ------------------------------------------------------------------------
    // 5. TRUK / KENDARAAN BERAT (2 Varian: Truk Box Colt/Fuso & Truk Bak Muatan)
    // ------------------------------------------------------------------------
    const kbChassisParts = [
      { geo: new THREE.BoxGeometry(1.78, 0.36, 6.70), y: 0.54, z: -0.10, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(2.04, 0.24, 0.20), y: 0.46, z: 3.36, color: 0x0f172a }, // Steel front bumper
      { geo: new THREE.BoxGeometry(1.62, 0.34, 0.08), y: 0.96, z: 3.38, color: 0x1e293b }, // Front radiator grille
      { geo: new THREE.BoxGeometry(0.18, 0.26, 0.16), x: -1.10, y: 1.82, z: 2.98, color: 0x1e293b },
      { geo: new THREE.BoxGeometry(0.18, 0.26, 0.16), x: 1.10, y: 1.82, z: 2.98, color: 0x1e293b },
      ...makeWheelParts(0.42, 0.26, 0.98, [-2.42, -1.48, 2.35], 0.42, 0x94a3b8),
    ];
    // 5A. kb_box (Truk Box Aluminium Colt Diesel / Fuso)
    g.kbBoxFull = mergeColoredParts([
      { geo: makeSideProfileGeo([[3.38, 0.62], [3.38, 1.48], [3.10, 2.42], [1.46, 2.42], [1.42, 0.62]], 2.02, 0.04), color: 0xea580c },
      { geo: new THREE.BoxGeometry(1.88, 0.68, 0.26), y: 1.92, z: 3.08, rx: -0.22, color: 0x0f2942 }, // Angled windshield
      { geo: new THREE.BoxGeometry(2.14, 2.28, 4.78), y: 1.86, z: -1.12, color: 0xe2e8f0 }, // Aluminum cargo box
      { geo: new THREE.BoxGeometry(2.18, 2.28, 0.14), y: 1.86, z: 0.45, color: 0xcbd5e1 }, // Rib 1
      { geo: new THREE.BoxGeometry(2.18, 2.28, 0.14), y: 1.86, z: -1.12, color: 0xcbd5e1 }, // Rib 2
      { geo: new THREE.BoxGeometry(2.18, 2.28, 0.14), y: 1.86, z: -2.68, color: 0xcbd5e1 }, // Rib 3
      ...kbChassisParts,
    ]);
    // 5B. kb_bak (Truk Bak Terbuka + Muatan Terpal)
    g.kbBakFull = mergeColoredParts([
      { geo: makeSideProfileGeo([[3.34, 0.62], [3.34, 1.46], [3.06, 2.38], [1.46, 2.38], [1.42, 0.62]], 2.00, 0.04), color: 0x0369a1 },
      { geo: new THREE.BoxGeometry(1.86, 0.66, 0.26), y: 1.88, z: 3.04, rx: -0.22, color: 0x0f2942 },
      { geo: new THREE.BoxGeometry(2.10, 0.92, 4.65), y: 1.18, z: -1.08, color: 0x78350f }, // Wooden/steel cargo walls
      { geo: new THREE.BoxGeometry(1.94, 0.85, 4.40), y: 1.85, z: -1.08, color: 0x15803d }, // Covered tarpaulin load
      ...kbChassisParts,
    ]);

    // Light primitive geometries (instanced!)
    g.lightBulb = new THREE.BoxGeometry(0.32, 0.14, 0.10);
    g.beamPlane = new THREE.PlaneGeometry(1, 1);
    g.beamPlane.rotateX(-Math.PI / 2);
    g.beamPlane.rotateY(Math.PI);
    g.glowQuad = new THREE.PlaneGeometry(1, 1);
    g.glowQuad.rotateX(-Math.PI / 2);
    g.turnHalo = new THREE.SphereGeometry(0.28, 7, 6);
  }

  const VEH_DIMS = {
    sm: { length: 1.88, width: 0.70, ly: 0.80, beamW: 2.6, beamL: 6.5 },
    mp: { length: 4.50, width: 1.76, ly: 0.62, beamW: 4.7, beamL: 10.8 },
    au: { length: 3.88, width: 1.56, ly: 0.64, beamW: 4.3, beamL: 9.6 },
    kb: { length: 6.88, width: 2.15, ly: 0.84, beamW: 5.8, beamL: 12.8 },
    bus: { length: 8.15, width: 2.24, ly: 0.84, beamW: 6.0, beamL: 13.5 },
  };

  const VARIANT_SPECS = {
    sm: [
      { key: "sm_compact", w: 0.38, length: 1.84, width: 0.68, ly: 0.78, beamW: 2.5, beamL: 6.4 },
      { key: "sm_maxi", w: 0.28, length: 1.96, width: 0.75, ly: 0.84, beamW: 2.8, beamL: 6.8 },
      { key: "sm_retro", w: 0.18, length: 1.86, width: 0.70, ly: 0.80, beamW: 2.6, beamL: 6.4 },
      { key: "sm_bebek", w: 0.16, length: 1.90, width: 0.68, ly: 0.78, beamW: 2.5, beamL: 6.4 },
    ],
    mp: [
      { key: "mp_mpv", w: 0.42, length: 4.45, width: 1.72, ly: 0.62, beamW: 4.6, beamL: 10.5 },
      { key: "mp_suv", w: 0.24, length: 4.38, width: 1.78, ly: 0.68, beamW: 4.7, beamL: 10.6 },
      { key: "mp_sedan", w: 0.18, length: 4.68, width: 1.78, ly: 0.54, beamW: 4.8, beamL: 11.0 },
      { key: "mp_boxy", w: 0.16, length: 4.86, width: 1.82, ly: 0.68, beamW: 4.8, beamL: 11.2 },
    ],
    au: [{ key: "au", w: 1.0, length: 3.88, width: 1.56, ly: 0.64, beamW: 4.3, beamL: 9.6 }],
    bus: [{ key: "bus", w: 1.0, length: 8.15, width: 2.24, ly: 0.84, beamW: 6.0, beamL: 13.5 }],
    kb: [
      { key: "kb_box", w: 0.65, length: 6.95, width: 2.16, ly: 0.84, beamW: 5.8, beamL: 12.8 },
      { key: "kb_bak", w: 0.35, length: 6.75, width: 2.12, ly: 0.84, beamW: 5.6, beamL: 12.4 },
    ],
  };

  function pickVariantSpec(vType) {
    const list = VARIANT_SPECS[vType] || VARIANT_SPECS.mp;
    let r = Math.random();
    for (let i = 0; i < list.length; i++) {
      r -= list[i].w;
      if (r <= 0) return list[i];
    }
    return list[0];
  }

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
      ["UTARA_LURUS_L1", 0.0, 1.5, 0.18, "kartini_sb_l1"],
      ["UTARA_LURUS_L2", -2.65, -1.55, 0.16, "kartini_sb_l2"],
    ]) {
      const poly = buildVariableOffsetPolyline3D(
        utaraLurusBase,
        (s) => latStart + (latEnd - latStart) * smoothStep(s, sbLen - 10, sbLen + 40)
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

    // 1C. UTARA BKi (Jl. Margonda SB outer east lane -> smooth continuous left turn to Jl. Siliwangi EB -> 2/2-TT!)
    const silEBpts = offsetPointsLeft(sliceHelper(h.siliwangiEast, 0, h.siliwangiEast.totalLen, 12), 2.05);
    const silMouthEBStem = sliceHelper(h.siliwangiMouthEB, 2, Math.max(4, h.siliwangiMouthEB.totalLen - 10), 8);
    const utaraBkiPts = [
      ...offsetPointsLeft(sliceHelper(h.margondaSB, 0, h.margondaSB.totalLen - 28, 12), 2.95),
      ...sliceHelper(h.margondaBKi, 10, h.margondaBKi.totalLen, 6),
      ...silMouthEBStem,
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
      ...sliceHelper(h.siliwangiMouthEB, 0, Math.max(4, h.siliwangiMouthEB.totalLen - 10), 8),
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
    const silWBpts = offsetPointsLeft(sliceHelper(h.siliwangiEast, h.siliwangiEast.totalLen, 0, 12), 2.05);
    const silWbLen = h.siliwangiEast.totalLen;
    const timurBkiPts = [
      ...silWBpts,
      pt(46.0, -23.6, 0.08),
      ...sliceHelper(h.siliwangiBKi, 12, Math.max(16, h.siliwangiBKi.totalLen - 4), 5),
      ...offsetPointsLeft(sliceHelper(h.kartiniSB, 32, h.kartiniSB.totalLen, 12), 1.5),
    ];
    const polyTBki = buildVariableOffsetPolyline3D(timurBkiPts, (s) => {
      return 1.70 + (0.20 - 1.70) * smoothStep(s, silWbLen + 25, silWbLen + 82);
    });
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
      ...sliceHelper(h.siliwangiMouthWB, 10, h.siliwangiMouthWB.totalLen, 8),
      ...sliceHelper(h.margondaNB, 6, h.margondaNB.totalLen, 12),
    ];
    const polyTBka = buildVariableOffsetPolyline3D(timurBkaPts, (s, total) => {
      const mApprox = total - (h.margondaNB.totalLen - worldRefs.sMergeOnMargondaNB);
      return -0.55 + (-2.15 - -0.55) * smoothStep(s, mApprox - 125, mApprox - 38);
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
    const pelican = Math.max(0, Math.min(10, Math.round(Number(cfg.pelicanSec ?? 0))));
    const cycleLen = Math.max(70, Math.min(125, Math.round(Number(cfg.cycleLen || 95))));
    const availGreen = Math.max(44, cycleLen - lost - pelican);
    const minGreenOther = 12;
    const minGNorth = 20;
    const maxGNorth = Math.max(minGNorth, availGreen - minGreenOther * 2);
    const gNorth = Math.max(minGNorth, Math.min(maxGNorth, Math.round(Number(cfg.greenNorth || 35))));
    const overlap = Boolean(cfg.overlapEnabled);
    const ssotSig = window.SIM3D.SSOT?.getScenarioSignalDesign?.(cfg.scenario);
    let gSouth;
    let gEast;
    if (
      ssotSig &&
      cycleLen === Number(ssotSig.cycle_s) &&
      gNorth === Number(ssotSig.gNorth) &&
      pelican === Number(ssotSig.pelican) &&
      overlap === Boolean(ssotSig.overlap)
    ) {
      gSouth = Number(ssotSig.gSouth);
      gEast = Number(ssotSig.gEast);
    } else {
      const rem = availGreen - gNorth;
      gSouth = overlap
        ? Math.max(minGreenOther, Math.round(rem * 0.375))
        : Math.max(minGreenOther, Math.round(rem * 0.52));
      gEast = Math.max(minGreenOther, rem - gSouth);
    }
    const gSouthStraight = overlap ? gNorth + amber + allRed + gSouth : gSouth;
    return {
      cycleLen,
      gNorth,
      gSouth,
      gSouthStraight,
      gEast,
      amber,
      allRed,
      lost,
      pelican,
      minGNorth,
      maxGNorth,
      overlap,
    };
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

    // Multi-Variant InstancedMeshes for ALL 12 realistic vehicle types + 5 light InstancedMeshes!
    const inst = {
      sm_compact_body: new THREE.InstancedMesh(g.smCompactBody, m.vehPainted, MAX_VEH_INST),
      sm_compact_trim: new THREE.InstancedMesh(g.smCompactTrim, m.vehTrim, MAX_VEH_INST),
      sm_maxi_body: new THREE.InstancedMesh(g.smMaxiBody, m.vehPainted, MAX_VEH_INST),
      sm_maxi_trim: new THREE.InstancedMesh(g.smMaxiTrim, m.vehTrim, MAX_VEH_INST),
      sm_retro_body: new THREE.InstancedMesh(g.smRetroBody, m.vehPainted, MAX_VEH_INST),
      sm_retro_trim: new THREE.InstancedMesh(g.smRetroTrim, m.vehTrim, MAX_VEH_INST),
      sm_bebek_body: new THREE.InstancedMesh(g.smBebekBody, m.vehPainted, MAX_VEH_INST),
      sm_bebek_trim: new THREE.InstancedMesh(g.smBebekTrim, m.vehTrim, MAX_VEH_INST),
      mp_mpv_body: new THREE.InstancedMesh(g.mpMpvBody, m.vehPainted, MAX_VEH_INST),
      mp_mpv_trim: new THREE.InstancedMesh(g.mpMpvTrim, m.vehTrim, MAX_VEH_INST),
      mp_suv_body: new THREE.InstancedMesh(g.mpSuvBody, m.vehPainted, MAX_VEH_INST),
      mp_suv_trim: new THREE.InstancedMesh(g.mpSuvTrim, m.vehTrim, MAX_VEH_INST),
      mp_sedan_body: new THREE.InstancedMesh(g.mpSedanBody, m.vehPainted, MAX_VEH_INST),
      mp_sedan_trim: new THREE.InstancedMesh(g.mpSedanTrim, m.vehTrim, MAX_VEH_INST),
      mp_boxy_body: new THREE.InstancedMesh(g.mpBoxyBody, m.vehPainted, MAX_VEH_INST),
      mp_boxy_trim: new THREE.InstancedMesh(g.mpBoxyTrim, m.vehTrim, MAX_VEH_INST),
      au: new THREE.InstancedMesh(g.auFull, m.vehFixed, MAX_VEH_INST),
      bus: new THREE.InstancedMesh(g.busFull, m.vehFixed, 64),
      kb_box: new THREE.InstancedMesh(g.kbBoxFull, m.vehFixed, 96),
      kb_bak: new THREE.InstancedMesh(g.kbBakFull, m.vehFixed, 96),
      // 5 InstancedMeshes for ALL vehicle lights & night beams -> 5 draw calls total!
      headBulbs: new THREE.InstancedMesh(g.lightBulb, m.headBulbMat, MAX_LIGHT_INST),
      brakeBulbs: new THREE.InstancedMesh(g.lightBulb, m.brakeBulbMat, MAX_LIGHT_INST),
      turnHalos: new THREE.InstancedMesh(g.turnHalo, m.turnHaloMat, MAX_LIGHT_INST),
      headBeams: new THREE.InstancedMesh(g.beamPlane, m.headBeamMat, MAX_VEH_INST),
      tailGlows: new THREE.InstancedMesh(g.glowQuad, m.tailGlowMat, MAX_VEH_INST),
    };
    Object.values(inst).forEach((im) => {
      im.count = 0;
      im.visible = false;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      vehicleGroup.add(im);
    });
    const whiteCol = new THREE.Color(0xffffff);
    const brakeColOn = new THREE.Color(0xff1e1e);
    const brakeColNight = new THREE.Color(0xb91c1c);
    const brakeColOff = new THREE.Color(0x521212);
    for (const k of [
      "sm_compact_body", "sm_maxi_body", "sm_retro_body", "sm_bebek_body",
      "mp_mpv_body", "mp_suv_body", "mp_sedan_body", "mp_boxy_body",
    ]) {
      inst[k].setColorAt(0, whiteCol);
    }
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
      variantCounts: {},
      lightMetrics: {
        headlightBeams: 0,
        brakeCount: 0,
        turnActiveCount: 0,
        hazardActiveCount: 0,
      },
    };

    // Pre-allocated 2D Spatial Hash Grid (cell = 10m, ZERO per-frame GC allocations!)
    const GRID_CELL = 10.0;
    const GRID_MAP = new Map();
    const GRID_POOL = [];
    for (let gi = 0; gi < 512; gi++) GRID_POOL.push([]);
    let gridPoolCursor = 0;

    function resetSpatialGrid() {
      GRID_MAP.clear();
      gridPoolCursor = 0;
    }

    function gridKey(x, z) {
      const cx = Math.floor(x / GRID_CELL) + 256;
      const cz = Math.floor(z / GRID_CELL) + 256;
      return (cx << 10) | (cz & 1023);
    }

    function insertSpatialGrid(v) {
      const k = gridKey(v._pos.x, v._pos.z);
      let arr = GRID_MAP.get(k);
      if (!arr) {
        if (gridPoolCursor < GRID_POOL.length) {
          arr = GRID_POOL[gridPoolCursor++];
          arr.length = 0;
        } else {
          arr = [];
          GRID_POOL.push(arr);
          gridPoolCursor++;
        }
        GRID_MAP.set(k, arr);
      }
      arr.push(v);
    }

    function hasSpawnOverlap(posVec, dirVec, vLen, vWidth, ignoreRouteId) {
      const dl = dirVec ? (Math.hypot(dirVec.x, dirVec.z) || 1) : 1;
      const fx = dirVec ? dirVec.x / dl : 0;
      const fz = dirVec ? dirVec.z / dl : 1;
      const lx = fz, lz = -fx;
      for (let j = 0; j < state.vehicles.length; j++) {
        const ov = state.vehicles[j];
        if (ignoreRouteId && ov.route.id === ignoreRouteId) continue;
        if (Math.abs(ov._pos.y - posVec.y) > 2.0) continue;
        const dx = ov._pos.x - posVec.x;
        const dz = ov._pos.z - posVec.z;
        const maxR = (vLen + ov.len) * 0.5 + 2.2;
        if (dx * dx + dz * dz > maxR * maxR) continue;
        const ol = Math.hypot(ov._dir.x, ov._dir.z) || 1;
        const ofx = ov._dir.x / ol, ofz = ov._dir.z / ol;
        const absDot = Math.abs(fx * ofx + fz * ofz);
        const sinA = Math.sqrt(Math.max(0, 1 - absDot * absDot));
        const ovHalfFwd = ov.len * 0.5 * absDot + ov.width * 0.5 * sinA;
        const ovHalfLat = ov.width * 0.5 * absDot + ov.len * 0.5 * sinA;
        const fwd = Math.abs(dx * fx + dz * fz);
        const lat = Math.abs(dx * lx + dz * lz);
        if (fwd < vLen * 0.5 + ovHalfFwd + 0.65 && lat < vWidth * 0.5 + ovHalfLat + 0.32) {
          return true;
        }
      }
      return false;
    }

    // Reusable scratch objects (ZERO per-frame allocation!)
    const _dummy = new THREE.Object3D();
    const _pedPos = new THREE.Vector3();
    const _pedNextPos = new THREE.Vector3();
    const _spawnPos = new THREE.Vector3();
    const _spawnDir = new THREE.Vector3();
    const _upVec = new THREE.Vector3(0, 1, 0);
    const _originVec = new THREE.Vector3(0, 0, 0);
    const _lookMtx = new THREE.Matrix4();
    const _qBase = new THREE.Quaternion();
    const _vForward = new THREE.Vector3();

    function createVehicleData(route, vType, sStart, vInit) {
      const spec = pickVariantSpec(vType);
      const v0Base = route.group === "underpass"
        ? (vType === "sm" ? 14.8 : 13.4)
        : (vType === "sm" ? 13.6 : vType === "kb" || vType === "bus" ? 10.8 : 12.4);
      const baseLat = vType === "sm" ? (Math.random() < 0.5 ? 0.44 : -0.44) : 0;
      const pos = new THREE.Vector3();
      const dir = new THREE.Vector3(0, 0, 1);
      sampleRouteInto(route.poly, sStart, baseLat, pos, dir);
      const colorIdx = vType === "sm"
        ? Math.floor(Math.random() * m.smPalette.length)
        : Math.floor(Math.random() * m.mpPalette.length);
      const veh = {
        id: state.nextVehId++,
        type: vType,
        variant: spec.key,
        route,
        s: sStart,
        v: Number.isFinite(vInit) ? vInit : v0Base * 0.85,
        v0: v0Base * (0.93 + Math.random() * 0.14),
        acc: 0,
        len: spec.length,
        width: spec.width,
        ly: spec.ly,
        beamW: spec.beamW,
        beamL: spec.beamL,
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
      // Choose scenario-authentic mid-cycle timestamp so Ringkasan bottleneck queues appear immediately!
      state.simTime = cfg.scenario === "alt0" ? 54.0 : cfg.scenario === "alt1" ? 44.0 : 28.0;

      const intensity = getDemandIntensity(cfg);
      const isFlyover = cfg.scenario === "alt4";
      const met = window.SIM3D.SSOT.getScenarioMetricsForYear
        ? window.SIM3D.SSOT.getScenarioMetricsForYear(cfg.scenario, cfg.year, cfg.period, state.dynamicHour, cfg.volScale)
        : { djEff: 0.7 };
      const scDensityBoost = cfg.scenario === "alt0" ? 1.48 : cfg.scenario === "alt1" ? 1.24 : cfg.scenario === "alt2" ? 0.96 : cfg.scenario === "alt3" ? 0.92 : 0.86;
      const congestionMul = Math.max(0.55, Math.min(2.10, (0.62 + (met.djEff || 0.7) * 0.62) * scDensityBoost));
      const maxActive = Math.round(Math.max(48, Math.min(390, 225 * Math.pow(intensity, 0.92) * (cfg.scenario === "alt0" ? 1.18 : 1.0))));
      const routeCapMul = Math.max(0.32, Math.min(1.95, Math.pow(intensity, 0.95) * (cfg.scenario === "alt0" ? 1.20 : 1.0)));

      // Deterministic direct spatial placement along every active route
      for (const route of routes) {
        if (route.onlyMode === "flyover" && !isFlyover) continue;
        if (route.onlyMode === "atgrade" && isFlyover) continue;

        const dynMaxVeh = Math.max(3, Math.round((route.maxVeh || 24) * routeCapMul));
        const targetCount = Math.min(
          dynMaxVeh,
          Math.max(3, Math.round(dynMaxVeh * Math.min(0.95, 0.44 * Math.pow(intensity, 0.65) * congestionMul)))
        );

        const st0 = route.stops.find((st) => st.leg !== "midblock") || null;
        const sig0 = st0 ? getSignalState(state.simTime, cfg, st0.leg) : { state: "GREEN" };
        const isRedNow = st0 && sig0.state === "RED";

        // Build safe candidate positions (skipping conflict juncBox to guarantee 0 collisions & 0 red violations!)
        const placedS = [];
        const baseStep = Math.max(8.5, (route.poly.totalLen - 35) / Math.max(1, targetCount));

        // If leg is currently RED, pack scenario-authentic queue behind its stop line first!
        if (isRedNow && st0) {
          const baseQ = cfg.scenario === "alt0" ? 16 : cfg.scenario === "alt1" ? 11 : cfg.scenario === "alt2" ? 6 : 4;
          const queueCap = cfg.scenario === "alt0" ? 0.85 : 0.62;
          const queueTarget = Math.min(Math.ceil(targetCount * queueCap), Math.max(2, Math.round(baseQ * intensity * Math.min(1.55, congestionMul * 0.85))));
          const qSpacing = cfg.scenario === "alt0" ? 2.2 : 2.9;
          let qCursor = st0.s - 1.0;
          for (let q = 0; q < queueTarget && qCursor > 22; q++) {
            const isRhkHead = q === 0 && st0.sSm > st0.s + 1.5;
            const vType = isRhkHead
              ? "sm"
              : (q === 1 && route.id === "TIMUR_BKA")
                ? "bus"
                : (q === 1 && route.id === "SELATAN_BKA")
                  ? "kb"
                  : pickVehicleType();
            const vDims = VEH_DIMS[vType] || VEH_DIMS.mp;
            const vLen = vDims.length;
            const sPos = isRhkHead ? (st0.sSm - vLen * 0.5 - 0.6) : (qCursor - vLen * 0.5);
            if (sPos <= 16) break;
            const veh = createVehicleData(route, vType, sPos, 0.0);
            const clearSame = placedS.every((ps) => Math.abs(ps - sPos) > (vLen * 0.5 + 2.8));
            if (clearSame && !hasSpawnOverlap(veh._pos, veh._dir, veh.len, veh.width, route.id)) {
              veh.waitTime = (cfg.scenario === "alt0" ? 18.0 : 6.0) + q * (cfg.scenario === "alt0" ? 2.2 : 1.4);
              veh.braking = true;
              state.vehicles.push(veh);
              placedS.push(sPos);
            }
            if (isRhkHead) {
              qCursor = Math.min(st0.s - 1.0, sPos - vLen * 0.5 - qSpacing);
            } else {
              qCursor = sPos - vLen * 0.5 - qSpacing;
            }
          }
        }

        // For Alt 0 / Alt 1, also pack realistic merging congestion upstream of INTERAKSI SPACE!
        if ((cfg.scenario === "alt0" || cfg.scenario === "alt1") && route.mergeS !== null && route.group === "underpass") {
          const mCount = cfg.scenario === "alt0" ? 7 : 4;
          let mCursor = route.mergeS - 12.0;
          for (let mq = 0; mq < mCount && mCursor > 80 && state.vehicles.length < maxActive; mq++) {
            const vType = pickVehicleType();
            const vLen = (VEH_DIMS[vType] || VEH_DIMS.mp).length;
            if (placedS.every((ps) => Math.abs(ps - mCursor) > vLen + 2.8)) {
              const veh = createVehicleData(route, vType, mCursor, cfg.scenario === "alt0" ? 1.8 : 3.2);
              if (!hasSpawnOverlap(veh._pos, veh._dir, veh.len, veh.width, route.id)) {
                veh.waitTime = cfg.scenario === "alt0" ? 10.0 : 4.5;
                veh.braking = cfg.scenario === "alt0";
                state.vehicles.push(veh);
                placedS.push(mCursor);
                mCursor -= vLen + 3.4;
              } else {
                mCursor -= vLen + 3.4;
              }
            }
          }
        }

        // Distribute remaining cruising vehicles cleanly along the full route
        for (let k = 0; k < targetCount && state.vehicles.length < maxActive; k++) {
          const frac = (k + 0.35 + (k % 3) * 0.12) / Math.max(1, targetCount);
          const sPos = 14.0 + frac * (route.poly.totalLen - 32.0);
          // Skip inside junction conflict box or right across a RED stop line
          if (route.juncBox && sPos >= route.juncBox[0] - 5 && sPos <= route.juncBox[1] + 5) continue;
          if (st0 && Math.abs(sPos - st0.s) < 9.5) continue;
          if (placedS.some((ps) => Math.abs(ps - sPos) < Math.min(11.5, baseStep * 0.6))) continue;

          const vType = (k === 1 && route.id === "UTARA_LURUS_L1") || (k === 2 && route.id === "UNDERPASS_L1")
            ? "kb"
            : (k === 1 && route.id === "FLYOVER_SB_L1") || (k === 2 && route.id === "SELATAN_LURUS_L1")
              ? "bus"
              : pickVehicleType();
          const veh = createVehicleData(route, vType, sPos, cfg.scenario === "alt0" ? 5.2 : undefined);
          if (!hasSpawnOverlap(veh._pos, veh._dir, veh.len, veh.width, route.id)) {
            state.vehicles.push(veh);
            placedS.push(sPos);
          }
        }
      }

      // Stage 2: Fast headless physics settle (skip GPU matrix upload until final step!)
      let lastStats = null;
      const steps = cfg.scenario === "alt0" ? Math.min(28, Math.max(16, Number(settleSteps) || 28)) : Math.max(24, Number(settleSteps) || 64);
      const dtSettle = cfg.scenario === "alt0" ? 0.18 : 0.24;
      for (let i = 0; i < steps; i++) {
        lastStats = step(dtSettle, cfg, wRefs, i < steps - 1);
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
      const minSpawnClear = Math.max(7.2, 10.6 - Math.max(0, intensity - 1.0) * 3.2);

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
          const vType = pickVehicleType();
          const vDims = VEH_DIMS[vType] || VEH_DIMS.mp;
          sampleRouteInto(route.poly, 1.0, 0, _spawnPos, _spawnDir);
          let blocked = false;
          for (let j = 0; j < state.vehicles.length; j++) {
            const ov = state.vehicles[j];
            const minClear = Math.max(minSpawnClear, (vDims.length + ov.len) * 0.5 + 2.8);
            if (ov.route.id === route.id && ov.s < minClear + 2.5) { blocked = true; break; }
            if (Math.abs(ov._pos.y - _spawnPos.y) > 2.0) continue;
            const dx = ov._pos.x - _spawnPos.x;
            const dz = ov._pos.z - _spawnPos.z;
            if (dx * dx + dz * dz < minClear * minClear) { blocked = true; break; }
          }
          if (!blocked) {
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
        if (!v.visible || v._pos.y > 1.5) continue;
        const dx = v._pos.x - zm.center.x;
        const dz = v._pos.z - zm.center.z;
        const alongD = Math.abs(dx * zm.along.x + dz * zm.along.z);
        const perpD = Math.abs(dx * zm.dir.x + dz * zm.dir.z);
        const onStripes = perpD < (v.len * 0.5 + 1.2);
        if (alongD < zm.halfWidth + 4.5 && (onStripes || (v.v > 0.8 && perpD < 15.5))) return false;
      }
      return true;
    }

    function wouldPedStepHitVehicle(ped, nextU) {
      _pedNextPos.lerpVectors(ped.zm.pA, ped.zm.pB, nextU);
      _pedNextPos.addScaledVector(ped.zm.dir, ped.laneShift);
      const curX = ped.mesh.position.x, curZ = ped.mesh.position.z;
      for (let i = 0; i < state.vehicles.length; i++) {
        const v = state.vehicles[i];
        if (!v.visible || v._pos.y > 1.5 || v.v <= 0.4) continue;
        const safeR = Math.max(3.6, v.len * 0.5 + 1.5);
        const ndx = _pedNextPos.x - v._pos.x;
        const ndz = _pedNextPos.z - v._pos.z;
        const nDistSq = ndx * ndx + ndz * ndz;
        if (nDistSq < safeR * safeR) {
          const cdx = curX - v._pos.x;
          const cdz = curZ - v._pos.z;
          if (nDistSq <= cdx * cdx + cdz * cdz + 0.05) return true;
        }
      }
      return false;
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
          const nextU = ped.u + ped.dirSign * du;
          if (!wouldPedStepHitVehicle(ped, Math.max(0, Math.min(1, nextU)))) {
            ped.u = nextU;
            ped.walkPhase += dt * 9.5 * briskMul;
          }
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
      const hw = window.SIM3D.HazardWeather;
      const rainImp = hw ? hw.getRainTrafficImpact(cfg.weatherMode || "clear", cfg.scenario) : { mode: "clear" };
      const isHeavyRain = rainImp.mode === "heavy";
      const beamsOn = isNight || isSunset || isHeavyRain;
      const blinkOn = Math.floor(state.simTime * 3.6) % 2 === 0; // ~1.8 Hz turn/hazard blink!

      // Tune light opacities cleanly per lighting & rain visibility mode
      m.headBeamMat.opacity = isNight ? 0.58 : isSunset ? 0.28 : isHeavyRain ? 0.26 : 0.0;
      m.tailGlowMat.opacity = isNight ? 0.72 : isHeavyRain ? 0.52 : isSunset ? 0.42 : 0.28;
      m.turnHaloMat.opacity = isNight ? 0.98 : 0.88;

      const vc = {
        sm_compact: 0, sm_maxi: 0, sm_retro: 0, sm_bebek: 0,
        mp_mpv: 0, mp_suv: 0, mp_sedan: 0, mp_boxy: 0,
        au: 0, bus: 0, kb_box: 0, kb_bak: 0,
      };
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

        // Horizontal vectors (+X local is vehicle LEFT in Three.js lookAt +Z)
        const hLen = Math.hypot(dir.x, dir.z) || 1;
        const fwdX = dir.x / hLen;
        const fwdZ = dir.z / hLen;
        const leftX = fwdZ;
        const leftZ = -fwdX;
        const yawY = Math.atan2(fwdX, fwdZ);

        // 1. Body / Variant Instance
        _dummy.position.copy(pos);
        _dummy.quaternion.copy(_qBase);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();

        const vk = v.variant || v.type;
        if (v.type === "sm" || v.type === "mp") {
          const bMesh = inst[`${vk}_body`];
          const tMesh = inst[`${vk}_trim`];
          const idx = vc[vk] || 0;
          if (bMesh && tMesh && idx < MAX_VEH_INST) {
            bMesh.setMatrixAt(idx, _dummy.matrix);
            const pal = v.type === "sm" ? m.smPalette : m.mpPalette;
            bMesh.setColorAt(idx, pal[v.colorIdx % pal.length]);
            tMesh.setMatrixAt(idx, _dummy.matrix);
            vc[vk] = idx + 1;
          }
        } else if (inst[vk]) {
          const im = inst[vk];
          const maxCap = vk === "bus" ? 64 : vk.startsWith("kb") ? 96 : MAX_VEH_INST;
          const idx = vc[vk] || 0;
          if (idx < maxCap) {
            im.setMatrixAt(idx, _dummy.matrix);
            vc[vk] = idx + 1;
          }
        }

        const halfL = v.len * 0.49;
        const ly = v.ly || 0.66;
        const isSm = v.type === "sm";

        // 2. Headlight Bulbs (1 for SM, 2 for 4-wheelers)
        if (cHead + 2 < MAX_LIGHT_INST) {
          if (isSm) {
            _dummy.position.set(pos.x + fwdX * (halfL * 0.72), pos.y + ly, pos.z + fwdZ * (halfL * 0.72));
            _dummy.quaternion.copy(_qBase);
            _dummy.scale.set(0.60, 0.9, 1);
            _dummy.updateMatrix();
            inst.headBulbs.setMatrixAt(cHead++, _dummy.matrix);
          } else {
            const hx = v.width * 0.34;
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
            _dummy.position.set(pos.x - fwdX * (halfL * 0.86), pos.y + ly - 0.08, pos.z - fwdZ * (halfL * 0.86));
            _dummy.quaternion.copy(_qBase);
            _dummy.scale.set(0.62, 0.9, 1);
            _dummy.updateMatrix();
            inst.brakeBulbs.setMatrixAt(cBrake, _dummy.matrix);
            inst.brakeBulbs.setColorAt(cBrake, bCol);
            cBrake++;
          } else {
            const hx = v.width * 0.34;
            for (const sgn of [-1, 1]) {
              _dummy.position.set(pos.x - fwdX * halfL + leftX * (hx * sgn), pos.y + ly + 0.05, pos.z - fwdZ * halfL + leftZ * (hx * sgn));
              _dummy.quaternion.copy(_qBase);
              _dummy.scale.set(1.08, 1.08, 1);
              _dummy.updateMatrix();
              inst.brakeBulbs.setMatrixAt(cBrake, _dummy.matrix);
              inst.brakeBulbs.setColorAt(cBrake, bCol);
              cBrake++;
            }
          }
        }

        // 4. Night / Sunset Headlight Ground Beams
        if (beamsOn && cBeam < MAX_VEH_INST) {
          const beamOffset = halfL + v.beamL * 0.48;
          _dummy.position.set(pos.x + fwdX * beamOffset, pos.y + 0.14, pos.z + fwdZ * beamOffset);
          _dummy.rotation.set(0, yawY, 0);
          _dummy.scale.set(v.beamW, 1, v.beamL);
          _dummy.updateMatrix();
          inst.headBeams.setMatrixAt(cBeam++, _dummy.matrix);
        }

        // 5. Taillight / Brake Ground Glow
        if ((v.braking || isNight) && cTailGlow < MAX_VEH_INST) {
          const gScale = v.braking ? (isSm ? 2.1 : 3.6) : (isSm ? 1.2 : 2.2);
          _dummy.position.set(pos.x - fwdX * (halfL + 0.75), pos.y + 0.15, pos.z - fwdZ * (halfL + 0.75));
          _dummy.rotation.set(0, yawY, 0);
          _dummy.scale.set(gScale, 1, gScale * 1.15);
          _dummy.updateMatrix();
          inst.tailGlows.setMatrixAt(cTailGlow++, _dummy.matrix);
        }

        // 6. Dynamic Turn Signals & Heavy-Vehicle Dual Hazard Lights
        if (v.hazard) hazardActiveCount++;
        else if (v.turnSignal) turnActiveCount++;

        if (blinkOn && (v.hazard || v.turnSignal) && cTurn + 4 < MAX_LIGHT_INST) {
          const sides = v.hazard ? [1, -1] : v.turnSignal === "left" ? [1] : [-1];
          const hx = isSm ? 0.34 : v.width * 0.48;
          const hz = isSm ? 0.56 : v.len * 0.47;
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

      const uploadInst = (im, count, hasColor = false) => {
        im.count = count;
        im.visible = count > 0;
        if (count > 0) {
          im.instanceMatrix.needsUpdate = true;
          if (hasColor && im.instanceColor) im.instanceColor.needsUpdate = true;
        }
      };

      for (const vk of ["sm_compact", "sm_maxi", "sm_retro", "sm_bebek", "mp_mpv", "mp_suv", "mp_sedan", "mp_boxy"]) {
        uploadInst(inst[`${vk}_body`], vc[vk], true);
        uploadInst(inst[`${vk}_trim`], vc[vk], false);
      }
      uploadInst(inst.au, vc.au, false);
      uploadInst(inst.bus, vc.bus, false);
      uploadInst(inst.kb_box, vc.kb_box, false);
      uploadInst(inst.kb_bak, vc.kb_bak, false);

      uploadInst(inst.headBulbs, cHead, false);
      uploadInst(inst.brakeBulbs, cBrake, true);
      uploadInst(inst.turnHalos, cTurn, false);
      uploadInst(inst.headBeams, cBeam, false);
      uploadInst(inst.tailGlows, cTailGlow, false);

      state.variantCounts = vc;
      state.lightMetrics.headlightBeams = cBeam;
      state.lightMetrics.brakeCount = brakeCount;
      state.lightMetrics.turnActiveCount = turnActiveCount;
      state.lightMetrics.hazardActiveCount = hazardActiveCount;
    }

    function step(dt, cfg, wRefs, skipRenderSync = false) {
      const nSub = dt > 0.085 ? Math.min(8, Math.ceil(dt / 0.08)) : 1;
      const subDt = dt / nSub;
      let res = null;
      for (let s = 0; s < nSub; s++) {
        res = stepSub(subDt, cfg, wRefs, skipRenderSync || s < nSub - 1);
      }
      return res;
    }

    function stepSub(dt, cfg, wRefs, skipRenderSync = false) {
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
      const hw = window.SIM3D.HazardWeather;
      const rainImpact = hw ? hw.getRainTrafficImpact(cfg.weatherMode || "clear", cfg.scenario) : { mode: "clear", speedFactor: 1.0, floodSpeedFactor: 1.0, capacityFactor: 1.0 };
      const overloadPenalty = intensity > 1.05 ? Math.max(0.68, 1.0 - (intensity - 1.05) * 0.34) : Math.min(1.12, 1.0 + (1.0 - intensity) * 0.14);
      const capacityBonus = (cfg.scenario === "alt4" ? 1.24 : cfg.scenario === "alt3" ? 1.18 : cfg.scenario === "alt2" ? 1.15 : cfg.scenario === "alt1" ? 0.90 : 0.74) * overloadPenalty * (rainImpact.capacityFactor || 1.0);

      // Pre-compute signal states ONCE per substep
      const sigCache = {
        north: getSignalState(state.simTime, cfg, "north"),
        southStraight: getSignalState(state.simTime, cfg, "southStraight"),
        southRight: getSignalState(state.simTime, cfg, "southRight"),
        east: getSignalState(state.simTime, cfg, "east"),
        midblock: getSignalState(state.simTime, cfg, "midblock"),
      };

      // Pre-cache positions, spatial hash grid, junction box occupancy, and route grouping
      resetSpatialGrid();
      const activeInJuncBox = { north: false, southStraight: false, southRight: false, east: false };
      const byRoute = {};
      let mergeBusyCount = 0;

      for (let i = 0; i < state.vehicles.length; i++) {
        const v = state.vehicles[i];
        sampleRouteInto(v.route.poly, v.s, v.lateralOffset, v._pos, v._dir);
        insertSpatialGrid(v);
        if (v.route.juncBox && v.s >= v.route.juncBox[0] && v.s <= v.route.juncBox[1]) {
          if (v.route.phaseGroup && v.route.phaseGroup in activeInJuncBox) {
            activeInJuncBox[v.route.phaseGroup] = true;
          }
        }
        if (v.route.mergeS !== null && Math.abs(v.s - v.route.mergeS) < 26) mergeBusyCount++;

        const rid = v.route.id;
        if (!byRoute[rid]) byRoute[rid] = [];
        byRoute[rid].push(v);
      }
      for (const rid in byRoute) byRoute[rid].sort((a, b) => b.s - a.s);

      // Collect currently crossing pedestrians ONCE per substep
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
      let maxApproachQueueM = 0;
      let maxMergeQueueM = 0;
      let qNorthM = 0;
      let qSouthM = 0;
      let qEastM = 0;

      for (const rid in byRoute) {
        const list = byRoute[rid];
        const allowRhkFilter = rid === "UTARA_BKI";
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
            targetLat = (rid === "TIMUR_BKA" || rid === "UTARA_LURUS_L2") ? v.baseLat : 0.45;
            v.pauseTimer -= dt;
            const prevV = v.v;
            v.v = Math.max(0, v.v - 5.0 * dt);
            v.acc = (v.v - prevV) / Math.max(0.01, dt);
            v.waitTime += dt;
            v.braking = true;
          } else {
            let gap = 999;
            let dv = 0;
            let hardStopAt = null;
            let sameLeadClampS = null;
            let crossClampS = null;
            let emergencyYield = false;

            const vHLen = Math.hypot(v._dir.x, v._dir.z) || 1;
            const fwdX = v._dir.x / vHLen;
            const fwdZ = v._dir.z / vHLen;
            const leftX = fwdZ;
            const leftZ = -fwdX;

            // Active RHK Motor Filtering (ONLY on outer east shoulder of UTARA_BKI when 100% clear, never snapping back into cars!)
            let effectiveLead = lead;
            if (allowRhkFilter && v.type === "sm" && v.route.stops.length > 0) {
              const st0 = v.route.stops[0];
              if (v.rhkShoulderLock) {
                if (v.s <= st0.sSm + 4.5) {
                  targetLat = 1.38;
                } else {
                  v.rhkShoulderLock = false;
                }
              } else if (lead && lead.type !== "sm" && (v.id % 2 === 0) && st0.sSm > st0.s + 1.5 && lead.v < 0.8 && lead.s <= st0.s + 0.5 && v.s > st0.s - 26.0) {
                const sig0 = sigCache[st0.leg] || getSignalState(state.simTime, cfg, st0.leg);
                if (sig0.state === "RED") {
                  const candidateLat = 1.38;
                  let sideClear = true;
                  const cx0 = Math.floor(v._pos.x / GRID_CELL) + 256;
                  const cz0 = Math.floor(v._pos.z / GRID_CELL) + 256;
                  const shiftTestX = v._pos.x + leftX * (candidateLat - v.lateralOffset);
                  const shiftTestZ = v._pos.z + leftZ * (candidateLat - v.lateralOffset);
                  for (let ox = -1; ox <= 1 && sideClear; ox++) {
                    for (let oz = -1; oz <= 1 && sideClear; oz++) {
                      const bucket = GRID_MAP.get(((cx0 + ox) << 10) | ((cz0 + oz) & 1023));
                      if (!bucket) continue;
                      for (let b = 0; b < bucket.length; b++) {
                        const ov = bucket[b];
                        if (ov === v || Math.abs(ov._pos.y - v._pos.y) > 2.0) continue;
                        const sdx = ov._pos.x - shiftTestX;
                        const sdz = ov._pos.z - shiftTestZ;
                        const sfwd = sdx * fwdX + sdz * fwdZ;
                        const slat = Math.abs(sdx * leftX + sdz * leftZ);
                        if (sfwd > -3.2 && sfwd < 5.5 && slat < (v.width + ov.width) * 0.5 + 0.40) {
                          sideClear = false;
                          break;
                        }
                      }
                    }
                  }
                  if (sideClear) {
                    v.rhkShoulderLock = true;
                    targetLat = candidateLat;
                  }
                }
              }
              if (v.rhkShoulderLock && lead && Math.abs(v.lateralOffset - lead.lateralOffset) > (v.width + lead.width) * 0.5 + 0.25) {
                let nextSmLead = null;
                for (let j = i - 1; j >= 0; j--) {
                  if (list[j].type === "sm" || Math.abs(v.lateralOffset - list[j].lateralOffset) <= (v.width + list[j].width) * 0.5 + 0.25) {
                    nextSmLead = list[j];
                    break;
                  }
                }
                effectiveLead = nextSmLead;
              }
            }

            if (effectiveLead) {
              const rawSameGap = effectiveLead.s - v.s - (effectiveLead.len * 0.5 + v.len * 0.5);
              gap = Math.max(0.05, rawSameGap);
              dv = v.v - effectiveLead.v;
              sameLeadClampS = effectiveLead.s - (effectiveLead.len * 0.5 + v.len * 0.5 + 0.36);
            }

            // 1B. UNIVERSAL O(N) 2D SPATIAL GRID CROSS-ROUTE FOLLOWING & OBB CONFLICT AVOIDANCE
            const vCx = Math.floor(v._pos.x / GRID_CELL) + 256;
            const vCz = Math.floor(v._pos.z / GRID_CELL) + 256;
            for (let ox = -1; ox <= 1; ox++) {
              for (let oz = -1; oz <= 1; oz++) {
                const bucket = GRID_MAP.get(((vCx + ox) << 10) | ((vCz + oz) & 1023));
                if (!bucket) continue;
                for (let b = 0; b < bucket.length; b++) {
                  const ov = bucket[b];
                  if (ov === v || ov.route.id === rid) continue;
                  if (Math.abs(ov._pos.y - v._pos.y) > 2.0) continue;
                  const dx = ov._pos.x - v._pos.x;
                  const dz = ov._pos.z - v._pos.z;
                  if (dx * dx + dz * dz > 900.0) continue;

                  const fwd = dx * fwdX + dz * fwdZ;
                  if (fwd < -2.2 || fwd > 26.0) continue;
                  const lat = Math.abs(dx * leftX + dz * leftZ);

                  const ovHLen = Math.hypot(ov._dir.x, ov._dir.z) || 1;
                  const ovFwdX = ov._dir.x / ovHLen;
                  const ovFwdZ = ov._dir.z / ovHLen;
                  const dot = fwdX * ovFwdX + fwdZ * ovFwdZ;
                  const absDot = Math.abs(dot);
                  const sinA = Math.sqrt(Math.max(0, 1 - dot * dot));
                  const ovHalfProj = ov.len * 0.5 * absDot + ov.width * 0.5 * sinA;
                  const ovHalfLat = ov.width * 0.5 * absDot + ov.len * 0.5 * sinA;
                  const safeLat = dot >= 0.985
                    ? (v.width + ov.width) * 0.5 + 0.24
                    : v.width * 0.5 + ovHalfLat + 0.36;

                  if (dot >= 0.22) {
                    // Same direction / merging / diverging / turning queue (100% antisymmetric priority)
                    if (lat < safeLat) {
                      const fwdOv = -(dx * ovFwdX + dz * ovFwdZ);
                      const vHalfProjOnOv = v.len * 0.5 * absDot + v.width * 0.5 * sinA;
                      const advOv = (fwd + ovHalfProj) - v.len * 0.5;
                      const advV = (fwdOv + vHalfProjOnOv) - ov.len * 0.5;
                      const ovHasPriority = (advOv > advV + 0.25) || (Math.abs(advOv - advV) <= 0.25 && ov.id < v.id);
                      if (ovHasPriority) {
                        const crossGap = fwd - (v.len * 0.5 + ovHalfProj);
                        const effCrossGap = Math.max(0.05, crossGap);
                        if (effCrossGap < gap) {
                          gap = effCrossGap;
                          dv = v.v - ov.v * Math.max(0, dot);
                        }
                        const clampS = v.s + Math.max(0, crossGap - 0.42);
                        crossClampS = crossClampS === null ? clampS : Math.min(crossClampS, clampS);
                        if (crossGap < 0.34) emergencyYield = true;
                      }
                    }
                  } else if (dot > -0.65) {
                    // Crossing conflict inside junction / merge (100% antisymmetric deadlock-free single-winner)
                    if (fwd > -1.0 && fwd < v.len * 0.5 + ovHalfProj + 8.5 && lat < safeLat + 0.28) {
                      const fwdOv = -(dx * ovFwdX + dz * ovFwdZ);
                      const vHalfProjOnOv = v.len * 0.5 * absDot + v.width * 0.5 * sinA;
                      const advOv = (fwd + ovHalfProj) - v.len * 0.5;
                      const advV = (fwdOv + vHalfProjOnOv) - ov.len * 0.5;
                      const ovHasPriority = (advOv > advV + 0.25) || (Math.abs(advOv - advV) <= 0.25 && ov.id < v.id);
                      if (ovHasPriority) {
                        const crossGap = fwd - (v.len * 0.5 + ovHalfProj);
                        const effCrossGap = Math.max(0.05, crossGap);
                        if (effCrossGap < gap) {
                          gap = effCrossGap;
                          dv = v.v;
                        }
                        if (crossGap < 4.5) {
                          const clampS = v.s + Math.max(0, crossGap - 0.45);
                          crossClampS = crossClampS === null ? clampS : Math.min(crossClampS, clampS);
                        }
                        if (crossGap < 0.28) emergencyYield = true;
                      }
                    }
                  }
                }
              }
            }

            // 2. STRICT 3-LEG APILL COMPLIANCE + ACTIVE RHK + CONFLICT CLEARANCE
            for (let si = 0; si < v.route.stops.length; si++) {
              const st = v.route.stops[si];
              const stopLineS = v.type === "sm" && st.sSm ? st.sSm : st.s;
              const distToLine = stopLineS - (v.s + v.len * 0.5);
              if (distToLine > -0.6 && distToLine < 85) {
                if (distToLine < 38) nearStopOrConflict = true;
                const sig = sigCache[st.leg] || getSignalState(state.simTime, cfg, st.leg);
                let mustStop = sig.state === "RED" || (sig.state === "AMBER" && (distToLine > 2.8 || v.v < 5.5));

                if (st.leg !== "midblock" && !mustStop && sig.state === "GREEN" && distToLine > 0.0 && distToLine < 14.0) {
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
            if (activePeds.length > 0 && v._pos.y < 1.5) {
              for (let pi = 0; pi < activePeds.length; pi++) {
                const ped = activePeds[pi];
                const pdx = ped.mesh.position.x - v._pos.x;
                const pdz = ped.mesh.position.z - v._pos.z;
                const pfwd = pdx * fwdX + pdz * fwdZ;
                if (pfwd > -1.2 && pfwd < 24.0) {
                  const plat = Math.abs(pdx * leftX + pdz * leftZ);
                  if (plat < 4.2) {
                    const pGap = Math.max(0.05, pfwd - v.len * 0.5 - 3.3);
                    if (pGap < gap) {
                      gap = pGap;
                      dv = v.v;
                      if (pGap < 5.5) hardStopAt = Math.min(hardStopAt ?? 1e9, v.s + Math.max(0, pGap));
                      if (pGap < 2.2) emergencyYield = true;
                    }
                  }
                }
              }
            }

            // 3. Cooperative Zipper Merge Moderation + Rain / Flood Zone Physics
            let mergeSlowFactor = 1.0;
            if (v.route.mergeS !== null) {
              const dMerge = v.route.mergeS - v.s;
              if (dMerge > -12 && dMerge < 40) {
                nearStopOrConflict = true;
                if (!hasZipperMerge && mergeBusyCount >= 2) mergeSlowFactor = 0.48;
                else if (hasZipperMerge && mergeBusyCount >= 5) mergeSlowFactor = 0.88;
              }
            }
            let weatherSlowFactor = 1.0;
            if (rainImpact.mode !== "clear" && v._pos.y < 1.5) {
              const inFlood = hw && hw.isPointInFloodZone ? hw.isPointInFloodZone(v._pos.x, v._pos.z) : null;
              weatherSlowFactor = inFlood ? rainImpact.floodSpeedFactor : rainImpact.speedFactor;
            }

            // 4. IDM Car-Following + Smooth Braking + Hard Non-Overlap Position Clamp
            const s0 = hardStopAt !== null ? 0.45 : 1.60;
            const T = (v.type === "sm" ? 0.90 : 1.05) / capacityBonus;
            const aMax = (v.type === "sm" ? 3.25 : 2.65) * capacityBonus;
            const bComf = 3.0;
            const sStar = s0 + Math.max(0, v.v * T + (v.v * dv) / (2 * Math.sqrt(aMax * bComf)));
            const vDes = v.v0 * mergeSlowFactor * weatherSlowFactor * (1.0 - 0.16 * frictionFactor * (hasLayby ? 0.35 : 1.0));
            let acc = aMax * (1 - Math.pow(v.v / Math.max(2.5, vDes), 4) - Math.pow(sStar / Math.max(0.25, gap), 2));
            if (acc < -6.8) acc = -6.8;

            if (hardStopAt === null && gap > 3.8 && v.v < 2.0 && acc < 1.2) {
              acc = Math.max(acc, 1.8);
            }

            const prevV = v.v;
            v.v = emergencyYield ? 0 : Math.max(0, Math.min(vDes * 1.10, v.v + acc * dt));
            v.acc = (v.v - prevV) / Math.max(0.01, dt);
            let nextS = v.s + v.v * dt;
            if (hardStopAt !== null && v.s <= hardStopAt + 0.45 && nextS > hardStopAt) {
              nextS = hardStopAt;
              v.v = 0;
            }
            if (sameLeadClampS !== null && nextS > sameLeadClampS) {
              nextS = Math.max(v.s, sameLeadClampS);
              v.v = Math.min(v.v, Math.max(0, (nextS - v.s) / Math.max(0.01, dt)));
            }
            if (crossClampS !== null && nextS > crossClampS) {
              nextS = Math.max(v.s, crossClampS);
              v.v = Math.min(v.v, Math.max(0, (nextS - v.s) / Math.max(0.01, dt)));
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

          if (v.v < 2.6) {
            v.waitTime += dt;
            if (Math.hypot(v._pos.x - juncXY[0], -v._pos.z - juncXY[1]) < 210) simpQ += v.len + 1.8;
            if (Math.hypot(v._pos.x - mergeXY[0], -v._pos.z - mergeXY[1]) < 95) mergeQ += v.len + 1.8;
            if (v.route.stops && v.route.stops.length > 0) {
              const stMain = v.route.stops.find((st) => st.leg !== "midblock");
              if (stMain) {
                const backDist = stMain.s - (v.s - v.len * 0.5);
                if (backDist > 0 && backDist <= 260) {
                  if (backDist > maxApproachQueueM) maxApproachQueueM = backDist;
                  if (stMain.leg === "north" && backDist > qNorthM) qNorthM = backDist;
                  else if (stMain.leg === "south" && backDist > qSouthM) qSouthM = backDist;
                  else if (stMain.leg === "east" && backDist > qEastM) qEastM = backDist;
                }
              }
            }
            if (v.route.mergeS !== null) {
              const mBack = v.route.mergeS - (v.s - v.len * 0.5);
              if (mBack > 0 && mBack <= 160 && mBack > maxMergeQueueM) {
                maxMergeQueueM = mBack;
              }
            }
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

      if (cfg.showHeatmap && wRefs.heatmapGroup?.userData) {
        const ud = wRefs.heatmapGroup.userData;
        const updateCorridor = (mesh, qLenM) => {
          if (!mesh || !mesh.geometry || !mesh.userData) return;
          const totalLen = Math.max(10, mesh.userData.totalLen || 130);
          const segCount = Math.max(12, mesh.userData.segCount || 36);
          if (qLenM < 6) {
            mesh.visible = false;
            return;
          }
          mesh.visible = true;
          const activeLen = Math.min(totalLen, qLenM + 6);
          const activeSegs = Math.max(2, Math.min(segCount, Math.ceil((activeLen / totalLen) * segCount)));
          mesh.geometry.setDrawRange(0, activeSegs * 6);
          const sev = Math.min(1, qLenM / 115);
          mesh.material.color.setHex(sev < 0.34 ? 0x10b981 : sev < 0.68 ? 0xf59e0b : 0xef4444);
          mesh.material.opacity = 0.28 + sev * 0.34;
        };
        if (ud.qNorth) updateCorridor(ud.qNorth, qNorthM);
        if (ud.qSouth) updateCorridor(ud.qSouth, qSouthM);
        if (ud.qEast) updateCorridor(ud.qEast, qEastM);
        if (ud.hmMerge) {
          const mergeSev = Math.min(1, Math.max(maxMergeQueueM / 100, mergeQ / 110));
          ud.hmMerge.visible = mergeSev > 0.08;
          ud.hmMerge.material.color.setHex(mergeSev < 0.35 ? 0x10b981 : mergeSev < 0.70 ? 0xf59e0b : 0xef4444);
          ud.hmMerge.material.opacity = 0.16 + mergeSev * 0.36;
          const sc = 0.72 + mergeSev * 0.45;
          ud.hmMerge.scale.set(sc, sc, 1);
        }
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
        simpangQueueM: Math.min(340, Math.max(maxApproachQueueM, simpQ * 0.42)),
        mergeQueueM: Math.min(180, Math.max(maxMergeQueueM, mergeQ * 0.5)),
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
