# Camion Net × VigiEau — widget « Pouvons-nous laver chez vous ? »

Petit widget qui vérifie **en direct** les restrictions d'eau à une adresse
(API officielle VigiEau) et indique, poste par poste, ce que Camion Net peut
assurer : lavage extérieur haute pression et nettoyage intérieur des caisses
(impératif sanitaire). Permet aussi de **télécharger les arrêtés préfectoraux
en vigueur**.

## Lancer en local

```bash
node server.js
# → http://localhost:3000
```

Aucune dépendance (Node 18+ suffit : `fetch` intégré).

## Comment ça marche

- `public/index.html` — l'interface. Géocode l'adresse via l'API Adresse
  (`api-adresse.data.gouv.fr`), puis interroge le proxy local `/api/vigieau`.
- `server.js` — sert la page et expose :
  - `GET /api/vigieau?lon=&lat=&profil=entreprise` → proxy vers l'API VigiEau
    (contourne le CORS). **`Cache-Control: no-store`** : la donnée est toujours
    celle du jour (les restrictions changent quotidiennement).
  - `GET /api/arrete?url=&name=` → télécharge le PDF officiel de l'arrêté
    (forçage du téléchargement), en n'autorisant que les URLs VigiEau/RegleAu.

## Déploiement (Render)

Le fichier `render.yaml` configure tout automatiquement (service web Node,
`npm start`). Render fournit la variable `PORT` que `server.js` utilise.
