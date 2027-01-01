/* ─────────────────────────────────────────────────────────────
   TON FICHIER À TOI : tout ce qui se modifie est ici.
   ───────────────────────────────────────────────────────────── */
const BOUTIQUE = {
  whatsapp: "22604821054",   // ton numéro avec l'indicatif, sans + ni espaces : le bouton WhatsApp apparaît tout seul
  ville: "",      // ex. "Ouagadougou"
  instagram: "",  // le lien complet de ta page
  tiktok: "",
  livraison: "Livraison à la charge de la cliente ou du client, en plus du prix.",
};

/* Une ligne = une pièce.
   prix  : null tant qu'il n'est pas fixé, sinon un nombre, ex. 7500
   taille: "" si tu ne l'as pas encore, sinon "M", "L" ou "L à XL"
   vendue: true  → la photo reste visible avec « Déjà partie »
   photos: la première est la photo principale                       */
const PIECES = [
  { id:"tailleur-violet", nom:"Ensemble tailleur lilas, veste + jupe", type:"Ensembles", couleur:"Violet", taille:"XXXL", prix:2000, detail:"Veste cintrée à trois boutons et jupe crayon taille haute, assorties.", photos:["tailleur-violet-1","tailleur-violet-2"] },
  { id:"robe-leopard", nom:"Robe longue bustier léopard rose et bleu", type:"Robes longues", couleur:"Imprimé", taille:"L/M", prix:2000, detail:"Bustier froncé, dégradé bleu et rose, longueur jusqu'aux chevilles.", photos:["robe-leopard"] },
  { id:"robe-carreaux", nom:"Robe à carreaux noir et moutarde", type:"Robes courtes", couleur:"Imprimé", taille:"XL", prix:2000, detail:"Fond foncé, carreaux moutarde, manches trois-quarts et deux poches plaquées.", photos:["robe-carreaux-1","robe-carreaux-2","robe-carreaux-3"] },
  { id:"robe-camel", nom:"Robe longue camel à poches", type:"Robes longues", couleur:"Beige", taille:"XL", prix:2000, detail:"Taille haute froncée, manches courtes et vraies poches.", photos:["robe-camel","robe-camel-2"] },
  { id:"tunique-bleue", nom:"Tunique bleu nuit à laçage au dos", type:"Hauts", couleur:"Bleu", taille:"XL", prix:2000, detail:"Broderies, empiècements fleuris jaunes et bleus, coupe asymétrique et laçage dans le dos. Portée ici avec un slim noir.", photos:["tunique-bleue-1","tunique-bleue-2"] },
  { id:"robe-bleue-imprimee", nom:"Robe chemise bleu roi et blanc", type:"Robes courtes", couleur:"Imprimé", taille:"XL", prix:2000, detail:"Bleu vif à motifs blancs, col chemise, boutonnée devant, petites manches froncées.", photos:["robe-bleue-imprimee"] },
  { id:"combi-rayee-dos-ouvert", nom:"Combinaison rayée bleu et blanc, dos ouvert", type:"Combinaisons", couleur:"Bleu", taille:"XL", prix:2000, detail:"Fines bretelles, dos ouvert à nouer, jambes larges.", photos:["combi-rayee-dos-ouvert"] },
  { id:"combi-foulard", nom:"Combinaison imprimé foulard", type:"Combinaisons", couleur:"Imprimé", taille:"XL", prix:2000, detail:"Bretelles fines, petite ouverture goutte devant, losanges bleus et roses, jambes larges.", photos:["combi-foulard"] },
  { id:"robe-carreaux-rouge", nom:"Robe à carreaux rouge et bleu marine, col bénitier", type:"Robes courtes", couleur:"Imprimé", taille:"L/M", prix:2000, detail:"Col souple drapé, manches longues, jupe qui tourne.", photos:["robe-carreaux-rouge"] },
  { id:"robe-blanche-rayures", nom:"Robe blanche ajourée", type:"Robes courtes", couleur:"Blanc", taille:"L/M", prix:2000, detail:"Rayures ajourées, petites manches, taille marquée et jupe évasée.", photos:["robe-blanche-rayures"] },
  { id:"robe-chevrons", nom:"Robe marine à chevrons blancs", type:"Robes courtes", couleur:"Bleu", taille:"L/M", prix:2000, detail:"Rayures en V, encolure ronde, manches courtes, coupe légèrement évasée.", photos:["robe-chevrons"] },
  { id:"combi-cache-coeur", nom:"Combinaison marine cache-cœur", type:"Combinaisons", couleur:"Bleu", taille:"L/M", prix:2000, detail:"Bretelles fines, décolleté croisé, taille froncée, jambes très larges.", photos:["combi-cache-coeur"] },
  { id:"combi-rayee-col-v", nom:"Combinaison rayée col V, sans manches", type:"Combinaisons", couleur:"Bleu", taille:"XL", prix:2000, detail:"Rayures bleu et blanc, poches, jambes larges et dos ouvert avec un nœud.", photos:["combi-rayee-col-v-1", "combi-rayee-col-v-2"] },
  { id:"robe-carreaux-gris", nom:"Robe à carreaux gris et bleu marine", type:"Robes courtes", couleur:"Imprimé", taille:"L/M", prix:2000, detail:"Manches trois-quarts, deux poches plaquées, coupe droite.", photos:["robe-carreaux-gris"] },
  { id:"combi-carreaux", nom:"Combinaison à carreaux noir et blanc", type:"Combinaisons", couleur:"Imprimé", taille:"XXXL", prix:2000, detail:"Col V boutonné, manches trois-quarts, taille à nouer et poches.", photos:["combi-carreaux"] },
  { id:"robe-pois-ivoire", nom:"Robe noire à pois ivoire", type:"Robes courtes", couleur:"Imprimé", taille:"L à XL", prix:2000, detail:"Encolure large, manches au coude, coupe ajustée. Elle moule un peu et va aussi bien au L qu’au XL.", photos:["robe-pois-ivoire"] },
  { id:"robe-pois", nom:"Robe noire à pois", type:"Robes courtes", couleur:"Imprimé", taille:"L à XL", prix:2000, detail:"Pois blancs, encolure ronde, manches retroussées à patte boutonnée. Elle moule un peu et va aussi bien au L qu’au XL.", photos:["robe-pois-1","robe-pois-2","robe-pois-3"] },
  { id:"combi-beige", nom:"Combinaison taupe boutonnée avec ceinture", type:"Combinaisons", couleur:"Beige", taille:"L/M", prix:2000, detail:"Sans manches, col V boutonné, ceinture à nouer et jambes larges.", photos:["combi-beige","combi-beige-2"] },
  { id:"robe-tartan", nom:"Robe à carreaux bleu, rouge et jaune", type:"Robes courtes", couleur:"Imprimé", taille:"XL", prix:2000, detail:"Carreaux bleus, rouges et jaunes, manches trois-quarts, grandes poches devant.", photos:["robe-tartan-1","robe-tartan-2"] },
  { id:"robe-dentelle-fleurs", nom:"Robe fleurie épaules nues", type:"Robes courtes", couleur:"Imprimé", taille:"L à XL", prix:2000, detail:"Encolure élastiquée, bordures de dentelle blanche.", photos:["robe-dentelle-fleurs"] },
  { id:"robe-marine-boutonnee", nom:"Robe bleu marine boutonnée", type:"Robes courtes", couleur:"Bleu", taille:"XL", prix:2000, detail:"Boutons sur toute la longueur, manches courtes, coupe droite.", photos:["robe-marine-boutonnee-2","robe-marine-boutonnee"] },
  { id:"robe-bouton-dore", nom:"Robe noire à bouton doré", type:"Robes courtes", couleur:"Noir", taille:"L", prix:2000, detail:"Coupe ajustée, gros bouton doré à l'encolure, rappel sur les manches.", photos:["robe-bouton-dore"] },
  { id:"robe-blanche-ajouree", nom:"Robe blanche à liens", type:"Robes courtes", couleur:"Blanc", taille:"L à XL", prix:2000, detail:"Sans manches, tissu ajouré, liens à nouer sur les côtés.", photos:["robe-blanche-ajouree"] },
  { id:"combi-noire-cintree", nom:"Combinaison noire cintrée", type:"Combinaisons", couleur:"Noir", taille:"L à XL", prix:2000, detail:"Col chemise, boutons bijoux, taille marquée et jambes droites.", photos:["combi-noire-cintree"] },
  { id:"robe-marine-drapee", nom:"Robe marine portefeuille", type:"Robes courtes", couleur:"Bleu", taille:"L à XL", prix:2000, detail:"Taille élastiquée, jupe croisée arrondie, manches courtes. Elle moule un peu et va aussi bien au L qu’au XL.", photos:["robe-marine-drapee"] },
  { id:"robe-dos-nu", nom:"Robe longue noire dos nu", type:"Robes longues", couleur:"Noir", taille:"XL", prix:2000, detail:"Bretelles fines réglables, grand nœud dans le dos, jupe fluide.", photos:["robe-dos-nu"] },
  { id:"robe-dentelle-noire", nom:"Robe noire en dentelle", type:"Robes courtes", couleur:"Noir", taille:"L à XL", prix:2000, detail:"Dentelle sur toute la robe, fermeture éclair apparente dans le dos. Elle moule un peu et va aussi bien au L qu’au XL.", photos:["robe-dentelle-noire"] },
  { id:"robe-chemise-noire", nom:"Robe chemise longue noire", type:"Robes longues", couleur:"Noir", taille:"L à XL", prix:2000, detail:"Col chemise, petits boutons blancs, coupe ample.", photos:["robe-chemise-noire"] },
  { id:"robe-epaules-brodees", nom:"Robe noire épaules brodées", type:"Robes courtes", couleur:"Noir", taille:"L à XL", prix:2000, detail:"Coupe droite, broderie en relief sur les épaules. Elle moule un peu et va aussi bien au L qu’au XL.", photos:["robe-epaules-brodees"] },
  { id:"combi-noire-elastique", nom:"Combinaison noire taille élastique", type:"Combinaisons", couleur:"Noir", taille:"L à XL", prix:2000, detail:"Col chemise, boutons devant, jambes larges.", photos:["combi-noire-elastique"] },
];

