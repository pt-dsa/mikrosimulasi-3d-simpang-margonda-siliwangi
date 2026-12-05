/* ============================================================================
   KAJIAN 1 - NATURAL PROCEDURAL KRL COMMUTER LINE AUDIO ENGINE (v5.5)
   Web Audio API multi-layered synthesis (zero external audio dependencies):
   1. Steel-wheel-on-rail rolling rumble (filtered brown/pink noise)
   2. Rhythmic bogie rail-joint clack ("dug-dug... dug-dug") synced to travel
   3. Electric traction hum with real-time 3D Doppler pitch shift
   4. Polite distant commuter horn when lead cab crosses Underpass overpass
   ============================================================================ */

(function () {
  "use strict";
  window.SIM3D = window.SIM3D || {};

  const STORAGE_KEY = "sim3d-ms-krl-audio";
  const BRIDGE_X = -163.21;
  const BRIDGE_Z = 72.22; // -(-72.22)
  const MAX_AUDIBLE_DIST = 320.0;
  const SPEED_OF_SOUND = 343.0;
  const RAIL_JOINT_SPACING_M = 18.0;
  const BOGIE_DELAY_S = 0.125;

  let ctx = null;
  let masterGain = null;
  let panner = null;
  let rumbleGain = null;
  let rumbleLp = null;
  let flangeGain = null;
  let humGain = null;
  let humOsc1 = null;
  let humOsc2 = null;
  let noiseBuf = null;
  let clickBuf = null;

  const state = {
    enabled: true,
    unlocked: false,
    nearestDistM: 9999,
    dopplerRatio: 1.0,
    activeGain: 0.0,
    hornCount: 0,
    clackCount: 0,
    lastJointIdx: [-1, -1],
    lastHornAt: [-999, -999],
    prevNearestPos: null,
    lastDistRate: 0,
  };

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "off") state.enabled = false;
  } catch (e) {}

  function createNoiseBuffers(audioCtx) {
    // 4.5s seamless brown-pink noise loop for natural steel-rail rumble
    const sr = audioCtx.sampleRate;
    const len = Math.floor(sr * 4.5);
    const buf = audioCtx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.045 * white) / 1.045;
      data[i] = Math.max(-1, Math.min(1, lastOut * 3.6 + white * 0.14));
    }
    // Crossfade first/last 2000 samples so loop has 0 click
    const fadeN = Math.min(2000, Math.floor(len * 0.05));
    for (let i = 0; i < fadeN; i++) {
      const w = i / fadeN;
      data[i] = data[i] * w + data[len - fadeN + i] * (1 - w);
    }

    // Short 45ms crisp noise burst for rail-joint metallic contact
    const clen = Math.floor(sr * 0.045);
    const cbuf = audioCtx.createBuffer(1, clen, sr);
    const cdata = cbuf.getChannelData(0);
    for (let i = 0; i < clen; i++) {
      const env = Math.exp(-i / (sr * 0.011));
      cdata[i] = (Math.random() * 2 - 1) * env;
    }
    return { buf, cbuf };
  }

  function ensureGraph() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      const bufs = createNoiseBuffers(ctx);
      noiseBuf = bufs.buf;
      clickBuf = bufs.cbuf;

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.0;
      masterGain.connect(ctx.destination);

      if (typeof ctx.createStereoPanner === "function") {
        panner = ctx.createStereoPanner();
        panner.pan.value = 0.0;
        panner.connect(masterGain);
      } else {
        panner = masterGain;
      }

      // Layer 1: Rolling rumble + wheel-rail flange friction
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      rumbleLp = ctx.createBiquadFilter();
      rumbleLp.type = "lowpass";
      rumbleLp.frequency.value = 175;
      rumbleLp.Q.value = 0.85;
      rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.38;
      noiseSrc.connect(rumbleLp);
      rumbleLp.connect(rumbleGain);
      rumbleGain.connect(panner);

      const flangeBp = ctx.createBiquadFilter();
      flangeBp.type = "bandpass";
      flangeBp.frequency.value = 540;
      flangeBp.Q.value = 1.6;
      flangeGain = ctx.createGain();
      flangeGain.gain.value = 0.075;
      noiseSrc.connect(flangeBp);
      flangeBp.connect(flangeGain);
      flangeGain.connect(panner);

      noiseSrc.start(0);

      // Layer 2: Soft KRL electric traction hum (Doppler-modulated)
      const humLp = ctx.createBiquadFilter();
      humLp.type = "lowpass";
      humLp.frequency.value = 340;
      humGain = ctx.createGain();
      humGain.gain.value = 0.035;
      humOsc1 = ctx.createOscillator();
      humOsc1.type = "triangle";
      humOsc1.frequency.value = 114;
      humOsc2 = ctx.createOscillator();
      humOsc2.type = "sine";
      humOsc2.frequency.value = 228;
      humOsc1.connect(humLp);
      humOsc2.connect(humLp);
      humLp.connect(humGain);
      humGain.connect(panner);
      humOsc1.start(0);
      humOsc2.start(0);

      return true;
    } catch (e) {
      ctx = null;
      return false;
    }
  }

  function unlock() {
    if (!state.enabled) return false;
    if (!ensureGraph()) return false;
    if (ctx.state === "suspended") {
      ctx.resume().then(() => {
        state.unlocked = ctx.state === "running";
      }).catch(() => {});
    } else {
      state.unlocked = ctx.state === "running";
    }
    return state.unlocked;
  }

  function triggerSingleClack(startTime, vol) {
    if (!ctx || !panner || vol < 0.004) return;
    // Low bogie thud
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(142, startTime);
    osc.frequency.exponentialRampToValueAtTime(64, startTime + 0.068);
    og.gain.setValueAtTime(0.0001, startTime);
    og.gain.linearRampToValueAtTime(vol * 0.24, startTime + 0.005);
    og.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.078);
    osc.connect(og);
    og.connect(panner);
    osc.start(startTime);
    osc.stop(startTime + 0.085);

    // Subtle crisp steel click
    if (clickBuf) {
      const src = ctx.createBufferSource();
      src.buffer = clickBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 920;
      bp.Q.value = 1.8;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(vol * 0.11, startTime);
      cg.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.04);
      src.connect(bp);
      bp.connect(cg);
      cg.connect(panner);
      src.start(startTime);
    }
  }

  function triggerRailJointDoubleClack(attenGain, speedScale) {
    if (!ctx || ctx.state !== "running") return;
    const t0 = ctx.currentTime + 0.005;
    const gap = Math.max(0.06, Math.min(0.16, BOGIE_DELAY_S / Math.max(0.6, speedScale)));
    triggerSingleClack(t0, attenGain);
    triggerSingleClack(t0 + gap, attenGain * 0.88);
    state.clackCount++;
  }

  function triggerBridgeHorn(attenGain) {
    if (!ctx || ctx.state !== "running" || attenGain < 0.02) return;
    const t0 = ctx.currentTime + 0.01;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1120;
    const hg = ctx.createGain();
    const peak = Math.min(0.085, 0.062 * attenGain);
    hg.gain.setValueAtTime(0.0001, t0);
    hg.gain.linearRampToValueAtTime(peak, t0 + 0.055);
    hg.gain.setValueAtTime(peak * 0.92, t0 + 0.36);
    hg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.68);
    lp.connect(hg);
    hg.connect(panner);

    [370, 466].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, t0);
      osc.connect(lp);
      osc.start(t0);
      osc.stop(t0 + 0.72);
    });
    state.hornCount++;
  }

  function silence() {
    state.activeGain = 0;
    if (ctx && masterGain && ctx.state === "running") {
      masterGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.06);
    }
  }

  function setEnabled(on) {
    state.enabled = Boolean(on);
    try {
      localStorage.setItem(STORAGE_KEY, state.enabled ? "on" : "off");
    } catch (e) {}
    if (state.enabled) {
      unlock();
    } else {
      silence();
    }
    return state.enabled;
  }

  function update(params) {
    const {
      trains,
      camPos,
      camDir,
      playing,
      showKrl,
      speedMul,
      dt,
    } = params || {};

    if (!playing || !showKrl || !Array.isArray(trains) || trains.length === 0 || !camPos) {
      state.nearestDistM = 9999;
      silence();
      return;
    }

    let bestDist = Infinity;
    let bestCarPos = null;
    let bestVel = null;
    const nowPerf = performance.now() / 1000;

    for (let tIdx = 0; tIdx < trains.length; tIdx++) {
      const tr = trains[tIdx];
      if (!tr || !tr.trackHelper) continue;
      const totalTrack = tr.trackHelper.totalLen;

      // Sample visible cars (lead -> tail) to find closest acoustic point to camera
      let leadWorld = null;
      for (let i = 0; i < tr.carKinds.length; i++) {
        if (!tr.cars[i]?.visible) continue;
        const carS = Math.max(0.5, Math.min(totalTrack - 0.5, tr.headS - i * tr.carPitch));
        const smp = tr.trackHelper.sampleAtS(carS);
        if (i === 0) leadWorld = smp.pos;
        const dx = smp.pos.x - camPos.x;
        const dy = 1.6 - camPos.y;
        const dz = smp.pos.z - camPos.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < bestDist) {
          bestDist = dist;
          bestCarPos = smp.pos;
          bestVel = {
            x: smp.dir.x * tr.speedMs * (speedMul || 1),
            z: smp.dir.z * tr.speedMs * (speedMul || 1),
            speed: tr.speedMs * (speedMul || 1),
          };
        }
      }

      // Check bridge horn trigger (lead cab passing over Underpass bridge)
      if (leadWorld && speedMul <= 3 && state.enabled && ctx && ctx.state === "running") {
        const dBridge = Math.hypot(leadWorld.x - BRIDGE_X, leadWorld.z - BRIDGE_Z);
        if (dBridge < 26 && nowPerf - state.lastHornAt[tIdx] > 16.0) {
          state.lastHornAt[tIdx] = nowPerf;
          const bDist = Math.hypot(leadWorld.x - camPos.x, 1.8 - camPos.y, leadWorld.z - camPos.z);
          const bAtten = Math.pow(Math.max(0, 1 - bDist / (MAX_AUDIBLE_DIST * 1.15)), 1.6);
          if (bAtten > 0.03) triggerBridgeHorn(bAtten);
        }
      }

      // Track rail-joint clack index for trains within audible radius
      if (bestCarPos && bestDist < MAX_AUDIBLE_DIST && speedMul <= 3) {
        const jIdx = Math.floor(tr.headS / RAIL_JOINT_SPACING_M);
        if (state.lastJointIdx[tIdx] !== -1 && jIdx !== state.lastJointIdx[tIdx]) {
          const atten = Math.pow(Math.max(0, 1 - bestDist / MAX_AUDIBLE_DIST), 1.75);
          if (state.enabled && ctx && ctx.state === "running" && atten > 0.03) {
            triggerRailJointDoubleClack(atten, speedMul || 1);
          }
        }
        state.lastJointIdx[tIdx] = jIdx;
      }
    }

    state.nearestDistM = Number.isFinite(bestDist) ? bestDist : 9999;

    if (!bestCarPos || bestDist >= MAX_AUDIBLE_DIST || !state.enabled) {
      silence();
      return;
    }

    // Compute 3D Doppler ratio from radial velocity along line-of-sight to camera
    let doppler = 1.0;
    if (bestVel && bestDist > 0.5) {
      const ux = (bestCarPos.x - camPos.x) / bestDist;
      const uz = (bestCarPos.z - camPos.z) / bestDist;
      // vAway > 0 when train moves away from camera; < 0 when approaching
      const vAway = bestVel.x * ux + bestVel.z * uz;
      doppler = Math.max(0.88, Math.min(1.14, SPEED_OF_SOUND / (SPEED_OF_SOUND + vAway)));
    }
    state.dopplerRatio = doppler;

    // Distance attenuation + damp fast-forward (> 3x) so audio stays pleasant
    const speedDamp = speedMul > 3 ? Math.max(0.15, 1.0 - (speedMul - 3) * 0.18) : 1.0;
    const distAtten = Math.pow(Math.max(0, 1 - bestDist / MAX_AUDIBLE_DIST), 1.85);
    const targetGain = Math.min(0.45, distAtten * 0.42 * speedDamp);
    state.activeGain = targetGain;

    if (!ctx || ctx.state !== "running") return;
    state.unlocked = true;

    const now = ctx.currentTime;
    masterGain.gain.setTargetAtTime(targetGain, now, 0.08);
    if (rumbleLp) rumbleLp.frequency.setTargetAtTime(165 * doppler, now, 0.08);
    if (humOsc1) humOsc1.frequency.setTargetAtTime(114 * doppler, now, 0.08);
    if (humOsc2) humOsc2.frequency.setTargetAtTime(228 * doppler, now, 0.08);

    // Stereo panning based on camera right vector
    if (panner && typeof panner.pan !== "undefined" && camDir) {
      const fx = camDir.x, fz = camDir.z;
      const fLen = Math.hypot(fx, fz) || 1;
      // Right vector = normalize(forward x up) = (-fz/fLen, 0, fx/fLen)
      const rx = -fz / fLen;
      const rz = fx / fLen;
      const dx = bestCarPos.x - camPos.x;
      const dz = bestCarPos.z - camPos.z;
      const dH = Math.hypot(dx, dz) || 1;
      const panVal = Math.max(-0.85, Math.min(0.85, (dx * rx + dz * rz) / dH));
      panner.pan.setTargetAtTime(panVal, now, 0.06);
    }
  }

  window.SIM3D.KrlAudio = {
    get state() { return state; },
    unlock,
    setEnabled,
    update,
    silence,
  };
})();
