window.APEX_DATA = {
  cars: [
    {
      id: 'valkyrie',
      name: 'Valkyrie GT-R',
      className: 'PROTOTYPE GT1',
      description: 'Balanced aerodynamic downforce with razor-sharp cornering.',
      topSpeedKmh: 338,
      maxSpeed: 540,
      accel: 390,
      handling: 3.35,
      grip: 0.92,
      nitroPower: 1.38,
      stats: { speed: 88, accel: 85, handling: 92, nitro: 84 },
      defaultColor: '#ff2e4c',
      liveries: ['#ff2e4c', '#00e5ff', '#fbbf24', '#a855f7']
    },
    {
      id: 'obsidian',
      name: 'Obsidian V12',
      className: 'HYPER VELOCE',
      description: 'Brutal straight-line twin-turbo V12 built for long straights.',
      topSpeedKmh: 362,
      maxSpeed: 580,
      accel: 365,
      handling: 2.95,
      grip: 0.89,
      nitroPower: 1.44,
      stats: { speed: 98, accel: 82, handling: 78, nitro: 95 },
      defaultColor: '#f97316',
      liveries: ['#f97316', '#ef4444', '#e2e8f0', '#22c55e']
    },
    {
      id: 'spectre',
      name: 'Spectre EV-X',
      className: 'ELECTRIC APEX',
      description: 'Instant quad-motor torque launch out of every tight hairpin.',
      topSpeedKmh: 325,
      maxSpeed: 522,
      accel: 455,
      handling: 3.45,
      grip: 0.93,
      nitroPower: 1.35,
      stats: { speed: 82, accel: 98, handling: 90, nitro: 86 },
      defaultColor: '#00e5ff',
      liveries: ['#00e5ff', '#3b82f6', '#10b981', '#f43f5e']
    },
    {
      id: 'taipan',
      name: 'Taipan Drift RS',
      className: 'STREET SPEC',
      description: 'Agile rear-wheel chassis tuned for effortless power slides.',
      topSpeedKmh: 330,
      maxSpeed: 530,
      accel: 410,
      handling: 3.65,
      grip: 0.87,
      nitroPower: 1.4,
      stats: { speed: 84, accel: 89, handling: 97, nitro: 88 },
      defaultColor: '#fbbf24',
      liveries: ['#fbbf24', '#ec4899', '#14b8a6', '#ffffff']
    }
  ],

  tracks: [
    {
      id: 'neon-harbor',
      name: 'Neon Harbor GP',
      location: 'Night Street Circuit',
      difficulty: 'Medium',
      lengthKm: '4.82 km',
      corners: 11,
      roadWidth: 158,
      theme: {
        bg: '#0b101b',
        groundDots: '#131d31',
        asphalt: '#222733',
        asphaltBorder: '#353d50',
        curbA: '#ff2e4c',
        curbB: '#e2e8f0',
        centerLine: 'rgba(0, 229, 255, 0.35)',
        propColor: '#162238',
        accentGlow: '#00e5ff'
      },
      controlPoints: [
        { x: 500, y: 350 },
        { x: 1300, y: 320 },
        { x: 2050, y: 380 },
        { x: 2250, y: 720 },
        { x: 1950, y: 1020 },
        { x: 1450, y: 940 },
        { x: 1200, y: 1280 },
        { x: 1550, y: 1520 },
        { x: 950, y: 1600 },
        { x: 420, y: 1380 },
        { x: 320, y: 880 }
      ]
    },
    {
      id: 'alpine-apex',
      name: 'Alpine Apex',
      location: 'Mountain Pass',
      difficulty: 'Technical',
      lengthKm: '4.35 km',
      corners: 9,
      roadWidth: 146,
      theme: {
        bg: '#112218',
        groundDots: '#183022',
        asphalt: '#2a2e35',
        asphaltBorder: '#434a57',
        curbA: '#ef4444',
        curbB: '#f8fafc',
        centerLine: 'rgba(255, 255, 255, 0.28)',
        propColor: '#1d4029',
        accentGlow: '#10b981'
      },
      controlPoints: [
        { x: 520, y: 420 },
        { x: 1150, y: 300 },
        { x: 1850, y: 450 },
        { x: 2150, y: 850 },
        { x: 1700, y: 1180 },
        { x: 1150, y: 1020 },
        { x: 750, y: 1380 },
        { x: 340, y: 1150 },
        { x: 380, y: 760 }
      ]
    },
    {
      id: 'solaris-gp',
      name: 'Solaris Desert GP',
      location: 'High-Speed Dunes',
      difficulty: 'Fast',
      lengthKm: '5.40 km',
      corners: 8,
      roadWidth: 174,
      theme: {
        bg: '#2b1e14',
        groundDots: '#3b291b',
        asphalt: '#2c2a2e',
        asphaltBorder: '#4c464e',
        curbA: '#f97316',
        curbB: '#fef3c7',
        centerLine: 'rgba(251, 191, 36, 0.35)',
        propColor: '#4a3220',
        accentGlow: '#f97316'
      },
      controlPoints: [
        { x: 620, y: 360 },
        { x: 1300, y: 320 },
        { x: 1980, y: 360 },
        { x: 2260, y: 720 },
        { x: 2180, y: 1220 },
        { x: 1720, y: 1500 },
        { x: 1100, y: 1460 },
        { x: 560, y: 1420 },
        { x: 300, y: 1060 },
        { x: 320, y: 620 }
      ]
    }
  ],

  aiDrivers: [
    { name: 'K. Takahashi', color: '#38bdf8' },
    { name: 'M. Rossi', color: '#a855f7' },
    { name: 'L. Vance', color: '#10b981' }
  ]
};

window.APEX_STORAGE = {
  KEY: 'apex_gp_records_v1',
  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  },
  save(records) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors
    }
  },
  recordResult(trackId, carName, bestLapMs, position) {
    const records = this.load();
    const cur = records[trackId] || { bestLapMs: null, carName: null, wins: 0, races: 0 };
    cur.races += 1;
    if (position === 1) cur.wins += 1;
    if (bestLapMs && (!cur.bestLapMs || bestLapMs < cur.bestLapMs)) {
      cur.bestLapMs = bestLapMs;
      cur.carName = carName;
    }
    records[trackId] = cur;
    this.save(records);
    return records;
  },
  clear() {
    try {
      localStorage.removeItem(this.KEY);
    } catch {
      // Ignore
    }
  }
};

window.formatRaceTime = function (ms) {
  if (!ms || !Number.isFinite(ms)) return '--:--.--';
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return (
    String(min).padStart(2, '0') +
    ':' +
    String(sec).padStart(2, '0') +
    '.' +
    String(cs).padStart(2, '0')
  );
};
