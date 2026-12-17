// Konfigurasi timing untuk durasi ~48 detik @ 30fps (1440 frame)
export const FPS = 30;
export const TOTAL_FRAMES = 1440; // Sesuaikan dengan durasi exact file audio (detik * 30)

// Helper interpolasi halus (smootherstep)
export function smooth(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function lerpVec3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// Keyframe kamera kontinu (tanpa cut, karena masih satu lokasi kamar)
// [frame, pos [x,y,z], target [x,y,z]]
const CAM_KEYS = [
  // Hook (0–5 dtk / f 0–150): MCU karakter pegang kabel di atas tempat sampah
  [0,    [0.0, 1.38, 3.05],  [0.0, 1.05, 0.0]],
  [150,  [0.12, 1.35, 2.85], [0.05, 1.02, 0.0]],

  // Setting & Eskalasi 1 (5–18 dtk / f 150–540): Pull-back & glide ke samping melihat laci penuh
  [300,  [1.05, 1.52, 3.85], [0.22, 1.02, -0.1]],
  [540,  [1.15, 1.48, 3.65], [0.25, 0.98, -0.15]],

  // Eskalasi 2 (18–32 dtk / f 540–960): Glide lebih dekat ke tangan & tempat sampah yang tetap kosong
  [720,  [-0.55, 1.25, 2.95], [0.15, 0.85, 0.05]],
  [960,  [-0.25, 1.32, 2.75], [0.08, 0.98, 0.0]],

  // Pivot & Twist (32–48 dtk / f 960–1440): Push-in tenang & intim ke wajah + laci tertutup
  [1200, [0.18, 1.42, 2.35], [0.12, 1.15, -0.05]],
  [1440, [0.24, 1.46, 2.15], [0.18, 1.18, -0.15]],
];

export function camAt(f) {
  let i = 0;
  while (i < CAM_KEYS.length - 2 && f > CAM_KEYS[i + 1][0]) i++;
  const [f0, p0, t0] = CAM_KEYS[i];
  const [f1, p1, t1] = CAM_KEYS[i + 1];
  const u = smooth((f - f0) / Math.max(1, f1 - f0));

  // Subtle breathing/handheld micro-drift agar tidak kaku
  const driftX = Math.sin(f * 0.031) * 0.014 + Math.cos(f * 0.017) * 0.008;
  const driftY = Math.sin(f * 0.043) * 0.01;

  const pos = lerpVec3(p0, p1, u);
  const tgt = lerpVec3(t0, t1, u);
  return {
    pos: [pos[0] + driftX, pos[1] + driftY, pos[2]],
    target: [tgt[0], tgt[1], tgt[2]],
  };
}

// State adegan & animasi karakter/properti berdasarkan frame
export function stateAt(f) {
  const t = f / FPS;

  // Laci terbuka (0..1) di awal, lalu ditutup pelan menjelang twist (f 1050–1170)
  let drawerOpen = 0.85;
  if (f >= 1050 && f <= 1180) {
    drawerOpen = lerp(0.85, 0.0, smooth((f - 1050) / 130));
  } else if (f > 1180) {
    drawerOpen = 0.0;
  }

  // Posisi tangan memegang kabel: ragu di atas tempat sampah -> naik sedikit -> kembali ke laci
  let cableHover = 0; // 0 = dekat laci, 1 = di atas tempat sampah
  if (f < 210) {
    cableHover = smooth(f / 120) * 0.9;
  } else if (f < 520) {
    cableHover = lerp(0.9, 0.25, smooth((f - 210) / 180));
  } else if (f < 840) {
    // Ragu-ragu: bolak-balik sedikit
    cableHover = 0.55 + Math.sin((f - 520) * 0.04) * 0.32;
  } else if (f < 1030) {
    // Masukkan kembali ke laci
    cableHover = lerp(0.55, 0.0, smooth((f - 840) / 150));
  } else {
    cableHover = 0.0;
  }

  const cableVisible = f < 1040;

  // Pencahayaan berubah sedikit lebih teduh saat twist (f 960–1440)
  const moodWarmth = f > 960 ? lerp(1.0, 0.72, smooth((f - 960) / 360)) : 1.0;

  // Ekspresi karakter
  let mood = "hesitant";
  if (f < 180) mood = "hesitant";
  else if (f < 540) mood = "thinking";
  else if (f < 960) mood = "doubtful";
  else mood = "tired";

  // Kedipan alami
  const blink = (f % 105 >= 0 && f % 105 <= 4) || (f % 217 >= 0 && f % 217 <= 3);

  return {
    t,
    drawerOpen,
    cableHover,
    cableVisible,
    moodWarmth,
    mood,
    blink,
    breath: Math.sin(t * 2.1) * 0.015,
    headTilt: Math.sin(t * 0.9) * 0.045 + (f > 960 ? -0.06 : 0),
  };
}
