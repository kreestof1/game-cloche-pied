# Cloche-Pied

Jeu de plateforme 2D (par Kreestof, Jalex Consulting) en **style cartoon** se déroulant dans/sur une **cathédrale** (nefs, vitraux, arcs-boutants, clocher, charpente, gargouilles…).
**Objectif du joueur** : atteindre la fin du parcours, ponctué de challenges, **dans le temps le plus court possible** (speedrun / time attack).

## Stack
- TypeScript + [Phaser 3](https://phaser.io) (Arcade Physics) + Vite
- Cible : navigateur (clavier, tactile et manette)
- Production : https://clochepied.jalex.fr (Azure Static Web Apps, déploiement automatique à chaque push sur `master` via `.github/workflows/`, ressources créées par `deploy/azure-setup.ps1`, DNS Cloudflare en « DNS only »)

## Commandes
- `npm install` — installer les dépendances
- `npm run dev` — serveur de dev (http://localhost:5173)
- `npm run build` — typecheck + build de production dans `dist/`
- `npm run typecheck` — vérification TypeScript seule
- `npm test` — tests de régression dans Chrome (lancés aussi en CI, avant le déploiement)
- `npm run test:record` — régénère `tests/runs.json` (un explorateur trouve seul un chemin dans chaque zone, environ 30 s)
- `npm run stats` — entonnoir de la mesure d'audience (après `az login` et `npm install --prefix api`)

## Structure
- `src/main.ts` — configuration Phaser et liste des scènes
- `src/scenes/` — scènes (Boot, Menu = écran d'accueil avec le titre, « Jouer » (course complète) et sélecteur de zone (entraînement), Game, avec l'écran de pause sur Échap, Options = volumes, son coupé, fantôme, effacement des records, accès à Controls = choix des touches, Credits = écran de crédits, Results = temps par zone vs meilleurs temps de zone + total/record). En dev, `?zone=N` saute le menu
- `src/entities/` — joueur (`Player.ts`, constantes de « feel » dans `PLAYER`), ennemis (`Enemies.ts`, décrits par `enemies` dans `LevelDef` : `gargoyle`, `stone`, `imp`)
- `src/levels/` — `types.ts` (formats), `zone1.ts` … `zone6.ts` : plateformes, checkpoints, pièges et décor, en données ; `index.ts` = ordre des zones
- `src/art/textures.ts` — toutes les textures cartoon, dessinées par code (pas d'images)
- `src/systems/` — `Scenery` (fond parallaxe + décor animé), `Hazards` (piques, boule pendulaire, jets de flamme, colonnes d'air `updraft`, notes de musique `notes`, corniches qui s'effondrent, plateformes mobiles et balançoires), `Ropes` (cordes à saisir et lâcher avec l'élan), `Phases` (plateformes de verre selon la couleur éclairée), `Checkpoints` (cloches), `Audio` (sons et musique synthétisés en Web Audio, sans fichier : `sfx(name)`, `music.play(thème)`, touche N = muet), `RunTimer` (chrono), `Replay` (enregistrement des entrées pas à pas et relecture : `Recording` en JSON, touche V sur l'écran de résultats), `Ghost` (fantôme : trajectoire du meilleur parcours et de la meilleure traversée de chaque zone, en localStorage ; visuel seulement, masqué par défaut), `Splits` (écart avec le meilleur parcours à chaque cloche et à l'arrivée des zones ; même référence que le fantôme, passages enregistrés avec lui), `TouchControls` (boutons HTML gauche / droite / saut / pause, affichés seulement au tactile ; `touch.active` pour adapter les textes), `KeyBindings` (touches du clavier modifiables, en localStorage : `bindings.codes(action)` pour lire, `name` / `moveText` / `jumpText` pour les textes ; ne jamais écrire une touche de jeu en dur ; menus à touches fixes), `Gamepad` (manette, lue une fois par image : mêmes `left` / `right` / `jumpHeld` que le tactile en jeu, `pad.bind(scene, {…})` pour les menus, `pad.active` et `pad.names` pour adapter les textes), `ScreenMode` (plein écran par bouton ou touche F, invitation à tourner l'appareil en portrait, qui met la course en pause), `Medals` (médaille d'un temps de zone, d'après les seuils `medals` de `LevelDef`, affichée dans les résultats et le sélecteur), `Stats` (mesure d'audience anonyme : `countStep()`, une fois par étape et par chargement de page, en production seulement), `BestTime` (record du parcours et meilleurs temps par zone en localStorage)
- `api/` — Azure Function `POST /api/step` (un compteur par jour et par étape, table créée par `deploy/azure-stats.ps1`) ; étapes acceptées dans `src/steps.js`
- `public/assets/` — sprites, tuiles, audio
- `tests/` — `replay.test.mjs` (courses de référence `runs.json` : temps exact par zone, course complète à plusieurs fréquences d'image), `gamepad.test.mjs`, `keys.test.mjs` (touches modifiables), `enemies.test.mjs` (ennemis, points de réapparition sans danger), `harness.js` (fait avancer le vrai jeu image par image dans la page), `explorer.js` (recherche de chemin)
- `docs/` — game design (`docs/GDD.md`)

## Conventions
- Code et identifiants en anglais ; commentaires et docs en français.
- Logique de niveau pilotée par les données (`src/levels/`), pas codée en dur dans les scènes.
- Le chrono doit être précis et déterministe : toute la logique de jeu (physique, contrôles, pièges, chrono) avance par **pas fixes** de 1/60 s (`STEP_MS` dans `RunTimer.ts`, `simStep()` dans `GameScene`, physique Arcade pilotée à la main via `world.singleStep()`). Le gameplay utilise `simMs` / `STEP_MS`, jamais le `dt` des images, `Date.now()` ni l'horloge de la scène (`time.delayedCall`, tweens), réservés au visuel. Mêmes entrées par pas = même résultat, quelle que soit la fréquence de l'écran.
- Incrémenter `SIM_VERSION` (`Replay.ts`) à chaque changement qui modifie le déroulé d'une course à entrées égales (réglages `PLAYER`, physique, pièges, géométrie des niveaux) : les anciens enregistrements ne sont plus rejouables. Lancer ensuite `npm run test:record`. Si `npm test` échoue sans changement de gameplay voulu, c'est une régression : ne pas régénérer.
- Contrôles réactifs d'abord (coyote time, input buffering, saut variable) : le « feel » prime pour un jeu de speedrun.
- Pour téléporter un corps physique (respawn…), utiliser `body.reset(x, y)` et jamais `setPosition()` seul : sinon le joueur traverse le sol (bug vécu au respawn).
- Graphismes cartoon : contours épais, couleurs saturées, formes arrondies. Les placeholders générés dans `BootScene` sont temporaires.

## Statut
Six zones enchaînées, chrono continu (record sur le parcours complet, clé `run`) : **Le Parvis** (extérieur), **La Nef** (bancs, plateformes mobiles, flammes, pendules), **Les Vitraux** (cycle de lumière rouge → bleu → or ; vitres qui se brisent), **Les Orgues** (colonnes d'air, notes de musique à sauter) et **La Charpente** (cordes qui oscillent : en l'air, appuyer sur Espace (ou l'avoir tenu à l'instant) près du nœud saisit la corde, le nœud s'éclaire quand il est à portée, un nouvel appui lâche avec l'élan ; balançoires suspendues à des chaînes ; poutres qui cèdent) et **Le Clocher** (gargouilles ; thème `tower`, niveau vertical : `height` dans `LevelDef`, caméra et parallaxe verticaux ; cloches oscillantes `style:'bell'`, bourrasques `gust`, corde, colonne d'air ; chute > `FALL_LIMIT` sous le checkpoint = mort). Mort = retour instantané au dernier checkpoint, le chrono continue.

Pour ajouter une zone : créer `src/levels/zoneN.ts` (thème `outdoor`, `nave`, `vitrail`, `organ`, `attic` ou `tower`), l'ajouter dans `src/levels/index.ts`.

Outils de dev : `http://localhost:5173/?zone=2` lance directement une zone (mode entraînement, pas de record) ; `__game` est exposé dans la console (ex. `__game.scene.getScene('Game').player.respawn(x, y)` pour se téléporter).
