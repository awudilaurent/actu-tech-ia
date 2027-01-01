// Vidéo paysage de 3 minutes (16:9) de Tech en 60, à partir de data/longs/<id>.json (écrit par scripts/ecrire-long.mjs).
//   node scripts/long.mjs explique-agent-ia   → out/long-explique-agent-ia.mp4 et out/long-explique-agent-ia.json
// Même mécanique que les vidéos paysage de Verset du jour : plans qui s'enchaînent, mots qui s'allument avec la voix,
// photos libres en fond (Pixabay, Pexels ou Openverse) ou fonds animés, musique créée par le code.
import fs from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {creerMoteur, memeVoix, piste} from './voix.mjs';
import {genererMusique} from './musique.mjs';
import {seoTech} from './seo.mjs';

const racine = path.resolve(import.meta.dirname, '..');
const id = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!id) throw new Error('Donne l’identifiant : node scripts/long.mjs explique-agent-ia');
const config = JSON.parse(fs.readFileSync(path.join(racine, 'config.json'), 'utf8'));
const doc = JSON.parse(fs.readFileSync(path.join(racine, 'data', 'longs', `${id}.json`), 'utf8'));
const FPS = 30;
const dossierPublic = path.join(racine, 'public');
const sansTirets = (t) => t.replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim();

export const INFOS = {
  explique: {photos: 'technologie du quotidien, smartphone, ordinateur, personnes au travail', hashtags: '#IA #intelligenceartificielle #tech #expliqué #afrique #techen60'},
  protege: {photos: 'smartphone, sécurité, cadenas, personne qui vérifie un message', hashtags: '#arnaque #cybersécurité #protègetoi #smartphone #afrique #techen60'},
  dossier: {photos: 'technologie, entreprise, ville, personnes, écrans', hashtags: '#tech #IA #actu #dossier #afrique #techen60'},
  semaine: {photos: 'technologie, smartphone, ville moderne, réseau, personnes', hashtags: '#tech #IA #actu #semaine #afrique #techen60'},
  tuto: {photos: 'personne qui utilise un smartphone ou un ordinateur, bureau, étude', hashtags: '#IA #ChatGPT #tuto #astuce #afrique #techen60'},
};

