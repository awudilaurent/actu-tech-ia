// Essai : rejoue les éditions des derniers jours et dit quelles infos publiées auraient été écartées comme répétitions. N'écrit rien.
import fs from 'node:fs';
import {dejaRacontes, memoire} from './repetitions.mjs';
import {choisirSujets} from './selection.mjs';
for (const cle of fs.readdirSync('data').map((f) => f.match(/^(\d{4}-\d\d-\d\d(?:-(?:choc|midi|soir))?)\.json$/)?.[1]).filter(Boolean).sort((a, b) => a.localeCompare(b)).slice(-Number(process.argv[2] ?? 14))) {
  const s = JSON.parse(fs.readFileSync(`data/${cle}.json`, 'utf8'));
  if (!s.auto?.titres?.length) continue;
  let b; try { b = JSON.parse(fs.readFileSync(`brouillons/${cle}.json`, 'utf8')); } catch { continue; }
  const passe = memoire(cle.slice(0, 10), cle.slice(11) || 'matin');
  const items = s.auto.titres.map((titre, k) => ({...b.items.find((i) => i.titre === titre), id: s.auto.sujets[k], titre}));
  const {infos} = choisirSujets(items, {exclure: passe.filter((p) => !p.jours).map((p) => p.article), recents: passe.filter((p) => p.jours && p.jours < 3).map((p) => p.article), semaine: passe.filter((p) => p.jours).map((p) => p.article)});
  const ia = await dejaRacontes(items, passe);
  console.log(`\n== ${cle}`);
  for (const it of items) { const m = infos.get(it.id); console.log(`  ${ia.has(it.id) || m.note <= -55 ? '♻' : '✔'} ${it.titre.slice(0, 90)}${m.note <= -55 ? ` | mots : ${m.raisons[0]}` : ''}${ia.has(it.id) ? ` | IA : ${ia.get(it.id)}` : ''}`); }
  // la vraie liste longue du jour (c'est là que l'IA se trompe le plus)
  const longue = b.items.filter((i) => i.note > -50).sort((x, y) => y.note - x.note).slice(0, 35);
  const iaLongue = await dejaRacontes(longue, passe);
  for (const it of longue) if (iaLongue.has(it.id)) console.log(`    liste longue ♻ ${it.titre.slice(0, 90)} | ${iaLongue.get(it.id)}`);
}
