// Essai : refait les titres d'éditions déjà écrites, sans rien enregistrer ni publier. Usage : node scripts/essai-titres.mjs <clé> [<clé>…]
import fs from 'node:fs';
import {accrocherTitres} from './titres.mjs';
for (const cle of process.argv.slice(2)) {
  const s = JSON.parse(fs.readFileSync(`data/${cle}.json`, 'utf8'));
  const choc = cle.endsWith('choc');
  const nb = Math.max(...s.scenes.map((x) => x.info ?? 0));
  const infos = Array.from({length: nb}, (_, k) => {
    const sc = s.scenes.filter((x) => x.info === k + 1);
    return {it: {titre: s.auto.titres[k]}, r: {titre_ecran: sc[0].titre, phrase_choc: sc[0].titre, mot_cle: sc[0].motCle, contexte: sc[0].contexte, phrase1: sc.map((x) => x.voix).filter(Boolean).join(' ')}};
  });
  console.log(`\n== ${cle}`);
  await accrocherTitres(infos, {choc});
  if (!choc) console.log(`  ouverture : ${infos[0].r.accroche}`);
}
