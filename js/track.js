class RaceTrack {
  constructor(config) {
    this.config = config;
    this.roadWidth = config.roadWidth;
    this.halfWidth = config.roadWidth / 2;
    this.worldWidth = 2600;
    this.worldHeight = 1900;
    this.points = [];
    this.totalLength = 0;
    this.props = [];
    this.surfaceCanvas = null;

    this.buildSpline();
    this.generateProps();
    this.bakeSurface();
  }

  catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return {
      x:
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y:
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
    };
  }

  buildSpline() {
    const cps = this.config.controlPoints;
    const n = cps.length;
    const stepsPerSeg = 26;
    const raw = [];

    for (let i = 0; i < n; i++) {
      const p0 = cps[(i - 1 + n) % n];
      const p1 = cps[i];
      const p2 = cps[(i + 1) % n];
      const p3 = cps[(i + 2) % n];
      for (let s = 0; s < stepsPerSeg; s++) {
        raw.push(this.catmullRom(p0, p1, p2, p3, s / stepsPerSeg));
      }
    }

    let accum = 0;
    const len = raw.length;
    this.points = raw.map((pt, idx) => {
      const prev = raw[(idx - 1 + len) % len];
      const next = raw[(idx + 1) % len];
      if (idx > 0) {
        accum += Math.hypot(pt.x - prev.x, pt.y - prev.y);
      }
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const mag = Math.hypot(dx, dy) || 1;
      const tx = dx / mag;
      const ty = dy / mag;
      const nx = -ty;
      const ny = tx;

      // Curvature estimate for AI speed modulation
      const pAhead = raw[(idx + 5) % len];
      const pBehind = raw[(idx - 5 + len) % len];
      const a1 = Math.atan2(pt.y - pBehind.y, pt.x - pBehind.x);
      const a2 = Math.atan2(pAhead.y - pt.y, pAhead.x - pt.x);
      let diff = Math.abs(a2 - a1);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;

      return {
        x: pt.x,
        y: pt.y,
        tx,
        ty,
        nx,
        ny,
        angle: Math.atan2(ty, tx),
        dist: accum,
        curvature: diff
      };
    });

    const last = raw[len - 1];
    const first = raw[0];
    this.totalLength = accum + Math.hypot(first.x - last.x, first.y - last.y);
  }

  generateProps() {
    // Deterministic seeded-like scatter around the world outside the road
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 160; i++) {
      const x = 90 + rand() * (this.worldWidth - 180);
      const y = 90 + rand() * (this.worldHeight - 180);
      const nearest = this.getNearestPoint(x, y);
      if (nearest.dist > this.halfWidth + 72) {
        this.props.push({
          x,
          y,
          r: 14 + rand() * 20,
          type: rand() > 0.25 ? 'foliage' : 'light'
        });
      }
    }
  }

  bakeSurface() {
    const canvas = document.createElement('canvas');
    canvas.width = this.worldWidth;
    canvas.height = this.worldHeight;
    const ctx = canvas.getContext('2d');
    const t = this.config.theme;

    // Base terrain
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);

    // Subtle terrain grid dots
    ctx.fillStyle = t.groundDots;
    for (let x = 40; x < this.worldWidth; x += 64) {
      for (let y = 40; y < this.worldHeight; y += 64) {
        ctx.fillRect(x, y, 4, 4);
      }
    }

    // Trackside props
    for (const p of this.props) {
      if (p.type === 'foliage') {
        ctx.fillStyle = t.propColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        ctx.beginPath();
        ctx.arc(p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.accentGlow;
        ctx.globalAlpha = 0.14;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    const tracePath = () => {
      ctx.beginPath();
      this.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
    };

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Outer shoulder / barrier halo
    tracePath();
    ctx.strokeStyle = t.asphaltBorder;
    ctx.lineWidth = this.roadWidth + 28;
    ctx.stroke();

    // Alternating curbs along road edge
    const segs = this.points.length;
    for (let i = 0; i < segs; i++) {
      const a = this.points[i];
      const b = this.points[(i + 1) % segs];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = Math.floor(i / 2) % 2 === 0 ? t.curbA : t.curbB;
      ctx.lineWidth = this.roadWidth + 14;
      ctx.stroke();
    }

    // Main asphalt
    tracePath();
    ctx.strokeStyle = t.asphalt;
    ctx.lineWidth = this.roadWidth;
    ctx.stroke();

    // Subtle racing groove in center
    tracePath();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = this.roadWidth * 0.55;
    ctx.stroke();

    // Dashed centerline
    ctx.save();
    tracePath();
    ctx.setLineDash([22, 24]);
    ctx.strokeStyle = t.centerLine;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Grandstand beside start/finish straight
    const startPt = this.points[0];
    ctx.save();
    ctx.translate(startPt.x, startPt.y);
    ctx.rotate(startPt.angle);
    ctx.fillStyle = '#181e2c';
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.fillRect(-130, -this.halfWidth - 62, 260, 34);
    ctx.strokeRect(-130, -this.halfWidth - 62, 260, 34);

    // Checkered Start / Finish Line
    const squares = 12;
    const sqSize = this.roadWidth / squares;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < squares; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111827';
        ctx.fillRect(
          -sqSize + r * sqSize,
          -this.halfWidth + c * sqSize,
          sqSize,
          sqSize
        );
      }
    }
    ctx.restore();

    this.surfaceCanvas = canvas;
  }

  getNearestPoint(x, y, hintIdx = null) {
    const pts = this.points;
    const n = pts.length;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIdx !== null) {
      // Fast local window search around previous index
      const window = 22;
      for (let offset = -window; offset <= window; offset++) {
        const idx = (hintIdx + offset + n) % n;
        const dx = x - pts[idx].x;
        const dy = y - pts[idx].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
      if (bestDistSq < this.roadWidth * this.roadWidth * 2.5) {
        return { index: bestIdx, point: pts[bestIdx], dist: Math.sqrt(bestDistSq) };
      }
    }

    for (let i = 0; i < n; i++) {
      const dx = x - pts[i].x;
      const dy = y - pts[i].y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
    return { index: bestIdx, point: pts[bestIdx], dist: Math.sqrt(bestDistSq) };
  }

  getStartGridSlot(slotIndex) {
    // Place 4 cars cleanly behind start line in 2x2 staggered grid
    const n = this.points.length;
    const row = Math.floor(slotIndex / 2);
    const col = slotIndex % 2;
    const ptIdx = (n - 6 - row * 5) % n;
    const pt = this.points[ptIdx];
    const lateral = (col === 0 ? -1 : 1) * (this.halfWidth * 0.38);
    return {
      x: pt.x + pt.nx * lateral,
      y: pt.y + pt.ny * lateral,
      angle: pt.angle,
      segmentIndex: ptIdx
    };
  }

  drawMinimap(ctx, width, height, cars) {
    ctx.clearRect(0, 0, width, height);
    const pad = 12;
    const scale = Math.min(
      (width - pad * 2) / this.worldWidth,
      (height - pad * 2) / this.worldHeight
    );
    const ox = (width - this.worldWidth * scale) / 2;
    const oy = (height - this.worldHeight * scale) / 2;

    ctx.beginPath();
    this.points.forEach((pt, idx) => {
      const mx = ox + pt.x * scale;
      const my = oy + pt.y * scale;
      if (idx === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Start marker
    const s = this.points[0];
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + s.x * scale - 2, oy + s.y * scale - 2, 5, 5);

    if (cars) {
      for (const car of cars) {
        ctx.beginPath();
        ctx.arc(
          ox + car.x * scale,
          oy + car.y * scale,
          car.isPlayer ? 4.5 : 3.2,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = car.isPlayer ? '#00e5ff' : car.color;
        ctx.fill();
      }
    }
  }
}

window.RaceTrack = RaceTrack;
