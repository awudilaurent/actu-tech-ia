// Rend une image par habillage à plusieurs moments, pour comparer
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
const [racine, sortie, fichier, ...styles] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(path.join(racine, fichier), 'utf8'));
const c = JSON.parse(fs.readFileSync(path.join(racine, 'config.json'), 'utf8'));
const serveUrl = await bundle({entryPoint: path.join(racine, 'src/index.ts')});
fs.mkdirSync(sortie, {recursive: true});
for (const h of styles) {
  const inputProps = {...d, statut: 'valide', nom: c.nom, compte: c.compte, voix: null, musique: null, [process.env.CLE || 'habillage']: h, ...JSON.parse(process.env.EXTRA || '{}')};
  const comp = await selectComposition({serveUrl, id: 'Actu', inputProps});
  const moments = (process.env.MOMENTS || '45,0.30,0.38,0.55').split(',').map(Number);
  for (const m of moments) {
    const frame = m < 1 ? Math.round(m * comp.durationInFrames) : m;
    await renderStill({serveUrl, composition: comp, inputProps, frame, output: path.join(sortie, `${h}-${String(frame).padStart(4, '0')}.png`), scale: 0.4});
    console.log(h, frame);
  }
}
