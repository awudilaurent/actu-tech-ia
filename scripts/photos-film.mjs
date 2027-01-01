// Photos des vidéos paysage racontées comme un film : Gemini REGARDE les photos trouvées et garde celle qui montre la phrase.
// (repris de Verset du jour ; les Shorts gardent scripts/photos.mjs)
// Vraies photos en fond (ESSAI) : seulement avec --photos.
// 1. Gemini propose, pour chaque partie de la vidéo, une courte recherche de photo en anglais (concrète, sans marque ni logo).
// 2. Une banque de photos gratuites, utilisables commercialement sans citer l'auteur, donne une photo verticale,
//    téléchargée dans public/photos/<clé>/ : Pixabay (clé PIXABAY_API_KEY), sinon Pexels (PEXELS_API_KEY),
//    sinon Openverse (sans clé, seulement des photos du domaine public : licences CC0 et PDM).
// Si quelque chose échoue : la partie garde la photo précédente (ou le fond habituel).
import fs from 'node:fs';
import path from 'node:path';

const PEXELS = process.env.PEXELS_API_KEY ?? '';
const PIXABAY = process.env.PIXABAY_API_KEY ?? '';
const AGENT = {'User-Agent': 'StudioVideos/1.0 (generateur de videos)'};
const GEMINI = process.env.GEMINI_API_KEY ?? '';
const MODELES = ['gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];

const recherches = async (textes, consigne, defaut) => {
  if (!GEMINI) return textes.map(() => defaut);
  const prompt = `${consigne}\nPour chacun des ${textes.length} textes ci-dessous, donne UNE recherche de photo en anglais (2 à 4 mots), concrète et visuelle, sans nom de marque, de personne ni de logo. Réponds seulement par un tableau JSON de ${textes.length} chaînes, dans le même ordre.\n\n${textes.map((t, i) => `${i + 1}. ${t}`).join('\n')}`;
  for (const modele of MODELES) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
        method: 'POST', signal: AbortSignal.timeout(60000),
        headers: {'x-goog-api-key': GEMINI, 'Content-Type': 'application/json'},
        body: JSON.stringify({contents: [{parts: [{text: prompt}]}], generationConfig: {responseMimeType: 'application/json'}}),
      });
      if (!r.ok) continue;
      const j = await r.json();
      const liste = JSON.parse(j.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]');
      if (Array.isArray(liste) && liste.length >= textes.length) return liste.slice(0, textes.length).map((x) => String(x || defaut));
    } catch { /* modèle suivant */ }
  }
  return textes.map(() => defaut);
};

// L'IA qui regarde les photos en laisse passer (26/12) : ces mots-clés sont refusés d'office
const HORS_SUJET = /subscribe|instagram|facebook|youtube|twitter|tik ?tok|whats ?app|\blogos?\b|\bbanner|website|halloween|bikini|lingerie|\bnude|naked|sexy|\blegs\b|rotary phone|typewriter|\b(bab(y|ies)|child(ren)?|kids?|toddlers?|boys?|girls?|infants?)\b|photo ?manipulation|photo ?montage|composing|surreal|railway|railroad|train tracks|source code|\bhtml\b|\bcss\b|javascript|programming|programmer|\bbinary\b|temple|helmet|prohibit|forbidden|vector|illustration|clip ?art/i;
// photos vues et refusées à l'œil (numéros Pixabay)
const REFUSEES = new Set(['px1853922', 'px2507499', 'px1119239', 'px7108054', 'px1076536', 'px3194286', 'px2915451', 'px2854067', 'px7209118', 'px4867454', 'px1853305', 'px3653432', 'px5894831', 'px2993000', 'px7184836', 'px1645103', 'px5409107']);
const convient = (...textes) => !HORS_SUJET.test(textes.filter(Boolean).join(' ').replace(/[-_/]/g, ' '));

