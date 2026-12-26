// Écrit la prochaine vidéo paysage de 3 minutes avec Gemini (gratuit), selon le format du jour :
//   lundi    explique  « L'IA expliquée simplement » : une notion (agent IA, deepfake…) avec des mots de tous les jours
//   mardi    protege   « Protège-toi » : une arnaque ou un risque, les signes, les bons réflexes
//   mercredi dossier   « Le dossier » : l'info la plus forte des 7 derniers jours, expliquée en profondeur (d'après l'article)
//   vendredi semaine   « Les 5 infos tech de la semaine » : reprises des vidéos déjà vérifiées de la semaine
//   dimanche tuto      « L'IA pratique » : un usage concret de l'IA, étape par étape
//   node scripts/ecrire-long.mjs <format>   → data/longs/<id>.json, et affiche l'id
// Prudence : rien d'inventé. Pour le dossier et la semaine, seuls les faits des textes fournis ; chaque chiffre doit s'y trouver.
// Pour les formats « pédagogiques », ni chiffre, ni date, ni prix, ni version, ni actualité d'entreprise.
// Si aucune réponse ne passe les contrôles, le script s'arrête en erreur : rien n'est fabriqué ni publié.
import fs from 'node:fs';
import path from 'node:path';
import {lireArticle} from './source-primaire.mjs';
import {FILM, STYLE_FILM, filmPb} from './style-film.mjs';

const racine = path.resolve(import.meta.dirname, '..');
export const FORMATS = ['explique', 'protege', 'dossier', 'semaine', 'tuto'];
const format = process.argv[2];
if (!FORMATS.includes(format)) throw new Error(`Usage : node scripts/ecrire-long.mjs ${FORMATS.join('|')}`);
const GEMINI = process.env.GEMINI_API_KEY ?? '';
if (!GEMINI) throw new Error('Clé GEMINI_API_KEY absente');
const MODELES = ['gemini-3.5-flash', 'gemini-flash-latest', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];

const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const histo = (() => { try { return fs.readFileSync(path.join(racine, 'historique-longs.txt'), 'utf8'); } catch { return ''; } })();
const dejaFait = (id) => histo.includes(` ${id} `);
const lire = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const jour = (d) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);

