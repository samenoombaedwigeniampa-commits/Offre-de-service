'use strict';
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---------- Dates ---------- */
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dt=s=>{const[a,m,j]=String(s).split('-').map(Number);return new Date(a,m-1,j,12)};
const auj=()=>ymd(new Date());
const plus=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return ymd(d)};
const plusMois=(s,n)=>{const d=dt(s),j=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(j,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return ymd(d)};
const ecart=(a,b)=>Math.round((dt(b)-dt(a))/864e5);
const fr=s=>s?dt(s).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric'}):'';
const jour=s=>dt(s).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
const moisDe=(n,ref=auj())=>{const a=dt(n),b=dt(ref);return(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth()-(b.getDate()<a.getDate()?1:0)};
const age=p=>{if(!p.naissance)return'âge inconnu';const j=ecart(p.naissance,auj()),m=moisDe(p.naissance);return j<31?`${j} jour${j>1?'s':''}`:m<24?m+' mois':(p.approx?'environ ':'')+Math.floor(m/12)+' ans'};
const sa=(ddr,d)=>{const j=ecart(ddr,d);return Math.floor(j/7)+' SA'+(j%7?' + '+j%7+' j':'')};

/* ---------- Repères de suivi ---------- */
const CPN=[12,20,26,30,34,36,38,40]; // 8 contacts prénatals recommandés par l'OMS
const NN=[[1,'24 premières heures'],[3,'Jour 3'],[10,'Jours 7 à 14'],[42,'6 semaines']];
const lireVaccins=t=>String(t).split('\n').map(l=>{const i=l.indexOf(':');if(i<0)return;const nom=l.slice(0,i).trim(),m=nom.match(/^(\d+)\s*(jour|semaine|mois|an)/i);
 if(!m&&!/^naissance$/i.test(nom))return;const n=m?+m[1]:0,u=m?m[2].toLowerCase():'jour';
 return{nom,date:b=>u=='jour'?plus(b,n):u=='semaine'?plus(b,7*n):plusMois(b,u=='an'?12*n:n),liste:l.slice(i+1).split(',').map(x=>x.trim()).filter(Boolean)}}).filter(Boolean);

/* ---------- Serveur ---------- */
let db={clinique:'Ma Clinique',vaccins:'',patients:[],rdv:[],sauvegarde:0},moi=null,seq=null;
const MAT=['grossesses','nn','vac','vatm'],BASE=['identite','medical','examens'];
const PEUT={medecin:[...BASE,...MAT,'consultations','gyn'],sagefemme:[...BASE,...MAT],infirmier:[...BASE,'consultations','vac','vatm'],accueil:['identite']};
const ROLE={medecin:'Médecin',sagefemme:'Sage-femme',infirmier:'Infirmier, infirmière',accueil:'Accueil'};
const peut=d=>PEUT[moi.role].includes(d),soignant=()=>moi.role!='accueil';
class Erreur extends Error{constructor(m,c,plus){super(m);this.code=c;this.plus=plus}}
const api=async(m,u,corps,brut)=>{let r;const c=new AbortController(),t=setTimeout(()=>c.abort(),25e3);
 try{r=await fetch(u,{method:m,signal:c.signal,credentials:'same-origin',cache:'no-store',...(corps&&{headers:{'Content-Type':'application/json'},body:JSON.stringify(corps)})});
  if(r.ok){const v=brut?await r.blob():await r.json();$('reseau').textContent='';return v}
  const e=await r.json().catch(()=>({}));throw new Erreur(e.erreur||'Le serveur ne répond pas correctement.',r.status,e)}
 catch(e){if(e instanceof Erreur)throw e;$('reseau').textContent='Pas de connexion internet. Rien ne sera enregistré tant qu’elle n’est pas revenue.';throw new Erreur('Pas de connexion. Votre saisie est toujours là : réessayez quand internet revient.',0)}finally{clearTimeout(t)}};
const norm=p=>{for(const k of['consultations','examens','grossesses','nn','gyn'])p[k]??=[];for(const k of['vac','vatm','gynF'])p[k]??={};return p};
const placer=(l,x)=>{const i=l.findIndex(y=>y.id==x.id);if(i<0)l.push(x);else if(l[i]._s<x._s||(x.plein&&l[i]._s<=x._s))l[i]=x};
// Compare la fiche avant et après : on n'envoie que ce qui a changé, pour ne rien écraser chez les collègues
const egal=(a,b)=>a===b||((a??'')===''&&(b??'')==='');
const diff=(a,b,p=[],r=[])=>{const o=v=>v&&typeof v=='object';
 if(Array.isArray(a)&&Array.isArray(b))for(const id of new Set([...a,...b].map(x=>x.id)))diff(a.find(x=>x.id==id),b.find(x=>x.id==id),[...p,id],r);
 else if(o(a)&&o(b))for(const k of new Set([...Object.keys(a),...Object.keys(b)])){if(['id','_s','plein','cree'].includes(k)||(k=='par'&&p[0]!='gynF'))continue;diff(a[k],b[k],[...p,k],r)}
 else if(!egal(a,b))r.push({p,o:a,n:b});return r};
let dernier={};
// Renvoie un objet si c'est enregistré, ou une phrase qui explique pourquoi ça ne l'est pas
const envoyer=async(b,msg,apres)=>{const j=JSON.stringify(b);if(dernier.j!=j)dernier={j,cle:crypto.randomUUID()};
 try{const r=await api('POST','/api/enregistrer',{cle:dernier.cle,...b});dernier={};
  if(r.patient)placer(db.patients,norm(r.patient));if(r.nouveau)placer(db.patients,norm(r.nouveau));if(r.rdv)placer(db.rdv,r.rdv);apres?.(r);rendre();toast(typeof msg=='function'?msg(r):msg);return r}
 catch(e){return e.code==409?e.message+(e.plus?.actuel?` Sa version : « ${e.plus.actuel} ».`:'')+' Votre saisie n’a pas été enregistrée. Fermez cette fenêtre pour voir sa version, puis recommencez.':e.message}};
const modif=async(id,f,msg,plus={},apres)=>{const p=P(id);if(!p?.plein)return'La fiche n’est plus ouverte. Rouvrez-la.';const n=structuredClone(p),e=f(n);if(typeof e=='string')return e;
 const ops=diff(p,n);if(!ops.length&&!Object.keys(plus).length){toast('Rien à changer');return{}}return envoyer({...(ops.length&&{patient:{id,ops}}),...plus},msg,apres)};
const PERDU='Un collègue a supprimé cet élément entre-temps.';
const direct=async b=>{const r=await b;if(typeof r=='string')avis('Ce n’est pas enregistré',r)};
// Nouvelles des collègues, toutes les quelques secondes. On attend si un formulaire est ouvert.
let actif=true,minuteur,encours=false;
const actualiser=async()=>{if(encours||!moi||$('dlg').open)return;encours=true;
 try{const e=await api('GET',`/api/etat?depuis=${seq??0}&actif=${+actif}`);actif=false;if(!moi||$('dlg').open)return;
  const change=seq===null||e.patients.length||e.rdv.length||e.retires.length||e.clinique!=db.clinique||e.vaccins!=db.vaccins,touche=V.v=='fiche'&&e.patients.find(p=>p.id==V.a&&(P(V.a)?._s??0)<p._s);
  if(e.moi.role!=moi.role||e.moi.admin!=moi.admin)return location.reload();
  const plein=touche&&await api('GET','/api/patient?id='+encodeURIComponent(V.a));if(!moi||$('dlg').open)return;
  e.patients.forEach(p=>placer(db.patients,norm(p)));if(plein)placer(db.patients,norm(plein));e.rdv.forEach(r=>placer(db.rdv,r));
  if(e.retires.length){const x=new Set(e.retires);db.patients=db.patients.filter(p=>!x.has(p.id));db.rdv=db.rdv.filter(r=>!x.has(r.id))}
  Object.assign(db,{clinique:e.clinique,vaccins:e.vaccins,sauvegarde:e.sauvegarde});const premier=seq===null;seq=e.seq;if(change&&!premier&&V.v!='reglages')rendre()}
 catch(e){if(e.code==401)quitter('Votre session est terminée. Reconnectez-vous.');if(seq===null)throw e}finally{encours=false}};
const veiller=()=>{clearTimeout(minuteur);if(moi)minuteur=setTimeout(async()=>{await actualiser().catch(()=>{});veiller()},document.hidden?3e4:4e3)};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&moi)actualiser().catch(()=>{}).then(veiller)});
let tt;const toast=m=>{$('toast').textContent=m;clearTimeout(tt);tt=setTimeout(()=>$('toast').textContent='',3000)};

/* ---------- Données ---------- */
const SERV=['Maternité','Gynéco','Généraliste'],ESP={maternite:'Maternité',gyneco:'Gynéco',general:'Généraliste'};
const P=id=>db.patients.find(p=>p.id===id);
const nomDe=p=>p?`${p.prenom} ${p.nom}`.trim():'Patient supprimé';

/* ---------- Calculs de suivi ---------- */
const grossesse=p=>p.grossesses.find(g=>!g.fin);
const etatCpn=g=>{const faits=CPN.map(()=>false);g.cpn.forEach(v=>{const s=ecart(g.ddr,v.date)/7;let b=0;CPN.forEach((c,i)=>{if(Math.abs(c-s)<Math.abs(CPN[b]-s))b=i});faits[b]=true});
 const i=faits.lastIndexOf(true)+1;return{faits,i,date:i<8?(g.cpn.length?plus(g.ddr,CPN[i]*7):[plus(g.ddr,84),auj()].sort()[0]):null}};
