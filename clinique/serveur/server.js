'use strict';
// Ma Clinique, version partagée. Aucune dépendance : Node 22.13 ou plus récent suffit.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), crypto = require('node:crypto');
const { promisify } = require('node:util');
const { DatabaseSync } = require('node:sqlite');
const { ROLES, SCHEMA, SCHEMA_RDV, OBLIGATOIRES, VACCINS, Refus, objet, soignant, verifier, vierge, appliquer, courte, complete } = require('./regles.js');
const scrypt = promisify(crypto.scrypt), gzip = promisify(zlib.gzip);

const DOSSIER = path.resolve(process.env.DONNEES || path.join(__dirname, 'donnees'));
const PORT = +process.env.PORT || 3000;
const PROXY = process.env.DERRIERE_PROXY === '1'; // l'hébergeur ajoute X-Forwarded-For et fournit le HTTPS
const FICHIER = path.join(DOSSIER, 'clinique.db');
const INACTIF = 20 * 60e3, SESSION = 12 * 36e5;
fs.mkdirSync(path.join(DOSSIER, 'sauvegardes'), { recursive: true, mode: 0o700 });

/* ---------- Sauvegarde chiffrée : restauration en ligne de commande ---------- */
const MAGIE = Buffer.from('MACLINIQUE1');
async function sceller(clair, phrase) {
  const sel = crypto.randomBytes(16), iv = crypto.randomBytes(12), cle = await scrypt(phrase, sel, 32, { N: 65536, r: 8, p: 1, maxmem: 128e6 });
  const c = crypto.createCipheriv('aes-256-gcm', cle, iv), d = Buffer.concat([c.update(clair), c.final()]);
  return Buffer.concat([MAGIE, sel, iv, c.getAuthTag(), d]);
}
async function desceller(b, phrase) {
  if (!b.subarray(0, 11).equals(MAGIE)) throw Error('Ce fichier n’est pas une sauvegarde de Ma Clinique.');
  const cle = await scrypt(phrase, b.subarray(11, 27), 32, { N: 65536, r: 8, p: 1, maxmem: 128e6 });
  const c = crypto.createDecipheriv('aes-256-gcm', cle, b.subarray(27, 39)); c.setAuthTag(b.subarray(39, 55));
  return Buffer.concat([c.update(b.subarray(55)), c.final()]);
}
if (process.argv[2] === 'restaurer') {
  (async () => {
    const f = process.argv[3], phrase = process.env.PHRASE;
    if (!f || !phrase) throw Error('Usage : PHRASE="..." node server.js restaurer fichier.sauvegarde');
    if (fs.existsSync(FICHIER)) throw Error('Une base existe déjà dans ' + DOSSIER + '. Déplacez-la d’abord, rien n’a été modifié.');
    fs.writeFileSync(FICHIER, await desceller(fs.readFileSync(f), phrase), { mode: 0o600, flag: 'wx' });
    console.log('Sauvegarde restaurée dans', DOSSIER);
  })().catch(e => { console.error(/authenticate/.test(e.message) ? 'Phrase secrète incorrecte ou fichier abîmé.' : e.message); process.exit(1); });
} else demarrer();

