// Titres accrocheurs : une étape à part, APRÈS la rédaction et la vérification du texte.
// 1. une IA propose 6 titres par info, avec des angles différents (conséquence pour toi, chiffre, surprise, question, tension) ;
// 2. une autre IA les compare à ce que dit la voix : elle écarte ceux qui trompent et note l'envie de regarder ;
// 3. le meilleur titre qui passe aussi les contrôles automatiques est gardé. Au moindre souci, l'ancien titre reste.
const mots = (t) => String(t ?? '').trim().split(/\s+/).filter((m) => /[\p{L}\d]/u.test(m)).length;
const nombres = (t) => (String(t).match(/\d+(?:[\s.,]\d+)*/g) ?? []).map((n) => n.replace(/[\s.,]/g, ''));
const propre = (t) => String(t ?? '').replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim().replace(/^["«\s]+|["»\s]+$/g, '').replace(/\.$/, '');

// Appel de Gemini propre aux titres : modèles rapides, 35 s au plus chacun, puis le suivant (un modèle saturé ne retarde pas la vidéo)
const MODELES = {
  redacteur: ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest'],
  verificateur: ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.1-flash-lite'],
};
const chat = async (role, {messages, format, temperature}) => {
  let erreur;
  for (const modele of MODELES[role]) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
        method: 'POST', signal: AbortSignal.timeout(35_000),
        headers: {'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY ?? ''},
        body: JSON.stringify({systemInstruction: {parts: [{text: messages[0].content}]}, contents: [{role: 'user', parts: [{text: messages[1].content}]}],
          generationConfig: {temperature, responseMimeType: 'application/json', responseJsonSchema: format}}),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(`${r.status} ${j.error?.message?.slice(0, 80) ?? ''}`);
      return JSON.parse((j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join(''));
    } catch (e) { erreur = new Error(`${modele} : ${e.message}`); console.log(`    (${erreur.message})`); }
  }
  throw erreur;
};