// Renvoie une liste de photos {id, url, auteur, banque}
const chercher = async (requete, paysage = false) => {
  const q = encodeURIComponent(requete);
  // photo choisie à la main : « id:12345 » (numéro Pixabay)
  if (/^id:\d+$/.test(requete)) {
    if (!PIXABAY) return [];
    const r = await fetch(`https://pixabay.com/api/?key=${PIXABAY}&id=${requete.slice(3)}`, {signal: AbortSignal.timeout(30000)});
    if (!r.ok) throw new Error(`Pixabay ${r.status}`);
    return ((await r.json()).hits ?? []).map((x) => ({id: `px${x.id}`, url: x.largeImageURL, auteur: x.user, banque: 'Pixabay', sujet: x.tags, petite: x.previewURL}));
  }
  if (PIXABAY) {
    const r = await fetch(`https://pixabay.com/api/?key=${PIXABAY}&q=${q}&image_type=photo&orientation=${paysage ? 'horizontal' : 'vertical'}&safesearch=true&per_page=20`, {signal: AbortSignal.timeout(30000)});
    if (!r.ok) throw new Error(`Pixabay ${r.status}`);
    return ((await r.json()).hits ?? []).filter((x) => !REFUSEES.has(`px${x.id}`) && convient(x.tags, x.pageURL)).map((x) => ({id: `px${x.id}`, url: x.largeImageURL, auteur: x.user, banque: 'Pixabay', sujet: x.tags, petite: x.previewURL}));
  }
  if (PEXELS) {
    const r = await fetch(`https://api.pexels.com/v1/search?query=${q}&orientation=${paysage ? 'landscape' : 'portrait'}&per_page=15`, {headers: {Authorization: PEXELS}, signal: AbortSignal.timeout(30000)});
    if (!r.ok) throw new Error(`Pexels ${r.status}`);
    return ((await r.json()).photos ?? []).filter((x) => convient(x.alt, x.url)).map((x) => ({id: `pe${x.id}`, url: paysage ? (x.src.landscape ?? x.src.large2x ?? x.src.large) : (x.src.portrait ?? x.src.large), auteur: x.photographer, banque: 'Pexels', sujet: x.alt, petite: x.src.tiny}));
  }
  const r = await fetch(`https://api.openverse.org/v1/images/?q=${q}&license=cc0,pdm&category=photograph&aspect_ratio=${paysage ? 'wide' : 'tall'}&mature=false&page_size=20`, {headers: AGENT, signal: AbortSignal.timeout(30000)});
  if (!r.ok) throw new Error(`Openverse ${r.status}`);
  return ((await r.json()).results ?? []).filter((x) => x.url && convient(x.title, ...(x.tags ?? []).map((t) => t.name)) && (paysage ? (x.width ?? 0) >= 1600 : (x.height ?? 0) >= 900))
    .map((x) => ({id: `ov${x.id}`, url: x.url, auteur: x.creator ?? '?', banque: `Openverse ${x.license}`, sujet: x.title}));
};

// Une recherche trop précise (« reinstalling app loading screen ») ne ramène rien : on la raccourcit jusqu'à avoir un vrai choix
export const plusCourtes = (q) => {
  const m = q.split(/\s+/).filter((x) => !/^(a|an|the|on|in|of|with|to|and|at|for)$/i.test(x));
  return [...new Set([q, m.slice(0, 3).join(' '), m.slice(-2).join(' '), m.slice(0, 2).join(' '), [m[0], m.at(-1)].join(' ')])].filter(Boolean);
};
const chercherSouple = async (requete) => {
  if (/^id:/.test(requete)) return chercher(requete, true);
  const l = [];
  for (const q of plusCourtes(requete)) {
    for (const x of await chercher(q, true).catch(() => [])) if (!HORLOGE.test(x.sujet ?? '') && !l.some((y) => y.id === x.id)) l.push(x);
    if (l.length >= 5) break;
    await dormir(700);
  }
  return l;
};

