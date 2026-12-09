# Plan Large

Guides matériel vidéo pour créateurs, avec liens affiliés Amazon. Site statique généré par `build.mjs`, déployé sur Vercel à chaque push sur `main`.

- Articles : `content/<slug>.md` (en-tête : title, description, date AAAA-MM-JJ, category, readtime, tldr, products).
- Produits de la sélection : `- Nom | recherche Amazon | une ligne de description`.
- Lien Amazon dans le texte : `[texte](amazon:mots clés)`. Le tag affilié est dans `config.json` (`amazonTag`).
- Aperçu local : `npm install && npm run build`, puis ouvrir `dist/`.
