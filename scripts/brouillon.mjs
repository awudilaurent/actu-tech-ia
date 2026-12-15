// Récupère les titres tech et IA des dernières heures dans les flux RSS (data/flux.json)
// et les enregistre dans brouillons/AAAA-MM-JJ.json. L'app « Studio » les affiche pour que tu choisisses tes 3 infos.
// Usage : node scripts/brouillon.mjs [--edition matin|midi|soir] [--heures 36] [--date AAAA-MM-JJ]
// Éditions : matin = 3 infos (dont 1 Afrique) ; midi = « Le Zoom » (1 info en profondeur) ; soir = « Le Flash » (5 infos express).
// Midi et soir écartent les sujets déjà traités plus tôt dans la journée.
import {XMLParser} from 'fast-xml-parser';
import fs from 'node:fs';
import path from 'node:path';
import {dejaRacontes, memoire} from './repetitions.mjs';
import {choisirSujets, motsCles} from './selection.mjs';

const racine = path.resolve(import.meta.dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(racine, 'config.json'), 'utf8'));
const args = process.argv.slice(2);
const opt = (nom, defaut) => (args.includes(nom) ? args[args.indexOf(nom) + 1] : defaut);
const date = opt('--date', new Date().toISOString().slice(0, 10));
const EDITION = opt('--edition', 'matin');
if (!['matin', 'midi', 'soir', 'choc'].includes(EDITION)) throw new Error(`Édition inconnue : ${EDITION}`);
const cleEdition = EDITION === 'matin' ? date : `${date}-${EDITION}`;
// Angle de l'édition : le matin, « Ce que ça change pour toi » (un sujet qui te touche) 3 jours sur 4, et les 3 infos
// habituelles 1 jour sur 4 ; le Zoom de midi explique une fonction d'IA utile (config.json : pourToiMatin, zoomIA)
const numJour = Math.floor(new Date(`${date}T12:00:00Z`).getTime() / 86400000);
const ANGLE = args.includes('--pour-toi') ? 'pourToi'
  : EDITION === 'matin' && config.pourToiMatin && numJour % 4 !== 0 ? 'pourToi'
  : EDITION === 'midi' && config.zoomIA ? 'ia' : null;
const HEURES = Number(opt('--heures', {matin: 36, midi: ANGLE === 'ia' ? 72 : 20, soir: 16, choc: 24}[EDITION]));
// Titres déjà traités aujourd'hui (éditions précédentes) : à écarter
// et sujets des 7 jours d'avant : voir repetitions.mjs
const MAX_PAR_FLUX = 10;

