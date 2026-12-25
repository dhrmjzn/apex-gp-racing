(function () {
  const { cars, tracks } = window.APEX_DATA;

  let selectedCarId = cars[0].id;
  let selectedCarColor = cars[0].defaultColor;
  let selectedTrackId = tracks[0].id;
  let selectedLaps = 3;

  // DOM Elements
  const trackSelect = document.getElementById('trackSelect');
  const carSelect = document.getElementById('carSelect');
  const lapsSelect = document.getElementById('lapsSelect');
  const startRaceBtn = document.getElementById('startRaceBtn');
  const quickRaceBtn = document.getElementById('quickRaceBtn');
  const heroPlayBtn = document.getElementById('heroPlayBtn');
  const audioToggleBtn = document.getElementById('audioToggleBtn');
  const audioIcon = document.getElementById('audioIcon');

  const arenaShell = document.getElementById('arenaShell');
  const raceCanvas = document.getElementById('raceCanvas');
  const minimapCanvas = document.getElementById('minimapCanvas');
  const arenaOverlay = document.getElementById('arenaOverlay');
  const overlayKicker = document.getElementById('overlayKicker');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayDesc = document.getElementById('overlayDesc');
  const overlayResults = document.getElementById('overlayResults');
  const overlayStartBtn = document.getElementById('overlayStartBtn');
  const overlayResumeBtn = document.getElementById('overlayResumeBtn');

  const lightsOverlay = document.getElementById('lightsOverlay');
  const lightsText = document.getElementById('lightsText');
  const lightBulbs = [
    document.getElementById('light1'),
    document.getElementById('light2'),
    document.getElementById('light3')
  ];

  const hudPosition = document.getElementById('hudPosition');
  const hudLap = document.getElementById('hudLap');
  const hudLapTime = document.getElementById('hudLapTime');
  const hudBestTime = document.getElementById('hudBestTime');
  const hudStandings = document.getElementById('hudStandings');
  const hudNitroPct = document.getElementById('hudNitroPct');
  const hudNitroBar = document.getElementById('hudNitroBar');
  const hudSpeed = document.getElementById('hudSpeed');
  const hudGear = document.getElementById('hudGear');

  const pauseBtn = document.getElementById('pauseBtn');
  const restartBtn = document.getElementById('restartBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');

  const garageGrid = document.getElementById('garageGrid');
  const tracksGrid = document.getElementById('tracksGrid');
  const recordsWrap = document.getElementById('recordsWrap');
  const resetRecordsBtn = document.getElementById('resetRecordsBtn');

  const heroCarBadge = document.getElementById('heroCarBadge');
  const heroTrackName = document.getElementById('heroTrackName');
  const heroBestLap = document.getElementById('heroBestLap');
  const heroTopSpeed = document.getElementById('heroTopSpeed');
  const heroPreviewCanvas = document.getElementById('heroPreviewCanvas');

  function getSelectedCar() {
    return cars.find((c) => c.id === selectedCarId) || cars[0];
  }

  function getSelectedTrack() {
    return tracks.find((t) => t.id === selectedTrackId) || tracks[0];
  }

  function populateSelects() {
    trackSelect.innerHTML = tracks
      .map((t) => `<option value="${t.id}">${t.name}</option>`)
      .join('');
    carSelect.innerHTML = cars
      .map((c) => `<option value="${c.id}">${c.name}</option>`)
      .join('');
    trackSelect.value = selectedTrackId;
    carSelect.value = selectedCarId;
  }

  function updateHeroTelemetry() {
    const car = getSelectedCar();
    const track = getSelectedTrack();
    const records = window.APEX_STORAGE.load();
    const rec = records[track.id];

    heroCarBadge.textContent = car.name;
    heroTrackName.textContent = track.name;
    heroTopSpeed.textContent = `${car.topSpeedKmh} KM/H`;
    heroBestLap.textContent = rec && rec.bestLapMs ? window.formatRaceTime(rec.bestLapMs) : '--:--.--';
  }

  function renderGarage() {
    garageGrid.innerHTML = cars
      .map((car) => {
        const isSel = car.id === selectedCarId;
        const activeColor = isSel ? selectedCarColor : car.defaultColor;
        const swatches = car.liveries
          .map(
            (hex) =>
              `<button class="swatch ${activeColor === hex ? 'active' : ''}" data-car="${car.id}" data-color="${hex}" style="background:${hex}" aria-label="Select livery ${hex}"></button>`
          )
          .join('');

        return `
          <article class="car-card ${isSel ? 'selected' : ''}">
            <div class="car-card-top">
              <div>
                <span class="car-class">${car.className}</span>
                <h3>${car.name}</h3>
              </div>
              <span class="mono-tag">${car.topSpeedKmh} KM/H</span>
            </div>
            <div class="car-preview-svg">
              <svg width="160" height="54" viewBox="0 0 160 54">
                <rect x="20" y="13" width="120" height="28" rx="9" fill="${activeColor}"/>
                <rect x="24" y="24" width="112" height="6" fill="rgba(255,255,255,0.85)"/>
                <rect x="64" y="17" width="38" height="20" rx="4" fill="#0b1220"/>
                <rect x="14" y="12" width="7" height="30" rx="2" fill="#111827"/>
                <rect x="137" y="15" width="5" height="6" fill="#fef08a"/>
                <rect x="137" y="33" width="5" height="6" fill="#fef08a"/>
              </svg>
            </div>
            <p class="section-desc" style="font-size:0.86rem">${car.description}</p>
            <div class="stat-row"><span>Speed</span><div class="stat-bar"><div class="stat-fill" style="width:${car.stats.speed}%"></div></div><span class="mono">${car.stats.speed}</span></div>
            <div class="stat-row"><span>Accel</span><div class="stat-bar"><div class="stat-fill" style="width:${car.stats.accel}%"></div></div><span class="mono">${car.stats.accel}</span></div>
            <div class="stat-row"><span>Handling</span><div class="stat-bar"><div class="stat-fill" style="width:${car.stats.handling}%"></div></div><span class="mono">${car.stats.handling}</span></div>
            <div class="stat-row"><span>Nitro</span><div class="stat-bar"><div class="stat-fill" style="width:${car.stats.nitro}%"></div></div><span class="mono">${car.stats.nitro}</span></div>
            <div class="swatch-row">
              <span class="swatch-lbl">Livery</span>
              ${swatches}
            </div>
            <button class="btn ${isSel ? 'btn-primary' : 'btn-outline'} btn-sm select-car-btn" data-car="${car.id}">
              ${isSel ? 'Selected — Race Now' : 'Select Chassis'}
            </button>
          </article>
        `;
      })
      .join('');

    garageGrid.querySelectorAll('.swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCarId = btn.dataset.car;
        selectedCarColor = btn.dataset.color;
        carSelect.value = selectedCarId;
        renderGarage();
        updateHeroTelemetry();
        setupIdleArena();
      });
    });

    garageGrid.querySelectorAll('.select-car-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wasSelected = selectedCarId === btn.dataset.car;
        selectedCarId = btn.dataset.car;
        if (!wasSelected) {
          selectedCarColor = getSelectedCar().defaultColor;
        }
        carSelect.value = selectedCarId;
        renderGarage();
        updateHeroTelemetry();
        setupIdleArena();
        if (wasSelected) {
          scrollToRaceAndStart();
        }
      });
    });
  }

  function renderTracks() {
    tracksGrid.innerHTML = tracks
      .map((t) => {
        const isSel = t.id === selectedTrackId;
        return `
          <article class="track-card ${isSel ? 'selected' : ''}">
            <div class="track-thumb">
              <canvas class="track-mini-canvas" data-track="${t.id}" width="280" height="150"></canvas>
            </div>
            <div class="car-card-top">
              <div>
                <span class="car-class">${t.location}</span>
                <h3>${t.name}</h3>
              </div>
              <span class="status-pill">${t.difficulty}</span>
            </div>
            <div class="track-meta">
              <span>LENGTH: ${t.lengthKm}</span>
              <span>CORNERS: ${t.corners}</span>
            </div>
            <button class="btn ${isSel ? 'btn-primary' : 'btn-outline'} btn-sm select-track-btn" data-track="${t.id}">
              ${isSel ? 'Active Circuit — Race' : 'Load Circuit'}
            </button>
          </article>
        `;
      })
      .join('');

    tracksGrid.querySelectorAll('.track-mini-canvas').forEach((cv) => {
      const tCfg = tracks.find((t) => t.id === cv.dataset.track);
      const tempTrack = new window.RaceTrack(tCfg);
      tempTrack.drawMinimap(cv.getContext('2d'), cv.width, cv.height, null);
    });

    tracksGrid.querySelectorAll('.select-track-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wasSelected = selectedTrackId === btn.dataset.track;
        selectedTrackId = btn.dataset.track;
        trackSelect.value = selectedTrackId;
        renderTracks();
        updateHeroTelemetry();
        setupIdleArena();
        if (wasSelected) scrollToRaceAndStart();
      });
    });
  }

  function renderRecords() {
    const records = window.APEX_STORAGE.load();
    recordsWrap.innerHTML = tracks
      .map((t) => {
        const rec = records[t.id];
        return `
          <div class="record-card">
            <span class="car-class">${t.location}</span>
            <h3>${t.name}</h3>
            <div class="record-line">
              <span style="color:var(--text-muted)">Best Lap Time</span>
              <strong class="mono">${rec && rec.bestLapMs ? window.formatRaceTime(rec.bestLapMs) : '--:--.--'}</strong>
            </div>
            <div class="record-line">
              <span style="color:var(--text-muted)">Record Chassis</span>
              <span>${rec && rec.carName ? rec.carName : '—'}</span>
            </div>
            <div class="record-line">
              <span style="color:var(--text-muted)">Races / Wins</span>
              <span class="mono">${rec ? `${rec.races} / ${rec.wins}` : '0 / 0'}</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // Initialize RaceGame
  const game = new window.RaceGame(raceCanvas, minimapCanvas, {
    onCountdown(step) {
      if (step > 0) {
        lightsOverlay.hidden = false;
        lightBulbs.forEach((b, i) => {
          b.className = 'light-bulb' + (4 - step > i ? ' red' : '');
        });
        lightsText.textContent = String(step);
      } else if (step === 0) {
        lightBulbs.forEach((b) => (b.className = 'light-bulb green'));
        lightsText.textContent = 'GO!';
      } else {
        lightsOverlay.hidden = true;
      }
    },

    onPause() {
      overlayKicker.textContent = 'RACE PAUSED';
      overlayTitle.textContent = getSelectedTrack().name;
      overlayDesc.textContent = 'Take a breather in the pit lane. Resume when ready.';
      overlayResults.innerHTML = '';
      overlayStartBtn.textContent = 'Restart Race';
      overlayResumeBtn.hidden = false;
      arenaOverlay.hidden = false;
    },

    onResume() {
      arenaOverlay.hidden = true;
    },

    onFinish({ standings, playerPos, bestLapMs, totalTimeMs }) {
      const car = getSelectedCar();
      const track = getSelectedTrack();
      window.APEX_STORAGE.recordResult(track.id, car.name, bestLapMs, playerPos);
      renderRecords();
      updateHeroTelemetry();

      const medals = ['🥇 P1 — VICTORY!', '🥈 P2 — PODIUM!', '🥉 P3 — PODIUM!', 'P4 — FINISHED'];
      overlayKicker.textContent = 'CHECKERED FLAG';
      overlayTitle.textContent = medals[playerPos - 1] || 'RACE COMPLETE';
      overlayDesc.textContent = `Total Race Time: ${window.formatRaceTime(totalTimeMs)} • Best Lap: ${window.formatRaceTime(bestLapMs)}`;
      overlayResults.innerHTML = standings
        .map(
          (c, i) => `
          <div class="result-row ${c.isPlayer ? 'player-win' : ''}">
            <span><strong>P${i + 1}</strong> &nbsp; <span class="standing-dot" style="background:${c.color}"></span>${c.name}</span>
            <span class="mono">${c.finishTimeMs ? window.formatRaceTime(c.finishTimeMs) : 'Running'}</span>
          </div>
        `
        )
        .join('');
      overlayStartBtn.textContent = 'Race Again';
      overlayResumeBtn.hidden = true;
      arenaOverlay.hidden = false;
    },

    onHud(data) {
      hudPosition.innerHTML = `${data.position}<small>/4</small>`;
      hudLap.textContent = `${data.lap} / ${data.totalLaps}`;
      hudLapTime.textContent = window.formatRaceTime(data.currentLapMs);
      hudBestTime.textContent = window.formatRaceTime(data.bestLapMs);
      hudSpeed.textContent = data.kmh;
      hudNitroPct.textContent = `${data.nitro}%`;
      hudNitroBar.style.width = `${data.nitro}%`;

      const gear = data.kmh < 8 ? 'N' : Math.min(6, Math.max(1, Math.ceil((data.kmh / 340) * 6)));
      hudGear.textContent = String(gear);

      hudStandings.innerHTML = data.standings
        .map(
          (c, idx) => `
          <div class="standing-row ${c.isPlayer ? 'is-player' : ''}">
            <span><span class="standing-dot" style="background:${c.color}"></span>P${idx + 1} ${c.isPlayer ? 'YOU' : c.name}</span>
            <span class="mono">L${Math.min(c.lap, data.totalLaps)}</span>
          </div>
        `
        )
        .join('');
    }
  });

  function setupIdleArena() {
    const track = getSelectedTrack();
    const car = getSelectedCar();
    game.stopLoop();
    lightsOverlay.hidden = true;
    game.setup(track, car, selectedCarColor, selectedLaps);

    overlayKicker.textContent = 'GRID READY';
    overlayTitle.textContent = track.name;
    overlayDesc.innerHTML =
      'Use <strong>W A S D</strong> or <strong>Arrow Keys</strong> to steer &amp; accelerate. Hold <strong>Space</strong> for Nitro boost and <strong>Shift</strong> to drift.';
    overlayResults.innerHTML = '';
    overlayStartBtn.textContent = 'Lights Out & Race';
    overlayResumeBtn.hidden = true;
    arenaOverlay.hidden = false;
  }

  function startRaceNow() {
    arenaOverlay.hidden = true;
    game.setup(getSelectedTrack(), getSelectedCar(), selectedCarColor, selectedLaps);
    game.startCountdown();
  }

  function scrollToRaceAndStart() {
    document.getElementById('race').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => startRaceNow(), 350);
  }

  // Event Listeners
  trackSelect.addEventListener('change', () => {
    selectedTrackId = trackSelect.value;
    renderTracks();
    updateHeroTelemetry();
    setupIdleArena();
  });

  carSelect.addEventListener('change', () => {
    selectedCarId = carSelect.value;
    selectedCarColor = getSelectedCar().defaultColor;
    renderGarage();
    updateHeroTelemetry();
    setupIdleArena();
  });

  lapsSelect.addEventListener('change', () => {
    selectedLaps = parseInt(lapsSelect.value, 10) || 3;
    setupIdleArena();
  });

  startRaceBtn.addEventListener('click', startRaceNow);
  overlayStartBtn.addEventListener('click', startRaceNow);
  overlayResumeBtn.addEventListener('click', () => game.resume());
  quickRaceBtn.addEventListener('click', scrollToRaceAndStart);
  heroPlayBtn.addEventListener('click', scrollToRaceAndStart);

  pauseBtn.addEventListener('click', () => {
    if (game.state === 'racing') game.pause();
    else if (game.state === 'paused') game.resume();
  });

  restartBtn.addEventListener('click', startRaceNow);

  fullscreenBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      arenaShell.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });

  let audioOn = true;
  audioToggleBtn.addEventListener('click', () => {
    audioOn = !audioOn;
    window.raceAudio.setEnabled(audioOn);
    audioIcon.textContent = audioOn ? '🔊' : '🔇';
  });

  resetRecordsBtn.addEventListener('click', () => {
    window.APEX_STORAGE.clear();
    renderRecords();
    updateHeroTelemetry();
  });

  // Touch buttons
  document.querySelectorAll('.touch-btn').forEach((btn) => {
    const key = btn.dataset.key;
    const set = (val, e) => {
      e.preventDefault();
      game.setTouchKey(key, val);
    };
    btn.addEventListener('touchstart', (e) => set(true, e), { passive: false });
    btn.addEventListener('touchend', (e) => set(false, e), { passive: false });
    btn.addEventListener('touchcancel', () => game.setTouchKey(key, false));
    btn.addEventListener('mousedown', (e) => set(true, e));
    btn.addEventListener('mouseup', (e) => set(false, e));
    btn.addEventListener('mouseleave', () => game.setTouchKey(key, false));
  });

  // Animated Hero Circuit Preview Loop (cached track instance per circuit)
  let heroT = 0;
  let cachedPreviewId = null;
  let cachedPreviewTrack = null;
  function animateHeroPreviewOptimized() {
    const tCfg = getSelectedTrack();
    if (cachedPreviewId !== tCfg.id) {
      cachedPreviewId = tCfg.id;
      cachedPreviewTrack = new window.RaceTrack(tCfg);
    }
    const ctx = heroPreviewCanvas.getContext('2d');
    const w = heroPreviewCanvas.width;
    const h = heroPreviewCanvas.height;
    const previewTrack = cachedPreviewTrack;

    ctx.clearRect(0, 0, w, h);
    const pad = 28;
    const scale = Math.min(
      (w - pad * 2) / previewTrack.worldWidth,
      (h - pad * 2) / previewTrack.worldHeight
    );
    const ox = (w - previewTrack.worldWidth * scale) / 2;
    const oy = (h - previewTrack.worldHeight * scale) / 2;

    ctx.beginPath();
    previewTrack.points.forEach((pt, idx) => {
      const px = ox + pt.x * scale;
      const py = oy + pt.y * scale;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.strokeStyle = tCfg.theme.accentGlow;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const pts = previewTrack.points;
    heroT = (heroT + 0.45) % pts.length;
    const p1 = pts[Math.floor(heroT)];
    const p2 = pts[Math.floor((heroT + pts.length - 18) % pts.length)];

    ctx.beginPath();
    ctx.arc(ox + p2.x * scale, oy + p2.y * scale, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#a855f7';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ox + p1.x * scale, oy + p1.y * scale, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = selectedCarColor;
    ctx.shadowColor = selectedCarColor;
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;

    requestAnimationFrame(animateHeroPreviewOptimized);
  }

  // Boot
  populateSelects();
  renderGarage();
  renderTracks();
  renderRecords();
  updateHeroTelemetry();
  setupIdleArena();
  requestAnimationFrame(animateHeroPreviewOptimized);
})();
