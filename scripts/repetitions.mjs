// Anti-répétition : la mémoire de ce que les vidéos ont déjà raconté ces 7 derniers jours (toutes les éditions, info choc comprise),
// et une IA qui compare le SENS (deux articles sur la même annonce, écrits autrement ou en anglais, comptent pour un seul sujet).
// Un sujet ne revient que s'il y a un fait nouveau depuis. Sans Gemini, il reste la comparaison par mots-clés de selection.mjs.
import fs from 'node:fs';
import path from 'node:path';
import {demanderGemini} from './gemini-rapide.mjs';

const racine = path.resolve(import.meta.dirname, '..');
const EDITIONS = ['matin', 'choc', 'midi', 'soir'];
const jourAvant = (date, n) => new Date(new Date(`${date}T12:00:00Z`).getTime() - n * 86400000).toISOString().slice(0, 10);

// Infos déjà racontées : [{cle, jours, article, titre, dit}], de la plus récente à la plus ancienne
export const memoire = (date, edition, jours = 7) => {
  const res = [];
  for (let j = 0; j <= jours; j++) for (const e of [...EDITIONS].reverse()) {
    if (j === 0 && e === edition) continue; // l'édition qu'on est en train d'écrire (ou de refaire)
    const cle = `${jourAvant(date, j)}${e === 'matin' ? '' : `-${e}`}`;
    let sc;
    try { sc = JSON.parse(fs.readFileSync(path.join(racine, 'data', `${cle}.json`), 'utf8')); } catch { continue; }
    (sc.auto?.titres ?? []).forEach((article, k) => {
      const scenes = (sc.scenes ?? []).filter((s) => s.info === k + 1);
      res.push({cle, jours: j, article: article ?? '', titre: scenes[0]?.titre ?? '', dit: scenes.map((s) => s.voix ?? s.contexte).filter(Boolean).join(' ').slice(0, 320)});
    });
  }
  return res;
};

// Rend les articles à écarter : Map(id → raison)
export const dejaRacontes = async (items, passe) => {
  const res = new Map();
  if (!passe.length || !items.length || !process.env.GEMINI_API_KEY) return res;
  try {
    const r = await demanderGemini('verificateur', {
      temperature: 0,
      format: {type: 'object', required: ['repetitions'], properties: {repetitions: {type: 'array', items: {type: 'object', required: ['article', 'deja', 'fait_nouveau'],
        properties: {article: {type: 'string'}, deja: {type: 'string'}, fait_nouveau: {type: 'string'}}}}}},
      messages: [{content: 'Tu gères le planning d’une chaîne d’actualité tech. Ton rôle : éviter que les abonnés voient deux fois la même histoire.'}, {content: `DÉJÀ RACONTÉ ces derniers jours :
${passe.map((p, i) => `D${i + 1}. [${p.cle}] ${p.titre} (article : ${p.article}). ${p.dit}`).join('\n')}

ARTICLES CANDIDATS :
${items.map((it, i) => `A${i + 1}. ${it.titre}${it.resume ? ` : ${it.resume.slice(0, 220)}` : ''}`).join('\n')}

Liste les articles candidats qui racontent une histoire DÉJÀ RACONTÉE : la même annonce, la même mise à jour (ou une partie de cette mise à jour), le même produit présenté de la même façon, le même événement, la même décision, même si les mots ou la langue changent.
La même entreprise ne suffit pas : deux annonces différentes de Google sont deux histoires.
"fait_nouveau" : si l'article apporte un événement survenu DEPUIS et absent de ce qui a été raconté (la loi est votée, le service ouvre dans un nouveau pays, la panne est réparée), décris-le en 5 à 12 mots. Un simple détail en plus, un test, un avis ou un rappel n'est pas un fait nouveau : écris "".
Réponds en JSON : {"repetitions": [{"article": "A3", "deja": "D1", "fait_nouveau": ""}]} ; liste vide si rien ne se répète.`}]});
    const num = (t) => Number(String(t).replace(/\D/g, ''));
    const paires = (r.repetitions ?? []).map((x) => ({it: items[num(x.article) - 1], p: passe[num(x.deja) - 1], fait_nouveau: x.fait_nouveau})).filter((x) => x.it && x.p);
    if (!paires.length) return res;
    // Contre-vérification : sur une longue liste, l'IA se trompe parfois de numéro ; on relit chaque paire face à face
    const c = await demanderGemini('verificateur', {
      temperature: 0,
      format: {type: 'object', required: ['paires'], properties: {paires: {type: 'array', items: {type: 'object', required: ['numero', 'fait_commun', 'meme_histoire'],
        properties: {numero: {type: 'integer'}, fait_commun: {type: 'string'}, meme_histoire: {type: 'boolean'}}}}}},
      messages: [{content: 'Tu compares des infos deux par deux, avec rigueur.'}, {content: `${paires.map(({it, p}, i) => `PAIRE ${i + 1}
Vidéo déjà publiée : ${p.titre} (article : ${p.article}). ${p.dit}
Nouvel article : ${it.titre}. ${(it.resume ?? '').slice(0, 220)}`).join('\n\n')}

Pour chaque paire : "fait_commun" = le fait précis raconté par LES DEUX textes (la même annonce, le même produit, la même décision), ou "" s'il n'y en a pas ;
"meme_histoire" = true seulement si ce fait commun est le sujet principal du nouvel article. La même entreprise ou le même thème ne suffit pas.
Réponds en JSON : {"paires": [{"numero": 1, "fait_commun": "…", "meme_histoire": true}]}`}]});
    const confirmees = new Set((c.paires ?? []).filter((x) => x.meme_histoire === true && String(x.fait_commun).trim().length > 8).map((x) => x.numero));
    for (const [i, x] of paires.entries()) {
      const {it, p} = x;
      if (!confirmees.has(i + 1)) continue;
      if (String(x.fait_nouveau ?? '').trim().length > 12) { console.log(`  ↪ suite acceptée : ${it.titre.slice(0, 70)} (nouveau : ${x.fait_nouveau})`); continue; }
      res.set(it.id, `déjà raconté le ${p.cle} : « ${p.titre} »`);
    }
  } catch (e) { console.warn(`  (contrôle des répétitions par l'IA indisponible : ${e.message})`); }
  return res;
};
