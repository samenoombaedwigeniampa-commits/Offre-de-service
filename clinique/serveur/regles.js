'use strict';
// Qui peut voir et modifier quoi, et forme attendue des fiches.
const IDENTITE = ['nom', 'prenom', 'sexe', 'tel', 'naissance', 'approx', 'adresse', 'urgNom', 'urgTel', 'mere'];
const MEDICAL = ['allergies', 'antecedents', 'sang'];
const MATERNITE = ['grossesses', 'nn', 'vac', 'vatm'];
const GYNECO = ['gyn', 'gynF'];
const ROLES = {
  medecin: [...IDENTITE, ...MEDICAL, ...MATERNITE, ...GYNECO, 'consultations', 'examens'],
  sagefemme: [...IDENTITE, ...MEDICAL, ...MATERNITE, 'examens'],
  infirmier: [...IDENTITE, ...MEDICAL, 'consultations', 'examens', 'vac', 'vatm'],
  accueil: IDENTITE,
};
const soignant = role => role !== 'accueil';

const T = 300, L = 5000; // longueurs maximales : champ court, zone de texte
const DATE = 'date', DATE0 = 'date?';
const visite = { id: 'id', par: T, date: DATE, notes: L, danger: T };
const SCHEMA = {
  nom: T, prenom: T, sexe: ['F', 'M'], tel: T, naissance: DATE0, approx: 'bool', adresse: T, urgNom: T, urgTel: T, mere: T,
  allergies: T, antecedents: L, sang: T,
  consultations: [{ id: 'id', par: T, date: DATE, soignant: T, motif: T, ta: T, temp: T, poids: T, taille: T, diag: L, trait: L }],
  gyn: [{ id: 'id', par: T, date: DATE, soignant: T, motif: T, ddr: DATE0, ta: T, poids: T, temp: T, exam: L, diag: L, trait: L }],
  examens: [{ id: 'id', par: T, nom: T, date: DATE, statut: ['Demandé', 'Reçu'], resultat: L }],
  nn: [{ ...visite, etape: T, poids: T, taille: T, pc: T, temp: T, alim: T, cordon: T }],
  grossesses: [{ id: 'id', par: T, ddr: DATE, notes: L, fin: DATE0, issue: T, mode: T, finNotes: L,
    cpn: [{ ...visite, ta: T, poids: T, hu: T, bcf: T, mvt: T, alb: T, oed: T, tpi: T, fer: T }] }],
  gynF: { menarche: T, cycle: T, gest: T, par: T, contra: T, contraDate: DATE0, dep: DATE0, depRes: T, depProch: DATE0, ant: L },
  vac: { '*': { date: DATE, lot: T, par: T } },
  vatm: { '*': { date: DATE, lot: T, par: T } },
};
const SCHEMA_RDV = { pid: T, date: DATE, heure: 'heure', motif: T, service: ['Maternité', 'Gynéco', 'Généraliste'], statut: ['Prévu', 'Venu', 'Absent'] };
const OBLIGATOIRES = { rdv: ['pid', 'date', 'heure', 'motif', 'service', 'statut'] };

class Refus extends Error { constructor(code, message, plus) { super(message); this.code = code; this.plus = plus; } }
const objet = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const vraieDate = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const d = new Date(s + 'T12:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === s && s > '1890'; };

function verifier(v, s, ou = 'fiche') {
  const non = () => { throw new Refus(400, 'Valeur non valide : ' + ou); };
  if (Array.isArray(s) && typeof s[0] === 'string') { if (!s.includes(v)) non(); return; }
  if (Array.isArray(s)) {
    if (!Array.isArray(v) || v.length > 1000) non();
    const vus = new Set();
    v.forEach(x => { verifier(x, s[0], ou); if (!x.id || vus.has(x.id)) non(); vus.add(x.id); if (!x.date && !x.ddr) non(); });
    return;
  }
  if (objet(s)) {
    if (!objet(v)) non();
    const cles = Object.keys(v); if (cles.length > 200) non();
    for (const c of cles) {
      const r = Object.hasOwn(s, c) ? s[c] : s['*'];
      if (!r || c === '__proto__' || c.length > 80) non();
      verifier(v[c], r, ou + ' / ' + c);
    }
    if (Object.hasOwn(s, 'lot') && !v.date) non();
    return;
  }
  if (s === 'bool') { if (typeof v !== 'boolean') non(); return; }
  if (typeof v !== 'string') non();
  if (s === 'id') { if (!/^[a-z0-9-]{6,40}$/i.test(v)) non(); }
  else if (s === 'heure') { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) non(); }
  else if (s === DATE) { if (!vraieDate(v)) non(); }
  else if (s === DATE0) { if (v !== '' && !vraieDate(v)) non(); }
  else if (v.length > s) non();
}

