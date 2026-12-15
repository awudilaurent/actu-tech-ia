// Source officielle (« primaire ») d'une info.
// Les médias (Frandroid, TechCrunch…) servent à repérer l'info ; ensuite on ouvre l'article, on regarde les liens qu'il cite
// vers le site de l'organisme ou de l'entreprise concernée (communiqué, blog officiel, site du gouvernement, du régulateur…),
// on ouvre cette page et on vérifie qu'elle parle bien du même sujet. Si oui, c'est elle qui devient la source affichée.
// Rien n'est inventé : sans lien officiel vérifiable, on garde le média comme source.
import fs from 'node:fs';
import path from 'node:path';

const racine = path.resolve(import.meta.dirname, '..');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

// Sites qui ne sont jamais une source officielle : réseaux sociaux, liens techniques, et les médias eux-mêmes
const JAMAIS = /(^|\.)(facebook|fb|twitter|x|t|instagram|youtube|youtu|tiktok|linkedin|reddit|pinterest|whatsapp|telegram|threads|bsky|mastodon|google(?!\.(?!com$))|goo|bit|ow|lnkd|amzn|amazon|apple\.co|feedburner|wikipedia|wikimedia|archive|doubleclick|googletagmanager|gravatar|wp|wordpress|disqus|outbrain|taboola|criteo|paypal|ko-fi|patreon|substack|medium|news\.google)\./i;
const MEDIAS = new Set([
  ...JSON.parse(fs.readFileSync(path.join(racine, 'data/flux.json'), 'utf8')).map((f) => { try { return new URL(f.url).hostname.replace(/^www\./, ''); } catch { return ''; } }),
  'lemonde.fr', 'lefigaro.fr', 'liberation.fr', 'bfmtv.com', '20minutes.fr', 'francetvinfo.fr', 'franceinfo.fr', 'lesechos.fr', 'reuters.com', 'bloomberg.com',
  'theguardian.com', 'nytimes.com', 'wsj.com', 'cnbc.com', 'cnn.com', 'bbc.com', 'bbc.co.uk', 'engadget.com', 'wired.com', 'zdnet.com', 'cnet.com', 'businessinsider.com',
  'arstechnica.com', 'theverge.com', 'techcrunch.com', 'venturebeat.com', 'macrumors.com', '9to5mac.com', '9to5google.com', 'androidauthority.com', 'numerama.com',
  'frandroid.com', '01net.com', 'clubic.com', 'presse-citron.net', 'journaldugeek.com', 'lesnumeriques.com', 'siecledigital.fr', 'phonandroid.com', 'tomsguide.fr',
  'digitaltrends.com', 'gizmodo.com', 'mashable.com', 'axios.com', 'techradar.com', 'pcmag.com', 'forbes.com', 'tomshardware.com', 'tomsguide.com',
  'androidpolice.com', 'xda-developers.com', 'futurism.com', 'newatlas.com', '404media.co', 'semafor.com', 'politico.com', 'politico.eu', 'apnews.com',
  'washingtonpost.com', 'ft.com', 'economist.com', 'nbcnews.com', 'cbsnews.com', 'theinformation.com', 'fastcompany.com', 'thenextweb.com', 'restofworld.org',
  'jeuneafrique.com', 'rfi.fr', 'africanews.com', 'techcabal.com', 'techpoint.africa', 'disrupt-africa.com', 'weetracker.com', 'socialnetlink.org',
]);
// Adresses qui ressemblent à une annonce officielle
const OFFICIEL_CHEMIN = /(newsroom|press|presse|communique|news|blog|actualite|announce|annonce|media-center|salle-de-presse|investor|research|policy|publications?)/i;
const OFFICIEL_DOMAINE = /(\.gouv\.|\.gov(\.|$)|europa\.eu$|\.int$|\.un\.org$|worldbank\.org$|afdb\.org$|au\.int$|ecowas\.int$|arcep\.|arcom\.fr$|cnil\.fr$|ftc\.gov$|sec\.gov$)/i;