// Vidéos paysage : Gemini lit les mots-clés des photos trouvées et garde celle qui montre vraiment la phrase
// (sinon : une voiture de sport pour « ton cœur bat vite », un chat noir pour « quelqu'un tient ta main », 22/12)
const trier = async (textes, listes) => {
  if (!GEMINI) return null;
  const prompt = `Tu es monteur d'une vidéo d'explication tech filmée comme au cinéma, pour l'Afrique francophone. Pour chaque PHRASE, choisis la photo (par son numéro) dont les mots-clés montrent le mieux ce qui est dit, avec une émotion juste. Refuse toute photo hors sujet : animal, logo de marque, icône, dessin, couple amoureux, mannequin, fête, vieux téléphone à cadran, horloge ou réveil qui affiche une heure. Si AUCUNE ne convient, réponds -1.
Réponds seulement par un tableau JSON de ${textes.length} nombres.\n\n${textes.map((t, i) => `PHRASE ${i + 1} : ${t.slice(0, 200)}\n${listes[i].map((p, k) => `  ${k}. ${String(p.sujet ?? '').slice(0, 110)}`).join('\n')}`).join('\n')}`;
  for (const modele of MODELES) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
        method: 'POST', signal: AbortSignal.timeout(90000), headers: {'x-goog-api-key': GEMINI, 'Content-Type': 'application/json'},
        body: JSON.stringify({contents: [{parts: [{text: prompt}]}], generationConfig: {responseMimeType: 'application/json', temperature: 0}}),
      });
      if (!r.ok) continue;
      const l = JSON.parse((await r.json()).candidates?.[0]?.content?.parts?.[0]?.text ?? '[]');
      if (Array.isArray(l) && l.length === textes.length) return l.map(Number);
    } catch { /* modèle suivant */ }
  }
  return null;
};
// Mieux que les mots-clés : Gemini REGARDE les petites images (5 par phrase, par paquets de 6 phrases) et choisit
// (les mots-clés laissaient passer une figurine pour David, des chevaliers du Moyen Âge pour Saül, un visage de mode, 22/12)
const regarder = async (textes, listes, consigne) => {
  if (!GEMINI) return null;
  const res = [];
  for (let d = 0; d < textes.length; d += 6) {
    const lot = textes.slice(d, d + 6);
    const parts = [{text: `Tu es directeur photo d'une vidéo d'explication tech filmée comme au cinéma. ${consigne}
Pour chaque PHRASE, regarde ses photos et choisis celle que tu mettrais dans le film : elle montre ce que dit la phrase, ou une ambiance qui lui va, avec dignité. Le texte de la vidéo sera posé dessus.
REFUSE : dessin, icône, montage ou image de synthèse, bébé ou enfant, personne peu vêtue, écran de code informatique, pirate caricatural (capuche et code vert), logo de marque lisible, photo de mode ou de publicité, texte en gros dans une autre langue, téléphone ou ordinateur d'il y a vingt ans, animal, heure visible qui contredit la phrase, image ridicule. À qualité égale, préfère les personnes africaines. Choisis dès qu'une photo convient à peu près ; refuse seulement ce qui est hors sujet.
Réponds seulement par un tableau JSON de ${lot.length} nombres : le numéro de la photo choisie pour chaque phrase, ou -1 si aucune ne convient.`}];
    for (const [i, t] of lot.entries()) {
      parts.push({text: `PHRASE ${i + 1} : ${t.slice(0, 200)}`});
      const petites = await Promise.all(listes[d + i].slice(0, 8).map(async (p) => {
        try { const r = await fetch(p.petite, {headers: AGENT, signal: AbortSignal.timeout(20000)}); return r.ok ? Buffer.from(await r.arrayBuffer()).toString('base64') : null; } catch { return null; }
      }));
      petites.forEach((data, k) => { if (data) parts.push({text: `photo ${k} :`}, {inlineData: {mimeType: 'image/jpeg', data}}); });
      await dormir(200);
    }
    let choix = null;
    for (const modele of [...MODELES, MODELES[0]]) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
          method: 'POST', signal: AbortSignal.timeout(120000), headers: {'x-goog-api-key': GEMINI, 'Content-Type': 'application/json'},
          body: JSON.stringify({contents: [{parts}], generationConfig: {responseMimeType: 'application/json', temperature: 0}}),
        });
        if (!r.ok) { await dormir(3000); continue; }
        const l = JSON.parse((await r.json()).candidates?.[0]?.content?.parts?.[0]?.text ?? '[]').map(Number);
        if (l.length === lot.length && l.every((x) => Number.isInteger(x) && x < 8)) { choix = l; break; }
      } catch { /* modèle suivant */ }
    }
    if (!choix) return null;
    res.push(...choix);
  }
  return res;
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
// La banque freine parfois (429) : on attend et on réessaie, au lieu de laisser un écran sans photo
const telecharger = async (url) => {
  for (const attente of [0, 5000, 15000, 40000, 80000]) {
    if (attente) await dormir(attente);
    const r = await fetch(url, {headers: AGENT, signal: AbortSignal.timeout(60000)});
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    if (r.status !== 429 && r.status < 500) throw new Error(`téléchargement ${r.status}`);
  }
  throw new Error('téléchargement refusé (429)');
};