/* Le défilé d'accueil. details : [nom, x, y] où x et y sont le point visé sur l'image (0 à 1). */
const DEFILE = [
  { id:"robe-camel", image:"camel", ratio:.3447, mot:"SOLEIL", fond:"#7a0034", ton:"#97104b", encre:"#fff3e2", titre:"Un soleil avec des poches.", texte:"Longue, souple, froncée à la taille. Et oui, de vraies poches.", details:[["Manches courtes",.519,.222],["Taille haute",.519,.37],["Deux poches",.802,.438]] },
  { id:"tailleur-violet", image:"tailleur", ratio:.4, mot:"VIOLET", fond:"#f3c25c", ton:"#e2a93a", encre:"#3d0019", titre:"Réunion à 9 h, terrasse à 18 h.", texte:"Veste cintrée et jupe crayon assorties : l'ensemble qui fait tout le travail.", details:[["Col tailleur",.395,.174],["Trois boutons",.731,.325],["Jupe crayon",.56,.481]] },
  { id:"robe-leopard", image:"leopard", ratio:.3193, mot:"SAFARI", fond:"#a8dcf2", ton:"#83c6e4", encre:"#3d0019", titre:"La robe qu'on voit de loin.", texte:"Du léopard bleu et rose, ça ne s'excuse pas, ça se porte.", details:[["Bustier froncé",.572,.266],["Imprimé dégradé",.544,.48],["Longueur chevilles",.516,.748]] },
  { id:"robe-tartan", image:"tartan", ratio:.356, mot:"TARTAN", fond:"#f7bccb", ton:"#ee9bb1", encre:"#3d0019", titre:"Des carreaux plein de caractère.", texte:"Coupe droite, facile à vivre, avec des baskets ou des talons.", details:[["Encolure ronde",.454,.247],["Manches trois-quarts",.897,.41],["Grandes poches",.211,.552]] },
];

/* La ronde : les tenues qui tournent. [id de la pièce, nom de l'image détourée dans images/] */
const RONDE = [
  ["robe-chevrons","chevrons"], ["robe-leopard","leopard"], ["combi-rayee-col-v","rayee"], ["robe-carreaux-rouge","carreauxrouge"], ["robe-camel","camel"], ["robe-pois-ivoire","poisivoire"],
  ["tailleur-violet","tailleur"], ["robe-blanche-rayures","blanche"], ["tunique-bleue","tunique"], ["robe-tartan","tartan"], ["robe-marine-boutonnee","boutonnee"],
];
