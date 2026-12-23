// « La tech en vrai » : une petite scène drôle que tout le monde a vécue avec son téléphone, puis une vraie astuce.
// Les scènes viennent de data/vrai/banque.json (écrites et relues à la main) ; on prend la première pas encore faite.
// Usage : node scripts/vrai.mjs [--date AAAA-MM-JJ] [--id vocal]   → data/AAAA-MM-JJ-vrai.json (à valider, rien n'est publié)
import fs from 'node:fs';
import path from 'node:path';
const racine = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const date = opt('--date', new Date().toISOString().slice(0, 10));
const data = path.join(racine, 'data');
const banque = JSON.parse(fs.readFileSync(path.join(data, 'vrai', 'banque.json'), 'utf8'));
const faites = new Set(fs.readdirSync(data).filter((f) => f.endsWith('-vrai.json')).map((f) => JSON.parse(fs.readFileSync(path.join(data, f), 'utf8')).idVrai));
const s = opt('--id') ? banque.find((x) => x.id === opt('--id')) : banque.find((x) => !faites.has(x.id));
if (!s) { console.log('Plus de scène nouvelle dans data/vrai/banque.json.'); process.exit(opt('--id') ? 1 : 0); }
const sortie = path.join(data, `${date}-vrai.json`);
fs.writeFileSync(sortie, `${JSON.stringify({date, edition: 'vrai', statut: 'a_valider', idVrai: s.id, titreYoutube: s.titre, accroche: s.accroche, ambianceMusique: s.musique, motsTitres: s.motsTitres,
  scenes: s.scenes.map((x) => ({gabarit: 'vrai', ...x}))}, null, 2)}\n`);
console.log(`✔ ${path.relative(racine, sortie)} : ${s.titre}`);