const nnSuivant=p=>{if(!p.naissance||p.approx||ecart(p.naissance,auj())>60)return;const i=Math.max(-1,...p.nn.map(v=>NN.findIndex(n=>n[1]==v.etape)))+1;return NN[i]&&{nom:NN[i][1],date:plus(p.naissance,NN[i][0])}};
const vacDus=p=>!p.naissance||p.approx||moisDe(p.naissance)>=60?[]:lireVaccins(db.vaccins).map(g=>({...g,d:g.date(p.naissance),reste:g.liste.filter(v=>!p.vac[v])})).filter(g=>g.reste.length&&g.d<=plus(auj(),7));
// Vaccin antitétanique de la femme : délai minimal en jours après la dose précédente
const VAT=[['VAT 1',0],['VAT 2',28],['VAT 3',182],['VAT 4',365],['VAT 5',365]];
const vatSuivant=p=>{const i=VAT.findIndex(v=>!p.vatm[v[0]]);if(i<0)return;const av=i&&p.vatm[VAT[i-1][0]];return{nom:VAT[i][0],date:av?plus(av.date,VAT[i][1]):auj()}};
const femme=p=>p.sexe=='F'&&(!p.naissance||moisDe(p.naissance)>=120);
const aGyn=p=>p.gyn.length||Object.values(p.gynF).some(Boolean);
const relances=()=>{const t=auj(),r=[];
 if(soignant())db.patients.forEach(p=>{const g=grossesse(p);
  if(g){const e=etatCpn(g);if(e.date&&e.date<=plus(t,7))r.push({p,o:'grossesse',d:e.date,q:g.cpn.length?'Visite prénatale':'Première visite prénatale'})}
  const a=g&&vatSuivant(p);if(a&&a.date<=plus(t,7))r.push({p,o:'grossesse',d:a.date,q:'Vaccin de la maman : '+a.nom});
  if(p.gynF.contraDate&&p.gynF.contraDate<=plus(t,7)&&!g)r.push({p,o:'gyn',d:p.gynF.contraDate,q:'Contraception à renouveler'});
  if(p.gynF.depProch&&p.gynF.depProch<=plus(t,7))r.push({p,o:'gyn',d:p.gynF.depProch,q:'Dépistage du col à faire'});
  const n=nnSuivant(p);if(n&&n.date<=plus(t,3))r.push({p,o:'enfant',d:n.date,q:'Visite nouveau-né : '+n.nom.toLowerCase()});
  const v=vacDus(p);if(v.length)r.push({p,o:'enfant',d:v[0].d,q:'Vaccins : '+v.flatMap(x=>x.reste).join(', ')});
  p.examens.filter(x=>x.statut=='Demandé').forEach(x=>r.push({p,o:'examens',d:x.date,q:'Résultat attendu : '+x.nom,ex:1}))});
 db.rdv.filter(x=>x.statut=='Prévu'&&x.date<t&&x.date>=plus(t,-30)&&P(x.pid)).forEach(x=>r.push({p:P(x.pid),o:'rdv',d:x.date,q:'Rendez-vous passé, à pointer : '+x.motif,ex:1}));
 return r.sort((a,b)=>a.d<b.d?-1:1)};
const wa=(p,msg)=>{let n=String(p.tel||'').replace(/\D/g,'').replace(/^00/,'');if(!n)return'';if(n.length==8)n='226'+n;
 return`<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent(msg)}">WhatsApp</a>`};
// Message volontairement discret : aucun détail médical.
const rappel=(p,x)=>wa(p,x?`Bonjour, ${db.clinique} vous rappelle votre rendez-vous du ${jour(x.date)} à ${x.heure}. Merci de nous prévenir en cas d’empêchement.`:`Bonjour, ici ${db.clinique}. Merci de nous contacter pour fixer votre prochain rendez-vous.`);

/* ---------- Formulaires ---------- */
const ouvrirForm=({titre,champs,val={},bouton='Enregistrer',ok,suppr,intro})=>{
 const d=$('dlg');let averti='';
 d.innerHTML=`<form novalidate><h2 id="dt">${esc(titre)}</h2>${intro?`<p>${esc(intro)}</p>`:''}<div class="ch">${champs.map(c=>{const v=val[c.k]??c.def??'',i=`id="f-${c.k}" name="${c.k}"${c.req?' required':''}`;
  return`<label class="${c.d?'d':''}"><span>${esc(c.l)}${c.req?' *':''}</span>${c.o?`<select ${i}>${c.o.map(o=>`<option${o==v?' selected':''}>${esc(o)}</option>`).join('')}</select>`:c.t=='zone'?`<textarea ${i}>${esc(v)}</textarea>`:`<input ${i} type="${c.t||'text'}" value="${esc(v)}"${c.m?` inputmode="${c.m}"`:''}${c.dl?` list="dl-${c.k}"`:''} autocomplete="${c.t=='password'?'new-password':'off'}">${c.dl?`<datalist id="dl-${c.k}">${c.dl.map(o=>`<option value="${esc(o)}">`).join('')}</datalist>`:''}`}</label>`}).join('')}</div><p class="err" role="alert"></p>
  <div class="pied">${suppr?'<button type="button" class="s">Supprimer</button>':''}<button type="button" class="x">Annuler</button><button class="or">${esc(bouton)}</button></div></form>`;
 const f=d.querySelector('form'),err=d.querySelector('.err');let occupe=false;
 d.querySelector('.x').onclick=()=>d.close();
 if(suppr)d.querySelector('.s').onclick=()=>avis('Supprimer ?','Cet élément disparaîtra pour toute l’équipe.',suppr,'Supprimer');
 f.onsubmit=async e=>{e.preventDefault();if(occupe)return;const o={};champs.forEach(c=>o[c.k]=f.elements[c.k].value.trim());
  const m=champs.find(c=>c.req&&!o[c.k]);if(m){err.textContent='À remplir : '+m.l;f.elements[m.k].focus();return}
  const inv=champs.find(c=>!f.elements[c.k].validity.valid);if(inv){err.textContent='À vérifier : '+inv.l;return}
  occupe=true;try{const r=await ok(o,averti);if(typeof r=='string'){averti=r;err.textContent=r;return}if(r!==false)d.close()}finally{occupe=false}};
 if(!d.open)d.showModal();
 // Un clic à côté ne ferme pas : on ne perd pas une saisie.
};
const avis=(titre,texte,ok,bouton='Compris')=>{const d=$('dlg');d.innerHTML=`<form><h2 id="dt">${esc(titre)}</h2><p>${esc(texte)}</p><div class="pied">${ok?'<button type="button" class="x">Annuler</button>':''}<button class="or">${esc(bouton)}</button></div></form>`;
 if(ok)d.querySelector('.x').onclick=()=>d.close();d.querySelector('form').onsubmit=e=>{e.preventDefault();const o=d.querySelector('.or');if(o.disabled)return;o.disabled=true;Promise.resolve(ok?.()).then(x=>{if(typeof x=='string')avis('Ce n’est pas enregistré',x);else d.close()})};if(!d.open)d.showModal()};
const date={k:'date',l:'Date',t:'date',req:1,d:1};
const futur=d=>d>auj()?'Cette date est dans le futur.':'';
// Ajoute ou modifie une ligne d'un dossier (consultation, examen, visite…)
const ligne=(pid,liste,l,titre,champs)=>{const neuf=crypto.randomUUID();ouvrirForm({titre,champs,val:l||{date:auj(),soignant:moi.nom},
 ok:o=>futur(o.date)||modif(pid,p=>{const a=liste(p);if(!l){a.push({id:neuf,...o});return}const x=a.find(y=>y.id==l.id);if(!x)return PERDU;Object.assign(x,o)},'Enregistré'),
 suppr:l&&(()=>modif(pid,p=>{const a=liste(p),i=a.findIndex(y=>y.id==l.id);if(i<0)return PERDU;a.splice(i,1)},'Supprimé'))})};