// ---------- Le sujet du jour ----------
let sujet; let id; let source = ''; let sourcesDesc = [];
if (['explique', 'protege', 'tuto'].includes(format)) {
  const liste = JSON.parse(fs.readFileSync(path.join(racine, 'data', 'longs', 'programme.json'), 'utf8'))[format];
  const p = liste.find((x) => !dejaFait(`${format}-${slug(x)}`)) ?? liste[0]; // liste finie : on recommence
  sujet = p; id = `${format}-${slug(p)}`;
  // texte déjà relu et approuvé (« relu »: true dans la fiche), pas encore publié : on le garde tel quel
  if (!dejaFait(id) && lire(path.join(racine, 'data', 'longs', `${id}.json`))?.relu) { console.log(id); process.exit(0); }
} else {
  // les vidéos de la semaine (déjà relues et vérifiées) : leurs infos, avec l'article d'origine
  const infos = [];
  for (let d = 1; d <= 7; d++) {
    for (const suffixe of ['', '-midi', '-soir']) {
      const cle = `${jour(d)}${suffixe}`;
      const s = lire(path.join(racine, 'data', `${cle}.json`));
      const b = lire(path.join(racine, 'brouillons', `${cle}.json`));
      if (!s || !['valide', 'publie'].includes(s.statut) || !s.auto?.sujets) continue;
      const voixParInfo = new Map();
      for (const sc of s.scenes ?? []) if (sc.info) voixParInfo.set(sc.info, `${voixParInfo.get(sc.info) ?? ''} ${sc.voix ?? ''}`.trim());
      s.auto.sujets.forEach((sid, k) => {
        const it = b?.items?.find((x) => x.id === sid);
        const titreVideo = (s.scenes ?? []).find((sc) => sc.info === k + 1 && sc.gabarit === 'titreInfo')?.titre;
        const voix = voixParInfo.get(k + 1) ?? (s.scenes ?? []).filter((sc) => sc.gabarit !== 'fin').map((sc) => sc.voix).join(' ');
        if (it && titreVideo && voix) infos.push({cle, rang: k, titre: titreVideo, voix, lien: it.lien, source: it.source, note: it.note ?? 0, titreArticle: it.titre});
      });
    }
  }
  // une info par sujet (le même titre d'article peut revenir dans deux éditions)
  const uniques = [...new Map(infos.map((x) => [slug(x.titreArticle), x])).values()];
  if (format === 'dossier') {
    const choix = uniques.filter((x) => !dejaFait(`dossier-${slug(x.titre)}`)).sort((a, b) => b.note - a.note || a.rang - b.rang)[0];
    if (!choix) throw new Error('Aucune info de la semaine pour le dossier');
    const article = await lireArticle(choix.lien).catch(() => null);
    sujet = choix; id = `dossier-${slug(choix.titre)}`;
    source = `Source : ${choix.source} (${choix.lien})\nTitre de l'article : ${choix.titreArticle}\n${article ? `Article :\n${article}` : ''}\nCe que notre vidéo du ${choix.cle.slice(0, 10)} en a dit (déjà vérifié) :\n${choix.voix}`;
    sourcesDesc = [`${choix.source} : ${choix.lien}`];
  } else {
    // la 1re info de chaque édition d'abord (la plus importante), sujets différents, 5 au plus
    const cinq = uniques.sort((a, b) => a.rang - b.rang || b.note - a.note).slice(0, 5);
    if (cinq.length < 4) throw new Error(`Pas assez d'infos cette semaine (${cinq.length})`);
    sujet = cinq; id = `semaine-${jour(1)}`;
    source = cinq.map((x, i) => `INFO ${i + 1} (${x.source}) : ${x.titre}\n${x.voix}`).join('\n\n');
    sourcesDesc = cinq.map((x) => `${x.source} : ${x.lien}`);
  }
}
console.error(`📰 ${format} : ${id}`);

// ---------- Consignes ----------
const commun = `Chaîne « Tech en 60 » : actualité tech et IA pour un public d'Afrique francophone qui n'est pas technicien.
Tutoiement, mots simples, phrases courtes, ton chaleureux et clair, comme à un ami. Explique tout mot technique en quelques mots.
Les champs "voix" sont lus à voix haute : phrases naturelles, sans abréviation, sans parenthèses, sans liste à puces.
Français correct avec tous les accents. Jamais de tiret cadratin (« — »). Pas d'emoji.
La vidéo dure environ 3 minutes : tous les champs "voix" ensemble font 420 à 520 mots.${FILM.includes(format) ? `\n${STYLE_FILM}` : ''}`;
const pedago = `RÈGLE ABSOLUE : uniquement des explications générales et durables. Aucun chiffre, aucune date, aucun prix, aucun nom de version,
aucune actualité ni annonce d'entreprise, aucune statistique. Exemples de la vie de tous les jours (téléphone, WhatsApp, mobile money, école, travail).`;
const factuel = `RÈGLE ABSOLUE : tu n'inventes rien. Uniquement les faits des textes ci-dessous. Aucun chiffre, nom, date ou citation qui n'y est pas.
Ce qui n'est pas démontré (accusation, projet, intention) est au conditionnel ou attribué à la source (« selon … »). Cite la source au moins une fois.`;
const question = '"question": {"texte": "question de 5 à 14 mots sur le problème précis traité dans la vidéo, avec « tu », à laquelle on répond avec son expérience ou son avis (jamais « tu en penses quoi ? »)", "voix": "la question + « Réponds en commentaire, et abonne-toi pour ne rien rater. »"}';