// Images de remplacement : seulement des paysages sûrs, vérifiés sur leurs mots-clés
// (« peaceful nature light » ramenait un chat, un chien et une cafetière, 22/12)
const PAYSAGES = ['man silhouette sunset', 'hands holding smartphone', 'person smartphone night', 'african man smartphone', 'city street night people'];
const PAS_CALME = /\b(cats?|kittens?|dogs?|pupp(y|ies)|pets?|animals?|birds?|horses?|cows?|insects?|food|clocks?|snow|winter|christmas|fantasy|toys?|dolls?|wedding|kiss|couple|gun|weapon|smoking|cigarette|beer|wine)\b/i;
const HORLOGE = /\b(clocks?|watch(es)?|alarm)\b/i; // une horloge montre presque toujours une autre heure que celle du texte
const imagesCalmes = async (graine) => {
  const listes = [];
  for (const q of PAYSAGES) { listes.push((await chercher(q, true).catch(() => [])).filter((p) => p.sujet && !PAS_CALME.test(p.sujet))); await dormir(150); }
  const l = [];
  for (let k = 0; k < Math.max(0, ...listes.map((x) => x.length)); k++) for (const x of listes) if (x[k]) l.push(x[k]);
  const d = l.length ? graine % Math.min(12, l.length) : 0;
  return [...l.slice(d), ...l.slice(0, d)];
};