const F={
 patient(p){ouvrirForm({titre:p?'Modifier '+p.id:'Nouveau patient',val:p?{...p,naissance:p.approx?'':p.naissance,ans:p.approx?Math.floor(moisDe(p.naissance)/12):'',sexe:p.sexe=='M'?'Masculin':'Féminin'}:{},
  champs:[{k:'prenom',l:'Prénom',req:1,d:1},{k:'nom',l:'Nom',req:1,d:1},{k:'sexe',l:'Sexe',o:['Féminin','Masculin'],d:1},{k:'tel',l:'Téléphone',t:'tel',d:1},{k:'naissance',l:'Date de naissance',t:'date',d:1},{k:'ans',l:'Ou âge approximatif (ans)',m:'numeric',d:1},
  {k:'allergies',l:'Allergies'},{k:'antecedents',l:'Antécédents et maladies connues',t:'zone'},{k:'sang',l:'Groupe sanguin',o:['','O+','O-','A+','A-','B+','B-','AB+','AB-'],d:1},{k:'mere',l:'N° de la mère (enfant)',d:1,dl:choix()},{k:'adresse',l:'Adresse ou quartier'},{k:'urgNom',l:'Personne à prévenir',d:1},{k:'urgTel',l:'Son téléphone',t:'tel',d:1}].filter(c=>peut('medical')||!['allergies','antecedents','sang'].includes(c.k)),
  ok:(o,av)=>{const ans=o.ans;delete o.ans;o.sexe=o.sexe[0];o.approx=false;
   if(o.naissance){if(futur(o.naissance))return futur(o.naissance)}
   else if(ans){if(!/^\d{1,3}$/.test(ans)||+ans>120)return'Âge à vérifier.';if(p?.approx&&+ans==Math.floor(moisDe(p.naissance)/12))o.naissance=p.naissance;else o.naissance=(new Date().getFullYear()-ans)+'-01-01';o.approx=true}
   if(o.mere){const m=trouver(o.mere);if(!m||m.id==p?.id)return'Numéro de la mère introuvable.';o.mere=m.id}
   const x=!p&&db.patients.find(q=>plat(nomDe(q))==plat(o.prenom+' '+o.nom));const w=x&&`${nomDe(x)} existe déjà (${x.id}, ${age(x)}). Appuyez encore sur Enregistrer si c’est une autre personne.`;
   if(x&&av!=w)return w;
   if(p)return modif(p.id,n=>{Object.assign(n,o)},'Fiche modifiée');
   const bb=o.naissance&&moisDe(o.naissance)<60,o2={maternite:o.sexe=='F'&&!bb?'grossesse':'enfant',gyneco:'gyn'}[V.v];
   return envoyer({creerPatient:o},r=>'Numéro attribué : '+r.nouveau.id,r=>{V.choisi=!!o2;aller('fiche',r.nouveau.id,o2||'suivi')})},
  suppr:p&&(moi.role=='medecin'||moi.admin)&&(()=>envoyer({supprimerPatient:p.id},'Fiche supprimée',()=>{db.patients=db.patients.filter(x=>x.id!=p.id);db.rdv=db.rdv.filter(r=>r.pid!=p.id);aller('patients')}))})},
 rdv(r,pid,motif,service){ouvrirForm({titre:r?'Modifier le rendez-vous':'Nouveau rendez-vous',val:r?{...r,qui:etiq(P(r.pid))}:{qui:pid?etiq(P(pid)):'',date:V.v=='planning'?V.a:auj(),motif,service:service||ESP[V.v]||(V.v=='planning'&&V.f)||'Généraliste'},
  champs:[{k:'qui',l:'Patient (nom ou numéro)',req:1,dl:choix()},{...date},{k:'heure',l:'Heure',t:'time',req:1,d:1},{k:'service',l:'Service',o:SERV,d:1},{k:'motif',l:'Motif',dl:['Consultation','Contrôle','Visite prénatale','Visite postnatale','Visite du nouveau-né','Vaccination','Contraception','Dépistage du col','Échographie','Examen'],req:1,d:1},{k:'statut',l:'État',o:['Prévu','Venu','Absent'],d:1}],
  ok:(o,av)=>{const p=trouver(o.qui);if(!p)return'Patient introuvable ou plusieurs patients possibles. Choisissez dans la liste, ou créez d’abord sa fiche.';delete o.qui;
   const x=db.rdv.find(y=>y.id!=r?.id&&y.date==o.date&&y.heure==o.heure&&y.statut!='Absent'),w=x&&`${nomDe(P(x.pid))} a déjà rendez-vous à ${o.heure}. Appuyez encore sur Enregistrer pour garder les deux.`;if(x&&av!=w)return w;
   o.pid=p.id;const apres=()=>{if(V.v=='planning')V.a=o.date};if(!r)return envoyer({creerRdv:o},'Rendez-vous enregistré',apres);const ops=diff(r,{...r,...o});if(!ops.length)return{};return envoyer({rdv:{id:r.id,ops}},'Rendez-vous enregistré',apres)},
  suppr:r&&(()=>envoyer({supprimerRdv:r.id},'Rendez-vous supprimé',()=>{db.rdv=db.rdv.filter(x=>x.id!=r.id)}))})},
 consultations(p,l){ligne(p.id,p=>p.consultations,l,l?'Consultation':'Nouvelle consultation',[{...date},{k:'soignant',l:'Soignant',d:1},{k:'motif',l:'Motif',req:1},{k:'ta',l:'Tension',d:1},{k:'temp',l:'Température (°C)',m:'decimal',d:1},{k:'poids',l:'Poids (kg)',m:'decimal',d:1},{k:'taille',l:'Taille (cm)',m:'decimal',d:1},{k:'diag',l:'Diagnostic',t:'zone'},{k:'trait',l:'Traitement',t:'zone'}])},
 gyn(p,l){ligne(p.id,p=>p.gyn,l,'Consultation gynéco',[{...date},{k:'soignant',l:'Soignant',d:1},{k:'motif',l:'Motif',req:1,dl:['Contrôle annuel','Contraception','Douleurs pelviennes','Règles irrégulières','Infection','Désir de grossesse','Dépistage du col','Ménopause']},{k:'ddr',l:'Dernières règles',t:'date',d:1},{k:'ta',l:'Tension',d:1},{k:'poids',l:'Poids (kg)',m:'decimal',d:1},{k:'temp',l:'Température (°C)',m:'decimal',d:1},{k:'exam',l:'Examen clinique (seins, col, pelvis)',t:'zone'},{k:'diag',l:'Diagnostic',t:'zone'},{k:'trait',l:'Traitement',t:'zone'}])},
 gynF(p){ouvrirForm({titre:'Fiche gynécologique',val:p.gynF,champs:[{k:'menarche',l:'Âge des premières règles',m:'numeric',d:1},{k:'cycle',l:'Cycle (durée, régularité)',d:1},{k:'gest',l:'Nombre de grossesses',m:'numeric',d:1},{k:'par',l:'Nombre d’accouchements',m:'numeric',d:1},{k:'contra',l:'Contraception',o:['','Aucune','Pilule','Injection','Implant','DIU (stérilet)','Préservatif','Autre'],d:1},{k:'contraDate',l:'À renouveler le',t:'date',d:1},{k:'dep',l:'Dernier dépistage du col',t:'date',d:1},{k:'depRes',l:'Résultat du dépistage',d:1},{k:'depProch',l:'Prochain dépistage',t:'date',d:1},{k:'ant',l:'Antécédents gynécologiques et opérations',t:'zone'}],ok:o=>modif(p.id,n=>{n.gynF=o},'Fiche gynécologique enregistrée')})},
 examens(p,l){ligne(p.id,p=>p.examens,l,l?'Examen':'Nouvel examen',[{k:'nom',l:'Examen',req:1,dl:['NFS','Goutte épaisse','TDR paludisme','Glycémie','Groupe sanguin','Électrophorèse','Sérologie VIH','Syphilis','Ag HBs','Albumine / sucre urinaire','ECBU','Échographie obstétricale','Échographie pelvienne','Frottis','Mammographie','Prélèvement vaginal','Radiographie']},{...date,l:'Date de demande'},{k:'statut',l:'État',o:['Demandé','Reçu'],d:1},{k:'resultat',l:'Résultat',t:'zone'}])},
 grossesse(p,g){const neuf=crypto.randomUUID();ouvrirForm({titre:g?'Modifier la grossesse':'Nouvelle grossesse',val:g||{},champs:[{k:'ddr',l:'Premier jour des dernières règles',t:'date',req:1},{k:'notes',l:'Grossesses précédentes, risques',t:'zone'}],
  ok:o=>{if(futur(o.ddr))return futur(o.ddr);if(!g&&ecart(o.ddr,auj())>308)return'Cette date remonte à plus de 44 semaines : vérifiez-la.';return modif(p.id,n=>{if(!g){n.grossesses.push({id:neuf,cpn:[],...o});return}const x=n.grossesses.find(y=>y.id==g.id);if(!x)return PERDU;Object.assign(x,o)},'Grossesse enregistrée')},
  suppr:g&&(()=>modif(p.id,n=>{n.grossesses=n.grossesses.filter(x=>x.id!=g.id)},'Supprimée'))})},
 cpn(p,g,l){ligne(p.id,p=>p.grossesses.find(x=>x.id==g.id)?.cpn||[],l,'Visite prénatale',[{...date},{k:'ta',l:'Tension',d:1},{k:'poids',l:'Poids (kg)',m:'decimal',d:1},{k:'hu',l:'Hauteur utérine (cm)',m:'decimal',d:1},{k:'bcf',l:'Cœur du bébé (bpm)',m:'numeric',d:1},{k:'mvt',l:'Mouvements du bébé',o:['','Oui','Non'],d:1},{k:'alb',l:'Albumine urinaire',o:['','Négatif','Positif'],d:1},{k:'oed',l:'Œdèmes',o:['','Non','Oui'],d:1},{k:'tpi',l:'TPI paludisme',o:['','Donné','Non donné'],d:1},{k:'fer',l:'Fer et acide folique',o:['','Donné','Non donné'],d:1},{k:'danger',l:'Signes de danger'},{k:'notes',l:'Observations',t:'zone'}])},
 fin(p,g){const neuf=crypto.randomUUID();ouvrirForm({titre:'Fin de la grossesse',intro:'Pour une naissance, la fiche du bébé est créée et reliée à sa mère. Pour des jumeaux, ajoutez ensuite le deuxième bébé depuis Patients.',champs:[{...date},{k:'issue',l:'Issue',o:['Naissance','Interruption ou perte'],d:1},{k:'mode',l:'Mode d’accouchement',o:['','Voie basse','Césarienne'],d:1},{k:'sexe',l:'Sexe du bébé',o:['Féminin','Masculin'],d:1},{k:'prenom',l:'Prénom du bébé (si connu)'},{k:'poids',l:'Poids de naissance (kg)',m:'decimal',d:1},{k:'notes',l:'Observations',t:'zone'}],val:{date:auj()},
  ok:o=>{if(futur(o.date))return futur(o.date);if(o.date<g.ddr)return'Cette date est avant le début de la grossesse.';const nais=o.issue=='Naissance',bebe={nom:p.nom,prenom:o.prenom||'Bébé',sexe:o.sexe[0],naissance:o.date,tel:p.tel||'',adresse:p.adresse||'',mere:p.id,nn:o.poids?[{id:neuf,date:o.date,etape:NN[0][1],poids:o.poids}]:[]};
   return modif(p.id,n=>{const x=n.grossesses.find(y=>y.id==g.id);if(!x||x.fin)return'Un collègue a déjà terminé cette grossesse.';Object.assign(x,{fin:o.date,issue:o.issue,mode:o.mode,finNotes:o.notes})},r=>nais?'Fiche du bébé créée : '+r.nouveau.id:'Enregistré',nais?{creerPatient:bebe}:{},r=>{if(r.nouveau){V.choisi=1;aller('fiche',r.nouveau.id,'enfant')}})}})},
 nn(p,l){ligne(p.id,p=>p.nn,l,'Visite de l’enfant',[{...date},{k:'etape',l:'Visite',o:[...NN.map(n=>n[1]),'Autre visite'],def:nnSuivant(p)?.nom||'Autre visite',d:1},{k:'poids',l:'Poids (kg)',m:'decimal',d:1},{k:'taille',l:'Taille (cm)',m:'decimal',d:1},{k:'pc',l:'Périmètre crânien (cm)',m:'decimal',d:1},{k:'temp',l:'Température (°C)',m:'decimal',d:1},{k:'alim',l:'Alimentation',o:['','Sein exclusif','Mixte','Lait artificiel','Diversification'],d:1},{k:'cordon',l:'Cordon',o:['','Propre','Infecté','Tombé'],d:1},{k:'danger',l:'Signes de danger'},{k:'notes',l:'Observations',t:'zone'}])},
 vat(p,nom){F.vac(p,nom,'vatm')},
 vac(p,nom,l='vac'){const v=p[l][nom];ouvrirForm({titre:'Vaccin '+nom,val:v||{date:auj()},champs:[{...date,l:'Fait le'},{k:'lot',l:'N° de lot',d:1}],ok:o=>{if(futur(o.date))return futur(o.date);if(p.naissance&&o.date<p.naissance)return'Cette date est avant la naissance.';return modif(p.id,n=>{n[l][nom]={...n[l][nom],...o}},'Vaccin enregistré')},suppr:v&&(()=>modif(p.id,n=>{delete n[l][nom]},'Retiré'))})}
};
const plat=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const etiq=p=>p?`${p.id} · ${nomDe(p)}`:'';
const choix=()=>db.patients.map(etiq);
const chercher=q=>{const m=plat(q).split(' ').filter(Boolean),n=q.replace(/\D/g,'');return db.patients.filter(p=>{const t=plat([p.id,nomDe(p)].join(' '));return m.every(x=>/\d/.test(x)?t.includes(x):t.split(/[ -]/).some(y=>y.startsWith(x))||t.includes(' '+x))||(n.length>3&&n==q.replace(/[\s+.]/g,'')&&String(p.tel||'').replace(/\D/g,'').includes(n))})};
const trouver=s=>{const id=s.split('·')[0].trim().toUpperCase(),p=P(id);if(p)return p;const r=chercher(s);return r.length==1?r[0]:null};