const flux = JSON.parse(fs.readFileSync(path.join(racine, 'data/flux.json'), 'utf8'));
const parser = new XMLParser({ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#t', cdataPropName: false, processEntities: true, htmlEntities: true});

const MOTS_AFRIQUE = /(?<![\p{L}\d])(afrique|africa|african|africain\p{L}*|panafricain\p{L}*|togo\p{L}*|lomé|bénin|benin|cotonou|nigeria\p{L}*|nigérian\p{L}*|lagos|abuja|kenya\p{L}*|nairobi|ghana\p{L}*|accra|sénégal\p{L}*|senegal\p{L}*|dakar|côte d.ivoire|ivoirien\p{L}*|ivory coast|abidjan|cameroun\p{L}*|cameroon\p{L}*|douala|yaoundé|rwanda\p{L}*|kigali|éthiopie|ethiopia\p{L}*|addis|égypte|egypt\p{L}*|le caire|cairo|maroc|marocain\p{L}*|morocco|casablanca|tunisie|tunisien\p{L}*|tunisia|algérie|algérien\p{L}*|algeria|afrique du sud|sud-africain\p{L}*|south africa\p{L}*|johannesburg|cape town|mali|malien\p{L}*|bamako|burkina\p{L}*|ouagadougou|niger|niamey|congo\p{L}*|kinshasa|brazzaville|rdc|gabon\p{L}*|libreville|tanzanie|tanzania\p{L}*|dar es salaam|ouganda|uganda\p{L}*|kampala|zambie|zambia\p{L}*|zimbabwe\p{L}*|mozambique|angola\p{L}*|namibie|namibia\p{L}*|botswana|madagascar|malgache\p{L}*|mauritius|guinée|conakry|sierra leone|liberia|tchad|soudan|sudan|somalie|somalia|djibouti|libye|libya|mauritanie|mauritania|cap-vert|gambie|gambia|m-pesa|mobile money|cedeao|ecowas|uemoa|zlecaf|afcfta|union africaine|african union|smart africa|afreximbank|safaricom|jumia|flutterwave|paystack|wave money|moov africa|airtel africa|orange (?:afrique|money)|mtn)(?![\p{L}\d])/iu;
// Médias généralistes (économie africaine…) : on ne garde que ce qui parle de tech
const MOTS_TECH = /\b(tech|technologie|numérique|digital|digitale|internet|télécom|télécoms|telecom|opérateur|mobile money|paiement mobile|fintech|startup|start-up|intelligence artificielle|ia|ai|données|data|cyber|cybersécurité|fibre|satellite|5g|4g|smartphone|application|plateforme|logiciel|cloud|e-commerce|électronique|ordinateur|réseau social|réseaux sociaux|innovation|robot|drone|crypto|blockchain|software|app)\b/i;
const MOTS_IA = /\b(ia|ai|intelligence artificielle|artificial intelligence|openai|chatgpt|gpt-\d|gemini|claude|anthropic|mistral|llama|llm|deepseek|copilot|machine learning|apprentissage|chatbot|agent IA|agents IA|AI agents?|agent d.IA|agents d.IA|agentique|agentic|nvidia|deepfake|modèle de langage|generative|génératif|générative)\b/i;

const texte = (v) => {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return texte(v[0]);
  return texte(v['#t'] ?? '');
};
const nettoyer = (html) => texte(html)
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&rsquo;/g, "'")
  .replace(/\s+/g, ' ').trim();
const couper = (s, n) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}…` : s);
const lienAtom = (l) => {
  const liste = [l].flat().filter(Boolean);
  const alt = liste.find((x) => !x['@rel'] || x['@rel'] === 'alternate') ?? liste[0];
  return typeof alt === 'string' ? alt : alt?.['@href'] ?? '';
};

const lireFlux = async (f) => {
  const ctrl = new AbortController();
  const minuterie = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(f.url, {signal: ctrl.signal, headers: {'User-Agent': 'Mozilla/5.0 (compatible; TechEn60-RSS/1.0)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml'}});
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = parser.parse(await res.text());
    const brut = xml.rss?.channel?.item ?? xml['rdf:RDF']?.item ?? xml.feed?.entry ?? [];
    const dateDe = (it) => new Date(texte(it.pubDate ?? it.published ?? it.updated ?? it['dc:date'])).getTime() || 0;
    return [brut].flat().sort((a, b) => dateDe(b) - dateDe(a)).slice(0, f.filtreTech ? 30 : MAX_PAR_FLUX).map((it) => {
      const titre = nettoyer(it.title);
      const resume = couper(nettoyer(it.description ?? it.summary ?? it['content:encoded'] ?? it.content ?? ''), 420);
      const lien = texte(it.link) && typeof it.link !== 'object' ? texte(it.link) : lienAtom(it.link) || texte(it.guid);
      const quand = new Date(texte(it.pubDate ?? it.published ?? it.updated ?? it['dc:date']));
      const tout = `${titre} ${resume}`;
      return {
        titre, resume, lien, source: f.nom, langue: f.langue, ...(f.officiel ? {officiel: true} : {}), ...(f.fun ? {fun: true} : {}),
        date: Number.isNaN(quand.getTime()) ? null : quand.toISOString(),
        afrique: !!f.afrique || MOTS_AFRIQUE.test(tout),
        afriqueTexte: MOTS_AFRIQUE.test(tout), // l'info parle de l'Afrique (et pas seulement : publiée par un média africain)
        ia: !!f.ia || MOTS_IA.test(tout),
      };
    });
  } finally {
    clearTimeout(minuterie);
  }
};

const limite = Date.now() - HEURES * 3600 * 1000;
const resultats = await Promise.allSettled(flux.map(lireFlux));
const etat = [];
let items = [];
resultats.forEach((r, i) => {
  if (r.status === 'fulfilled') {
    const recents = r.value.filter((it) => it.titre && (!it.date || new Date(it.date).getTime() >= limite))
      .filter((it) => !flux[i].filtreTech || MOTS_TECH.test(`${it.titre} ${it.resume}`)).slice(0, MAX_PAR_FLUX);
    items.push(...recents);
    etat.push({source: flux[i].nom, ok: true, nombre: recents.length});
  } else {
    etat.push({source: flux[i].nom, ok: false, erreur: String(r.reason?.message ?? r.reason).slice(0, 120)});
  }
});

// Doublons : même titre (sans accents ni ponctuation)
const cle = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const vus = new Set();
items = items.filter((it) => { const k = cle(it.titre); if (vus.has(k)) return false; vus.add(k); return true; });
items.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
items = items.map((it, i) => ({id: `${cleEdition}-${String(i + 1).padStart(3, '0')}`, ...it}));

// Sélection automatique des 3 sujets du jour (note + raisons pour chaque titre)
const passe = memoire(date, EDITION);
const titresDe = (filtre) => passe.filter(filtre).map((p) => p.article);
const exclure = titresDe((p) => p.jours === 0);
const recents = titresDe((p) => p.jours === 1 || p.jours === 2);
const semaine = titresDe((p) => p.jours > 0);
const reglages = {...{
  matin: ANGLE === 'pourToi' ? {zoom: true, exclure, recents, frais: 2} : {exclure, recents},
  choc: {zoom: true, choc: true, exclure, recents, frais: 1.5},
  midi: {zoom: true, exclure, recents, frais: 2},
  soir: {nbTech: 3, nbAfrique: 1, nbFun: 1, exclure, recents, frais: 2},
}[EDITION], semaine, pourToi: ANGLE === 'pourToi', fonctionIA: ANGLE === 'ia', divertissant: process.argv.includes('--divertissant') || config.divertissant === true};
// 1er choix par mots-clés, puis l'IA relit les mieux notés (remplaçants et infos africaines compris) et écarte ce qui a déjà été raconté
let {selection, infos} = choisirSujets(items, reglages);
const parNote = [...items].filter((it) => infos.get(it.id).note > -50).sort((a, b) => infos.get(b.id).note - infos.get(a.id).note);
const aRelire = [...new Set([...parNote.slice(0, 30), ...parNote.filter((it) => it.afrique).slice(0, 12)])];
const repetes = await dejaRacontes(aRelire, passe);
if (repetes.size) {
  // les autres articles du même groupe (même sujet, autre média) partent avec
  const groupes = new Map([...repetes].map(([id, raison]) => [infos.get(id).groupe, raison]));
  for (const it of items) if (!repetes.has(it.id) && groupes.has(infos.get(it.id).groupe)) repetes.set(it.id, groupes.get(infos.get(it.id).groupe));
  for (const it of aRelire) if (repetes.has(it.id)) console.log(`  ♻ écarté : ${it.titre.slice(0, 80)} (${repetes.get(it.id)})`);
  ({selection, infos} = choisirSujets(items, {...reglages, repetes}));
}
items = items.map((it) => ({...it, ...infos.get(it.id)}));
// Rattachement prudent : même groupe ET au moins 2 mots-clés communs dont un « rare » (pas un nom à la mode ce jour-là,
// comme « Jensen Huang » cité dans 7 articles différents) et sans compter le nom de la source officielle elle-même
const frequence = new Map();
for (const it of items) for (const m of motsCles(it.titre)) frequence.set(m, (frequence.get(m) ?? 0) + 1);
const rare = (m) => (frequence.get(m) ?? 0) <= Math.max(3, items.length * 0.02);
const memeAnnonce = (media, off) => {
  const nomSource = motsCles(off.source);
  const a = motsCles(media.titre); const b = motsCles(off.titre);
  const communs = [...a].filter((m) => b.has(m) && !nomSource.has(m));
  // chaque titre cite une entreprise que l'autre ne cite pas (« AWS et OpenAI » / « AWS et Anthropic ») : ce n'est pas la même annonce
  const propresA = [...(a.forts ?? [])].filter((m) => !nomSource.has(m) && !b.has(m));
  const propresB = [...(b.forts ?? [])].filter((m) => !nomSource.has(m) && !a.has(m));
  if (propresA.length && propresB.length) return false;
  return communs.length >= 2 && communs.some(rare);
};
const officiels = items.filter((it) => it.officiel);
items = items.map((it) => {
  const o = !it.officiel && officiels.find((x) => x.groupe === it.groupe && memeAnnonce(it, x));
  return o ? {...it, officielLie: {nom: o.source, url: o.lien, titre: o.titre, resume: o.resume}} : it;
});

const sortie = path.join(racine, 'brouillons', `${cleEdition}.json`);
fs.mkdirSync(path.dirname(sortie), {recursive: true});
fs.writeFileSync(sortie, JSON.stringify({date, edition: EDITION, angle: ANGLE, exclus: exclure, genere: new Date().toISOString(), heures: HEURES, flux: etat, selection, items}, null, 2));

for (const e of etat) console.log(`${e.ok ? '✔' : '✖'} ${e.source.padEnd(24)} ${e.ok ? `${e.nombre} titre(s)` : e.erreur}`);
console.log(`\n${items.length} titres (${items.filter((i) => i.afrique).length} Afrique, ${items.filter((i) => i.ia).length} IA) → ${sortie}`);
console.log('\n✨ Sélection proposée :');
for (const id of selection) { const it = items.find((i) => i.id === id); console.log(`  • [${it.note}] ${it.titre} (${it.source}) : ${it.raisons.join(', ')}`); }