const CONSIGNES = {
  explique: () => `Tu écris une vidéo YouTube de 3 minutes, « L'IA expliquée simplement » : ${sujet}.
${commun}
${pedago}
Réponds seulement par un objet JSON :
{
 "titreYoutube": "titre clair, 90 caractères au plus, commence par la question que les gens tapent (ex. « C'est quoi un deepfake ? »), finit par « | L'IA expliquée simplement »",
 "titre": "la notion, 1 à 5 mots", "sous": "sous-titre de 3 à 8 mots",
 "intro": "2 ou 3 phrases qui partent d'une situation de tous les jours et donnent envie de comprendre",
 "definition": {"grand": "définition en 5 à 12 mots", "voix": "3 ou 4 phrases : c'est quoi, avec une image simple"},
 "fonctionnement": [ 3 éléments {"t": "2 à 6 mots", "voix": "2 phrases : comment ça marche, étape par étape"} ],
 "usages": [ 3 éléments {"t": "2 à 6 mots", "voix": "2 phrases : un exemple concret dans la vie de tous les jours"} ],
 "attention": {"grand": "5 à 12 mots", "voix": "3 phrases : les limites et les précautions"},
 "retenir": {"grand": "l'idée à retenir, 5 à 12 mots", "voix": "2 phrases"},
 ${question}
}`,
  protege: () => `Tu écris une vidéo YouTube de 3 minutes, « Protège-toi », sur : ${sujet}.
${commun}
${pedago}
Réponds seulement par un objet JSON :
{
 "titreYoutube": "titre qui alerte sans faire peur inutilement, 90 caractères au plus, commence par les mots que les gens cherchent (ex. « Arnaque WhatsApp : », « Arnaque mobile money : »), finit par « | Protège-toi »",
 "titre": "le risque, 2 à 6 mots", "sous": "sous-titre de 3 à 8 mots",
 "intro": "6 à 8 phrases courtes : LA SCÈNE (voir ci-dessus), puis UNE phrase qui annonce le sujet et donne envie de rester",
 "scenario": {"grand": "comment ça se passe, 5 à 12 mots", "voix": "3 ou 4 phrases : le déroulé typique, sans nom réel"},
 "signes": [ 3 ou 4 éléments {"t": "un signe d'alerte, 2 à 7 mots", "voix": "1 ou 2 phrases"} ],
 "reflexes": [ 3 ou 4 éléments {"t": "un bon réflexe, à l'impératif, 2 à 7 mots", "voix": "1 ou 2 phrases"} ],
 "retour": "3 ou 4 phrases courtes : LE RETOUR dans la scène du début (voir ci-dessus)",
 "victime": {"grand": "si c'est déjà arrivé, 5 à 12 mots", "voix": "3 phrases : quoi faire tout de suite (prévenir sa banque ou son opérateur, changer ses mots de passe, prévenir ses proches…), sans numéro de téléphone"},
 ${question}
}`,
  dossier: () => `Tu écris une vidéo YouTube de 3 minutes, « Le dossier » : une info de la semaine expliquée en profondeur.
${source}

${commun}
${factuel}
Réponds seulement par un objet JSON :
{
 "titreYoutube": "titre exact et accrocheur, 90 caractères au plus, commence par le nom de l'appli, du produit ou du pays concerné, finit par « | Le dossier »",
 "titre": "4 à 9 mots", "sous": "sous-titre de 3 à 8 mots",
 "intro": "2 ou 3 phrases qui donnent envie de comprendre",
 "quoi": [ 2 éléments {"grand": "4 à 10 mots", "voix": "3 ou 4 phrases : ce qui se passe, qui fait quoi"} ],
 "pourquoi": [ 3 éléments {"t": "2 à 7 mots", "voix": "2 phrases : pourquoi c'est important, d'après les textes"} ],
 "pourToi": {"grand": "5 à 12 mots", "voix": "3 phrases : ce que ça peut changer pour le spectateur, au conditionnel si les textes ne l'affirment pas"},
 "suite": {"grand": "5 à 12 mots", "voix": "2 phrases : ce qu'on ne sait pas encore ou ce qu'il faut surveiller, sans rien inventer"},
 ${question}
}`,
  semaine: () => `Tu écris une vidéo YouTube de 3 minutes, « Les infos tech de la semaine », à partir de ces ${sujet.length} infos déjà vérifiées :
${source}

${commun}
${factuel}
Réponds seulement par un objet JSON :
{
 "titreYoutube": "titre accrocheur qui cite la plus forte des infos, 90 caractères au plus, finit par « | La semaine tech »",
 "sous": "sous-titre de 3 à 8 mots",
 "intro": "2 phrases qui annoncent les infos de la semaine",
 "infos": [ ${sujet.length} éléments, dans l'ordre {"titre": "4 à 9 mots", "grand": "l'essentiel en 5 à 12 mots", "voix": "4 ou 5 phrases : ce qui se passe et ce que ça change, avec la source"} ],
 ${question}
}`,
  tuto: () => `Tu écris une vidéo YouTube de 3 minutes, « L'IA pratique » : ${sujet}.
${commun}
${pedago} Ne promets aucune fonction précise d'une appli : parle de « un assistant d'IA comme ChatGPT, Gemini ou Meta AI ».
Réponds seulement par un objet JSON :
{
 "titreYoutube": "titre concret, 90 caractères au plus, commence par « Comment » (ex. « Comment utiliser l'IA pour écrire un CV »), finit par « | L'IA pratique »",
 "titre": "2 à 7 mots", "sous": "sous-titre de 3 à 8 mots",
 "intro": "2 ou 3 phrases sur le problème de tous les jours que ça règle",
 "etapes": [ 4 éléments {"t": "à l'impératif, 2 à 7 mots", "voix": "2 phrases"} ],
 "exemple": {"grand": "un exemple de demande à écrire à l'assistant, 8 à 20 mots, entre guillemets", "voix": "2 ou 3 phrases : ce qu'il faut écrire et pourquoi"},
 "astuces": [ 3 éléments {"t": "2 à 7 mots", "voix": "1 ou 2 phrases"} ],
 "attention": {"grand": "5 à 12 mots", "voix": "3 phrases : vérifier les réponses, ne pas donner d'informations privées (mot de passe, code, numéro de carte)"},
 ${question}
}`,
};

