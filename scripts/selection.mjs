// Choix automatique des sujets du jour, sans IA payante : une note pour chaque titre, puis les meilleurs.
// Ce qui fait monter la note :
//  - le même sujet repris par plusieurs médias (le signe le plus fiable qu'une info compte) ;
//  - l'IA, l'Afrique, une grande entreprise tech, un titre en français (plus facile à vérifier et à reformuler) ;
//  - la fraîcheur.
// Ce qui l'écarte : bons plans et promos, tests et comparatifs de produits, tutos, podcasts.
// Résultat : 2 infos tech/IA (au moins une sur l'IA si possible) + 1 info Afrique, sur 3 sujets différents.

const MOTS_VIDES = new Set(('un les des une pour avec dans sur par aux est sont plus que qui quoi elle ils mais pas son ses leur leurs cette ' +
  'tout tous comme être avoir fait faire nouveau nouvelle nouveaux voici pourquoi comment après avant entre sans sous chez ' +
  'the and for with from that this have has are was were will into your their about after over more than what when how why ' +
  'just new its it\'s they them who can could would should says said').split(' '));

const ECARTER = /\b(bon plan|bons plans|promo|promos|promotion|soldes|réduction|remise|code promo|prix cassé|prix en chute|à prix|moins cher|black friday|cyber monday|french days|prime day|deal|deals|meilleures? offres?|vente flash|coupon|sponsoris|partenaire|horoscope|giveaway|concours)\b/i;
const PENALITE = /\b(test|tests|avis|comparatif|meilleur|meilleurs|meilleure|meilleures|guide d'achat|tuto|tutoriel|comment faire|astuce|astuces|podcast|review|hands-on|best|vs\.?|how to|quiz|en images|photos)\b/i;
// Sujets pour développeurs : intéressants, mais pas pour le grand public
const GRAND_PUBLIC = /\b(PDG|CEO|patron|patronne|dirigeant\w*|fondat\w*|founder|président\w*|ministre|minister|gouvernement|rencontre\w*|sommet|summit|visite|meets?|accord|deal|partenariat|rach[eè]t\w*|acquisition|acquires?|lève|levée|raises?|milliards?|billion|investi\w*|interdi\w*|bans?|loi|law|régul\w*|procès|lawsuit|amende|fine[ds]?|condamn\w*|enquête|investigation|emplois?|jobs?|licenci\w*|layoffs?|arnaque\w*|fraude|scam|panne|outage|piratage|hack\w*|cyberattaque|prix|price|gratuit|free|abonnement|smartphone|WhatsApp|TikTok|Instagram|Facebook|YouTube|Starlink|mobile money|élève\w*|école|santé|agricult\w*)\b/i;
// Ce qui amuse ou étonne le grand public : robots, insolite, records, jeux vidéo, films, espace, sport, animaux…
export const DIVERTISSANT = /(?<![\p{L}\d])(insolite|étonnant\p{L}*|incroyable\p{L}*|bizarre\p{L}*|étrange\p{L}*|drôle\p{L}*|amusant\p{L}*|surprenant\p{L}*|viral\p{L}*|buzz|mèmes?|memes?|records?|robot\p{L}*|humanoïde\p{L}*|humanoid\p{L}*|weird|funny|strange|jeux? vidéo|video games?|gaming|gamers?|joueurs?|consoles?|PlayStation|PS5|Xbox|Nintendo|Switch 2|GTA|Fortnite|Minecraft|Pok[ée]mon|films?|movies?|Netflix|Disney|Marvel|Star Wars|musique|music|chansons?|concerts?|Spotify|fusées?|rockets?|Lune|Moon|astronautes?|astronauts?|NASA|drones?|voitures? volantes?|flying cars?|taxis? volants?|robotaxis?|animaux|animals?|chiens?|dogs?|football|Coupe du monde|World Cup|olympi\p{L}*|sports?|emojis?|selfies?|influenceu\p{L}*|youtubeu\p{L}*|streamers?|lunettes connectées|smart glasses|exosquelettes?|hologrammes?)(?![\p{L}\d])/iu;
// Argent, procès, politique : même avec un robot ou un film dedans, ce n'est pas une info qui amuse
// (et les bandes-annonces de séries : ce n'est plus de la tech)
const SERIEUX = /(?<![\p{L}\d])(raises?|lève|levée|funding|financement|fonds|investi\p{L}*|milliards?|millions?|billion|procès|lawsuit|condamn\p{L}*|amende|licenci\p{L}*|layoffs?|morts?|décès|guerre|war|attentat|teaser|trailer|bande-annonce|saison|season|épisode|episode|séries?|salariés|jobs?|cuts?|emplois?)(?![\p{L}\d])/iu;
const TECHNIQUE = /\b(API|SDK|developers?|d[ée]veloppeurs?|benchmarks?|framework|open[- ]weights?|fine-tun\w*|inference|VLM|LLMs?|embeddings?|tokens?)\b/i;
const GRANDS_NOMS = /\b(openai|chatgpt|google|gemini|apple|iphone|meta|whatsapp|instagram|facebook|microsoft|copilot|nvidia|samsung|tesla|amazon|anthropic|claude|mistral|deepseek|tiktok|x\.com|elon musk|starlink|spacex|mtn|orange|safaricom|m-pesa|wave|jumia|airtel|huawei|xiaomi|intel|amd|qualcomm|arm|tsmc|youtube|netflix|spotify|uber|bolt)\b/i;

const normaliser = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const motsCles = (titre) => {
  const brut = titre.match(/[\p{L}\d][\p{L}\d'’-]*/gu) ?? [];
  const mots = new Set();
  mots.forts = new Set(); // noms propres, sigles, nombres
  for (const m of brut) {
    const n = normaliser(m).replace(/^(l|d|qu|j|n|s|c|m|t)['’]/, '').replace(/['’]s$/, ''); // « d’Anthropic » → « anthropic »
    // noms propres, sigles et nombres : on les garde même courts (ex. « IA », « 5G », « MTN »)
    const fort = /^\p{Lu}/u.test(m) || /\d/.test(m);
    if (MOTS_VIDES.has(n)) continue;
    if (n.length >= 4 || (fort && n.length >= 2)) { const r = n.length > 6 ? n.slice(0, 6) : n; mots.add(r); if (fort) mots.forts.add(r); } // racine grossière : « régulation » ≈ « régulateur »
  }
  return mots;
};
// Même sujet, même si les titres sont formulés très différemment : 2 mots-clés en commun dont au moins un nom propre
// (ex. « l’attaque quantique d’Anthropic » et « Anthropic découvre une faille… ordinateurs quantiques »)
const memeSujet = (a, b) => {
  let commun = 0; let fort = false;
  for (const m of a) if (b.has(m)) { commun++; if (a.forts?.has(m) || b.forts?.has(m)) fort = true; }
  return commun >= 2 && (fort || similarite(a, b) >= 0.5);
};
const similarite = (a, b) => {
  let commun = 0;
  for (const m of a) if (b.has(m)) commun++;
  return commun / Math.max(1, Math.min(a.size, b.size));
};

// Options : nbTech / nbAfrique (combien d'infos), zoom (une seule info, la plus riche), exclure (titres déjà traités
// dans une édition précédente du jour : leurs sujets sont écartés), frais (poids de la fraîcheur, plus fort pour midi et soir).
// Entreprise principale d'un titre (pour ne pas en parler deux fois dans la même vidéo, ni tous les jours)
const entreprise = (t) => (t.match(GRANDS_NOMS)?.[0] ?? '').toLowerCase().replace(/chatgpt/, 'openai').replace(/gemini/, 'google').replace(/whatsapp|instagram|facebook/, 'meta').replace(/copilot/, 'microsoft').replace(/iphone/, 'apple').replace(/claude/, 'anthropic').replace(/spacex|starlink|elon musk/, 'musk');
export const choisirSujets = (items, {maintenant = Date.now(), nbTech = 2, nbAfrique = 1, zoom = false, choc = false, exclure = [], recents = [], frais: poidsFrais = 1, divertissant = false, nbFun = 1} = {}) => {
  // sujets des 2 jours d'avant : écartés ; entreprises dont on a déjà parlé récemment : moins prioritaires
  const motsRecents = recents.map(motsCles);
  const entreprisesRecentes = new Set([...recents, ...exclure].map(entreprise).filter(Boolean));
  const candidats = items.map((it) => ({...it, mots: motsCles(it.titre)}));
  const motsExclus = exclure.map(motsCles);
  const dejaTraite = (c) => motsExclus.some((m) => memeSujet(c.mots, m));

  // Regroupe les titres qui parlent du même sujet (au moins 2 mots-clés forts en commun et 50 % de recouvrement)
  const groupes = [];
  for (const c of candidats) {
    const g = groupes.find((gr) => gr.membres.some((m) => {
      let commun = 0; for (const x of c.mots) if (m.mots.has(x)) commun++;
      return commun >= 2 && similarite(c.mots, m.mots) >= 0.5;
    }));
    if (g) g.membres.push(c); else groupes.push({membres: [c]});
  }

  for (const [k, g] of groupes.entries()) {
    const sources = new Set(g.membres.map((m) => m.source));
    for (const m of g.membres) { m.groupe = k; m.nbSources = sources.size; }
  }

  const notes = candidats.map((c) => {
    const raisons = [];
    let note = 0;
    if (ECARTER.test(c.titre) || ECARTER.test(c.resume ?? '')) return {...c, note: -99, raisons: ['bon plan / promo : écarté']};
    if (dejaTraite(c)) return {...c, note: -60, raisons: ['déjà traité dans une édition précédente']};
    if (motsRecents.some((m) => memeSujet(c.mots, m))) return {...c, note: -55, raisons: ['sujet déjà traité ces 2 derniers jours']};
    const ent = entreprise(c.titre);
    if (ent && entreprisesRecentes.has(ent)) { note -= 2.5; raisons.push(`${ent} : déjà vu récemment`); }
    if (c.nbSources > 1) { note += Math.min(6, (c.nbSources - 1) * 2.5); raisons.push(`repris par ${c.nbSources} médias`); }
    if (c.ia) { note += 2; raisons.push('IA'); } // l'IA est le cœur de la chaîne (la variété vient des règles « pas de redite » et « une info par entreprise »)
    if (c.officiel) { note += 1; raisons.push('source officielle'); }
    if (TECHNIQUE.test(c.titre)) { note -= 2; raisons.push('trop technique pour le grand public'); }
    // ce qui parle à tout le monde : les dirigeants, les rencontres, l'argent, les lois, la vie quotidienne
    if (GRAND_PUBLIC.test(`${c.titre} ${c.resume ?? ''}`)) { note += 1.5; raisons.push('grand public'); }
    if (divertissant && (c.fun || DIVERTISSANT.test(c.titre)) && !SERIEUX.test(c.titre)) { note += 2; raisons.push('divertissant'); c.divertissant = true; }
    if (c.afrique) { note += 1; raisons.push('Afrique'); }
    if (c.afriqueTexte) { note += 1.5; raisons.push('parle vraiment de l’Afrique'); } // pas seulement un média africain
    if (GRANDS_NOMS.test(c.titre)) { note += 1.5; raisons.push('grand nom de la tech'); }
    if (c.langue === 'fr') { note += 1; raisons.push('en français'); }
    if (c.date) {
      const heures = (maintenant - new Date(c.date).getTime()) / 3.6e6;
      const frais = Math.max(0, 2 - heures / 12) * poidsFrais; // 2 points si tout frais, 0 après 24 h
      note += frais;
      if (heures < 12) raisons.push('récent');
    }
    if (PENALITE.test(c.titre)) { note -= 3; raisons.push('test / guide : moins prioritaire'); }
    if (c.titre.length < 25) note -= 1; // titre trop vague
    // Zoom : il faut assez de matière dans l'article pour expliquer en profondeur
    // L'info choc : un chiffre marquant ou un fait qui frappe, de préférence
    if (choc && /\d/.test(`${c.titre} ${c.resume ?? ''}`)) { note += 1.5; raisons.push('chiffre marquant'); }
    if (zoom) { if ((c.resume ?? '').length >= 180) { note += 1.5; raisons.push('assez de matière pour un zoom'); } else note -= 2; }
    return {...c, note: Math.round(note * 10) / 10, raisons, divertissant: c.divertissant === true};
  });

  // Dans chaque groupe, on garde le meilleur représentant (de préférence en français)
  const tri = [...notes].sort((a, b) => b.note - a.note || (a.langue === 'fr' ? -1 : 1));
  const groupesPris = new Set();
  const sourcesPrises = new Set();
  const choisis = [];
  const prendre = (filtre, n) => {
    const res = [];
    for (const c of tri) {
      if (res.length >= n) break;
      if (c.note < 0 || groupesPris.has(c.groupe) || !filtre(c)) continue;
      if (choisis.some((d) => memeSujet(c.mots, d.mots))) continue; // pas deux fois le même sujet
      if (entreprise(c.titre) && choisis.some((d) => entreprise(d.titre) === entreprise(c.titre))) continue; // ni deux fois la même entreprise
      // même sujet disponible en français avec une note proche : on prend la version française
      if (c.langue !== 'fr' && tri.some((d) => d.groupe === c.groupe && d.langue === 'fr' && d.note >= c.note - 1.5 && filtre(d))) continue;
      if (sourcesPrises.has(c.source) && tri.some((d) => d !== c && filtre(d) && !groupesPris.has(d.groupe) && !sourcesPrises.has(d.source) && d.note >= c.note - 1)) continue;
      res.push(c); choisis.push(c); groupesPris.add(c.groupe); sourcesPrises.add(c.source);
    }
    return res;
  };
  // au moins une info IA, puis la meilleure info tech restante, puis l'info Afrique
  let selection;
  if (zoom) selection = prendre(() => true, 1);
  else {
    const tech = prendre((c) => !c.afrique && c.ia, 1);
    // une info divertissante (robot, jeu vidéo, espace, insolite…) à la place de la dernière info tech, si on en trouve une correcte
    const fun = divertissant ? prendre((c) => !c.afrique && c.divertissant && c.note >= 1, Math.min(nbFun, nbTech - tech.length)) : [];
    tech.push(...prendre((c) => !c.afrique, nbTech - tech.length - fun.length), ...fun);
    const afrique = prendre((c) => c.afrique && c.afriqueTexte !== false, nbAfrique); // l'info doit parler de l'Afrique, pas seulement venir d'un média africain
    selection = [...tech, ...afrique];
  }

  const infos = new Map(notes.map((n) => [n.id, {note: n.note, raisons: n.raisons, nbSources: n.nbSources, groupe: n.groupe, ...(n.divertissant ? {divertissant: true} : {})}]));
  return {selection: selection.map((s) => s.id), infos};
};
