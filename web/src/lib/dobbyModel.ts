import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type Mood = 'normal' | 'happy' | 'thinking' | 'surprised' | 'sad' | 'sleepy';

const LIME = '#c6ff3d';
const HEAD = { x: 1.16, y: 1.22, z: 1, n: 3.4 };
const OPENING = { x: 0.89, y: 0.8, n: 4 };
const LIP = 0.05;
const AROUND = 128;
const MAX_TURN = 0.44; // about 25 degrees

const radius = (t: number, s: { x: number; y: number; n: number }) => (Math.abs(Math.cos(t) / s.x) ** s.n + Math.abs(Math.sin(t) / s.y) ** s.n) ** (-1 / s.n);
const frontZ = (x: number, y: number) => HEAD.z * Math.max(0, 1 - Math.abs(x / HEAD.x) ** HEAD.n - Math.abs(y / HEAD.y) ** HEAD.n) ** (1 / HEAD.n);

/** Joins rings of AROUND points, so that there is no visible seam. */
function rings(list: THREE.Vector3[][], uv = false) {
  const points = list.flat();
  const index: number[] = [];
  for (let r = 0; r < list.length - 1; r++) {
    for (let i = 0; i < AROUND; i++) {
      const a = r * AROUND + i, b = r * AROUND + ((i + 1) % AROUND);
      index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
  }
  const g = new THREE.BufferGeometry().setFromPoints(points).setIndex(index);
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap((p) => [p.x / 2 + 0.5, p.y / 2 + 0.5]), 2));
  g.computeVertexNormals();
  return g;
}
const ring = (at: (t: number) => THREE.Vector3) => Array.from({ length: AROUND }, (_, i) => at((i / AROUND) * Math.PI * 2));

/** The white head: from inside the face opening, over its rounded edge, to the middle of the back. */
export function shell() {
  const edge = (inward: number, back: number) =>
    ring((t) => {
      const r = radius(t, OPENING);
      return new THREE.Vector3((r - inward) * Math.cos(t), (r - inward) * Math.sin(t), frontZ(r * Math.cos(t), r * Math.sin(t)) - back);
    });
  const list = [edge(LIP, 0.25)];
  for (let i = 5; i > 0; i--) list.push(edge(LIP * Math.sin((i / 5) * (Math.PI / 2)), LIP * (1 - Math.cos((i / 5) * (Math.PI / 2)))));
  for (let i = 0; i <= 64; i++) {
    list.push(ring((t) => {
      const r = radius(t, OPENING);
      const from = Math.atan2(r, frontZ(r * Math.cos(t), r * Math.sin(t)));
      const angle = from + (Math.PI - from) * (i / 64);
      const d = new THREE.Vector3(Math.sin(angle) * Math.cos(t), Math.sin(angle) * Math.sin(t), Math.cos(angle));
      return d.multiplyScalar((Math.abs(d.x / HEAD.x) ** HEAD.n + Math.abs(d.y / HEAD.y) ** HEAD.n + Math.abs(d.z / HEAD.z) ** HEAD.n) ** (-1 / HEAD.n));
    }));
  }
  return rings(list);
}

/** The dark screen, a little behind the edge of the head. */
function screen() {
  return rings(Array.from({ length: 25 }, (_, k) =>
    ring((t) => {
      const r = (radius(t, OPENING) - LIP * 0.8) * (k / 24);
      const [x, y] = [r * Math.cos(t), r * Math.sin(t)];
      return new THREE.Vector3(x, y, frontZ(x, y) - 0.06);
    })), true);
}

/** A weight plate with rounded edges, lying on the x axis. */
function plate(r: number, from: number, to: number) {
  const c = 0.06;
  const corner = (x: number, start: number) =>
    Array.from({ length: 7 }, (_, i) => new THREE.Vector2(r - c + c * Math.cos(start + (i / 6) * (Math.PI / 2)), x + c * Math.sin(start + (i / 6) * (Math.PI / 2))));
  const profile = [new THREE.Vector2(0, from), ...corner(from + c, -Math.PI / 2), ...corner(to - c, 0), new THREE.Vector2(0, to)];
  return new THREE.LatheGeometry(profile, 64).rotateZ(-Math.PI / 2);
}

