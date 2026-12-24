(() => {
  'use strict';

  const SAVE_KEY = 'webbiesocial.artfactory.v1';
  const defaultLook = { skin: '#a66d49', hair: '#302520', jacket: '#b15a39', hairStyle: 'crop' };
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const number = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
  const catalog = () => Array.isArray(window['WebbieArt']) ? window['WebbieArt'] : [];
  const getArt = id => catalog().find(art => art.id === id);
  const list = value => Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string' || Number.isFinite(id)))] : [];

  function initialState() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch { saved = {}; }
    const distance = Math.max(0, number(saved.distance));
    const installed = Object.fromEntries(Object.entries(saved.installed || {}).filter(([slot, id]) =>
      /^\d+$/.test(slot) && (typeof id === 'string' || Number.isFinite(id))));
    const seen = list(saved.seen);
    return {
      mode: saved.mode === 'curate' ? 'curate' : 'walk',
      playing: false, moving: false, speed: 0, walkTime: 0, distance,
      strafe: clamp(number(saved.strafe), -3.08, 3.08), yaw: 0, pitch: 0,
      autoWalk: saved.autoWalk === true, sound: saved.sound === true,
      camera: saved.camera === 'first' ? 'first' : 'third',
      look: { ...defaultLook, ...(saved.look && typeof saved.look === 'object' ? saved.look : {}) },
      installed, seen, collection: list(saved.collection),
      selectedSlot: 0, nearSlot: false, side: 'left', selectedArt: null, nearbyArt: null,
      totals: {
        distance: Math.max(0, number(saved.totals?.distance, distance)),
        best: Math.max(distance, number(saved.totals?.best)),
        visited: seen.length,
        hung: Math.max(Object.keys(installed).length, number(saved.totals?.hung))
      },
    };
  }

  class GalleryAudio {
    active=false; music=null;
    enable(){this.active=true;const url=window.WebbieAudioAssets?.music;if(url){this.music??=new Audio(url);this.music.loop=true;this.music.volume=.42;this.music.play().catch(()=>{});}}
    hush(){this.active=false;this.music?.pause();}
    tick(){}
    cue(kind){const url=window.WebbieAudioAssets?.[kind];if(url&&this.active){const clip=new Audio(url);clip.volume=.4;clip.play().catch(()=>{});}}
    step(){this.cue('step');}
  }
  class WebbieGame {
    state = initialState();
    inputs = new Set();
    audio = new GalleryAudio();
    onChange; onEvent;
    uiTimer = 0; saveTimer = 0; stepMeters = 0; dirty = false;
    lastBand = 0; side = 0;
    onHide = () => this.pause();
    onVisibility = () => { if (document.hidden) this.pause(); };

    constructor({onChange = (_state) => {}, onEvent = (_event) => {}} = {}) {
      this.onChange = onChange;
      this.onEvent = onEvent;
      this.lastBand = Math.floor(this.state.totals.best / 100);
      this.refreshSlot();
      window.addEventListener('pagehide', this.onHide);
      document.addEventListener('visibilitychange', this.onVisibility);
    }

    refreshSlot() {
      const s = this.state;
      const bay = Math.max(0, Math.round((s.distance - 3) / 8));
      if (Math.sin(s.yaw) > 0.2) this.side = 1;
      else if (Math.sin(s.yaw) < -0.2) this.side = 0;
      else if (s.strafe > 0.4) this.side = 1;
      else if (s.strafe < -0.4) this.side = 0;
      const slot = bay * 2 + this.side;
      s.selectedSlot = slot;
      s.side = this.side ? 'right' : 'left';
      s.nearSlot = Math.abs(s.distance - (bay * 8 + 3)) <= 3.5;
      const art = catalog();
      s.nearbyArt = s.mode === 'curate' ? getArt(s.installed[slot]) || null : art[slot % art.length] || null;
    }

    changed(save = false) {
      if (save) this.persist();
      this.onChange(this.state);
    }

    emit(type, message, extra = {}) {
      this.onEvent({ type, message, ...extra });
    }

    persist() {
      const {mode, distance, strafe, autoWalk, sound, camera, look, installed, seen, collection, totals} = this.state;
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({mode, distance, strafe, autoWalk, sound, camera, look, installed, seen, collection, totals}));
        this.dirty = false;
      } catch { /* The gallery also runs in browsers that disable local storage. */ }
    }

    start() {
      const s = this.state;
      s.playing = true;
      if (s.sound) this.audio.enable();
      this.refreshSlot();
      this.changed();
    }

    clearControls() { this.inputs.clear(); }

    pause() {
      this.state.playing = false;
      this.state.moving = false;
      this.state.speed = 0;
      this.clearControls();
      this.audio.hush();
      this.changed(true);
    }

    control(name, down) {
      if (down && this.state.playing) this.inputs.add(name);
      else this.inputs.delete(name);
    }

    look(dx, dy) {
      const s = this.state;
      if (!s.playing) return;
      s.yaw = Math.atan2(Math.sin(s.yaw + number(dx)), Math.cos(s.yaw + number(dx)));
      s.pitch = clamp(s.pitch + number(dy), -0.72, 0.72);
      this.refreshSlot();
    }

    setMode(mode) {
      if (mode !== 'walk' && mode !== 'curate') return;
      const s = this.state;
      if (s.mode !== mode) {
        s.mode = mode;
        s.selectedArt = null;
        this.clearControls();
      }
      this.refreshSlot();
      this.changed(true);
    }

    setLook(look) {
      if (look && typeof look === 'object') {
        this.state.look = {...this.state.look, ...look};
        this.changed(true);
      }
    }

    setCamera(camera) {
      this.state.camera = camera === 'first' ? 'first' : 'third';
      this.changed(true);
    }

    setSound(on) {
      this.state.sound = Boolean(on);
      if (on) this.audio.enable();
      else this.audio.hush();
      this.changed(true);
    }

    setAutoWalk(on) {
      this.state.autoWalk = Boolean(on);
      this.changed(true);
    }

    discover(art) {
      if (!art || this.state.seen.includes(art.id)) return;
      this.state.seen.push(art.id);
      this.state.totals.visited = this.state.seen.length;
      this.dirty = true;
      this.emit('discovery', 'Discovered ' + art.title, {art});
    }

    removeSaved(id){this.state.collection=this.state.collection.filter(item=>item!==id);this.changed(true);}
    startAmbient(){if(this.state.sound)this.audio.enable();}
    ambientTick(){}
    collectArt(id) {
      const art = getArt(id);
      if (!art || this.state.collection.includes(id)) return false;
      this.discover(art);
      this.state.collection.push(id);
      this.audio.cue('collect');
      this.changed(true);
      this.emit('collect', 'Saved ' + art.title + ' to your collection', {art});
      return true;
    }

    chooseArt(id) {
      const art = getArt(id);
      if (!art) return false;
      this.state.selectedArt = id;
      this.audio.cue('choose');
      this.changed();
      return true;
    }

    interact() {
      const s = this.state;
      this.refreshSlot();
      const slot = s.selectedSlot;
      if (!s.nearSlot) {
        this.emit('hint', 'Move a little closer to a frame.', {slot});
        return 'hint';
      }
      if (s.mode === 'curate') {
        const art = getArt(s.selectedArt);
        if (!art) {
          this.emit('choose', 'Choose a work to hang', {slot, art: s.nearbyArt});
          return 'choose';
        }
        const changed = s.installed[slot] !== art.id;
        s.installed[slot] = art.id;
        s.selectedArt = null;
        s.nearbyArt = art;
        if (changed) s.totals.hung++;
        this.discover(art);
        this.audio.cue('hung');
        this.changed(true);
        this.emit('hung', art.title + ' is on the wall', {art, slot});
        return 'hung';
      }
      if (s.nearbyArt) {
        this.discover(s.nearbyArt);
        this.changed(true);
        this.emit('inspect', s.nearbyArt.title, {art: s.nearbyArt, slot});
        return 'inspect';
      }
      return null;
    }

    tick(elapsed) {
      const s = this.state;
      if (!s.playing) return;
      const dt = clamp(number(elapsed), 0, 0.12);
      this.audio.tick(s.mode);
      const pressed = name => this.inputs.has(name) ? 1 : 0;
      const turn = pressed('turnRight') - pressed('turnLeft');
      if (turn) this.look(turn * dt * 1.55, 0);
      const back = pressed('back');
      const forward = (pressed('forward') || (s.autoWalk && !back ? 1 : 0)) - back;
      const right = pressed('right') - pressed('left');
      const scale = Math.max(1, Math.hypot(forward, right));
      const running = this.inputs.has('run');
      const stride = (running ? 4.8 : 2.5) * dt / scale;
      const prevDist = s.distance, prevX = s.strafe;
      s.distance = Math.max(0, s.distance + (forward * Math.cos(s.yaw) - right * Math.sin(s.yaw)) * stride);
      s.strafe = clamp(s.strafe + (forward * Math.sin(s.yaw) + right * Math.cos(s.yaw)) * stride, -3.08, 3.08);
      const traveled = Math.hypot(s.distance - prevDist, s.strafe - prevX);
      s.moving = traveled > 1e-5;
      s.speed = dt ? traveled / dt : 0;
      if (s.moving) { s.avatarYaw=Math.atan2(s.strafe-prevX,s.distance-prevDist);
        this.dirty = true;
        this.stepMeters += traveled;
        s.walkTime += traveled;
        s.totals.distance += traveled;
        s.totals.best = Math.max(s.totals.best, s.distance);
        if (this.stepMeters > (running ? 1.45 : 1.13)) {
          this.stepMeters %= running ? 1.45 : 1.13;
          this.audio.step(running);
        }
        const band = Math.floor(s.totals.best / 100);
        if (band > this.lastBand) {
          this.lastBand = band;
          this.audio.cue('milestone');
          this.emit('milestone', (band * 100) + ' metres explored', {distance: band * 100});
        }
      }
      this.refreshSlot();
      if (s.mode === 'walk' && s.nearSlot && (s.moving || Math.abs(s.yaw) > 0.16)) this.discover(s.nearbyArt);
      this.uiTimer += dt;
      this.saveTimer += dt;
      if (this.saveTimer >= 4 && this.dirty) { this.saveTimer = 0; this.persist(); }
      if (this.uiTimer >= 0.1) { this.uiTimer = 0; this.changed(); }
    }

    dispose() {
      this.pause();
      window.removeEventListener('pagehide', this.onHide);
      document.removeEventListener('visibilitychange', this.onVisibility);
      this.audio.ctx?.close().catch(() => {});
    }
  }

  window['WebbieGame'] = WebbieGame;
})();


