// Génère la vidéo à partir d'un script du jour (JSON).
// Usage :
//   node scripts/rendu.mjs                      → data/AAAA-MM-JJ.json (date du jour)
//   node scripts/rendu.mjs data/exemple.json    → un script précis
//   … --sans-voix                               → sans voix off (plus rapide, pour tester l'animation)
//   … --apercu                                  → quelques images fixes dans out/apercu/ au lieu de la vidéo
import {motsCles, seoTech} from './seo.mjs';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import {creerMoteur, genererScenes, lecturePerso, voixPerso} from './voix.mjs';
import {genererDing, genererMusique} from './musique.mjs';
// Pas de tiret cadratin (« — ») dans les textes ni les descriptions : remplacé par une virgule
const sansTirets = (x) => (typeof x === 'string' ? x.replace(/\s*—\s*/g, ', ').replace(/\s+–\s+/g, ', ').replace(/^, /gm, '')
  : Array.isArray(x) ? x.map(sansTirets) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, sansTirets(v)])) : x);

const racine = path.resolve(import.meta.dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(racine, 'config.json'), 'utf8'));
const args = process.argv.slice(2);
const aujourdhui = new Date().toISOString().slice(0, 10);
const fichier = path.resolve(args.find((a) => a.endsWith('.json')) ?? path.join(racine, 'data', `${aujourdhui}.json`));
if (!fs.existsSync(fichier)) throw new Error(`Script introuvable : ${fichier}`);
const script = JSON.parse(fs.readFileSync(fichier, 'utf8'));
const cle = path.basename(fichier, '.json');

// Vérifications simples avant de lancer un long rendu
const GABARITS = ['choc', 'titreChoc', 'titreInfo', 'entreprise', 'chiffre', 'comparaison', 'chronologie', 'citation', 'pointsCles', 'fin', 'vrai'];
script.scenes.forEach((s, i) => {
  if (!GABARITS.includes(s.gabarit)) throw new Error(`Scène ${i + 1} : gabarit inconnu « ${s.gabarit} » (possibles : ${GABARITS.join(', ')})`);
  if (s.info && !s.source) console.warn(`⚠ Scène ${i + 1} : pas de source. Une info doit toujours citer sa source.`);
});
if (script.statut === 'exemple' || script.statut === 'brouillon') console.warn(`⚠ Statut « ${script.statut ?? 'brouillon'} » : la vidéo portera un bandeau rouge (mets "statut": "valide" après relecture).`);

// Musique (facultative) : un fichier différent chaque jour parmi ceux de public/music
const dossierMusique = path.join(racine, 'public/music');
const musiques = fs.existsSync(dossierMusique) ? fs.readdirSync(dossierMusique).filter((f) => /\.(mp3|wav|m4a)$/i.test(f)).sort() : [];
// décalé selon l'édition : la voix et la musique changent entre le matin, midi et le soir
const numJour = Math.floor(new Date(`${script.date}T12:00:00Z`) / 86400000) + ({midi: 1, soir: 2}[script.edition] ?? 0);

// « L'info choc » : pas de voix, une musique rythmée créée par le code (aucun droit d'auteur)
const CHOC = script.edition === 'choc';
const VRAI = script.edition === 'vrai'; // « La tech en vrai » : petite scène drôle sur un téléphone
// L'info choc est toujours une vidéo (une des plus vues sur YouTube) ; image fixe seulement si on la demande (« format »: "image" ou --format image)
// (« format » dans le script, ou --format image|video, pour forcer)
const formatImpose = args.includes('--format') ? args[args.indexOf('--format') + 1] : script.format;
const IMAGE = CHOC && formatImpose === 'image';
let musiqueChoc = null;
if (CHOC && !IMAGE) {
  genererMusique('pulse', 12.2, `${script.date}-choc`, path.join(racine, 'public', 'musique', `${cle}.wav`));
  musiqueChoc = `musique/${cle}.wav`;
}