// ---------- Contrôles ----------
const erreurs = [];
const verifier = (j) => {
  erreurs.length = 0;
  const err = (m) => erreurs.push(m);
  const voix = [];
  const court = (x, max, nom) => { if (typeof x !== 'string' || !x.trim() || x.length > max) err(`${nom} manquant ou trop long`); };
  const v = (x, max, nom) => { court(x, max, nom); if (typeof x === 'string') voix.push(x); };
  const liste = (l, min, max, nom, maxT = 50, maxV = 450) => {
    if (!(l?.length >= min && l.length <= max)) err(`${nom} : ${min} à ${max} éléments`);
    for (const x of l ?? []) { if (x.t != null || x.titre != null || !x.grand) court(x.t ?? x.titre, maxT + 20, nom); if (x.grand) court(x.grand, 110, nom); v(x.voix, maxV + 250, `${nom} (voix)`); }
  };
  const tout = JSON.stringify(j);
  if (/—/.test(tout)) err('tiret cadratin');
  if (/\p{Extended_Pictographic}/u.test(tout)) err('emoji');
  court(j.titreYoutube, 100, 'titre YouTube'); court(j.sous, 70, 'sous-titre'); v(j.intro, 700, 'intro');
  court(j.question?.texte, 110, 'question'); v(j.question?.voix, 400, 'question (voix)');
  if (/en penses quoi|ton avis \?|bonne ou (une )?mauvaise/i.test(j.question?.texte ?? '')) err('question trop générale');
  if (FILM.includes(format)) { v(j.retour, 420, 'retour'); }
  const bloc = (x, nom) => { court(x?.grand, 110, nom); v(x?.voix, 750, `${nom} (voix)`); };
  if (format === 'explique') { court(j.titre, 50, 'titre'); bloc(j.definition, 'définition'); liste(j.fonctionnement, 3, 3, 'fonctionnement'); liste(j.usages, 3, 3, 'usages'); bloc(j.attention, 'attention'); bloc(j.retenir, 'à retenir'); }
  if (format === 'protege') { court(j.titre, 60, 'titre'); bloc(j.scenario, 'scénario'); liste(j.signes, 3, 4, 'signes'); liste(j.reflexes, 3, 4, 'réflexes'); bloc(j.victime, 'victime'); }
  if (format === 'dossier') { court(j.titre, 70, 'titre'); liste(j.quoi, 2, 2, 'quoi'); liste(j.pourquoi, 3, 3, 'pourquoi'); bloc(j.pourToi, 'pour toi'); bloc(j.suite, 'suite'); }
  if (format === 'semaine') { liste(j.infos, sujet.length, sujet.length, 'infos', 70, 600); }
  if (format === 'tuto') { court(j.titre, 60, 'titre'); liste(j.etapes, 4, 4, 'étapes'); bloc(j.exemple, 'exemple'); liste(j.astuces, 3, 3, 'astuces'); bloc(j.attention, 'attention'); }
  // chiffres : interdits dans les formats pédagogiques ; ailleurs, chacun doit se trouver dans les textes fournis
  const nombres = (t) => (t.match(/\d[\d\s.,]*\d|\d/g) ?? []).map((n) => n.replace(/[\s.,]/g, ''));
  if (['explique', 'protege', 'tuto'].includes(format)) { const n = nombres(tout.replace(/\b(1|2|3|4)(re|er|e|ère)?\b/g, '')); if (n.length) err(`chiffres interdits ici : ${[...new Set(n)].slice(0, 5).join(', ')}`); }
  else { const connus = new Set(nombres(source)); const faux = nombres(tout).filter((n) => !connus.has(n)); if (faux.length) err(`chiffres absents des textes : ${[...new Set(faux)].slice(0, 5).join(', ')}`); }
  const mots = voix.join(' ').split(/\s+/).filter(Boolean).length;
  if (mots < 360) err(`texte trop court (${mots} mots) : développe les "voix" (vidéo de 3 minutes)`);
  if (mots > 640) err(`texte trop long (${mots} mots) : raccourcis les "voix"`);
  return erreurs.length === 0;
};

