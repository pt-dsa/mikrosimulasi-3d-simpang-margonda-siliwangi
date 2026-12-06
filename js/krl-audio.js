/* ============================================================================
   KAJIAN 1 - REALISTIC HYBRID KRL COMMUTER LINE AUDIO ENGINE (v5.7)
   1. Real Wikimedia Commons CC-licensed audio samples:
      - assets/audio/krl_train_pass.mp3 (Electric commuter train passing loop)
      - assets/audio/krl_train_horn.mp3 (Authentic Tokyo Metro 6000 KRL horn!)
   2. Web Audio API 3D spatialization: real-time Doppler playbackRate, stereo
      panning, distance-adaptive lowpass filter, & DynamicsCompressor for
      loud, crisp, distortion-free playback (default ON).
   3. Seamless fallback to VVVF electric traction + warm flute-chime KRL horn
      synthesis (ZERO car/truck horn tones) while samples load or if unavailable.
   ============================================================================ */

(function () {
  "use strict";
  window.SIM3D = window.SIM3D || {};

  const STORAGE_KEY = "sim3d-ms-krl-audio-v2";
  const PASS_SAMPLE_URL = "./assets/audio/krl_train_pass.mp3";
  const HORN_SAMPLE_URL = "./assets/audio/krl_train_horn.mp3";
  const BRIDGE_X = -163.21;
  const BRIDGE_Z = 72.22; // -(-72.22)
  const MAX_AUDIBLE_DIST = 440.0;
  const SPEED_OF_SOUND = 343.0;
  const RAIL_JOINT_SPACING_M = 18.0;
  const BOGIE_DELAY_S = 0.12;

  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let panner = null;

  // Real sample nodes
  let passBuffer = null;
  let hornBuffer = null;
  let passSampleSrc = null;
  let passSampleGain = null;
  let passSampleLp = null;
  let samplesRequested = false;

  // Fallback synthesis nodes (muted automatically once passBuffer is active)
  let synthBusGain = null;
  let rumbleLp = null;
  let humOsc1 = null;
  let humOsc2 = null;
  let noiseBuf = null;
  let clickBuf = null;

  const state = {
    enabled: true,
    unlocked: false,
    samplePassLoaded: false,
    sampleHornLoaded: false,
    sampleLoaded: false,
    nearestDistM: 9999,
    dopplerRatio: 1.0,
    activeGain: 0.0,
    hornCount: 0,
    clackCount: 0,
    lastJointIdx: [-1, -1],
    lastHornAt: [-999, -999],
  };

  // Default ON unless explicitly muted by the user in v5.7+
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "off") state.enabled = false;
  } catch (e) {}

  function createFallbackBuffers(audioCtx) {
    const sr = audioCtx.sampleRate;
    const len = Math.floor(sr * 4.0);
    const buf = audioCtx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.042 * white) / 1.042;
      data[i] = Math.max(-1, Math.min(1, lastOut * 3.8 + white * 0.16));
    }
    const fadeN = Math.min(2000, Math.floor(len * 0.05));
    for (let i = 0; i < fadeN; i++) {
      const w = i / fadeN;
      data[i] = data[i] * w + data[len - fadeN + i] * (1 - w);
    }

    const clen = Math.floor(sr * 0.048);
    const cbuf = audioCtx.createBuffer(1, clen, sr);
    const cdata = cbuf.getChannelData(0);
    for (let i = 0; i < clen; i++) {
      const env = Math.exp(-i / (sr * 0.012));
      cdata[i] = (Math.random() * 2 - 1) * env;
    }
    return { buf, cbuf };
  }

  function startRealPassLoop() {
    if (!ctx || !passBuffer || !passSampleLp || passSampleSrc) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = passBuffer;
      src.loop = true;
      src.playbackRate.value = state.dopplerRatio || 1.0;
      src.connect(passSampleLp);
      src.start(0);
      passSampleSrc = src;

      const now = ctx.currentTime;
      if (passSampleGain) passSampleGain.gain.setTargetAtTime(1.05, now, 0.18);
      if (synthBusGain) synthBusGain.gain.setTargetAtTime(0.0, now, 0.18);
    } catch (e) {}
  }

  async function loadRealSamples() {
    if (samplesRequested || !ctx) return;
    samplesRequested = true;
    const decodeFromUrl = async (url) => {
      const resp = await fetch(url, { cache: "force-cache" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const ab = await resp.arrayBuffer();
      return await ctx.decodeAudioData(ab);
    };

    try {
      const [pBuf, hBuf] = await Promise.allSettled([
        decodeFromUrl(PASS_SAMPLE_URL),
        decodeFromUrl(HORN_SAMPLE_URL),
      ]);
      if (pBuf.status === "fulfilled" && pBuf.value) {
        passBuffer = pBuf.value;
        state.samplePassLoaded = true;
        startRealPassLoop();
      }
      if (hBuf.status === "fulfilled" && hBuf.value) {
        hornBuffer = hBuf.value;
        state.sampleHornLoaded = true;
      }
      state.sampleLoaded = state.samplePassLoaded && state.sampleHornLoaded;
    } catch (e) {
      // Silent graceful fallback to VVVF synthesis
    }
  }

  function ensureGraph() {
    if (ctx) {
      if (!samplesRequested) loadRealSamples();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      const bufs = createFallbackBuffers(ctx);
      noiseBuf = bufs.buf;
      clickBuf = bufs.cbuf;

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.0;

      // DynamicsCompressor keeps boosted volume loud & clear with 0 clipping
      if (typeof ctx.createDynamicsCompressor === "function") {
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -10;
        compressor.knee.value = 18;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.16;
        compressor.connect(masterGain);
      } else {
        compressor = masterGain;
      }
      masterGain.connect(ctx.destination);

      if (typeof ctx.createStereoPanner === "function") {
        panner = ctx.createStereoPanner();
        panner.pan.value = 0.0;
        panner.connect(compressor);
      } else {
        panner = compressor;
      }

      // Real sample path: passSampleSrc -> passSampleLp -> passSampleGain -> panner
      passSampleLp = ctx.createBiquadFilter();
      passSampleLp.type = "lowpass";
      passSampleLp.frequency.value = 5200;
      passSampleLp.Q.value = 0.7;
      passSampleGain = ctx.createGain();
      passSampleGain.gain.value = 0.0;
      passSampleLp.connect(passSampleGain);
      passSampleGain.connect(panner);

      // Fallback VVVF + rail-rumble synthesis bus (active until real MP3 decodes)
      synthBusGain = ctx.createGain();
      synthBusGain.gain.value = 0.85;
      synthBusGain.connect(panner);

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      rumbleLp = ctx.createBiquadFilter();
      rumbleLp.type = "lowpass";
      rumbleLp.frequency.value = 210;
      rumbleLp.Q.value = 0.9;
      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.56;
      noiseSrc.connect(rumbleLp);
      rumbleLp.connect(rumbleGain);
      rumbleGain.connect(synthBusGain);

      const flangeBp = ctx.createBiquadFilter();
      flangeBp.type = "bandpass";
      flangeBp.frequency.value = 1280;
      flangeBp.Q.value = 1.4;
      const flangeGain = ctx.createGain();
      flangeGain.gain.value = 0.14;
      noiseSrc.connect(flangeBp);
      flangeBp.connect(flangeGain);
      flangeGain.connect(synthBusGain);
      noiseSrc.start(0);

      // VVVF electric motor traction harmonic hum (warm triangle/sine)
      const humLp = ctx.createBiquadFilter();
      humLp.type = "lowpass";
      humLp.frequency.value = 460;
      const humGain = ctx.createGain();
      humGain.gain.value = 0.065;
      humOsc1 = ctx.createOscillator();
      humOsc1.type = "triangle";
      humOsc1.frequency.value = 156;
      humOsc2 = ctx.createOscillator();
      humOsc2.type = "sine";
      humOsc2.frequency.value = 312;
      humOsc1.connect(humLp);
      humOsc2.connect(humLp);
      humLp.connect(humGain);
      humGain.connect(synthBusGain);
      humOsc1.start(0);
      humOsc2.start(0);

      loadRealSamples();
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
        if (passBuffer && !passSampleSrc) startRealPassLoop();
      }).catch(() => {});
    } else {
      state.unlocked = ctx.state === "running";
      if (passBuffer && !passSampleSrc) startRealPassLoop();
    }
    return state.unlocked;
  }

  function triggerSingleClack(startTime, vol) {
    if (!ctx || !panner || vol < 0.006) return;
    const scale = state.samplePassLoaded ? 0.42 : 1.0;
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(132, startTime);
    osc.frequency.exponentialRampToValueAtTime(56, startTime + 0.072);
    og.gain.setValueAtTime(0.0001, startTime);
    og.gain.linearRampToValueAtTime(vol * 0.32 * scale, startTime + 0.005);
    og.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.085);
    osc.connect(og);
    og.connect(panner);
    osc.start(startTime);
    osc.stop(startTime + 0.09);

    if (clickBuf) {
      const src = ctx.createBufferSource();
      src.buffer = clickBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1120;
      bp.Q.value = 1.9;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(vol * 0.16 * scale, startTime);
      cg.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.044);
      src.connect(bp);
      bp.connect(cg);
      cg.connect(panner);
      src.start(startTime);
    }
  }

  function triggerRailJointDoubleClack(attenGain, speedScale) {
    if (!ctx || ctx.state !== "running") return;
    const t0 = ctx.currentTime + 0.005;
    const gap = Math.max(0.055, Math.min(0.15, BOGIE_DELAY_S / Math.max(0.6, speedScale)));
    triggerSingleClack(t0, attenGain);
    triggerSingleClack(t0 + gap, attenGain * 0.88);
    state.clackCount++;
  }

  function triggerBridgeHorn(attenGain, doppler = 1.0) {
    if (!ctx || ctx.state !== "running" || attenGain < 0.025) return;
    const t0 = ctx.currentTime + 0.01;

    if (hornBuffer) {
      // Authentic Tokyo Metro 6000 KRL Commuter Line Horn!
      const src = ctx.createBufferSource();
      src.buffer = hornBuffer;
      src.playbackRate.setValueAtTime(Math.max(0.92, Math.min(1.08, doppler)), t0);

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1600 + 4800 * attenGain, t0);

      const hg = ctx.createGain();
      const peak = Math.min(0.86, 0.24 + 0.62 * attenGain);
      hg.gain.setValueAtTime(0.001, t0);
      hg.gain.linearRampToValueAtTime(peak, t0 + 0.04);
      hg.gain.setValueAtTime(peak, t0 + Math.max(0.4, hornBuffer.duration - 0.24));
      hg.gain.exponentialRampToValueAtTime(0.001, t0 + hornBuffer.duration);

      src.connect(lp);
      lp.connect(hg);
      hg.connect(panner);
      src.start(t0);
      state.hornCount++;
      return;
    }

    // Graceful fallback: warm Japanese EMU air-whistle flute chime (F4 + C5 harmonic, NOT car/truck sawtooth)
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1480;
    const hg = ctx.createGain();
    const peak = Math.min(0.28, 0.22 * attenGain);
    hg.gain.setValueAtTime(0.0001, t0);
    hg.gain.linearRampToValueAtTime(peak, t0 + 0.09);
    hg.gain.setValueAtTime(peak * 0.94, t0 + 0.92);
    hg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.42);
    lp.connect(hg);
    hg.connect(panner);

    [
      { freq: 349.2 * doppler, type: "triangle", g: 0.65 },
      { freq: 611.0 * doppler, type: "sine", g: 0.38 },
      { freq: 698.5 * doppler, type: "sine", g: 0.22 },
    ].forEach((tone) => {
      const osc = ctx.createOscillator();
      const tg = ctx.createGain();
      osc.type = tone.type;
      osc.frequency.setValueAtTime(tone.freq, t0);
      tg.gain.value = tone.g;
      osc.connect(tg);
      tg.connect(lp);
      osc.start(t0);
      osc.stop(t0 + 1.48);
    });
    state.hornCount++;
  }

  function silence() {
    state.activeGain = 0;
    if (ctx && masterGain && ctx.state === "running") {
      masterGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.07);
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

      // Authentic KRL bridge horn when lead cab approaches Underpass Dewi Sartika overpass
      if (leadWorld && speedMul <= 3 && state.enabled && ctx && ctx.state === "running") {
        const dBridge = Math.hypot(leadWorld.x - BRIDGE_X, leadWorld.z - BRIDGE_Z);
        if (dBridge < 34 && nowPerf - state.lastHornAt[tIdx] > 15.0) {
          state.lastHornAt[tIdx] = nowPerf;
          const bDist = Math.hypot(leadWorld.x - camPos.x, 1.8 - camPos.y, leadWorld.z - camPos.z);
          const bAtten = Math.pow(Math.max(0, 1 - bDist / (MAX_AUDIBLE_DIST * 1.2)), 1.3);
          if (bAtten > 0.04) triggerBridgeHorn(bAtten, state.dopplerRatio || 1.0);
        }
      }

      if (bestCarPos && bestDist < MAX_AUDIBLE_DIST && speedMul <= 3) {
        const jIdx = Math.floor(tr.headS / RAIL_JOINT_SPACING_M);
        if (state.lastJointIdx[tIdx] !== -1 && jIdx !== state.lastJointIdx[tIdx]) {
          const atten = Math.pow(Math.max(0, 1 - bestDist / MAX_AUDIBLE_DIST), 1.45);
          if (state.enabled && ctx && ctx.state === "running" && atten > 0.04) {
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

    let doppler = 1.0;
    if (bestVel && bestDist > 0.5) {
      const ux = (bestCarPos.x - camPos.x) / bestDist;
      const uz = (bestCarPos.z - camPos.z) / bestDist;
      const vAway = bestVel.x * ux + bestVel.z * uz;
      doppler = Math.max(0.9, Math.min(1.12, SPEED_OF_SOUND / (SPEED_OF_SOUND + vAway)));
    }
    state.dopplerRatio = doppler;

    const speedDamp = speedMul > 3 ? Math.max(0.2, 1.0 - (speedMul - 3) * 0.16) : 1.0;
    const distAtten = Math.pow(Math.max(0, 1 - bestDist / MAX_AUDIBLE_DIST), 1.35);
    // Boosted natural commuter volume (~2.2x louder than v5.5, compressor-protected)
    const targetGain = Math.min(0.92, distAtten * 0.90 * speedDamp);
    state.activeGain = targetGain;

    if (!ctx || ctx.state !== "running") return;
    state.unlocked = true;

    const now = ctx.currentTime;
    masterGain.gain.setTargetAtTime(targetGain, now, 0.07);

    // Distance-adaptive brightness + real-time 3D Doppler pitch on real KRL pass sample
    if (passSampleLp) {
      const cutoff = 1200 + 7800 * distAtten;
      passSampleLp.frequency.setTargetAtTime(cutoff, now, 0.08);
    }
    if (passSampleSrc) {
      passSampleSrc.playbackRate.setTargetAtTime(doppler, now, 0.08);
    }
    if (rumbleLp) rumbleLp.frequency.setTargetAtTime(195 * doppler, now, 0.08);
    if (humOsc1) humOsc1.frequency.setTargetAtTime(156 * doppler, now, 0.08);
    if (humOsc2) humOsc2.frequency.setTargetAtTime(312 * doppler, now, 0.08);

    if (panner && typeof panner.pan !== "undefined" && camDir) {
      const fx = camDir.x, fz = camDir.z;
      const fLen = Math.hypot(fx, fz) || 1;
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