function demarrer() {
  const db = new DatabaseSync(FICHIER);
  fs.chmodSync(FICHIER, 0o600);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;
  CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT) STRICT;
  CREATE TABLE IF NOT EXISTS utilisateurs(id INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT NOT NULL, login TEXT NOT NULL UNIQUE, mdp TEXT NOT NULL, role TEXT NOT NULL, admin INTEGER NOT NULL, actif INTEGER NOT NULL DEFAULT 1, provisoire INTEGER NOT NULL DEFAULT 1) STRICT;
  CREATE TABLE IF NOT EXISTS sessions(jeton TEXT PRIMARY KEY, uid INTEGER NOT NULL REFERENCES utilisateurs(id), cree INTEGER NOT NULL, vu INTEGER NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS patients(id TEXT PRIMARY KEY, seq INTEGER NOT NULL, supprime INTEGER NOT NULL DEFAULT 0, cree TEXT NOT NULL, doc TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS rdv(id TEXT PRIMARY KEY, seq INTEGER NOT NULL, supprime INTEGER NOT NULL DEFAULT 0, pid TEXT NOT NULL REFERENCES patients(id), doc TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS journal(id INTEGER PRIMARY KEY AUTOINCREMENT, quand INTEGER NOT NULL, uid INTEGER, nom TEXT, action TEXT NOT NULL, cible TEXT, detail TEXT) STRICT;
  CREATE TABLE IF NOT EXISTS recus(cle TEXT PRIMARY KEY, uid INTEGER NOT NULL, quand INTEGER NOT NULL, rep TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS versions(id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL, quand INTEGER NOT NULL, uid INTEGER NOT NULL, doc TEXT NOT NULL) STRICT;
  CREATE INDEX IF NOT EXISTS i1 ON patients(seq); CREATE INDEX IF NOT EXISTS i2 ON rdv(seq); CREATE INDEX IF NOT EXISTS i3 ON rdv(pid);`);
  const cache = new Map(), q = s => { let r = cache.get(s); if (!r) cache.set(s, r = db.prepare(s)); return r; };
  const meta = (k, d = '') => q('SELECT v FROM meta WHERE k=?').get(k)?.v ?? d;
  const poser = (k, v) => q('INSERT INTO meta VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, String(v));
  const suivant = k => { const n = +meta(k, 0) + 1; poser(k, n); return n; };
  const tx = f => { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const noter = (u, action, cible = '', detail = '') => q('INSERT INTO journal(quand,uid,nom,action,cible,detail) VALUES(?,?,?,?,?,?)').run(Date.now(), u?.id ?? null, u?.nom ?? '', action, cible, detail);

  /* ---------- Comptes ---------- */
  const hacher = async m => { const s = crypto.randomBytes(16); return s.toString('hex') + ':' + (await scrypt(m, s, 32, { N: 32768, r: 8, p: 1, maxmem: 64e6 })).toString('hex'); };
  const bon = async (m, h) => { const [s, d] = h.split(':'); return crypto.timingSafeEqual(await scrypt(m, Buffer.from(s, 'hex'), 32, { N: 32768, r: 8, p: 1, maxmem: 64e6 }), Buffer.from(d, 'hex')); };
  const LEURRE = crypto.randomBytes(16).toString('hex') + ':' + crypto.randomBytes(32).toString('hex');
  const empreinte = j => crypto.createHash('sha256').update(j).digest('hex');
  const moi = u => ({ id: u.id, nom: u.nom, login: u.login, role: u.role, admin: !!u.admin, provisoire: !!u.provisoire });
  const txt = (v, nom, max = 120, min = 1) => { if (typeof v !== 'string' || v.trim().length < min || v.length > max) throw new Refus(400, 'À vérifier : ' + nom); return v.trim(); };
  const mdpOk = v => { if (typeof v !== 'string' || v.length < 10 || v.length > 200) throw new Refus(400, 'Le mot de passe doit avoir au moins 10 caractères.'); return v; };
  const loginOk = v => { const l = txt(v, 'identifiant', 40).toLowerCase(); if (!/^[a-z0-9._-]{3,40}$/.test(l)) throw new Refus(400, 'Identifiant : 3 caractères ou plus, lettres sans accent, chiffres, point ou tiret.'); return l; };
  const compte = () => q('SELECT COUNT(*) n FROM utilisateurs').get().n;
  const code = process.env.CODE_INSTALLATION || crypto.randomBytes(5).toString('hex');
  if (!compte()) console.log('\n  Première installation. Code : ' + code + '\n');

  const essais = new Map(); // tentatives de connexion récentes
  const freiner = (cle, max) => { const t = Date.now(), e = (essais.get(cle) || []).filter(x => x > t - 15 * 60e3); essais.set(cle, e); if (e.length >= max) throw new Refus(429, 'Trop d’essais. Réessayez dans 15 minutes.'); e.push(t); };
  const ouvrirSession = (c, uid) => { const j = crypto.randomBytes(32).toString('base64url'), t = Date.now(); q('INSERT INTO sessions VALUES(?,?,?,?)').run(empreinte(j), uid, t, t); c.cookie = `s=${j}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION / 1000}${c.https ? '; Secure' : ''}`; };
  const session = c => {
    const j = /(?:^|;\s*)s=([\w-]{43})(?:;|$)/.exec(c.req.headers.cookie || '')?.[1]; if (!j) return;
    const s = q('SELECT s.jeton,s.cree,s.vu,u.* FROM sessions s JOIN utilisateurs u ON u.id=s.uid WHERE s.jeton=? AND u.actif=1').get(empreinte(j)), t = Date.now();
    if (!s || t - s.vu > INACTIF || t - s.cree > SESSION) { if (s) q('DELETE FROM sessions WHERE jeton=?').run(s.jeton); return; }
    return s;
  };

  /* ---------- Fiches ---------- */
  const lirePatient = id => { const r = q('SELECT * FROM patients WHERE id=? AND supprime=0').get(String(id)); if (!r) throw new Refus(404, 'Cette fiche n’existe plus.'); return { ...r, doc: JSON.parse(r.doc) }; };
  const vueP = (r, role, plein) => ({ ...(plein ? complete : courte)(r.doc, role), id: r.id, cree: r.cree, _s: r.seq, plein: !!plein });
  const vueR = r => ({ ...JSON.parse(r.doc), id: r.id, _s: r.seq });
  const droit = (u, cles) => { const interdit = cles.find(c => !ROLES[u.role].includes(c)); if (interdit) throw new Refus(403, 'Votre compte ne permet pas cette modification.'); };
  const verifierPatient = (d, id) => { verifier(d, SCHEMA); if (!d.nom.trim() || !d.prenom.trim()) throw new Refus(400, 'Le nom et le prénom sont obligatoires.'); if (d.mere && (d.mere === id || !q('SELECT 1 x FROM patients WHERE id=?').get(d.mere))) throw new Refus(400, 'Numéro de la mère introuvable.'); };
  const verifierRdv = d => { verifier(d, SCHEMA_RDV, 'rendez-vous'); if (OBLIGATOIRES.rdv.some(k => !d[k])) throw new Refus(400, 'Rendez-vous incomplet.'); lirePatient(d.pid); };

  // Un seul point d'écriture : tout passe, ou rien. La clé évite les doublons si la connexion coupe.
  function enregistrer(u, b) {
    if (typeof b.cle !== 'string' || !/^[\w-]{10,60}$/.test(b.cle)) throw new Refus(400, 'Demande non valide');
    return tx(() => {
      const deja = q('SELECT uid,rep FROM recus WHERE cle=?').get(b.cle); if (deja) { if (deja.uid !== u.id) throw new Refus(400, 'Demande non valide'); return JSON.parse(deja.rep); }
      const rep = {}, seq = suivant('seq');
      if (b.patient) {
        const r = lirePatient(b.patient.id), ops = b.patient.ops; droit(u, (Array.isArray(ops) ? ops : []).map(o => o?.p?.[0]));
        q('INSERT INTO versions(pid,quand,uid,doc) VALUES(?,?,?,?)').run(r.id, Date.now(), u.id, JSON.stringify(r.doc)); // l'état d'avant reste récupérable
        r.doc = appliquer(r.doc, ops, u.nom); verifierPatient(r.doc, r.id); r.seq = seq;
        q('UPDATE patients SET doc=?,seq=? WHERE id=?').run(JSON.stringify(r.doc), seq, r.id);
        noter(u, 'Modification', r.id, [...new Set(ops.map(o => o.p[0]))].join(', ')); rep.patient = vueP(r, u.role, true);
      }
      if (b.creerPatient) {
        const d = b.creerPatient; if (!objet(d)) throw new Refus(400, 'Demande non valide');
        const v = vierge(); droit(u, Object.keys(d));
        const ops = Object.entries(d).flatMap(([k, n]) => Array.isArray(n) ? n.map(x => ({ p: [k, String(x?.id)], n: x })) : objet(n) ? Object.entries(n).map(([s, x]) => ({ p: [k, s], n: x })) : [{ p: [k], o: v[k], n }]);
        if (ops.some(o => !Object.hasOwn(v, o.p[0]))) throw new Refus(400, 'Demande non valide');
        appliquer(v, ops, u.nom); verifierPatient(v);
        const an = new Date().getFullYear(), id = `P-${an}-${String(suivant('numero-' + an)).padStart(4, '0')}`, r = { id, seq, cree: new Date().toISOString().slice(0, 10), doc: v };
        q('INSERT INTO patients(id,seq,cree,doc) VALUES(?,?,?,?)').run(id, seq, r.cree, JSON.stringify(v)); noter(u, 'Création', id); rep.nouveau = vueP(r, u.role, true);
      }
      if (b.supprimerPatient) {
        if (u.role !== 'medecin' && !u.admin) throw new Refus(403, 'Seul un médecin ou un administrateur peut supprimer une fiche.');
        const r = lirePatient(b.supprimerPatient); q('UPDATE patients SET supprime=1,seq=? WHERE id=?').run(seq, r.id); q('UPDATE rdv SET supprime=1,seq=? WHERE pid=? AND supprime=0').run(seq, r.id); noter(u, 'Suppression de la fiche', r.id); rep.ok = 1;
      }
      const lireRdv = id => { const r = q('SELECT * FROM rdv WHERE id=? AND supprime=0').get(String(id)); if (!r) throw new Refus(404, 'Ce rendez-vous n’existe plus.'); return r; };
      if (b.creerRdv) { const d = b.creerRdv; verifierRdv(d); const id = crypto.randomUUID(), r = { id, seq, doc: JSON.stringify(d) }; q('INSERT INTO rdv(id,seq,pid,doc) VALUES(?,?,?,?)').run(id, seq, d.pid, r.doc); noter(u, 'Nouveau rendez-vous', d.pid, d.date + ' ' + d.heure); rep.rdv = vueR(r); }
      if (b.rdv) { const r = lireRdv(b.rdv.id), d = appliquer(JSON.parse(r.doc), b.rdv.ops, u.nom); verifierRdv(d); r.doc = JSON.stringify(d); r.seq = seq; q('UPDATE rdv SET doc=?,seq=?,pid=? WHERE id=?').run(r.doc, seq, d.pid, r.id); noter(u, 'Rendez-vous modifié', d.pid, `${d.date} ${d.heure}, ${d.statut}`); rep.rdv = vueR(r); }
      if (b.supprimerRdv) { const r = lireRdv(b.supprimerRdv); q('UPDATE rdv SET supprime=1,seq=? WHERE id=?').run(seq, r.id); noter(u, 'Rendez-vous supprimé', r.pid); rep.ok = 1; }
      if (!Object.keys(rep).length) throw new Refus(400, 'Demande vide');
      q('INSERT INTO recus VALUES(?,?,?,?)').run(b.cle, u.id, Date.now(), JSON.stringify(rep)); return rep;
    });
  }

  const unAdmin = () => { if (!q('SELECT 1 x FROM utilisateurs WHERE admin=1 AND actif=1').get()) throw new Refus(400, 'Il faut garder au moins un administrateur actif.'); };
  const roleOk = r => { if (!Object.hasOwn(ROLES, r)) throw new Refus(400, 'Choisissez un rôle.'); return r; };
  const copieBase = f => { fs.rmSync(f, { force: true }); db.prepare('VACUUM INTO ?').run(f); fs.chmodSync(f, 0o600); };

  /* ---------- Adresses. p : public, a : administrateur, pr : permis avec un mot de passe provisoire ---------- */
  const R = {
    'GET /api/depart': { p: 1, f: c => ({ installation: !compte(), clinique: meta('clinique', 'Ma Clinique') }) },
    'POST /api/installer': { p: 1, async f(c) {
      if (compte()) throw new Refus(403, 'La clinique est déjà installée.'); freiner('code', 20);
      const a = Buffer.from(empreinte(String(c.b.code).trim())), z = Buffer.from(empreinte(code)); if (!crypto.timingSafeEqual(a, z)) throw new Refus(403, 'Code d’installation incorrect.');
      const clinique = txt(c.b.clinique, 'nom de la clinique'), nom = txt(c.b.nom, 'votre nom'), login = loginOk(c.b.login), role = roleOk(c.b.role), h = await hacher(mdpOk(c.b.mdp));
      const id = tx(() => { if (compte()) throw new Refus(403, 'La clinique est déjà installée.'); poser('clinique', clinique); poser('vaccins', VACCINS); const r = q('INSERT INTO utilisateurs(nom,login,mdp,role,admin,provisoire) VALUES(?,?,?,?,1,0)').run(nom, login, h, role); noter({ id: Number(r.lastInsertRowid), nom }, 'Installation de la clinique'); return Number(r.lastInsertRowid); });
      ouvrirSession(c, id); return moi(q('SELECT * FROM utilisateurs WHERE id=?').get(id)); } },
    'POST /api/connexion': { p: 1, async f(c) {
      const login = String(c.b.login ?? '').trim().toLowerCase().slice(0, 40), cle = c.ip + '|' + login; freiner(c.ip, 60); freiner(cle, 6);
      const u = q('SELECT * FROM utilisateurs WHERE login=? AND actif=1').get(login), ok = await bon(String(c.b.mdp ?? '').slice(0, 200), u?.mdp || LEURRE);
      if (!u || !ok) { noter(null, 'Connexion refusée', '', login); throw new Refus(401, 'Identifiant ou mot de passe incorrect.'); }
      essais.delete(cle); ouvrirSession(c, u.id); noter(u, 'Connexion'); return moi(u); } },
    'POST /api/deconnexion': { pr: 1, f(c) { q('DELETE FROM sessions WHERE jeton=?').run(c.u.jeton); noter(c.u, 'Déconnexion'); c.cookie = 's=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'; return {}; } },
    'GET /api/moi': { pr: 1, f: c => moi(c.u) },
    'POST /api/motdepasse': { pr: 1, async f(c) { freiner('m' + c.u.id, 8); if (!await bon(String(c.b.ancien ?? '').slice(0, 200), c.u.mdp)) throw new Refus(400, 'Mot de passe actuel incorrect.'); const n = mdpOk(c.b.nouveau); if (n === c.b.ancien) throw new Refus(400, 'Choisissez un mot de passe différent.'); const h = await hacher(n);
      tx(() => { q('UPDATE utilisateurs SET mdp=?,provisoire=0 WHERE id=?').run(h, c.u.id); q('DELETE FROM sessions WHERE uid=? AND jeton<>?').run(c.u.id, c.u.jeton); noter(c.u, 'Mot de passe changé'); }); return {}; } },
    'GET /api/etat': { f(c) {
      const d = Math.max(0, +c.url.searchParams.get('depuis') || 0), s = d ? '' : ' AND supprime=0';
      const ps = q('SELECT * FROM patients WHERE seq>?' + s).all(d), rs = q('SELECT * FROM rdv WHERE seq>?' + s).all(d);
      return { seq: +meta('seq', 0), clinique: meta('clinique'), vaccins: meta('vaccins'), moi: moi(c.u), sauvegarde: c.u.admin ? +meta('sauvegarde', 0) : 0, patients: ps.filter(x => !x.supprime).map(x => vueP({ ...x, doc: JSON.parse(x.doc) }, c.u.role)), rdv: rs.filter(x => !x.supprime).map(vueR), retires: [...ps, ...rs].filter(x => x.supprime).map(x => x.id) }; } },
    'GET /api/patient': { f(c) { const r = lirePatient(c.url.searchParams.get('id')); if (!q("SELECT 1 x FROM journal WHERE uid=? AND action='Fiche ouverte' AND cible=? AND quand>? ORDER BY id DESC LIMIT 1").get(c.u.id, r.id, Date.now() - 10 * 60e3)) noter(c.u, 'Fiche ouverte', r.id); return vueP(r, c.u.role, true); } },
    'POST /api/enregistrer': { f: c => enregistrer(c.u, c.b) },
    'POST /api/reglages': { a: 1, f(c) { tx(() => { if (c.b.clinique !== undefined) poser('clinique', txt(c.b.clinique, 'nom de la clinique')); if (c.b.vaccins !== undefined) poser('vaccins', txt(c.b.vaccins, 'calendrier', 5000)); noter(c.u, 'Réglages modifiés'); }); return {}; } },
    'GET /api/equipe': { a: 1, f: () => q('SELECT id,nom,login,role,admin,actif,provisoire FROM utilisateurs ORDER BY actif DESC,nom').all().map(u => ({ ...u, admin: !!u.admin, actif: !!u.actif, provisoire: !!u.provisoire })) },
    'POST /api/equipe': { a: 1, async f(c) {
      const b = c.b, nom = txt(b.nom, 'nom'), login = loginOk(b.login), role = roleOk(b.role), admin = b.admin ? 1 : 0, actif = b.actif === false ? 0 : 1, h = b.mdp ? await hacher(mdpOk(b.mdp)) : null;
      if (!b.id && !h) throw new Refus(400, 'Donnez un mot de passe provisoire.');
      if (q('SELECT 1 x FROM utilisateurs WHERE login=? AND id<>?').get(login, +b.id || 0)) throw new Refus(400, 'Cet identifiant est déjà pris.');
      tx(() => {
        if (b.id) { const r = q('UPDATE utilisateurs SET nom=?,login=?,role=?,admin=?,actif=? WHERE id=?').run(nom, login, role, admin, actif, +b.id); if (!r.changes) throw new Refus(404, 'Compte introuvable.'); if (h) q('UPDATE utilisateurs SET mdp=?,provisoire=1 WHERE id=?').run(h, +b.id); unAdmin(); if (h || !actif) q('DELETE FROM sessions WHERE uid=?').run(+b.id); }
        else q('INSERT INTO utilisateurs(nom,login,mdp,role,admin) VALUES(?,?,?,?,?)').run(nom, login, h, role, admin);
        noter(c.u, b.id ? 'Compte modifié' : 'Compte créé', '', `${login}, ${role}${admin ? ', administrateur' : ''}${actif ? '' : ', désactivé'}${h && b.id ? ', mot de passe remplacé' : ''}`);
      }); return {}; } },
    'GET /api/journal': { a: 1, f(c) { const id = String(c.url.searchParams.get('id') || '').toUpperCase(), s = 'SELECT quand,nom,action,cible,detail FROM journal', l = ' ORDER BY id DESC LIMIT 200'; return id ? q(s + ' WHERE cible=?' + l).all(id) : q(s + l).all(); } },
    'POST /api/sauvegarde': { a: 1, async f(c) {
      const phrase = c.b.phrase; if (typeof phrase !== 'string' || phrase.length < 12) throw new Refus(400, 'La phrase secrète doit avoir au moins 12 caractères.');
      const f = path.join(DOSSIER, `export-${crypto.randomUUID()}.db`); try { copieBase(f); const s = await sceller(fs.readFileSync(f), phrase); poser('sauvegarde', Date.now()); noter(c.u, 'Sauvegarde téléchargée'); c.brut = s; } finally { fs.rmSync(f, { force: true }); } } },
  };

  /* ---------- Fichiers du site ---------- */
  const fichier = (f, type, csp) => { const d = fs.readFileSync(f); return { d, z: /image|font/.test(type) ? null : zlib.gzipSync(d), type, csp, e: '"' + crypto.createHash('sha256').update(d).digest('hex').slice(0, 20) + '"' }; };
  const SITE = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
  const APP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; connect-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
  const pub = f => path.join(__dirname, 'public', f), html = 'text/html; charset=utf-8', js = 'text/javascript; charset=utf-8';
  const S = { '/': fichier(path.join(__dirname, '..', 'index.html'), html, SITE), '/ma-clinique.html': fichier(path.join(__dirname, '..', 'ma-clinique.html'), html, SITE),
    '/app': fichier(pub('app.html'), html, APP), '/app.js': fichier(pub('app.js'), js), '/app.css': fichier(pub('app.css'), 'text/css; charset=utf-8'), '/manifest.json': fichier(pub('manifest.json'), 'application/manifest+json'), '/icone.svg': fichier(pub('icone.svg'), 'image/svg+xml'), '/icone.png': fichier(pub('icone.png'), 'image/png'), '/police.woff2': fichier(pub('police.woff2'), 'font/woff2') };

  const corps = req => new Promise((ok, ko) => { const m = []; let n = 0; req.on('data', d => { n += d.length; if (n > 1e6) { ko(new Refus(413, 'Envoi trop volumineux.')); req.destroy(); } else m.push(d); }); req.on('end', () => { try { const o = JSON.parse(Buffer.concat(m).toString() || '{}'); objet(o) ? ok(o) : ko(new Refus(400, 'Demande non valide')); } catch { ko(new Refus(400, 'Demande non valide')); } }); req.on('error', ko); });

  const serveur = http.createServer(async (req, res) => {
    const c = { req }; let statut = 200, rep;
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('X-Robots-Tag', 'noindex');
    try {
      c.https = PROXY && /https/.test(req.headers['x-forwarded-proto'] || ''); c.ip = PROXY ? String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim() || 'inconnue' : req.socket.remoteAddress;
      if (c.https) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
      c.url = new URL(req.url, 'http://x');
      if (c.url.pathname === '/sante') { q('SELECT 1').get(); return res.end('ok'); }
      if (PROXY && !c.https) { if (req.method === 'GET' && /^[\w.:-]+$/.test(req.headers.host || '')) { res.writeHead(308, { Location: 'https://' + req.headers.host + c.url.pathname }); return res.end(); } throw new Refus(403, 'Connexion sécurisée obligatoire.'); }
      const s = (req.method === 'GET' || req.method === 'HEAD') && Object.hasOwn(S, c.url.pathname) && S[c.url.pathname];
      if (s) {
        res.setHeader('Content-Type', s.type); res.setHeader('ETag', s.e); res.setHeader('Cache-Control', 'no-cache'); res.setHeader('Vary', 'Accept-Encoding'); if (s.csp) res.setHeader('Content-Security-Policy', s.csp);
        if (req.headers['if-none-match'] === s.e) { res.statusCode = 304; return res.end(); }
        const z = s.z && /gzip/.test(req.headers['accept-encoding'] || ''); if (z) res.setHeader('Content-Encoding', 'gzip'); return res.end(req.method === 'HEAD' ? undefined : z ? s.z : s.d);
      }
      const k = req.method + ' ' + c.url.pathname, r = Object.hasOwn(R, k) && R[k]; if (!r) throw new Refus(404, 'Page introuvable.');
      if (req.method === 'POST') {
        const o = req.headers.origin; let h; try { h = o && new URL(o).host; } catch { } if (o && h !== req.headers.host) throw new Refus(403, 'Origine refusée.');
        if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Refus(415, 'Format refusé.'); c.b = await corps(req);
      }
      if (!r.p) {
        c.u = session(c); if (!c.u) throw new Refus(401, 'Votre session est terminée. Reconnectez-vous.');
        if (req.method === 'POST' || c.url.pathname !== '/api/etat' || c.url.searchParams.get('actif') === '1') q('UPDATE sessions SET vu=? WHERE jeton=?').run(Date.now(), c.u.jeton);
        if (c.u.provisoire && !r.pr) throw new Refus(403, 'Choisissez d’abord votre mot de passe.'); if (r.a && !c.u.admin) throw new Refus(403, 'Réservé à l’administrateur.');
      }
      rep = await r.f(c);
    } catch (e) {
      if (e instanceof Refus) { statut = e.code; rep = { erreur: e.message, ...e.plus }; } else { console.error(e.stack); statut = 500; rep = { erreur: 'Le serveur a eu un problème. Rien n’a été enregistré.' }; }
    }
    if (res.destroyed) return;
    res.setHeader('Cache-Control', 'no-store'); if (c.cookie) res.setHeader('Set-Cookie', c.cookie);
    if (c.brut) { res.setHeader('Content-Type', 'application/octet-stream'); return res.end(c.brut); }
    let d = Buffer.from(JSON.stringify(rep ?? {})); res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (d.length > 1400 && /gzip/.test(req.headers['accept-encoding'] || '')) { d = await gzip(d); res.setHeader('Content-Encoding', 'gzip'); }
    res.statusCode = statut; res.end(d);
  });

  /* ---------- Entretien : copie quotidienne, 14 jours gardés ---------- */
  const entretien = () => { try {
    const t = Date.now(), dos = path.join(DOSSIER, 'sauvegardes'), f = path.join(dos, `clinique-${new Date().toISOString().slice(0, 10)}.db`);
    q('DELETE FROM sessions WHERE vu<? OR cree<?').run(t - INACTIF, t - SESSION); q('DELETE FROM recus WHERE quand<?').run(t - 2 * 864e5);
    for (const [k, v] of essais) if (!v.some(x => x > t - 15 * 60e3)) essais.delete(k);
    if (compte() && !fs.existsSync(f)) { copieBase(f); fs.readdirSync(dos).filter(x => /^clinique-\d{4}-\d\d-\d\d\.db$/.test(x)).sort().slice(0, -14).forEach(x => fs.rmSync(path.join(dos, x))); }
  } catch (e) { console.error('Entretien :', e.message); } };
  entretien(); const h = setInterval(entretien, 10 * 60e3);
  serveur.requestTimeout = 30e3;
  serveur.listen(PORT, () => console.log('Ma Clinique est ouverte sur le port ' + PORT));
  const fin = () => { clearInterval(h); serveur.close(() => { db.close(); process.exit(0); }); serveur.closeIdleConnections(); setTimeout(() => process.exit(0), 5e3).unref(); };
  process.on('SIGTERM', fin); process.on('SIGINT', fin);
}
