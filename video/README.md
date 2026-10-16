# Vidéo de présentation — Lumina Créative

Vidéo animée verticale (1080×1920, 9:16, 30 i/s, ~1 min 43) présentant l'offre de services de Lumina Créative, avec voix off féminine en français et musique d'ambiance douce.

**Fichier final :** [`../Lumina-Creative-Offre-de-services.mp4`](../Lumina-Creative-Offre-de-services.mp4)

## Identité visuelle utilisée

Reprise du document *Offre de services Lumina Créative* :

| Élément | Valeur |
|---|---|
| Noir | `#111111` / fond `#0E0E0E` |
| Or | `#D4AF37` (accents), `#B08D2E` (or foncé) |
| Crème | `#F5F3EE` |
| Titres | Gelasio (serif), italique or pour les mots-clés |
| Textes | Lato |
| Logo | Monogramme LC + étincelle, « LUMINA CRÉATIVE », « Créer · Inspirer · Impacter » |

Style d'animation inspiré de la vidéo exemple : typographie animée mot à mot synchronisée avec la voix, petits libellés en capitales, fond sombre avec grille discrète et halo lumineux, maquettes d'interface (téléphone, cartes, puces).

## Script de la voix off

| # | Scène | Texte |
|---|---|---|
| 1 | Accroche | Vous avez un produit. Un savoir-faire. Une entreprise. |
| 2 | Le constat | Mais pour que vos clients vous remarquent, vous choisissent, et reviennent, il faut une image claire, et une présence régulière. |
| 3 | Logo | C'est exactement pour cela que Lumina Créative existe. |
| 4 | Qui sommes-nous | Une agence de conseil en image de marque, de création visuelle et de formation, basée à Ouagadougou. |
| 5 | Pourquoi Lumina | Plus de huit ans d'expérience commerciale : nos créations sont pensées pour vendre, pas seulement pour être belles. |
| 6 | Quatre pôles | Quatre pôles. Une seule exigence. |
| 7 | Pôle 01 Branding | Le branding. Logo, charte graphique, emballages, image de marque. Nous vous accompagnons de l'idée, jusqu'au produit en rayon. |
| 8 | Pôle 02 Réseaux | Vos pages professionnelles. Facebook, Instagram, TikTok, LinkedIn, WhatsApp. Nous les créons, et nous les animons pour vous, chaque semaine. |
| 9 | Formules | Trois formules au choix : Essentiel, Croissance, ou Premium. |
| 10 | Pôle 03 Contenu | La création de contenu. Visuels, carrousels, vidéos courtes, textes prêts à publier. Nous créons pour vous, ou nous vous apprenons à le faire. |
| 11 | Pôle 04 Formations | Et nos formations à l'intelligence artificielle, avec la méthode CLAIR, pour créer plus vite, et gagner du temps dans votre métier. |
| 12 | Démarche | Notre démarche est simple. Échange. Proposition. Création. Validation. Livraison. |
| 13 | Engagements | Avec nous, les délais sont respectés, le devis est clair, et vos créations vous appartiennent. |
| 14 | Références | Ils nous ont déjà fait confiance. |
| 15 | Appel à l'action | Votre marque mérite de briller. Le premier échange est offert : parlons de votre projet, et recevez votre devis sous quarante-huit heures. |
| 16 | Signature | Lumina Créative. Créer. Inspirer. Impacter. |

Le fichier `voix-off/script.json` contient le texte tel qu'il est envoyé à la synthèse vocale : certains noms y sont écrits phonétiquement (« Fèsse-bouk », « Linkédine », « Ouatsap ») pour que la prononciation soit correcte.

## Comment c'est fabriqué

- `src/index.html` : toute l'animation (HTML/CSS/JS). Ouvrir le fichier dans un navigateur la joue en boucle (sans le son).
- `tools/gen_vo.py` : génère la voix off avec la synthèse vocale **Kokoro** (voix française féminine `ff_siwis`), segment par segment.
- `tools/timeline.py` : calcule le minutage de chaque scène à partir de la durée réelle des phrases.
- `tools/render.js` : capture la vidéo image par image avec Chromium (Playwright).
- `tools/audio.py` : compose la musique d'ambiance (nappes et arpèges en ré majeur), place la voix, baisse automatiquement la musique sous la voix, ajoute les scintillements sonores sur le logo.
- Assemblage final avec ffmpeg (H.264 + AAC, normalisé à -14 LUFS pour les réseaux sociaux).

### Pour modifier un texte et refaire la vidéo

```bash
# 1. modifier voix-off/script.json (et le texte affiché dans src/index.html si besoin)
python3 tools/gen_vo.py <dossier_travail>        # attend tts/kokoro.onnx, tts/voices.bin, vo/script.json
python3 tools/timeline.py <dossier_travail>      # → build/timeline.json (à recopier en src/timeline.json + src/timeline.js)
node tools/render.js <dossier_images> 30 4 0     # (lancer les workers 0..3 en parallèle)
python3 tools/audio.py src/timeline.json voix-off mix.wav
ffmpeg -framerate 30 -i <dossier_images>/f%05d.jpg -i mix.wav -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest sortie.mp4
```
