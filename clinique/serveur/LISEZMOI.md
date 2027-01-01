# Ma Clinique, version partagée

Toute l'équipe travaille sur les mêmes fiches, depuis un téléphone, une tablette ou un ordinateur.

## Avant de choisir l'hébergeur

Les fiches contiennent des données de santé. Demandez d'abord par écrit à la CIL (Commission de l'informatique et des libertés) :

1. si ces données doivent être hébergées au Burkina Faso ;
2. quelle déclaration ou autorisation la clinique doit obtenir avant d'ouvrir.

N'entrez aucun vrai patient avant cette réponse.

## Ce qu'il faut

- un serveur Linux avec Docker ;
- un nom de domaine dont l'adresse pointe vers ce serveur ;
- les ports 80 et 443 ouverts.

## Installer

Copiez le dossier `clinique` sur le serveur, puis :

```sh
cd clinique/serveur
echo "DOMAINE=clinique.exemple.com" > .env
docker compose up -d --build
docker compose logs
```

Cette installation avec Docker n'a pas encore été essayée sur un vrai serveur : faites un premier essai avec des patients inventés.

Les journaux affichent un **code d'installation**. Ouvrez `https://votre-domaine/app`, entrez ce code, puis créez le compte du responsable.

Ajoutez ensuite l'équipe dans Réglages. Chaque personne reçoit un mot de passe provisoire, à changer à la première connexion.

## Qui peut faire quoi

| Rôle | Voit | Écrit |
|---|---|---|
| Médecin | tout | tout |
| Sage-femme | tout | identité, maternité, bébés, vaccins, examens |
| Infirmier | tout | identité, consultations, examens, vaccins |
| Accueil | identité et rendez-vous | identité et rendez-vous |

Le responsable gère les comptes et consulte le journal : qui a ouvert ou modifié une fiche, et quand.

## Sauvegardes

Le serveur garde une copie par jour pendant 14 jours. Ces copies sont sur la même machine : téléchargez aussi une sauvegarde chiffrée chaque semaine (Réglages, Sauvegarde) et gardez-la ailleurs. Sans la phrase secrète, elle est illisible.

Restaurer sur un serveur neuf, sans données :

```sh
PHRASE="votre phrase" DONNEES=/chemin/donnees node server.js restaurer fichier.sauvegarde
```

## Essayer sur un ordinateur

Il faut Node 22.13 ou plus récent :

```sh
node server.js        # puis http://localhost:3000/app
node --test test.js   # les vérifications
```
