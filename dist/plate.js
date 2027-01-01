import * as T from './vendor/three.module.min.js';

let sceneView;
export function mount(button) {
  try {
    sceneView ??= createPlate();
    sceneView.attach(button);
  } catch {
    /* The static plate remains visible without WebGL. */
  }
}

function createPlate() {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  const canvas = renderer.domElement;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-3, 3, 3 / 1.28, -3 / 1.28, 0.1, 30);
  camera.position.z = 10;
  const dish = new T.Group();
  scene.add(dish);
  scene.add(new T.HemisphereLight(0xfffdfa, 0xffe2bc, 1.49));
  const sun = new T.DirectionalLight(0xfff2d7, 2.0);
  sun.position.set(-3, 4, 7);
  Object.assign(sun.shadow.camera, {
    left: -3,
    right: 3,
    top: 3,
    bottom: -3,
    near: 0.5,
    far: 16,
  });
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.012;
  scene.add(sun);
  const rim = new T.DirectionalLight(0xfff8e2, 1.2);
  rim.position.set(2, 3, -3);
  scene.add(rim);
  const TAU = 2 * Math.PI;
  let seed = 45;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const materials = new Map();
  function mesh(parent, geo, color, x = 0, y = 0, z = 0, gloss = 0) {
    const key = color + ':' + gloss;
    if (!materials.has(key))
      materials.set(
        key,
        new T.MeshPhongMaterial({
          color,
          specular: new T.Color().setScalar(gloss),
          shininess: 38,
        }),
      );
    const m = new T.Mesh(geo, materials.get(key));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const ball = new T.SphereGeometry(1, 32, 20),
    small = new T.SphereGeometry(1, 10, 7);
  function oval(parent, color, x, y, z, w, h, d, gloss = 0) {
    const m = mesh(parent, w < 0.12 ? small : ball, color, x, y, z, gloss);
    m.scale.set(w, h, d);
    return m;
  }
  const items = [];
  function food(x, y, z, angle) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.z = angle;
    items.push({ g, base: g.position.clone(), angle });
    dish.add(g);
    return g;
  }
  // Rounded ceramic profile and painted rim
  const profile = [
    [0, -0.23],
    [1.55, -0.23],
    [1.72, -0.21],
    [2.05, -0.12],
    [2.48, 0.095],
    [2.55, 0.15],
    [2.555, 0.19],
    [2.54, 0.224],
    [2.5, 0.24],
    [2.42, 0.222],
    [2.2, 0.14],
    [1.97, 0.045],
    [1.82, 0.009],
    [1.64, 0],
    [0, 0],
  ];
  const plate = mesh(
    dish,
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      112,
    ),
    '#faf1db',
    0,
    0,
    0,
    0.09,
  );
  plate.rotation.x = Math.PI / 2;
  plate.castShadow = false;
  for (const [r, z, t] of [
    [2.475, 0.238, 0.021],
    [2.39, 0.214, 0.009],
  ])
    mesh(dish, new T.TorusGeometry(r, t, 6, 120), '#247568', 0, 0, z);
  // Soft contact shading beneath the food
  const shadow = document.createElement('canvas');
  shadow.width = shadow.height = 128;
  const ctx = shadow.getContext('2d'),
    fade = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
  fade.addColorStop(0, '#411907aa');
  fade.addColorStop(0.65, '#52280866');
  fade.addColorStop(1, '#56230000');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const shade = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadow),
    transparent: true,
    depthWrite: false,
  });
  function contact(x, y, z, w, h) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), shade);
    m.position.set(x, y, z);
    dish.add(m);
    return m;
  }
  const eggShadow = contact(-0.55, 0, 0.038, 3.4, 3.8);
  contact(1, 0.46, 0.043, 2.1, 3);
  contact(0.71, -1.15, 0.06, 2.1, 1.4);
  function raised(parent, path, color, z, depth, bevel) {
    return mesh(
      parent,
      new T.ExtrudeGeometry(path, {
        depth,
        bevelSegments: 4,
        bevelThickness: bevel,
        bevelSize: bevel,
        curveSegments: 12,
      }),
      color,
      0,
      0,
      z,
    );
  }
  const bread = food(-0.76, 0.13, 0.19, 0.32);
  const loaf = new T.Shape();
  loaf.moveTo(-0.84, 0.45);
  loaf.bezierCurveTo(-1.49, 1.43, 1.49, 1.43, 0.84, 0.45);
  loaf.lineTo(0.83, -0.85);
  loaf.quadraticCurveTo(0.83, -1.05, 0.62, -1.05);
  loaf.lineTo(-0.62, -1.05);
  loaf.quadraticCurveTo(-0.83, -1.05, -0.83, -0.85);
  loaf.closePath();
  raised(bread, loaf, '#a54b19', 0, 0.15, 0.115);
  raised(bread, loaf, '#ed902e', 0.201, 0.04, 0.064);
  raised(bread, loaf, '#ffbe57', 0.278, 0.005, 0.035).scale.set(
    0.975,
    0.975,
    1,
  );
  for (let i = 0; i < 42; i++) {
    const x = random() * 1.56 - 0.78,
      y = random() * 1.84 - 0.92;
    if (x * x + y * y < 0.5) continue;
    const size = 0.014 + 0.035 * random();
    oval(
      bread,
      i % 2 ? '#dc852c' : '#ffe094',
      x,
      y,
      0.32,
      size,
      size * 0.74,
      0.012,
    );
  }
  // A slightly uneven fried egg with a domed yolk
  const egg = food(-0.72, 0.06, 0.55, -0.15),
    white = new T.Shape();
  const edge = Array.from({ length: 18 }, (_, i) => {
    const a = (TAU * i) / 18,
      r = 0.71 + random() * 0.23;
    return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r * 1.08);
  });
  const outline = new T.CatmullRomCurve3(
    edge.map((p) => new T.Vector3(p.x, p.y, 0)),
    true,
  );
  outline
    .getPoints(90)
    .forEach(({ x, y }, i) => (i ? white.lineTo(x, y) : white.moveTo(x, y)));
  raised(egg, white, '#fffdf0', 0, 0.018, 0.065);
  oval(egg, '#fffdf4', -0.04, 0.02, 0.06, 0.59, 0.63, 0.099, 0.025);
  oval(egg, '#ff9c05', -0.05, 0, 0.117, 0.447, 0.45, 0.337, 0.24);
  oval(egg, '#fff1a6', -0.226, 0.105, 0.418, 0.081, 0.045, 0.012).rotation.z =
    0.5;
  for (let i = 0; i < 18; i++) {
    const a = TAU * random(),
      r = 0.52 + random() * 0.22;
    oval(
      egg,
      i % 3 ? '#552e11' : '#9c6132',
      r * Math.sin(a),
      r * Math.cos(a),
      0.092,
      0.013 + random() * 0.014,
      0.016,
      0.012,
    );
  }
  // Cross section of avocado with curved skin and a brown stone
  const avo = food(1.03, 0.55, 0.13, -0.39);
  function pear(color, z, w, h, d) {
    const geo = new T.SphereGeometry(1, 44, 28),
      pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++)
      pos.setX(i, pos.getX(i) * (1 - 0.3 * pos.getY(i)));
    geo.computeVertexNormals();
    const m = mesh(avo, geo, color, 0, 0, z);
    m.scale.set(w, h, d);
  }
  pear('#23492a', 0.263, 0.652, 1.08, 0.337);
  pear('#60a432', 0.407, 0.627, 1.049, 0.259);
  pear('#a3cc36', 0.536, 0.598, 1.01, 0.177);
  pear('#e0e953', 0.624, 0.536, 0.916, 0.124);
  oval(avo, '#ffe16e', 0, -0.22, 0.717, 0.42, 0.46, 0.055);
  oval(avo, '#88411e', 0, -0.22, 0.75, 0.342, 0.363, 0.28, 0.08);
  avo.rotation.x = 0.13;
  function leaf(parent, x, y, z, angle, size) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.z = angle;
    g.scale.setScalar(size);
    parent.add(g);
    const geo = new T.SphereGeometry(1, 18, 14),
      p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i);
      p.setX(i, p.getX(i) * (1 - 0.7 * t * t));
      p.setZ(i, p.getZ(i) + 2 * t * t);
    }
    geo.computeVertexNormals();
    mesh(g, geo, '#398738').scale.set(0.22, 0.45, 0.055);
    oval(g, '#92bd48', 0, -0.045, 0.061, 0.012, 0.328, 0.008);
  }
  const greens = food(0.03, 1.33, 0.34, 0);
  leaf(greens, -0.17, 0.16, 0, 0.8, 1.08);
  leaf(greens, 0.05, 0.17, 0.02, -0.09, 1.04);
  leaf(greens, 0.29, 0.05, 0.12, -0.92, 0.86);
  for (const [x, y, r] of [
    [0.36, -0.98, 0.39],
    [1.17, -0.79, 0.363],
    [0.9, -1.47, 0.327],
  ]) {
    const tomato = food(x, y, r + 0.094, random() * TAU);
    oval(tomato, '#ed3218', 0, 0, 0, r, r, r * 0.96, 0.34);
    for (let i = 0; i < 5; i++) {
      const a = (TAU * i) / 5;
      oval(
        tomato,
        '#34731c',
        0.065 * Math.sin(a),
        0.065 * Math.cos(a),
        r * 0.95,
        0.037,
        0.105,
        0.017,
      ).rotation.z = -a;
    }
    oval(tomato, '#477c21', 0, 0, r, 0.031, 0.031, 0.071);
  }
  const herb = food(-0.12, -1.45, 0.21, 0.46);
  leaf(herb, -0.2, 0, 0, 1.12, 0.94);
  leaf(herb, 0.11, -0.11, 0.02, -2.19, 1.04);
  // Batch pepper, crumbs and stems into one draw per parent.
  for (const { g } of items) {
    const bits = g.children.filter(
      (m) => m.geometry === small && m.material.specular.r === 0,
    );
    if (bits.length < 3) continue;
    const batch = new T.InstancedMesh(
      small,
      new T.MeshPhongMaterial({ specular: 0 }),
      bits.length,
    );
    bits.forEach((m, i) => {
      m.updateMatrix();
      batch.setMatrixAt(i, m.matrix);
      batch.setColorAt(i, m.material.color);
      g.remove(m);
    });
    batch.receiveShadow = true;
    g.add(batch);
  }
  // One capped canvas, redrawn only for interaction, resize and the short toss.
  let host,
    raf = 0,
    start = null,
    tx = 0,
    ty = 0,
    rx = 0,
    ry = 0,
    visible = true;
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  const render = () => {
    raf = 0;
    if (!host?.isConnected || document.hidden || !visible) return;
    const t =
      start === null ? 1 : Math.min(1, (performance.now() - start) / 1050);
    const wave = 4 * t * (1 - t);
    rx += (tx - rx) * 0.16;
    ry += (ty - ry) * 0.16;
    dish.rotation.set(-0.66 + rx - 0.25 * wave, ry, 0.065 + 0.13 * wave, 'YXZ');
    dish.position.y = -0.115 - 0.44 * wave;
    dish.scale.setScalar(1 - 0.09 * wave);
    items.forEach(({ g, base, angle }, i) => {
      const lift = wave * (i === 1 ? 1.38 : 0.46 + 0.045 * i);
      g.position.copy(base).multiplyScalar(1 + 0.21 * wave);
      g.position.z += lift;
      g.rotation.z = angle + wave * (i % 2 ? -0.42 : 0.43);
      g.rotation.y = i === 2 || i === 5 ? TAU * t * t * (3 - 2 * t) : 0;
      if (i === 1) g.rotation.z += TAU * t * t * (3 - 2 * t);
    });
    renderer.render(scene, camera);
    if (t < 1 || Math.abs(tx - rx) + Math.abs(ty - ry) > 0.001) wake();
  };
  function wake() {
    if (!raf) raf = requestAnimationFrame(render);
  }
  const resize = new ResizeObserver(() => {
    if (!host?.isConnected) return;
    const width = Math.min(
      864,
      Math.round(
        host.clientWidth * Math.min(2, Math.max(1.4, devicePixelRatio)),
      ),
    );
    if (width && canvas.width !== width)
      renderer.setSize(width, Math.round(width / 1.28), false);
    wake();
  });
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', () => {
    host.querySelector('img').hidden = false;
    canvas.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    canvas.hidden = false;
    host.querySelector('img').hidden = true;
    wake();
  });
  return {
    attach(button) {
      resize.disconnect();
      observer.disconnect();
      visible = true;
      tx = ty = rx = ry = 0;
      start = button.hasAttribute('data-toss') ? performance.now() : null;
      observer.observe(button);
      // The same WebGL context serves both layouts, including goal changes.
      const keto = button.dataset.keto === 'true';
      bread.visible = !keto;
      egg.scale.setScalar(keto ? 1.24 : 1);
      eggShadow.scale.setScalar(keto ? 0.86 : 1);
      const eggItem = items.find(item => item.g === egg);
      eggItem.base.set(-0.72, keto ? 0.13 : 0.06, keto ? 0.1 : 0.55);
      host = button;
      host.append(canvas);
      resize.observe(host);
      host.onpointermove = (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = host.getBoundingClientRect();
        tx = (0.5 - (e.clientY - r.top) / r.height) * 0.32;
        ty = ((e.clientX - r.left) / r.width - 0.5) * 0.52;
        wake();
      };
      host.onpointerleave = () => {
        tx = ty = 0;
        wake();
      };
      host.onclick = () => {
        if (start === null || performance.now() - start > 1050) {
          start = performance.now();
          wake();
        }
      };
      host.disabled = false;
      if (raf) cancelAnimationFrame(raf);
      render();
      host.querySelector('img').hidden = true;
    },
  };
}
