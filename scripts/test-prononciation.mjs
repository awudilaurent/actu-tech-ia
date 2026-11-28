// Écoute comment Denise et Henri prononcent les mots tech du dictionnaire (config.json → voix.prononciation).
// Usage : node scripts/test-prononciation.mjs ["ta phrase à tester"]
// Résultat : out/prononciation-Denise.wav et out/prononciation-Henri.wav
import fs from 'node:fs';
import path from 'node:path';
import {creerMoteur, genererScenes} from './voix.mjs';

const racine = path.resolve(import.meta.dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(racine, 'config.json'), 'utf8'));
const phrase = process.argv[2] ?? Object.keys(config.voix?.prononciation ?? {}).join(', ') + '.';
console.log(`Texte : ${phrase}`);

for (const voix of [config.voix?.edge?.voix ?? 'fr-FR-DeniseNeural'].flat()) {
  const conf = {...config, voix: {...config.voix, edge: {...config.voix?.edge, voix}}};
  const moteur = await creerMoteur(conf);
  const [piste] = await genererScenes(moteur, [{voix: phrase}], path.join(racine, 'out'), 'tmp-prononciation', conf);
  const nom = voix.replace(/^fr-FR-|Neural$/g, '');
  const sortie = path.join(racine, 'out', `prononciation-${nom}.wav`);
  fs.renameSync(path.join(racine, 'out', piste.src), sortie);
  console.log(`🎧 ${sortie}`);
}
fs.rmSync(path.join(racine, 'out', 'voix'), {recursive: true, force: true});
