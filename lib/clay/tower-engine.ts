import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * "The Climb": a spiral tower of clay platforms, one per level. Levels you've cleared are candy
 * coloured, the next one has a spinning star over it, and the clay buddy hops on your current level.
 * Tap the scene and the buddy jumps.
 */

export type TowerOptions = {
  level: number;
  /** 0–1 progress through the current level: the next platform glows more as it fills. */
  progress: number;
  dark: boolean;
  reduced: boolean;
};

export type Tower = {
  setDark(dark: boolean): void;
  jump(): void;
  dispose(): void;
};

const CANDY = ["#FF5FA2", "#FF8A34", "#FFD23F", "#3CC4F0", "#2A5BFF", "#2FBF71"];
const STEP_ANGLE = 0.78;
const STEP_Y = 0.82;
const RADIUS = 2.35;

function clay(color: THREE.ColorRepresentation, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.62,
    metalness: 0,
    sheen: 0.6,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color("#ffffff"),
    clearcoat: 0.08,
    ...extra,
  });
}

function starShape(outer: number, inner: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function labelTexture(text: string, bg: string, fg: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.beginPath();
  g.arc(64, 64, 56, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = fg;
  g.font = `800 ${text.length > 2 ? 44 : 58}px "Bricolage Grotesque", system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createTower(canvas: HTMLCanvasElement, opts: TowerOptions): Tower {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);

  const hemi = new THREE.HemisphereLight("#fff4e6", "#f2c9a8", 1.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffffff", 2.2);
  sun.position.set(4, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  const rim = new THREE.DirectionalLight("#9ec5ff", 0.8);
  rim.position.set(-6, 3, -4);
  scene.add(rim);

  const level = Math.max(1, Math.floor(opts.level));
  const first = Math.max(1, level - 3);
  const last = level + 4;
  const angleOf = (i: number) => (i - level) * STEP_ANGLE;
  const posOf = (i: number) => new THREE.Vector3(Math.sin(angleOf(i)) * RADIUS, (i - level) * STEP_Y, Math.cos(angleOf(i)) * RADIUS);

  const tower = new THREE.Group();
  scene.add(tower);

  const platformGeo = new RoundedBoxGeometry(1.5, 0.42, 1.5, 4, 0.18);
  // Levels ahead are pastel versions of their candy colour, so the tower reads as one toy.
  const lockedMats: { mat: THREE.MeshPhysicalMaterial; candy: string }[] = [];
  const pastel = (candy: string, dark: boolean) => new THREE.Color(candy).lerp(new THREE.Color(dark ? "#3a2c25" : "#fbf3ea"), dark ? 0.68 : 0.74);
  const platforms: { mesh: THREE.Mesh; i: number; delay: number }[] = [];
  const disposables: { dispose(): void }[] = [platformGeo];

  for (let i = first; i <= last; i++) {
    let mat: THREE.MeshPhysicalMaterial;
    if (i <= level) {
      mat = clay(CANDY[(i - 1) % CANDY.length]);
      disposables.push(mat);
    } else if (i === level + 1) {
      const c = CANDY[(i - 1) % CANDY.length];
      mat = clay(pastel(c, opts.dark), { emissive: new THREE.Color(c), emissiveIntensity: 0.1 + opts.progress * 0.35 });
      lockedMats.push({ mat, candy: c });
      disposables.push(mat);
    } else {
      const c = CANDY[(i - 1) % CANDY.length];
      mat = clay(pastel(c, opts.dark));
      lockedMats.push({ mat, candy: c });
      disposables.push(mat);
    }
    const mesh = new THREE.Mesh(platformGeo, mat);
    mesh.position.copy(posOf(i));
    mesh.rotation.y = angleOf(i);
    mesh.castShadow = mesh.receiveShadow = true;
    tower.add(mesh);

    // Level number, a little clay coin in front of the platform.
    const isDone = i < level;
    const isNow = i === level;
    const tex = labelTexture(String(i), isNow ? "#14213D" : isDone ? "#ffffff" : "#f8efe4", isNow ? "#FFD23F" : isDone ? "#14213D" : "#a8957f");
    const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.setScalar(isNow ? 0.62 : 0.46);
    const r = RADIUS + 0.95;
    sprite.position.set(Math.sin(angleOf(i)) * r, (i - level) * STEP_Y - 0.05, Math.cos(angleOf(i)) * r);
    tower.add(sprite);
    disposables.push(tex, spriteMat);

    platforms.push({ mesh, i, delay: Math.abs(i - level) * 0.07 });
  }

  // The goal star over the next platform.
  const starGeo = new THREE.ExtrudeGeometry(starShape(0.34, 0.15), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 4 });
  starGeo.center();
  const starMat = clay("#FFD23F", { emissive: new THREE.Color("#FFB800"), emissiveIntensity: 0.25 });
  const star = new THREE.Mesh(starGeo, starMat);
  const nextPos = posOf(level + 1);
  star.position.set(nextPos.x, nextPos.y + 0.95, nextPos.z);
  star.castShadow = true;
  tower.add(star);
  disposables.push(starGeo, starMat);

  // The clay buddy.
  const buddy = new THREE.Group();
  const bodyMat = clay("#2A5BFF");
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 40, 32), bodyMat);
  body.scale.set(1, 0.92, 1);
  body.castShadow = true;
  buddy.add(body);
  const white = clay("#ffffff", { roughness: 0.35 });
  const black = new THREE.MeshStandardMaterial({ color: "#14213D", roughness: 0.3 });
  const cheekMat = clay("#FF8FBF");
  const eyeGeo = new THREE.SphereGeometry(0.11, 20, 16);
  const pupilGeo = new THREE.SphereGeometry(0.055, 16, 12);
  const cheekGeo = new THREE.SphereGeometry(0.06, 16, 12);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, white);
    eye.position.set(side * 0.15, 0.08, 0.34);
    eye.scale.z = 0.6;
    const pupil = new THREE.Mesh(pupilGeo, black);
    pupil.position.set(side * 0.15, 0.08, 0.41);
    const cheek = new THREE.Mesh(cheekGeo, cheekMat);
    cheek.position.set(side * 0.27, -0.06, 0.3);
    cheek.scale.set(1, 0.6, 0.5);
    buddy.add(eye, pupil, cheek);
  }
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), black);
  antenna.position.y = 0.48;
  const bobble = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), clay("#FFD23F"));
  bobble.position.y = 0.6;
  buddy.add(antenna, bobble);
  const nowPos = posOf(level);
  const buddyBase = new THREE.Vector3(nowPos.x, nowPos.y + 0.21 + 0.39, nowPos.z);
  buddy.position.copy(buddyBase);
  buddy.rotation.y = angleOf(level);
  tower.add(buddy);
  disposables.push(body.geometry, bodyMat, white, black, cheekMat, eyeGeo, pupilGeo, cheekGeo, antenna.geometry, bobble.geometry, bobble.material as THREE.Material);

  // Floating clay bits around the tower.
  const decoGeos = [
    new THREE.TorusGeometry(0.22, 0.09, 16, 32),
    new THREE.IcosahedronGeometry(0.2, 0),
    new THREE.CapsuleGeometry(0.1, 0.22, 6, 12),
    new THREE.SphereGeometry(0.16, 24, 16),
  ];
  disposables.push(...decoGeos);
  const decos: { mesh: THREE.Mesh; base: THREE.Vector3; speed: number; phase: number }[] = [];
  for (let k = 0; k < 9; k++) {
    const mat = clay(CANDY[k % CANDY.length]);
    disposables.push(mat);
    const mesh = new THREE.Mesh(decoGeos[k % decoGeos.length], mat);
    const a = k * 2.1 + 0.6;
    const r = 3.6 + (k % 3) * 0.7;
    const base = new THREE.Vector3(Math.sin(a) * r, (k - 4) * 0.62, Math.cos(a) * r - 0.5);
    mesh.position.copy(base);
    mesh.castShadow = true;
    scene.add(mesh);
    decos.push({ mesh, base, speed: 0.4 + (k % 4) * 0.15, phase: k * 1.3 });
  }

  function setDark(dark: boolean) {
    hemi.color.set(dark ? "#ffd9b8" : "#fff4e6");
    hemi.groundColor.set(dark ? "#3b2418" : "#f2c9a8");
    hemi.intensity = dark ? 1.1 : 1.6;
    sun.intensity = dark ? 1.6 : 2.2;
    rim.color.set(dark ? "#ff7ab8" : "#9ec5ff");
    rim.intensity = dark ? 1.4 : 0.8;
    for (const l of lockedMats) l.mat.color.copy(pastel(l.candy, dark));
  }
  setDark(opts.dark);

  // Sizing.
  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Narrow boxes need the camera further back to fit the tower.
    const dist = camera.aspect < 0.9 ? 15.5 : camera.aspect < 1.3 ? 13 : 12;
    camera.userData.dist = dist;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  if (canvas.parentElement) ro.observe(canvas.parentElement);
  resize();

  // Pointer parallax.
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  function onPointer(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  }
  window.addEventListener("pointermove", onPointer, { passive: true });

  let jumpAt = -10;
  let jumpBig = false;
  function jump() {
    jumpAt = clock.getElapsedTime();
    jumpBig = true;
  }

  const clock = new THREE.Clock();
  const ease = (t: number) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);

  function frame() {
    const t = opts.reduced ? 10 : clock.getElapsedTime();

    // Intro: platforms pop up in a wave from your level outward, the buddy drops in.
    for (const p of platforms) {
      const k = Math.min(1, Math.max(0, (t - p.delay) / 0.55));
      p.mesh.scale.setScalar(Math.max(0.001, ease(k)));
      if (p.i !== level) p.mesh.position.y = (p.i - level) * STEP_Y + Math.sin(t * 1.2 + p.i) * 0.05;
    }
    const drop = Math.min(1, t / 0.9);
    const dropY = (1 - ease(drop)) * 3;

    // Hop every 2.6 s, or a big spin jump when tapped.
    const since = t - jumpAt;
    let hop = 0;
    let squash = 1;
    let spin = 0;
    if (since < 0.9 && jumpBig) {
      const k = since / 0.9;
      hop = Math.sin(k * Math.PI) * 1.2;
      spin = k * Math.PI * 2;
      squash = k > 0.92 ? 0.85 : 1;
    } else {
      jumpBig = false;
      const cyc = (t % 2.6) / 2.6;
      if (cyc < 0.22) {
        const k = cyc / 0.22;
        hop = Math.sin(k * Math.PI) * 0.35;
      } else if (cyc < 0.3) {
        squash = 0.88 + ((cyc - 0.22) / 0.08) * 0.12;
      }
    }
    buddy.position.set(buddyBase.x, buddyBase.y + hop + dropY, buddyBase.z);
    buddy.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    buddy.rotation.y = angleOf(level) + spin + pointer.x * 0.5;

    star.rotation.y = t * 1.4;
    star.position.y = nextPos.y + 0.95 + Math.sin(t * 2) * 0.08;

    for (const d of decos) {
      d.mesh.position.set(d.base.x, d.base.y + Math.sin(t * d.speed + d.phase) * 0.25, d.base.z);
      d.mesh.rotation.set(t * d.speed * 0.6, t * d.speed, 0);
    }

    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    const dist = camera.userData.dist ?? 9.5;
    const a = 0.32 + Math.sin(t * 0.25) * 0.12 + pointer.x * 0.18;
    camera.position.set(Math.sin(a) * dist, 3.4 - pointer.y * 0.6, Math.cos(a) * dist);
    camera.lookAt(0.6, 1.1, 0);

    renderer.render(scene, camera);
  }

  // Run only while on screen and the tab is visible.
  let raf = 0;
  let onScreen = true;
  function loop() {
    frame();
    raf = requestAnimationFrame(loop);
  }
  function update() {
    cancelAnimationFrame(raf);
    raf = 0;
    if (opts.reduced) {
      frame();
      return;
    }
    if (onScreen && !document.hidden) raf = requestAnimationFrame(loop);
  }
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    update();
  });
  io.observe(canvas);
  document.addEventListener("visibilitychange", update);
  update();

  return {
    setDark(dark) {
      setDark(dark);
      if (opts.reduced || !raf) frame();
    },
    jump,
    dispose() {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("pointermove", onPointer);
      for (const d of disposables) d.dispose();
      renderer.dispose();
    },
  };
}