/* ---------- Écrans ---------- */
const V={v:'jour',a:null,o:'suivi',q:''};
const ouvrirFiche=async id=>{if(!P(id)?.plein)rendre();try{const p=norm(await api('GET','/api/patient?id='+encodeURIComponent(id)));if(!moi)return;placer(db.patients,p);if(V.v=='fiche'&&V.a==id&&!$('dlg').open)rendre()}catch(e){if(e.code==401)return quitter(e.message);if(V.v=='fiche'&&V.a==id&&!P(id)?.plein)$('main').innerHTML=`<h1>Fiche non ouverte</h1><p>${esc(e.message)}</p>${b('fiche','Réessayer','or',` data-id="${esc(id)}"`)}`}};
const aller=(v,a=null,o='suivi')=>{Object.assign(V,{v,a,o});if(v!='fiche')V.q='';if(v=='planning'&&!a)V.a=auj();try{history.pushState({v,a:V.a,o},'')}catch{}if(v=='fiche')ouvrirFiche(a);else rendre();scrollTo(0,0);if(v=='reglages')chargerReglages()};
addEventListener('popstate',e=>{if(moi&&e.state?.v){if($('dlg').open)$('dlg').close();Object.assign(V,e.state);if(V.v=='fiche')ouvrirFiche(V.a);else rendre();if(V.v=='reglages')chargerReglages()}});
// Ce que chaque bouton demande comme droit
const DROIT={ncons:'consultations',mcons:'consultations',nex:'examens',mex:'examens',ngyn:'gyn',mgyn:'gyn',gynf:'gyn',ngr:'grossesses',mgr:'grossesses',ncpn:'grossesses',mcpn:'grossesses',fin:'grossesses',nnn:'nn',mnn:'nn',vac:'vac',vat:'vatm',vatautre:'vatm'};
const b=(a,t,c='',x='')=>{const non=DROIT[a]&&!peut(DROIT[a]);return non&&a!='vac'&&a!='vat'?'':`<button type="button" class="${c}" data-a="${a}"${x}${non?' disabled':''}>${t}</button>`};
const ligP=p=>`<button type="button" class="li" data-a="fiche" data-id="${esc(p.id)}"><div><strong>${esc(nomDe(p))}</strong><br><small>${esc(age(p))}${p.tel?' · '+esc(p.tel):''}</small></div><span class="num">${esc(p.id)}</span></button>`;
const ligR=(r,jr)=>{const p=P(r.pid);return`<div class="li"><span class="h">${esc(r.heure)}</span><div><strong>${esc(nomDe(p))}</strong><br><small>${jr?esc(fr(r.date))+' · ':''}${esc(r.motif)}${ESP[V.v]?'':' · '+esc(r.service)}</small></div><div class="act">${r.statut=='Prévu'?(r.date<=auj()?b('venu','Venu','or',` data-id="${esc(r.id)}"`)+b('absent','Absent','',` data-id="${esc(r.id)}"`):p?rappel(p,r):''):`<span class="${r.statut=='Absent'?'tard':'ok'}" style="align-self:center">${esc(r.statut)}</span>`}${V.v=='fiche'?'':b('fiche','Fiche','',` data-id="${esc(r.pid)}"`)}${b('rdvmod','Modifier','nu',` data-id="${esc(r.id)}"`)}</div></div>`};
const tri=(a,b)=>(a.date+a.heure)<(b.date+b.heure)?-1:1;
const bandeau=()=>moi.admin&&db.patients.length&&Date.now()-(db.sauvegarde||0)>7*864e5?`<div class="info"><span><strong>Pensez à sauvegarder.</strong> Gardez une copie chiffrée hors du serveur, chaque semaine.</span>${b('exporter','Sauvegarder','or')}</div>`:'';
const resultats=()=>{const r=chercher(V.q).sort((a,b)=>plat(a.nom+a.prenom)<plat(b.nom+b.prenom)?-1:1);return r.length?`<div class="liste">${r.slice(0,100).map(ligP).join('')}</div>${r.length>100?'<p class="vide">Seuls les 100 premiers sont affichés. Précisez la recherche.</p>':''}`:`<p class="vide">${V.q?'Aucun patient trouvé.':'Aucun patient pour le moment. Créez la première fiche.'}</p>`};
const champQ=`<input type="search" id="q" aria-label="Chercher un patient" placeholder="Nom, numéro ou téléphone" autocomplete="off">`;
const entree=(p,o,t1,t2='',tard)=>`<div class="li"><div><strong>${esc(nomDe(p))}</strong> <small class="num">${esc(p.id)}</small><br><small>${esc(t1)}</small></div><span class="${tard?'tard':'g'}">${esc(t2)}</span>${b('fiche','Ouvrir','',` data-id="${esc(p.id)}" data-o="${o}"`)}</div>`;
const liste=(a,vide)=>a.length?`<div class="liste">${a.slice(0,100).join('')}</div>${a.length>100?`<p class="vide">Et ${a.length-100} autres, à retrouver dans Patients.</p>`:''}`:`<p class="vide">${vide}</p>`;
const quand=d=>{const j=ecart(d,auj());return j>7?`en retard de ${j} j`:j>0?`depuis ${j} j`:j?'le '+fr(d):'aujourd’hui'};
const espace=(titre,corps)=>{const a=db.rdv.filter(x=>x.service==titre&&x.date>=auj()&&x.date<=plus(auj(),7)).sort(tri);
 return`<div class="barre"><h1>${titre}</h1><div class="act">${b('npat',titre=='Généraliste'?'Nouveau patient':'Nouvelle fiche','or')}${b('nrdv','Nouveau rendez-vous')}</div></div>${corps}<h2>Rendez-vous des 7 prochains jours</h2>${liste(a.map(x=>ligR(x,1)),'Aucun rendez-vous prévu.')}`};