// Formules plates ou racoleuses : refusées d'office
const PLAT = /(?<!\p{L})(s['’]invite|en question|fait peau neuve|se met à jour|plus (puissant|intelligent|utile)e?s?|investit massivement|renforce|booste|dévoile|découvre(z)?|voici|nouveautés?|au quotidien|révolution\p{L}*|incroyable|choquant|tu ne vas pas (y )?croire|tu ne devineras|personne ne|tout le monde)(?!\p{L})/iu;

const SYSTEME = `Tu écris les titres de « Tech en 60 », des vidéos courtes d'actualité tech pour un public d'Afrique francophone.
Le spectateur fait défiler son téléphone : ton titre a une seconde pour l'arrêter. Il doit se dire « quoi ? », « et moi ? » ou « comment ça ? ».

CE QUI ACCROCHE (choisis ce qui est le plus fort DANS l'info) :
- la conséquence directe pour lui : « Décris ton widget, Claude le fabrique » au lieu de « Claude crée tes widgets sur smartphone » ;
- le détail le plus surprenant ou le chiffre concret : « Réseaux sociaux : bientôt interdits avant 15 ans ? » au lieu de « Vers une interdiction des réseaux sociaux pour les mineurs » ;
- la tension, ce qui est à gagner, à perdre ou à craindre : « Vendeurs mobile money : le fisc veut voir tes ventes » au lieu de « Tes paiements mobiles bientôt liés aux impôts » ;
- le contraste : « Il joue à un GTA de 2002… dans GTA 6 » au lieu de « Jouer à un vieux jeu dans GTA 6 ».

RÈGLES :
- 4 à 9 mots, 55 caractères au plus, mots simples, phrase parlée et naturelle ; le mot le plus fort au début ;
- concret : le titre contient LE fait précis, jamais une généralité ; évite le nom d'une entreprise inconnue, dis ce qu'elle fait ;
- le titre reste VRAI : pas d'exagération, aucune promesse que la voix ne tient pas. Ce qui n'est pas décidé ou prouvé est au conditionnel, en question ou avec « veut », « pourrait », « bientôt ? » ;
- ne vise pas tout le monde si l'info ne concerne qu'un pays, une appli payante ou un modèle précis : dis-le ;
- si tu t'adresses au spectateur : « tu », « ton », jamais « vous » ;
- interdits : « découvre », « voici », « nouveauté », « se met à jour », « plus puissant », « s'invite », « révolution », « incroyable », point d'exclamation, emoji, tiret long ;
- majuscule au premier mot et aux noms propres seulement.`;

const voixDe = (r) => [r.phrase1, r.phrase2, r.pourquoi, r.pour_toi, r.contexte].filter(Boolean).join(' ');
const CONTROLE = (titre, x, choc) => {
  const t = propre(titre);
  const permis = new Set(nombres(`${x.it.titre} ${x.it.resume ?? ''} ${x.it.texte ?? ''} ${voixDe(x.r)} ${x.r.titre_ecran}`));
  if (mots(t) < 3 || mots(t) > (choc ? 13 : 10) || t.length > (choc ? 80 : 60)) return 'longueur';
  if (PLAT.test(t)) return 'formule plate';
  if (/!|\p{Extended_Pictographic}/u.test(t)) return 'ponctuation';
  if (/(?<!\p{L})(vous|votre|vos)(?!\p{L})/iu.test(t)) return 'vouvoiement';
  const invente = nombres(t).find((n) => !permis.has(n));
  return invente ? `nombre inventé ${invente}` : null;
};

// infos : [{it, r}] ; r.titre_ecran et r.accroche (et r.phrase_choc) sont remplacés sur place.
// Toute erreur laisse les titres d'origine.
export const accrocherTitres = async (infos, {choc = false} = {}) => {
  const fiche = (x, k) => `INFO ${k + 1}
Titre actuel (trop plat) : ${choc ? x.r.phrase_choc : x.r.titre_ecran}
Ce que dit la vidéo : ${voixDe(x.r)}
Titre de l'article : ${x.it.titre}`;
  try {
    const p = await chat('redacteur', {
      format: {type: 'object', required: ['infos'], properties: {infos: {type: 'array', items: {type: 'object', required: ['numero', 'titres'],
        properties: {numero: {type: 'integer'}, titres: {type: 'array', items: {type: 'string'}}}}}}},
      temperature: 0.9,
      messages: [{role: 'system', content: SYSTEME}, {role: 'user', content: `${infos.map(fiche).join('\n\n')}

Pour CHAQUE info, écris 6 titres vraiment différents (pas six fois la même phrase retournée) : conséquence pour le spectateur, détail surprenant, chiffre s'il y en a un, question, tension, contraste.${choc ? '\nIci le titre est affiché seul, en très grand : 6 à 11 mots, 75 caractères au plus, et il dit clairement QUI fait QUOI.' : ''}
Réponds en JSON : {"infos": [{"numero": 1, "titres": ["…", "…"]}]}`}]});
    const choix = infos.map((x, k) => {
      const proposes = (p.infos ?? []).find((i) => Number(i.numero) === k + 1)?.titres ?? [];
      return [...new Set(proposes.map(propre))].filter((t) => {
        const refus = CONTROLE(t, x, choc);
        if (refus) console.log(`    · écarté (${refus}) : ${t}`);
        return !refus;
      });
    });
    if (!choix.some((c) => c.length)) return;
    const v = await chat('verificateur', {
      format: {type: 'object', required: ['notes'], properties: {notes: {type: 'array', items: {type: 'object', required: ['info', 'titre', 'exact', 'envie', 'raison'],
        properties: {info: {type: 'integer'}, titre: {type: 'integer'}, exact: {type: 'boolean'}, envie: {type: 'integer'}, raison: {type: 'string'}}}}}},
      temperature: 0,
      messages: [{role: 'system', content: 'Tu es le rédacteur en chef d’une chaîne d’actualité tech en vidéos courtes. Tu es exigeant sur deux points : un titre ne trompe jamais le spectateur, et il donne vraiment envie de regarder.'},
        {role: 'user', content: `${infos.map((x, k) => `${fiche(x, k)}\nTitres proposés :\n${choix[k].map((t, i) => `  ${i + 1}. ${t}`).join('\n')}`).join('\n\n')}

Note CHAQUE titre proposé :
- "exact" : false si le titre affirme quelque chose que la vidéo ne dit pas, présente comme sûr ce qui ne l'est pas, généralise à tous ce qui ne touche qu'un pays, une appli payante ou un appareil, promet une réponse que la vidéo ne donne pas, ou n'est pas du bon français ;
- "envie" : de 0 à 10. 9 ou 10 = impossible de ne pas s'arrêter ; 5 = correct mais banal ; 2 = communiqué de presse. Un titre vague, ou qu'on ne comprend pas sans connaître le sujet, n'a jamais plus de 4 ;
- "raison" : 10 mots au plus.
Réponds en JSON : {"notes": [{"info": 1, "titre": 1, "exact": true, "envie": 7, "raison": "…"}]}`}]});
    infos.forEach((x, k) => {
      const classes = (v.notes ?? []).filter((n) => Number(n.info) === k + 1 && n.exact === true && choix[k][n.titre - 1])
        .sort((a, b) => b.envie - a.envie);
      const avant = choc ? x.r.phrase_choc : x.r.titre_ecran;
      if (!classes.length || classes[0].envie < 5) { console.log(`  🎣 info ${k + 1} : titre gardé « ${avant} »`); return; }
      const titre = choix[k][classes[0].titre - 1];
      console.log(`  🎣 info ${k + 1} : « ${avant} » → « ${titre} » (${classes[0].envie}/10)`);
      if (choc) {
        x.r.phrase_choc = titre;
        if (!x.r.mot_cle || !titre.toLowerCase().includes(x.r.mot_cle.toLowerCase())) x.r.mot_cle = titre.split(/\s+/).map((m) => m.replace(/[^\p{L}\d'’-]/gu, '')).sort((a, b) => b.length - a.length)[0];
      } else {
        x.r.titre_ecran = titre;
        // l'ouverture dit une autre accroche que le titre qui suit (si une 2e bonne proposition existe), pour ne pas se répéter
        const second = classes.find((n, i) => i > 0 && n.envie >= 6);
        x.r.accroche = second ? choix[k][second.titre - 1] : titre;
      }
    });
  } catch (e) {
    console.warn(`  (titres accrocheurs indisponibles, on garde les titres d'origine : ${e.message})`);
  }
};
