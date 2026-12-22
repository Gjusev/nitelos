// How nitelos connects: your job, the place its results land, your list, and your code. 18 s, a pure function of t.
function connect(canvas, W, H, ui) {
  const { T, C, M, F, s, cam, r, sun, clamp, lerp, seg, out, rbox, put, label, parcel, iso, mat } = kit(canvas, W, H);
  const lin = (x) => x, bg = new T.Color(C.bg); s.background = bg;
  // your job: a machine and a belt. It has no cable to nitelos on purpose.
  put(rbox(3.4, 2.7, 2.8, M.tray, 0.14), -7.4, 0, -2); put(rbox(2.4, 0.5, 1.9, M.belt, 0.1), -7.4, 2.7, -2); put(rbox(0.5, 1.5, 1.9, M.belt, 0.05), -5.6, 1.1, -2);
  put(rbox(6.4, 0.45, 2, M.side, 0.08), -2.7, 0.8, -2); put(rbox(6.4, 0.1, 1.6, M.belt, 0.03), -2.7, 1.22, -2);
  for (const x of [-5, -0.4]) for (const z of [-2.7, -1.3]) put(rbox(0.26, 0.82, 0.26, M.rack, 0.04), x, 0, z);
  const text = (w, h, rows, px = 170) => { const m = label(w, h, (g, W1, H1, ...a) => rows(g, W1, H1, a).forEach(([str, x, y, size, col, wt = 800]) => { g.fillStyle = col; g.font = `${wt} ${H1 * size}px ${F}`; g.textBaseline = "middle"; g.fillText(str, W1 * x, H1 * y); }), px); return m; };
  const board = (x, y, z, w, h, m, legs) => { const g = new T.Group(); put(g, x, 0, z); g.add(rbox(w, h, 0.3, m, 0.1)); g.children[0].position.y = y; if (legs) for (const dx of [-w / 2 + 0.5, w / 2 - 0.5]) put(rbox(0.18, y + 0.1, 0.18, M.rack, 0.04), dx, 0, 0, g); return g; };
  const job = text(3.1, 1.5, (g, w, h, [n]) => [["your job", 0.02, 0.22, 0.38, "#fff"], [n < 3 ? "running" : "success", 0.02, 0.6, 0.3, n < 3 ? "#D8D2FF" : "#7BE3A8"], [n + " of 3 sent", 0.02, 0.87, 0.2, "#fff", 600]]); put(job, -7.4, 1.4, -0.58);
  // where results land: three places, one stays empty
  const shelf = new T.Group(); put(shelf, 3.2, 0, -2.1);
  put(rbox(6.2, 0.2, 2, M.white, 0.05), 0, 0.5, 0, shelf); put(rbox(6.2, 0.2, 2, M.white, 0.05), 0, 2.55, 0, shelf); put(rbox(6.2, 2.1, 0.16, M.side, 0.04), 0, 0.5, -0.92, shelf);
  for (const x of [-3.02, -1.01, 1.01, 3.02]) put(rbox(0.16, 2.2, 2, M.white, 0.04), x, 0.45, 0, shelf); for (const x of [-2.8, 2.8]) for (const z of [-0.75, 0.75]) put(rbox(0.24, 0.55, 0.24, M.rack, 0.04), x, 0, z, shelf);
  ["R-1041", "R-1042", "R-1043"].forEach((id, i) => { const p = put(rbox(1.7, 0.42, 0.1, M.tray, 0.04), (i - 1) * 2.02, 0.12, 1.02, shelf), l = text(1.5, 0.36, () => [[id, 0.06, 0.54, 0.9, "#fff"]]); l.redraw(); put(l, (i - 1) * 2.02, 0.34, 1.08, shelf); });
  const top = text(5.8, 0.9, () => [["database, API or files", 0.03, 0.54, 0.55, C.ink]]); top.redraw(); put(board(3.2, 2.75, -2.6, 6.2, 1.1, M.white), 3.2, 0, -2.6); put(top, 3.2, 3.31, -2.43);
  const par = [parcel(1.35, 1.1, 1.2), parcel(1.35, 1.1, 1.2)]; par.forEach((p) => s.add(p));
  const hole = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.35, 1.1, 1.2)), new T.LineDashedMaterial({ color: C.no, dashSize: 0.14, gapSize: 0.1, transparent: true })); hole.computeLineDistances(); put(hole, 3.2, 1.27, -2.05);
  // your list
  const list = board(-4.4, 0.7, 6.2, 4.6, 3.5, M.white, true), lt = text(4.2, 3.2, (g, w, h, [a, b, c]) => { const row = (id, y, v) => { g.lineWidth = h * 0.022; g.strokeStyle = v === 2 ? C.no : v === 1 ? C.ok : "#B9B0F5"; g.strokeRect(w * 0.04, h * (y - 0.065), h * 0.13, h * 0.13); if (v) { g.beginPath(); const X = w * 0.04, Y = h * (y - 0.065), q = h * 0.13; if (v === 1) { g.moveTo(X + q * 0.2, Y + q * 0.52); g.lineTo(X + q * 0.43, Y + q * 0.75); g.lineTo(X + q * 0.84, Y + q * 0.24); } else { g.moveTo(X + q * 0.22, Y + q * 0.22); g.lineTo(X + q * 0.78, Y + q * 0.78); g.moveTo(X + q * 0.78, Y + q * 0.22); g.lineTo(X + q * 0.22, Y + q * 0.78); } g.lineWidth = h * 0.032; g.stroke(); } return [id + " exists once", 0.2, y, 0.115, v === 2 ? C.no : C.ink, 600]; }; return [["you write", 0.04, 0.13, 0.17, C.ink], row("R-1041", 0.38, a), row("R-1042", 0.62, b), row("R-1043", 0.86, c)]; }); put(lt, 0, 2.45, 0.17, list);
  // nitelos
  const box = new T.Group(); put(box, 3.2, 0, 6.2); put(rbox(4, 2.3, 2.6, M.white, 0.16), 0, 0, 0, box); const lampM = new T.MeshBasicMaterial({ color: C.tray }), lamp = new T.Mesh(new T.BoxGeometry(3.3, 0.16, 0.5), lampM); put(lamp, 0, 2.38, 0.5, box);
  const plate = label(3.4, 0.9, (g, w, h) => { const l = ui.logo, k = Math.min(w / l.width, h / l.height); g.drawImage(l, (w - l.width * k) / 2, (h - l.height * k) / 2, l.width * k, l.height * k); }); plate.redraw(); put(plate, 0, 1.2, 1.31, box);
  // your code
  const code = board(11, 0.5, 6.2, 5.4, 3.7, M.ink, false), ct = text(5, 3.4, (g, w, h, [n]) => { const on = (i) => n === 0 ? "#6F64B8" : n === 1 ? (i === 1 ? "#FF9AA2" : "#6F64B8") : ["#7BE3A8", "#FF9AA2", "#FFD27A"][i]; return [["your code", 0.04, 0.12, 0.16, "#fff"], ["success", 0.04, 0.4, 0.125, on(0)], ["go on", 0.52, 0.4, 0.108, n === 2 ? "#fff" : on(0), 600], ["failure", 0.04, 0.63, 0.125, on(1)], ["find out why", 0.52, 0.63, 0.108, n ? "#fff" : on(1), 600], ["abstained", 0.04, 0.86, 0.125, on(2)], ["ask a person", 0.52, 0.86, 0.108, n === 2 ? "#fff" : on(2), 600]]; }); put(ct, 0, 2.35, 0.17, code); put(rbox(3, 0.55, 1.2, M.rack, 0.08), 0, 0, 0, code);
  // cables on the floor, each with an arrow head and moving pieces
  const cable = (x0, z0, x1, z1) => { const g = new T.Group(); s.add(g); const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0); g.position.set(x0, 0, z0); g.rotation.y = a; const m = mat(C.tray), m2 = mat(C.box), line = rbox(len, 0.14, 0.34, m, 0.05), head = new T.Mesh(new T.ConeGeometry(0.5, 0.9, 4), m); head.rotation.set(0, 0, -Math.PI / 2); head.scale.z = 0.4; head.rotation.x = 0; head.castShadow = true; g.add(line, head); const bits = [0, 1, 2].map(() => { const b = rbox(0.42, 0.42, 0.42, m2, 0.06); g.add(b); return b; }); return (p, t, col) => { g.visible = p > 0.01; m.color.set(col || C.tray); line.scale.x = p; line.position.x = (len * p) / 2; head.position.set(len * p, 0.16, 0); bits.forEach((b, i) => { const u = (t * 0.55 + i / 3) % 1; b.visible = p > 0.99 && u < 0.97; b.position.set(u * len, 0.14, 0); }); m2.color.set(col || C.box); }; };
  const toList = cable(-1.9, 6.2, 0.6, 6.2), toRead = cable(3.2, -0.6, 3.2, 4.2), toCode = cable(5.4, 6.2, 7.6, 6.2);
  let key = "";
  return function render(t) {
    const jobN = t < 0.7 ? 1 : t < 1.5 ? 2 : 3, a = t > 9.5 ? 1 : 0, b = t > 10.0 ? 2 : 0, c = t > 10.5 ? 1 : 0, n = t > 14 ? 2 : t > 11.9 ? 1 : 0, k = [jobN, a, b, c, n].join();
    if (k !== key) { job.redraw(jobN); lt.redraw(a, b, c); ct.redraw(n); key = k; }
    par.forEach((p, i) => { const t0 = 0.1 + i * 0.95, u = clamp((t - t0) / 1.25), h = seg(t, t0 + 1.25, t0 + 1.75, lin), tx = 3.2 + (i ? -2.02 : 2.02); p.visible = t > t0; p.position.set(lerp(lerp(-5.6, 0, u), tx, h), lerp(1.32, 0.72, h) + 2.6 * Math.sin(Math.PI * h) * (h < 1 ? 1 : 0), lerp(-2, -2.05, h) + 2.1 * Math.sin(Math.PI * h)); });
    hole.visible = t > 7.4; hole.material.opacity = clamp((t - 7.4) * 5);
    const rise = (g, t0) => { const u = out(clamp((t - t0) / 0.6)); g.position.y = lerp(-6, 0, u); g.visible = t > t0; }; rise(list, 3.1); rise(box, 5.9); rise(code, 11.0);
    toList(seg(t, 6.5, 7.0, lin), t); toRead(seg(t, 7.0, 7.7, lin), t); toCode(seg(t, 11.4, 11.8, lin), t, C.no);
    lampM.color.set(t > 10 && t < 14 ? C.no : t > 7.8 && Math.floor(t * 5) % 2 && t < 10 ? C.ok : C.tray);
    // camera: job and shelf, the list, nitelos between them, your code, then everything
    const K = [[0, -1.7, 1, -1.6, 4.7], [2.9, -1.7, 1, -1.6, 4.7], [3.8, -3.2, 1.6, 5.2, 4.1], [5.8, -3.2, 1.6, 5.2, 4.1], [7.0, 0.6, 1.0, 2.6, 6.3], [10.8, 0.6, 1.0, 2.6, 6.3], [11.7, 7.6, 1.1, 6.4, 4.3], [13.7, 7.6, 1.1, 6.4, 4.3], [14.9, 1.9, 0.5, 2.6, 6.9], [18, 1.9, 0.5, 2.6, 6.9]];
    let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const A = K[i - 1], B = K[i], e = seg(t, A[0], B[0]); iso(lerp(A[1], B[1], e), lerp(A[2], B[2], e), lerp(A[3], B[3], e), lerp(A[4], B[4], e));
    r.render(s, cam);
    const show = (el, p, q) => { const o = Math.min(clamp((t - p) / 0.15), clamp((q - t) / 0.15)); el.style.opacity = o; el.style.visibility = o > 0 ? "visible" : "hidden"; };
    show(ui.c1, -1, 3.0); show(ui.c2, 3.4, 6.0); show(ui.c3, 6.5, 9.2); show(ui.c4, 9.4, 11.2); show(ui.c5, 11.7, 14.0); show(ui.c6, 14.8, 17.9);
  };
}
