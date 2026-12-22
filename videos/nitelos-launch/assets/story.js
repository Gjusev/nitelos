// One case, told twice: without a check, rewind, then with nitelos. 25.5 s, a pure function of t.
function story(E, logo) {
  const n = () => document.createElement("i"), ui = { a: n(), b: n(), fail: n(), fix: n(), ok: n(), end: n(), logo }, W = warehouse(E("c"), 1920, 1080, ui);
  const c = (x) => Math.min(1, Math.max(0, x)), k = (t, a, b) => c((t - a) / (b - a)), io = (x) => x * x * (3 - 2 * x), cv = E("c");
  const show = (id, t, a, b, pop) => { const e = E(id), o = Math.min(k(t, a, a + 0.14), 1 - k(t, b - 0.14, b)); e.style.opacity = o; e.style.visibility = o > 0 ? "visible" : "hidden"; if (pop) e.style.transform = `scale(${1 - 0.35 * Math.pow(1 - k(t, a, a + 0.3), 3)})`; };
  const RW = 8, ON = 9.5; // rewind starts, tape is back at the beginning
  // film time to scene time in the second telling: the holds are shorter than in the loop
  const map = [[0.35, 0], [5, 4.85], [7.1, 8.6], [7.5, 9.0], [9.4, 10.95], [10.9, 12.3], [13.2, 14.6]];
  const second = (u) => { for (let i = 1; i < map.length; i++) if (u <= map[i][0]) return map[i - 1][1] + (map[i][1] - map[i - 1][1]) * k(u, map[i - 1][0], map[i][0]); return 14.6; };
  return (t) => {
    const back = t >= RW && t < ON, tape = back ? RW * (1 - io(k(t, RW, ON))) : t; // the same picture, run backwards
    if (t < ON) { ui.without = true; ui.archY = 0; ui.dusk = io(k(tape, 4.9, 5.7)); W(Math.min(tape * 1.12, 8.9)); }
    else { const u = t - ON; ui.without = false; const d = k(u, 0, 0.32); ui.archY = u < 0.32 ? 9 * (1 - d * d) : -0.12 * Math.exp(-9 * (u - 0.32)) * Math.sin(30 * (u - 0.32)); ui.dusk = io(k(u, 10.7, 11.6)); W(second(u)); }
    show("w1", tape, -1, 4.9); show("m1", tape, 5.5, 99, 1); show("w2", tape, 5.9, 99); show("m2", tape, 6.8, 99, 1);
    if (back || t >= ON) for (const id of ["w1", "w2"]) E(id).style.visibility = "hidden"; if (t >= ON) for (const id of ["m1", "m2"]) E(id).style.visibility = "hidden";
    const bad = t < ON && tape > 5.7, p = E("num"); p.textContent = bad ? "1" : "0";
    const cn = E("count"), hit = t < RW ? Math.exp(-7 * Math.max(0, t - 5.7)) * (t > 5.7 ? 1 : 0) : 0, big = io(k(t, ON + 11.4, ON + 12)); cn.style.background = bad ? "#E8344E" : big > 0 ? "#BDF0D2" : "#2B2170"; cn.style.color = !bad && big > 0 ? "#0E6B3C" : "#fff"; cn.style.opacity = t > ON ? 1 - k(t, ON + 3.3, ON + 3.6) + k(t, ON + 11, ON + 11.3) : 1; cn.style.transform = `scale(${1 + 0.35 * hit + 0.55 * big})`;
    const r = E("rw"); r.style.visibility = back ? "visible" : "hidden"; E("band1").style.top = ((t * 170) % 120) - 12 + "%"; E("band2").style.top = 100 - ((t * 110) % 125) + "%"; E("rwt").style.opacity = Math.floor(t * 6) % 3 === 2 ? 0.55 : 1;
    cv.style.transform = back ? `translateX(${(Math.sin(t * 91) * 0.5).toFixed(2)}%) skewX(${(Math.sin(t * 57) * 0.7).toFixed(2)}deg) scale(1.03)` : "none"; cv.style.filter = back ? "saturate(.55) contrast(1.1)" : "none";
    show("n1", t, ON + 0.45, ON + 4.75); show("n2", t, ON + 5, ON + 7.1); show("n3", t, ON + 7.2, ON + 9.05); show("n4", t, ON + 9.3, ON + 11.1); show("n5", t, ON + 11.6, 99);
    const e = 1 - Math.pow(1 - k(t, ON + 13.5, ON + 14), 3); E("end").style.clipPath = `inset(0 0 0 ${(1 - e) * 100}%)`; E("end").style.visibility = e > 0 ? "visible" : "hidden";
  };
}