const normaliser = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const MOTS_COMMUNS = new Set(('les des une pour avec dans sur par aux est the and for with from that this new selon apres avant comment pourquoi voici leur leurs sont plus moins tout tous ' +
  'quand alors cette ces son ses notre votre nouvelle nouveau nouveaux enfin deja encore pres face fin pas how why what when here your our its their after before').split(' '));
// Noms propres et sigles du titre et du résumé (OpenAI, Nvidia, Arcom, MTN…)
const nomsPropres = (texte) => {
  const mots = String(texte).match(/[\p{L}\d][\p{L}\d'’.-]*/gu) ?? [];
  const res = new Set();
  mots.forEach((m, i) => {
    const propre = /^\p{Lu}/u.test(m); // le 1er mot compte aussi (souvent le nom de l'entreprise : « Claude », « Mistral »…)
    const n = normaliser(m).replace(/^(l|d|qu)['’]/, '').replace(/['’]s$/, '').replace(/[^a-z0-9]/g, '');
    if (propre && n.length >= 3 && !MOTS_COMMUNS.has(n)) res.add(n);
  });
  return [...res];
};
const texteDe = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&#x27;|&rsquo;|&#8217;/gi, '’').replace(/&quot;|&#x22;/gi, '"')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/\s+/g, ' ');
// adresse propre : sans les traceurs (utm_…, xtor…)
const sansTraceurs = (u) => { try { const x = new URL(u); [...x.searchParams.keys()].filter((k) => /^(utm_|xtor|fbclid|gclid|ref$)/i.test(k)).forEach((k) => x.searchParams.delete(k)); return x.href; } catch { return u; } };
const meta = (html, nom) => (html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${nom}["'][^>]+content=["']([^"']+)`, 'i'))
  ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${nom}["']`, 'i')))?.[1]?.trim();

const lire = async (url) => {
  const r = await fetch(url, {headers: {'User-Agent': UA, Accept: 'text/html,*/*', 'Accept-Language': 'fr,en;q=0.8'}, redirect: 'follow', signal: AbortSignal.timeout(15_000)});
  if (!r.ok || !/html/i.test(r.headers.get('content-type') ?? '')) throw new Error(`HTTP ${r.status}`);
  return {html: (await r.text()).slice(0, 2_000_000), url: r.url};
};
const hote = (u) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
const estMedia = (h) => [...MEDIAS].some((m) => m && (h === m || h.endsWith(`.${m}`)));

