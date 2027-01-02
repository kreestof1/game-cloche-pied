# Cloche-Pied

Un jeu de Kreestof, Jalex Consulting.

**Jouer en ligne : https://clochepied.jalex.fr**

Jeu de plateforme 2D en style cartoon, dans et sur une cathédrale. Il faut atteindre la fin du parcours, ponctué de challenges, **dans le temps le plus court possible** (speedrun / time attack).

![Menu d'accueil de Cloche-Pied](docs/screenshots/menu.png)

![La zone des Vitraux](docs/screenshots/gameplay-vitraux.png)

## Le parcours

Six zones enchaînées avec un chrono continu. Le record porte sur le parcours complet.

1. **Le Parvis** : l'extérieur, pour apprendre à courir et sauter.
2. **La Nef** : bancs, plateformes mobiles, jets de flamme, boules pendulaires.
3. **Les Vitraux** : plateformes de verre selon la couleur éclairée (rouge, bleu, or), vitres qui se brisent.
4. **Les Orgues** : colonnes d'air et notes de musique à sauter.
5. **La Charpente** : cordes à saisir, balançoires, poutres qui cèdent.
6. **Le Clocher** : ascension verticale, cloches oscillantes, bourrasques, gargouilles qui crachent des boulets.

Le menu « Options » règle les volumes (musique, effets), coupe le son, change les touches du clavier et efface les records.

Depuis le menu, « Choisir une zone » permet de s'entraîner sur une zone (sans record) ; la zone 1 lance la course complète.

Mourir ramène instantanément au dernier checkpoint (les cloches) et le chrono continue.

## Contrôles

| Action | Touches | Manette (Xbox) |
| --- | --- | --- |
| Bouger | ←/→ ou Q/D | Stick gauche ou croix |
| Sauter | Espace, ↑ ou Z | A ou B |
| Recommencer le parcours | R | View |
| Couper / rétablir le son | N | menu de pause |
| Pause (reprendre : Échap, menu : M) | Échap | Menu |
| Plein écran | F | |

Ces touches par défaut se changent dans Options → « Touches du clavier ». Échap met toujours en pause, et les menus gardent leurs touches fixes.

Dans les menus, A valide et B revient en arrière. Les noms des boutons affichés s'adaptent aux manettes PlayStation et Nintendo. Selon le navigateur, le son peut attendre un premier clic ou une première touche.

Sur une corde : en l'air, appuyer sur Espace (A à la manette) près du nœud (il s'éclaire quand il est à portée) pour la saisir ; un nouvel appui lâche avec l'élan.

## Lancer le jeu

Prérequis : Node.js.

```bash
npm install
npm run dev        # http://localhost:5173
```

Autres commandes :

- `npm run build` : typecheck et build de production dans `dist/`
- `npm run typecheck` : vérification TypeScript seule
- `npm test` : rejoue une course de référence par zone et vérifie le chrono au pas près, puis teste la manette et le choix des touches (Chrome doit être installé)
- `npm run test:record` : régénère les courses de référence après un changement voulu du gameplay

## Outils de dev

- `http://localhost:5173/?zone=3` lance directement une zone, en mode entraînement (pas de record).
- `__game` est exposé dans la console, par exemple `__game.scene.getScene('Game').player.respawn(x, y)` pour se téléporter.

## Déploiement

Le jeu est hébergé sur Azure Static Web Apps (https://clochepied.jalex.fr). Chaque push sur `master` le redéploie via GitHub Actions (`.github/workflows/azure-static-web-apps.yml`). Les ressources Azure se créent avec `deploy/azure-setup.ps1` ; le DNS est chez Cloudflare, en mode « DNS only » (sans proxy).

## Mesure d'audience

Le jeu compte, sans cookie ni identifiant, combien de sessions atteignent chaque étape d'une course complète (départ, cloches, zones, arrivée). L'API (`api/`) ne garde qu'un total par jour et par étape dans une table Azure. L'entraînement, les rediffusions, le développement local et les préversions des PR ne comptent pas.

- Mise en place, une seule fois : `deploy/azure-stats.ps1`
- Lecture (après `az login` et `npm install --prefix api`) : `npm run stats`, ou `npm run stats -- 7` pour les 7 derniers jours
- Tests : `npm test --prefix api`

## Technique

TypeScript, Phaser 3 (Arcade Physics) et Vite. Il n'y a aucune image : toutes les textures sont dessinées par code (`src/art/textures.ts`) et le son est synthétisé (`src/systems/Audio.ts`). Les niveaux sont décrits en données dans `src/levels/`.

Pour le détail de l'architecture et des conventions, voir [CLAUDE.md](CLAUDE.md). Le game design est dans [docs/GDD.md](docs/GDD.md).
