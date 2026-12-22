// The warehouse: one deterministic scene, a pure function of t (seconds, 0 to 17).
// shared by every warehouse film: renderer, light, floor, materials and helpers
function kit(canvas, W, H) {
  const T = THREE, C = { bg: "#DAD5FF", bad: "#FF9AA2", good: "#BDF0D2", ink: "#2B2170", white: "#FFFFFF", side: "#EFECFF", tray: "#5B4BDB", belt: "#3A2F96", slat: "#5144BE", box: "#F59A4B", tape: "#FFE0BD", rack: "#B9B0F5", ok: "#27B36A", no: "#E8344E" };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
  const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2), out = (x) => 1 - Math.pow(1 - x, 4);
  const seg = (t, a, b, e = io) => e(clamp((t - a) / (b - a)));
  const r = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.outputColorSpace = T.SRGBColorSpace;
  const s = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, -100, 200);
  const sky = new T.HemisphereLight("#ffffff", "#b9b0f5", 2.1); s.add(sky);
  const sun = new T.DirectionalLight("#ffffff", 2.3); sun.position.set(7, 16, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 0.1, far: 60 }); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; s.add(sun);
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  const M = {}; for (const k in C) M[k] = mat(C[k]);
  function rbox(w, h, d, m, rad = 0.06) { // rounded box, origin at the bottom centre
    const q = new T.Shape(), x = w / 2 - rad, z = d / 2 - rad;
    q.moveTo(-x, -z - 0); q.lineTo(x, -z); q.lineTo(x, z); q.lineTo(-x, z); q.closePath();
    const g = new T.ExtrudeGeometry(q, { depth: h - 2 * rad, bevelEnabled: true, bevelSize: rad, bevelThickness: rad, bevelSegments: 4 });
    g.rotateX(-Math.PI / 2); g.translate(0, rad, 0);
    const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
  }
  const put = (o, x, y, z, p = s) => { o.position.set(x, y, z); p.add(o); return o; };
  function label(w, h, draw, px = 256) {
    const c = document.createElement("canvas"); c.width = w * px; c.height = h * px; const g = c.getContext("2d");
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true }));
    m.redraw = (...a) => { g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, ...a); tex.needsUpdate = true; }; return m;
  }
  const F = "'Bricolage Grotesque', system-ui, sans-serif";
  const floor = new T.Mesh(new T.PlaneGeometry(120, 120), new T.ShadowMaterial({ color: "#2B2170", opacity: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);

  function parcel(w = 1.45, h = 1.15, d = 1.3) { const g = new T.Group(); g.add(rbox(w, h, d, M.box, 0.05)); const tp = rbox(0.3, h + 0.012, d + 0.012, M.tape, 0.05); tp.position.y = -0.003; g.add(tp); return g; }
  const iso = (tx, ty, tz, half) => { const a = W / H; half *= Math.max(1, 1.42 / a); cam.left = -half * a; cam.right = half * a; cam.top = half; cam.bottom = -half; cam.position.set(tx + 20, ty + 17, tz + 26); cam.lookAt(tx, ty, tz); cam.updateProjectionMatrix(); };
  return { T, C, M, F, s, cam, r, sun, sky, clamp, lerp, io, out, seg, rbox, put, label, parcel, iso, mat };
}

function warehouse(canvas, W, H, ui) {
  const { T, C, M, F, s, cam, r, sun, sky, clamp, lerp, io, out, seg, rbox, put, label, parcel, iso } = kit(canvas, W, H);
  // conveyor along x
  put(rbox(44, 0.5, 2.7, M.side, 0.1), 0, 1.15, 0); put(rbox(44, 0.12, 2.1, M.belt, 0.03), 0, 1.62, 0);
  for (const z of [-1.28, 1.28]) put(rbox(44, 0.28, 0.16, M.white, 0.05), 0, 1.62, z);
  for (let x = -20; x <= 20; x += 5) for (const z of [-0.95, 0.95]) put(rbox(0.32, 1.2, 0.32, M.rack, 0.05), x, 0, z);
  const slats = []; for (let i = 0; i < 44; i++) { const b = new T.Mesh(new T.BoxGeometry(0.12, 0.03, 2), M.slat); b.receiveShadow = true; put(b, 0, 1.755, 0); slats.push(b); }

  // pallet racks behind, for depth
  for (const [x, z] of [[-9.5, -7], [-1, -8.2], [8, -7.4]]) {
    for (const px of [-2.6, 2.6]) for (const pz of [-0.8, 0.8]) put(rbox(0.2, 5.2, 0.2, M.rack, 0.04), x + px, 0, z + pz);
    for (const y of [0.4, 2.5, 4.6]) put(rbox(5.5, 0.18, 1.9, M.white, 0.04), x, y, z);
    [[-1.6, 0.58], [0.1, 0.58], [1.7, 2.68], [-1.4, 2.68], [0.2, 4.78]].forEach(([dx, y], i) => { const p = parcel(1.3, 0.9 + (i % 3) * 0.2, 1.2); put(p, x + dx, y, z); });
  }

  // the check: an arch over the belt
  const arch = new T.Group(); s.add(arch);
  for (const z of [-2.75, 2.75]) put(rbox(0.75, 4.9, 0.5, M.white, 0.1), 0, 0, z, arch);
  put(rbox(1.25, 1.15, 6.2, M.white, 0.14), 0, 4.75, 0, arch);
  const name = label(4.1, 0.95, (g, w, h) => { const l = ui.logo; if (!l) return; const k = Math.min(w / l.width, (h * 0.86) / l.height); g.drawImage(l, (w - l.width * k) / 2, (h - l.height * k) / 2, l.width * k, l.height * k); }); name.rotation.y = Math.PI / 2; put(name, 0.64, 5.33, 0, arch);
  const lampM = new T.MeshBasicMaterial({ color: C.tray }), lamp = new T.Mesh(new T.BoxGeometry(0.5, 0.1, 3.2), lampM); put(lamp, 0, 4.72, 0, arch);
  const beamM = new T.MeshBasicMaterial({ color: "#5B4BDB", transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false }), beam = new T.Mesh(new T.PlaneGeometry(3.3, 2.95), beamM); beam.rotation.y = Math.PI / 2; put(beam, 0, 3.25, 0, arch);

  // the job's own sign, standing in front of the racks
  const sign = new T.Group(); put(sign, -5.4, 0, -3.1);
  for (const x of [-1.9, 1.9]) put(rbox(0.22, 4.4, 0.22, M.rack, 0.04), x, 0, 0, sign);
  put(rbox(5.6, 2.3, 0.35, M.ink, 0.1), 0, 3.5, 0, sign);
  const face = label(5.3, 2.1, (g, w, h, n) => {
    g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = "#B9B0F5"; g.font = `600 ${h * 0.19}px ${F}`; g.fillText("refund job", w * 0.05, h * 0.2);
    g.fillStyle = n < 3 ? "#fff" : "#7BE3A8"; g.font = `800 ${h * 0.4}px ${F}`; g.fillText(n < 3 ? "running" : "success", w * 0.045, h * 0.52);
    g.fillStyle = "#fff"; g.font = `600 ${h * 0.19}px ${F}`; g.fillText(n + " of 3 refunds sent", w * 0.05, h * 0.84);
  }, 200); put(face, 0, 4.65, 0.19, sign);

  // trays
  const GAP = 5.2, trays = ["R-1041", "R-1042", "R-1043"].map((id, i) => {
    const g = new T.Group(); s.add(g);
    g.add(rbox(2.3, 0.2, 1.9, M.tray, 0.07)); for (const z of [-0.9, 0.9]) put(rbox(2.3, 0.42, 0.12, M.tray, 0.05), 0, 0, z, g); for (const x of [-1.1, 1.1]) put(rbox(0.12, 0.42, 1.9, M.tray, 0.05), x, 0, 0, g);
    const l = label(1.7, 0.4, (c, w, h) => { c.fillStyle = "#fff"; c.font = `800 ${h * 0.92}px ${F}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(id, w / 2, h * 0.54); }); l.scale.setScalar(0.95); put(l, 0, 0.22, 0.965, g);
    const p = parcel(); put(p, 0, 0.2, 0, g); return { g, p, i };
  });
  const gh = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.45, 1.15, 1.3)), new T.LineDashedMaterial({ color: "#ffffff", dashSize: 0.16, gapSize: 0.11, transparent: true })); gh.computeLineDistances(); s.add(gh);
  const gh2 = gh.clone(); gh2.scale.setScalar(1.012); s.add(gh2);

  let lastN = -1;
  const A = new T.Color(), B = new T.Color();
  document.fonts && ["800 40px", "600 40px"].forEach((f) => document.fonts.load(f + " " + F));
  name.redraw(); trays.forEach((q) => q.g.children.forEach((c) => c.redraw && c.redraw()));

  return function render(t) {
    // R-1041 passes, the empty R-1042 brakes under the arch, R-1043 follows once it is fixed
    const X0 = 0.35, run = X0 - 1.75 * GAP + 1.75 * GAP * seg(t, 0, 1.9, (x) => 1 - Math.pow(1 - x, 2.4)) + GAP * seg(t, 2.6, 3.9, (x) => (x < 0.55 ? 1.45 * x * x : 1 - Math.pow((1 - x) / 0.45, 3) * 0.5614)) + GAP * seg(t, 12.3, 13.5) + GAP * 0.6 * seg(t, 14.0, 14.9, (x) => x * x);
    trays.forEach((q) => { q.g.position.set(run - q.i * GAP, 1.75, 0); });
    slats.forEach((b, i) => { b.position.x = (((i + run) % 44) + 44) % 44 - 22; });
    const n = t < 0.45 ? 1 : t < 0.95 ? 2 : 3; if (n !== lastN) { face.redraw(n); lastN = n; }
    const scan = (a, b) => (t > a && t < b ? (t - a) / (b - a) : -1), k = [scan(1.9, 2.4), scan(3.95, 4.65), scan(10.15, 10.7), scan(13.5, 13.9)].find((x) => x >= 0);
    beamM.opacity = k === undefined ? 0 : 0.36; const kk = k === undefined ? 0 : Math.abs(2 * k - 1); beam.scale.y = lerp(1, 0.1, kk); beam.position.y = 4.72 - 1.475 * beam.scale.y; beam.position.x = X0;
    const lin = (x) => x, bad = seg(t, 4.7, 4.9, lin) - seg(t, 10.75, 10.95, lin), good = seg(t, 10.75, 10.95, lin) - seg(t, 12.6, 13.4);
    s.background = A.set(C.bg).lerp(B.set(C.bad), clamp(bad)).lerp(B.set(C.good), clamp(good)).clone();
    const pass = (t > 2.35 && t < 2.8) || (t > 10.75 && t < 12.6) || (t > 13.85 && t < 14.4);
    lampM.color.set(bad > 0.5 ? C.no : pass ? C.ok : C.tray);
    // the refund is sent again: it flies in from the front, under the arch head
    const q = trays[1], f = clamp((t - 9.05) / 0.75), land = 9.8, w = 1 - f;
    q.p.visible = t >= 9.05; q.p.position.set(6.5 * w, 0.2 + 2.6 * Math.sin(Math.PI * Math.min(1, f * 1.02)) * w * 1.5 + 1.2 * w, 5.5 * w); q.p.rotation.set(0.5 * w, 1.6 * w, -0.3 * w);
    const sq = t > land ? 0.15 * Math.exp(-9 * (t - land)) * Math.cos(26 * (t - land)) : 0; q.p.scale.set(1 + sq / 2, 1 - sq, 1 + sq / 2);
    const g = seg(t, 4.7, 4.95, lin) - seg(t, 9.65, 9.8, lin); gh.visible = gh2.visible = g > 0.01; gh.material.opacity = g; for (const o of [gh, gh2]) o.position.set(q.g.position.x, 2.54, 0);
    const z = seg(t, 3.7, 5.0) - seg(t, 11.9, 13.4); if (ui.view) iso(...ui.view); else iso(lerp(-1.9, -1.75, z), lerp(2.6, 2.05, z), 0, lerp(6.5, 3.75, z));
    if (ui.without) { // nobody checks: the belt never stops and the empty tray leaves
      const go = X0 - 1.75 * GAP + 0.86 * GAP * t;
      trays.forEach((q) => { q.g.position.x = go - q.i * GAP; }); trays[1].p.visible = false;
      slats.forEach((b, i) => { b.position.x = (((i + go) % 44) + 44) % 44 - 22; });
      gh.visible = gh2.visible = false; s.background = A.set(C.bg).clone(); iso(-1.9, 2.6, 0, 6.5);
    }
    const dusk = ui.dusk === undefined ? (ui.without ? seg(t, 6, 6.8) : 0) : ui.dusk; // evening: time has passed
    s.background.lerp(B.set("#5F578F"), dusk); sun.intensity = lerp(2.3, 0.9, dusk); sky.intensity = lerp(2.1, 1.1, dusk);
    arch.visible = !ui.without; arch.position.y = ui.archY || 0;
    r.render(s, cam);
    const show = (e, a, b) => { const o = Math.min(clamp((t - a) / 0.15), clamp((b - t) / 0.15)); e.style.opacity = o; e.style.visibility = o > 0 ? "visible" : "hidden"; };
    show(ui.a, -1, 1.85); show(ui.b, 1.95, 4.6); show(ui.fail, 4.85, 8.7); show(ui.fix, 8.8, 10.65); show(ui.ok, 10.85, 13.2);
    const e = seg(t, 14.4, 14.95); ui.end.style.clipPath = `inset(0 0 0 ${(1 - e) * 100}%)`; ui.end.style.visibility = e > 0 ? "visible" : "hidden";
  };
}
