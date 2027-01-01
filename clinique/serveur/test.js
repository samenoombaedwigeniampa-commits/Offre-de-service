'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert'), { spawn, spawnSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const dos = fs.mkdtempSync(path.join(os.tmpdir(), 'clinique-')), PORT = 3987, U = `http://127.0.0.1:${PORT}`, S = path.join(__dirname, 'server.js');
let srv; const C = {};
const lancer = async (d = dos) => { srv = spawn(process.execPath, [S], { env: { ...process.env, DONNEES: d, PORT, CODE_INSTALLATION: 'code-test' }, stdio: ['ignore', 'ignore', 'pipe'] }); for (let i = 0; i < 50; i++) { try { await fetch(U + '/sante'); return; } catch { await new Promise(r => setTimeout(r, 100)); } } throw Error('pas démarré'); };
const arreter = () => new Promise(r => { srv.once('exit', r); srv.kill('SIGTERM'); });
const ap = async (qui, m, u, b, h = {}) => { const r = await fetch(U + u, { method: m, headers: { ...(b && { 'Content-Type': 'application/json' }), ...(C[qui] && { Cookie: C[qui] }), ...h }, body: b && JSON.stringify(b) }); const k = r.headers.get('set-cookie'); if (k && r.ok) C[qui] = k.split(';')[0]; return { s: r.status, d: await (/json/.test(r.headers.get('content-type')) ? r.json() : r.arrayBuffer()), h: r.headers }; };
let n = 0; const env = (qui, b, cle = 'cle-de-test-' + ++n) => ap(qui, 'POST', '/api/enregistrer', { cle, ...b });
const mdp = 'motdepasse-solide';
before(async () => {
  await lancer();
  assert.equal((await ap('x', 'POST', '/api/installer', { code: 'faux', clinique: 'A', nom: 'B', login: 'bbb', role: 'medecin', mdp })).s, 403);
  assert.equal((await ap('med', 'POST', '/api/installer', { code: 'code-test', clinique: 'Test', nom: 'Dr M', login: 'med', role: 'medecin', mdp })).s, 200);
  for (const [l, role] of [['sf', 'sagefemme'], ['inf', 'infirmier'], ['acc', 'accueil']]) {
    assert.equal((await ap('med', 'POST', '/api/equipe', { nom: l, login: l + '1', role, mdp: 'provisoire-1' })).s, 200);
    assert.equal((await ap(l, 'POST', '/api/connexion', { login: l + '1', mdp: 'provisoire-1' })).s, 200);
    assert.equal((await ap(l, 'GET', '/api/etat')).s, 403, 'mot de passe provisoire');
    assert.equal((await ap(l, 'POST', '/api/motdepasse', { ancien: 'provisoire-1', nouveau: mdp })).s, 200);
  }
});
after(async () => { await arreter(); fs.rmSync(dos, { recursive: true }); });
const creer = async (o = {}) => (await env('med', { creerPatient: { nom: 'Test', prenom: 'Awa', sexe: 'F', naissance: '1998-04-12', allergies: 'Pénicilline', ...o } })).d.nouveau;
const lit = async (id, qui = 'med') => (await ap(qui, 'GET', '/api/patient?id=' + id)).d;
const cons = (id, o) => ({ p: ['consultations', id], n: { id, date: '2026-12-01', motif: 'x', ...o } });

test('sans connexion, rien ne sort', async () => { for (const u of ['/api/etat', '/api/patient?id=P-2027-0001', '/api/equipe', '/api/journal']) assert.equal((await ap('inconnu', 'GET', u)).s, 401); assert.equal((await env('inconnu', {})).s, 401); });
test('numéros uniques, même si tout le monde crée en même temps', async () => { const r = await Promise.all(Array.from({ length: 20 }, () => creer())); assert.equal(new Set(r.map(x => x.id)).size, 20); });
test('la même demande envoyée deux fois ne crée pas de doublon', async () => { const b = { creerPatient: { nom: 'D', prenom: 'D' } }, a = await env('acc', b, 'cle-identique'), z = await env('acc', b, 'cle-identique'); assert.equal(a.d.nouveau.id, z.d.nouveau.id); });
test('deux soignants modifient la même fiche : rien n’est perdu', async () => {
  const p = await creer(), r = await Promise.all([env('med', { patient: { id: p.id, ops: [cons('aaaaaa1')] } }), env('inf', { patient: { id: p.id, ops: [cons('bbbbbb2', { ta: '11/7' })] } }), env('sf', { patient: { id: p.id, ops: [{ p: ['tel'], o: '', n: '70' }] } })]);
  assert.deepEqual(r.map(x => x.s), [200, 200, 200]); const f = await lit(p.id); assert.equal(f.consultations.length, 2); assert.equal(f.tel, '70'); assert.equal(f.consultations.find(c => c.id === 'bbbbbb2').par, 'inf');
});
test('même information changée deux fois : le second est prévenu', async () => { const p = await creer(); await env('med', { patient: { id: p.id, ops: [{ p: ['allergies'], o: 'Pénicilline', n: 'Aspirine' }] } }); const r = await env('inf', { patient: { id: p.id, ops: [{ p: ['allergies'], o: 'Pénicilline', n: 'Aucune' }] } }); assert.equal(r.s, 409); assert.equal(r.d.actuel, 'Aspirine'); assert.equal((await lit(p.id)).allergies, 'Aspirine'); });
test('l’accueil ne voit ni ne modifie le médical', async () => {
  const p = await creer(); for (const d of [await lit(p.id, 'acc'), (await ap('acc', 'GET', '/api/etat')).d]) assert.ok(!/nicilline|allergies|consultations|grossesses/.test(JSON.stringify(d)));
  assert.equal((await env('acc', { patient: { id: p.id, ops: [cons('cccccc3')] } })).s, 403); assert.equal((await env('acc', { creerPatient: { nom: 'a', prenom: 'b', allergies: 'x' } })).s, 403);
  const r = await env('acc', { patient: { id: p.id, ops: [{ p: ['tel'], o: '', n: '71' }] } }); assert.equal(r.s, 200); assert.ok(!('allergies' in r.d.patient)); assert.equal((await env('acc', { supprimerPatient: p.id })).s, 403);
});
test('droits de la sage-femme et de l’infirmier', async () => { const p = await creer(), g = { p: ['grossesses', 'gggggg1'], n: { id: 'gggggg1', ddr: '2026-08-01', cpn: [] } }; assert.equal((await env('inf', { patient: { id: p.id, ops: [g] } })).s, 403); assert.equal((await env('sf', { patient: { id: p.id, ops: [g] } })).s, 200); assert.equal((await env('sf', { patient: { id: p.id, ops: [cons('dddddd4')] } })).s, 403); });
test('accouchement : la fiche de la mère et celle du bébé, ou aucune', async () => {
  const p = await creer(); await env('med', { patient: { id: p.id, ops: [{ p: ['grossesses', 'gggggg1'], n: { id: 'gggggg1', ddr: '2026-03-01', cpn: [] } }] } });
  const fin = { id: p.id, ops: [{ p: ['grossesses', 'gggggg1', 'fin'], n: '2026-12-05' }] }; assert.equal((await env('sf', { patient: fin, creerPatient: { nom: '', prenom: 'B' } })).s, 400); assert.ok(!(await lit(p.id)).grossesses[0].fin);
  const r = await env('sf', { patient: fin, creerPatient: { nom: 'T', prenom: 'B', naissance: '2026-12-05', mere: p.id, nn: [{ id: 'nnnnnn1', date: '2026-12-05', etape: 'x', poids: '3.2' }] } }); assert.equal(r.s, 200); assert.equal(r.d.nouveau.mere, p.id);
});
test('données abîmées refusées', async () => { const p = await creer(); for (const ops of [[{ p: ['naissance'], o: '1998-04-12', n: '2026-02-31' }], [{ p: ['__proto__', 'x'], n: 'y' }], [{ p: ['inconnu'], n: 'y' }], [cons('eeeeee5', { date: 'hier' })], [cons('eeeeee5', { zzz: 'x' })], [{ p: ['nom'], o: 'Test', n: '' }], [{ p: ['consultations'], o: [], n: 'x' }], 'x', [null]]) { const r = await env('med', { patient: { id: p.id, ops } }); assert.ok(r.s >= 400 && r.s < 500, JSON.stringify(ops) + r.s); } assert.equal({}.x, undefined); });
test('rendez-vous et nouvelles des collègues', async () => { const p = await creer(), s = (await ap('med', 'GET', '/api/etat')).d.seq, r = await env('acc', { creerRdv: { pid: p.id, date: '2027-02-01', heure: '09:30', motif: 'Visite', service: 'Gynéco', statut: 'Prévu' } }); assert.equal(r.s, 200); const e = (await ap('med', 'GET', '/api/etat?depuis=' + s)).d; assert.deepEqual([e.rdv.length, e.patients.length], [1, 0]); assert.equal((await env('med', { supprimerPatient: p.id })).s, 200); assert.ok((await ap('acc', 'GET', '/api/etat?depuis=' + s)).d.retires.includes(p.id)); });
test('administration réservée, compte désactivé coupé tout de suite', async () => { assert.equal((await ap('sf', 'GET', '/api/journal')).s, 403); assert.equal((await ap('sf', 'POST', '/api/equipe', {})).s, 403); const u = (await ap('med', 'GET', '/api/equipe')).d, i = u.find(x => x.login === 'inf1'), m = u.find(x => x.login === 'med'); assert.ok(!JSON.stringify(u).includes('mdp')); assert.equal((await ap('med', 'POST', '/api/equipe', { ...m, admin: false })).s, 400); assert.equal((await ap('med', 'POST', '/api/equipe', { ...i, actif: false })).s, 200); assert.equal((await ap('inf', 'GET', '/api/etat')).s, 401); });
test('origine étrangère refusée, essais de mot de passe limités', async () => { assert.equal((await ap('med', 'POST', '/api/reglages', { clinique: 'X' }, { Origin: 'https://mechant.example' })).s, 403); let r; for (let i = 0; i < 7; i++) r = await ap('y', 'POST', '/api/connexion', { login: 'med', mdp: 'faux' }); assert.equal(r.s, 429); });
test('journal des ouvertures', async () => { const p = await creer(); await lit(p.id, 'sf'); const j = (await ap('med', 'GET', '/api/journal?id=' + p.id)).d; assert.ok(j.some(x => x.action === 'Fiche ouverte' && x.nom === 'sf')); });
test('sauvegarde chiffrée puis restauration', async () => {
  const p = await creer(), r = await ap('med', 'POST', '/api/sauvegarde', { phrase: 'une phrase bien longue' }), f = path.join(dos, 'x.sauvegarde'), b = Buffer.from(r.d); assert.ok(!b.includes('SQLite') && !b.includes('nicilline')); fs.writeFileSync(f, b);
  const d2 = path.join(dos, 'neuf'), rest = (phrase, d) => spawnSync(process.execPath, [S, 'restaurer', f], { env: { ...process.env, DONNEES: d, PHRASE: phrase } }).status; assert.equal(rest('mauvaise phrase', d2), 1); assert.equal(rest('une phrase bien longue', d2), 0); assert.equal(rest('une phrase bien longue', d2), 1, 'ne remplace jamais une base existante');
  await arreter(); await lancer(d2); assert.equal((await ap('r', 'POST', '/api/connexion', { login: 'med', mdp })).s, 200); assert.equal((await ap('r', 'GET', '/api/patient?id=' + p.id)).d.allergies, 'Pénicilline');
});
