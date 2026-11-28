// Tumbang! Physics Sandbox — shared tuning, palettes and level definitions.
// Every number here is ours: no external physics library, no copied level.
(function (global) {
  'use strict';

  var TumbangConfig = {
    // Logical playfield (canvas internal resolution).
    viewWidth: 1280,
    viewHeight: 800,
    groundY: 660,

    // Verlet integration.
    gravity: 1500,          // px / s^2
    substeps: 2,            // physics substeps per 60 Hz frame
    constraintIterations: 5,
    damping: 0.999,         // per-step velocity retention
    maxParticles: 600,

    // Materials: stiffness 0..1, breakStrain = stretch fraction that snaps.
    materials: {
      wood:  { stiff: 0.9,  breakStrain: 0.22, color: '#b07a3e', dark: '#8a5a28', light: '#d9a45e' },
      plank: { stiff: 0.85, breakStrain: 0.20, color: '#c08a45', dark: '#96682c', light: '#e0aa62' },
      metal: { stiff: 1.0,  breakStrain: 0.10, color: '#8d9aa8', dark: '#5f6d7c', light: '#c3d0dc' },
      rope:  { stiff: 0.6,  breakStrain: 0.45, color: '#d8c49a', dark: '#a68f5e', light: '#efe0b8' },
      gold:  { stiff: 0.95, breakStrain: 0.30, color: '#f2c230', dark: '#b8860b', light: '#ffe27a' },
      stone: { stiff: 1.0,  breakStrain: 0.08, color: '#9a938a', dark: '#6e675f', light: '#c4bdb2' }
    },

    // Part costs in build budget (bridge level) and free-play spawn limits.
    costs: { beam: 1, plank: 1, box: 2, ball: 1, wheel: 3, rope: 1, bomb: 2 },
    bridgeBudget: 26,

    // Challenge levels. Each level is a small script the world builder runs.
    levels: [
      {
        id: 'tower',
        name: 'Menara Runtuh',
        goal: 'Jatuhkan semua balok emas dari panggung — bom dan bola boleh dipakai.',
        hint: 'Seret bom ke dekat menara, lalu klik untuk meledakkannya. Balok emas harus jatuh dari panggung.',
        bombs: 3,
        balls: 5,
        timeLimit: 0
      },
      {
        id: 'bridge',
        name: 'Jembatan',
        goal: 'Bangun jembatan menyeberangi jurang, lalu kirim gerobak sampai ke seberang.',
        hint: 'Balok kayu dan tali saja. Anggaran 26 bagian. Tekan KIRIM GEROBAK saat jembatan siap.',
        bombs: 0,
        balls: 0,
        timeLimit: 0
      },
      {
        id: 'free',
        name: 'Bebas',
        goal: 'Bangun apa saja. Runtuhkan apa saja. Tidak ada skor — cuma fisika.',
        hint: 'Pilih alat di kiri, klik-seret untuk membangun. Tarik bagian dengan mouse untuk menggoyangnya.',
        bombs: 99,
        balls: 99,
        timeLimit: 0
      }
    ],

    // Colours for the scene.
    palette: {
      skyTop: '#7ec8ee',
      skyBottom: '#dff3fb',
      hillFar: '#a8d08d',
      hillNear: '#7fb069',
      grass: '#5da24a',
      dirt: '#8a6b46',
      dirtDark: '#6d5233',
      ui: '#20303c',
      uiAccent: '#ffb020'
    }
  };

  global.TumbangConfig = TumbangConfig;
})(typeof window !== 'undefined' ? window : globalThis);