// ---------- Plans à plat ----------
// Racontée comme un film (doc.film) : une phrase = un plan avec sa photo, le titre arrive après la scène, et la fin y revient.
const phrases = (x) => (x.match(/[^.!?…]+[.!?…]+["»\s]*/g) ?? [x]).map((y) => y.trim()).filter(Boolean);
const enPlans = (ph) => {
  const l = [];
  for (const x of ph) { if (l.length && (l.at(-1).length < 28 || x.length < 28) && l.at(-1).length + x.length < 80) l[l.length - 1] += ` ${x}`; else l.push(x); }
  return l.map((voix) => ({k: 'priere', voix, accroche: true}));
};
const introEntiere = doc.sections[0].plans[0].voix;
if (doc.film) {
  const [titre, ...suite] = doc.sections[0].plans;
  const ph = phrases(titre.voix);
  const annonce = ph.pop(); // la dernière phrase annonce le sujet : elle est dite sur l'écran de titre
  doc.sections[0].plans = [...enPlans(ph), {...titre, voix: annonce}, ...suite];
}
for (const s of doc.sections) s.plans = s.plans.flatMap((p) => (p.k === 'retour' ? enPlans(phrases(p.voix)) : [p]));

const plans = [];
const sections = [];
for (const [si, s] of doc.sections.entries()) {
  sections.push({nom: s.nom, fond: s.fond, palette: s.palette});
  for (const p of s.plans) {
    if (p.k === 'liste') {
      p.items.forEach((it, i) => plans.push({section: si, qui: 'denise', voix: it.voix, vis: {k: 'liste', titre: p.titre, numeros: !!p.numeros, items: p.items.map(({t}) => ({t})), actif: i}}));
    } else {
      const {voix, ...vis} = p;
      plans.push({section: si, qui: p.k === 'chapitre' ? 'henri' : 'denise', voix, vis});
    }
  }
}
for (const p of plans) p.voix = sansTirets(p.voix);

// ---------- Voix (Denise explique, Henri annonce les parties) ----------
const edge = (voix, debit) => creerMoteur({voix: {...config.voix, moteur: 'edge', edge: {...config.voix.edge, voix, debit}}});
const moteurs = {denise: await edge('fr-FR-DeniseNeural', '+0%'), henri: await edge('fr-FR-HenriNeural', '+0%')};
const pauses = {virgule: 0, pointVirgule: 0.35, point: 0.5, ...(config.voix?.pauses ?? {})};
fs.rmSync(path.join(dossierPublic, 'voix', `long-${id}`), {recursive: true, force: true});
const motsDatés = (segments) => segments.flatMap((s) => {
  const mots = s.texte.replace(/«\s+/g, '«\u00a0').replace(/\s+([»?!:;])/g, '\u00a0$1').split(/[ \t\n]+/).filter(Boolean);
  const total = mots.reduce((a, m) => a + m.length + 1, 0);
  let c = 0;
  return mots.map((m) => { const t = s.debut + ((s.fin - s.debut) * c) / total; c += m.length + 1; return {m, t}; });
});
const MARGE = {chapitre: 0.8, titre: 1.2, liste: 0.5, fin: 2.5, question: 1.5};
const DEBUT_VOIX = 8;
let t = 0;
await memeVoix(Object.values(moteurs), async () => { t = 0; for (const [i, p] of plans.entries()) {
  const rel = `voix/long-${id}/${String(i).padStart(3, '0')}.wav`;
  const {duree, segments} = await piste(moteurs[p.qui], p.voix, path.join(dossierPublic, rel), pauses);
  p.audio = rel;
  p.mots = motsDatés(segments);
  p.debut = t;
  p.duree = Math.ceil((duree + (MARGE[p.vis.k] ?? 0.7)) * FPS) + DEBUT_VOIX;
  if (p.vis.k === 'chapitre') p.duree = Math.max(p.duree, Math.round(2.5 * FPS));
  t += p.duree;
  process.stdout.write(`\r🎙  Voix ${i + 1}/${plans.length}`);
} });
console.log(`\n⏱  Durée : ${(t / FPS / 60).toFixed(1)} min`);
for (const [si, s] of sections.entries()) {
  const ps = plans.filter((p) => p.section === si);
  s.debut = ps[0].debut;
  s.duree = ps.at(-1).debut + ps.at(-1).duree - s.debut;
}

// ---------- Photos en fond ----------
let photos = null;
let coupes = []; // plans qui remplacent l'écran toutes les 5 secondes environ (demande du 01/01)
const MISES = ['plein', 'gauche', 'cadre', 'bande', 'plein', 'droite', 'loupe'];
if (!process.env.SANS_PHOTOS) {
  const groupes = [];
  let retour = 0; // la scène de fin reprend les photos du début (même lieu, même téléphone)
  for (const [i, p] of plans.entries()) {
    // toutes les vidéos paysage (demande du 01/01 : « plus d'images pour retenir l'attention ») : une nouvelle photo à chaque phrase (au moins 4,5 s chacune)
    if (!p.vis.accroche && ['idee', 'liste', ...(doc.film ? [] : ['titre'])].includes(p.vis.k)) {
      // où couper : à la fin d'une phrase ou à une virgule (de 3 à 7 s), sinon avant un petit mot (« et », « pour », « qui »…), jamais après
      const debuts = [0];
      for (;;) {
        const k0 = debuts.at(-1);
        const age = (k) => p.mots[k].t - (k0 ? p.mots[k0].t : 0);
        if (p.duree / FPS - (k0 ? p.mots[k0].t : 0) < 7.5) break;
        // jamais juste après un mot isolé qui ouvre la phrase suivante (« … la science ? Aujourd'hui, »)
        const isole = (k) => [2, 3].some((n) => /[.!?…]$/.test(p.mots[k - n]?.m ?? '') && !/[.!?…]$/.test(p.mots[k - 1].m));
        const suite = p.mots.map((_, k) => k).filter((k) => k > k0 && !isole(k) && age(k) >= 3 && p.duree / FPS - p.mots[k].t >= 2.8);
        if (!suite.length) break;
        const proche = (l) => (l.length ? l.reduce((a, b) => (Math.abs(age(b) - 5) < Math.abs(age(a) - 5) ? b : a)) : undefined);
        const fin = (motif, max) => proche(suite.filter((k) => age(k) <= max && motif.test(p.mots[k - 1].m)));
        const PETIT = /^(et|ou|mais|pour|qui|que|qu['’].*|dont|où|avec|dans|sur|par|afin|car|comme|sans)$/i;
        const LIE = /^(à|au|aux|de|du|des|d['’].*|la|le|les|l['’]|un|une|et|ou|en|ce|ces|cette|son|sa|ses|ton|ta|tes|qui|que|pour|par|sur|dans|avec|plus|très|est|sont|ne|se)$/i;
        debuts.push(fin(/[.!?…]["»\s]*$/, 7) ?? fin(/[,;:]["»\s]*$/, 7) ?? proche(suite.filter((k) => age(k) >= 3.5 && age(k) <= 7 && PETIT.test(p.mots[k].m) && !LIE.test(p.mots[k - 1].m)))
          ?? proche(suite.filter((k) => !LIE.test(p.mots[k - 1].m))) ?? proche(suite));
      }
      for (const [n, k] of debuts.entries()) {
        const debut = n === 0 ? p.debut : p.debut + DEBUT_VOIX + Math.round(p.mots[k].t * FPS) - 3;
        const mots = p.mots.slice(k, debuts[n + 1] ?? p.mots.length);
        const g = {debut, texte: mots.map((m) => m.m).join(' ')};
        // nouveau plan : l'image et la mise en page changent 
        if (n > 0) g.coupe = {section: p.section, mots: mots.map((m) => ({m: m.m, t: Math.max(0, m.t - p.mots[k].t)})),
          fin: debuts[n + 1] ? p.debut + DEBUT_VOIX + Math.round(p.mots[debuts[n + 1]].t * FPS) - 3 : p.debut + p.duree};
        groupes.push(g);
      }
      continue;
    }
    if (p.vis.k === 'chapitre') { groupes.push({debut: p.debut, texte: `${p.vis.titre} (${doc.titreYoutube}) : ${plans[i + 1]?.voix ?? ''}`}); continue; }
    if (doc.film && p.vis.k === 'titre') { groupes.push({debut: p.debut, texte: `Image forte qui résume le sujet : ${p.vis.titre}. ${p.vis.sous ?? ''}`}); continue; }
    groupes.push({debut: p.debut, accroche: !!p.vis.accroche, section: p.section, texte: p.vis.accroche ? `[FILM] ${p.voix}` : p.voix});
  }
  if (doc.film) for (const g of groupes) if (g.accroche && g.section > 0 && retour < 2 && groupes[retour]?.accroche && groupes[retour].section === 0) g.reprise = retour++;
  const aChercher = groupes.filter((g) => g.reprise === undefined);
  try {
    const {chercherPhotos} = await import('./photos-film.mjs');
    const srcs = await chercherPhotos({
      textes: aChercher.map((g) => g.texte.slice(0, 260)), dossierPublic, cle: `long-${id}`, paysage: true, defaut: 'technology smartphone', requetes: doc.photosChoisies ?? null,
      consigne: `Vidéo d'explication tech pour un public d'Afrique francophone (${INFOS[doc.format].photos}) : ${doc.titreYoutube}. Photos paysage nettes et lumineuses qui évoquent le passage, de préférence avec des personnes africaines, sans logo de marque, sans texte lisible, sans visage effrayant.` + (doc.film ? ' EXCEPTION : les textes marqués [FILM] racontent une scène comme au cinéma ; donne pour chacun le plan de film qui montre cette phrase (cadre serré sur un téléphone dans des mains, personne de dos, chambre le soir, cour, rue, marché africain, taxi-moto…), ambiance de film, lumière réelle.' : ''),
    });
    const srcDe = (g) => srcs[aChercher.indexOf(g.reprise === undefined ? g : groupes[g.reprise])];
    if (srcs) coupes = groupes.filter((g) => g.coupe && srcDe(g)).map((g, k) => ({...g.coupe, debut: g.debut, src: srcDe(g), type: MISES[k % MISES.length]}));
    if (srcs) photos = groupes.map((g) => ({debut: g.debut, src: srcDe(g)})).filter((x, k, l) => x.src && x.src !== l[k - 1]?.src); // même photo deux fois de suite : elle continue, sans fondu
  } catch (e) { console.warn(`⚠ photos : ${e.message} (on garde les fonds animés)`); }
}

if (process.env.PHOTOS_SEULEMENT) { // essai rapide : on regarde les photos sans fabriquer la vidéo
  fs.mkdirSync(path.join(racine, 'out', 'photos'), {recursive: true});
  for (const [k, x] of (photos ?? []).entries()) fs.copyFileSync(path.join(dossierPublic, x.src), path.join(racine, 'out', 'photos', `${String(k).padStart(2, '0')}-${(x.debut / FPS).toFixed(0)}s.jpg`));
  process.exit(0);
}

// ---------- Musique ----------
const STYLES = ['lofi', 'electro', 'cosmos', 'fond'];
const style = STYLES[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % STYLES.length];
genererMusique(style, t / FPS + 2, id, path.join(dossierPublic, 'musique', `long-${id}.wav`));
console.log(`🎵 Musique : ${style}`);

// ---------- Rendu ----------
const inputProps = {plans: plans.map(({section, audio, mots, debut, duree, vis, qui}) => ({section, audio, mots, debut, duree, vis, qui})),
  sections, musique: `musique/long-${id}.wav`, compte: config.compte, total: t, format: doc.format, photos, coupes};
const serveUrl = await bundle({entryPoint: path.join(racine, 'src/index.ts')});
const composition = await selectComposition({serveUrl, id: 'TechLong', inputProps, browserExecutable: process.env.CHROME_PATH || null});
fs.mkdirSync(path.join(racine, 'out'), {recursive: true});
const sortie = path.join(racine, 'out', `long-${id}.mp4`);
let dernier = -1;
await renderMedia({composition, serveUrl, codec: 'h264', outputLocation: sortie, inputProps, browserExecutable: process.env.CHROME_PATH || null,
  x264Preset: 'veryfast', onProgress: ({progress}) => { const p = Math.floor(progress * 100); if (p !== dernier && p % 5 === 0) { dernier = p; console.log(`🎬 ${p} %`); } }});
// Miniature : l'écran de titre une fois affiché en entier (sinon YouTube prend une image au hasard)
const miniature = `long-${id}.jpg`;
const ecranTitre = plans.find((p) => p.vis.k === 'titre') ?? plans[0];
let avecMiniature = false;
try {
  await renderStill({composition, serveUrl, output: path.join(racine, 'out', miniature), frame: ecranTitre.debut + Math.min(ecranTitre.duree - 14, 130), inputProps,
    browserExecutable: process.env.CHROME_PATH || null, imageFormat: 'jpeg', jpegQuality: 88});
  avecMiniature = true;
} catch (e) { console.warn(`⚠ Miniature non créée : ${e.message}`); }
const chapitres = sections.map((s) => `${new Date((s.debut / FPS) * 1000).toISOString().slice(14, 19)} ${s.nom}`);
const question = plans.find((p) => p.vis.k === 'question');
const seo = seoTech({format: doc.format, titres: [doc.titreYoutube, ...(doc.format === 'semaine' ? sections.map((s) => s.nom) : [])]});
const description = `${sansTirets(introEntiere)}\n\n${chapitres.join('\n')}\n\n${question ? `💬 ${question.vis.texte} Réponds en commentaire.\n\n` : ''}${doc.sources?.length ? `Sources :\n${doc.sources.join('\n')}\n\n` : ''}${config.lienChaines ? `🔗 Toutes nos chaînes : ${config.lienChaines}\n\n` : ''}🔔 Abonne-toi : chaque jour, la tech et l'IA expliquées simplement.\n\n${seo.hashtags} #techen60`;
fs.writeFileSync(path.join(racine, 'out', `long-${id}.json`), JSON.stringify({id, format: doc.format, titre: doc.titreYoutube, fichier: `long-${id}.mp4`, duree: t / FPS,
  chapitres, description, motsCles: seo.motsCles, ...(avecMiniature ? {miniature} : {})}, null, 2));
console.log(`✅ ${sortie}`);