// Voix off : Denise et Henri en alternance selon la date (ou "voix" imposée dans le script)
let voix = null;
if (!CHOC && config.voix?.active !== false && !args.includes('--sans-voix')) {
  const liste = [config.voix?.edge?.voix ?? 'fr-FR-DeniseNeural'].flat();
  const nomVoix = script.voix ?? liste[numJour % liste.length];
  if (/Multilingual/i.test(nomVoix)) throw new Error(`${nomVoix} est une voix multilingue : elle lit certains mots à l'anglaise. Choisis une voix française.`);
  const conf = {...config, voix: {...config.voix, edge: {...config.voix?.edge, voix: nomVoix}}};
  // voix Gemini : seulement avec --voix-gemini (essai) ; femme si la voix du jour est Denise, homme si c'est Henri
  // voix Gemini : avec --voix-gemini, ou une vidéo sur deux si config.voix.gemini.melange (variété : voix habituelle / Gemini)
  const avecGemini = !VRAI && (args.includes('--voix-gemini') || (config.voix?.gemini?.melange === true && numJour % 2 === 1));
  if (avecGemini) conf.voix.gemini = {voix: /Henri/.test(nomVoix) ? 'Charon' : 'Kore', ...config.voix?.gemini};
  const dossierPublic = path.join(racine, 'public');
  fs.rmSync(path.join(dossierPublic, 'voix', cle), {recursive: true, force: true});
  const moteur = await creerMoteur(conf);
  // ta voix (enregistrée dans le Studio) : seulement avec --ma-voix (essai) ou une fois activée dans config.json
  let perso = args.includes('--ma-voix') || config.voix?.perso === true ? voixPerso(numJour) : null;
  if (perso) console.log(`🎙  Ta voix : ${[perso.debut && 'début', perso.fin && 'fin'].filter(Boolean).join(' et ')}`);
  // tes lectures de cette vidéo (bouton « Refaire avec ma voix ») : seulement avec --lecture (essai)
  const lecture = args.includes('--lecture') ? lecturePerso(cle) : null;
  if (lecture) { perso = {...(perso ?? {}), lecture}; console.log(`🎙  Tes lectures : parties ${Object.keys(lecture).join(', ')}`); }
  voix = await genererScenes(moteur, script.scenes, dossierPublic, cle, conf, perso);
  console.log(`🎙  Voix prête (${moteur.nom() === 'edge' ? nomVoix : moteur.nom().startsWith('Gemini') ? moteur.nom() : 'Piper, secours'})`);
}

// Pas de fichier dans public/music : une musique de fond discrète créée par le code (aucun droit d'auteur),
// différente chaque jour (« musiqueFond »: false dans config.json pour l'enlever)
let musiqueFond = null;
if (!CHOC && !musiques.length && config.musiqueFond !== false) {
  // fond qui change selon le jour et l'édition : rythmé, lo-fi, électro douce, cosmos
  const AMBIANCES = config.ambiances ?? ['fond', 'lofi', 'electro', 'cosmos'];
  const ambiance = script.ambianceMusique ?? AMBIANCES[numJour % AMBIANCES.length];
  console.log(`🎵 Ambiance : ${ambiance}`);
  genererMusique(ambiance, 120, cle, path.join(racine, 'public', 'musique', `fond-${cle}.wav`));
  musiqueFond = `musique/fond-${cle}.wav`;
}
const inputProps = {
  ...script, nom: config.nom, compte: config.compte, voix,
  musique: CHOC ? musiqueChoc : musiques.length ? `music/${musiques[numJour % musiques.length]}` : musiqueFond,
};
if (VRAI) { genererDing(path.join(racine, 'public', 'musique', 'ding.wav')); inputProps.ding = 'musique/ding.wav'; }
// vraies photos en fond : seulement avec --photos (essai)
// photos : avec --photos, ou une vidéo sur deux si config.photos.melange (décalé par rapport à la voix : 4 combinaisons)
if (!VRAI && args.includes('--photos') || !VRAI && (!CHOC && config.photos?.melange === true && Math.floor(numJour / 2) % 2 === 0)) {
  const {chercherPhotos} = await import('./photos.mjs');
  inputProps.photos = await chercherPhotos({
    textes: script.scenes.map((s) => [s.titre, s.voix].filter(Boolean).join(' — ').slice(0, 300) || JSON.stringify(s).slice(0, 200)),
    dossierPublic: path.join(racine, 'public'), cle, graine: numJour, defaut: 'technology abstract',
    consigne: 'Vidéo d’actualité tech pour un public africain francophone : photos de technologie, d’objets, de lieux ou de personnes au travail (en Afrique quand c’est le sujet).',
  });
}

const serveUrl = await bundle({entryPoint: path.join(racine, 'src/index.ts')});
const navigateur = process.env.CHROME_PATH || null;
Object.assign(inputProps, sansTirets(inputProps)); // textes affichés sans tiret cadratin
const composition = await selectComposition({serveUrl, id: IMAGE ? 'ChocImage' : CHOC ? 'Choc' : VRAI ? 'Vrai' : 'Actu', inputProps, browserExecutable: navigateur});
fs.mkdirSync(path.join(racine, 'out'), {recursive: true});

