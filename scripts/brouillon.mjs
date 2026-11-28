// Récupère les titres tech et IA des dernières heures dans les flux RSS (data/flux.json)
// et les enregistre dans brouillons/AAAA-MM-JJ.json. L'app « Studio » les affiche pour que tu choisisses tes 3 infos.
// Usage : node scripts/brouillon.mjs [--heures 36] [--date AAAA-MM-JJ]
import {XMLParser} from 'fast-xml-parser';
import fs from 'node:fs';
import path from 'node:path';
import {choisirSujets} from './selection.mjs';

const racine = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const opt = (nom, defaut) => (args.includes(nom) ? args[args.indexOf(nom) + 1] : defaut);
const HEURES = Number(opt('--heures', 36));
const date = opt('--date', new Date().toISOString().slice(0, 10));
const MAX_PAR_FLUX = 10;

const flux = JSON.parse(fs.readFileSync(path.join(racine, 'data/flux.json'), 'utf8'));
const parser = new XMLParser({ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#t', cdataPropName: false, processEntities: true, htmlEntities: true});

const MOTS_AFRIQUE = /\b(afrique|africa|african|africain|africaine|togo|lomé|bénin|benin|nigeria|nigérian|kenya|ghana|sénégal|senegal|côte d'ivoire|ivory coast|cameroun|cameroon|rwanda|éthiopie|ethiopia|égypte|egypt|maroc|morocco|tunisie|algérie|afrique du sud|south africa|mali|burkina|niger|congo|rdc|gabon|tanzanie|tanzania|ouganda|uganda|m-pesa|mobile money|cedeao|ecowas|uemoa)\b/i;
const MOTS_IA = /\b(ia|ai|intelligence artificielle|artificial intelligence|openai|chatgpt|gpt-\d|gemini|claude|anthropic|mistral|llama|llm|deepseek|copilot|machine learning|apprentissage|chatbot|agent|agents|nvidia|deepfake|modèle de langage|generative|génératif|générative)\b/i;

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
    return [brut].flat().slice(0, MAX_PAR_FLUX).map((it) => {
      const titre = nettoyer(it.title);
      const resume = couper(nettoyer(it.description ?? it.summary ?? it['content:encoded'] ?? it.content ?? ''), 420);
      const lien = texte(it.link) && typeof it.link !== 'object' ? texte(it.link) : lienAtom(it.link) || texte(it.guid);
      const quand = new Date(texte(it.pubDate ?? it.published ?? it.updated ?? it['dc:date']));
      const tout = `${titre} ${resume}`;
      return {
        titre, resume, lien, source: f.nom, langue: f.langue,
        date: Number.isNaN(quand.getTime()) ? null : quand.toISOString(),
        afrique: !!f.afrique || MOTS_AFRIQUE.test(tout),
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
    const recents = r.value.filter((it) => it.titre && (!it.date || new Date(it.date).getTime() >= limite));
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
items = items.map((it, i) => ({id: `${date}-${String(i + 1).padStart(3, '0')}`, ...it}));

// Sélection automatique des 3 sujets du jour (note + raisons pour chaque titre)
const {selection, infos} = choisirSujets(items);
items = items.map((it) => ({...it, ...infos.get(it.id)}));

const sortie = path.join(racine, 'brouillons', `${date}.json`);
fs.mkdirSync(path.dirname(sortie), {recursive: true});
fs.writeFileSync(sortie, JSON.stringify({date, genere: new Date().toISOString(), heures: HEURES, flux: etat, selection, items}, null, 2));

for (const e of etat) console.log(`${e.ok ? '✔' : '✖'} ${e.source.padEnd(24)} ${e.ok ? `${e.nombre} titre(s)` : e.erreur}`);
console.log(`\n${items.length} titres (${items.filter((i) => i.afrique).length} Afrique, ${items.filter((i) => i.ia).length} IA) → ${sortie}`);
console.log('\n✨ Sélection proposée :');
for (const id of selection) { const it = items.find((i) => i.id === id); console.log(`  • [${it.note}] ${it.titre} (${it.source}) : ${it.raisons.join(', ')}`); }