/** How open the eyes are, `ms` after a blink starts: they shut fast and open slowly. */
export function lidAt(ms: number) {
  if (ms < 0 || ms > 300) return 1;
  if (ms < 80) return 1 - (ms / 80) ** 2;
  if (ms < 120) return 0;
  return 1 - (1 - (ms - 120) / 180) ** 3;
}

/** Draws the face. One unit is the same length as in the model, with y up. */
function drawFace(c: CanvasRenderingContext2D, mood: Mood, open: number, lookX: number, lookY: number) {
  const size = c.canvas.width;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#000';
  c.fillRect(0, 0, size, size);
  c.setTransform(size / 2, 0, 0, -size / 2, size / 2, size / 2);
  c.fillStyle = c.strokeStyle = c.shadowColor = LIME;
  c.shadowBlur = size * 0.035;
  c.lineCap = 'round';

  const curve = (x: number, y: number, width: number, bend: number, tilt = 0, line = 0.07) => {
    c.lineWidth = line;
    c.beginPath();
    c.moveTo(x - width / 2, y - tilt);
    c.quadraticCurveTo(x, y + bend * 2, x + width / 2, y + tilt);
    c.stroke();
  };
  const oval = (x: number, y: number, w: number, h: number) => {
    c.beginPath();
    c.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
    c.fill();
  };

  for (const side of [-1, 1]) {
    const x = side * 0.38 + lookX;
    const y = lookY + 0.1;
    if (mood === 'happy') curve(x, y - 0.05, 0.28, 0.1 * open);
    else if (mood === 'sleepy') curve(x, y - 0.1, 0.28, -0.05);
    else {
      const [w, h] = mood === 'surprised' ? [0.28, 0.48] : mood === 'normal' ? [0.24, 0.42] : [0.23, 0.32];
      // The upper lid moves further than the lower one, as in a real blink.
      const shut = (h - 0.05) * (1 - open);
      const height = h - shut;
      c.beginPath();
      c.roundRect(x - w / 2, y - h / 2 + shut * 0.25, w, height, Math.min(w, height) / 2);
      c.fill();
      if (mood === 'sad') curve(x, y + 0.27, 0.22, 0.01, -side * 0.05, 0.05);
      if (mood === 'thinking') curve(x, y + (side < 0 ? 0.24 : 0.3), 0.26, side < 0 ? 0 : 0.04, 0, 0.05);
    }
  }

  const x = lookX * 0.5;
  if (mood === 'happy') {
    c.beginPath();
    c.moveTo(x - 0.28, -0.24);
    c.bezierCurveTo(x - 0.24, -0.6, x + 0.24, -0.6, x + 0.28, -0.24);
    c.closePath();
    c.fill();
  } else if (mood === 'surprised') oval(x, -0.42, 0.24, 0.32);
  else if (mood === 'normal') curve(x, -0.32, 0.46, -0.07);
  else if (mood === 'sad') curve(x, -0.46, 0.4, 0.07);
  else curve(x, -0.42, 0.24, 0, mood === 'thinking' ? -0.03 : 0);
}