const sources = [...new Map(script.scenes.filter((s) => s.source).map((s) => [s.source.nom, s.source])).values()];
const seo = seoTech({date: script.date, titres: [script.titreYoutube, ...(script.motsTitres ?? []), ...script.scenes.filter((x) => x.info || CHOC).map((x) => x.titre)]});
if (VRAI) {
  // pas une actualité : une scène drôle et une astuce
  seo.entete = 'La tech en vrai : une petite scène que tout le monde a vécue, puis une vraie astuce.';
  seo.motsCles = motsCles([...(script.motsTitres ?? []), 'astuce téléphone', 'astuce smartphone', 'humour tech', 'humour afrique', 'sketch', 'tech afrique', 'Tech en 60']);
  seo.hashtags = seo.hashtags.replace('#actutech', '#humour #astuce');
}
const piedDePage = `🔔 Abonne-toi : chaque jour, la tech et l'IA expliquées simplement.\n\n${config.lienChaines ? `🔗 Toutes nos chaînes : ${config.lienChaines}\n\n` : ''}${seo.hashtags}`;
const listeSources = sources.map((s) => `• ${s.nom}${s.date ? ` (${s.date})` : ''}${s.url ? ` : ${s.url}` : ''}${s.via ? `\n  (relayé par ${s.via}${s.viaUrl ? ` : ${s.viaUrl}` : ''})` : ''}`).join('\n');
if (IMAGE) {
  // image fixe 1080×1350 (le format portrait accepté par Instagram), prise quand tout est affiché
  const sortie = path.join(racine, 'out', `${cle}.jpg`);
  await renderStill({composition, serveUrl, output: sortie, frame: 300, inputProps, browserExecutable: navigateur, imageFormat: 'jpeg', jpegQuality: 92});
  fs.writeFileSync(sortie.replace('.jpg', '.json'), JSON.stringify(sansTirets({
    titre: script.titreYoutube ?? 'L’info choc',
    edition: script.edition, format: 'image',
    description: `${seo.entete}\n\n${[script.scenes[0]?.titre, script.scenes[0]?.contexte].filter(Boolean).join('\n')}\n\nSources :\n${listeSources}\n\n${piedDePage}`,
    motsCles: seo.motsCles,
    statut: script.statut ?? 'brouillon',
    fichier: path.basename(sortie),
    apercuSec: Math.round((Math.min(CHOC ? 150 : 45, composition.durationInFrames - 1) / 30) * 10) / 10, // aperçu (changeable dans le Studio)
  }), null, 2));
  console.log(`✔ ${sortie} (image)`);
} else if (args.includes('--apercu')) {
  const dossier = path.join(racine, 'out', 'apercu');
  fs.mkdirSync(dossier, {recursive: true});
  const n = Number(args[args.indexOf('--apercu') + 1]) || 12;
  for (let k = 0; k < n; k++) {
    const frame = Math.min(composition.durationInFrames - 1, Math.round(((k + 0.6) / n) * composition.durationInFrames));
    const sortie = path.join(dossier, `${cle}-${String(frame).padStart(4, '0')}.png`);
    await renderStill({composition, serveUrl, output: sortie, frame, inputProps, browserExecutable: navigateur});
  }
  console.log(`✔ Aperçu : ${dossier}`);
} else {
  const sortie = path.join(racine, 'out', `${cle}.mp4`);
  let dernier = -1;
  await renderMedia({
    composition, serveUrl, codec: 'h264', outputLocation: sortie, inputProps, browserExecutable: navigateur, x264Preset: 'veryfast',
    onProgress: ({progress}) => { const p = Math.floor(progress * 10); if (p !== dernier) { dernier = p; process.stdout.write(`${p * 10}% `); } },
  });
  // Couverture : l'image du titre-choc (le début), pour que YouTube ne prenne pas la fin comme miniature
  try {
    await renderStill({composition, serveUrl, output: sortie.replace('.mp4', '.jpg'), frame: Math.min(CHOC ? 150 : 45, composition.durationInFrames - 1), inputProps,
      browserExecutable: navigateur, imageFormat: 'jpeg', jpegQuality: 90});
    console.log(`🖼  Couverture : ${path.basename(sortie.replace('.mp4', '.jpg'))}`);
  } catch (e) { console.warn(`⚠ Couverture non créée : ${e.message}`); }
  // Métadonnées pour la publication : les sources sont toujours listées dans la description
  fs.writeFileSync(sortie.replace('.mp4', '.json'), JSON.stringify(sansTirets({
    titre: script.titreYoutube ?? `Tes 3 infos tech du jour`,
    edition: script.edition ?? 'matin',
    description: `${seo.entete}\n\n${CHOC ? [script.scenes[0]?.titre, script.scenes[0]?.contexte].filter(Boolean).join('\n') : VRAI ? script.scenes.find((s) => s.ecran === 'astuce')?.voix ?? '' : script.scenes.filter((s) => s.voix).map((s) => s.voix).slice(1, -1).join(' ')}\n\n${listeSources ? `Sources :\n${listeSources}\n\n` : ''}${piedDePage}`,
    motsCles: seo.motsCles,
    statut: script.statut ?? 'brouillon',
    fichier: path.basename(sortie),
  }), null, 2));
  console.log(`\n✔ ${sortie} (${(composition.durationInFrames / composition.fps).toFixed(1)} s)`);
}
