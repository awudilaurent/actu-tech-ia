import {demanderGemini as chat} from './gemini-rapide.mjs';

// Titres accrocheurs : une étape à part, APRÈS la rédaction et la vérification du texte.
// 1. une IA propose 6 titres par info, avec des angles différents (conséquence pour toi, chiffre, surprise, question, tension) ;
// 2. une autre IA les compare à ce que dit la voix : elle écarte ceux qui trompent et note l'envie de regarder ;
// 3. le meilleur titre qui passe aussi les contrôles automatiques est gardé. Au moindre souci, l'ancien titre reste.
const mots = (t) => String(t ?? '').trim().split(/\s+/).filter((m) => /[\p{L}\d]/u.test(m)).length;
const nombres = (t) => (String(t).match(/\d+(?:[\s.,]\d+)*/g) ?? []).map((n) => n.replace(/[\s.,]/g, ''));
const propre = (t) => String(t ?? '').replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim().replace(/^["«\s]+|["»\s]+$/g, '').replace(/\.$/, '');

// Formules plates ou racoleuses : refusées d'office
const PLAT = /(?<!\p{L})(s['’]invite|en question|fait peau neuve|se met à jour|plus (puissant|intelligent|utile)e?s?|investit massivement|renforce|booste|dévoile|découvre(z)?|voici|nouveautés?|au quotidien|révolution\p{L}*|incroyable|choquant|tu ne vas pas (y )?croire|tu ne devineras|personne ne|tout le monde|info ou intox|secrets?|mortel\p{L}*|illimité\p{L}*|total(e|ement)?|absolue?s?|gagne \d[\d\s]*|enfin)(?!\p{L})/iu;

const SYSTEME = `Tu écris les titres de « Tech en 60 », des vidéos courtes d'actualité tech pour un public d'Afrique francophone.
Le spectateur fait défiler son téléphone : ton titre a une seconde pour l'arrêter. Il doit se dire « quoi ? », « et moi ? » ou « comment ça ? ».

CE QUI ACCROCHE (choisis ce qui est le plus fort DANS l'info) :
- la conséquence directe pour lui : « Ton forfait baisse dès lundi » au lieu de « Un opérateur annonce de nouveaux tarifs » ;
- le détail le plus surprenant ou le chiffre concret : « 4 heures de cours, sans un seul professeur » au lieu de « Une école mise sur le numérique » ;
- la tension, ce qui est à gagner, à perdre ou à craindre : « Ce faux SMS vide les comptes en un clic » au lieu de « Une arnaque par SMS signalée » ;
- le contraste : « Ce robot à 100 € bat celui à 2 000 € » au lieu de « Un robot abordable arrive ».
Ces exemples montrent la manière : ne les recopie pas, pars toujours des faits de l'info.

RÈGLES :
- 4 à 9 mots, 55 caractères au plus, mots simples, phrase parlée et naturelle ; le mot le plus fort au début ;
- concret : le titre contient LE fait précis, jamais une généralité ; évite le nom d'une entreprise inconnue, dis ce qu'elle fait ; si l'info parle d'une appli, d'un appareil ou d'un pays connu, NOMME-LE (« ChatGPT », « iPhone », « Kenya ») ; aucun sigle ni nom de version que le grand public ne connaît pas ;
- le titre reste VRAI : pas d'exagération, aucune promesse que la voix ne tient pas. Ce qui n'est pas décidé ou prouvé est au conditionnel, en question ou avec « veut », « pourrait », « bientôt ? » ;
- ne vise pas tout le monde si l'info ne concerne qu'un pays, une appli payante ou un modèle précis : dis-le ;
- une somme est toujours donnée avec sa monnaie (« 44 milliards de rands », pas « 44 milliards ») ;
- une question se termine par « ? » et la vidéo y répond ; français correct, avec tous les accents (« Écouteurs », « kényan ») ;
- si tu t'adresses au spectateur : « tu », « ton », jamais « vous » ;
- interdits : « découvre », « voici », « nouveauté », « se met à jour », « plus puissant », « s'invite », « révolution », « incroyable », point d'exclamation, emoji, tiret long ;
- majuscule au premier mot et aux noms propres seulement.`;

// une question garde son point d'interrogation
const questionner = (t) => (/^(que|quel|quelle|quels|quelles|est-ce)(?!\p{L})|\p{L}-(t-)?(il|elle|ils|elles|on|tu)(?!\p{L})/iu.test(t) && !/\?$/.test(t) ? `${t} ?` : t);

const voixDe = (r) => [r.phrase1, r.phrase2, r.pourquoi, r.pour_toi, r.contexte].filter(Boolean).join(' ');
const CONTROLE = (t, x, choc) => {
  const permis = new Set(nombres(`${x.it.titre} ${x.it.resume ?? ''} ${x.it.texte ?? ''} ${voixDe(x.r)} ${x.r.titre_ecran}`));
  if (mots(t) < 3 || mots(t) > (choc ? 13 : 10) || t.length > (choc ? 80 : 60)) return 'longueur';
  if (PLAT.test(t)) return 'formule plate';
  if (/(?<!\p{L})(millions?|milliards?|billions?)(?!\p{L})(?!\s+(?:de\s|d['’]))/iu.test(t)) return 'somme sans monnaie ni unité';
  if (/!|\p{Extended_Pictographic}/u.test(t)) return 'ponctuation';
  if (/(?<!\p{L})(vous|votre|vos)(?!\p{L})/iu.test(t)) return 'vouvoiement';
  const invente = nombres(t).find((n) => !permis.has(n));
  return invente ? `nombre inventé ${invente}` : null;
};

// infos : [{it, r}] ; r.titre_ecran et r.accroche (et r.phrase_choc) sont remplacés sur place.
// Toute erreur laisse les titres d'origine.
export const accrocherTitres = async (infos, {choc = false} = {}) => {
  const plats = await unTour(infos, {choc});
  // 2e tour pour les infos sans bon titre : l'IA sait lesquels ont été refusés
  if (plats.length) { console.log(`  ↻ 2e tour pour ${plats.length} info(s)`); await unTour(plats, {choc}); }
};
// Un tour : propose, juge, garde le meilleur. Rend les infos restées sans titre vraiment bon.
const unTour = async (infos, {choc}) => {
  const aRefaire = [];
  const fiche = (x, k) => `INFO ${k + 1}
Titre actuel (trop plat) : ${choc ? x.r.phrase_choc : x.r.titre_ecran}
Ce que dit la vidéo : ${voixDe(x.r)}
Titre de l'article : ${x.it.titre}${x.refuses?.length ? `\nTitres REFUSÉS (trompeurs ou trop banals), n'y reviens pas, pars d'un fait précis que dit la vidéo : ${x.refuses.join(' / ')}` : ''}`;
  try {
    const p = await chat('redacteur', {
      format: {type: 'object', required: ['infos'], properties: {infos: {type: 'array', items: {type: 'object', required: ['numero', 'titres'],
        properties: {numero: {type: 'integer'}, titres: {type: 'array', items: {type: 'string'}}}}}}},
      temperature: 0.9,
      messages: [{role: 'system', content: SYSTEME}, {role: 'user', content: `${infos.map(fiche).join('\n\n')}

Pour CHAQUE info, écris 8 titres vraiment différents (pas huit fois la même phrase retournée) : conséquence pour le spectateur, détail surprenant, chiffre s'il y en a un, question, tension, contraste.
Si l'info parle d'une appli ou d'un produit connu (ChatGPT, WhatsApp, iPhone, Gmail, TikTok…), mets son nom dans les premiers mots du titre : les gens le tapent dans la recherche YouTube.${choc ? '\nIci le titre est affiché seul, en très grand : 6 à 11 mots, 75 caractères au plus, et il dit clairement QUI fait QUOI.' : ''}
Réponds en JSON : {"infos": [{"numero": 1, "titres": ["…", "…"]}]}`}]});
    const choix = infos.map((x, k) => {
      const proposes = (p.infos ?? []).find((i) => Number(i.numero) === k + 1)?.titres ?? [];
      return [...new Set(proposes.map((t) => questionner(propre(String(t).replace(/\s+enfin(?!\p{L})/giu, '')))))].filter((t) => {
        const refus = CONTROLE(t, x, choc);
        if (refus) console.log(`    · écarté (${refus}) : ${t}`);
        return !refus;
      });
    });
    if (!choix.some((c) => c.length)) return infos;
    const v = await chat('verificateur', {
      format: {type: 'object', required: ['notes'], properties: {notes: {type: 'array', items: {type: 'object', required: ['info', 'titre', 'preuve', 'exact', 'envie'],
        properties: {info: {type: 'integer'}, titre: {type: 'integer'}, preuve: {type: 'string'}, exact: {type: 'boolean'}, envie: {type: 'integer'}}}}}},
      temperature: 0,
      messages: [{role: 'system', content: 'Tu es le rédacteur en chef d’une chaîne d’actualité tech en vidéos courtes. Tu es exigeant sur deux points : un titre ne trompe jamais le spectateur, et il donne vraiment envie de regarder.'},
        {role: 'user', content: `${infos.map((x, k) => `${fiche(x, k)}\nTitres proposés :\n${choix[k].map((t, i) => `  ${i + 1}. ${t}`).join('\n')}`).join('\n\n')}

Note CHAQUE titre proposé :
- "preuve" : d'abord, recopie le passage de « Ce que dit la vidéo » qui démontre le titre EN ENTIER ; "" si aucun passage ne le démontre ;
- "exact" : true seulement si la preuve couvre chaque mot du titre. Mets false dès que le titre :
  · déforme ou gonfle le fait (écouteurs à fil « sans recharge » : oui ; « batterie infinie » : non) ;
  · présente comme fait ou décidé ce qui est un projet, une demande ou une possibilité ;
  · fait peur ou accuse sans que la vidéo le dise (« espionne », « tes données volées ») ;
  · donne au spectateur ce qui ne touche qu'un pays, un concours, un abonnement payant, sans le préciser ;
  · confond qui fait l'action (l'IA aide le pilote : ce n'est pas l'IA qui tire) ;
  · promet un gain ou une somme sans dire qu'il faut un concours, un projet ou une sélection ;
  · ne laisse pas deviner de quoi parle l'info (appli, appareil ou sujet absent) ;
  · contient un sigle inconnu, une faute de français ou un accent oublié ;
- "envie" : de 0 à 10. 9 ou 10 = impossible de ne pas s'arrêter ; 5 = correct mais banal ; 2 = communiqué de presse. Un titre vague, ou qu'on ne comprend pas sans connaître le sujet, n'a jamais plus de 4 ;
Réponds en JSON : {"notes": [{"info": 1, "titre": 1, "preuve": "…", "exact": true, "envie": 7}]}`}]});
    infos.forEach((x, k) => {
      const classes = (v.notes ?? []).filter((n) => Number(n.info) === k + 1 && n.exact === true && mots(n.preuve) >= 3 && choix[k][n.titre - 1])
        .sort((a, b) => b.envie - a.envie);
      x.refuses = choix[k].filter((t, i) => !(classes[0]?.titre === i + 1 && classes[0].envie >= 7));
      const avant = choc ? x.r.phrase_choc : x.r.titre_ecran;
      (v.notes ?? []).filter((n) => Number(n.info) === k + 1 && !classes.includes(n) && choix[k][n.titre - 1]).forEach((n) => console.log(`    · refusé par le juge : ${choix[k][n.titre - 1]}`));
      if (!classes.length || classes[0].envie < 6) { console.log(`  🎣 info ${k + 1} : titre gardé « ${avant} »`); aRefaire.push(x); return; }
      if (classes[0].envie < 7) aRefaire.push(x);
      const titre = choix[k][classes[0].titre - 1];
      console.log(`  🎣 info ${k + 1} : « ${avant} » → « ${titre} » (${classes[0].envie}/10)`);
      if (choc) {
        x.r.phrase_choc = titre;
        if (!x.r.mot_cle || !titre.toLowerCase().includes(x.r.mot_cle.toLowerCase())) x.r.mot_cle = titre.split(/\s+/).map((m) => m.replace(/[^\p{L}\d'’-]/gu, '')).sort((a, b) => b.length - a.length)[0];
      } else {
        x.r.titre_ecran = titre;
        // l'ouverture dit une autre accroche que le titre qui suit (si une 2e bonne proposition existe), pour ne pas se répéter
        const second = classes.find((n, i) => i > 0 && n.envie >= 7);
        x.r.accroche = second ? choix[k][second.titre - 1] : titre;
      }
    });
  } catch (e) {
    console.warn(`  (titres accrocheurs indisponibles, on garde les titres d'origine : ${e.message})`);
    return [];
  }
  return aRefaire;
};