/** Puts a living Dobby in `box`. Throws when the phone cannot show 3D. */
export function startDobby(box: HTMLElement, still: boolean, onLost: () => void) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  const canvas = renderer.domElement;
  const [width, height] = [box.clientWidth, box.clientHeight];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  box.append(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.38;
  const light = new THREE.DirectionalLight('#ffffff', 1.15);
  light.position.set(-1.5, 4, 5);
  scene.add(light);

  const camera = new THREE.PerspectiveCamera(24, width / height, 1, 30);
  const half = Math.tan((12 * Math.PI) / 180);
  camera.position.z = 1 + Math.max(1.42 / half, 1.72 / (half * camera.aspect));

  const face = document.createElement('canvas');
  face.width = face.height = 512;
  const pen = face.getContext('2d')!;
  const picture = new THREE.CanvasTexture(face);
  picture.colorSpace = THREE.SRGBColorSpace;

  const head = new THREE.Group();
  const plates = new THREE.Group();
  const plastic = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const [lime, grey] = [plastic(LIME), plastic('#9aa1b0')];
  for (const side of [0, Math.PI]) {
    const ear = new THREE.Group();
    ear.rotation.y = side;
    ear.add(new THREE.Mesh(plate(0.61, 1.08, 1.4), lime), new THREE.Mesh(plate(0.38, 1.3, 1.55), grey));
    plates.add(ear);
  }
  head.add(
    new THREE.Mesh(shell(), plastic('#f3f5f8')),
    new THREE.Mesh(screen(), new THREE.MeshStandardMaterial({ color: '#0b0c0f', roughness: 0.18, envMap: environment.texture, envMapIntensity: 0.16, emissive: '#ffffff', emissiveMap: picture })),
    plates,
  );
  scene.add(head);

  let base: Mood = 'normal';
  let shown: Mood = 'normal';
  let short: { mood: Mood; until: number }[] = [];
  let now = 0, awakeSince = 0, blinkAt = 1500, nextLook = 1800, wiggleAt = -1e9;
  let gazeX = 0, gazeY = 0, eyeX = 0, eyeY = 0, turn = 0, nod = 0, plateRoll = 0, plateSpeed = 0;
  let drawn = '';

  const paint = (open: number) => {
    const key = [shown, open.toFixed(2), eyeX.toFixed(3), eyeY.toFixed(3)].join();
    if (key !== drawn) {
      drawn = key;
      drawFace(pen, shown, open, eyeX, eyeY);
      picture.needsUpdate = true;
    }
    renderer.render(scene, camera);
  };

  const wiggle = () => {
    awakeSince = wiggleAt = now;
  };
  const step = (dt: number) => {
    now += dt * 1000;
    short = short.filter((s) => s.until > now);
    const wanted = short[0]?.mood ?? (base === 'normal' && now - awakeSince > 25_000 ? 'sleepy' : base);
    // A new mood starts with a blink, and the face changes while the eyes are shut.
    if (wanted !== shown && (now < blinkAt || now > blinkAt + 300)) blinkAt = now;
    const blink = now - blinkAt;
    if (wanted !== shown && blink >= 80 && blink <= 120 + dt * 1000) shown = wanted;
    if (blink > 300) blinkAt = now + (Math.random() < 0.2 ? 120 : 2000 + Math.random() * 3500);

    if (now > nextLook) {
      const away = shown !== 'sleepy' && Math.random() < 0.65;
      gazeX = away ? (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5) : 0;
      gazeY = shown === 'thinking' ? 0.8 : shown === 'sleepy' || shown === 'sad' ? -0.6 : away ? Math.random() - 0.5 : 0;
      nextLook = now + 1200 + Math.random() * 2200;
    }
    // The head follows the eyes, which then slide back to the middle.
    turn += (gazeX * MAX_TURN - turn) * (1 - Math.exp(-3.5 * dt));
    nod += (-gazeY * 0.16 - nod) * (1 - Math.exp(-3.5 * dt));
    const quick = 1 - Math.exp(-16 * dt);
    eyeX += ((gazeX - (turn / MAX_TURN) * 0.6) * 0.2 - eyeX) * quick;
    eyeY += (gazeY * 0.05 - eyeY) * quick;

    const since = (now - wiggleAt) / 1000;
    const roll = since < 1.6 ? Math.sin(since * 15) * 0.2 * Math.exp(-since * 2.4) : 0;
    // The plates hang on a spring, so they follow a little late.
    plateSpeed += ((roll - plateRoll) * 420 - plateSpeed * 13) * dt;
    plateRoll += plateSpeed * dt;
    head.rotation.set(nod, turn, roll + Math.sin(now / 1700) * 0.02);
    head.position.y = Math.sin(now / 900) * 0.03;
    plates.rotation.z = plateRoll - roll;
    paint(lidAt(now - blinkAt));
  };

  let frame = 0, before = 0;
  const loop = (time: number) => {
    // After a pause, such as a hidden tab, go on from where he was.
    const dt = before ? Math.min((time - before) / 1000, 0.04) : 0;
    before = time;
    step(dt);
    frame = requestAnimationFrame(loop);
  };
  if (!still) frame = requestAnimationFrame(loop);

  const touch = () => {
    if (still || base !== 'normal') return;
    wiggle();
    short = [{ mood: 'surprised', until: now + 700 }, { mood: 'happy', until: now + 2700 }];
  };
  const wake = () => {
    awakeSince = now;
  };
  canvas.addEventListener('click', touch);
  canvas.addEventListener('webglcontextlost', onLost);
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);

  return {
    setMood(mood: Mood) {
      base = mood;
      if (still) {
        shown = mood;
        paint(1);
      } else if (mood === 'normal') {
        wiggle();
        short = [{ mood: 'happy', until: now + 2200 }];
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', onLost);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        o.material.dispose();
      });
      picture.dispose();
      room.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
