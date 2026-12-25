class RaceGame {
  constructor(canvas, minimapCanvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas.getContext('2d');
    this.callbacks = callbacks || {};

    this.state = 'idle'; // idle | countdown | racing | paused | finished
    this.track = null;
    this.cars = [];
    this.particles = [];
    this.skids = [];
    this.totalLaps = 3;

    this.keys = {};
    this.touchKeys = {};
    this.raceElapsedMs = 0;
    this.countdownTimer = 0;
    this.lastCountdownStep = -1;
    this.shakeAmount = 0;
    this.camera = { x: 0, y: 0, zoom: 1 };

    this.lastFrameTime = 0;
    this.rafId = null;

    this.bindInputs();
  }

  bindInputs() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys[code] = true;

      if (
        (this.state === 'racing' || this.state === 'countdown') &&
        ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)
      ) {
        e.preventDefault();
      }

      if (e.repeat) return;
      if (code === 'KeyP' || code === 'Escape') {
        if (this.state === 'racing') this.pause();
        else if (this.state === 'paused') this.resume();
      } else if (code === 'KeyR') {
        if (this.state === 'racing' || this.state === 'paused' || this.state === 'finished') {
          this.restart();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Key-up and touch-end events may go to another window after focus changes.
    const suspend = () => {
      this.keys = {};
      this.touchKeys = {};
      if (this.state === 'racing') this.pause();
    };
    window.addEventListener('blur', suspend);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) suspend();
    });
  }

  setTouchKey(name, pressed) {
    this.touchKeys[name] = pressed;
  }

  setup(trackConfig, playerCarConfig, playerColor, totalLaps = 3) {
    this.trackConfig = trackConfig;
    this.playerCarConfig = playerCarConfig;
    this.playerColor = playerColor || playerCarConfig.defaultColor;
    this.totalLaps = totalLaps;

    this.track = new RaceTrack(trackConfig);
    this.particles = [];
    this.skids = [];
    this.raceElapsedMs = 0;
    this.shakeAmount = 0;

    this.cars = [];
    const aiProfiles = window.APEX_DATA.aiDrivers;
    const otherCars = window.APEX_DATA.cars.filter((c) => c.id !== playerCarConfig.id);

    // Slot 3 (back right) or Slot 2 for player, AI in front slots
    const gridConfigs = [
      { isPlayer: false, spec: otherCars[0] || playerCarConfig, name: aiProfiles[0].name, color: aiProfiles[0].color, skill: 0.94 },
      { isPlayer: false, spec: otherCars[1] || playerCarConfig, name: aiProfiles[1].name, color: aiProfiles[1].color, skill: 0.90 },
      { isPlayer: false, spec: otherCars[2] || playerCarConfig, name: aiProfiles[2].name, color: aiProfiles[2].color, skill: 0.86 },
      { isPlayer: true, spec: playerCarConfig, name: 'YOU (' + playerCarConfig.name + ')', color: this.playerColor, skill: 1.0 }
    ];

    gridConfigs.forEach((cfg, idx) => {
      const slot = this.track.getStartGridSlot(idx);
      this.cars.push({
        id: cfg.isPlayer ? 'player' : 'ai_' + idx,
        isPlayer: cfg.isPlayer,
        name: cfg.name,
        spec: cfg.spec,
        color: cfg.color,
        skill: cfg.skill,
        x: slot.x,
        y: slot.y,
        vx: 0,
        vy: 0,
        angle: slot.angle,
        speed: 0,
        nitro: 100,
        isBoosting: false,
        isDrifting: false,
        laneOffset: (idx % 2 === 0 ? -1 : 1) * 26,
        segIndex: slot.segmentIndex,
        lap: 1,
        lapStartMs: 0,
        bestLapMs: null,
        lastLapMs: null,
        passedQ1: false,
        passedQ2: false,
        passedQ3: false,
        finished: false,
        finishTimeMs: null
      });
    });

    const player = this.getPlayerCar();
    this.camera.x = player.x;
    this.camera.y = player.y;
    this.camera.zoom = 1;

    this.state = 'idle';
    this.render();
    this.emitHud();
  }

  getPlayerCar() {
    return this.cars.find((c) => c.isPlayer) || this.cars[0];
  }

  startCountdown() {
    if (!this.track) return;
    window.raceAudio.init();
    this.setup(this.trackConfig, this.playerCarConfig, this.playerColor, this.totalLaps);
    this.state = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownStep = 4;
    this.startLoop();
  }

  restart() {
    this.startCountdown();
  }

  pause() {
    if (this.state !== 'racing') return;
    this.state = 'paused';
    window.raceAudio.updateEngine(0, false, false);
    if (this.callbacks.onPause) this.callbacks.onPause();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'racing';
    this.lastFrameTime = performance.now();
    if (this.callbacks.onResume) this.callbacks.onResume();
  }

  startLoop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.04, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.raceAudio.updateEngine(0, false, false);
  }

  update(dt) {
    if (this.state === 'idle' || this.state === 'paused') return;

    if (this.state === 'countdown') {
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer);
      if (step !== this.lastCountdownStep && step >= 0) {
        this.lastCountdownStep = step;
        if (step > 0) {
          window.raceAudio.playBeep(440, 0.14, 0.08);
        } else {
          window.raceAudio.playBeep(880, 0.28, 0.11);
        }
        if (this.callbacks.onCountdown) this.callbacks.onCountdown(step);
      }
      if (this.countdownTimer <= 0) {
        this.state = 'racing';
        if (this.callbacks.onCountdown) this.callbacks.onCountdown(-1);
      }
      this.emitHud();
      return;
    }

    if (this.state === 'racing') {
      this.raceElapsedMs += dt * 1000;
    }

    // Update each car
    for (const car of this.cars) {
      if (car.finished) {
        // AI-pilot finished car softly so it doesn't block finish line
        this.updateAIControl(car, dt, true);
      } else if (car.isPlayer && this.state === 'racing') {
        this.updatePlayerControl(car, dt);
      } else if (!car.isPlayer) {
        this.updateAIControl(car, dt, false);
      }
      this.integrateCarPhysics(car, dt);
      this.updateLapProgress(car);
    }

    this.resolveCarCollisions();
    this.updateParticles(dt);

    // Camera follow player with smooth speed lookahead
    const player = this.getPlayerCar();
    const speedRatio = Math.min(1.2, player.speed / player.spec.maxSpeed);
    const lookX = player.x + Math.cos(player.angle) * speedRatio * 95;
    const lookY = player.y + Math.sin(player.angle) * speedRatio * 95;
    const targetZoom = 1.04 - speedRatio * 0.16;

    this.camera.x += (lookX - this.camera.x) * Math.min(1, dt * 7.5);
    this.camera.y += (lookY - this.camera.y) * Math.min(1, dt * 7.5);
    this.camera.zoom += (targetZoom - this.camera.zoom) * Math.min(1, dt * 4);

    if (this.shakeAmount > 0) {
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 18);
    }

    window.raceAudio.updateEngine(
      player.speed / player.spec.maxSpeed,
      player.isBoosting,
      this.state === 'racing'
    );

    this.emitHud();
  }

  readPlayerInput() {
    const up = this.keys.KeyW || this.keys.ArrowUp || this.touchKeys.up;
    const down = this.keys.KeyS || this.keys.ArrowDown || this.touchKeys.brake;
    const left = this.keys.KeyA || this.keys.ArrowLeft || this.touchKeys.left;
    const right = this.keys.KeyD || this.keys.ArrowRight || this.touchKeys.right;
    const nitro = this.keys.Space || this.touchKeys.nitro;
    const drift = this.keys.ShiftLeft || this.keys.ShiftRight;
    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      nitro: !!nitro,
      drift: !!drift
    };
  }

  updatePlayerControl(car, dt) {
    const input = this.readPlayerInput();
    car._control = input;
  }

  updateAIControl(car, dt, coasting) {
    const pts = this.track.points;
    const n = pts.length;
    const lookAheadSteps = 9;
    const targetIdx = (car.segIndex + lookAheadSteps) % n;
    const targetPt = pts[targetIdx];

    // Check if another car is close ahead to attempt an overtake lane shift
    let dynamicOffset = car.laneOffset;
    for (const other of this.cars) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 110) {
        const fwdDot = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
        if (fwdDot > 15) {
          dynamicOffset = car.laneOffset > 0 ? -36 : 36;
          break;
        }
      }
    }

    const tx = targetPt.x + targetPt.nx * dynamicOffset;
    const ty = targetPt.y + targetPt.ny * dynamicOffset;
    const desiredAngle = Math.atan2(ty - car.y, tx - car.x);

    let angleDiff = desiredAngle - car.angle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const steer = Math.max(-1, Math.min(1, angleDiff * 2.4));

    // Look ahead for corner curvature to modulate throttle
    const upcoming = pts[(car.segIndex + 12) % n];
    const sharpTurn = upcoming.curvature > 0.34 || Math.abs(angleDiff) > 0.45;
    let throttle = coasting ? 0.4 : sharpTurn ? 0.62 : 0.98 * car.skill;
    const brake = !coasting && upcoming.curvature > 0.55 && car.speed > car.spec.maxSpeed * 0.72 ? 0.5 : 0;
    const nitro = !coasting && !sharpTurn && car.nitro > 35 && Math.abs(angleDiff) < 0.14 && Math.random() < 0.03;

    car._control = {
      throttle,
      brake,
      steer,
      nitro,
      drift: false
    };
  }

  integrateCarPhysics(car, dt) {
    const ctrl = car._control || { throttle: 0, brake: 0, steer: 0, nitro: false, drift: false };
    const spec = car.spec;

    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const rx = -fy;
    const ry = fx;

    let forwardVel = car.vx * fx + car.vy * fy;
    let lateralVel = car.vx * rx + car.vy * ry;

    // Nitro handling
    car.isBoosting = false;
    let boostMult = 1;
    if (ctrl.nitro && car.nitro > 1 && ctrl.throttle > 0) {
      car.isBoosting = true;
      boostMult = spec.nitroPower;
      car.nitro = Math.max(0, car.nitro - dt * 28);
      if (car.isPlayer) this.shakeAmount = Math.max(this.shakeAmount, 2.2);
      this.spawnNitroFlame(car);
    } else {
      car.nitro = Math.min(100, car.nitro + dt * (ctrl.drift && Math.abs(forwardVel) > 150 ? 11 : 5.5));
    }

    // Acceleration / Braking
    if (ctrl.throttle > 0) {
      forwardVel += spec.accel * ctrl.throttle * boostMult * dt;
    }
    if (ctrl.brake > 0) {
      if (forwardVel > 25) {
        forwardVel -= spec.accel * 1.45 * ctrl.brake * dt;
      } else {
        forwardVel -= spec.accel * 0.55 * ctrl.brake * dt;
      }
    }

    // Steering scaled by speed
    const speedMag = Math.hypot(car.vx, car.vy);
    const steerFactor = Math.min(1, speedMag / 140);
    const reverseSign = forwardVel < -10 ? -1 : 1;
    const driftTurnBonus = ctrl.drift ? 1.24 : 1.0;
    car.angle += ctrl.steer * spec.handling * steerFactor * driftTurnBonus * reverseSign * dt;

    // Drift & lateral grip
    car.isDrifting = ctrl.drift && speedMag > 160 && Math.abs(ctrl.steer) > 0.2;
    const grip = car.isDrifting ? spec.grip * 0.84 : spec.grip;
    lateralVel *= Math.pow(1 - grip * 0.85, dt * 60 * 0.14);

    // Aerodynamic drag & road check
    const nearest = this.track.getNearestPoint(car.x, car.y, car.segIndex);
    car.segIndex = nearest.index;
    const offRoad = nearest.dist > this.track.halfWidth - 6;

    const drag = offRoad ? 0.955 : 0.988;
    forwardVel *= Math.pow(drag, dt * 60);

    const maxAllowed = spec.maxSpeed * boostMult * (offRoad ? 0.58 : 1) * (car.isPlayer ? 1 : car.skill);
    if (forwardVel > maxAllowed) {
      forwardVel += (maxAllowed - forwardVel) * Math.min(1, dt * 6);
    }
    if (forwardVel < -140) forwardVel = -140;

    // Recompose world velocity
    const nfx = Math.cos(car.angle);
    const nfy = Math.sin(car.angle);
    const nrx = -nfy;
    const nry = nfx;

    car.vx = nfx * forwardVel + nrx * lateralVel;
    car.vy = nfy * forwardVel + nry * lateralVel;
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    car.speed = Math.hypot(car.vx, car.vy);

    // Barrier clamping so cars never leave track area
    const maxWall = this.track.halfWidth + 32;
    if (nearest.dist > maxWall) {
      const dx = car.x - nearest.point.x;
      const dy = car.y - nearest.point.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = dx / len;
      const ny = dy / len;
      car.x = nearest.point.x + nx * maxWall;
      car.y = nearest.point.y + ny * maxWall;
      car.vx *= 0.72;
      car.vy *= 0.72;
      if (car.isPlayer && car.speed > 140) {
        this.shakeAmount = Math.max(this.shakeAmount, 4);
        window.raceAudio.playBump();
      }
    }

    // Skid marks & dust particles
    if (car.isDrifting || (Math.abs(lateralVel) > 95 && speedMag > 180)) {
      this.addSkidMark(car);
      this.spawnSmoke(car, 'rgba(226, 232, 240, 0.35)');
    } else if (offRoad && speedMag > 110 && Math.random() < 0.45) {
      this.spawnSmoke(car, 'rgba(180, 140, 95, 0.38)');
    }
  }

  resolveCarCollisions() {
    const radius = 17;
    const minDist = radius * 2;
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i];
        const b = this.cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < minDist) {
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const sepVel = rvx * nx + rvy * ny;
          if (sepVel < 0) {
            const impulse = -sepVel * 0.75;
            a.vx -= nx * impulse;
            a.vy -= ny * impulse;
            b.vx += nx * impulse;
            b.vy += ny * impulse;

            if ((a.isPlayer || b.isPlayer) && Math.abs(sepVel) > 60) {
              this.shakeAmount = Math.max(this.shakeAmount, 4.5);
              window.raceAudio.playBump();
              this.spawnSparks((a.x + b.x) / 2, (a.y + b.y) / 2);
            }
          }
        }
      }
    }
  }

  updateLapProgress(car) {
    if (car.finished) return;
    const n = this.track.points.length;
    const q = Math.floor((car.segIndex / n) * 4);

    if (q === 1) car.passedQ1 = true;
    if (q === 2 && car.passedQ1) car.passedQ2 = true;
    if (q === 3 && car.passedQ2) car.passedQ3 = true;

    if (q === 0 && car.passedQ3) {
      const lapTime = this.raceElapsedMs - car.lapStartMs;
      car.lastLapMs = lapTime;
      if (!car.bestLapMs || lapTime < car.bestLapMs) {
        car.bestLapMs = lapTime;
      }
      car.lapStartMs = this.raceElapsedMs;
      car.passedQ1 = false;
      car.passedQ2 = false;
      car.passedQ3 = false;
      car.lap += 1;

      if (car.isPlayer) {
        window.raceAudio.playLapChime();
      }

      if (car.lap > this.totalLaps) {
        car.finished = true;
        car.finishTimeMs = this.raceElapsedMs;
        if (car.isPlayer) {
          this.finishRace();
        }
      }
    }
  }

  getCarProgressScore(car) {
    if (car.finished) {
      return this.totalLaps + 100 - car.finishTimeMs / 1e7;
    }
    const n = this.track.points.length;
    // Before crossing start line on lap 1
    if (car.lap === 1 && !car.passedQ1 && !car.passedQ2 && !car.passedQ3 && car.segIndex > n * 0.75) {
      return (car.segIndex - n) / n;
    }
    return (car.lap - 1) + car.segIndex / n;
  }

  getStandings() {
    return [...this.cars].sort((a, b) => this.getCarProgressScore(b) - this.getCarProgressScore(a));
  }

  finishRace() {
    this.state = 'finished';
    window.raceAudio.updateEngine(0, false, false);
    const standings = this.getStandings();
    const playerPos = standings.findIndex((c) => c.isPlayer) + 1;
    const player = this.getPlayerCar();

    if (this.callbacks.onFinish) {
      this.callbacks.onFinish({
        standings,
        playerPos,
        bestLapMs: player.bestLapMs,
        totalTimeMs: player.finishTimeMs
      });
    }
  }

  addSkidMark(car) {
    const rearOffset = -14;
    const halfAxle = 8;
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const rx = -fy;
    const ry = fx;
    const cx = car.x + fx * rearOffset;
    const cy = car.y + fy * rearOffset;

    this.skids.push(
      { x: cx + rx * halfAxle, y: cy + ry * halfAxle, alpha: 0.45 },
      { x: cx - rx * halfAxle, y: cy - ry * halfAxle, alpha: 0.45 }
    );
    if (this.skids.length > 420) {
      this.skids.splice(0, 2);
    }
  }

  spawnNitroFlame(car) {
    const bx = car.x - Math.cos(car.angle) * 20;
    const by = car.y - Math.sin(car.angle) * 20;
    this.particles.push({
      x: bx + (Math.random() - 0.5) * 6,
      y: by + (Math.random() - 0.5) * 6,
      vx: -Math.cos(car.angle) * 90 + (Math.random() - 0.5) * 35,
      vy: -Math.sin(car.angle) * 90 + (Math.random() - 0.5) * 35,
      life: 0.22,
      maxLife: 0.22,
      size: 6 + Math.random() * 5,
      color: Math.random() > 0.4 ? '#00e5ff' : '#ff7b00'
    });
  }

  spawnSmoke(car, color) {
    const bx = car.x - Math.cos(car.angle) * 16;
    const by = car.y - Math.sin(car.angle) * 16;
    this.particles.push({
      x: bx + (Math.random() - 0.5) * 10,
      y: by + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 25,
      vy: (Math.random() - 0.5) * 25,
      life: 0.45,
      maxLife: 0.45,
      size: 7 + Math.random() * 6,
      color
    });
  }

  spawnSparks(x, y) {
    for (let i = 0; i < 8; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.26,
        maxLife: 0.26,
        size: 3,
        color: '#fbbf24'
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  render() {
    if (!this.track) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.save();

    const shakeX = (Math.random() - 0.5) * this.shakeAmount;
    const shakeY = (Math.random() - 0.5) * this.shakeAmount;

    ctx.translate(w / 2 + shakeX, h / 2 + shakeY);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // Draw baked track surface
    ctx.drawImage(this.track.surfaceCanvas, 0, 0);

    // Draw skid marks
    for (const s of this.skids) {
      ctx.fillStyle = `rgba(12, 14, 18, ${s.alpha})`;
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }

    // Draw particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Draw cars
    for (const car of this.cars) {
      this.drawCar(ctx, car);
    }

    ctx.restore();

    // Update Minimap
    this.track.drawMinimap(
      this.minimapCtx,
      this.minimapCanvas.width,
      this.minimapCanvas.height,
      this.cars
    );
  }

  drawCar(ctx, car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.roundRect(-19, -10, 40, 22, 6);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(6, -12, 9, 4);
    ctx.fillRect(6, 8, 9, 4);
    ctx.fillRect(-14, -12, 9, 4);
    ctx.fillRect(-14, 8, 9, 4);

    // Car Chassis
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-18, -10, 37, 20, 6);
    ctx.fill();

    // Racing stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(-16, -2, 32, 4);

    // Windshield / Cockpit
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.roundRect(-6, -7, 15, 14, 3);
    ctx.fill();

    // Rear wing
    ctx.fillStyle = '#111827';
    ctx.fillRect(-20, -10, 4, 20);

    // Headlights
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(17, -8, 3, 4);
    ctx.fillRect(17, 4, 3, 4);

    // Player indicator ring
    if (car.isPlayer) {
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Small floating name tag above AI cars
    if (!car.isPlayer) {
      ctx.font = '600 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(243, 246, 252, 0.75)';
      ctx.fillText(car.name, car.x, car.y - 20);
    }
  }

  emitHud() {
    if (!this.callbacks.onHud) return;
    const player = this.getPlayerCar();
    const standings = this.getStandings();
    const position = standings.findIndex((c) => c.isPlayer) + 1;
    const kmh = Math.round((player.speed / player.spec.maxSpeed) * player.spec.topSpeedKmh);
    const currentLapMs =
      this.state === 'racing' ? Math.max(0, this.raceElapsedMs - player.lapStartMs) : 0;

    this.callbacks.onHud({
      position,
      lap: Math.min(player.lap, this.totalLaps),
      totalLaps: this.totalLaps,
      currentLapMs,
      bestLapMs: player.bestLapMs,
      kmh,
      nitro: Math.round(player.nitro),
      standings
    });
  }
}

window.RaceGame = RaceGame;