const parDate=a=>a.sort((x,y)=>x.d<y.d?-1:1).map(x=>x.h);
const E={
 maternite(){const on=[['gr','Grossesses'],['bb','Bébés'],['ve','Vaccins enfants'],['vm','Vaccins mamans']];if(!on.some(x=>x[0]==V.o))V.o='gr';const t=auj(),ps=db.patients;
  const en=ps.filter(p=>p.naissance&&moisDe(p.naissance)<60);
  const c={gr:()=>liste(parDate(ps.filter(grossesse).map(p=>{const g=grossesse(p),e=etatCpn(g),d=e.date||plus(g.ddr,280);return{d,h:entree(p,'grossesse',`${sa(g.ddr,t)} · terme prévu le ${fr(plus(g.ddr,280))}`,e.date?'Visite : '+quand(d):'8 visites faites',e.date&&ecart(d,t)>7)}})),'Aucune grossesse en cours. Créez la fiche de la maman, puis déclarez la grossesse.'),
   bb:()=>liste(en.filter(p=>moisDe(p.naissance)<24).sort((x,y)=>x.naissance<y.naissance?1:-1).map(p=>{const n=nnSuivant(p),w=rec(p.nn).find(x=>x.poids);return entree(p,'enfant',age(p)+(w?' · '+w.poids+' kg':'')+(P(p.mere)?' · mère : '+nomDe(P(p.mere)):''),n?'Visite : '+quand(n.date):'',n&&ecart(n.date,t)>7)}),'Aucun bébé suivi pour le moment.'),
   ve:()=>liste(parDate(en.filter(p=>!p.approx).map(p=>{const g=lireVaccins(db.vaccins).map(x=>({nom:x.nom,d:x.date(p.naissance),r:x.liste.filter(v=>!p.vac[v])})).filter(x=>x.r.length).sort((x,y)=>x.d<y.d?-1:1)[0];return g&&{d:g.d,h:entree(p,'enfant',`${age(p)} · ${g.nom} : ${g.r.join(', ')}`,quand(g.d),ecart(g.d,t)>7)}}).filter(Boolean)),'Tous les vaccins sont à jour.'),
   vm:()=>liste(parDate(ps.filter(p=>p.grossesses.length||Object.keys(p.vatm).length||ps.some(x=>x.mere==p.id)).map(p=>{const v=vatSuivant(p),n=VAT.filter(x=>p.vatm[x[0]]).length;return{d:v?.date||'9999',h:entree(p,'grossesse',`${n} dose${n>1?'s':''} sur 5`,v?`${v.nom} : ${quand(v.date)}`:'Complet',v&&n&&ecart(v.date,t)>7)}})),'Aucune maman suivie pour le moment.')};
  return espace('Maternité',`<div class="onglets" role="tablist">${on.map(x=>`<button type="button" role="tab" aria-selected="${x[0]==V.o}" data-a="onglet" data-id="${x[0]}">${x[1]}</button>`).join('')}</div><div style="margin-top:14px">${c[V.o]()}</div>`)},
 gyneco(){const der=p=>rec(p.gyn)[0]?.date||'';const l=relances().filter(x=>x.o=='gyn');
  return espace('Gynéco',(l.length?`<h2>À rappeler</h2>${liste(l.map(x=>entree(x.p,'gyn',x.q,quand(x.d),ecart(x.d,auj())>7)))}`:'')+`<h2>Patientes suivies</h2>${liste(db.patients.filter(aGyn).sort((x,y)=>der(x)<der(y)?1:-1).map(p=>entree(p,'gyn',age(p)+(p.gynF.contra?' · contraception : '+p.gynF.contra.toLowerCase():''),der(p)?'vue le '+fr(der(p)):'')),'Aucune patiente suivie en gynéco pour le moment.')}`)},
 general(){const der=p=>rec(p.consultations)[0]?.date;return espace('Généraliste',`<h2>Derniers patients vus</h2>${liste(db.patients.filter(p=>p.consultations.length).sort((x,y)=>der(x)<der(y)?1:-1).map(p=>entree(p,'suivi',age(p)+' · '+rec(p.consultations)[0].motif,'vu le '+fr(der(p)))),'Aucune consultation pour le moment.')}`)},
 jour(){const t=auj(),r=db.rdv.filter(x=>x.date==t).sort(tri),l=relances();
  return`<div class="barre"><h1>Aujourd’hui</h1><div class="act">${b('npat','Nouveau patient','or')}${b('nrdv','Nouveau rendez-vous')}</div></div><div class="act mob">${b('nav','Tous les patients','',' data-id="patients"')}${b('nav','Réglages','',' data-id="reglages"')}</div><p class="g">${esc(jour(t))}</p>${champQ}<div id="res"></div>
  <h2>Rendez-vous du jour</h2>${r.length?`<div class="liste">${r.map(x=>ligR(x)).join('')}</div>`:'<p class="vide">Aucun rendez-vous aujourd’hui.</p>'}
  <h2>À suivre</h2>${l.length?`<div class="liste">${l.slice(0,50).map(x=>{const j=ecart(x.d,t);return`<div class="li"><div><strong>${esc(nomDe(x.p))}</strong><br><small>${esc(x.q)}</small></div><span class="${j>7&&!x.ex?'tard':'g'}">${x.ex?(j?'depuis '+j+' j':'aujourd’hui'):j>7?'en retard de '+j+' j':j>0?'depuis '+j+' j':j?'dans '+-j+' j':'aujourd’hui'}</span><div class="act">${x.ex?'':rappel(x.p)}${b('fiche','Ouvrir','',` data-id="${esc(x.p.id)}" data-o="${x.o}"`)}</div></div>`}).join('')}</div>${l.length>50?`<p class="vide">Et ${l.length-50} autres.</p>`:''}`:'<p class="vide">Rien à relancer. Tout est à jour.</p>'}`},
 patients(){return`<div class="barre"><h1>Patients</h1>${b('npat','Nouveau patient','or')}</div>${champQ}<p class="g" style="margin:10px 0">${db.patients.length} fiche${db.patients.length>1?'s':''}</p><div id="res">${resultats()}</div>`},
 planning(){const d=dt(V.a),l=plus(V.a,-((d.getDay()+6)%7)),r=db.rdv.filter(x=>x.date==V.a&&(!V.f||x.service==V.f)).sort(tri);
  return`<div class="barre"><h1>Planning</h1>${b('nrdv','Nouveau rendez-vous','or')}</div><div class="onglets" style="margin:0 0 16px">${['',...SERV].map(x=>`<button type="button" data-a="filtre" data-id="${x}" aria-selected="${(V.f||'')==x}">${x||'Tous'}</button>`).join('')}</div><div class="barre">${b('jr','‹ Avant','',` data-id="${plus(V.a,-7)}"`)}${b('jr','Aujourd’hui','nu',` data-id="${auj()}"`)}${b('jr','Après ›','',` data-id="${plus(V.a,7)}"`)}</div>
  <div class="sem">${[0,1,2,3,4,5,6].map(i=>{const j=plus(l,i),n=db.rdv.filter(x=>x.date==j&&(!V.f||x.service==V.f)).length;return`<button type="button" data-a="jr" data-id="${j}" class="${j==auj()?'auj':''}" aria-pressed="${j==V.a}" aria-label="${esc(jour(j))}, ${n} rendez-vous"><span>${dt(j).toLocaleDateString('fr-FR',{weekday:'short'}).replace('.','')}</span><strong>${dt(j).getDate()}</strong><i>${n?n+' rdv':''}</i></button>`}).join('')}</div>
  <h2>${esc(jour(V.a))}</h2>${r.length?`<div class="liste">${r.map(x=>ligR(x)).join('')}</div>`:'<p class="vide">Aucun rendez-vous ce jour-là.</p>'}`},
 reglages(){return`<h1>Réglages</h1><h2>Mon compte</h2><p>${esc(moi.nom)} · ${esc(ROLE[moi.role])}${moi.admin?' · administrateur':''}</p><div class="act">${b('mdp','Changer mon mot de passe')}${b('sortir','Se déconnecter','or')}</div>
  ${moi.admin?`<div class="barre" style="margin-top:34px"><h2 style="margin:0">Équipe</h2>${b('nuser','Ajouter une personne','or')}</div><div id="equipe"><p class="vide">Chargement…</p></div>
  <h2>Clinique</h2><p>${esc(db.clinique)}</p>${b('renommer','Changer le nom')}
  <h2>Sauvegarde</h2><p>Le serveur garde une copie par jour pendant 14 jours. Téléchargez aussi une copie chiffrée chaque semaine, et rangez-la ailleurs.</p>${b('exporter','Télécharger une sauvegarde')}
  <h2>Calendrier des vaccins</h2><p>Une ligne par âge. À faire valider par la clinique selon le calendrier national en vigueur.</p><textarea id="vx" aria-label="Calendrier des vaccins" rows="8">${esc(db.vaccins)}</textarea><div class="act" style="margin-top:8px">${b('vacsave','Enregistrer le calendrier')}</div>
  <h2>Journal</h2><p>Qui a ouvert ou modifié quoi. Tapez un numéro de patient pour filtrer.</p><input type="search" id="jq" aria-label="Numéro de patient" placeholder="P-2027-0001"><div id="journal"></div>`:''}`},
 fiche(){const p=P(V.a);if(!p)return'<p class="vide">Cette fiche n’existe plus.</p>';if(!p.plein)return'<p class="vide">Ouverture de la fiche…</p>';
  const enfant=p.naissance&&moisDe(p.naissance)<60||p.nn.length||Object.keys(p.vac).length,gr=p.grossesses.length||p.sexe=='F'&&(!p.naissance||moisDe(p.naissance)>=120);
  const on=!soignant()?[['rdv','Rendez-vous'],['infos','Informations']]:[['suivi','Généraliste'],['examens','Examens'],(femme(p)||aGyn(p))&&['gyn','Gynéco'],gr&&['grossesse','Maternité'],enfant&&['enfant','Enfant et vaccins'],['rdv','Rendez-vous'],['infos','Informations']].filter(Boolean);
  if(!on.some(x=>x[0]==V.o))V.o=on[0][0];if(enfant&&V.o=='suivi'&&!p.consultations.length&&!V.choisi)V.o='enfant';
  return`${b('retour','‹ Retour','nu')}<div class="barre"><div><h1>${esc(nomDe(p))}</h1><span class="num"><strong>${esc(p.id)}</strong></span> <span class="g">· ${esc(age(p))} · ${p.sexe=='M'?'Masculin':'Féminin'}${p.sang?' · '+esc(p.sang):''}</span></div><div class="act">${b('prdv','Rendez-vous','or')}${p.tel?`<a class="btn" href="tel:${esc(p.tel.replace(/[^\d+]/g,''))}">${esc(p.tel)}</a>`:''}${b('pmod','Modifier')}</div></div>
  ${p.allergies?`<div class="alerte">Allergies : ${esc(p.allergies)}</div>`:''}
  <div class="onglets" role="tablist">${on.map(x=>`<button type="button" role="tab" aria-selected="${x[0]==V.o}" data-a="onglet" data-id="${x[0]}">${x[1]}</button>`).join('')}</div>${O[V.o](p)}`}
};
const det=x=>{const t=x.filter(y=>y[1]);return t.length?`<dl>${t.map(y=>`<dt>${y[0]}</dt><dd>${esc(y[1])}${y[2]||''}</dd>`).join('')}</dl>`:''};
const carte=(l,titre,x,a)=>`<div class="carte"><header><h3>${titre}</h3>${b(a,'Modifier','nu',` data-id="${esc(l.id)}"`)}</header>${det([...x,['Saisi par',l.par]])}</div>`;
const rec=a=>[...a].sort((x,y)=>x.date<y.date?1:-1);
const gynDet=c=>[['Dernières règles',fr(c.ddr)],['Tension',c.ta],['Température',c.temp,' °C'],['Poids',c.poids,' kg'],['Examen clinique',c.exam],['Diagnostic',c.diag],['Traitement',c.trait],['Soignant',c.soignant]];
const gynInfos=f=>det([['Premières règles',f.menarche,' ans'],['Cycle',f.cycle],['Grossesses',f.gest],['Accouchements',f.par],['Contraception',f.contra],['À renouveler le',fr(f.contraDate)],['Dépistage du col',[fr(f.dep),f.depRes].filter(Boolean).join(' · ')],['Prochain dépistage',fr(f.depProch)],['Antécédents',f.ant]]);
const O={
 gyn:p=>`<div class="barre" style="margin-top:20px"><h2 style="margin:0">Fiche gynécologique</h2>${b('gynf',aGyn(p)?'Modifier la fiche':'Remplir la fiche')}</div>${gynInfos(p.gynF)||'<p class="vide">Cycle, contraception, dépistage : rien de noté pour le moment.</p>'}<div class="barre" style="margin-top:30px"><h2 style="margin:0">Consultations gynéco</h2>${b('ngyn','Ajouter une consultation','or')}</div>${rec(p.gyn).map(c=>carte(c,`${fr(c.date)} · ${esc(c.motif)}`,gynDet(c),'mgyn')).join('')||'<p class="vide">Aucune consultation gynéco pour le moment.</p>'}`,
 suivi:p=>`<div class="barre" style="margin-top:20px"><h2 style="margin:0">Consultations générales</h2>${b('ncons','Ajouter une consultation','or')}</div>${rec(p.consultations).map(c=>carte(c,`${fr(c.date)} · ${esc(c.motif)}`,[['Tension',c.ta],['Température',c.temp,' °C'],['Poids',c.poids,' kg'],['Taille',c.taille,' cm'],['Diagnostic',c.diag],['Traitement',c.trait],['Soignant',c.soignant]],'mcons')).join('')||'<p class="vide">Aucune consultation pour le moment.</p>'}`,
 examens:p=>`<div class="barre" style="margin-top:20px"><h2 style="margin:0">Examens</h2>${b('nex','Ajouter un examen','or')}</div>${rec(p.examens).map(c=>carte(c,esc(c.nom),[['Demandé le',fr(c.date)],['État',c.statut],['Résultat',c.resultat]],'mex')).join('')||'<p class="vide">Aucun examen pour le moment.</p>'}`,
 grossesse:p=>{const g=grossesse(p),a=p.grossesses.filter(x=>x.fin);let h='';
  if(g){const e=etatCpn(g),t=ecart(g.ddr,auj());h=`<div class="barre" style="margin-top:20px"><h2 style="margin:0">${sa(g.ddr,auj())}</h2><div class="act">${b('ncpn','Ajouter une visite','or')}${b('fin','Accouchement')}${b('mgr','Modifier','nu')}</div></div>
   ${t>=287?'<div class="alerte">Terme dépassé (41 semaines ou plus)</div>':''}
   ${det([['Terme prévu',fr(plus(g.ddr,280))],['Prochaine visite',e.date?fr(e.date)+(e.date<auj()?' (en retard)':''):'Les 8 visites sont faites'],['À savoir',g.notes]])}
   <div class="etapes" aria-label="Visites prénatales">${CPN.map((s,i)=>`<div class="${e.faits[i]?'f':i==e.i?'p':''}">${s} SA<br>${e.faits[i]?'faite':i==e.i?'à faire':i<e.i?'non faite':''}</div>`).join('')}</div>
   ${rec(g.cpn).map(c=>carte(c,`${fr(c.date)} · ${sa(g.ddr,c.date)}`,cpnDet(c),'mcpn')).join('')||'<p class="vide">Aucune visite prénatale pour le moment.</p>'}`}
  else h=`<div class="barre" style="margin-top:20px"><p class="vide" style="margin:0">Pas de grossesse en cours.</p>${b('ngr','Déclarer une grossesse','or')}</div>`;
  const bb=db.patients.filter(x=>x.mere==p.id);
  const vs=vatSuivant(p);h+=`<h2>Vaccins de la maman</h2><p class="g">Antitétanique, 5 doses. ${vs?`Prochaine dose : ${vs.nom}, à partir du ${fr(vs.date)}.`:'Les 5 doses sont faites.'}</p><div class="vac">${VAT.map(([n])=>{const f=p.vatm[n];return f||n==vs?.nom?b('vat',n+(f?' · fait le '+fr(f.date):' · à noter'),f?'f':'',` data-id="${n}"`):''}).join('')}${Object.keys(p.vatm).filter(n=>!VAT.some(v=>v[0]==n)).map(n=>b('vat',esc(n)+' · fait le '+fr(p.vatm[n].date),'f',` data-id="${esc(n)}"`)).join('')}${b('vatautre','Autre vaccin')}</div>`;
  return h+(a.length?`<h2>Grossesses précédentes</h2>${a.map(x=>`<div class="carte"><strong>${fr(x.fin)}</strong> · ${esc(x.issue)}${x.mode?' · '+esc(x.mode):''} · ${x.cpn.length} visite${x.cpn.length>1?'s':''}${x.finNotes?`<br>${esc(x.finNotes)}`:''}${rec(x.cpn).length?`<details><summary>Voir les visites</summary>${rec(x.cpn).map(c=>`<h3 style="margin:12px 0 6px">${fr(c.date)}</h3>${det(cpnDet(c))}`).join('')}</details>`:''}</div>`).join('')}`:'')+(bb.length?`<h2>Ses enfants</h2><div class="liste">${bb.map(ligP).join('')}</div>`:'')},
 enfant:p=>{const n=nnSuivant(p),v=lireVaccins(db.vaccins),t=auj(),m=p.mere&&P(p.mere),prevus=new Set(v.flatMap(g=>g.liste)),autres=Object.keys(p.vac).filter(x=>!prevus.has(x));
  return`<div class="barre" style="margin-top:20px"><h2 style="margin:0">Croissance et visites</h2>${b('nnn','Ajouter une visite','or')}</div>${m?`<p>Mère : ${b('fiche',esc(nomDe(m)),'nu',` data-id="${esc(m.id)}" data-o="grossesse"`)}</p>`:''}${n?`<p><strong>Prochaine visite : ${n.nom.toLowerCase()}</strong>, vers le ${fr(n.date)}</p>`:''}${courbe(p)}
  ${rec(p.nn).map(c=>carte(c,`${fr(c.date)} · ${esc(c.etape)}`,[['Poids',c.poids,' kg'],['Taille',c.taille,' cm'],['Périmètre crânien',c.pc,' cm'],['Température',c.temp,' °C'],['Alimentation',c.alim],['Cordon',c.cordon],['Signes de danger',c.danger],['Observations',c.notes]],'mnn')).join('')||'<p class="vide">Aucune visite pour le moment.</p>'}
  <h2>Vaccins</h2><p class="g">Touchez un vaccin pour le noter comme fait.</p>${v.map(g=>{const d=p.naissance&&g.date(p.naissance);return`<div class="carte"><header><h3>${esc(g.nom)}</h3><small>${d?'prévu le '+fr(d):''}</small></header><div class="vac">${g.liste.map(x=>{const f=p.vac[x],r=!f&&d&&d<plus(t,-7);return b('vac',esc(x)+(f?' · fait le '+fr(f.date):r?' · en retard':''),f?'f':r?'r':'',` data-id="${esc(x)}"`)}).join('')}</div></div>`}).join('')}${autres.length?`<div class="carte"><header><h3>Autres vaccins faits</h3></header><div class="vac">${autres.map(x=>b('vac',esc(x)+' · fait le '+fr(p.vac[x].date),'f',` data-id="${esc(x)}"`)).join('')}</div></div>`:''}`},
 rdv:p=>{const r=db.rdv.filter(x=>x.pid==p.id).sort(tri).reverse();return`<h2>Rendez-vous</h2>${r.length?`<div class="liste">${r.map(x=>ligR(x,1)).join('')}</div>`:'<p class="vide">Aucun rendez-vous.</p>'}`},
 infos:p=>`<h2>Informations</h2>${infos(p)||'<p class="vide">Aucune information complémentaire.</p>'}<div class="act" style="margin-top:20px">${b('carte','Imprimer la carte patient')}${soignant()?b('imprimer','Imprimer la fiche'):''}</div>`
};
const cpnDet=c=>[['Tension',c.ta],['Poids',c.poids,' kg'],['Hauteur utérine',c.hu,' cm'],['Cœur du bébé',c.bcf,' bpm'],['Mouvements',c.mvt],['Albumine',c.alb],['Œdèmes',c.oed],['TPI paludisme',c.tpi],['Fer, acide folique',c.fer],['Signes de danger',c.danger],['Observations',c.notes]];
const infos=p=>det([['Naissance',p.naissance&&!p.approx?fr(p.naissance):p.approx?age(p):''],['Téléphone',p.tel],['Adresse',p.adresse],['Groupe sanguin',p.sang],['Allergies',p.allergies],['Antécédents',p.antecedents],['À prévenir',[p.urgNom,p.urgTel].filter(Boolean).join(' · ')],['Mère',p.mere&&P(p.mere)?etiq(P(p.mere)):''],['Fiche créée le',fr(p.cree)]]);
const courbe=p=>{if(!p.naissance)return'';const pts=[...p.nn,...p.consultations].map(c=>({j:ecart(p.naissance,c.date),w:parseFloat(String(c.poids||'').replace(',','.')),d:c.date})).filter(x=>x.w>0&&x.j>=0).sort((a,b)=>a.j-b.j);if(pts.length<2)return'';
 const L=Math.min(1000,Math.max(300,$('main').clientWidth-40)),H=190,mi=Math.min(...pts.map(x=>x.w)),ma=Math.max(...pts.map(x=>x.w)),a=pts[0].j,z=pts.at(-1).j,X=j=>20+(L-60)*(j-a)/(z-a||1),Y=w=>H-40-(H-75)*(w-mi)/(ma-mi||1);let dx=-99;
 return`<h3 style="margin-top:14px">Poids (kg)</h3><svg class="c" viewBox="0 0 ${L} ${H}" role="img" aria-label="Poids : ${pts.map(x=>x.w+' kg le '+fr(x.d)).join(', ')}"><path d="M0 ${H-24}H${L}" stroke="#dedede"/><polyline points="${pts.map(x=>X(x.j)+','+Y(x.w)).join(' ')}" fill="none" stroke="#B08D2E" stroke-width="3"/>${pts.map((x,i)=>{const s=X(x.j)-dx>50;if(s)dx=X(x.j);return`<circle cx="${X(x.j)}" cy="${Y(x.w)}" r="5" fill="#111"/>${s?`<text x="${X(x.j)}" y="${Y(x.w)-12}" text-anchor="middle" style="fill:#111;font-weight:700">${String(x.w).replace('.',',')}</text><text x="${X(x.j)}" y="${H-6}" text-anchor="middle">${x.j<60?x.j+' j':Math.floor(x.j/30.4)+' mois'}</text>`:''}`}).join('')}</svg>`};

