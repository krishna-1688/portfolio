/**
 * A stylised molar drawn entirely in code (no model file): a cusped crown, two splayed roots,
 * and a pulp chamber inside. A clipping plane that always faces the viewer cuts it open.
 * Renders on demand only: no loop runs while nothing moves.
 */
import {
  ACESFilmicToneMapping, BackSide, DirectionalLight, Group, HemisphereLight, LatheGeometry, Mesh,
  MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, Plane, Scene, SphereGeometry,
  SRGBColorSpace, Vector2, Vector3, WebGLRenderer, type BufferGeometry, type Material,
} from 'three';

function crownGeometry(): BufferGeometry {
  const g = new SphereGeometry(1, 96, 72);
  const pos = g.attributes.position!;
  const v = new Vector3();
  const cusps = [[0.44, 0.38], [-0.44, 0.38], [0.44, -0.38], [-0.44, -0.38]] as const;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let { x, y, z } = v;
    const a = Math.atan2(z, x);
    const sq = 1 + 0.07 * Math.cos(4 * a); // a squarer section
    x *= sq * 1.1;
    z *= sq * 0.98;
    if (y > 0) {
      y *= 0.6;
      let bump = 0;
      for (const [cx, cz] of cusps) bump += Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / 0.09);
      const fissure = Math.exp(-(x * x) / 0.01) * 0.6 + Math.exp(-(z * z) / 0.012) * 0.35;
      const w = Math.min(1, y / 0.3);
      y += (0.17 * bump - 0.1 * fissure) * w;
    } else {
      y *= 0.72;
      const t = -y / 0.72;
      const k = 1 - 0.2 * t * t;
      x *= k;
      z *= k;
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function rootGeometry(scale = 1): BufferGeometry {
  const prof: [number, number][] = [
    [0.0, 0.12], [0.3, 0.1], [0.37, 0], [0.37, -0.25], [0.33, -0.62], [0.26, -1.0],
    [0.18, -1.33], [0.1, -1.56], [0.04, -1.66], [0.0, -1.68],
  ];
  return new LatheGeometry(prof.map(([r, y]) => new Vector2(r * scale, y * (scale === 1 ? 1 : 0.97))), 48);
}

export interface Tooth { setCut(t: number): void; turn(dx: number, dy: number): void; destroy(): void; angle(): number }

export function mountTooth(stage: HTMLElement, canvas: HTMLCanvasElement, opts: { onFirstFrame?: () => void; onTurn?: (deg: number) => void } = {}): Tooth {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.2, 6.8);
  camera.lookAt(0, -0.1, 0);

  scene.add(new HemisphereLight(0xffffff, 0x0a3332, 1.1));
  const key = new DirectionalLight(0xfff4e6, 2.4); key.position.set(-3, 4, 5); scene.add(key);
  const rim = new DirectionalLight(0x5cc6bc, 2.2); rim.position.set(3, 1, -4); scene.add(rim);
  const fill = new DirectionalLight(0xffffff, 0.5); fill.position.set(2, -3, 3); scene.add(fill);

  const plane = new Plane(new Vector3(0, 0, -1), 3);
  const clip = [plane];
  const enamel = new MeshPhysicalMaterial({ color: 0xf6f1e7, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.25, sheen: 0.3, clippingPlanes: clip });
  const cementum = new MeshPhysicalMaterial({ color: 0xeedfc2, roughness: 0.55, clearcoat: 0.2, clippingPlanes: clip });
  const dentin = new MeshStandardMaterial({ color: 0xe9c88d, roughness: 0.85, side: BackSide, clippingPlanes: clip });
  const pulp = new MeshStandardMaterial({ color: 0xf3a64b, emissive: 0xc0501a, emissiveIntensity: 0.35, roughness: 0.5 });
  const mats: Material[] = [enamel, cementum, dentin, pulp];
  const geos: BufferGeometry[] = [];
  const keep = <T extends BufferGeometry>(g: T) => (geos.push(g), g);

  const tooth = new Group();
  const crown = keep(crownGeometry());
  tooth.add(new Mesh(crown, enamel), new Mesh(crown, dentin));
  const chamber = keep(new SphereGeometry(0.5, 48, 32));
  const ch = new Mesh(chamber, pulp); ch.scale.set(0.62, 0.36, 0.5); ch.position.y = -0.12; tooth.add(ch);

  const rootG = keep(rootGeometry());
  const canalG = keep(new LatheGeometry([[0, 0.15], [0.09, 0.1], [0.08, -0.4], [0.05, -1.0], [0.02, -1.45], [0, -1.5]].map(([r, y]) => new Vector2(r!, y!)), 24));
  for (const side of [-1, 1]) {
    const root = new Group();
    root.position.set(side * 0.4, -0.38, 0);
    root.rotation.z = side * 0.15;
    root.scale.z = 0.82;
    root.add(new Mesh(rootG, cementum), new Mesh(rootG, dentin), new Mesh(canalG, pulp));
    tooth.add(root);
  }
  const pivot = new Group();
  tooth.position.y = 0.42;
  pivot.add(tooth);
  scene.add(pivot);

  let rotY = -1.5, rotX = 0.32, vx = 0, vy = 0, raf = 0, dragging = false;
  let anim: { from: [number, number]; to: [number, number]; t0: number; dur: number } | null = null;
  const ease = (t: number) => 1 - Math.pow(1 - t, 3);
  let first = true;

  const frame = (now: number) => {
    raf = 0;
    if (anim) {
      const t = Math.min(1, (now - anim.t0) / anim.dur);
      rotY = anim.from[0] + (anim.to[0] - anim.from[0]) * ease(t);
      rotX = anim.from[1] + (anim.to[1] - anim.from[1]) * ease(t);
      if (t >= 1) anim = null;
    } else if (!dragging) {
      rotY += vx; rotX += vy; vx *= 0.92; vy *= 0.92;
      if (Math.abs(vx) < 1e-4) vx = 0;
      if (Math.abs(vy) < 1e-4) vy = 0;
    }
    rotX = Math.max(-0.7, Math.min(0.9, rotX));
    pivot.rotation.set(rotX, rotY, 0);
    renderer.render(scene, camera);
    opts.onTurn?.(angle());
    if (first) { first = false; opts.onFirstFrame?.(); }
    if (anim || dragging || vx || vy) raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const angle = () => Math.round((((rotY * 180) / Math.PI) % 360 + 360) % 360);

  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    kick();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  // drag with inertia
  let last = { x: 0, y: 0 };
  const down = (e: PointerEvent) => {
    dragging = true; anim = null; vx = vy = 0; last = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId); stage.classList.add('is-drag');
  };
  const move = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = (e.clientX - last.x) * 0.01, dy = (e.clientY - last.y) * 0.006;
    last = { x: e.clientX, y: e.clientY };
    rotY += dx; rotX += dy; vx = dx; vy = dy; kick();
  };
  const up = () => { if (!dragging) return; dragging = false; stage.classList.remove('is-drag'); kick(); };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  // intro: a short turn into view, then stillness
  anim = { from: [rotY, rotX], to: [-0.45, 0.32], t0: performance.now(), dur: 1500 };
  kick();

  return {
    angle,
    setCut(t: number) {
      plane.constant = 1.45 - t * 1.5; // 1.45 = untouched, -0.05 = cut through the middle
      kick();
    },
    turn(dx: number, dy: number) {
      anim = { from: [rotY, rotX], to: [rotY + dx, rotX + dy], t0: performance.now(), dur: 420 };
      kick();
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
