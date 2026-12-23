// Écrit automatiquement le script du jour (data/AAAA-MM-JJ.json) à partir des sujets choisis dans brouillons/AAAA-MM-JJ.json.
// Le texte est rédigé par une IA LOCALE et gratuite (Ollama, qui tourne dans GitHub Actions) : traduction et reformulation
// en français simple, à partir du titre et du résumé de l'article SEULEMENT.
// Garde-fous : chaque nombre écrit doit exister dans la source, longueurs limitées, texte en français ; sinon le sujet est
// remplacé par le suivant de la liste. Sans Ollama, on garde uniquement des articles en français (titre + résumé tels quels).
// Usage : node scripts/redaction.mjs [--edition matin|midi|soir] [--date AAAA-MM-JJ] [--force]
// matin → data/AAAA-MM-JJ.json (3 infos) ; midi → data/AAAA-MM-JJ-midi.json (« Le Zoom ») ; soir → data/AAAA-MM-JJ-soir.json (« Le Flash »)
import fs from 'node:fs';
import http from 'node:http';
import {execSync} from 'node:child_process';
import path from 'node:path';
import {chercherSourcePrimaire, lireArticle} from './source-primaire.mjs';
import {accrocherTitres} from './titres.mjs';
import {trouverBlague} from './humour.mjs';
import {GRANDS_ASSISTANTS, OUTILS_GRAND_PUBLIC} from './selection.mjs';

const racine = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const date = args.includes('--date') ? args[args.indexOf('--date') + 1] : new Date().toISOString().slice(0, 10);
const EDITION = args.includes('--edition') ? args[args.indexOf('--edition') + 1] : 'matin';
const cleEdition = EDITION === 'matin' ? date : `${date}-${EDITION}`;
// Angle choisi par brouillon.mjs : « pourToi » (un sujet qui touche le spectateur, le matin 3 jours sur 4)
// ou « ia » (le Zoom de midi : une fonction d'IA expliquée terre à terre, son utilité pour toi)
const ANGLE = args.includes('--pour-toi') ? 'pourToi' : (() => {
  try { return JSON.parse(fs.readFileSync(path.join(racine, 'brouillons', `${cleEdition}.json`), 'utf8')).angle ?? null; } catch { return null; }
})();
const ZOOM = EDITION === 'midi' || ANGLE === 'pourToi';
const POUR_TOI = ZOOM && (ANGLE === 'pourToi' || ANGLE === 'ia'); // un seul sujet, raconté depuis la vie du spectateur
const ZOOM_IA = ZOOM && ANGLE === 'ia';
const FLASH = EDITION === 'soir';
const CHOC = EDITION === 'choc'; // « L'info choc » de 10 h : une image forte, en musique, sans voix
// Retouche d'une seule info depuis l'app : --retouche N --mode remplacer|clarifier ; ta remarque arrive par RETOUCHE_NOTE
const RETOUCHE = args.includes('--retouche') ? Number(args[args.indexOf('--retouche') + 1]) || 0 : 0;
const MODE = args.includes('--mode') && args[args.indexOf('--mode') + 1] === 'remplacer' ? 'remplacer' : 'clarifier';
const NOTE = String(process.env.RETOUCHE_NOTE ?? '').replace(/\s+/g, ' ').trim().slice(0, 400);
const config = JSON.parse(fs.readFileSync(path.join(racine, 'config.json'), 'utf8'));
const OLLAMA = process.env.OLLAMA_URL ?? 'http://127.0.0.1:11434';
const MODELE = process.env.OLLAMA_MODEL ?? config.redaction?.modele ?? 'gemma3:4b';
// 2e IA, d'une autre famille que la rédactrice, qui relit chaque info face à l'article
const VERIFICATEUR = process.env.OLLAMA_VERIFICATEUR ?? config.redaction?.verificateur ?? 'qwen2.5:3b';

const sortie = path.join(racine, 'data', `${cleEdition}.json`);
// Vocabulaire de dessins du « fil narratif » (src/icones.json, généré par scripts/icones.mjs)
const ICONES = JSON.parse(fs.readFileSync(path.join(racine, 'src/icones.json'), 'utf8'));
const NOMS_ICONES = Object.keys(ICONES);
const LISTE_ICONES = Object.entries(ICONES).map(([n, d]) => `${n} (${d.desc})`).join(', ');
if (RETOUCHE && (!fs.existsSync(sortie) || JSON.parse(fs.readFileSync(sortie, 'utf8')).statut === 'valide')) {
  console.log('Pas de script à retoucher, ou script déjà validé (publié) : on n’y touche pas.');
  process.exit(0);
}
if (!RETOUCHE && fs.existsSync(sortie) && args.includes('--force') && JSON.parse(fs.readFileSync(sortie, 'utf8')).statut === 'valide') {
  console.log('Le script du jour est déjà validé : on ne le remplace pas.');
  process.exit(0);
}
if (!RETOUCHE && fs.existsSync(sortie) && !args.includes('--force')) {
  console.log(`Le script ${path.relative(racine, sortie)} existe déjà : on n'y touche pas (--force pour le remplacer).`);
  process.exit(0);
}
const brouillon = JSON.parse(fs.readFileSync(path.join(racine, 'brouillons', `${cleEdition}.json`), 'utf8'));
const items = brouillon.items.filter((i) => i.note > -50);
const parId = new Map(items.map((i) => [i.id, i]));