export const chercherSourcePrimaire = async (it) => {
  if (!it.lien) return null;
  const entites = nomsPropres(`${it.titre} ${it.resume ?? ''}`);
  if (!entites.length) return null;
  // sujet principal : le premier nom propre du titre (« Microsoft » dans « Microsoft's Suleyman calls Anthropic's… »)
  const principal = nomsPropres(it.titre)[0];
  let article;
  try { article = await lire(it.lien); } catch { return null; }
  const hoteMedia = hote(article.url);
  // le corps de l'article seulement, si on le trouve (évite les liens du menu et du pied de page)
  const corps = article.html.match(/<article[\s\S]*?<\/article>/i)?.[0] ?? article.html;
  const liens = [...corps.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map(([, href, texte]) => { try { return {url: new URL(href, article.url).href, texte: texteDe(texte).trim()}; } catch { return null; } })
    .filter((l) => l && /^https?:/.test(l.url));
  const vus = new Set();
  const candidats = [];
  for (const l of liens) {
    const h = hote(l.url);
    if (!h || h === hoteMedia || h.endsWith(`.${hoteMedia}`) || JAMAIS.test(h) || estMedia(h) || vus.has(l.url)) continue;
    vus.add(l.url);
    const coeur = normaliser(h.replace(/\.(com|fr|org|net|io|ai|co|eu|gov|gouv|tg|ng|ke|za|africa|int)(\.[a-z]{2})?$/, ''));
    let note = 0;
    const siteDeLEntite = entites.some((e) => coeur.replace(/[^a-z0-9]/g, '').includes(e) || e.includes(coeur.split('.').pop())); // openai.com pour « OpenAI »
    const siteOfficiel = OFFICIEL_DOMAINE.test(h);
    // seul le site de l'entité dont parle l'info, ou un site public (gouvernement, régulateur…), peut être une source officielle
    if (!siteDeLEntite && !siteOfficiel) continue;
    if (siteDeLEntite) note += 3;
    if (siteOfficiel) note += 3;
    if (OFFICIEL_CHEMIN.test(new URL(l.url).pathname)) note += 2;
    if (/communiqu|annonc|announc|blog|officiel|official|rapport|report|selon|according/i.test(l.texte)) note += 1;
    if (/^\/?([a-z]{2}(-[a-z]{2})?\/?)?$/i.test(new URL(l.url).pathname)) continue; // page d'accueil (« / », « /en », « /fr/ ») : pas une annonce précise
    if (note >= 3) candidats.push({...l, note});
  }
  candidats.sort((a, b) => b.note - a.note);
  for (const c of candidats.slice(0, 3)) {
    try {
      const page = await lire(c.url);
      const texte = normaliser(texteDe(page.html));
      // même sujet ? au moins 2 des noms propres de l'info doivent apparaître sur la page officielle
      const trouves = entites.filter((e) => texte.includes(e));
      if (trouves.length < Math.min(2, entites.length)) continue;
      if (principal && !texte.includes(principal)) continue; // la page doit parler du sujet de l'info, pas seulement de l'entreprise
      const titre = texteDe(meta(page.html, 'og:title') ?? '') || texteDe(page.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim();
      const description = texteDe(meta(page.html, 'og:description') ?? meta(page.html, 'description') ?? '');
      const paragraphes = [...page.html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => texteDe(m[1]).trim()).filter((p) => p.length > 60).slice(0, 4).join(' ');
      const nomSite = meta(page.html, 'og:site_name') ?? hote(page.url).split('.').slice(-2, -1)[0];
      return {
        nom: nomSite.length > 30 ? hote(page.url) : nomSite.replace(/^\w/, (x) => x.toUpperCase()),
        url: sansTraceurs(page.url),
        titre: titre.slice(0, 200),
        resume: `${description} ${paragraphes}`.replace(/\s+/g, ' ').trim().slice(0, 1200),
      };
    } catch { /* page illisible : candidat suivant */ }
  }
  return null;
};

// Test à la main : node scripts/source-primaire.mjs <url de l'article> "<titre>"
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const [url, titre = ''] = process.argv.slice(2);
  console.log(await chercherSourcePrimaire({lien: url, titre, resume: ''}));
}

// Texte complet de l'article (les paragraphes du corps), pour que l'IA explique le concret et pas seulement le titre.
// 6 000 caractères au plus ; null si la page ne se lit pas (payante, bloquée…) : on garde alors le résumé du flux.
export const lireArticle = async (url) => {
  if (!url) return null;
  const {html} = await lire(url);
  const corps = html.match(/<article[\s\S]*?<\/article>/i)?.[0] ?? html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html;
  const paras = [...corps.matchAll(/<(p|li|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(([, , t]) => texteDe(t).trim())
    .filter((t) => t.length >= 40 && !/(cookies?|abonne[sz]?-vous|newsletter|publicité|tous droits|copyright|inscrivez|subscribe|sign up|related|à lire aussi|lire aussi)/i.test(t));
  const texte = [...new Set(paras)].filter((t) => !/^(&copy;|©|Crédit|Photo|Image)/i.test(t)).join('\n').slice(0, 6000);
  return texte.length >= 300 ? texte : null;
};
