{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calme = matchMedia("(prefers-reduced-motion:reduce)").matches;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const F = n => n.toLocaleString("fr-FR") + " F";
const parId = id => PIECES.find(p => p.id === id);
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const doux = (a, b, x) => { x = borne((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const url = n => `photos/${n}.webp`;
const visuel = p => `<img src="${esc(url(p.photos[0]))}" alt="${esc(p.nom)}" loading="lazy">`;

/* petits objets dorés qui flottent */
const OBJ = {
  diamant: c => `<svg viewBox="0 0 100 90"><path d="M24 6H76L96 32L50 86L4 32Z" fill="${c}"/><path d="M24 6L34 32L50 6L66 32L76 6M4 32H96M34 32L50 86L66 32" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linejoin="round"/><path d="M66 32H96L50 86Z" fill="#3d0019" opacity=".2"/><path d="M34 32H66L50 6Z" fill="#fff" opacity=".35"/></svg>`,
  bouton: c => `<svg viewBox="0 0 100 100"><circle cx="54" cy="56" r="42" fill="#3d0019" opacity=".2"/><circle cx="50" cy="50" r="42" fill="${c}"/><path d="M50 8A42 42 0 0 1 50 92A48 48 0 0 0 50 8" fill="#3d0019" opacity=".18"/><circle cx="50" cy="50" r="30" fill="none" stroke="#3d0019" stroke-opacity=".25" stroke-width="4"/><g fill="#3d0019"><circle cx="40" cy="40" r="5"/><circle cx="60" cy="40" r="5"/><circle cx="40" cy="60" r="5"/><circle cx="60" cy="60" r="5"/></g><path d="M40 40L60 60M60 40L40 60" stroke="#fff" stroke-width="3.5"/></svg>`,
  cintre: c => `<svg viewBox="0 0 140 90"><path d="M70 40V30Q70 24 77 20A12 12 0 1 0 60 12M70 40L132 74Q136 82 126 82H14Q4 82 8 74Z" fill="none" stroke="${c}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/></svg>`,
  creole: c => `<svg viewBox="0 0 100 100"><ellipse cx="50" cy="52" rx="36" ry="40" fill="none" stroke="${c}" stroke-width="13"/><path d="M20 38Q26 18 44 13" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/><path d="M82 66Q76 86 56 92" fill="none" stroke="#3d0019" stroke-opacity=".25" stroke-width="5" stroke-linecap="round"/></svg>`,
};

/* ── le défilé ── */
const V = DEFILE.map(v => ({ ...v, p: parId(v.id) })).filter(v => v.p), N = V.length;
const mots = [["PÉPITES", V[0].ton], ...V.map(v => [v.mot, v.ton])];
$("#mots").innerHTML = mots.map(m => `<b style="--n:${m[0].length};color:${m[1]}">${esc(m[0])}</b>`).join("");
$("#vedettes").innerHTML = V.map((v, i) => `<div class="vedette" style="--r:${v.ratio}"><img src="images/${v.image}.webp" alt="${esc(v.p.nom)}" ${i ? 'fetchpriority="low"' : ""}></div>`).join("");
$("#panneaux").firstElementChild.style.color = V[0].encre;
$("#panneaux").insertAdjacentHTML("beforeend", V.map(v => `<div class="panneau" style="color:${v.encre}"><div class="dit"><h2>${esc(v.titre)}</h2><p>${esc(v.texte)}</p><button class="btn" type="button" data-voir="${esc(v.id)}" style="background:${v.encre};color:${v.fond}">Voir la pièce</button></div>${v.details.map((d, j) => `<div class="pastille"><img src="images/${v.image}-${j + 1}.webp" alt="">${esc(d[0])}</div>`).join("")}</div>`).join(""));
$(".hero .btn").style.cssText = `background:#f0c25e;color:#3d0019`;
$("#panneaux").onclick = e => { const id = e.target.dataset.voir; if (id) ouvrir(parId(id)); };
$("#fils").innerHTML = "<g><line/><circle r='6'/></g>".repeat(3);

// [objet, couleur, x %, y %, taille px, profondeur, rotation]
const O = [
  [["diamant","#e3b04b",7,17,84,1.4,-14],["creole","#e3b04b",32,86,80,.8,16],["cintre","#ff9fbd",69,16,120,1,14],["diamant","#ff9fbd",94,84,110,1.5,18],["bouton","#e3b04b",66,90,54,.7,0],["diamant","#ffffff",28,20,40,.6,20]],
  [["bouton","#f2c9a8",7,17,100,1.4,20],["cintre","#7a0034",32,87,110,.8,-12],["diamant","#ffffff",69,15,74,1,14],["bouton","#8c62b8",95,85,120,1.5,0],["creole","#7a0034",66,90,56,.7,0],["bouton","#8c62b8",28,20,48,.6,0]],
  [["creole","#d9a33a",7,18,100,1.4,0],["diamant","#ff5fa8",32,86,84,.8,-18],["cintre","#1b6fa8",69,15,110,1,-14],["diamant","#1b6fa8",95,85,120,1.5,20],["bouton","#ff5fa8",66,90,54,.7,0],["diamant","#ffffff",28,20,44,.6,10]],
  [["cintre","#2b48a0",8,17,120,1.4,-14],["bouton","#e8542f",32,87,80,.8,10],["creole","#d9a33a",69,16,80,1,10],["bouton","#f2b632",95,85,120,1.5,0],["diamant","#2b48a0",66,90,56,.7,0],["bouton","#2b48a0",28,20,46,.6,0]],
];
$("#objets").innerHTML = O.slice(0, N).map((g, i) => g.map(o => `<div class="objet${o[3] < 40 ? " haut-ecran" : ""}" data-i="${i}" style="left:${o[2]}%;top:${o[3]}%;width:clamp(${o[4] * .5}px,${o[4] / 13}vw,${o[4] * 1.2}px)">${OBJ[o[0]](o[1])}</div>`).join("")).join("");

const eM = $$("#mots b"), eV = $$(".vedette"), eP = $$(".panneau"), eO = $$(".objet"), oO = O.flat(), scene = $(".scene"), piste = $(".piste");
const past = eP.map(e => [...e.querySelectorAll(".pastille")]), fils = $$("#fils g");
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), fonds = V.map(v => rgb(v.fond));
let s = 0, angle = 0, va = 0, sx = 0, sy = 0, px = 0, py = 0;

function peindre(t) {
  const large = innerWidth > 800, W = innerWidth, H = scene.offsetHeight;
  const k = borne(Math.floor(s + .5), 0, N - 1), b = k > 0 && s < k + .5 ? doux(k - .12, k + .12, s) : 1;
  const c = k > 0 ? fonds[k].map((x, i) => Math.round(fonds[k - 1][i] + (x - fonds[k - 1][i]) * b)) : fonds[0];
  scene.style.background = `rgb(${c})`;
  eV.forEach((e, i) => {
    const l = s - i, entre = i ? doux(-.16, .14, l) : 1, sort = i < N - 1 ? doux(-.16, .14, l - 1) : 0;
    const vu = entre > 0 && sort < 1; e.style.visibility = vu ? "" : "hidden"; if (!vu) return;
    // elles avancent comme sur un podium : petit rebond de pas pendant l'entrée et la sortie
    const m = entre < 1 ? entre : 1 - sort, pas = calme ? 0 : Math.abs(Math.sin(m * Math.PI * 4)) * (m < 1 ? 14 : 0);
    e.style.transform = `translate3d(${((1 - entre) - sort) * W * .8 - sx * 10}px,${-pas}px,0) rotate(${angle * .35}deg) scale(${1 - (1 - m) * .12})`;
  });
  eP.forEach((e, i) => {
    const l = s - (i - 1), o = i === 0 ? 1 - doux(.1, .18, s) : doux(i === 1 ? .18 : 0, i === 1 ? .26 : .14, l) * (i === N ? 1 : 1 - doux(.8, .88, l));
    e.style.visibility = o > .01 ? "" : "hidden"; e.style.opacity = o;
    e.firstElementChild.style.marginTop = (1 - o) * (large ? 26 : 10) + "px";
    eM[i].style.opacity = o; eM[i].style.transform = `translate3d(${(i ? .5 - l : -s) * W * .09 - sx * 24}px,0,0)`;
  });
  // les pastilles de détail jaillissent du vêtement
  const i = borne(Math.floor(s + .12), 0, N - 1), l = s - i, P = past[i + 1], v = V[i], vh = eV[i].offsetHeight, vw = vh * v.ratio, x0 = (W - vw) / 2, y0 = H * 1.015 - vh, D = large ? borne(H * .19, 90, 190) : borne(H * .1, 66, 92);
  const cote = Math.min(W * .5 + vw * .5 + W * .1, W - D * 1.5);
  P.forEach((e, j) => {
    const a = .28 + j * .07, q = doux(a, a + .16, l) * (1 - (i === N - 1 ? 0 : doux(.74 + j * .02, .84 + j * .02, l))), [, fx, fy] = v.details[j];
    const ax = x0 + fx * vw, ay = y0 + fy * vh;
    const bx = large ? cote + (j === 1 ? D * .55 : 0) : (j % 2 ? 12 : W - D - 12), by = large ? H * [.14, .41, .68][j] : H * [.41, .58, .72][j];
    const f = calme ? 0 : Math.sin(t / 1000 + j * 2) * 5, x = ax - D / 2 + (bx - ax + D / 2) * q, y = ay - D / 2 + (by + f - ay + D / 2) * q;
    e.style.setProperty("--d", D + "px"); e.style.opacity = borne(q * 3); e.style.transform = `translate3d(${x}px,${y}px,0) scale(${.15 + q * .85})`; e.style.transformOrigin = `50% ${D / 2}px`;
    const g = fils[j]; g.style.opacity = borne(q * 2 - .6); g.style.stroke = v.encre;
    const n = g.firstChild; n.setAttribute("x1", ax); n.setAttribute("y1", ay); n.setAttribute("x2", x + D / 2 + (bx > ax ? -D / 2 : D / 2)); n.setAttribute("y2", y + D / 2); g.lastChild.setAttribute("cx", ax); g.lastChild.setAttribute("cy", ay);
  });
  eO.forEach((e, n) => {
    const [, , , , , z, r] = oO[n], i = +e.dataset.i, l = s - i, a = i ? doux(-.12, .16, l) : 1, q = i < N - 1 ? doux(.84, 1.08, l) : 0;
    const vu = a > 0 && q < 1; e.style.visibility = vu ? "" : "hidden"; if (!vu) return;
    const y = ((1 - a) * 1.1 - q * 1.2) * innerHeight - l * z * 45 + (calme ? 0 : Math.sin(t / 900 + n * 2) * 9);
    e.style.transform = `translate(-50%,-50%) translate3d(${-sx * z * 26}px,${y - sy * z * 18}px,0) rotate(${r + l * 60 * z + (calme ? 0 : Math.sin(t / 1300 + n) * 6)}deg)`;
  });
}

/* ── la ronde : les tenues tournent, celle du milieu passe en grand ── */
const ronde = $("#ronde"), manege = $("#manege"), RO = RONDE.map(([id, image]) => ({ p: parId(id), image })).filter(r => r.p && !r.p.vendue), nR = RO.length;
manege.insertAdjacentHTML("beforeend", RO.map((r, i) => `<img src="images/${r.image}.webp" alt="" data-i="${i}" draggable="false">`).join(""));
const eR = [...manege.querySelectorAll("img")], tirets = $("#podium .pts"), mod = (a, n) => ((a % n) + n) % n;
let pos = calme ? 0 : -nR * .55, but = calme ? 0 : pos, face = -1, tire = null, lance = calme;
function tourner() {
  pos += (but - pos) * (calme ? 1 : tire ? .35 : .085);
  const W = manege.clientWidth, H = manege.clientHeight, ray = Math.min(W * (W < 800 ? .62 : .44), 680);
  eR.forEach((e, i) => {
    let d = mod(i - pos, nR); if (d > nR / 2) d -= nR;
    const a = d / nR * Math.PI * 2, z = Math.cos(a), g = (z + 1) / 2, k = .3 + .7 * Math.pow(g, 2.6);
    e.style.visibility = z > -.25 ? "" : "hidden"; e.style.zIndex = Math.round(g * 100); e.style.opacity = borne((z + .25) * .62 + Math.max(0, z - .8) * 2);
    e.style.transform = `translate(-50%,0) translate3d(${Math.sin(a) * ray}px,${-(1 - g) * H * .2}px,0) scale(${k})`;
  });
  tirets.style.strokeDashoffset = pos * 90;
  const f = mod(Math.round(but), nR); if (f !== face) { face = f; const p = RO[f].p;
    $("#legende").innerHTML = `<h3>${esc(p.nom)}</h3><p>Taille ${esc(p.taille)}${p.prix ? ", " + F(p.prix) + " CFA" : ""}</p><button class="btn" type="button">Voir la pièce</button>`; }
}
const cran = n => { lance = true; but = Math.round(but) + n; };
ronde.onclick = e => { const t = e.target.closest("[data-tour]"); if (t) cran(+t.dataset.tour); else if (e.target.closest("#legende .btn")) ouvrir(RO[face].p); };
ronde.onkeydown = e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); cran(n); } };
manege.onpointerdown = e => { if (e.button) return; lance = true; but = pos; tire = { x: e.clientX, b: pos, d: 0, v: 0, l: e.clientX, i: e.target.dataset.i }; manege.setPointerCapture(e.pointerId); };
manege.onpointermove = e => { if (!tire) return; tire.v = tire.v * .6 + (e.clientX - tire.l) * .4; tire.l = e.clientX; tire.d = Math.max(tire.d, Math.abs(e.clientX - tire.x)); but = tire.b - (e.clientX - tire.x) / Math.min(innerWidth * .22, 230); };
manege.onpointerup = e => { const t = tire; tire = null; if (!t) return;
  if (t.d > 7) { but = Math.round(but - t.v / 22); return; }
  but = Math.round(but); if (t.i == null) return;
  if (+t.i === mod(but, nR)) ouvrir(RO[t.i].p); else { let d = mod(t.i - but, nR); if (d > nR / 2) d -= nR; but += d; } };