// ---------- Ollama ----------
// Appel sans limite de 5 min (le fetch de Node coupe au bout de 300 s d'attente, or l'IA tourne sans carte graphique
// et charger le 2e modèle peut être long) : limite à 10 min
const ollamaChat = (corps) => new Promise((resoudre, rejeter) => {
  const donnees = JSON.stringify(corps);
  const req = http.request(`${OLLAMA}/api/chat`, {method: 'POST', headers: {'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(donnees)}}, (res) => {
    let texte = '';
    res.setEncoding('utf8');
    res.on('data', (m) => { texte += m; });
    res.on('end', () => {
      if (res.statusCode !== 200) return rejeter(new Error(`Ollama ${res.statusCode}`));
      try { resoudre(JSON.parse(JSON.parse(texte).message.content)); } catch (e) { rejeter(e); }
    });
  });
  req.setTimeout(600_000, () => req.destroy(new Error('Ollama : plus de 10 min sans réponse')));
  req.on('error', rejeter);
  req.end(donnees);
});
// ---------- IA en ligne (Google Gemini, offre gratuite) ----------
// Bien plus rapide et plus fiable que l'IA locale : la rédaction prend ~2 min au lieu de 30 (donc presque pas de minutes GitHub).
// Si Gemini ne répond pas (quota gratuit épuisé, panne), on démarre l'IA locale et on continue avec elle.
const GEMINI_CLE = process.env.GEMINI_API_KEY ?? '';
// modèles par ordre de préférence : si Google en retire un (réponse 404), on passe au suivant ; les « -latest » suivent toujours la dernière version
const GEMINI_LISTES = {
  redacteur: [...(config.redaction?.gemini?.modeles ?? []), 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-flash-latest'],
  verificateur: [...(config.redaction?.gemini?.verificateurs ?? []), 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-flash-latest'],
};
const GEMINI = {redacteur: GEMINI_LISTES.redacteur[0], verificateur: GEMINI_LISTES.verificateur[0]};
let geminiHS = !GEMINI_CLE;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
// Gemini refuse les schémas trop « ramifiés » (ex. une longue liste de dessins autorisés) : la liste devient une simple consigne,
// et le choix est contrôlé ensuite par les garde-fous (un dessin inconnu est écarté)
const schemaGemini = (x) => {
  if (Array.isArray(x)) return x.map(schemaGemini);
  if (!x || typeof x !== 'object') return x;
  const y = {};
  for (const [k, v] of Object.entries(x)) {
    if (k === 'enum' && Array.isArray(v) && v.length > 12) y.description = `Un seul de ces mots : ${v.join(', ')}`;
    else y[k] = schemaGemini(v);
  }
  return y;
};
let reflexionCourte = true; // « réflexion » courte des modèles Gemini 3 : bien plus rapide, suffisant pour ces textes courts
const geminiChat = async (modele, corps, avecSchema = true) => {
  const systeme = corps.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const contents = corps.messages.filter((m) => m.role !== 'system').map((m) => ({role: m.role === 'assistant' ? 'model' : 'user', parts: [{text: m.content}]}));
  for (let essai = 1; essai <= 4; essai++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(180_000),
      headers: {'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_CLE},
      body: JSON.stringify({systemInstruction: systeme ? {parts: [{text: systeme}]} : undefined, contents,
        generationConfig: {temperature: corps.options?.temperature ?? 0.2, responseMimeType: 'application/json', ...(avecSchema ? {responseJsonSchema: schemaGemini(corps.format)} : {}),
          ...(reflexionCourte && /gemini-(3|flash|pro)/.test(modele) ? {thinkingConfig: {thinkingLevel: 'low'}} : {})}}),
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 429 || r.status >= 500) {
      // trop de demandes d'un coup : on attend le délai demandé par Google (au plus 65 s), puis on réessaie
      const delai = Number(String(j.error?.details?.find((d) => d.retryDelay)?.retryDelay ?? '').replace('s', '')) || 20 * essai;
      if (r.status >= 500 && essai >= 2) throw new Error(`Gemini ${r.status} : ${j.error?.message?.slice(0, 160) ?? ''}`);
      if (essai < 4 && delai <= 65) { console.log(`  (Gemini occupé, nouvel essai dans ${Math.round(delai)} s)`); await attendre(delai * 1000 + 500); continue; }
      throw new Error(`Gemini ${r.status} : ${j.error?.message?.slice(0, 160) ?? ''}`);
    }
    if (r.status === 400 && reflexionCourte && /thinking/i.test(j.error?.message ?? '')) { reflexionCourte = false; return geminiChat(modele, corps, avecSchema); }
    // schéma encore refusé : on redemande sans schéma imposé, en décrivant les champs attendus dans la consigne
    if (r.status === 400 && avecSchema && /schema/i.test(j.error?.message ?? '')) {
      const champs = `

Réponds uniquement par un objet JSON qui respecte ce schéma : ${JSON.stringify(schemaGemini(corps.format))}`;
      const msgs = corps.messages.map((m, i) => (i === corps.messages.length - 1 ? {...m, content: m.content + champs} : m));
      return geminiChat(modele, {...corps, messages: msgs}, false);
    }
    if (!r.ok) throw new Error(`Gemini ${r.status} : ${j.error?.message?.slice(0, 160) ?? ''}`);
    const texte = (j.candidates?.[0]?.content?.parts ?? []).map((x) => x.text ?? '').join('').trim();
    if (!texte) throw new Error(`Gemini : réponse vide (${j.candidates?.[0]?.finishReason ?? j.promptFeedback?.blockReason ?? '?'})`);
    return JSON.parse(texte.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  }
};
let ollamaPret = null;
const demarrerOllama = () => {
  if (ollamaPret === null) {
    console.log('  ⏳ Démarrage de l’IA locale de secours (2 à 4 min)…');
    try { execSync('bash scripts/ollama.sh', {cwd: racine, stdio: ['ignore', 'ignore', 'inherit'], timeout: 900_000}); ollamaPret = true; } catch (e) { console.warn(`  ✖ IA locale indisponible : ${e.message.slice(0, 120)}`); ollamaPret = false; }
  }
  return ollamaPret;
};
// Un appel d'IA : Gemini d'abord, sinon l'IA locale (role : 'redacteur' ou 'verificateur')
const iaChat = async (role, corps) => {
  if (!geminiHS) {
    try { return await geminiChat(GEMINI[role], corps); } catch (e) {
      // modèle retiré par Google : on essaie le suivant de la liste
      const suivant = GEMINI_LISTES[role][GEMINI_LISTES[role].indexOf(GEMINI[role]) + 1];
      // modèle retiré (404), saturé (503) ou quota épuisé (429) : on essaie le modèle Gemini suivant avant l'IA locale
      if ((/Gemini (404|429|5\d\d)/.test(e.message) || e.name === 'TimeoutError' || /timeout/i.test(e.message)) && suivant) { console.warn(`  (${GEMINI[role]} indisponible : ${e.message.slice(0, 60)}… → essai avec ${suivant})`); GEMINI[role] = suivant; return iaChat(role, corps); }
      // une réponse illisible : on réessaie avec l'IA locale pour cette fois seulement ; un refus du service : on bascule pour de bon
      if (!(e instanceof SyntaxError)) { geminiHS = true; console.warn(`  ⚠ ${e.message} → bascule sur l’IA locale`); } else console.warn('  (réponse Gemini illisible, essai avec l’IA locale)');
    }
  }
  if (!(await ollamaDispo()) && !demarrerOllama()) throw new Error('aucune IA disponible');
  return ollamaChat(corps);
};
const ollamaDispo = async () => {
  try { return (await fetch(`${OLLAMA}/api/tags`, {signal: AbortSignal.timeout(3000)})).ok; } catch { return false; }
};
const SCHEMA = {
  type: 'object',
  properties: {
    titre_ecran: {type: 'string'}, phrase1: {type: 'string'}, phrase2: {type: 'string'},
    accroche: {type: 'string'}, chiffre: {type: ['number', 'null']}, chiffre_unite: {type: 'string'},
    etapes: {type: 'array', items: {type: 'object', properties: {icone: {type: 'string', enum: NOMS_ICONES}, texte: {type: 'string'}}, required: ['icone', 'texte']}},
  },
  required: ['titre_ecran', 'phrase1', 'phrase2', 'accroche', 'chiffre', 'chiffre_unite', 'etapes'],
};
// Le Zoom (midi) : une seule info, expliquée plus en profondeur
if (ZOOM) {
  Object.assign(SCHEMA.properties, {pourquoi: {type: 'string'}, pour_toi: {type: 'string'}, points: {type: 'array', items: {type: 'string'}}});
  SCHEMA.required.push('pourquoi', 'pour_toi', 'points');
  if (POUR_TOI) { Object.assign(SCHEMA.properties, {conseil: {type: 'string'}}); SCHEMA.required.push('conseil'); }
}
// toutes les vidéos avec voix finissent par une question propre au sujet (pas « tu en penses quoi ? »)
if (!CHOC) { SCHEMA.properties.question_fin = {type: 'string'}; SCHEMA.required.push('question_fin'); }
if (CHOC) {
  Object.assign(SCHEMA.properties, {phrase_choc: {type: 'string'}, mot_cle: {type: 'string'}, contexte: {type: 'string'}});
  SCHEMA.required.push('phrase_choc', 'mot_cle', 'contexte');
}
const SYSTEME = `Tu es rédacteur pour « Tech en 60 », une vidéo courte d'actualité tech pour un public d'Afrique francophone.
Tu écris en français simple et correct, sans faute d’orthographe (relis les accords et les participes passés : « un hacker arrêté », pas « arrêter »), avec des phrases courtes, un ton neutre et factuel, sans exagération.
Ton public n'est pas technicien : pas de jargon. Si un mot technique est indispensable, explique-le en quelques mots simples.
Mets en avant les personnes (qui décide, qui rencontre qui) et ce que l'info change concrètement pour les gens.
TRÈS IMPORTANT : le spectateur doit tout comprendre en t'écoutant, SANS avoir lu l'article. Une seule phrase vague ne suffit pas :
explique qui, quoi, et pourquoi c'est important, avec des mots de tous les jours, comme à un ami qui ne connaît rien à la tech.
Présente en quelques mots tout nom peu connu : une entreprise, un organisme, un produit (ex. « l'Arcom, le gendarme français de l'audiovisuel »,
« Nvidia, le fabricant américain des puces qui font tourner l'IA », « un modèle d'IA, c'est le "cerveau" d'un assistant comme ChatGPT »).
RÈGLE ABSOLUE : tu n'inventes rien. Tu utilises uniquement les faits présents dans l'article fourni.
Aucun chiffre, nom, date ou citation qui n'est pas écrit dans l'article. Tu traduis les articles en anglais.
Tu ne recopies pas les phrases de l'article : tu reformules avec tes mots.
N'utilise jamais de tiret cadratin (« — ») : mets une virgule, deux-points ou un point.
Si tu t'adresses au spectateur, tu le tutoies (« tu », « ton »), jamais « vous ».
Les titres s'écrivent à la française : majuscule seulement au premier mot et aux noms propres.
PRUDENCE (obligatoire) :
- Respecte exactement qui fait quoi à qui dans l'article (ne jamais inverser : « A soutient B » n'est pas « B soutient A »).
- Pour tout ce qui n'est pas un fait démontré (accusation, soupçon, rumeur, scandale, rôle supposé, intention, chiffre estimé), utilise le CONDITIONNEL (« aurait », « serait ») et cite la source par son nom exact, donné avec l'article (« selon [nom du média] »). Ne cite jamais un autre média que celui-là.
- N'affirme jamais qu'une personne est coupable ou impliquée dans un délit : écris « serait accusé », « est soupçonné », et précise qui est soupçonné.`;
// Source officielle trouvée (communiqué, blog officiel, site du régulateur…) : elle passe avant le média
const blocOfficiel = (it) => (it.primaire ? `

Source OFFICIELLE (site de ${it.primaire.nom} : ${it.primaire.url})
Titre : ${it.primaire.titre}
Extrait : ${it.primaire.resume}
Appuie-toi d'abord sur cette source officielle ; si elle diffère de l'article du média, c'est elle qui a raison.` : '');
// Article complet (lu sur la page du média) : c'est là que se trouve le concret
const blocTexte = (it) => (it.texte ? `
Article complet (extrait) :
${it.texte}

ÊTRE CONCRET (obligatoire) : quand l'info annonce une nouveauté (fonction, application, outil, mise à jour, loi, service),
dis précisément CE QU'ELLE FAIT pour les gens, avec un exemple tiré de l'article complet : quoi exactement, comment on s'en sert, qui est concerné.
Interdit d'écrire « une nouvelle fonction », « une mise à jour », « de nouvelles possibilités » ou « des tâches complexes » sans dire lesquelles.
Si l'article complet ne dit pas ce que fait une nouveauté (ex. « l'application Santé repensée » sans détail), n'en parle pas : garde seulement ce qui est expliqué.` : '');
const nomsSources = (it) => [it.primaire?.nom, it.source].filter(Boolean).map((n) => `« selon ${n} »`).join(' ou ');
const consigne = (it) => `Article (source : ${it.source}, langue : ${it.langue === 'en' ? 'anglais' : 'français'})
Si tu cites la source, écris exactement ${nomsSources(it)}.
Titre : ${it.titre}
Résumé : ${it.resume || '(aucun)'}${blocTexte(it)}${blocOfficiel(it)}${it.divertissant ? `

Cette info est là pour divertir : ton léger, amusé et complice, comme si tu la racontais à un ami ; l'accroche doit faire sourire ou surprendre. Reste exact : pas d'invention ni d'exagération.` : ''}${it.nouveaute ? `

C'est une nouveauté que le spectateur peut utiliser : explique simplement à quoi elle sert dans la vie de tous les jours et, si l'article le dit, comment l'essayer (gratuit ou payant, sur quelle appli, disponible en Afrique ou pas encore). Pas de jargon.` : ''}${it.consigneRetouche ? `

ATTENTION : une première version de cette info a été refusée par le rédacteur en chef. Sa remarque : « ${it.consigneRetouche} ».
Réécris en corrigeant ce point : plus clair, plus complet, exact, compréhensible sans lire l'article.` : ''}

Réponds en JSON avec :
- "titre_ecran" : le titre de l'info en français, 4 à 10 mots, sans point final ;
- "phrase1" : la phrase principale, claire et complète : qui fait quoi, en présentant les noms peu connus, 15 à 35 mots ;
- "phrase2" : ce qu'il faut savoir en plus pour bien comprendre sans lire l'article (le contexte, pourquoi c'est important, la conséquence pour les gens), 12 à 35 mots, uniquement d'après l'article ; "" seulement si l'article ne dit vraiment rien de plus ;
- "accroche" : une phrase d'accroche de 4 à 9 mots qui donne envie, fidèle aux faits ;
- "chiffre" : le chiffre le plus marquant de l'article (nombre seul, sans unité), ou null s'il n'y en a pas ;
- "chiffre_unite" : l'unité courte de ce chiffre en français (ex. « millions de dollars », « pays »), ou "" ;
- "etapes" : 3 étapes (2 à 4) qui racontent l'info en images, dans l'ordre où phrase1 puis phrase2 les disent.
  Chaque étape = { "icone" : un dessin choisi dans la liste ci-dessous, "texte" : 2 à 5 mots en français qui résument cette idée }.
  Exemple : [{"icone":"building","texte":"OpenAI porte plainte"},{"icone":"gavel","texte":"Apple accusé"},{"icone":"file-text","texte":"Secrets volés"}]
Dessins possibles : ${LISTE_ICONES}.${ZOOM ? `
Cette info sera expliquée EN PROFONDEUR (format « Le Zoom »). Ajoute aussi :
- "pourquoi" : pourquoi c'est important, 10 à 25 mots, uniquement d'après l'article. N'invente AUCUN motif, intention ou but :
  si l'article ne dit pas pourquoi, explique ce que l'article montre (ce qui change, pour qui, ce qui s'est passé avant) ;
- "pour_toi" : ce que ça peut changer concrètement pour le spectateur, 8 à 22 mots, au conditionnel si l'article ne l'affirme pas, ou "" si l'article ne permet pas de le dire ;
- "points" : 3 points à retenir, 2 à 5 mots chacun (ex. ["Nouvelle loi votée","Applis concernées","Dès janvier"]).` : ''}${POUR_TOI ? `
Format « Ce que ça change pour toi » : raconte l'info depuis la vie du spectateur (son téléphone, son argent, son travail, sa sécurité, ses études).
- "titre_ecran" et "accroche" lui parlent directement avec « tu » ou « ton » et disent ce qui le concerne (ex. « Ton WhatsApp peut être espionné », « Cette IA gratuite écrit ton CV ») ; reste exact, sans exagérer ;
- "pour_toi" est OBLIGATOIRE ici : ce que ça change concrètement pour lui, 10 à 24 mots, au conditionnel si l'article ne l'affirme pas ;
- "conseil" : UNE chose simple qu'il peut faire dès aujourd'hui (essayer l'outil, vérifier un réglage, se méfier d'un message…), 8 à 22 mots, à l'impératif avec « tu ». Conseil de bon sens uniquement : aucun fait, chiffre ou fonction qui n'est pas dans l'article.
` : ''}${CHOC ? '' : `
- "question_fin" : la question posée au spectateur à la fin de la vidéo, 5 à 14 mots, avec « tu ». Elle porte sur LE problème précis que pose cette info (un risque, un choix, un dilemme, un usage) et le spectateur y répond avec son expérience ou son avis, en une phrase. Jamais une question générale (« tu en penses quoi ? », « bonne ou mauvaise nouvelle ? »).
  Exemples : pour des pubs de jouets faites par IA : « Tu saurais reconnaître une pub créée par l'IA ? » ; pour une arnaque WhatsApp : « Tu as déjà reçu ce genre de message ? » ; pour une IA qui remplace des emplois : « Ton métier pourrait-il être fait par une IA ? » ; pour une appli payante : « Tu paierais pour cette fonction ? ».`}${ZOOM_IA ? `
Format « L'IA utile pour toi » : présente cette fonction ou cet outil d'IA de façon terre à terre, comme à quelqu'un qui n'a jamais utilisé l'IA.
- "phrase1" : ce que c'est et ce que ça fait, avec un exemple concret de la vie de tous les jours (écrire un message, préparer un exposé, comprendre une facture, traduire…) ;
- "phrase2" : comment on s'en sert ou comment l'essayer, seulement d'après l'article (appli, gratuit ou payant, disponible ou pas encore) ;
- "pour_toi" : à quoi ça peut te servir toi, concrètement, sans exagérer ;
- "conseil" : comment l'essayer ou s'en servir prudemment (ne pas y mettre de données privées, vérifier ses réponses…).` : ''}${FLASH ? `
Format « Flash » (3 ou 4 infos en 90 secondes au plus, environ 20 secondes par info) : chaque info doit se comprendre seule, par quelqu'un qui n'a jamais lu l'article ni entendu parler du sujet.
phrase1, 15 à 30 mots : QUI a fait QUOI, présenté avec des mots de tous les jours.
phrase2, OBLIGATOIRE, 12 à 30 mots : l'explication qui manque pour comprendre (comment, pourquoi ça compte, ce que ça change pour les gens), uniquement d'après l'article.
Le titre et les étapes n'annoncent RIEN que la voix (phrase1 + phrase2) n'explique pas : si le titre parle d'une erreur, d'un piège ou d'un danger, la voix dit lequel.
Jamais à la première personne, même si l'article est un témoignage ou un test (« j'ai conduit… » → « Le média X a testé… et retient que… »).
Pas de titre recopié, pas de jeu de mots, pas de nom inconnu sans le présenter en 3 ou 4 mots.` : ''}${CHOC ? `
Cette info sera montrée en UNE SEULE IMAGE forte, sans voix (format « L'info choc »). Ajoute aussi :
- "phrase_choc" : la phrase choc affichée en grand, 6 à 14 mots, qui dit QUI fait ou découvre QUOI (nomme l'entreprise, la personne ou l'organisme),
  exacte et fidèle à l'article : pas d'exagération, pas de point d'exclamation, conditionnel si ce n'est pas démontré ;
- "mot_cle" : UN mot de phrase_choc à surligner (recopié à l'identique) ;
- "contexte" : OBLIGATOIRE, l'explication « terre à terre » affichée sous la phrase choc : 2 phrases courtes, 18 à 40 mots en tout,
  avec des mots de tous les jours, tirées de l'article. 1re phrase : ce qui s'est passé, en présentant les noms peu connus.
  2e phrase : ce que ça veut dire concrètement pour les gens (au conditionnel si l'article ne l'affirme pas).
  Exemple : « OpenAI et Anthropic, deux entreprises d'IA, ont trouvé des failles dans les codes qui protègent nos données sur internet.
  Pas de panique immédiate, mais ces protections devront être renforcées. »
Si l'article a un chiffre marquant, mets-le dans "chiffre" : il sera affiché en très grand.` : ''}`;

const demander = async (it, precedent = null) => {
  // precedent : une réponse vouvoyée, qu'on renvoie avec la consigne de tutoyer
  const relance = precedent ? [
    {role: 'assistant', content: JSON.stringify(precedent)},
    {role: 'user', content: 'Tu as vouvoyé (vous, votre, vos). Réécris exactement le même JSON en tutoyant le spectateur : tu, ton, ta, tes, toi. Ne change pas les faits.'},
  ] : [];
  return iaChat('redacteur', {model: MODELE, stream: false, format: SCHEMA, options: {temperature: 0.2, num_ctx: 4096},
    messages: [{role: 'system', content: SYSTEME}, {role: 'user', content: consigne(it)}, ...relance]});
};

// ---------- Garde-fous ----------
const nombres = (t) => (String(t).match(/\d[\d\s.,]*/g) ?? []).map((n) => n.replace(/[\s.,]/g, '')).filter(Boolean);
const mots = (t) => String(t ?? '').trim().split(/\s+/).filter(Boolean).length;
const FRANCAIS = /\b(le|la|les|des|une|du|est|sont|pour|avec|dans|sur|qui|que|et)\b/i;
const verifier = (it, r) => {
  const source = `${it.titre} ${it.resume} ${it.texte ?? ''} ${it.primaire ? `${it.primaire.nom} ${it.primaire.titre} ${it.primaire.resume}` : ''}`;
  const connus = new Set(nombres(source));
  const problemes = [];
  for (const champ of ['titre_ecran', 'phrase1', 'phrase2', 'accroche', 'pourquoi', 'pour_toi']) {
    for (const n of nombres(r[champ] ?? '')) if (!connus.has(n) && !(n.length === 4 && n.startsWith('20'))) problemes.push(`nombre inventé « ${n} » dans ${champ}`);
  }
  if (r.chiffre != null && !connus.has(String(r.chiffre).replace(/[\s.,]/g, ''))) { r.chiffre = null; r.chiffre_unite = ''; }
  if (mots(r.titre_ecran) < 3 || mots(r.titre_ecran) > 12) problemes.push('titre trop court ou trop long');
  // (l'info choc n'affiche pas phrase1 : elle ne sert que de secours pour l'explication)
  // retouche « réexpliquer » : on accepte un peu plus long, le but est justement d'expliquer davantage
  const marge = RETOUCHE ? 12 : 0;
  if (!CHOC && (mots(r.phrase1) < 10 || mots(r.phrase1) > 42 + marge)) problemes.push(`phrase principale trop courte ou trop longue (${mots(r.phrase1)} mots)`);
  if (mots(r.phrase2) > 42) r.phrase2 = '';
  if (FLASH && mots(r.phrase2) < 8) problemes.push('explication manquante (phrase 2)');
  if (!FRANCAIS.test(r.phrase1)) problemes.push('pas en français');
  if (/\b(vous|votre|vos)\b/i.test(`${r.phrase1} ${r.phrase2} ${r.accroche}`)) problemes.push('vouvoiement');
  // « selon Le Monde » alors que l'article vient de Frandroid : source inventée
  const toutTexte = ['titre_ecran', 'phrase1', 'phrase2', 'accroche', 'pourquoi', 'pour_toi'].map((c) => r[c] ?? '').join(' ');
  for (const m of toutTexte.matchAll(/[Ss]elon (?:[Ll]e |[Ll]a |[Ll]es |[Ll]['’])?([\p{Lu}][\p{L}\d’'-]*(?: [\p{Lu}][\p{L}\d’'-]*)*)/gu)) {
    const nom = m[1].toLowerCase();
    if (!`${it.source} ${source}`.toLowerCase().includes(nom)) problemes.push(`source inventée « selon ${m[1]} »`);
  }
  // étapes : dessin connu, 2 à 6 mots, aucun nombre inventé ; sinon on les retire (la vidéo les déduit de la voix)
  r.etapes = (Array.isArray(r.etapes) ? r.etapes : [])
    .map((e) => ({icone: String(e.icone ?? ''), texte: nettoyer(e.texte)}))
    .filter((e) => NOMS_ICONES.includes(e.icone) && mots(e.texte) >= 1 && mots(e.texte) <= 6 && nombres(e.texte).every((n) => connus.has(n)))
    .slice(0, 4);
  if (r.etapes.length < 2) r.etapes = [];
  if (r.phrase1.trim() === it.titre.trim()) problemes.push('recopie du titre');
  if (ZOOM) {
    if (mots(r.pourquoi) < 6 || mots(r.pourquoi) > 30) problemes.push('« pourquoi » trop court ou trop long');
    if (mots(r.pour_toi) > 28) r.pour_toi = '';
    if (/\b(vous|votre|vos)\b/i.test(`${r.pourquoi} ${r.pour_toi}`)) problemes.push('vouvoiement');
    r.points = (Array.isArray(r.points) ? r.points : []).map(nettoyer)
      .filter((x) => mots(x) >= 1 && mots(x) <= 6 && nombres(x).every((n) => connus.has(n))).slice(0, 3);
    if (r.points.length < 2) problemes.push('points à retenir manquants');
  }
  if (FLASH && /(^|[\s«"])(j['’]ai|je|j['’])\s/i.test(r.phrase1)) problemes.push('première personne dans un flash');
  if (FLASH && mots(r.phrase1) > 34 + marge) problemes.push(`phrase trop longue pour un flash (${mots(r.phrase1)} mots)`);
  if (CHOC) {
    r.phrase_choc = nettoyer(r.phrase_choc); r.contexte = nettoyer(r.contexte); r.mot_cle = nettoyer(r.mot_cle);
    if (mots(r.phrase_choc) < 4 || mots(r.phrase_choc) > 16) problemes.push('phrase choc trop courte ou trop longue');
    // l'explication est obligatoire : sans elle, l'info choc ne vaut rien
    if (mots(r.contexte) < 14 || mots(r.contexte) > 48) {
      // explication ratée : on prend la phrase principale (claire et complète), avec la suite si elle tient
      const secours = [r.phrase1, r.phrase2].filter(Boolean).map((x) => point(x)).join(' ');
      r.contexte = mots(secours) <= 48 ? secours : point(r.phrase1 ?? '');
      if (mots(r.contexte) < 12 || mots(r.contexte) > 48) problemes.push('explication manquante, trop courte ou trop longue');
      else console.log('  (explication reprise de la phrase principale)');
    }
    for (const n of nombres(`${r.phrase_choc} ${r.contexte}`)) if (!connus.has(n) && !(n.length === 4 && n.startsWith('20'))) problemes.push(`nombre inventé « ${n} » dans la phrase choc`);
    if (/\b(vous|votre|vos)\b/i.test(`${r.phrase_choc} ${r.contexte}`)) problemes.push('vouvoiement');
    if (!r.mot_cle || !r.phrase_choc.toLowerCase().includes(r.mot_cle.toLowerCase())) r.mot_cle = r.phrase_choc.split(/\s+/).sort((a, b) => b.length - a.length)[0] ?? '';
  }
  return problemes;
};
// Noms propres souvent traduits (absents tels quels de la source anglaise)
const NOMS_FR = new Set(('Afrique Europe Asie Amérique Chine Inde Japon Russie France Allemagne Royaume-Uni États-Unis Égypte Maroc Algérie Tunisie ' +
  'Nigeria Kenya Ghana Togo Bénin Sénégal Cameroun Gabon Mali Niger Burkina Rwanda Éthiopie Ouganda Tanzanie Congo Ivoire Lomé Dakar Lagos Nairobi ' +
  'Abidjan Accra Union Européenne Moyen-Orient Ouest Est Nord Sud').split(' '));
const casseFrancaise = (titre, titreSource, resume = '') => {
  const m = titre.split(' ');
  const alpha = m.slice(1).filter((x) => /\p{L}/u.test(x));
  const majuscules = alpha.filter((x) => /^\p{Lu}\p{Ll}/u.test(x)).length;
  if (alpha.length < 2 || majuscules < alpha.length / 2) return titre; // déjà écrit à la française
  // On garde la majuscule : 1er mot, sigles (IA, MTN), mots avec chiffre ou majuscule interne (OpenAI, iPhone),
  // noms propres (mots écrits avec une majuscule au milieu d'une phrase de la source) et noms de pays / régions.
  // titre anglais « Title Case » : presque tous les mots ont une majuscule (un titre français avec des noms propres n'est pas concerné)
  const motsTitre = titreSource.split(/\s+/).slice(1).filter((x) => /\p{L}/u.test(x));
  const sourceEnTitre = motsTitre.length >= 3 && motsTitre.filter((x) => /^\p{Lu}/u.test(x)).length / motsTitre.length > 0.6;
  const textes = sourceEnTitre ? [resume] : [titreSource, resume];
  const milieu = textes.flatMap((t) => t.split(/(?<=[.!?:])\s+/).flatMap((p) => p.split(/\s+/).slice(1)));
  const nomsPropres = new Set(milieu.filter((x) => /^\p{Lu}/u.test(x)).map((x) => x.replace(/[^\p{L}\d]/gu, '')));
  return m.map((x, i) => {
    const nu = x.replace(/[^\p{L}\d-]/gu, '');
    const garder = i === 0 || /^\p{Lu}{2,}/u.test(nu) || /\d/.test(nu) || /\p{Ll}\p{Lu}/u.test(nu) || nomsPropres.has(nu) || NOMS_FR.has(nu);
    return garder ? x : x.toLowerCase();
  }).join(' ');
};
// ---------- Relecture par une 2e IA (vérificatrice) ----------
// Textes relus : ceux qui sont dits ou écrits dans la vidéo
const CHAMPS_V = ZOOM ? ['titre_ecran', 'phrase1', 'phrase2', 'pourquoi', 'pour_toi'] : FLASH ? ['titre_ecran', 'phrase1', 'phrase2'] : CHOC ? ['titre_ecran', 'phrase1', 'phrase_choc', 'contexte'] : ['titre_ecran', 'phrase1', 'phrase2'];
const NOMS_V = {titre_ecran: 'titre', phrase1: 'phrase 1', phrase2: 'phrase 2', pourquoi: 'pourquoi c’est important', pour_toi: 'ce que ça change pour toi'};
const SCHEMA_V = {
  type: 'object',
  properties: {ok: {type: 'boolean'}, problemes: {type: 'array', items: {type: 'string'}}, ...Object.fromEntries(CHAMPS_V.map((c) => [c, {type: 'string'}]))},
  required: ['ok', 'problemes', ...CHAMPS_V],
};
const relire = async (it, r) => {
  const par = VERIFICATEUR;
  const consigneV = `Article (source : ${it.source}${it.primaire ? `, source officielle : ${it.primaire.nom}` : ''})
Titre : ${it.titre}
Résumé : ${it.resume || '(aucun)'}${blocTexte(it)}${blocOfficiel(it)}

Texte écrit pour la vidéo :
${CHAMPS_V.map((c) => `- ${NOMS_V[c]} (${c}) : ${r[c] || '(vide)'}`).join('\n')}

Compare le texte à l'article et vérifie :
1. chaque fait du texte est bien dans l'article (rien d'inventé) ;
2. le sens est exact : qui fait quoi à qui, rien n'est inversé ;
3. ce qui n'est pas démontré (accusation, soupçon, rôle supposé, intention) est au conditionnel ou attribué à la source (« selon … ») ;
4. personne n'est présenté comme coupable d'un délit ;
5. le texte se comprend tout seul, en mots simples, sans avoir lu l'article : sinon, complète-le avec les faits de l'article
   (présente les noms peu connus, dis pourquoi c'est important) et remplace le jargon par des mots de tous les jours ;
6. le texte est concret : une nouveauté est décrite par ce qu'elle fait vraiment (pas « une nouvelle fonction » ou « des tâches complexes » sans dire lesquelles) ;
   sinon, complète-le avec l'exemple concret de l'article complet.
Réponds en JSON : "ok" (true seulement si tout est juste), "problemes" (liste courte en français, vide si ok),
et ${CHAMPS_V.map((c) => `"${c}"`).join(', ')} : le texte corrigé, ou recopié à l'identique si tout est juste (une partie vide reste vide).
Garde le tutoiement et un français simple. Tu peux allonger un peu une phrase si c'est nécessaire pour être compris (35 mots au plus).`;
  try {
    const v = await iaChat('verificateur', {model: par, stream: false, format: SCHEMA_V, options: {temperature: 0, num_ctx: 3072},
      messages: [{role: 'system', content: 'Tu es un vérificateur de faits rigoureux pour un média d’actualité. Tu compares un texte à sa source et tu corriges ses erreurs, sans rien ajouter.'},
        {role: 'user', content: consigneV}]});
    const problemes = (Array.isArray(v.problemes) ? v.problemes : []).map((x) => nettoyer(x)).filter(Boolean).slice(0, 4);
    const corrige = {...r, titre_ecran: nettoyer(v.titre_ecran) || r.titre_ecran, phrase1: nettoyer(v.phrase1) || r.phrase1};
    // une correction peut modifier un texte, mais jamais l'effacer (sauf phrase2, qui peut être vide)
    for (const c of CHAMPS_V.slice(2)) corrige[c] = nettoyer(v[c]) || (c === 'phrase2' ? '' : r[c]);
    if (ZOOM) corrige.pourquoi = corrige.pourquoi || r.pourquoi;
    const change = CHAMPS_V.some((c) => (corrige[c] || '') !== (r[c] || ''));
    if (v.ok && !change) return {par, statut: 'ok', problemes: []};
    if (!change) return {par, statut: problemes.length ? 'signale' : 'ok', problemes};
    // le texte corrigé doit lui aussi passer les garde-fous (aucun nombre inventé, longueurs, français, tutoiement)
    const pb = verifier(it, corrige);
    if (pb.length) return {par, statut: 'rejete', problemes: [...problemes, ...pb]};
    r.titre_ecran = casseFrancaise(corrige.titre_ecran, it.titre, it.resume ?? '');
    for (const c of CHAMPS_V.slice(1)) r[c] = corrige[c];
    return {par, statut: 'corrige', problemes: problemes.length ? problemes : ['formulation corrigée']};
  } catch (e) {
    console.warn(`  (vérificateur indisponible : ${e.message})`);
    return {par, statut: 'indisponible', problemes: []};
  }
};

const nettoyer = (t) => String(t ?? '').replace(/\s*—\s*/g, ', ').replace(/\s+–\s+/g, ', ').replace(/\s+/g, ' ').trim().replace(/^["«\s]+|["»\s]+$/g, '');
const point = (t) => (t && !/[.!?…]$/.test(t) ? `${t}.` : t);

// Sans IA : seulement des articles en français, titre et première phrase du résumé
const sansIA = (it) => {
  // (sans IA, pas d'étapes : la vidéo les déduit de la voix)
  if (it.langue !== 'fr') return null;
  const premiere = (it.resume ?? '').split(/(?<=[.!?])\s/)[0] ?? '';
  return {titre_ecran: it.titre, phrase1: mots(premiere) >= 8 && mots(premiere) <= 35 ? premiere : it.titre, phrase2: '', accroche: '', chiffre: null, chiffre_unite: '', etapes: []};
};

// ---------- Choix final : sujet proposé, sinon le suivant de la même catégorie ----------
const avecIA = !geminiHS || (await ollamaDispo()) || demarrerOllama();
console.log(!geminiHS ? `✍️  Rédaction avec Gemini (${GEMINI.redacteur}), vérification par ${GEMINI.verificateur}` : avecIA ? `✍️  Rédaction avec l'IA locale (${MODELE})` : '⚠ Aucune IA : rédaction simple, articles en français seulement.');

const tries = [...items].sort((a, b) => b.note - a.note);
const groupesPris = new Set();
const echecs = new Set(); // sujets déjà ratés : on ne les retente pas pour l'info suivante (chaque essai coûte ~3 min)
const debut = Date.now();
const rediger = async (premier, filtre) => {
  const candidats = [premier, ...tries.filter((c) => c !== premier && filtre(c))].filter((c) => c && !groupesPris.has(c.groupe ?? c.id) && !echecs.has(c.id));
  let secours = null; // info signalée par la 2e IA : gardée seulement si aucune autre ne passe (jamais pour le Zoom)
  for (const it of candidats.filter((c) => avecIA || c.langue === "fr").slice(0, 4)) {
    let r = null;
    // garde-fou de durée : au-delà de 35 min, on s'arrête avec ce qu'on a (GitHub coupe à 75 min)
    if (avecIA && Date.now() - debut > 35 * 60_000) { console.log('  ⏱ temps écoulé : on garde les infos déjà prêtes'); break; }
    echecs.add(it.id);
    try {
      if (avecIA) {
        const t0 = Date.now();
        // source officielle : cherchée une seule fois par sujet
        if (it.primaire === undefined) {
          // déjà connue : l'info vient d'une page officielle, ou la page officielle traite le même sujet ; sinon on la cherche dans l'article
          it.primaire = it.officiel ? null : it.officielLie ?? await chercherSourcePrimaire(it).catch(() => null);
          console.log(it.officiel ? `  🏛 info publiée directement par ${it.source}` : it.primaire ? `  🔗 source officielle : ${it.primaire.nom} — ${it.primaire.url}` : '  (pas de source officielle trouvée : on garde le média)');
        }
        // article complet : lu une seule fois par sujet (le résumé du flux est souvent trop court pour être concret)
        if (it.texte === undefined) {
          it.texte = await lireArticle(it.lien).catch(() => null);
          console.log(it.texte ? `  📄 article complet lu (${it.texte.length} caractères)` : '  (article complet illisible : on garde le résumé)');
        }
        r = await demander(it);
        // vouvoiement : on la fait réessayer (2 fois au plus) en lui demandant de tutoyer
        const vouvoie = (x) => /\b(vous|votre|vos)\b/i.test(`${x.phrase1} ${x.phrase2} ${x.accroche} ${x.titre_ecran}`);
        for (let essai = 0; essai < 2 && vouvoie(r); essai++) {
          console.log(`  ↻ vouvoiement détecté, nouvel essai en tutoyant`);
          r = await demander(it, r);
        }
        for (const k of ['titre_ecran', 'phrase1', 'phrase2', 'accroche', 'chiffre_unite']) r[k] = nettoyer(r[k]);
        r.titre_ecran = casseFrancaise(r.titre_ecran, it.titre, it.resume ?? "");
        const pb = verifier(it, r);
        console.log(`  ${pb.length ? '✖' : '✔'} ${it.titre.slice(0, 70)} (${Math.round((Date.now() - t0) / 1000)} s)${pb.length ? ` : ${pb.join(', ')}` : ''}`);
        if (pb.length) { r = null; continue; }
        // 2e avis : une AUTRE IA relit le texte face à l'article (sens exact, faits présents, conditionnel)
        const v = await relire(it, r);
        if (v.statut === 'rejete') { console.log(`  ✖ refusé par le vérificateur : ${v.problemes.join(' ; ')}`); r = null; continue; }
        r.verification = v;
        if (v.statut === 'signale') {
          console.log(`  ⚠ signalé par le vérificateur : ${v.problemes.join(' ; ')} → on essaie un autre sujet`);
          // jamais de « dernier recours » pour le Zoom ni pour une retouche : un texte signalé n'est pas gardé
          if (!ZOOM && !RETOUCHE && !secours) secours = {it, r};
          r = null;
          continue;
        }
        console.log(`  ${v.statut === 'ok' ? '✔ vérifié' : v.statut === 'corrige' ? '✎ corrigé par le vérificateur' : '… vérificateur indisponible'}${v.problemes.length ? ` : ${v.problemes.join(' ; ')}` : ''}`);
      } else {
        r = sansIA(it);
        if (!r) continue;
      }
      groupesPris.add(it.groupe ?? it.id);
      return {it, r};
    } catch (e) {
      console.warn(`  ✖ ${it.titre.slice(0, 70)} : ${e.message}`);
    }
  }
  if (secours) { groupesPris.add(secours.it.groupe ?? secours.it.id); return secours; }
  return null;
};

// Aucun repère d'heure ni de jour dans les textes (ni « ce midi », ni « à demain ») : la vidéo reste juste même publiée en retard
const NOMS_EDITION = {matin: 'Tes 3 infos tech du jour', midi: 'Le Zoom', soir: 'Le Flash', choc: 'L’info choc'};
// Pas assez d'infos nouvelles (midi, soir) : pas de vidéo, mais une fiche « sans édition » pour que l'app et la
// notification te le disent (et que les créneaux suivants ne recommencent pas pour rien)
const sansEdition = (raison) => {
  if (EDITION === 'matin') { console.error(`✖ ${raison} : script non créé.`); process.exit(1); }
  fs.mkdirSync(path.dirname(sortie), {recursive: true});
  fs.writeFileSync(sortie, `${JSON.stringify({date, edition: EDITION, statut: 'sans_edition', raison, genere: new Date().toISOString(), scenes: []}, null, 2)}\n`);
  console.log(`⏸ Pas d'édition « ${NOMS_EDITION[EDITION]} » aujourd'hui : ${raison}`);
  process.exit(0);
};

// ---------- Retouche d'une seule info (boutons de l'app) ----------
// « remplacer » : l'info est retirée, une autre du même genre prend sa place ; « clarifier » : la même info, réécrite
// plus clairement en tenant compte de ta remarque. Les autres infos de la vidéo ne bougent pas.
let ancien = null;
let retouche = null;
if (RETOUCHE) {
  ancien = JSON.parse(fs.readFileSync(sortie, 'utf8'));
  const ids = ancien.auto?.sujets ?? [];
  const cible = parId.get(ids[RETOUCHE - 1]);
  if (!cible) { console.error(`✖ Info n°${RETOUCHE} introuvable dans les titres du jour : retouche impossible.`); process.exit(1); }
  ids.forEach((id, k) => { const x = parId.get(id); if (x && k !== RETOUCHE - 1) groupesPris.add(x.groupe ?? x.id); });
  console.log(`✏️  Retouche de l'info n°${RETOUCHE} (${MODE}) : ${cible.titre}${NOTE ? `\n   Remarque : ${NOTE}` : ''}`);
  if (MODE === 'remplacer') {
    groupesPris.add(cible.groupe ?? cible.id);
    echecs.add(cible.id);
    const multi = !ZOOM && !CHOC;
    const memeGenre = (c) => !multi || Boolean(c.afrique && c.afriqueTexte !== false) === Boolean(cible.afrique && cible.afriqueTexte !== false);
    const suivant = tries.find((c) => memeGenre(c) && c.note > -50 && !groupesPris.has(c.groupe ?? c.id) && !echecs.has(c.id));
    retouche = suivant ? await rediger(suivant, memeGenre) : null;
  } else {
    const base = NOTE || 'le texte n’était pas assez clair, ni assez complet pour comprendre sans lire l’article';
    cible.consigneRetouche = base;
    // jusqu'à 3 essais sur la même info, en disant à l'IA pourquoi l'essai précédent a été refusé
    for (let essai = 1; essai <= 3 && !retouche; essai++) {
      echecs.delete(cible.id);
      groupesPris.delete(cible.groupe ?? cible.id);
      if (essai > 1) console.log(`  ↻ nouvel essai (${essai}/3)`);
      retouche = await rediger(cible, () => false);
      cible.consigneRetouche = `${base}. ATTENTION : ton essai précédent a été refusé (phrase trop longue ou mal formée) : écris des phrases simples et complètes, ${FLASH ? '25 à 40' : '20 à 40'} mots au plus pour la phrase principale`;
    }
  }
  if (!retouche) { console.error('✖ Aucune version correcte trouvée : la vidéo reste telle quelle.'); process.exit(1); }
}

const selection = (brouillon.selection ?? []).map((id) => parId.get(id)).filter(Boolean);
const infos = [];
if (RETOUCHE) {
  if (ZOOM || CHOC) infos.push(retouche); // une seule info : on refait toute la vidéo avec la nouvelle version
} else if (ZOOM || CHOC) {
  if (!avecIA) sansEdition('l’IA de rédaction n’a pas démarré');
  const x = await rediger(selection[0] ?? tries[0], () => true);
  if (x) infos.push(x);
  if (!infos.length) sansEdition(CHOC ? 'aucune info nouvelle assez forte' : 'aucune info nouvelle assez riche pour un zoom');
} else {
  const tech = selection.filter((s) => !s.afrique);
  const afr = selection.find((s) => s.afrique);
  for (const s of tech) { const x = await rediger(s, (c) => !c.afrique); if (x) infos.push(x); }
  const xa = await rediger(afr ?? tries.find((c) => c.afrique), (c) => c.afrique);
  if (xa) infos.push(xa);
  if (infos.length < (FLASH ? 3 : 2)) sansEdition(`seulement ${infos.length} info(s) nouvelle(s) assez solide(s)`);
  // Flash : 90 secondes au plus (limite des Reels Facebook) ; si c'est trop long, on garde 3 infos bien expliquées
  const motsFlash = () => infos.reduce((t, {r}) => t + mots(r.phrase1) + mots(r.phrase2), 0);
  while (FLASH && infos.length > 3 && motsFlash() > 175) {
    const k = infos.findLastIndex(({it}) => !it.afrique);
    console.log(`  ✂ Flash trop long (${motsFlash()} mots) : on retire « ${infos[k].r.titre_ecran} »`);
    infos.splice(k, 1);
  }
}

// ---------- Titres accrocheurs ----------
// Étape à part, une fois le texte vérifié. Gemini seulement : sans lui, on garde les titres d'origine (pas d'IA locale pour ça).
if (!geminiHS) await accrocherTitres(infos.length ? infos : [retouche], {choc: CHOC});
// Une touche d'humour en ouverture (jamais sur un sujet grave ; pas pour l'info choc, qui n'a pas de voix)
if (!geminiHS && !CHOC && config.humour !== false && (!RETOUCHE || ZOOM || RETOUCHE === 1)) {
  const premiere = infos[0] ?? retouche;
  if (premiere) premiere.r.blague = await trouverBlague(premiere);
}

// ---------- Script ----------
const ORDINAUX = ['Première', 'Deuxième', 'Troisième', 'Quatrième', 'Cinquième'];
const jjmm = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : `${date.slice(8, 10)}/${date.slice(5, 7)}`);
// (« ? » et « : » restent collés au mot d'avant)
// Coupe selon la largeur (environ 14 lettres par ligne à l'écran), en 5 lignes au plus, sans jamais perdre un mot
const lignes = (t) => {
  const m = t.replace(/\s+([?:;!»])/g, '\u00a0$1').split(/[^\S\u00a0]+/).filter(Boolean);
  for (let max = 14; ; max += 2) {
    const l = [];
    for (const x of m) { if (l.length && `${l.at(-1)} ${x}`.length <= max) l[l.length - 1] += ` ${x}`; else l.push(x); }
    if (l.length <= 5) return l;
  }
};
const multiRetouche = RETOUCHE && !ZOOM && !CHOC;
const n = multiRetouche ? Math.max(...ancien.scenes.map((s) => s.info ?? 0)) : infos.length;
const nLettres = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq'][n] ?? String(n);
const numJour = Math.floor(new Date(`${date}T12:00:00Z`).getTime() / 86400000);
const tourne = (liste) => liste[numJour % liste.length];
// « chez nous » seulement si l'info parle vraiment de l'Afrique (un média africain peut parler de l'Europe)
const chezNous = (it) => (it.afriqueTexte ?? it.afrique);
// Info africaine : on dit « en Afrique », sauf si la phrase nomme déjà le lieu (« En Namibie, … », « Au Kenya, … »)
const lieuDit = (t) => /^\s*(en|au|aux|à|dans le|dans la)\s+\p{Lu}/u.test(t ?? '');
const enAfrique = (it, r) => chezNous(it) && !lieuDit(r.phrase1);
// la source affichée est la source officielle quand on l'a trouvée et vérifiée, le média devient « via »
const commun = (it, k) => ({info: k + 1, ...(it.afrique ? {afrique: true} : {}),
  source: it.primaire ? {nom: it.primaire.nom, date: jjmm(it.date), url: it.primaire.url, via: it.source, viaUrl: it.lien}
    : {nom: it.source, date: jjmm(it.date), url: it.lien}});
const extras = (r) => ({...(r.etapes?.length ? {etapes: r.etapes} : {}), ...(r.verification ? {verification: r.verification} : {})});

// Titre YouTube : 100 caractères au plus, coupé entre deux mots (suffixe court si le titre est long)
const titreYt = (titre, suffixe, suffixeCourt = suffixe) => {
  if (titre.length + suffixe.length <= 100) return titre + suffixe;
  const place = 100 - suffixeCourt.length;
  return (titre.length <= place ? titre : `${titre.slice(0, place - 1).replace(/\s+\S*$/, '')}…`) + suffixeCourt;
};
const accrocheDe = (r) => (r.accroche && mots(r.accroche) <= 10 ? r.accroche : r.titre_ecran);
// Ouverture de la vidéo : l'accroche de la 1re info, puis une phrase d'annonce qui change selon le jour
const sceneIntro = (r0) => {
  const tc = accrocheDe(r0);
  const N = nLettres[0].toUpperCase() + nLettres.slice(1);
  return {
    gabarit: 'titreChoc', surtitre: ZOOM_IA ? 'L’IA utile pour toi' : POUR_TOI ? 'Ce que ça change pour toi' : ZOOM ? 'Le Zoom' : FLASH ? `Le Flash · ${n} infos` : `Tes ${n} infos tech du jour`, lignes: lignes(tc), surligne: Math.min(2, lignes(tc).length - 1),
    // avec une blague : la situation d'abord, puis l'info (et le nombre d'infos pour le Flash)
    voix: r0.blague ? [point(r0.blague), point(tc), FLASH ? `Et ce n’est pas tout : ${nLettres} infos dans ton Flash.` : ''].filter(Boolean).join(' ') : `${point(tc)} ${POUR_TOI
      ? ZOOM_IA ? tourne(['On t’explique simplement à quoi ça sert.', 'L’IA utile : à quoi ça sert, pour toi.', 'Une nouveauté IA, expliquée sans jargon.'])
      : tourne(['Voici ce que ça change pour toi.', 'Une info, et ce qu’elle change pour toi.', 'Ça te concerne : on t’explique.'])
      : ZOOM
      ? tourne(['On prend le temps de zoomer sur une seule info.', 'Une info, expliquée simplement : c’est le Zoom.', 'On zoome sur l’info qui compte.', 'Ton Zoom commence : une info, bien expliquée.'])
      : FLASH
        ? tourne([`C’est le Flash : ${nLettres} infos expliquées simplement.`, `Ton Flash : ${nLettres} infos express.`, 'L’essentiel de la tech, en accéléré.', `${N} infos, bien expliquées : c’est le Flash.`])
        : tourne([`Voici tes ${nLettres} infos tech du jour.`, `C’est parti pour tes ${nLettres} infos tech du jour.`, 'Voici ce qu’il fallait retenir aujourd’hui en tech.', `${N} infos tech, en une minute.`, 'Ton point tech du jour commence maintenant.'])}`,
  };
};
// Scènes d'une info (matin et Flash)
const LIENS_FLASH = ['D’abord', 'Ensuite', 'Autre info', 'Pendant ce temps', 'Et pour finir'];
const scenesInfo = ({it, r}, k) => {
  const c = commun(it, k);
  if (FLASH) {
    const lien = enAfrique(it, r) ? 'En Afrique' : k === n - 1 ? 'Et pour finir' : LIENS_FLASH[k];
    return [{gabarit: 'titreInfo', titre: r.titre_ecran, voix: [`${lien} : ${point(r.phrase1)}`, point(r.phrase2)].filter(Boolean).join(' '), ...extras(r), ...c}];
  }
  const intro = `${ORDINAUX[k]} info${enAfrique(it, r) ? ', en Afrique' : ''} : ${point(r.phrase1)}`;
  if (r.chiffre != null && r.phrase2) {
    return [{gabarit: 'titreInfo', titre: r.titre_ecran, voix: intro, ...extras(r), ...c},
      {gabarit: 'chiffre', valeur: r.chiffre, suffixe: r.chiffre_unite || '', voix: point(r.phrase2), ...c}];
  }
  return [{gabarit: 'titreInfo', titre: r.titre_ecran, voix: [intro, point(r.phrase2)].filter(Boolean).join(' '), ...extras(r), ...c}];
};
// question de fin écrite pour le sujet (null si absente, trop courte ou trop générale)
const questionFin = (r) => {
  const q = nettoyer(r?.question_fin ?? '').replace(/\s*\?*$/, ' ?');
  if (!q || mots(q) < 4 || mots(q) > 16) return null;
  if (/en penses quoi|ton avis|bonne ou (une )?mauvaise|tu le savais|t'en penses/i.test(q)) return null;
  return q;
};
const titreMulti = (r0) => (FLASH ? titreYt(r0.titre_ecran, ' | Le Flash') : titreYt(r0.titre_ecran, ' | Tech en 60'));

let script;
if (multiRetouche) {
  // on remplace seulement les scènes de l'info retouchée (et l'ouverture si c'est la 1re info)
  const nouvelles = scenesInfo(retouche, RETOUCHE - 1);
  let posee = false;
  const scenes = ancien.scenes.flatMap((sc) => {
    if (sc.info === RETOUCHE) { if (posee) return []; posee = true; return nouvelles; }
    if (sc.gabarit === 'titreChoc' && RETOUCHE === 1) return [sceneIntro(retouche.r)];
    return [sc];
  });
  const sujets = [...(ancien.auto?.sujets ?? [])]; sujets[RETOUCHE - 1] = retouche.it.id;
  const titres = [...(ancien.auto?.titres ?? [])]; titres[RETOUCHE - 1] = retouche.it.titre;
  script = {...ancien, statut: 'a_valider', titreYoutube: RETOUCHE === 1 ? titreMulti(retouche.r) : ancien.titreYoutube, scenes,
    auto: {...ancien.auto, sujets, titres, retouches: [...(ancien.auto?.retouches ?? []), {info: RETOUCHE, mode: MODE, note: NOTE, quand: new Date().toISOString()}]}};
} else {
  const premier = infos[0].r;
  const scenes = [];
  let FINS = null;
  let titreYoutube;
  if (CHOC) {
    // ---- L'INFO CHOC (10 h) : une seule image animée, en musique, sans voix
    const {it, r} = infos[0];
    scenes.push({gabarit: 'choc', titre: r.phrase_choc, motCle: r.mot_cle, contexte: r.contexte,
      ...(r.chiffre != null ? {valeur: r.chiffre, suffixe: r.chiffre_unite || ''} : {}), ...extras(r), ...commun(it, 0)});
    titreYoutube = titreYt(r.phrase_choc, ' | L’info choc');
  } else if (ZOOM) {
    // ---- LE ZOOM (midi) : une seule info, en 3 temps : ce qui se passe, pourquoi c'est important, ce que ça change pour toi
    const {it, r} = infos[0];
    scenes.push(sceneIntro(r));
    const c = commun(it, 0);
    const quoi = `Ce qui se passe${enAfrique(it, r) ? ', en Afrique' : ''} : ${point(r.phrase1)}`;
    if (r.chiffre != null && r.phrase2) {
      scenes.push({gabarit: 'titreInfo', surtitre: 'Ce qui se passe', titre: r.titre_ecran, voix: quoi, ...extras(r), ...c});
      scenes.push({gabarit: 'chiffre', valeur: r.chiffre, suffixe: r.chiffre_unite || '', voix: point(r.phrase2), ...c});
    } else {
      scenes.push({gabarit: 'titreInfo', surtitre: 'Ce qui se passe', titre: r.titre_ecran, voix: [quoi, point(r.phrase2)].filter(Boolean).join(' '), ...extras(r), ...c});
    }
    if (POUR_TOI) scenes.push({gabarit: 'pointsCles', titre: ZOOM_IA ? 'À quoi ça te sert' : 'Ce que ça change pour toi', points: r.points,
      voix: [r.pour_toi ? `Et pour toi ? ${point(r.pour_toi)}` : `Pourquoi c’est important ? ${point(r.pourquoi)}`, r.conseil ? `Mon conseil : ${point(r.conseil.charAt(0).toLowerCase() + r.conseil.slice(1))}` : ''].filter(Boolean).join(' '), ...c});
    else scenes.push({gabarit: 'pointsCles', titre: 'Pourquoi c’est important', points: r.points,
      voix: [`Pourquoi c’est important ? ${point(r.pourquoi)}`, r.pour_toi ? `Et pour toi ? ${point(r.pour_toi)}` : ''].filter(Boolean).join(' '), ...c});
    FINS = [
      ['Tu en penses quoi ?', 'Et toi, tu en penses quoi ? Dis-le en commentaire, et abonne-toi pour le prochain Zoom.'],
      ['Bonne ou mauvaise nouvelle ?', 'Pour toi, c’est une bonne ou une mauvaise nouvelle ? Réponds en commentaire, et abonne-toi.'],
      ['Ça te concerne ?', 'Est-ce que ça te concerne directement ? Raconte-le en commentaire, et abonne-toi.'],
      ['Le prochain Zoom ?', 'Sur quelle info tu veux qu’on zoome la prochaine fois ? Propose-la en commentaire.'],
      ['Tu étais au courant ?', 'Tu étais déjà au courant ? Dis-le en commentaire, et rendez-vous au prochain Zoom.'],
    ];
    if (questionFin(r)) FINS = [[questionFin(r), `${questionFin(r)} Dis-le en commentaire, et partage la vidéo à quelqu’un que ça peut aider.`]];
    else if (POUR_TOI) FINS = [      ['Ça te concerne ?', 'Ça te concerne ? Dis-le en commentaire, et partage la vidéo à quelqu’un que ça peut aider.'],
      ['Tu savais ?', 'Tu le savais déjà ? Réponds en commentaire, et abonne-toi : chaque jour, une info qui te concerne.'],
    ];
    titreYoutube = titreYt(r.titre_ecran, POUR_TOI ? ' | Tech en 60' : ' | Le Zoom');
  } else {
    // ---- MATIN (3 infos détaillées) ou FLASH du soir (3 ou 4 infos, 2 phrases chacune, 90 s au plus)
    scenes.push(sceneIntro(premier));
    infos.forEach((x, k) => scenes.push(...scenesInfo(x, k)));
    // Fin : une question différente chaque jour (rotation selon la date), pour ne pas répéter la même phrase
    FINS = FLASH ? [
      ['Laquelle retiens-tu ?', 'Laquelle de ces infos tu retiens ? Dis-le en commentaire, et abonne-toi.'],
      ['La plus importante ?', 'Pour toi, laquelle est la plus importante ? Réponds en commentaire, et abonne-toi.'],
      ['Une info oubliée ?', 'On en a oublié une ? Partage-la en commentaire, et abonne-toi pour le prochain Flash.'],
      ['Ta préférée ?', 'Ta préférée parmi ces infos ? Écris-la en commentaire, et rendez-vous au prochain Flash.'],
      ['Laquelle t’a surpris ?', 'C’était le Flash. Dis-moi en commentaire laquelle t’a surpris, et abonne-toi.'],
    ] : [
      ['Laquelle te surprend le plus ?', 'Laquelle te surprend le plus ? Dis-le en commentaire, et abonne-toi pour ne rien rater.'],
      ['Laquelle t’a le plus marqué ?', 'Laquelle de ces infos t’a le plus marqué ? Réponds en commentaire, et abonne-toi pour ne rien rater.'],
      ['Ton avis compte !', 'Et toi, tu en penses quoi ? Donne ton avis en commentaire, et abonne-toi pour la suite.'],
      ['Laquelle partager en premier ?', 'Laquelle tu partagerais en premier ? Dis-le-moi en commentaire, et abonne-toi.'],
      ['Bonne ou mauvaise nouvelle ?', 'Pour toi, c’est plutôt une bonne ou une mauvaise nouvelle ? Écris-le en commentaire, et abonne-toi.'],
      ['Tu le savais déjà ?', 'Tu connaissais déjà l’une de ces infos ? Dis-le en commentaire, et reviens pour les trois prochaines.'],
      ['Laquelle te concerne ?', 'Laquelle de ces infos te concerne le plus ? Réponds en commentaire, et abonne-toi pour la suite.'],
      ['Une info à ajouter ?', 'Tu as vu passer une autre info tech aujourd’hui ? Partage-la en commentaire, et abonne-toi.'],
      ['Ton coup de cœur du jour ?', 'Quel est ton coup de cœur parmi ces trois infos ? Dis-le en commentaire, et abonne-toi.'],
      ['Ça change quoi pour toi ?', 'Qu’est-ce que ça change pour toi, au quotidien ? Raconte-le en commentaire, et abonne-toi pour la suite.'],
    ];
    // question propre au sujet de la 1re info (la plus importante), sinon une question générale qui tourne
    if (questionFin(premier)) FINS = [[questionFin(premier), `${questionFin(premier)} Réponds en commentaire, et abonne-toi${FLASH ? ' pour le prochain Flash' : ' pour ne rien rater'}.`]];
    titreYoutube = titreMulti(premier);
  }
  if (FINS) {
    const [titreFin, voixFin] = tourne(FINS);
    // toujours un appel à s'abonner (99 % des spectateurs sont nouveaux)
    scenes.push({gabarit: 'fin', titre: titreFin, voix: /abonne/i.test(voixFin) ? voixFin : `${voixFin} Et abonne-toi pour ne rien rater.`});
  }
  // Recherche YouTube (21 % des vues) : le nom de l'appli ou du produit en tête du titre, s'il n'y est pas déjà
  {
    const source = `${infos[0]?.it?.titre ?? ''} ${titreYoutube ?? ''}`;
    const sensible = (re) => new RegExp(re.source, 'u'); // majuscules respectées : « Le Chat » (Mistral), pas « le chat »
    const nom = source.match(sensible(GRANDS_ASSISTANTS))?.[0] ?? source.match(sensible(OUTILS_GRAND_PUBLIC))?.[0];
    if (nom && titreYoutube && !titreYoutube.toLowerCase().includes(nom.toLowerCase()) && titreYoutube.length + nom.length + 3 <= 100) titreYoutube = `${nom} : ${titreYoutube}`;
  }
  script = {
    date, edition: EDITION, statut: 'a_valider',
    auto: {modele: avecIA ? (geminiHS ? MODELE : GEMINI.redacteur) : null, verificateur: avecIA ? (geminiHS ? VERIFICATEUR : GEMINI.verificateur) : null, genere: new Date().toISOString(),
      sujets: infos.map(({it}) => it.id), titres: infos.map(({it}) => it.titre), ...(infos[0]?.r.blague ? {blague: infos[0].r.blague} : {}),
      ...(RETOUCHE ? {retouches: [...(ancien?.auto?.retouches ?? []), {info: RETOUCHE, mode: MODE, note: NOTE, quand: new Date().toISOString()}]} : {})},
    titreYoutube,
    scenes,
  };
}
fs.mkdirSync(path.dirname(sortie), {recursive: true});
fs.writeFileSync(sortie, `${JSON.stringify(script, null, 2)}\n`);
console.log(`\n✔ ${path.relative(racine, sortie)} : ${RETOUCHE ? `info n°${RETOUCHE} ${MODE === 'remplacer' ? 'remplacée par' : 'réécrite'} « ${retouche.r.titre_ecran ?? retouche.r.phrase_choc} »` : infos.map(({r}) => r.titre_ecran).join(' / ')}`);
