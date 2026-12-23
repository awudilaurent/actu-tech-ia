// La blague d'ouverture : une seule phrase, une situation que le spectateur a déjà vécue, puis on donne l'info.
// Étape à part, APRÈS la rédaction, la vérification et les titres : la blague ne touche jamais aux faits.
// 1. une IA en propose 6 ; 2. une autre IA joue le public et le rédacteur en chef ; 3. la meilleure est gardée, ou aucune.
// Au moindre doute (sujet grave, personne visée, blague faible, panne) : pas de blague, l'ouverture habituelle reste.
// Pour tout couper : « humour »: false dans config.json.
import fs from 'node:fs';
import path from 'node:path';
import {demanderGemini as chat} from './gemini-rapide.mjs';

const racine = path.resolve(import.meta.dirname, '..');
const mots = (t) => String(t ?? '').trim().split(/\s+/).filter((m) => /[\p{L}\d]/u.test(m)).length;
const propre = (t) => String(t ?? '').replace(/\s*[—–]\s*/g, ', ').replace(/[«»"“”]/g, '').replace(/\s+/g, ' ').trim();

// On ne plaisante pas sur ces sujets : victimes, argent perdu, emplois, santé, religion, politique, enfants, justice
export const GRAVE = /(?<![\p{L}\d])(morts?|décès|décéd\p{L}*|tué\p{L}*|suicid\p{L}*|guerres?|militaires?|armées?|armes?|missiles?|attentats?|terroris\p{L}*|victimes?|viols?|violences?|agress\p{L}*|harc[eè]l\p{L}*|pédo\p{L}*|mineurs?|licenci\p{L}*|suppressions? (de postes|d['’]emplois)|chômage|arnaqu\p{L}*|escroc\p{L}*|fraudes?|vol(s|é|és|ée|ées)?|pirat\p{L}*|cyberattaques?|hack\p{L}*|chantage|espion\p{L}*|cancers?|malad\p{L}*|patients?|hôpita\p{L}*|virus|épidémi\p{L}*|séismes?|inondations?|accidents?|incendies?|procès|condamn\p{L}*|prison|police|interdi\p{L}*|censur\p{L}*|nudité|trafics?|arrest\p{L}*|élections?|présidents?|ministres?|gouvernements?|religi\p{L}*|église|mosquée|islam\p{L}*|chrétien\p{L}*|migrants?|racis\p{L}*|layoffs?|killed|deaths?|war|scams?|victims?)(?![\p{L}\d])/iu;
const VISE = /(?<![\p{L}\d])(grosse?s?|moche\p{L}*|idiot\p{L}*|stupid\p{L}*|bête|débile\p{L}*|villageois\p{L}*|pauvres?|belle-mère|blondes?|handicap\p{L}*|alcool|bière|ivre|sexe|sexy|dieu|pasteur|imam)(?![\p{L}\d])/iu;

const SYSTEME = `Tu écris la première phrase de « Tech en 60 », des vidéos courtes sur la tech, vues surtout en Afrique francophone.
Cette phrase fait sourire en décrivant une SITUATION que tout le monde a vécue, juste avant l'info. Le spectateur se dit « c'est moi, ça ! ».

COMMENT FAIRE RIRE :
- une scène précise, avec un petit détail vrai (le vocal de sept minutes, le chargeur prêté qui ne revient jamais, la réunion où on hoche la tête, le mot de passe refait pour la dixième fois, le groupe de famille à six heures du matin) ;
- DEUX TEMPS, toujours : d'abord la situation (une phrase ou une question, 4 à 12 mots), puis la CHUTE dans une 2e phrase très courte (3 à 9 mots) ; tout le rire est dans les derniers mots ;
- la chute retourne la situation : la machine qui fait mieux que nous, notre mauvaise foi, l'excuse qu'on se donne, le détail trop honnête ;
- on rit de nous tous, ou de la machine, jamais de quelqu'un.
Modèles de ton, à ne pas recopier : « Tu as dormi pendant la réunion ? L'IA, elle, a tout noté. » / « Ta grand-mère cache ses billets sous le matelas ? La Banque centrale européenne lui donne presque raison. » / « Une gourde qui se lave toute seule. On attend toujours la même chose pour les assiettes. » / « Tu dis que tu as lu les conditions d'utilisation. Même l'avocat ne les a pas lues. » / « Tu cherches ton téléphone partout. Avec la lampe de ton téléphone. »
RATÉ, à ne jamais faire : « C'est comme recevoir une voiture de sport sans carburant » (comparaison, pas une scène) ; « Tu recopies tes notes parce que tu avais la flemme » (une phrase longue, sans chute) ; « Tu te demandes pourquoi c'est si compliqué » (une plainte, pas une blague).

RÈGLES :
- 9 à 22 mots, deux phrases, français parlé simple, avec « tu » ; se comprend sans avoir vu le titre ;
- mène naturellement à l'info ;
- aucun fait nouveau, aucun chiffre sur l'info, aucune promesse : la blague ne doit pas pouvoir être prise pour une information fausse ;
- jamais sur une personne réelle, un pays, une ethnie, une religion, le physique, la pauvreté, un métier ; rien sur l'alcool, le couple infidèle ou la politique ;
- pas de jeu de mots, pas de « imagine », pas de « qui n'a jamais », pas de point d'exclamation, pas d'emoji.`;

// les blagues des derniers jours, pour ne pas resservir la même situation
const dejaDites = () => {
  try {
    return fs.readdirSync(path.join(racine, 'data')).filter((f) => /^\d{4}-\d{2}-\d{2}.*\.json$/.test(f)).sort().slice(-150)
      .map((f) => { try { return JSON.parse(fs.readFileSync(path.join(racine, 'data', f), 'utf8')).auto?.blague; } catch { return null; } }).filter(Boolean);
  } catch { return []; }
};
// Réserve de blagues écrites et relues à la main, par thème : l'IA n'a plus qu'à choisir celle qui colle à l'info.
const RESERVE = (() => { try { return JSON.parse(fs.readFileSync(path.join(racine, 'data', 'humour', 'reserve.json'), 'utf8')); } catch { return []; } })();
export const deLaReserve = (contenu, dites = []) => RESERVE
  .map((x) => ({texte: propre(x.texte), n: new Set([...contenu.toLowerCase().matchAll(new RegExp(`(?<![\\p{L}\\d])(?:${x.mots})`, 'giu'))].map((m) => m[0])).size}))
  .filter((x) => x.n && !dites.includes(x.texte)).sort((a, b) => b.n - a.n).slice(0, 10).map((x) => x.texte);
export const refusBlague = (b, dites = []) => {
  if (mots(b) < 7 || mots(b) > 25) return 'longueur';
  if (/!|\p{Extended_Pictographic}/u.test(b)) return 'ponctuation';
  if (/(?<!\p{L})(vous|votre|vos)(?!\p{L})/iu.test(b)) return 'vouvoiement';
  if (/^(imagine|qui n['’]a jamais)/i.test(b)) return 'formule usée';
  if (/\d/.test(b)) return 'chiffre';
  if (!/[.?…]\s+\S/.test(b)) return 'pas de chute';
  if (/(^|[.?]\s+)(c['’]est comme|tu te demandes)/i.test(b)) return 'comparaison ou plainte';
  if (GRAVE.test(b) || VISE.test(b)) return 'sujet à éviter';
  const s = (t) => new Set(t.toLowerCase().split(/[^\p{L}]+/u).filter((m) => m.length > 4));
  const a = s(b);
  if (dites.some((d) => { const x = s(d); return [...a].filter((m) => x.has(m)).length >= Math.max(3, Math.min(a.size, x.size) * 0.5); })) return 'déjà dite';
  return null;
};

// info : {it, r}. Rend la blague, ou null.
export const trouverBlague = async ({it, r}) => {
  const contenu = [r.titre_ecran, r.phrase1, r.phrase2, r.pour_toi].filter(Boolean).join(' ');
  const grave = GRAVE.exec(`${it?.titre ?? ''} ${it?.resume ?? ''} ${contenu}`);
  if (grave) { console.log(`  😐 pas de blague : sujet sérieux (« ${grave[0]} »)`); return null; }
  const dites = dejaDites();
  try {
    // l'IA en propose aussi de nouvelles ; si elle ne répond pas, la réserve suffit
    const p = await chat('redacteur', {
      format: {type: 'object', required: ['blagues'], properties: {blagues: {type: 'array', items: {type: 'string'}}}}, temperature: 1,
      messages: [{role: 'system', content: SYSTEME}, {role: 'user', content: `L'INFO : ${contenu}
${dites.length ? `Déjà dites, change de situation : ${dites.slice(-12).join(' / ')}\n` : ''}
Écris 12 ouvertures, avec 12 situations vraiment différentes. Réponds en JSON : {"blagues": ["…"]}`}]}).catch((e) => { console.warn(`  (nouvelles blagues indisponibles : ${e.message.slice(0, 80)})`); return {}; });
    const reserve = deLaReserve(contenu, dites);
    const choix = [...new Set([...reserve, ...(p.blagues ?? []).map(propre)])].filter((b) => {
      if (reserve.includes(b)) return true;
      const refus = refusBlague(b, dites);
      if (refus) console.log(`    · blague écartée (${refus}) : ${b}`);
      return !refus;
    });
    if (!choix.length) return null;
    const v = await chat('verificateur', {
      format: {type: 'object', required: ['notes'], properties: {notes: {type: 'array', items: {type: 'object', required: ['numero', 'risque', 'trompe', 'claire', 'drole'],
        properties: {numero: {type: 'integer'}, risque: {type: 'boolean'}, trompe: {type: 'boolean'}, claire: {type: 'boolean'}, drole: {type: 'integer'}}}}}}, temperature: 0,
      messages: [{role: 'system', content: 'Tu es rédacteur en chef et spectateur d’une chaîne tech vue en Afrique francophone. Tu ris peu : une blague tiède ne passe pas, une blague qui peut blesser encore moins.'},
        {role: 'user', content: `L'info : ${contenu}

Phrases d'ouverture proposées :
${choix.map((b, i) => `${i + 1}. ${b}`).join('\n')}

Pour CHACUNE :
- "risque" : true si elle se moque d'une personne, d'un groupe, d'un pays, d'un métier, d'une religion ou du malheur de quelqu'un ;
- "trompe" : true si un spectateur peut en tirer une idée fausse sur l'info, ou si elle promet ce que l'info ne dit pas ;
- "claire" : true si on comprend la situation du premier coup, à l'oral, et si le thème a un vrai rapport avec cette info (même objet, même appli, même geste) : false si le lien est tiré par les cheveux ;
- "drole" : 0 à 10. 8 et plus = on sourit vraiment et on pense à quelqu'un à qui l'envoyer ; 5 = gentil mais plat ; 2 = publicité. Repères : « Tu cherches ton téléphone partout. Avec la lampe de ton téléphone. » vaut 9 ; « Tu recopies tes notes parce que tu as eu la flemme. » vaut 4. Une phrase sans vraie chute ne dépasse jamais 5.
Réponds en JSON : {"notes": [{"numero": 1, "risque": false, "trompe": false, "claire": true, "drole": 6}]}`}]});
    const bonnes = (v.notes ?? []).filter((x) => choix[x.numero - 1] && !x.risque && !x.trompe && x.claire).sort((a, b) => b.drole - a.drole);
    const top = bonnes.slice(0, 3).map((x) => `${x.drole}/10 ${choix[x.numero - 1]}`);
    if (top.length) console.log(`    · meilleures : ${top.join(' | ')}`);
    if (!bonnes.length || bonnes[0].drole < 7) { console.log('  😐 pas de blague assez bonne : ouverture habituelle'); return null; }
    const b = choix[bonnes[0].numero - 1];
    console.log(`  😄 blague (${bonnes[0].drole}/10${reserve.includes(b) ? ', réserve' : ''}) : ${b}`);
    return b;
  } catch (e) { console.warn(`  (blague indisponible, ouverture habituelle : ${e.message})`); return null; }
};
