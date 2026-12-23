// « La tech en vrai » : une petite scène drôle que tout le monde a vécue avec son téléphone, puis une vraie astuce.
// Les scènes viennent de data/vrai/banque.json (écrites et relues à la main) ; on prend la première pas encore faite.
// Samedi et dimanche, sortie à 15 h après validation (brouillon.yml, édition « vrai »).
// Usage : node scripts/vrai.mjs [--date AAAA-MM-JJ] [--id vocal] [--force]   → data/AAAA-MM-JJ-vrai.json (à valider, rien n'est publié)
//   --force : une autre scène que celle déjà préparée ce jour-là (la scène écartée ne revient plus)
import fs from 'node:fs';
import path from 'node:path';
const racine = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const date = opt('--date', new Date().toISOString().slice(0, 10));
const data = path.join(racine, 'data');
const lire = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const sortie = path.join(data, `${date}-vrai.json`);
const actuel = fs.existsSync(sortie) ? lire(sortie) : null;
if (actuel?.statut === 'valide') { console.log('Déjà validée : on n’y touche pas.'); process.exit(0); }
if (actuel?.statut === 'a_valider' && !args.includes('--force')) { console.log('Déjà préparée.'); process.exit(0); }

const banque = lire(path.join(data, 'vrai', 'banque.json'));
const passees = fs.readdirSync(data).filter((f) => f.endsWith('-vrai.json')).map((f) => lire(path.join(data, f)));
const ecartees = [...new Set([...(actuel?.ecartees ?? []), actuel?.idVrai].filter(Boolean))];
const faites = new Set(passees.flatMap((p) => [p.idVrai, ...(p.ecartees ?? [])]));
const libres = banque.filter((x) => !faites.has(x.id));
const s = opt('--id') ? banque.find((x) => x.id === opt('--id')) : libres[0];
if (opt('--id') && !s) { console.error('Scène inconnue.'); process.exit(1); }
const ecrire = (x) => fs.writeFileSync(sortie, `${JSON.stringify(x, null, 2)}\n`);
if (!s) {
  // plus rien de nouveau : la scène déjà prête reste ; sinon le Studio affiche « pas de vidéo »
  if (!actuel?.idVrai) ecrire({date, edition: 'vrai', statut: 'sans_edition', raison: 'Toutes les scènes écrites sont passées. Demande à Claude d’en écrire d’autres.'});
  console.log('Plus de scène nouvelle dans data/vrai/banque.json.');
  process.exit(0);
}
ecrire({date, edition: 'vrai', statut: 'a_valider', idVrai: s.id, ...(ecartees.length ? {ecartees} : {}), reste: libres.filter((x) => x.id !== s.id).length,
  titreYoutube: s.titre, accroche: s.accroche, ambianceMusique: s.musique, motsTitres: s.motsTitres, scenes: s.scenes.map((x) => ({gabarit: 'vrai', ...x}))});
console.log(`✔ ${path.relative(racine, sortie)} : ${s.titre}`);
