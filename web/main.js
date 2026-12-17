import * as THREE from 'three';
import { camAt, stateAt } from './story.js';

const W = Number(new URLSearchParams(location.search).get('w')) || 720;
const H = Number(new URLSearchParams(location.search).get('h')) || 1280;

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#222432');
scene.fog = new THREE.Fog('#222432', 6.5, 16);

const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 30);

// --- Tekstur Prosedural Kanvas (Roughness & Serat Kayu) ---
function makeWoodTexture(base = '#8f603c', dark = '#5a3a22') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = i % 3 === 0 ? dark : 'rgba(255,220,185,0.12)';
    ctx.lineWidth = 1 + (i % 4);
    ctx.beginPath();
    const y = (i / 90) * 512;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + Math.sin(i) * 8, 340, y - Math.cos(i) * 8, 512, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#734f34';
  ctx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    ctx.fillStyle = row % 2 === 0 ? '#7c5639' : '#6f4b31';
    ctx.fillRect(0, y, 512, 62);
    ctx.fillStyle = '#3e2718';
    ctx.fillRect(0, y + 62, 512, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const woodTex = makeWoodTexture();
const floorTex = makeFloorTexture();

// --- Pencahayaan: Hangat Lampu Meja + Malam Biru Lembut ---
const hemi = new THREE.HemisphereLight('#7a94c7', '#4d3625', 0.65);
scene.add(hemi);

const deskLight = new THREE.PointLight('#ffca88', 5.2, 8.5, 1.6);
deskLight.position.set(1.05, 1.55, 0.05);
deskLight.castShadow = true;
deskLight.shadow.mapSize.set(1024, 1024);
deskLight.shadow.bias = -0.0005;
scene.add(deskLight);

const windowRim = new THREE.DirectionalLight('#6b8cff', 0.55);
windowRim.position.set(-2.5, 2.8, -1.5);
scene.add(windowRim);

// --- Lingkungan Kamar Satu Lokasi ---
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(12, 12),
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.02 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const wallMat = new THREE.MeshStandardMaterial({ color: '#c49d7a', roughness: 0.92, metalness: 0.0 });
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), wallMat);
backWall.position.set(0, 3, -1.8);
backWall.receiveShadow = true;
scene.add(backWall);

const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), new THREE.MeshStandardMaterial({ color: '#b58d6c', roughness: 0.94 }));
sideWall.rotation.y = Math.PI / 2;
sideWall.position.set(-2.6, 3, 2.2);
sideWall.receiveShadow = true;
scene.add(sideWall);

// Karpet
const rug = new THREE.Mesh(
  new THREE.BoxGeometry(2.6, 0.02, 2.0),
  new THREE.MeshStandardMaterial({ color: '#5c6f68', roughness: 0.96 })
);
rug.position.set(-0.2, 0.01, 0.3);
rug.receiveShadow = true;
scene.add(rug);

// Lemari / Laci Kayu (dengan laci yang bisa bergerak)
const cabinetGroup = new THREE.Group();
cabinetGroup.position.set(0.95, 0, -0.25);
scene.add(cabinetGroup);

const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.58, metalness: 0.05 });
const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.65), woodMat);
bodyMesh.position.y = 0.525;
bodyMesh.castShadow = true;
bodyMesh.receiveShadow = true;
cabinetGroup.add(bodyMesh);

const drawerGroup = new THREE.Group();
drawerGroup.position.set(0, 0.66, 0.33);
cabinetGroup.add(drawerGroup);

const drawerFront = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.28, 0.05), woodMat);
drawerFront.castShadow = true;
drawerFront.receiveShadow = true;
drawerGroup.add(drawerFront);

const knob = new THREE.Mesh(
  new THREE.SphereGeometry(0.032, 16, 16),
  new THREE.MeshStandardMaterial({ color: '#d9a462', roughness: 0.35, metalness: 0.4 })
);
knob.position.set(0, 0, 0.04);
drawerGroup.add(knob);

// Lampu Meja di atas laci
const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.04, 24), new THREE.MeshStandardMaterial({ color: '#3b322b', roughness: 0.5 }));
lampBase.position.set(0.15, 1.07, 0.0);
cabinetGroup.add(lampBase);

const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 12), new THREE.MeshStandardMaterial({ color: '#c49b57', roughness: 0.35, metalness: 0.6 }));
lampStem.position.set(0.15, 1.26, 0.0);
cabinetGroup.add(lampStem);

const lampShade = new THREE.Mesh(
  new THREE.ConeGeometry(0.22, 0.22, 24, 1, true),
  new THREE.MeshStandardMaterial({ color: '#f3be72', roughness: 0.45, emissive: '#ff9d3b', emissiveIntensity: 0.35, side: THREE.DoubleSide })
);
lampShade.position.set(0.08, 1.48, 0.05);
lampShade.rotation.z = 0.22;
cabinetGroup.add(lampShade);

// Tempat Sampah Kosong
const bin = new THREE.Mesh(
  new THREE.CylinderGeometry(0.22, 0.18, 0.44, 28, 1, true),
  new THREE.MeshStandardMaterial({ color: '#53565e', roughness: 0.48, metalness: 0.25, side: THREE.DoubleSide })
);
bin.position.set(0.25, 0.22, 0.42);
bin.castShadow = true;
bin.receiveShadow = true;
scene.add(bin);

