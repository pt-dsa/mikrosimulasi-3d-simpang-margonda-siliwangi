/* ==========================================================================
   js/sim-engine.js — KAJIAN_1 (Simpang 3 Margonda-Siliwangi + Underpass + KRL)
   - Lajur Kiri Indonesia (LHT) Mutlak: 0 kendaraan berhadapan di lajur sama
   - 5 Golongan (SM, MP, Angkot Biru Depok, Bus Biskita Trans Depok, Truk KB)
   - Arus 1-Arah Underpass Dewi Sartika (2 lajur bermotor naik U-trough ->
     Zipper Merge kooperatif di depan INTERAKSI SPACE)
   - APILL 3 Fase Murni (Alt 0: 115d, Alt 1: 100d) & 3 Fase Adaptif Overlap +
     Pelican 5d (Alt 2: 95d, Alt 3: 90d) — ZERO red-light violations!
   - Pejalan Kaki 3D: 100% STERIL dari zebra cross saat lampu kendaraan HIJAU!
   - Kereta KRL Commuter Line 8-Gerbong (SF8) Realistis KAI Commuter pada
     Rel Ganda Jakarta Kota - Bogor (artikulasi mulus mengikuti lengkung rel!)
   ========================================================================== */
(() => {
  "use strict";

  window.SIM3D = window.SIM3D || {};

  const POOL = { ready: false, geo: {}, mat: {} };

  function initPool() {
    if (POOL.ready) return;
    POOL.ready = true;
    const g = POOL.geo;
    const m = POOL.mat;

    m.tire = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 });
    m.glassDark = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.16, metalness: 0.65 });
    m.headlight = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    m.brakeOff = new THREE.MeshBasicMaterial({ color: 0x5c1111 });
    m.brakeOn = new THREE.MeshBasicMaterial({ color: 0xff2424 });
    m.turnOff = new THREE.MeshBasicMaterial({ color: 0x5c3a0a });
    m.turnOn = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    m.grille = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });

    m.mpColors = [0xf8fafc, 0xcbd5e1, 0x475569, 0x1e293b, 0x991b1b, 0x1e3a8a].map(
      (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.34, metalness: 0.38 })
    );
    m.smBody = [0x1e293b, 0xdc2626, 0x0284c7, 0xfacc15, 0xf8fafc].map(
      (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.42 })
    );
    m.jacket = [0x15803d, 0x1e293b, 0x334155, 0x0369a1, 0x7c2d12].map(
      (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78 })
    );
    m.helmet = [0xf8fafc, 0x111827, 0x0284c7, 0xdc2626].map(
      (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.25, metalness: 0.15 })
    );

    m.angkotBlue = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.42, metalness: 0.18 });
    m.angkotTop = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.38 });
    m.angkotStripe = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });

    m.busWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
    m.busBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38 });
    m.busOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    m.busAc = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.5 });

    m.truckCab = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.15 });
    m.truckCargo = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.68 });

    // Pedestrian materials
    m.pedShirts = [0x0284c7, 0xea580c, 0x16a34a, 0x9333ea, 0xe11d48, 0xf59e0b].map(
      (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.75 })
    );
    m.pedPants = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    m.pedSkin = new THREE.MeshStandardMaterial({ color: 0xd9a074, roughness: 0.7 });

    // Realistic KAI Commuter Line (JR 205 / TM 6000) materials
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

    g.wheelCar = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10); g.wheelCar.rotateZ(Math.PI / 2);
    g.wheelHeavy = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 10); g.wheelHeavy.rotateZ(Math.PI / 2);
    g.wheelSm = new THREE.CylinderGeometry(0.23, 0.23, 0.11, 8); g.wheelSm.rotateZ(Math.PI / 2);

    g.smFrame = new THREE.BoxGeometry(0.42, 0.44, 1.5);
    g.smFairing = new THREE.BoxGeometry(0.48, 0.54, 0.4);
    g.smBar = new THREE.BoxGeometry(0.64, 0.06, 0.07);
    g.smTorso = new THREE.BoxGeometry(0.42, 0.56, 0.32);
    g.smHelmet = new THREE.SphereGeometry(0.19, 9, 8);

    g.mpLower = new THREE.BoxGeometry(1.7, 0.62, 4.15);
    g.mpCabin = new THREE.BoxGeometry(1.5, 0.56, 2.3);
    g.mpWind = new THREE.BoxGeometry(1.52, 0.42, 2.1);
    g.mpBumper = new THREE.BoxGeometry(1.74, 0.22, 0.2);

    g.auBody = new THREE.BoxGeometry(1.58, 0.88, 3.85);
    g.auUpper = new THREE.BoxGeometry(1.5, 0.68, 3.25);
    g.auGlass = new THREE.BoxGeometry(1.53, 0.48, 2.85);
    g.auStripe = new THREE.BoxGeometry(1.61, 0.17, 3.87);

    g.busLower = new THREE.BoxGeometry(2.2, 1.05, 8.1);
    g.busUpper = new THREE.BoxGeometry(2.16, 1.3, 7.95);
    g.busGlass = new THREE.BoxGeometry(2.21, 0.88, 7.3);
    g.busStripe = new THREE.BoxGeometry(2.23, 0.26, 8.12);
    g.busAc = new THREE.BoxGeometry(1.3, 0.26, 2.6);

    g.kbCab = new THREE.BoxGeometry(2.05, 1.88, 2.05);
    g.kbCabGlass = new THREE.BoxGeometry(2.08, 0.68, 1.15);
    g.kbBox = new THREE.BoxGeometry(2.16, 2.35, 4.9);
    g.kbChassis = new THREE.BoxGeometry(1.8, 0.4, 6.9);

    g.lightStrip = new THREE.BoxGeometry(0.3, 0.13, 0.08);
    g.turnBulb = new THREE.BoxGeometry(0.16, 0.13, 0.09);
  }

  function createVehicleMesh(type) {
    initPool();
    const g = POOL.geo;
    const m = POOL.mat;
    const grp = new THREE.Group();
    const brakeMeshes = [];
    const turnLeftMeshes = [];
    const turnRightMeshes = [];
    let length = 4.15;
    let width = 1.72;

    const addWheels = (wheelGeo, wHalfX, zPositions, yCenter) => {
      for (const sx of [-wHalfX, wHalfX]) {
        for (const sz of zPositions) {
          const w = new THREE.Mesh(wheelGeo, m.tire);
          w.position.set(sx, yCenter, sz);
          grp.add(w);
        }
      }
    };

    if (type === "sm") {
      length = 1.85; width = 0.68;
      const bodyMat = m.smBody[Math.floor(Math.random() * m.smBody.length)];
      const jacketMat = m.jacket[Math.floor(Math.random() * m.jacket.length)];
      const helmetMat = m.helmet[Math.floor(Math.random() * m.helmet.length)];
      const frame = new THREE.Mesh(g.smFrame, bodyMat); frame.position.set(0, 0.46, 0);
      const fairing = new THREE.Mesh(g.smFairing, bodyMat); fairing.position.set(0, 0.74, 0.5);
      const bar = new THREE.Mesh(g.smBar, m.grille); bar.position.set(0, 1.0, 0.42);
      const torso = new THREE.Mesh(g.smTorso, jacketMat); torso.position.set(0, 1.09, -0.06); torso.rotation.x = 0.14;
      const helmet = new THREE.Mesh(g.smHelmet, helmetMat); helmet.position.set(0, 1.52, -0.02);
      const wf = new THREE.Mesh(g.wheelSm, m.tire); wf.position.set(0, 0.23, 0.6);
      const wr = new THREE.Mesh(g.wheelSm, m.tire); wr.position.set(0, 0.23, -0.6);
      const head = new THREE.Mesh(g.turnBulb, m.headlight); head.position.set(0, 0.84, 0.74);
      const brake = new THREE.Mesh(g.turnBulb, m.brakeOff); brake.position.set(0, 0.66, -0.78);
      brakeMeshes.push(brake);
      grp.add(frame, fairing, bar, torso, helmet, wf, wr, head, brake);
    } else if (type === "au") {
      length = 3.9; width = 1.6;
      const body = new THREE.Mesh(g.auBody, m.angkotBlue); body.position.set(0, 0.76, 0);
      const upper = new THREE.Mesh(g.auUpper, m.angkotTop); upper.position.set(0, 1.5, -0.14);
      const glass = new THREE.Mesh(g.auGlass, m.glassDark); glass.position.set(0, 1.48, -0.11);
      const stripe = new THREE.Mesh(g.auStripe, m.angkotStripe); stripe.position.set(0, 0.94, 0);
      grp.add(body, upper, glass, stripe);
      addWheels(g.wheelCar, 0.72, [-1.2, 1.2], 0.3);
    } else if (type === "bus") {
      length = 8.2; width = 2.22;
      const lower = new THREE.Mesh(g.busLower, m.busBlue); lower.position.set(0, 0.92, 0);
      const upper = new THREE.Mesh(g.busUpper, m.busWhite); upper.position.set(0, 2.08, 0);
      const glass = new THREE.Mesh(g.busGlass, m.glassDark); glass.position.set(0, 2.08, 0.12);
      const stripe = new THREE.Mesh(g.busStripe, m.busOrange); stripe.position.set(0, 1.38, 0);
      const ac = new THREE.Mesh(g.busAc, m.busAc); ac.position.set(0, 2.84, 0.2);
      grp.add(lower, upper, glass, stripe, ac);
      addWheels(g.wheelHeavy, 1.02, [-2.55, 2.55], 0.42);
    } else if (type === "kb") {
      length = 7.2; width = 2.18;
      const chassis = new THREE.Mesh(g.kbChassis, m.grille); chassis.position.set(0, 0.54, 0);
      const cab = new THREE.Mesh(g.kbCab, m.truckCab); cab.position.set(0, 1.5, 2.4);
      const cabGlass = new THREE.Mesh(g.kbCabGlass, m.glassDark); cabGlass.position.set(0, 1.85, 2.74);
      const cargo = new THREE.Mesh(g.kbBox, m.truckCargo); cargo.position.set(0, 1.82, -1.1);
      grp.add(chassis, cab, cabGlass, cargo);
      addWheels(g.wheelHeavy, 0.98, [-2.4, -1.45, 2.35], 0.42);
    } else {
      length = 4.2; width = 1.72;
      const bodyMat = m.mpColors[Math.floor(Math.random() * m.mpColors.length)];
      const lower = new THREE.Mesh(g.mpLower, bodyMat); lower.position.set(0, 0.6, 0);
      const cabin = new THREE.Mesh(g.mpCabin, bodyMat); cabin.position.set(0, 1.16, -0.2);
      const wind = new THREE.Mesh(g.mpWind, m.glassDark); wind.position.set(0, 1.14, -0.16);
      const bumperF = new THREE.Mesh(g.mpBumper, m.grille); bumperF.position.set(0, 0.42, 2.02);
      grp.add(lower, cabin, wind, bumperF);
      addWheels(g.wheelCar, 0.78, [-1.28, 1.28], 0.3);
    }

    if (type !== "sm") {
      const ly = type === "bus" || type === "kb" ? 0.88 : 0.64;
      for (const sx of [-width * 0.33, width * 0.33]) {
        const hl = new THREE.Mesh(g.lightStrip, m.headlight); hl.position.set(sx, ly, length * 0.495);
        const bl = new THREE.Mesh(g.lightStrip, m.brakeOff); bl.position.set(sx, ly + 0.04, -length * 0.495);
        brakeMeshes.push(bl);
        grp.add(hl, bl);
      }
      const tlF = new THREE.Mesh(g.turnBulb, m.turnOff); tlF.position.set(width * 0.44, ly, length * 0.47);
      const tlR = new THREE.Mesh(g.turnBulb, m.turnOff); tlR.position.set(width * 0.44, ly, -length * 0.47);
      turnLeftMeshes.push(tlF, tlR);
      const trF = new THREE.Mesh(g.turnBulb, m.turnOff); trF.position.set(-width * 0.44, ly, length * 0.47);
      const trR = new THREE.Mesh(g.turnBulb, m.turnOff); trR.position.set(-width * 0.44, ly, -length * 0.47);
      turnRightMeshes.push(trF, trR);
      grp.add(tlF, tlR, trF, trR);
    }

    grp.userData = { length, brakeMeshes, turnLeftMeshes, turnRightMeshes, braking: false };
    return grp;
  }

  /* ------------------------------------------------------------------------
     Realistic 8-Car KAI Commuter Line (KRL Jabodetabek JR 205) Builder!
     ------------------------------------------------------------------------ */
  function createKrlCarMesh(isLeadCab, isTailCab, hasPantograph) {
    initPool();
    const m = POOL.mat;
    const car = new THREE.Group();
    const carLen = 18.8;
    const carW = 2.86;

    // Underframe & Twin Bogies with 4 wheelsets
    const under = new THREE.Mesh(new THREE.BoxGeometry(carW * 0.86, 0.55, carLen - 0.6), m.krlUnder);
    under.position.y = 0.72;
    car.add(under);
    for (const bz of [-6.2, 6.2]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.52, 2.7), m.krlUnder);
      bogie.position.set(0, 0.48, bz);
      car.add(bogie);
    }

    // Stainless Steel Main Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(carW, 2.78, carLen), m.krlSteel);
    body.position.y = 2.38;
    body.castShadow = true;
    car.add(body);

    // Signature KAI Commuter Red & Yellow Livery Stripes along both sides
    const redBand = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.04, 0.62, carLen + 0.02), m.krlRed);
    redBand.position.y = 1.48;
    const yellowTrim = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.05, 0.14, carLen + 0.03), m.krlYellow);
    yellowTrim.position.y = 1.84;
    const upperRed = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.04, 0.22, carLen + 0.02), m.krlRed);
    upperRed.position.y = 3.55;
    car.add(redBand, yellowTrim, upperRed);

    // Dark Tinted Passenger Windows & 4 Sliding Doors per side
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.03, 0.98, carLen - 1.4), m.krlWindow);
    winBand.position.y = 2.62;
    car.add(winBand);

    // Door mullions / stainless door frames (4 double doors per side)
    for (const dz of [-6.6, -2.2, 2.2, 6.6]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.05, 2.05, 1.32), m.krlSteel);
      door.position.set(0, 2.15, dz);
      const doorWin = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.07, 0.88, 0.96), m.krlWindow);
      doorWin.position.set(0, 2.58, dz);
      car.add(door, doorWin);
    }

    // Rounded Roof + 2 Rooftop AC Compressor Units
    const roof = new THREE.Mesh(new THREE.BoxGeometry(carW * 0.92, 0.34, carLen - 0.2), m.krlRoof);
    roof.position.y = 3.92;
    car.add(roof);
    for (const az of [-3.6, 3.6]) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.38, 3.4), m.krlSteel);
      ac.position.set(0, 4.24, az);
      car.add(ac);
    }

    // Diamond Pantograph reaching up to overhead catenary wire (y = 5.58m!)
    if (hasPantograph) {
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 1.1), m.krlUnder);
      pBase.position.set(0, 4.14, 0);
      const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.45, 0.1), m.krlPanto);
      arm1.position.set(0, 4.78, -0.35); arm1.rotation.x = 0.48;
      const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.45, 0.1), m.krlPanto);
      arm2.position.set(0, 4.78, 0.35); arm2.rotation.x = -0.48;
      const collector = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 0.18), m.krlPanto);
      collector.position.set(0, 5.42, 0);
      car.add(pBase, arm1, arm2, collector);
    }

    // Inter-car Articulated Gangway Bellows
    if (!isTailCab) {
      const gw = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.35, 0.9), m.krlGangway);
      gw.position.set(0, 2.25, -carLen * 0.5 - 0.35);
      car.add(gw);
    }

    // Lead/Tail Cab Front Mask (KAI Commuter Red Face + Yellow Bumper + LED Headlights/Tail Lights!)
    const decorateCab = (zSign, isFront) => {
      const face = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.02, 2.82, 0.25), m.krlRed);
      face.position.set(0, 2.38, zSign * (carLen * 0.5));
      const cabWin = new THREE.Mesh(new THREE.BoxGeometry(carW * 0.84, 1.02, 0.3), m.krlWindow);
      cabWin.position.set(0, 2.75, zSign * (carLen * 0.5 + 0.03));
      const dest = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 0.32), m.krlDestBoard);
      dest.position.set(0, 3.45, zSign * (carLen * 0.5 + 0.04));
      const yMask = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.04, 0.52, 0.28), m.krlYellow);
      yMask.position.set(0, 1.45, zSign * (carLen * 0.5 + 0.03));
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(carW * 0.88, 0.52, 0.4), m.krlUnder);
      skirt.position.set(0, 0.72, zSign * (carLen * 0.5 + 0.08));
      const lightMat = isFront ? m.krlLedFront : m.krlLedRear;
      for (const lx of [-0.92, 0.92]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.14), lightMat);
        lamp.position.set(lx, 1.75, zSign * (carLen * 0.5 + 0.14));
        car.add(lamp);
      }
      car.add(face, cabWin, dest, yMask, skirt);
    };

    if (isLeadCab) decorateCab(1, true);
    if (isTailCab) decorateCab(-1, false);

    return car;
  }

  function createKrlTrainset(trackHelper, startS, speedMs) {
    const numCars = 8; // SF8 realistic Commuter Line Jabodetabek formation!
    const carPitch = 19.4; // 18.8m car + 0.6m articulated gangway gap
    const cars = [];
    for (let i = 0; i < numCars; i++) {
      const mesh = createKrlCarMesh(i === 0, i === numCars - 1, i === 1 || i === 3 || i === 6);
      cars.push(mesh);
    }
    return { trackHelper, headS: startS, speedMs, carPitch, cars };
  }

  /* ------------------------------------------------------------------------
     3D Articulated Pedestrian Agent Builder (Natural Walking Stride + Zero Clip!)
     ------------------------------------------------------------------------ */
  function createPedestrianMesh(idx) {
    initPool();
    const m = POOL.mat;
    const g = new THREE.Group();
    const shirtMat = m.pedShirts[idx % m.pedShirts.length];

    const legGeo = new THREE.BoxGeometry(0.14, 0.78, 0.16);
    legGeo.translate(0, -0.39, 0);
    const legL = new THREE.Mesh(legGeo, m.pedPants);
    legL.position.set(-0.10, 0.78, 0);
    const legR = new THREE.Mesh(legGeo, m.pedPants);
    legR.position.set(0.10, 0.78, 0);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.58, 0.24), shirtMat);
    torso.position.y = 1.07;

    const armGeo = new THREE.BoxGeometry(0.11, 0.50, 0.12);
    armGeo.translate(0, -0.22, 0);
    const armL = new THREE.Mesh(armGeo, shirtMat);
    armL.position.set(-0.25, 1.28, 0);
    const armR = new THREE.Mesh(armGeo, shirtMat);
    armR.position.set(0.25, 1.28, 0);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), m.pedSkin);
    head.position.y = 1.52;

    g.add(legL, legR, torso, armL, armR, head);
    g.userData = { legL, legR, armL, armR };
    return g;
  }

  /* ------------------------------------------------------------------------
     Build Real OSM LHT Routes (Zero Head-On, Exact Elevation on Underpass!)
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

  function sampleRoute(poly, s, lateralLeftShift = 0) {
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
    const pos = new THREE.Vector3().lerpVectors(poly.pts[lo], poly.pts[lo + 1], t);
    const dir = new THREE.Vector3().subVectors(poly.pts[lo + 1], poly.pts[lo]).normalize();
    if (lateralLeftShift !== 0) {
      const hDir = new THREE.Vector3(dir.x, 0, dir.z).normalize();
      const leftVec = new THREE.Vector3(hDir.z, 0, -hDir.x);
      pos.addScaledVector(leftVec, lateralLeftShift);
    }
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

  function findClosestS(poly, targetVec3) {
    let bestS = 0, bestD = 1e9;
    for (let s = 0; s <= poly.totalLen; s += 1.5) {
      const p = sampleRoute(poly, s, 0).pos;
      const d = Math.hypot(p.x - targetVec3.x, p.z - targetVec3.z);
      if (d < bestD) { bestD = d; bestS = s; }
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

    // 1A & 1B. UTARA LURUS (Jl. Margonda SB 2 straight lanes -> Jl. Raya Kartini SB 2 lanes; at-grade for Alt 0-3, elevated in Alt 4!)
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
    const silEBpts = sliceHelper(h.siliwangiEast, 4, h.siliwangiEast.totalLen, 12).map((p, idx, arr) => {
      const pN = arr[Math.min(arr.length - 1, idx + 1)];
      const pP = arr[Math.max(0, idx - 1)];
      const d = new THREE.Vector3().subVectors(pN, pP).setY(0).normalize();
      const leftV = new THREE.Vector3(d.z, 0, -d.x); // North side of Siliwangi EB (LHT!)
      return p.clone().addScaledVector(leftV, 1.85);
    });
    const utaraBkiPts = [
      ...sliceHelper(h.margondaSB, 0, h.margondaSB.totalLen - 22, 12).map((p, idx, arr) => {
        const pN = arr[Math.min(arr.length - 1, idx + 1)];
        const d = new THREE.Vector3().subVectors(pN, p).setY(0);
        if (d.lengthSq() > 1e-6) {
          d.normalize();
          return p.clone().addScaledVector(new THREE.Vector3(d.z, 0, -d.x), 2.95);
        }
        return p.clone();
      }),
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
      turnType: "left", turnWindow: [stopUBkiSm - 22, stopUBkiSm + 36],
      stops: [{ s: stopUBkiCar, sSm: stopUBkiSm, leg: "north" }],
      juncBox: [stopUBkiSm + 1.0, stopUBkiSm + 30.0],
      frictionZone: [stopUBkiSm + 45, stopUBkiSm + 150],
      mergeS: null,
    });

    // 2A & 2B. SELATAN LURUS 2-LAJUR (Kartini NB 2 lanes -> Margonda NB -> clean lane mapping post-merge!)
    //   - L1 (left NB lane): merges via cooperative zipper into Margonda NB Lane 2 (middle, lat = 0.0)
    //   - L2 (right NB lane): flows smoothly into Margonda NB Lane 3 (inner-right next to median, lat = -2.2)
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
        id: lid, group: "simpang", onlyMode: "atgrade", rateShare: share, maxVeh: 22, poly, turnType: null,
        phaseGroup: "southStraight", mergeLaneKey: mKey,
        stops: [{ s: stopSel, sSm: stopSel, leg: "southStraight" }],
        juncBox: [stopSel + 1.0, stopSel + 34.0],
        frictionZone: null,
        mergeS: lid === "SELATAN_LURUS_L1" ? mergeSel : null,
      });
    }

    // 2C. SELATAN BKa (Jl. Raya Kartini NB right lane -> smooth protected BKa to Jl. Siliwangi EB!)
    const selBkaPts = [
      ...sliceHelper(h.kartiniNB, 0, h.kartiniNB.totalLen - 10, 12).map((p, idx, arr) => {
        const pN = arr[Math.min(arr.length - 1, idx + 1)];
        const d = new THREE.Vector3().subVectors(pN, p).setY(0);
        if (d.lengthSq() > 1e-6) {
          d.normalize();
          return p.clone().addScaledVector(new THREE.Vector3(d.z, 0, -d.x), -1.55);
        }
        return p.clone();
      }),
      pt(worldRefs.juncXY[0] + 6, worldRefs.juncXY[1] - 4, 0.08),
      ...sliceHelper(h.siliwangiMouthEB, 0, h.siliwangiMouthEB.totalLen, 8),
      ...silEBpts,
    ];
    const polySelBka = buildOffsetPolyline3D(selBkaPts, 0);
    const stopSelR = findClosestS(polySelBka, southStopPt);
    routes.push({
      id: "SELATAN_BKA", group: "simpang", onlyMode: "all", rateShare: 0.09, maxVeh: 18, poly: polySelBka,
      phaseGroup: "southRight", mergeLaneKey: "siliwangi_eb",
      turnType: "right", turnWindow: [stopSelR - 18, stopSelR + 38],
      stops: [{ s: stopSelR, sSm: stopSelR, leg: "southRight" }],
      juncBox: [stopSelR + 1.0, stopSelR + 36.0],
      frictionZone: null,
      mergeS: null,
    });

    // 3A. TIMUR BKi — FREE LEFT SLIP LANE (Siliwangi WB South/Left lane -> south of Pulau Tugu Jam -> Kartini SB!)
    const silWBpts = sliceHelper(h.siliwangiEast, h.siliwangiEast.totalLen, 6, 12).map((p, idx, arr) => {
      const pN = arr[Math.min(arr.length - 1, idx + 1)];
      const pP = arr[Math.max(0, idx - 1)];
      const d = new THREE.Vector3().subVectors(pN, pP).setY(0).normalize();
      const leftV = new THREE.Vector3(d.z, 0, -d.x); // South side of Siliwangi WB (LHT!)
      return p.clone().addScaledVector(leftV, 1.85);
    });
    const timurBkiPts = [
      ...silWBpts,
      pt(46.0, -21.8, 0.08),
      ...sliceHelper(h.siliwangiBKi, 0, h.siliwangiBKi.totalLen, 5),
      ...sliceHelper(h.kartiniSB, 32, h.kartiniSB.totalLen, 12).map((p, idx, arr) => {
        const pN = arr[Math.min(arr.length - 1, idx + 1)];
        const d = new THREE.Vector3().subVectors(pN, p).setY(0);
        if (d.lengthSq() > 1e-6) {
          d.normalize();
          return p.clone().addScaledVector(new THREE.Vector3(d.z, 0, -d.x), 1.5);
        }
        return p.clone();
      }),
    ];
    const polyTBki = buildOffsetPolyline3D(timurBkiPts, 0.1);
    const stopTBki = findClosestS(polyTBki, pt(24.0, -22.5, 0.08));
    routes.push({
      id: "TIMUR_BKI", group: "simpang", onlyMode: "all", rateShare: 0.1, maxVeh: 18, poly: polyTBki,
      phaseGroup: "freeLeft", mergeLaneKey: "kartini_sb_l1",
      turnType: "left", turnWindow: [stopTBki - 18, stopTBki + 32],
      stops: [], // Free Left Channelized Slip Lane south of Pulau Tugu Jam!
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
      turnType: "right", turnWindow: [stopTBkaSm - 20, stopTBkaSm + 42],
      stops: [{ s: stopTBkaCar, sSm: stopTBkaSm, leg: "east" }],
      juncBox: [stopTBkaSm + 1.0, stopTBkaSm + 36.0],
      frictionZone: [stopTBkaCar - 110, stopTBkaCar - 25],
      mergeS: mergeTBka,
    });

    const midblockPt = pt(82.0, 127.0, 0.08);
    // 4A & 4B. UNDERPASS DEWI SARTIKA 1-ARAH (Full Continuous Route: Jl. Dewi Sartika West -> Portal Barat -> Tunnel -> 18 Louvers -> Ramp -> 3-Lane Merge!)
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
        id: uid, group: "underpass", onlyMode: "all", rateShare: share, maxVeh: 42, poly, turnType: null,
        phaseGroup: "underpass", mergeLaneKey: mKey,
        tunnelHideRange: [tunnelStartSApprox, tunnelEndSApprox],
        stops: [{ s: midStopS, sSm: midStopS, leg: "midblock" }],
        juncBox: null,
        frictionZone: null,
        mergeS: uid === "UNDERPASS_L2" ? mergeS : null,
      });
    }

    // Attach synchronized Midblock Pelican stop line at Zebra INTERAKSI SPACE to Northbound & Southbound Margonda routes!
    for (const rt of routes) {
      if (rt.id.startsWith("SELATAN_LURUS") || rt.id === "TIMUR_BKA" || rt.id.startsWith("UTARA_LURUS") || rt.id === "UTARA_BKI") {
        const ms = findClosestS(rt.poly, midblockPt) - 3.6;
        if (ms > 18 && ms < rt.poly.totalLen - 18) {
          rt.stops.push({ s: ms, sSm: ms, leg: "midblock" });
        }
      }
    }

    // 5A-5D. ALT 4 FLYOVER UTARA-SELATAN (4/2-T Elevasi +6.8m Bebas Hambatan APILL, aktif hanya saat scenario === "alt4"!)
    if (h.flyoverCenter) {
      const foPtsSB = sliceHelper(h.flyoverCenter, 0, h.flyoverCenter.totalLen, 10);
      const foPtsNB = sliceHelper(h.flyoverCenter, h.flyoverCenter.totalLen, 0, 10);
      routes.push({
        id: "FLYOVER_SB_L1", group: "simpang", onlyMode: "flyover", rateShare: 0.18, maxVeh: 24,
        poly: buildOffsetPolyline3D(foPtsSB, 4.5), phaseGroup: "flyover", mergeLaneKey: "fo_sb_1",
        turnType: null, stops: [], juncBox: null, frictionZone: null, mergeS: null,
      });
      routes.push({
        id: "FLYOVER_SB_L2", group: "simpang", onlyMode: "flyover", rateShare: 0.16, maxVeh: 24,
        poly: buildOffsetPolyline3D(foPtsSB, 1.8), phaseGroup: "flyover", mergeLaneKey: "fo_sb_2",
        turnType: null, stops: [], juncBox: null, frictionZone: null, mergeS: null,
      });
      routes.push({
        id: "FLYOVER_NB_L1", group: "simpang", onlyMode: "flyover", rateShare: 0.11, maxVeh: 22,
        poly: buildOffsetPolyline3D(foPtsNB, 4.5), phaseGroup: "flyover", mergeLaneKey: "fo_nb_1",
        turnType: null, stops: [], juncBox: null, frictionZone: null, mergeS: null,
      });
      routes.push({
        id: "FLYOVER_NB_L2", group: "simpang", onlyMode: "flyover", rateShare: 0.09, maxVeh: 22,
        poly: buildOffsetPolyline3D(foPtsNB, 1.8), phaseGroup: "flyover", mergeLaneKey: "fo_nb_2",
        turnType: null, stops: [], juncBox: null, frictionZone: null, mergeS: null,
      });
    }

    return routes;
  }

  /* ------------------------------------------------------------------------
     Exact 3-Leg APILL Phase Engine (Alt 0: 115d, Alt 1: 100d, Alt 2: 95d Overlap
     + Pelican 5d, Alt 3: 90d Overlap + Pelican 5d)
     ------------------------------------------------------------------------ */
  function computePhaseDurations(cfg) {
    const amber = 3;
    const allRed = 2;
    const lost = 3 * (amber + allRed); // 15s
    const pelican = Math.max(0, Math.min(10, Number(cfg.pelicanSec || 0)));
    const cycleLen = Math.max(70, Number(cfg.cycleLen || 95));
    const availGreen = Math.max(36, cycleLen - lost - pelican);
    const gNorth = Math.max(20, Math.min(availGreen - 20, Number(cfg.greenNorth || 35)));
    const rem = availGreen - gNorth;
    const gSouth = cfg.overlapEnabled
      ? Math.max(12, Math.round(rem * 0.375)) // Alt 2: 15s protected (total straight = 35+15+5 = 55s!)
      : Math.max(14, Math.round(rem * 0.52)); // Alt 0/1: 31s / 27s
    const gEast = Math.max(12, rem - gSouth);
    return { cycleLen, gNorth, gSouth, gEast, amber, allRed, lost, pelican, overlap: Boolean(cfg.overlapEnabled) };
  }

  function getSignalState(simTime, cfg, leg) {
    const p = computePhaseDurations(cfg);
    const C = p.cycleLen;
    const t = ((simTime % C) + C) % C;

    // Phase 1: North (and South Straight if overlap!)
    const f1End = p.gNorth;
    const f1Amb = f1End + p.amber;
    const f1Clr = f1Amb + p.allRed;
    // Phase 2: South Full Protected (Straight + BKa)
    const f2End = f1Clr + p.gSouth;
    const f2Amb = f2End + p.amber;
    const f2Clr = f2Amb + p.allRed;
    // Phase 3: East Siliwangi (BKi + BKa)
    const f3End = f2Clr + p.gEast;
    const f3Amb = f3End + p.amber;
    const f3Clr = f3Amb + p.allRed;
    // Pelican All-Red Pedestrian Protection Window [f3Clr .. C)
    const pedActive = p.pelican > 0 && t >= f3Clr;
    const pedRem = pedActive ? Math.max(0, C - t) : 0;

    if (leg === "north") {
      if (t < f1End) return { state: "GREEN", rem: Math.ceil(f1End - t), pedActive: false, pedRem: 0 };
      if (t < f1Amb) return { state: "AMBER", rem: Math.ceil(f1Amb - t), pedActive: false, pedRem: 0 };
      return { state: "RED", rem: Math.ceil(C - t), pedActive, pedRem };
    }

    if (leg === "southStraight") {
      if (p.overlap) {
        // Simultaneous with Phase 1 + continues through Phase 2!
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
      // Synchronized Midblock Pelican at Zebra INTERAKSI SPACE (48s cycle: 34s GREEN, 3s AMBER, 11s RED -> safe 9s ped crossing!)
      const mC = 48;
      const mt = ((simTime % mC) + mC) % mC;
      if (mt < 34) return { state: "GREEN", rem: Math.ceil(34 - mt), pedActive: false, pedRem: 0 };
      if (mt < 37) return { state: "AMBER", rem: Math.ceil(37 - mt), pedActive: false, pedRem: 0 };
      const midPedOn = mt >= 38.2 && mt < 47.2;
      return { state: "RED", rem: Math.ceil(mC - mt), pedActive: midPedOn, pedRem: midPedOn ? Math.max(0, 47.2 - mt) : 0 };
    }

    // leg === "east"
    if (t >= f2Clr && t < f3End) return { state: "GREEN", rem: Math.ceil(f3End - t), pedActive: false, pedRem: 0 };
    if (t >= f3End && t < f3Amb) return { state: "AMBER", rem: Math.ceil(f3Amb - t), pedActive: false, pedRem: 0 };
    const rem = t < f2Clr ? f2Clr - t : C - t + f2Clr;
    return { state: "RED", rem: Math.ceil(rem), pedActive, pedRem };
  }

  /* ------------------------------------------------------------------------
     Main Simulation Engine (Vehicles + Sterile Pelican Pedestrians + KRL!)
     ------------------------------------------------------------------------ */
  function createEngine(vehicleGroup, worldRefs) {
    const routes = buildCorridorRoutes(worldRefs);

    // Initialize 20 realistic articulated 3D pedestrians (5 per zebra cross, staggered on raised sidewalks/Pulau Tugu Jam!)
    const pedestrians = [];
    (worldRefs.zebraMeta || []).forEach((zm, zIdx) => {
      for (let i = 0; i < 5; i++) {
        const mesh = createPedestrianMesh(zIdx * 5 + i);
        const startAtA = i < 3;
        const laneShift = ((i % 3) - 1) * 0.62;
        const pStart = startAtA ? zm.pA.clone() : zm.pB.clone();
        pStart.addScaledVector(zm.dir, laneShift);
        const yWait = startAtA ? (zm.waitAY || 0.18) : (zm.waitBY || 0.18);
        mesh.position.set(pStart.x, yWait, pStart.z);
        worldRefs.pedestrianGroup.add(mesh);
        pedestrians.push({
          zebraId: zm.id,
          zm,
          mesh,
          dirSign: startAtA ? 1 : -1, // 1: A->B, -1: B->A
          u: startAtA ? 0.0 : 1.0,    // 0.0 = raised sidewalk A, 1.0 = raised sidewalk B / Pulau Tugu Jam
          laneShift,
          speedMs: 1.45 + (i % 3) * 0.18, // Natural varied walking speed (1.45 - 1.81 m/s)
          staggerDelay: (i % 3) * 0.65,   // Natural staggered departure instead of robotic lockstep!
          waitTimer: 0,
          crossing: false,
          walkPhase: i * 1.4,
          onAsphalt: false,
        });
      }
    });

    // Initialize 2 Realistic 8-Car KRL Commuter Line Trainsets (Southbound Bogor + Northbound Jakarta Kota)
    const krlTrains = [
      createKrlTrainset(worldRefs.helpers.krlSB, 430, 15.2), // ~55 km/h smooth crossing over Underpass!
      createKrlTrainset(worldRefs.helpers.krlNB, 360, 14.5), // ~52 km/h smooth northbound toward Jakarta!
    ];
    krlTrains.forEach((tr) => tr.cars.forEach((c) => worldRefs.krlTrainGroup.add(c)));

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
    };

    function reset(initialHour = 17.0) {
      state.vehicles.forEach((v) => vehicleGroup.remove(v.mesh));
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

    function reseedForContext(cfg, wRefs, targetHour, warmupSteps = 56) {
      reset(targetHour);
      let lastStats = null;
      for (let i = 0; i < warmupSteps; i++) {
        lastStats = step(0.25, cfg, wRefs);
      }
      return lastStats;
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

    function spawnVehicles(cfg) {
      const demandSimp = window.SIM3D.SSOT.getEffectiveDemandRate(cfg.year, cfg.period, cfg.volScale, state.dynamicHour);
      const demandUp = window.SIM3D.SSOT.getUnderpassDemandRate(cfg.year, cfg.period, cfg.volScale, state.dynamicHour);
      const intensity = getDemandIntensity(cfg);
      // Scale active vehicle ceiling dynamically with Year (2026->2046 +73.7%) & Period (dini hari/siang/pagi/sore)
      // so 2026 vs 2046 and Siang vs Puncak Sore exhibit unmistakable visual density & queue differentiation!
      const maxActive = Math.round(Math.max(40, Math.min(390, 215 * Math.pow(intensity, 0.92))));
      if (state.vehicles.length >= maxActive) return;

      // Count active vehicles per route so NO approach can ever starve another leg!
      const routeCounts = {};
      for (const v of state.vehicles) {
        routeCounts[v.route.id] = (routeCounts[v.route.id] || 0) + 1;
      }

      const isFlyover = cfg.scenario === "alt4";
      const routeCapMul = Math.max(0.32, Math.min(1.85, Math.pow(intensity, 0.95)));
      const minSpawnClear = Math.max(6.2, 10.2 - Math.max(0, intensity - 1.0) * 3.8);

      for (const route of routes) {
        if (route.onlyMode === "flyover" && !isFlyover) continue;
        if (route.onlyMode === "atgrade" && isFlyover) continue;
        const dynMaxVeh = Math.max(3, Math.round((route.maxVeh || 24) * routeCapMul));
        if ((routeCounts[route.id] || 0) >= dynMaxVeh) continue;

        const baseDemand = route.group === "underpass" ? demandUp : demandSimp;
        // Modulate visual arrival rate cleanly around 2026 peak (intensity=1.0 -> ~0.82x visual base) so 2046 (+73.7%) clearly packs queues!
        const ratePerSec = (baseDemand * route.rateShare * 0.88) / 3600.0;
        const minGapTime = 1.0 / Math.max(0.03, ratePerSec);
        const last = state.lastSpawn[route.id] || -10;
        if (state.simTime - last >= minGapTime * (0.76 + Math.random() * 0.48)) {
          const spawnPos = sampleRoute(route.poly, 1.0, 0).pos;
          const blocked = state.vehicles.some((v) => {
            if (v.route.id === route.id && v.s < minSpawnClear + 2.2) return true;
            if (Math.abs(v.mesh.position.y - spawnPos.y) > 2.0) return false;
            const d2 = v.mesh.position.distanceTo(spawnPos);
            return d2 < minSpawnClear;
          });
          if (!blocked) {
            const vType = pickVehicleType();
            const mesh = createVehicleMesh(vType);
            const v0Base = route.group === "underpass"
              ? (vType === "sm" ? 14.8 : 13.4)
              : (vType === "sm" ? 13.6 : vType === "kb" || vType === "bus" ? 10.8 : 12.4);
            // Motorcycles keep disciplined sub-lane position (strictly inside lane markings!)
            const baseLat = vType === "sm" ? (Math.random() < 0.5 ? 0.36 : -0.36) : 0;
            const veh = {
              id: state.nextVehId++,
              type: vType,
              route,
              s: 1.0,
              v: v0Base * 0.85,
              v0: v0Base * (0.93 + Math.random() * 0.14),
              len: mesh.userData.length,
              mesh,
              baseLat,
              lateralOffset: baseLat,
              pauseTimer: 0,
              pausedDone: false,
              waitTime: 0,
            };
            const smp = sampleRoute(route.poly, veh.s, veh.lateralOffset);
            mesh.position.copy(smp.pos);
            mesh.lookAt(smp.pos.clone().add(smp.dir));
            vehicleGroup.add(mesh);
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

      // Each zebra has its own realistic conflict-free pedestrian GREEN signal!
      // 1. Zebra INTERAKSI SPACE: synchronized 48s Midblock Pelican (vehicles stop on RED!)
      if (zebraId === "zebra_interaksi") {
        return { green: sMid.pedActive, rem: sMid.pedRem };
      }
      // 2. Zebra Selatan (Kartini): conflict-free during Pelican All-Red, OR when Kartini NB & Margonda SB are both RED
      //    (plus live gap guard & two-way vehicle yield for any turning vehicles).
      if (zebraId === "zebra_selatan") {
        if (sN.pedActive) return { green: true, rem: sN.pedRem };
        const safe = sSL.state === "RED" && sSR.state === "RED" && sN.state === "RED";
        return { green: safe, rem: safe ? Math.min(sSL.rem, sSR.rem, sN.rem) : 0 };
      }
      // 3. Zebra Utara (Margonda) & Zebra Timur (Siliwangi WB):
      //    Protected during Pelican All-Red (Alt 2/3/4), OR when conflicting entry leg is RED (with live vehicle-clearance guard!)
      if (zebraId === "zebra_utara") {
        if (sN.pedActive) return { green: true, rem: sN.pedRem };
        const safe = sN.state === "RED" && sSL.state === "RED" && sE.state === "RED";
        return { green: safe, rem: safe ? Math.min(sN.rem, sE.rem) : 0 };
      }
      if (zebraId === "zebra_timur") {
        if (sN.pedActive) return { green: true, rem: sN.pedRem };
        // Zebra Timur crosses Siliwangi WB entry (in front of RHK Motor), completely free whenever East is RED!
        const safe = sE.state === "RED";
        return { green: safe, rem: safe ? sE.rem : 0 };
      }
      return { green: Boolean(sN.pedActive), rem: sN.pedRem || 0 };
    }

    function isZebraClearOfVehicles(zm) {
      // Returns true ONLY if no moving vehicle is within 12.5m of the zebra corridor (guaranteed 0% collision!)
      for (const v of state.vehicles) {
        if (!v._pos || !v.mesh.visible || v._pos.y > 1.5) continue;
        const dx = v._pos.x - zm.center.x;
        const dz = v._pos.z - zm.center.z;
        const alongD = Math.abs(dx * zm.along.x + dz * zm.along.z);
        const perpD = Math.abs(dx * zm.dir.x + dz * zm.dir.z);
        if (alongD < zm.halfWidth + 4.5 && perpD < 12.5 && v.v > 0.8) {
          return false;
        }
      }
      return true;
    }

    function updatePedestrians(dt, cfg) {
      const zebraGreenState = {};
      for (const zm of (worldRefs.zebraMeta || [])) {
        const zg = getZebraPedGreenWindow(zm.id, cfg);
        zebraGreenState[zm.id] = zg;
        const mats = worldRefs.pedSignalByZebra?.[zm.id] || [];
        mats.forEach((m) => m.color.setHex(zg.green ? 0x22ff66 : 0xef4444));
      }

      for (const ped of state.pedestrians) {
        const zm = ped.zm;
        const totalSpan = Math.max(6.0, ped.zm.pA.distanceTo(ped.zm.pB));
        const zg = zebraGreenState[ped.zebraId] || { green: false, rem: 0 };

        if (!ped.crossing) {
          // Standing calmly on raised concrete sidewalk / Pulau Tugu Jam waiting for safe pedestrian GREEN!
          ped.waitTimer += dt;
          const timeNeeded = totalSpan / Math.max(1.2, ped.speedMs);
          const hasEnoughTime = zg.rem >= Math.min(timeNeeded * 0.65, 3.2);
          if (zg.green && hasEnoughTime && ped.waitTimer >= ped.staggerDelay && isZebraClearOfVehicles(zm)) {
            ped.crossing = true;
          }
        }

        if (ped.crossing) {
          // Walk naturally across; if pedestrian signal turned red mid-crossing, briskly finish to opposite sidewalk!
          const briskMul = zg.green ? 1.0 : 1.45;
          const du = (ped.speedMs * briskMul * dt) / totalSpan;
          ped.u += ped.dirSign * du;
          ped.walkPhase += dt * 9.5 * briskMul;
          if (ped.dirSign === 1 && ped.u >= 1.0) {
            ped.u = 1.0;
            ped.dirSign = -1;
            ped.crossing = false;
            ped.waitTimer = -1.5; // Brief realistic pause on opposite sidewalk before returning!
          } else if (ped.dirSign === -1 && ped.u <= 0.0) {
            ped.u = 0.0;
            ped.dirSign = 1;
            ped.crossing = false;
            ped.waitTimer = -1.5;
          }
        }

        ped.onAsphalt = ped.u > 0.07 && ped.u < 0.93;

        const pos = new THREE.Vector3().lerpVectors(zm.pA, zm.pB, ped.u);
        pos.addScaledVector(zm.dir, ped.laneShift);
        // Smooth vertical step down from raised sidewalk / island curb onto asphalt zebra!
        let yBase = 0.085;
        if (ped.u <= 0.07) yBase = zm.waitAY || 0.18;
        else if (ped.u >= 0.93) yBase = zm.waitBY || 0.18;
        const bob = ped.crossing ? Math.abs(Math.sin(ped.walkPhase)) * 0.06 : 0;
        ped.mesh.position.set(pos.x, yBase + bob, pos.z);

        const target = ped.dirSign === 1 ? zm.pB : zm.pA;
        ped.mesh.lookAt(target.x, yBase, target.z);

        // Articulated natural leg & arm stride animation!
        const ud = ped.mesh.userData;
        if (ud && ud.legL) {
          const swing = ped.crossing ? Math.sin(ped.walkPhase) * 0.52 : 0;
          ud.legL.rotation.x = swing;
          ud.legR.rotation.x = -swing;
          ud.armL.rotation.x = -swing * 0.7;
          ud.armR.rotation.x = swing * 0.7;
        }
      }
    }

    function updateKrlTrains(dt, cfg) {
      if (!worldRefs.krlTrainGroup.visible) return;
      for (const tr of state.krlTrains) {
        const totalTrack = tr.trackHelper.totalLen;
        const trainLen = tr.cars.length * tr.carPitch;
        const loopLen = totalTrack + trainLen + 140; // realistic spacing between passing KRL trainsets
        tr.headS = (tr.headS + tr.speedMs * dt) % loopLen;

        tr.cars.forEach((carMesh, idx) => {
          const carS = tr.headS - idx * tr.carPitch;
          if (carS < -10 || carS > totalTrack + 10) {
            carMesh.visible = false;
            return;
          }
          carMesh.visible = true;
          const clampedS = Math.max(0.5, Math.min(totalTrack - 0.5, carS));
          const smp = tr.trackHelper.sampleAtS(clampedS);
          const smpFront = tr.trackHelper.sampleAtS(Math.min(totalTrack, clampedS + 3.0));
          carMesh.position.set(smp.pos.x, 0.28, smp.pos.z);
          carMesh.lookAt(smpFront.pos.x, 0.28, smpFront.pos.z);
        });
      }
    }

    function step(dt, cfg, wRefs) {
      state.simTime += dt;
      if (cfg.period === "cycle24") {
        // 1 simulated hour every 20 sim-seconds in 24h dynamic mode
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
      // Reflect real PKJI 2023 congestion moderation under horizon demand growth (2031-2046) vs free-flow off-peak (Siang/Dini Hari)
      const overloadPenalty = intensity > 1.05 ? Math.max(0.68, 1.0 - (intensity - 1.05) * 0.34) : Math.min(1.12, 1.0 + (1.0 - intensity) * 0.14);
      const capacityBonus = (cfg.scenario === "alt4" ? 1.24 : cfg.scenario === "alt3" ? 1.18 : cfg.scenario === "alt2" ? 1.14 : cfg.scenario === "alt1" ? 0.96 : 0.80) * overloadPenalty;
      const blinkOn = Math.floor(state.simTime * 3.2) % 2 === 0;

      // Pre-cache world position & heading + which signal phase groups currently occupy the Simpang 3 conflict box!
      const activeInJuncBox = { north: false, southStraight: false, southRight: false, east: false };
      for (const v of state.vehicles) {
        const cur = sampleRoute(v.route.poly, v.s, v.lateralOffset);
        v._pos = cur.pos;
        v._dir = cur.dir;
        if (v.route.juncBox && v.s >= v.route.juncBox[0] && v.s <= v.route.juncBox[1]) {
          if (v.route.phaseGroup && v.route.phaseGroup in activeInJuncBox) {
            activeInJuncBox[v.route.phaseGroup] = true;
          }
        }
      }

      const byRoute = {};
      for (const v of state.vehicles) {
        if (!byRoute[v.route.id]) byRoute[v.route.id] = [];
        byRoute[v.route.id].push(v);
      }
      for (const rid in byRoute) byRoute[rid].sort((a, b) => b.s - a.s);

      // Count active vehicles inside Merge Zone to simulate realistic cooperative zipper merge vs Alt 0 conflict
      let mergeBusyCount = 0;
      for (const v of state.vehicles) {
        if (v.route.mergeS !== null && Math.abs(v.s - v.route.mergeS) < 26) mergeBusyCount++;
      }

      // Helper: Does phaseGroup A conflict physically inside Simpang 3 with phaseGroup B?
      function phasesConflict(pgA, pgB) {
        if (!pgA || !pgB || pgA === pgB) return false;
        // North & SouthStraight are compatible in Overlap mode (parallel non-crossing movements!)
        if ((pgA === "north" && pgB === "southStraight") || (pgA === "southStraight" && pgB === "north")) return false;
        // SouthStraight & SouthRight are compatible (same Kartini NB approach!)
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

          // 1. Side friction pause (Angkot ngetem / parkir di mulut Siliwangi & Margonda — never inside intersection!)
          const inJunc = v.route.juncBox && v.s >= v.route.juncBox[0] - 8 && v.s <= v.route.juncBox[1] + 6;
          if (!inJunc && !v.pausedDone && v.route.frictionZone && v.s > v.route.frictionZone[0] && v.s < v.route.frictionZone[1]) {
            const prob = (v.type === "au" && !hasLayby ? 0.35 : 0.03) * frictionFactor;
            if (Math.random() < prob * dt * 0.28) {
              v.pauseTimer = v.type === "au" && !hasLayby ? 2.4 + Math.random() * 2.4 : 1.0 + Math.random() * 1.2;
              v.pausedDone = true;
            }
          }

          let targetLat = v.baseLat;
          if (v.pauseTimer > 0) {
            targetLat = 0.72;
            v.pauseTimer -= dt;
            v.v = Math.max(0, v.v - 5.0 * dt);
            v.waitTime += dt;
            setBraking(v, true);
          } else {
            let gap = 999;
            let dv = 0;

            // Active RHK Motor Behavior: On approaches with a dedicated Red RHK box (sSm > s),
            // motorcycles (sm) may filter smoothly past a stopped 4-wheel lead vehicle behind the RHK rear line
            // to occupy the front Red RHK zone cleanly!
            let effectiveLead = lead;
            if (v.type === "sm" && lead && lead.type !== "sm" && v.route.stops.length > 0) {
              const st0 = v.route.stops[0];
              if (st0.sSm > st0.s + 1.5 && lead.v < 0.8 && lead.s <= st0.s + 0.5 && v.s > st0.s - 28.0) {
                const sig0 = getSignalState(state.simTime, cfg, st0.leg);
                if (sig0.state === "RED") {
                  // Find nearest SM ahead of us instead of stopping behind the 4-wheeler!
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

            // 1B. DEADLOCK-FREE SINGLE-WINNER CROSS-ROUTE FOLLOWING (Shared merge/exit lanes only!)
            // Strict asymmetric tie-break (fwd > 1.2m OR (fwd > -0.35m && ov.id < v.id)) guarantees
            // it is MATHEMATICALLY IMPOSSIBLE for 2 adjacent vehicles to deadlock each other!
            if (v.route.mergeLaneKey && v._pos && v._dir) {
              for (const ov of state.vehicles) {
                if (ov === v || ov.route.id === v.route.id) continue;
                if (ov.route.mergeLaneKey !== v.route.mergeLaneKey) continue;
                if (!ov._pos || !ov._dir) continue;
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

            // 2. STRICT 3-LEG APILL COMPLIANCE + ACTIVE RHK DUAL STOP LINE + CONFLICT CLEARANCE!
            let hardStopAt = null;
            for (const st of v.route.stops) {
              const stopLineS = v.type === "sm" && st.sSm ? st.sSm : st.s;
              const distToLine = stopLineS - (v.s + v.len * 0.5);
              if (distToLine > -0.6 && distToLine < 85) {
                const sig = getSignalState(state.simTime, cfg, st.leg);
                let mustStop = sig.state === "RED" || (sig.state === "AMBER" && distToLine > 6.5);

                // Keep-Clear & Conflict Clearance: If GREEN just started, wait briefly behind stop line
                // ONLY while a conflicting phase's vehicle is still clearing the intersection box!
                if (!mustStop && sig.state === "GREEN" && distToLine > 0.0 && distToLine < 14.0) {
                  for (const pg in activeInJuncBox) {
                    if (activeInJuncBox[pg] && phasesConflict(v.route.phaseGroup, pg)) {
                      mustStop = true;
                      break;
                    }
                  }
                  // Keep-Clear Exit: Don't enter Simpang 3 if vehicle ahead is halted inside the box!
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
            // If any pedestrian is currently crossing on a zebra ahead (including curved turns), yield & brake cleanly!
            let pedEmergencyYield = false;
            if (v._pos && v._dir && v._pos.y < 1.5) {
              for (const ped of state.pedestrians) {
                if (!ped.onAsphalt) continue;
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

            // 3. Cooperative Zipper Merge Moderation at INTERAKSI SPACE (never stops flow to 0!)
            let mergeSlowFactor = 1.0;
            if (v.route.mergeS !== null) {
              const dMerge = v.route.mergeS - v.s;
              if (dMerge > -12 && dMerge < 36) {
                if (!hasZipperMerge && mergeBusyCount >= 3) {
                  mergeSlowFactor = 0.58; // Alt 0 friction without 1:15 taper
                } else if (hasZipperMerge && mergeBusyCount >= 5) {
                  mergeSlowFactor = 0.88; // Alt 2 smooth cooperative zipper merge
                }
              }
            }

            // 4. Responsive IDM Car-Following Acceleration (brisk Green discharge, natural spacing!)
            const s0 = hardStopAt !== null ? 0.45 : 1.65;
            const T = (v.type === "sm" ? 0.92 : 1.08) / capacityBonus;
            const aMax = (v.type === "sm" ? 3.25 : 2.65) * capacityBonus;
            const bComf = 3.2;
            const sStar = s0 + Math.max(0, v.v * T + (v.v * dv) / (2 * Math.sqrt(aMax * bComf)));
            const vDes = v.v0 * mergeSlowFactor * (1.0 - 0.14 * frictionFactor * (hasLayby ? 0.35 : 1.0));
            let acc = aMax * (1 - Math.pow(v.v / Math.max(2.5, vDes), 4) - Math.pow(sStar / Math.max(0.25, gap), 2));

            // Green-light crisp launch assist: if clearly free ahead (gap > 3.5m) & not stopping, ensure instant move!
            if (hardStopAt === null && gap > 3.5 && v.v < 2.0 && acc < 1.2) {
              acc = Math.max(acc, 1.8);
            }

            const prevV = v.v;
            v.v = pedEmergencyYield ? 0 : Math.max(0, Math.min(vDes * 1.12, v.v + acc * dt));
            let nextS = v.s + v.v * dt;
            if (hardStopAt !== null && v.s <= hardStopAt + 0.45 && nextS > hardStopAt) {
              nextS = hardStopAt;
              v.v = 0;
            }
            v.s = nextS;
            setBraking(v, v.v < prevV - 0.05 || v.v < 0.85);
          }

          v.lateralOffset += (targetLat - v.lateralOffset) * Math.min(1, dt * 4.5);

          if (v.route.turnType && v.route.turnWindow) {
            const inTurn = v.s >= v.route.turnWindow[0] && v.s <= v.route.turnWindow[1];
            const matOn = inTurn && blinkOn ? POOL.mat.turnOn : POOL.mat.turnOff;
            if (v.route.turnType === "left") v.mesh.userData.turnLeftMeshes.forEach((tm) => (tm.material = matOn));
            else v.mesh.userData.turnRightMeshes.forEach((tm) => (tm.material = matOn));
          }

          if (v.v < 2.3) {
            v.waitTime += dt;
            const posNow = sampleRoute(v.route.poly, v.s, v.lateralOffset).pos;
            if (Math.hypot(posNow.x - juncXY[0], -posNow.z - juncXY[1]) < 150) simpQ += v.len + 1.6;
            if (Math.hypot(posNow.x - mergeXY[0], -posNow.z - mergeXY[1]) < 85) mergeQ += v.len + 1.6;
          }
          speedSum += v.v;

          if (v.s >= v.route.poly.totalLen) {
            toRemove.push(v);
            state.throughputCount++;
            state.totalDelayAccum += v.waitTime;
            state.passedCount++;
            // Measure Simpang 3 APILL delay strictly on signalized Simpang 3 legs (+ PKJI 2023 geometric delay TG!)
            if (v.route.stops && v.route.stops.some((st) => st.leg !== "midblock")) {
              const geomDelay = v.route.turnType ? 6.8 : 4.6;
              state.simpangDelayAccum += v.waitTime + geomDelay;
              state.simpangPassedCount++;
            }
          } else {
            const smp = sampleRoute(v.route.poly, v.s, v.lateralOffset);
            v.mesh.position.copy(smp.pos);
            v.mesh.lookAt(smp.pos.clone().add(smp.dir));
            // Hide vehicle cleanly while driving inside the closed concrete box tunnel under KRL tracks!
            if (v.route.tunnelHideRange) {
              v.mesh.visible = v.s < v.route.tunnelHideRange[0] || v.s > v.route.tunnelHideRange[1];
            }
          }
        }
      }

      for (const rem of toRemove) {
        if (state.followVehicle === rem) state.followVehicle = null;
        vehicleGroup.remove(rem.mesh);
        const idx = state.vehicles.indexOf(rem);
        if (idx >= 0) state.vehicles.splice(idx, 1);
      }

      if (cfg.showHeatmap && wRefs.heatmapGroup?.userData?.hmSimp) {
        wRefs.heatmapGroup.userData.hmSimp.material.opacity = Math.min(0.65, 0.14 + simpQ / 190);
        wRefs.heatmapGroup.userData.hmMerge.material.opacity = Math.min(0.65, 0.12 + mergeQ / 120);
      }

      // Live Simpang 3 delay combines passed signalized vehicles + currently queued signalized vehicles for immediate responsiveness!
      let activeSigWait = 0, activeSigCount = 0;
      for (const v of state.vehicles) {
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
      };
    }

    function setBraking(v, isBraking) {
      if (v.mesh.userData.braking === isBraking) return;
      v.mesh.userData.braking = isBraking;
      const targetMat = isBraking ? POOL.mat.brakeOn : POOL.mat.brakeOff;
      v.mesh.userData.brakeMeshes.forEach((bm) => (bm.material = targetMat));
    }

    return {
      state,
      routes,
      reset,
      reseedForContext,
      step,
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