// ---------- Gemini ----------
// L'IA recopie parfois l'étiquette du modèle (« voix : … », lue à voix haute dans Verset le 22/12) : on l'enlève partout
const ETIQUETTE = /^\s*[«"']?\s*(voix( off)?|voice|narrat(eur|rice)|intro(duction)?|texte)\s*:\s*/i;
const sansEtiquette = (o) => (typeof o === 'string' ? o.replace(ETIQUETTE, '') : Array.isArray(o) ? o.map(sansEtiquette)
  : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, x]) => [k, sansEtiquette(x)])) : o);
const demander = async (modele, consigne) => {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(180000), headers: {'x-goog-api-key': GEMINI, 'Content-Type': 'application/json'},
    body: JSON.stringify({contents: [{parts: [{text: consigne}]}], generationConfig: {responseMimeType: 'application/json', temperature: 0.7}}),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Gemini ${r.status} : ${(j.error?.message ?? '').slice(0, 100)}`);
  return sansEtiquette(JSON.parse(j.candidates?.[0]?.content?.parts?.map((x) => x.text ?? '').join('') ?? '{}'));
};
let res = null;
let reserve = null; // texte juste, avec un défaut de style (formats racontés comme un film)
let secours = null; // texte bon sur tout, sauf un peu court : gardé si aucun autre ne passe (vidéo d'environ 2 min 20)
const base = CONSIGNES[format]();
recherche: for (const modele of MODELES) {
  let consigne = base;
  for (let essai = 1; essai <= 3; essai++) {
    try {
      const j = await demander(modele, consigne);
      const juste = verifier(j);
      const style = juste && FILM.includes(format) ? filmPb(j) : [];
      if (juste && !style.length) { res = j; console.error(`✔ Texte accepté (${modele}, essai ${essai})`); break recherche; }
      if (juste) { // juste, mais la scène n'est pas assez vivante : on le garde en réserve et on demande mieux
        if (!reserve || style.length < reserve.n) reserve = {n: style.length, j};
        console.error(`⚠ ${modele}, essai ${essai} : à rendre plus vivant : ${style.join(' ; ')}`);
        consigne = `${base}\n\nVoici ta réponse précédente :\n${JSON.stringify(j)}\n\nElle est juste, mais corrige ces points et rends le même JSON complet : ${style.join(' ; ')}`;
        continue;
      }
      console.error(`⚠ ${modele}, essai ${essai} refusé : ${erreurs.slice(0, 5).join(' ; ')}`);
      const n = Number(erreurs.length === 1 && erreurs[0].match(/trop court \((\d+) mots\)/)?.[1]);
      if (n >= 290 && n > (secours?.n ?? 0)) secours = {n, j};
      consigne = n ? `${base}\n\nVoici ta réponse précédente. Elle est bonne mais trop courte (${n} mots, il en faut au moins 420) :\n${JSON.stringify(j)}\n\nRends le même JSON complet, en ajoutant 1 ou 2 phrases utiles à CHAQUE champ "voix", sans rien inventer et sans répéter.`
        : `${base}\n\nTa réponse précédente a été refusée pour ces raisons, corrige-les : ${erreurs.join(' ; ')}`;
    } catch (e) {
      console.error(`⚠ ${modele} : ${e.message}`);
      if (/Gemini (400|404|429)/.test(e.message)) continue recherche;
    }
  }
}
if (!res && reserve) { res = reserve.j; console.error(`✔ Texte gardé malgré ${reserve.n} défaut(s) de style`); }
if (!res && secours) { res = secours.j; console.error(`✔ Texte un peu court accepté faute de mieux (${secours.n} mots)`); }
if (!res) throw new Error('Aucun texte n’a passé les contrôles : pas de vidéo paysage cette fois.');

// ---------- Fiche de la vidéo (sections → plans), lue par scripts/long.mjs ----------
const r = JSON.parse(JSON.stringify(res).replace(/\s*—\s*/g, ', '));
const idee = (x) => ({k: 'idee', grand: x.grand, voix: x.voix});
const liste = (titre, l, numeros = false) => ({k: 'liste', titre, numeros, items: l.map((x) => ({t: x.t ?? x.titre, voix: x.voix}))});
const chap = (num, titre, voix) => ({k: 'chapitre', num, titre, voix});
const fin = (palette) => ({nom: 'Et toi ?', fond: 'particules', palette, plans: [...(r.retour ? [{k: 'retour', voix: r.retour}] : []), {k: 'question', texte: r.question.texte, voix: r.question.voix},
  {k: 'fin', voix: 'Abonne-toi à Tech en 60 : chaque jour, la tech et l’IA expliquées simplement. À bientôt.'}]});
const intro = (surtitre, titre, palette) => ({nom: 'Introduction', fond: 'rayons', palette, plans: [{k: 'titre', surtitre, titre, sous: r.sous, voix: r.intro}]});
const SECTIONS = {
  explique: () => [intro("L'IA EXPLIQUÉE SIMPLEMENT", r.titre, 'violet'),
    {nom: "C'est quoi ?", fond: 'etoiles', palette: 'violet', plans: [chap(1, "C'est quoi ?", 'Commençons par le début.'), idee(r.definition)]},
    {nom: 'Comment ça marche', fond: 'aurore', palette: 'nuit', plans: [chap(2, 'Comment ça marche', 'Comment ça marche ?'), liste('Comment ça marche', r.fonctionnement, true)]},
    {nom: 'À quoi ça sert', fond: 'vagues', palette: 'mer', plans: [chap(3, 'À quoi ça sert', 'Et concrètement, à quoi ça sert ?'), liste('À quoi ça sert', r.usages)]},
    {nom: 'Attention', fond: 'bokeh', palette: 'or', plans: [idee(r.attention), idee(r.retenir)]}, fin('violet')],
  protege: () => [intro('PROTÈGE-TOI', r.titre, 'alerte'),
    {nom: 'Comment ça se passe', fond: 'etoiles', palette: 'alerte', plans: [chap(1, 'Comment ça se passe', 'Voici comment ça se passe.'), idee(r.scenario)]},
    {nom: 'Les signes', fond: 'aurore', palette: 'alerte', plans: [chap(2, "Les signes d'alerte", 'Les signes qui doivent t’alerter.'), liste("Les signes d'alerte", r.signes)]},
    {nom: 'Les bons réflexes', fond: 'vagues', palette: 'mer', plans: [chap(3, 'Les bons réflexes', 'Les bons réflexes.'), liste('Les bons réflexes', r.reflexes, true)]},
    {nom: 'Si ça t’arrive', fond: 'bokeh', palette: 'or', plans: [idee(r.victime)]}, fin('alerte')],
  dossier: () => [intro('LE DOSSIER', r.titre, 'nuit'),
    {nom: 'Ce qui se passe', fond: 'etoiles', palette: 'nuit', plans: [chap(1, 'Ce qui se passe', 'D’abord, ce qui se passe.'), ...r.quoi.map(idee)]},
    {nom: 'Pourquoi c’est important', fond: 'aurore', palette: 'violet', plans: [chap(2, 'Pourquoi c’est important', 'Pourquoi c’est important ?'), liste('Pourquoi c’est important', r.pourquoi, true)]},
    {nom: 'Pour toi', fond: 'vagues', palette: 'mer', plans: [chap(3, 'Ce que ça change pour toi', 'Et pour toi, ça change quoi ?'), idee(r.pourToi), idee(r.suite)]}, fin('nuit')],
  semaine: () => [intro('LA SEMAINE TECH', `Les ${r.infos.length} infos de la semaine`, 'nuit'),
    ...r.infos.map((x, i) => ({nom: x.titre, fond: ['etoiles', 'aurore', 'vagues', 'bokeh', 'rayons'][i % 5], palette: ['nuit', 'violet', 'mer', 'or', 'alerte'][i % 5],
      plans: [chap(i + 1, x.titre, `Info numéro ${i + 1}.`), idee(x)]})), fin('nuit')],
  tuto: () => [intro("L'IA PRATIQUE", r.titre, 'mer'),
    {nom: 'Étape par étape', fond: 'etoiles', palette: 'mer', plans: [chap(1, 'Étape par étape', 'Voici comment faire, étape par étape.'), liste('Étape par étape', r.etapes, true)]},
    {nom: 'Un exemple', fond: 'aurore', palette: 'violet', plans: [chap(2, 'Un exemple', 'Un exemple concret.'), idee(r.exemple)]},
    {nom: 'Les astuces', fond: 'vagues', palette: 'nuit', plans: [liste('Les astuces', r.astuces)]},
    {nom: 'Attention', fond: 'bokeh', palette: 'or', plans: [idee(r.attention)]}, fin('mer')],
};
const doc = {id, format, ...(FILM.includes(format) ? {film: true} : {}), titreYoutube: r.titreYoutube, sources: sourcesDesc, sections: SECTIONS[format]()};
fs.mkdirSync(path.join(racine, 'data', 'longs'), {recursive: true});
fs.writeFileSync(path.join(racine, 'data', 'longs', `${id}.json`), JSON.stringify(doc, null, 2));
console.log(id);