// textes : un texte par partie de la vidéo ; renvoie la liste des photos (chemins pour staticFile), ou null
export const chercherPhotos = async ({textes, dossierPublic, cle, consigne, defaut, graine = 0, paysage = false, requetes = null}) => { // requetes : recherches déjà choisies (moments clés)
  const dossier = path.join(dossierPublic, 'photos', cle);
  fs.rmSync(dossier, {recursive: true, force: true});
  fs.mkdirSync(dossier, {recursive: true});
  const req = requetes?.length === textes.length ? requetes : await recherches(textes, consigne, defaut);
  const prises = new Set();
  const res = [];
  // paysage : toutes les recherches d'abord, puis un tri d'un seul coup ; les photos refusées sont remplacées par une image calme
  let candidats = null, choisies = null, calmes = [];
  if (paysage) {
    candidats = [];
    for (const q of req) { const l = await chercherSouple(q).catch(() => []); if (!l.length) console.warn(`  ⚠ rien trouvé pour « ${q} »`); candidats.push(l.slice(0, 10)); await dormir(700); }
    calmes = await imagesCalmes(graine);
    if (!calmes.length) calmes = await chercher(defaut, true).catch(() => []);
    choisies = await regarder(textes, candidats, consigne);
    if (choisies) choisies = choisies.map((x, k) => (/^id:/.test(req[k]) && candidats[k].length ? 0 : candidats[k][x] ? x : -1)); // photo inexistante = aucune ne convient
    // deuxième chance : une autre recherche, plus simple, pour les phrases restées sans photo
    const vides = (choisies ?? []).flatMap((x, k) => (x < 0 ? [k] : []));
    if (vides.length) {
      const autres = await recherches(vides.map((k) => textes[k]), `${consigne} ATTENTION : les premières recherches (${vides.map((k) => req[k]).join(', ')}) n'ont rien donné de bon. Donne pour chacune une recherche DIFFÉRENTE et très simple, 2 mots, avec une personne, des mains, un téléphone ou un lieu courant.`, defaut);
      const l2 = [];
      for (const q of autres) { l2.push((await chercherSouple(q).catch(() => [])).slice(0, 10)); await dormir(700); }
      const c2 = await regarder(vides.map((k) => textes[k]), l2, consigne);
      if (c2) vides.forEach((k, n) => { if (l2[n][c2[n]]) { candidats[k] = l2[n]; choisies[k] = c2[n]; req[k] = autres[n]; } });
      console.log(`  🔁 Deuxième recherche : ${vides.length - choisies.filter((x) => x < 0).length} photo(s) trouvée(s) sur ${vides.length}`);
    }
    if (choisies) console.log('  👁  Photos regardées une par une'); else choisies = await trier(textes, candidats);
    console.log(choisies ? `  🎞  Photos triées : ${choisies.filter((x) => x < 0).length} refusée(s) sur ${textes.length}` : '  ⚠ tri des photos impossible : premières photos trouvées');
  }
  for (let i = 0; i < textes.length; i++) {
    try {
      // aucune photo ne convient : on garde la précédente un plan de plus, plutôt qu'un ciel sans rapport (jamais deux fois de suite)
      if (choisies?.[i] < 0 && i > 0 && res.at(-1) && choisies[i - 1] >= 0) { res.push(res.at(-1)); console.log(`  📷 ${i + 1}. on garde la photo précédente`); continue; }
      let photos = candidats ? candidats[i] : await chercher(req[i], paysage);
      const n = /^id:/.test(req[i]) && photos.length ? 0 : choisies?.[i]; // choisie à la main : jamais refusée
      if (n >= 0 && photos[n]) photos = /^id:/.test(req[i]) ? [photos[n]] : [photos[n], ...calmes]; else if (n < 0) photos = calmes;
      if (!photos.length) photos = candidats ? calmes : await chercher(defaut, paysage);
      const libres = photos.filter((p) => !prises.has(p.id));
      const choix = (choisies ? libres[0] : libres[(graine + i) % Math.max(1, Math.min(5, libres.length))]) ?? photos[0];
      if (!choix) throw new Error('aucune photo');
      prises.add(choix.id);
      const img = await telecharger(choix.url);
      if (paysage) await dormir(1200); // doucement : Pixabay refuse les demandes trop rapprochées (24/12 : 7 photos de Noël perdues)
      const nom = `${String(i + 1).padStart(2, '0')}.jpg`;
      fs.writeFileSync(path.join(dossier, nom), img);
      res.push(`photos/${cle}/${nom}`);
      console.log(`  📷 ${i + 1}. « ${req[i]} » → ${choix.auteur} (${choix.banque} ${choix.id})`);
    } catch (e) {
      console.warn(`  ⚠ photo ${i + 1} (« ${req[i]} ») : ${e.message}`);
      res.push(res.at(-1) ?? null);
    }
  }
  // le début ne reste jamais sans image : on y met la première photo obtenue
  const premiere = res.find(Boolean);
  return premiere ? res.map((x) => x ?? premiere) : null;
};