manege.onpointercancel = () => { tire = null; but = Math.round(but); };
new IntersectionObserver((l, o) => { if (l[0].isIntersecting) { o.disconnect(); if (!lance) { lance = true; but = 0; } } }, { threshold: .35 }).observe(ronde);

/* ── champ de points de couture qui écrivent ── */
const cv = $("#points"), cx = cv.getContext("2d"), sec = $(".couture"), arts = $$("#etapes article"), COUL = ["#f0c25e", "#ff9fbd", "#f0c25e", "#ffffff"];
let P = [], cibles = [], cw = 0, chh = 0, sp = 0;
function preparer() {
  cw = cv.clientWidth; chh = cv.clientHeight; if (!cw) return;
  const r = Math.min(devicePixelRatio || 1, 2); cv.width = cw * r; cv.height = chh * r; cx.setTransform(r, 0, 0, r, 0, 0);
  const n = cw < 800 ? 850 : 1900, pas = Math.sqrt(cw * chh / n); P = [];
  for (let y = pas / 2; y < chh; y += pas) for (let x = pas / 2; x < cw; x += pas) P.push({ x, y, c: COUL[P.length * 7 % 4], h: Math.random() });
  const o = document.createElement("canvas"), g = o.getContext("2d", { willReadFrequently: true }); o.width = cw; o.height = chh;
  cibles = ["FOUILLE", "CRAQUE", "PORTE"].map(m => {
    g.clearRect(0, 0, cw, chh); g.font = `900 100px Figtree,Arial,sans-serif`;
    g.font = `900 ${Math.min(100 * cw * .9 / g.measureText(m).width, chh * .5)}px Figtree,Arial,sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(m, cw / 2, chh * .43);
    const d = g.getImageData(0, 0, cw, chh).data, pts = [];
    for (let y = 0; y < chh; y += 2) for (let x = 0; x < cw; x += 2) if (d[(y * cw + x) * 4 + 3] > 128) pts.push([x, y]);
    // tirage régulier, puis rangé par x pour que chaque fil voyage peu
    const pris = P.map((_, i) => pts[Math.floor((i + .5) / P.length * pts.length)] || [cw / 2, chh / 2]).sort((a, b) => a[0] - b[0]);
    const ordre = P.map((_, i) => i).sort((a, b) => P[a].x - P[b].x), res = []; ordre.forEach((i, j) => res[i] = pris[j]); return res;
  });
}
function coudre(t) {
  const q = sp * 3.4 - .2; // 0..3 : un mot par unité
  arts.forEach((a, i) => { const o = doux(i + .12, i + .3, q) * (i === 2 ? 1 : 1 - doux(i + .8, i + .95, q)); a.style.opacity = o; a.style.transform = `translateY(${(1 - o) * 20}px)`; });
  if (!P.length) return;
  cx.clearRect(0, 0, cw, chh); cx.lineCap = "round"; cx.lineWidth = cw < 800 ? 2.4 : 3.2;
  const i = borne(Math.floor(q), 0, 2), l = q - i, lon = cw < 800 ? 3.5 : 6, mx = (px + .5) * cw, my = (py + .5) * chh;
  const traits = {}; 
  for (let n = 0; n < P.length; n++) {
    const p = P[n], c = cibles[i][n], f = p.h * .1, av = doux(f, .24 + f, l), ap = i < 2 ? doux(.78 + f, .98 + f * .2, l) : 0, m = av * (1 - ap);
    let x = p.x + (c[0] - p.x) * m, y = p.y + (c[1] - p.y) * m;
    const onde = Math.sin(p.x / 140 + t / 1500) + Math.cos(p.y / 110 - t / 1700), dx = x - mx, dy = y - my, dd = dx * dx + dy * dy, pr = Math.exp(-dd / 9000);
    let a = onde * 1.5 * (1 - m) + (p.h > .5 ? .7 : -.7) * m; a += (Math.atan2(dy, dx) + 1.57 - a) * pr;
    x += dx * pr * .25; y += dy * pr * .25;
    const vx = Math.cos(a) * lon, vy = Math.sin(a) * lon, T = traits[p.c] ||= new Path2D(); T.moveTo(x - vx, y - vy); T.lineTo(x + vx, y + vy);
  }
  for (const c in traits) { cx.strokeStyle = c; cx.stroke(traits[c]); }
}

/* ── boucle ── */
const avance = e => { const r = e.getBoundingClientRect(); return borne(-r.top / (r.height - innerHeight)); };
const visible = e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
let bal = 0, ds = scrollY, premier = true;
function boucle(t) {
  const dy = scrollY - ds; ds = scrollY; sx += (px - sx) * .07; sy += (py - sy) * .07;
  va += (-borne(dy, -90, 90) * .035 - angle) * .05; va *= .9; angle = calme ? 0 : angle + va;
  if (visible(piste)) { const c = avance(piste) * N; s = premier || calme ? c : s + (c - s) * .13; peindre(t); }
  if (!calme && visible(sec)) { const c = avance(sec); sp = premier ? c : sp + (c - sp) * .13; coudre(t); }
  if (visible(ronde)) tourner();
  // les cintres se balancent quand on défile
  if (!calme && Math.abs(angle - bal) > .02 && visible(grille)) { bal = angle; grille.style.setProperty("--bal", bal.toFixed(2)); }
  premier = false; requestAnimationFrame(boucle);
}
addEventListener("pointermove", e => { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; }, { passive: true });
let lw = 0; addEventListener("resize", () => { if (innerWidth !== lw || Math.abs(cv.clientHeight - chh) > 120) { lw = innerWidth; preparer(); } });

/* ── dressing : chaque rangée est une tringle ── */
const CINTRE = `<svg class="cintre" viewBox="0 0 200 74" aria-hidden="true"><path d="M100 38V30Q100 25 105 22A11 11 0 1 0 89 13M100 38L192 66Q196 72 188 72H12Q4 72 8 66Z"/></svg>`;
const arrivee = calme || !("IntersectionObserver" in window) ? null : new IntersectionObserver(l => l.filter(x => x.isIntersecting).forEach((x, n) => {
  arrivee.unobserve(x.target); const e = x.target.querySelector(".pend"); x.target.classList.remove("attend");
  // elles glissent sur la tringle, puis se balancent
  e.animate([{ transform: `translateX(${innerWidth * .8}px) rotate(11deg)` }, { transform: "translateX(0) rotate(-8deg)", offset: .5, easing: "ease-in-out" }, { transform: "rotate(4.5deg)", offset: .68, easing: "ease-in-out" }, { transform: "rotate(-2deg)", offset: .84, easing: "ease-in-out" }, { transform: "none" }], { duration: 1500, delay: n * 90, easing: "cubic-bezier(.2,.7,.3,1)", fill: "backwards" });
}), { rootMargin: "0px 0px -8% 0px" });
const grille = $("#grille"), TAILLES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"]; let type = "Tout";
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let panier = lire("lpd-panier", []).filter(id => parId(id) && !parId(id).vendue);
const tailles = t => t.split(/ à |\//); // « L à XL » ou « L/M » se retrouve sous chacune de ses tailles
const uniq = k => [...new Set(PIECES.map(p => p[k]).filter(Boolean))], options = (l, t) => `<option value="">${t}</option>` + l.map(x => `<option>${esc(x)}</option>`).join("");
$("#types").innerHTML = ["Tout", ...uniq("type")].map(t => `<button type="button" aria-pressed="${t === type}" data-t="${esc(t)}">${esc(t)}</button>`).join("");
$("#couleur").innerHTML = options(uniq("couleur"), "Toutes");
$("#taille").innerHTML = options([...new Set(uniq("taille").flatMap(tailles))].sort((a, b) => TAILLES.indexOf(a) - TAILLES.indexOf(b)), "Toutes");
$("#lTaille").hidden = $("#taille").options.length < 3; $("#lTri").hidden = uniq("prix").length < 2; // apparaissent dès que tu remplis boutique.js
function ranger() {
  const t = $("#taille").value, c = $("#couleur").value, tri = $("#tri").value;
  const L = PIECES.filter(p => (type === "Tout" || p.type === type) && (!t || tailles(p.taille).includes(t)) && (!c || p.couleur === c));
  if (tri) L.sort((a, b) => ((a.prix ?? 1e9) - (b.prix ?? 1e9)) * (tri === "asc" ? 1 : -1));
  const n = L.filter(p => !p.vendue).length; $("#compte").textContent = `${n} pièce${n > 1 ? "s" : ""} à saisir`;
  arrivee?.disconnect();
  grille.innerHTML = L.map((p, i) => `<button type="button" class="piece${p.vendue ? " partie" : ""}${arrivee ? " attend" : ""}" style="--h:${.7 + i * 7 % 5 * .15}" data-id="${esc(p.id)}"><span class="pend">${CINTRE}<span class="cadre">${visuel(p)}${p.photos[1] ? `<img src="${esc(url(p.photos[1]))}" alt="" loading="lazy">` : ""}${p.taille ? `<span class="taille">Taille ${esc(p.taille)}</span>` : ""}${p.vendue ? '<span class="tampon">Déjà partie</span>' : ""}<span class="prise">Dans ton panier</span></span>${p.prix ? `<span class="prixtag">${F(p.prix)}</span>` : ""}</span><span class="txt">${esc(p.nom)}</span></button>`).join("") || `<p class="vide">Rien ici pour l'instant. Essaie un autre style ou une autre couleur.</p>`;
  marquer(); if (arrivee) grille.querySelectorAll(".piece").forEach(e => arrivee.observe(e));
}
$("#types").onclick = e => { const b = e.target.closest("button"); if (!b) return; type = b.dataset.t; $$("#types button").forEach(x => x.setAttribute("aria-pressed", x === b)); ranger(); };
$("#taille").onchange = $("#tri").onchange = $("#couleur").onchange = ranger;
grille.onclick = e => { const b = e.target.closest(".piece"); if (b) ouvrir(parId(b.dataset.id)); };

const marquer = () => grille.querySelectorAll(".piece").forEach(e => e.classList.toggle("choisie", panier.includes(e.dataset.id)));
const fiche = $("#fiche"), tiroir = $("#panier");
function ouvrir(p) {
  const deja = panier.includes(p.id), manque = [!p.prix && "le prix", !p.taille && "la taille"].filter(Boolean).join(" et ");
  fiche.innerHTML = `<div class="fcorps"><div class="vue"><div class="loupe"><img src="${esc(url(p.photos[0]))}" alt="${esc(p.nom)}" draggable="false"><button class="pres" type="button" aria-pressed="false">Voir de près</button></div>${p.photos[1] ? `<div class="minis">${p.photos.map((f, i) => `<button type="button" aria-pressed="${!i}" aria-label="Photo ${i + 1}" data-f="${esc(url(f))}"><img src="${esc(url(f))}" alt=""></button>`).join("")}</div>` : ""}</div><div class="infos"><i class="trou" aria-hidden="true"></i><button class="x" type="button" data-ferme>Fermer</button><h2 id="ficheNom">${esc(p.nom)}</h2>${p.prix ? `<p class="prix">${F(p.prix)} CFA</p>` : ""}<p>${esc(p.detail)}</p><dl>${p.taille ? `<dt>Taille</dt><dd>${esc(p.taille)}</dd>` : ""}<dt>Couleur</dt><dd>${esc(p.couleur)}</dd></dl>${manque ? `<p>On te confirme ${manque} dès que tu nous écris.</p>` : ""}<p>${esc(BOUTIQUE.livraison)}</p><button class="btn" id="prendre" type="button" ${p.vendue || deja ? "disabled" : ""}>${p.vendue ? "Déjà partie" : deja ? "Déjà dans ton panier" : "Je craque"}</button></div></div>`;
  const grande = fiche.querySelector(".loupe img"), loupe = grande.parentNode, pres = loupe.querySelector(".pres");
  // la loupe : on touche le tissu, puis on se promène dessus
  let zoom = false, ox = 50, oy = 42, g = null;
  const viser = () => { grande.style.transformOrigin = `${ox}% ${oy}%`; grande.style.transform = zoom ? "scale(2.4)" : ""; loupe.classList.toggle("zoome", zoom); pres.textContent = zoom ? "Voir en entier" : "Voir de près"; pres.setAttribute("aria-pressed", zoom); };
  const sous = e => { const r = loupe.getBoundingClientRect(); ox = borne((e.clientX - r.left) / r.width * 100, 0, 100); oy = borne((e.clientY - r.top) / r.height * 100, 0, 100); };
  pres.onclick = () => { zoom = !zoom; ox = 50; oy = 42; viser(); };
  grande.onpointerdown = e => { g = { x: e.clientX, y: e.clientY, ox, oy, d: 0 }; if (zoom) grande.setPointerCapture(e.pointerId); };
  grande.onpointermove = e => { if (!zoom) return; if (e.pointerType === "mouse") { sous(e); viser(); } else if (g) { g.d = Math.max(g.d, Math.hypot(e.clientX - g.x, e.clientY - g.y)); ox = borne(g.ox - (e.clientX - g.x) / loupe.clientWidth * 72, 0, 100); oy = borne(g.oy - (e.clientY - g.y) / loupe.clientHeight * 72, 0, 100); viser(); } };
  grande.onclick = e => { const d = g?.d || 0; g = null; if (d > 8) return; zoom = !zoom; if (zoom) sous(e); viser(); };
  fiche.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { zoom = false; viser(); grande.src = b.dataset.f; fiche.querySelectorAll("[data-f]").forEach(x => x.setAttribute("aria-pressed", x === b)); if (!calme) grande.animate([{ clipPath: "circle(0 at 50% 100%)" }, { clipPath: "circle(150% at 50% 100%)" }], { duration: 500, easing: "ease-out" }); });
  fiche.showModal(); fiche.scrollTop = 0;
  $("#prendre").onclick = () => { panier.push(p.id); const r = loupe.getBoundingClientRect(), d = new Image(); d.src = grande.src; fiche.close(); majPanier(); voler(d, r); annoncer(p); };
}
let minuteur;
function annoncer(p) {
  const a = $("#annonce"); a.innerHTML = `<span><b>${esc(p.nom)}</b> t'attend dans ton panier.</span><button type="button">Voir mon panier</button>`; a.classList.add("vue-a");
  a.querySelector("button").onclick = () => { a.classList.remove("vue-a"); tiroir.showModal(); }; clearTimeout(minuteur); minuteur = setTimeout(() => a.classList.remove("vue-a"), 6000);
}
function voler(d, r) {
  const nb = $("#sac"), b = nb.getBoundingClientRect(), hop = () => { nb.classList.remove("hop"); void nb.offsetWidth; nb.classList.add("hop"); };
  if (calme) return; const e = document.createElement("div"); e.className = "volant"; e.append(d); document.body.append(e);
  const x0 = r.left + r.width / 2 - 75, y0 = r.top, x1 = b.left + b.width / 2 - 75, y1 = b.top + b.height / 2 - 75;
  e.animate([{ transform: `translate(${x0}px,${y0}px) scale(1.6)` }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) + 90}px) scale(1) rotate(-25deg)`, offset: .5 }, { transform: `translate(${x1}px,${y1}px) scale(.1) rotate(200deg)` }], { duration: 850, easing: "cubic-bezier(.5,0,.6,1)" }).onfinish = () => { e.remove(); hop(); };
}
const somme = () => F(panier.reduce((a, id) => a + parId(id).prix, 0)) + " CFA";
const message = () => { const L = panier.map(parId), n = $("#nom").value.trim(), q = $("#quartier").value.trim();
  return `Bonjour${n ? ", c'est " + n : ""} ! Je voudrais commander :\n${L.map(p => `• ${p.nom}${p.taille ? ` (taille ${p.taille})` : ""}${p.prix ? " : " + F(p.prix) : ""}`).join("\n")}\n${L.every(p => p.prix) ? "Total : " + somme() + " (hors livraison)" : "Peux-tu me confirmer les prix et les tailles ?"}${q ? "\nQuartier / ville : " + q : ""}`; };
const majLien = () => { if (BOUTIQUE.whatsapp) $("#wa").href = `https://wa.me/${BOUTIQUE.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(message())}`; };
function majPanier() {
  garder("lpd-panier", panier); marquer(); $("#nb").textContent = panier.length; $("#ouvrirPanier").setAttribute("aria-label", `Panier, ${panier.length} pièce${panier.length > 1 ? "s" : ""}`);
  $("#lignes").innerHTML = panier.map(parId).map(p => `<li>${visuel(p)}<span><b>${esc(p.nom)}</b><br>${[p.taille && "Taille " + esc(p.taille), p.prix && F(p.prix)].filter(Boolean).join(", ")}</span><button type="button" data-r="${esc(p.id)}" aria-label="Retirer ${esc(p.nom)}">Retirer</button></li>`).join("") || `<li class="rien">Encore vide. Va fouiller le dressing, ta pépite t’attend peut-être.</li>`;
  $("#commande").hidden = !panier.length; $("#total").textContent = panier.every(id => parId(id).prix) ? somme() : "à confirmer"; $("#info").textContent = ""; majLien();
}
$("#wa").hidden = !BOUTIQUE.whatsapp;
$("#lignes").onclick = e => { const id = e.target.dataset.r; if (id) { panier = panier.filter(x => x !== id); majPanier(); tiroir.querySelector(".x").focus(); } };
$("#ouvrirPanier").onclick = () => tiroir.showModal();
for (const d of [fiche, tiroir]) d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-ferme]")) d.close(); });
const client = lire("lpd-client", {});
for (const id of ["nom", "quartier"]) { const e = $("#" + id); e.value = client[id] || ""; e.oninput = () => { client[id] = e.value; garder("lpd-client", client); majLien(); }; }
$("#copier").onclick = async () => { try { await navigator.clipboard.writeText(message()); $("#info").textContent = "Commande copiée. Colle-la dans un message à la boutique."; } catch { $("#info").textContent = message(); } };

const infos = [BOUTIQUE.ville && esc(BOUTIQUE.ville), BOUTIQUE.whatsapp && `<a href="https://wa.me/${BOUTIQUE.whatsapp.replace(/\D/g, "")}">WhatsApp</a>`, BOUTIQUE.instagram && `<a href="${esc(BOUTIQUE.instagram)}">Instagram</a>`, BOUTIQUE.tiktok && `<a href="${esc(BOUTIQUE.tiktok)}">TikTok</a>`].filter(Boolean);
$("#contact").innerHTML = infos.join(", ");

if (uniq("prix").length === 1 && PIECES.every(p => p.prix)) $("#unique").textContent = `, tout à ${F(PIECES[0].prix)} CFA`;
$$(".livraison").forEach(e => e.textContent = BOUTIQUE.livraison);
ranger(); majPanier(); lw = innerWidth; preparer(); requestAnimationFrame(boucle);
document.fonts?.load('900 40px Figtree').then(preparer).catch(() => {});
}