const vierge = () => ({ nom: '', prenom: '', sexe: 'F', naissance: '', approx: false, tel: '', adresse: '', urgNom: '', urgTel: '', mere: '',
  allergies: '', antecedents: '', sang: '', consultations: [], examens: [], grossesses: [], nn: [], vac: {}, gyn: [], gynF: {}, vatm: {} });

const egal = (a, b) => {
  if (a === b || ((a ?? '') === '' && (b ?? '') === '')) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => egal(a[k], b[k]));
};

// Applique une suite de petites modifications { p: chemin, o: ancienne valeur, n: nouvelle }.
// Deux soignants peuvent écrire en même temps : on ne refuse que si la même information a changé.
function appliquer(doc, ops, auteur) {
  if (!Array.isArray(ops) || ops.length > 300) throw new Refus(400, 'Demande non valide');
  for (const op of ops) {
    if (!objet(op) || !Array.isArray(op.p) || !op.p.length || op.p.length > 6 || op.p.some(x => typeof x !== 'string' || ['__proto__', 'constructor', 'prototype'].includes(x))) throw new Refus(400, 'Demande non valide');
    let cible = doc;
    for (const c of op.p.slice(0, -1)) {
      cible = Array.isArray(cible) ? cible.find(x => x.id === c) : objet(cible) && Object.hasOwn(cible, c) ? cible[c] : undefined;
      if (cible === undefined || typeof cible !== 'object') throw new Refus(409, 'Un collègue a supprimé cet élément entre-temps.');
    }
    const c = op.p.at(-1), liste = Array.isArray(cible);
    const actuel = liste ? cible.find(x => x.id === c) : Object.hasOwn(cible, c) ? cible[c] : undefined;
    if (c === 'par' && op.p[0] !== 'gynF') throw new Refus(400, 'Demande non valide');
    let n = op.n === null ? undefined : op.n;
    if (objet(n)) { n = structuredClone(n); if (op.p[0] !== 'gynF') n.par = auteur; (Array.isArray(n.cpn) ? n.cpn : []).forEach(x => { if (objet(x)) x.par = auteur; }); }
    if (liste && n && n.id !== c) throw new Refus(400, 'Demande non valide');
    if (!egal(actuel, op.o === null ? undefined : op.o)) {
      if (egal(actuel, n)) continue;
      throw new Refus(409, 'Un collègue vient de modifier la même information.', { actuel: typeof actuel === 'string' ? actuel : undefined });
    }
    if (liste) { const i = cible.indexOf(actuel); if (n === undefined) { if (i >= 0) cible.splice(i, 1); } else if (i >= 0) cible[i] = n; else cible.push(n); }
    else if (n === undefined) delete cible[c]; else cible[c] = n;
  }
  return doc;
}

// Version courte pour les listes : juste ce qu'il faut pour les relances.
const garder = (o, k) => Object.fromEntries(k.filter(x => o[x] !== undefined).map(x => [x, o[x]]));
function courte(d, role) {
  const r = garder(d, IDENTITE);
  if (!soignant(role)) return garder(d, ['nom', 'prenom', 'sexe', 'tel', 'naissance', 'approx', 'mere']);
  const der = (l, k) => [...l].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 1).map(x => garder(x, k));
  return { ...r, consultations: der(d.consultations, ['id', 'date', 'motif']), gyn: der(d.gyn, ['id', 'date', 'motif']),
    examens: d.examens.filter(x => x.statut === 'Demandé').map(x => garder(x, ['id', 'nom', 'date', 'statut'])),
    grossesses: d.grossesses.map(g => ({ ...garder(g, ['id', 'ddr', 'fin']), cpn: g.cpn.map(c => garder(c, ['id', 'date'])) })),
    nn: d.nn.map(x => garder(x, ['id', 'date', 'etape', 'poids'])),
    vac: Object.fromEntries(Object.entries(d.vac).map(([k, v]) => [k, { date: v.date }])), vatm: Object.fromEntries(Object.entries(d.vatm).map(([k, v]) => [k, { date: v.date }])),
    gynF: garder(d.gynF, ['contra', 'contraDate', 'depProch']) };
}
const complete = (d, role) => (soignant(role) ? d : garder(d, IDENTITE));

const VACCINS = `Naissance : BCG, VPO 0
2 mois : Penta 1, VPO 1, Pneumo 1, Rota 1
3 mois : Penta 2, VPO 2, Pneumo 2, Rota 2
4 mois : Penta 3, VPO 3, Pneumo 3, Rota 3, VPI 1
9 mois : RR 1, VPI 2, Fièvre jaune
15 mois : RR 2, MenA`;

module.exports = { ROLES, SCHEMA, SCHEMA_RDV, OBLIGATOIRES, VACCINS, Refus, objet, soignant, verifier, vierge, appliquer, courte, complete };
