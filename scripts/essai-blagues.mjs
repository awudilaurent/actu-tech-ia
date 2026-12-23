// Essai sans vidéo : les blagues d'ouverture que l'IA trouverait pour des scripts déjà faits.
// Usage : node scripts/essai-blagues.mjs 2026-12-23-midi 2026-12-22-soir …
import fs from 'node:fs';
import {trouverBlague} from './humour.mjs';
for (const cle of process.argv.slice(2)) {
  const s = JSON.parse(fs.readFileSync(`data/${cle}.json`, 'utf8'));
  const info = s.scenes.filter((x) => x.info === 1);
  if (!info.length) continue;
  console.log(`\n== ${cle} : ${info[0].titre}`);
  await trouverBlague({it: {titre: s.auto?.titres?.[0]}, r: {titre_ecran: info[0].titre, phrase1: info[0].voix ?? info[0].contexte, phrase2: info[1]?.voix}});
}