const IC={jour:'<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',patients:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/>',planning:'<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>',maternite:'<circle cx="10" cy="5" r="3"/><path d="M8 9c-2 4-2 7 0 12M11 9c5 1 7 9-1 9"/>',gyneco:'<circle cx="12" cy="8" r="5"/><path d="M12 13v8M8 17h8"/>',general:'<path d="M6 3v6a4 4 0 0 0 8 0V3M10 13v3a4 4 0 0 0 8 0v-3"/><circle cx="18" cy="11" r="2"/>',reglages:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'};
const rendre=()=>{const act=V.v=='fiche'?'patients':V.v,foc=document.activeElement?.id=='q'&&$('q').selectionStart;$('nav').className=soignant()?'':'acc';
 $('nav').innerHTML=`<b>${esc(db.clinique)}</b>${[['jour','Aujourd’hui'],['maternite','Maternité'],['gyneco','Gynéco'],['general','Généraliste'],['planning','Planning'],['patients','Patients'],['reglages','Réglages']].filter(x=>soignant()||!ESP[x[0]]).map(x=>`<button type="button" data-a="nav" data-id="${x[0]}"${x[0]==act?' aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${IC[x[0]]}</svg>${x[1]}</button>`).join('')}<small>Conçu par LUMINA CRÉATIVE</small>`;
 $('main').innerHTML=bandeau()+E[V.v]();if($('q'))$('q').value=V.q,V.q&&V.v=='jour'&&($('res').innerHTML=resultats());if(foc!==false&&$('q')){$('q').focus();$('q').setSelectionRange(foc,foc)}};
let tj;$('main').addEventListener('input',e=>{if(e.target.id=='q'){V.q=e.target.value.trim();$('res').innerHTML=V.v=='jour'&&!V.q?'':resultats()}if(e.target.id=='jq'){clearTimeout(tj);tj=setTimeout(journal,300)}});

/* ---------- Actions ---------- */
const pointer=(i,s)=>{const r=db.rdv.find(r=>r.id==i);if(r)direct(envoyer({rdv:{id:i,ops:[{p:['statut'],o:r.statut,n:s}]}},'Noté : '+s.toLowerCase()))};
const reglage=async(o,m)=>{try{await api('POST','/api/reglages',o);Object.assign(db,o);rendre();chargerReglages();toast(m);return{}}catch(e){return e.message}};
let equipe=[];const chargerReglages=async()=>{if(!moi.admin)return;try{equipe=await api('GET','/api/equipe');if($('equipe'))$('equipe').innerHTML=`<div class="liste">${equipe.map(u=>`<div class="li"><div><strong>${esc(u.nom)}</strong><br><small>${esc(u.login)} · ${esc(ROLE[u.role])}${u.admin?' · administrateur':''}</small></div>${u.actif?u.provisoire?'<span class="g">mot de passe provisoire</span>':'':'<span class="tard">désactivé</span>'}${b('muser','Modifier','',` data-id="${u.id}"`)}</div>`).join('')}</div>`;await journal()}catch(e){if($('equipe'))$('equipe').innerHTML=`<p class="vide">${esc(e.message)}</p>`}};
const journal=async()=>{const q=$('jq')?.value.trim()||'';try{const l=await api('GET','/api/journal?id='+encodeURIComponent(q));if(($('jq')?.value.trim()||'')==q&&$('journal'))$('journal').innerHTML=l.length?`<div class="liste">${l.map(x=>`<div class="li"><div><strong>${esc(x.action)}</strong>${x.cible?' · '+esc(x.cible):''}<br><small>${esc([x.nom,x.detail].filter(Boolean).join(' · '))}</small></div><span class="g">${new Date(x.quand).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span></div>`).join('')}</div>`:'<p class="vide">Rien pour cette recherche.</p>'}catch{}};
const compte=u=>{const R=Object.values(ROLE);ouvrirForm({titre:u?'Modifier '+u.nom:'Ajouter une personne',intro:u?'Laissez le mot de passe vide pour ne pas le changer.':'Donnez-lui l’identifiant et le mot de passe provisoire. Elle choisira le sien à la première connexion.',val:u?{...u,role:ROLE[u.role],admin:u.admin?'Oui':'Non',actif:u.actif?'Actif':'Désactivé'}:{role:R[0],admin:'Non',actif:'Actif'},
 champs:[{k:'nom',l:'Nom complet',req:1},{k:'login',l:'Identifiant (sans accent)',req:1,d:1},{k:'role',l:'Rôle',o:R,d:1},{k:'admin',l:'Administrateur (équipe, sauvegardes)',o:['Non','Oui'],d:1},{k:'actif',l:'Compte',o:['Actif','Désactivé'],d:1},{k:'mdp',l:'Mot de passe provisoire (10 caractères ou plus)',t:'password',req:!u}],
 ok:async o=>{try{await api('POST','/api/equipe',{id:u?.id,nom:o.nom,login:o.login,role:Object.keys(ROLE).find(k=>ROLE[k]==o.role),admin:o.admin=='Oui',actif:o.actif=='Actif',mdp:o.mdp||undefined});toast('Compte enregistré');chargerReglages()}catch(e){return e.message}}})};
const imprimer=h=>{$('print').innerHTML=h;window.print()};
const A={
 nav:i=>aller(i),jr:i=>aller('planning',i),fiche:(i,x)=>{V.choisi=!!x.o;aller('fiche',i,x.o||'suivi')},retour:()=>{V.v=='fiche'&&history.state?.v=='fiche'&&history.length>1?history.back():aller('patients')},
 onglet:i=>{V.o=i;V.choisi=1;try{history.replaceState({v:V.v,a:V.a,o:i},'')}catch{}rendre()},
 npat:()=>F.patient(),pmod:()=>F.patient(P(V.a)),nrdv:()=>F.rdv(),prdv:()=>F.rdv(null,V.a,{grossesse:'Visite prénatale',enfant:'Visite du nouveau-né'}[V.o]||'Consultation',{grossesse:'Maternité',enfant:'Maternité',gyn:'Gynéco'}[V.o]),
 filtre:i=>{V.f=i;rendre()},ngyn:()=>F.gyn(P(V.a)),mgyn:i=>F.gyn(P(V.a),P(V.a).gyn.find(x=>x.id==i)),gynf:()=>F.gynF(P(V.a)),vat:i=>F.vat(P(V.a),i),
 vatautre:()=>{const p=P(V.a);ouvrirForm({titre:'Autre vaccin',val:{date:auj()},champs:[{k:'n',l:'Vaccin',req:1,dl:['Hépatite B','HPV','Grippe','Covid-19']},{...date,l:'Fait le'},{k:'lot',l:'N° de lot',d:1}],ok:o=>{if(futur(o.date))return futur(o.date);if(p.vatm[o.n])return'Ce vaccin est déjà noté. Précisez la dose, par exemple « Hépatite B 2 ».';return modif(p.id,n=>{n.vatm[o.n]={date:o.date,lot:o.lot}},'Vaccin enregistré')}})},
 rdvmod:i=>F.rdv(db.rdv.find(r=>r.id==i)),venu:i=>pointer(i,'Venu'),absent:i=>pointer(i,'Absent'),
 ncons:()=>F.consultations(P(V.a)),mcons:i=>F.consultations(P(V.a),P(V.a).consultations.find(x=>x.id==i)),nex:()=>F.examens(P(V.a)),mex:i=>F.examens(P(V.a),P(V.a).examens.find(x=>x.id==i)),
 ngr:()=>F.grossesse(P(V.a)),mgr:()=>F.grossesse(P(V.a),grossesse(P(V.a))),ncpn:()=>F.cpn(P(V.a),grossesse(P(V.a))),mcpn:i=>{const g=grossesse(P(V.a));F.cpn(P(V.a),g,g.cpn.find(x=>x.id==i))},fin:()=>F.fin(P(V.a),grossesse(P(V.a))),
 nnn:()=>F.nn(P(V.a)),mnn:i=>F.nn(P(V.a),P(V.a).nn.find(x=>x.id==i)),vac:i=>F.vac(P(V.a),i),
 vacsave:()=>{const t=$('vx').value,n=t.split('\n').filter(x=>x.trim()).length;if(lireVaccins(t).length!=n)return avis('Calendrier à vérifier','Chaque ligne doit ressembler à « 2 mois : Penta 1, VPO 1 » (jours, semaines, mois ou ans) ou commencer par « Naissance : ».');direct(reglage({vaccins:t},'Calendrier enregistré'))},
 renommer:()=>ouvrirForm({titre:'Nom de la clinique',val:{n:db.clinique},champs:[{k:'n',l:'Nom',req:1}],ok:o=>reglage({clinique:o.n},'Nom changé')}),
 mdp:()=>ouvrirForm({titre:'Changer mon mot de passe',champs:[{k:'m0',l:'Mot de passe actuel',t:'password',req:1},...champsMdp],ok:async o=>{const m=verifMdp(o);if(m)return m;try{await api('POST','/api/motdepasse',{ancien:o.m0,nouveau:o.m1});toast('Mot de passe changé')}catch(e){return e.message}}}),
 sortir:async()=>{try{await api('POST','/api/deconnexion',{})}catch(e){if(e.code!=401)return avis('Déconnexion impossible',e.message)}location.reload()},
 nuser:()=>compte(),muser:i=>compte(equipe.find(u=>u.id==i)),
 exporter:()=>ouvrirForm({titre:'Télécharger une sauvegarde',intro:'Choisissez une phrase secrète et notez-la à part. Sans elle, la sauvegarde ne pourra jamais être rouverte.',bouton:'Télécharger',champs:[{k:'m1',l:'Phrase secrète (12 caractères ou plus)',t:'password',req:1},{k:'m2',l:'Répétez la phrase',t:'password',req:1}],ok:async o=>{if(o.m1!=o.m2)return'Les deux phrases sont différentes.';
  try{const f=await api('POST','/api/sauvegarde',{phrase:o.m1},true),u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=`ma-clinique-${auj()}.sauvegarde`;a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4);db.sauvegarde=Date.now();rendre();if(V.v=='reglages')chargerReglages()}catch(e){return e.message}}}),
 carte:()=>{const p=P(V.a);imprimer(`<div class="pc">${esc(db.clinique)}<strong>${esc(p.id)}</strong>${esc(nomDe(p))}<br><small>Présentez cette carte à chaque visite.</small></div>`)},
 imprimer:()=>{const p=P(V.a),s=(t,a,f)=>a.length?`<h2>${t}</h2>${rec(a).map(f).join('')}`:'',k=(t,x)=>`<div class="carte"><strong>${t}</strong>${det(x)}</div>`;
  imprimer(`<p>${esc(db.clinique)} · imprimé le ${fr(auj())}</p><h1>${esc(nomDe(p))} · ${esc(p.id)}</h1><h2>Informations</h2>${infos(p)}${s('Consultations',p.consultations,c=>k(`${fr(c.date)} · ${esc(c.motif)}`,[['Tension',c.ta],['Température',c.temp],['Poids',c.poids],['Diagnostic',c.diag],['Traitement',c.trait],['Soignant',c.soignant]]))}${s('Examens',p.examens,c=>k(`${fr(c.date)} · ${esc(c.nom)}`,[['État',c.statut],['Résultat',c.resultat]]))}${aGyn(p)?`<h2>Gynéco</h2>${gynInfos(p.gynF)}${rec(p.gyn).map(c=>k(`${fr(c.date)} · ${esc(c.motif)}`,gynDet(c))).join('')}`:''}${Object.keys(p.vatm).length?`<h2>Vaccins de la maman</h2>${det(Object.entries(p.vatm).map(([n,v])=>[esc(n),fr(v.date)+(v.lot?' · lot '+v.lot:'')]))}`:''}${p.grossesses.map(g=>`<h2>Grossesse · terme prévu le ${fr(plus(g.ddr,280))}</h2>${rec(g.cpn).map(c=>k(`${fr(c.date)} · ${sa(g.ddr,c.date)}`,cpnDet(c))).join('')}`).join('')}${s('Visites de l’enfant',p.nn,c=>k(`${fr(c.date)} · ${esc(c.etape)}`,[['Poids',c.poids],['Taille',c.taille],['Température',c.temp],['Alimentation',c.alim],['Signes de danger',c.danger],['Observations',c.notes]]))}${Object.keys(p.vac).length?`<h2>Vaccins</h2>${det(Object.entries(p.vac).map(([n,v])=>[esc(n),fr(v.date)+(v.lot?' · lot '+v.lot:'')]))}`:''}`)}
};
document.addEventListener('click',e=>{const x=e.target.closest('[data-a]');if(x)A[x.dataset.a]?.(x.dataset.id,x.dataset)});

/* ---------- Connexion ---------- */
const champsMdp=[{k:'m1',l:'Nouveau mot de passe (10 caractères ou plus)',t:'password',req:1},{k:'m2',l:'Répétez le mot de passe',t:'password',req:1}];
const verifMdp=o=>o.m1.length<10?'Le mot de passe doit avoir au moins 10 caractères.':o.m1!=o.m2?'Les deux mots de passe sont différents.':'';
const ecran=(titre,intro,champs,bouton,ok,msg='')=>{$('app').hidden=true;const v=$('verrou');v.hidden=false;
 v.innerHTML=`<form novalidate><h1>${esc(titre)}</h1>${intro?`<p>${esc(intro)}</p>`:''}${champs.map(c=>`<label for="v-${c.k}">${esc(c.l)}</label>${c.o?`<select id="v-${c.k}">${Object.entries(c.o).map(([k,x])=>`<option value="${k}">${esc(x)}</option>`).join('')}</select>`:`<input id="v-${c.k}" type="${c.t||'text'}" autocomplete="${c.ac||'off'}" autocapitalize="off">`}`).join('')}<p class="err" role="alert">${esc(msg)}</p><button class="or">${esc(bouton)}</button></form>`;
 const f=v.querySelector('form'),er=v.querySelector('.err');f.querySelector('input').focus();
 f.onsubmit=async e=>{e.preventDefault();const bt=f.querySelector('button');if(bt.disabled)return;const o={};for(const c of champs){o[c.k]=c.t=='password'?$('v-'+c.k).value:$('v-'+c.k).value.trim();if(!o[c.k]){er.textContent='À remplir : '+c.l;return}}
  bt.disabled=true;er.textContent='';try{const m=await ok(o);if(typeof m=='string')er.textContent=m}catch(x){er.textContent=x.message}bt.disabled=false}};
const quitter=m=>{moi=null;seq=null;db.patients=[];db.rdv=[];clearTimeout(minuteur);if($('dlg').open)$('dlg').close();$('dlg').innerHTML=$('main').innerHTML=$('print').innerHTML='';connexion(m)};
const connexion=m=>ecran(db.clinique,'',[{k:'login',l:'Identifiant',ac:'username'},{k:'mdp',l:'Mot de passe',t:'password',ac:'current-password'}],'Se connecter',async o=>entrer(await api('POST','/api/connexion',o)),m);
const entrer=async u=>{if(u.provisoire)return ecran('Bienvenue '+u.nom,'Choisissez votre propre mot de passe. Il est personnel : chaque action est notée à votre nom.',[{k:'m0',l:'Mot de passe provisoire',t:'password',ac:'current-password'},{k:'m1',l:champsMdp[0].l,t:'password',ac:'new-password'},{k:'m2',l:champsMdp[1].l,t:'password',ac:'new-password'}],'Continuer',async o=>{const m=verifMdp(o);if(m)return m;await api('POST','/api/motdepasse',{ancien:o.m0,nouveau:o.m1});return entrer({...u,provisoire:false})});
 moi=u;seq=null;try{await actualiser()}catch(e){moi=null;throw e}if(!moi)return;$('verrou').hidden=true;$('verrou').innerHTML='';$('app').hidden=false;aller('jour');veiller();repos()};
// Déconnexion après 15 minutes sans toucher l'appareil
let tr;const repos=()=>{actif=true;clearTimeout(tr);tr=setTimeout(async()=>{if(!moi)return;try{await api('POST','/api/deconnexion',{})}catch{}quitter('Déconnexion après 15 minutes sans activité.')},9e5)};
for(const x of['pointerdown','keydown'])addEventListener(x,()=>moi&&repos(),true);
const demarrer=async()=>{try{const d=await api('GET','/api/depart');db.clinique=document.title=d.clinique;
 if(d.installation)return ecran('Installer Ma Clinique','Le code est dans les messages du serveur, ou chez la personne qui l’a installé.',[{k:'code',l:'Code d’installation'},{k:'clinique',l:'Nom de la clinique'},{k:'nom',l:'Votre nom complet'},{k:'role',l:'Votre rôle',o:ROLE},{k:'login',l:'Votre identifiant (sans accent)',ac:'username'},{k:'mdp',l:'Mot de passe (10 caractères ou plus)',t:'password',ac:'new-password'},{k:'mdp2',l:'Répétez le mot de passe',t:'password',ac:'new-password'}],'Installer',async o=>{if(o.mdp!=o.mdp2)return'Les deux mots de passe sont différents.';return entrer(await api('POST','/api/installer',o))});
 let u;try{u=await api('GET','/api/moi')}catch(e){if(e.code!=401)throw e;return connexion()}await entrer(u)}
 catch(e){$('verrou').innerHTML=`<form><h1>Ma Clinique</h1><p>${esc(e.message)}</p><button class="or">Réessayer</button></form>`;$('verrou').querySelector('form').onsubmit=x=>{x.preventDefault();demarrer()}}};
demarrer();
