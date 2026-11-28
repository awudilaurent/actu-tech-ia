# Tech en 60 (prototype)

Ce projet fabrique une vidéo verticale (1080×1920) d'environ 60 s avec **3 infos tech et IA**, dont toujours une info Afrique. Elle est animée en motion design, avec une voix off française gratuite (Denise et Henri en alternance). Tout se fait à partir d'un simple fichier texte : le **script du jour**.

## Commandes

| Commande | Ce qu'elle fait |
|---|---|
| `npm run rendu:exemple` | Génère `out/exemple.mp4` à partir de `data/exemple.json` |
| `npm run rendu` | Génère la vidéo du jour à partir de `data/AAAA-MM-JJ.json` |
| `npm run apercu` | Fabrique 12 images fixes dans `out/apercu/` (rapide, pour vérifier la mise en page) |
| `npm run rendu:sans-voix` | Génère la vidéo sans voix off |
| `npm run prononciation` | Fabrique `out/prononciation-Denise.wav` et `-Henri.wav` pour écouter les mots du dictionnaire |
| `npm run studio` | Ouvre Remotion Studio pour voir l'animation dans le navigateur |

Avant la première utilisation, il faut avoir installé Node.js et Python, puis lancer `npm install` et `pip install -r requirements.txt`.

## Le script du jour (`data/*.json`)

- `statut` : `"exemple"`, `"brouillon"` ou `"valide"`. Tant que ce n'est pas `"valide"`, un bandeau rouge s'affiche sur la vidéo.
- `scenes` : la liste des écrans, dans l'ordre. Chaque scène contient :
  - `gabarit` : le type d'animation (voir ci-dessous) ;
  - `voix` : le texte lu par la voix off, qui apparaît aussi en sous-titres ;
  - `info` : le numéro de l'info (1, 2 ou 3). Il donne la couleur et le compteur « INFO 2/3 » ;
  - `afrique: true` : affiche le badge AFRIQUE ;
  - `source` : `{nom, date, url}`. Elle est affichée à l'écran et reprise dans la description YouTube.

| Gabarit | Champs |
|---|---|
| `titreChoc` | `surtitre`, `lignes` (liste), `surligne` (numéro de la ligne surlignée, en commençant à 0) |
| `entreprise` | `nom`, `titre`, `couleur` (facultatif). Le nom est écrit en typographie, sans logo |
| `chiffre` | `valeur`, `prefixe`, `suffixe`, `decimales`, `legende` |
| `comparaison` | `titre`, `gauche` et `droite` (`{label, valeur, affiche}`), `ecart` |
| `chronologie` | `titre`, `etapes` (liste de `{date, texte}`) |
| `citation` | `texte`, `auteur`, `role` |
| `pointsCles` | `titre`, `points` (liste) |
| `fin` | `titre`. Les sources du jour sont ajoutées automatiquement |

## Prononciation

Si un mot est mal lu, ajoute-le dans `config.json`, rubrique `voix.prononciation`, avec son orthographe « à la française ». Exemple : `"WhatsApp": "Ouatsape"`. Un mot écrit en minuscules est corrigé partout, avec ou sans majuscule. Un sigle ou une marque (`IA`, `Meta`) n'est corrigé que s'il est écrit exactement comme dans le dictionnaire. N'utilise jamais une voix « Multilingual » : le script refuse de s'en servir.

## Fichiers

- `src/Gabarits.tsx` : les 8 gabarits animés
- `src/Habillage.tsx` : la barre du haut, la source, les sous-titres, le badge AFRIQUE et le bandeau de statut
- `src/Fond.tsx` : le fond animé
- `scripts/voix.mjs` : la voix off (edge-tts, avec Piper hors ligne en secours)
- `scripts/rendu.mjs` : la fabrication de la vidéo et des informations pour YouTube (`out/*.json`)

## Le circuit quotidien (GitHub + app Studio)

1. **5 h 30 (automatique)** : le workflow `brouillon.yml` lit les flux RSS de `data/flux.json` et enregistre les titres dans `brouillons/AAAA-MM-JJ.json`.
2. **Toi, environ 15 minutes** : dans l'app **Studio** (https://awudilaurent.github.io/studio-videos/), tu choisis tes infos, tu reformules et tu vérifies. Ensuite :
   - « Vidéo test » : l'app enregistre `data/AAAA-MM-JJ.json` avec le statut `brouillon`, et la vidéo porte un bandeau rouge ;
   - « Valider et fabriquer » : l'app enregistre le statut `valide` et peut aussi publier la vidéo sur YouTube.
3. **Automatique (5 à 10 minutes)** : le workflow `rendu.yml` fabrique la vidéo. Elle est rangée dans la branche `videos` (on y garde les 7 derniers jours), où l'app la lit pour l'afficher, la télécharger et la partager.

Pour tester sans l'app : `gh workflow run rendu.yml -f date=exemple`.

**Publication YouTube** : ajoute les secrets `YT_CLIENT_ID`, `YT_CLIENT_SECRET` et `YT_REFRESH_TOKEN` de la chaîne Tech en 60 dans les réglages du dépôt (Settings → Secrets → Actions). Sans eux, l'étape de publication est simplement ignorée. Le script refuse de publier une vidéo dont le statut n'est pas `valide`.