// --- Karakter 2D Bean-Head Card (Canvas-Drawn dengan Garis Plum) ---
const charCanvas = document.createElement('canvas');
charCanvas.width = 600;
charCanvas.height = 1000;
const charCtx = charCanvas.getContext('2d');
const charTex = new THREE.CanvasTexture(charCanvas);
charTex.colorSpace = THREE.SRGBColorSpace;

const charPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(1.15, 1.92),
  new THREE.MeshBasicMaterial({ map: charTex, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide })
);
charPlane.position.set(-0.35, 0.96, 0.28);
scene.add(charPlane);

// Bayangan kontak kaki karakter
const blob = new THREE.Mesh(
  new THREE.CircleGeometry(0.32, 24),
  new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28, depthWrite: false })
);
blob.rotation.x = -Math.PI / 2;
blob.position.set(-0.35, 0.025, 0.28);
scene.add(blob);

// Kabel kusut sebagai properti 3D sederhana
const cableGroup = new THREE.Group();
const cableMat = new THREE.MeshStandardMaterial({ color: '#2b2d34', roughness: 0.42, metalness: 0.1 });
for (let i = 0; i < 3; i++) {
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.085 + i * 0.015, 0.012, 10, 24), cableMat);
  loop.rotation.set(i * 0.8, i * 1.1, i * 0.5);
  cableGroup.add(loop);
}
scene.add(cableGroup);

function drawCharacter(state) {
  const ctx = charCtx;
  ctx.clearRect(0, 0, 600, 1000);
  ctx.save();
  ctx.translate(300, 960);

  // Napas halus
  const sY = 1 + state.breath * 0.5;
  ctx.scale(1, sY);

  // Garis tepi plum khas
  ctx.strokeStyle = '#3b1f33';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Kaki / celana
  ctx.fillStyle = '#53626b';
  ctx.beginPath();
  ctx.roundRect(-88, -280, 74, 250, 24);
  ctx.roundRect(14, -280, 74, 250, 24);
  ctx.fill();
  ctx.stroke();

  // Badan sweater rajut
  ctx.fillStyle = '#b49272';
  ctx.beginPath();
  ctx.roundRect(-118, -560, 236, 300, 68);
  ctx.fill();
  ctx.stroke();

  // Garis rajut sweater
  ctx.strokeStyle = 'rgba(59,31,51,0.22)';
  ctx.lineWidth = 5;
  for (let y = -500; y <= -320; y += 45) {
    ctx.beginPath();
    ctx.moveTo(-100, y);
    ctx.lineTo(100, y);
    ctx.stroke();
  }

  // Kepala bean-head
  ctx.save();
  ctx.translate(0, -560);
  ctx.rotate(state.headTilt);
  ctx.strokeStyle = '#3b1f33';
  ctx.lineWidth = 10;
  ctx.fillStyle = '#f3d2b3';
  ctx.beginPath();
  ctx.roundRect(-95, -240, 190, 250, [95, 95, 72, 72]);
  ctx.fill();
  ctx.stroke();

  // Mata
  ctx.fillStyle = '#2d1c29';
  if (state.blink) {
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-48, -120); ctx.lineTo(-22, -120);
    ctx.moveTo(22, -120);  ctx.lineTo(48, -120);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(-35, -122, 10, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(35, -122, 10, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Alis & mulut sesuai mood
  ctx.lineWidth = 6;
  ctx.beginPath();
  if (state.mood === 'tired') {
    ctx.moveTo(-52, -155); ctx.lineTo(-18, -148);
    ctx.moveTo(52, -155);  ctx.lineTo(18, -148);
  } else {
    ctx.moveTo(-52, -150); ctx.lineTo(-20, -162);
    ctx.moveTo(52, -150);  ctx.lineTo(20, -162);
  }
  ctx.stroke();

  ctx.beginPath();
  if (state.mood === 'doubtful') {
    ctx.moveTo(-24, -78); ctx.quadraticCurveTo(0, -90, 24, -74);
  } else {
    ctx.moveTo(-22, -74); ctx.quadraticCurveTo(0, -86, 22, -74);
  }
  ctx.stroke();

  ctx.restore();
  ctx.restore();
  charTex.needsUpdate = true;
}

window.renderFrame = function renderFrame(f) {
  const cam = camAt(f);
  camera.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
  camera.lookAt(cam.target[0], cam.target[1], cam.target[2]);

  const st = stateAt(f);
  drawerGroup.position.z = 0.33 + st.drawerOpen * 0.32;
  deskLight.intensity = 5.2 * st.moodWarmth;

  // Posisi kabel: bergerak antara atas tempat sampah dan laci
  cableGroup.visible = st.cableVisible;
  if (st.cableVisible) {
    cableGroup.position.set(
      0.22 + (1 - st.cableHover) * 0.55,
      0.78 + Math.sin(f * 0.08) * 0.03,
      0.38 - (1 - st.cableHover) * 0.12
    );
    cableGroup.rotation.y = f * 0.015;
    cableGroup.rotation.z = Math.sin(f * 0.06) * 0.18;
  }

  drawCharacter(st);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/jpeg', 0.92);
};

window.renderFrame(0);
window.ready = true;
