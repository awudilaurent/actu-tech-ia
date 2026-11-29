// Construit src/icones.json : le vocabulaire de dessins (data/vocabulaire-icones.json) + le tracé de chaque dessin,
// tiré des icônes Tabler (https://tabler.io/icons, licence MIT, voir LICENCES.md).
// Usage : node scripts/icones.mjs   (à relancer après avoir modifié le vocabulaire)
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const racine = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const noeuds = require('@tabler/icons/tabler-nodes-outline.json');
const vocabulaire = JSON.parse(fs.readFileSync(path.join(racine, 'data/vocabulaire-icones.json'), 'utf8'));
const sortie = {};
for (const v of vocabulaire) {
  if (!noeuds[v.nom]) throw new Error(`Icône inconnue : ${v.nom}`);
  // on enlève le carré invisible de 24×24 que Tabler met au début de chaque icône
  sortie[v.nom] = {desc: v.desc, mots: v.mots, traits: noeuds[v.nom].filter(([, a]) => a.stroke !== 'none')};
}
fs.writeFileSync(path.join(racine, 'src/icones.json'), JSON.stringify(sortie));
console.log(`✔ ${Object.keys(sortie).length} dessins → src/icones.json`);
