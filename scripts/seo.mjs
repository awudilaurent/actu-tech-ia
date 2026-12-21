// Référencement YouTube : mots-clés, hashtags et première ligne de description, tirés du sujet de la vidéo
// et des recherches relevées le 21/12/2026 dans les suggestions YouTube (« actu tech », « actualité intelligence artificielle »,
// « nouveauté chatgpt », « comment utiliser l'ia », « ia expliquée simplement », « arnaque whatsapp »…).
const NOMS = ['ChatGPT', 'OpenAI', 'GPT', 'Claude', 'Anthropic', 'Gemini', 'Copilot', 'Meta AI', 'Grok', 'Perplexity', 'Mistral', 'Le Chat', 'DeepSeek', 'Sora', 'NotebookLM', 'Midjourney',
  'Siri', 'Alexa', 'Apple', 'iPhone', 'iPad', 'Mac', 'Google', 'Android', 'Chrome', 'Gmail', 'YouTube', 'Microsoft', 'Windows', 'Samsung', 'Galaxy', 'Xiaomi', 'Huawei', 'Tecno', 'Infinix', 'Nvidia', 'Tesla', 'Amazon',
  'WhatsApp', 'Instagram', 'Facebook', 'Messenger', 'TikTok', 'Snapchat', 'Telegram', 'LinkedIn', 'Meta', 'Netflix', 'Spotify', 'Canva', 'CapCut', 'PlayStation', 'Xbox', 'Nintendo', 'GTA VI', 'GTA', 'Starlink', 'SpaceX', 'Elon Musk',
  'Orange Money', 'Mobile Money', 'M-Pesa', 'Airtel Money', 'Wave', 'MTN', 'Moov',
  'Togo', 'Bénin', "Côte d'Ivoire", 'Sénégal', 'Cameroun', 'Gabon', 'RDC', 'Congo', 'Mali', 'Burkina Faso', 'Niger', 'Guinée', 'Maroc', 'Nigeria', 'Ghana', 'Kenya', 'Rwanda'];
const SUJETS = [
  {re: /arnaqu|escroc|fraude|phishing|hameçonn|faux message/i, cles: ['arnaque', 'arnaque internet', 'comment éviter les arnaques'], tag: 'arnaque'},
  {re: /pirat|cyberattaque|hack|espion|mot de passe|mots de passe|sécurité/i, cles: ['cybersécurité', 'piratage téléphone'], tag: 'cybersécurité'},
  {re: /emploi|métier|chômage|licenci/i, cles: ['ia et emploi', "métiers menacés par l'ia"], tag: 'emploi'},
  {re: /étudiant|école|élève|exposé|leçon/i, cles: ["comment utiliser l'ia pour étudier"], tag: 'étudiant'},
  {re: /smartphone|téléphone|iPhone|Galaxy|Android/i, cles: ['actualité smartphone'], tag: 'smartphone'},
  {re: /robot/i, cles: ['robot', 'robot ia'], tag: 'robot'},
  {re: /mobile money|orange money|transfert|paiement/i, cles: ['mobile money', 'mobile money en afrique'], tag: 'mobilemoney'},
  {re: /jeux? vidéo|GTA|PlayStation|Xbox|Nintendo/i, cles: ['actu jeux vidéo'], tag: 'jeuxvideo'},
];
const EST_IA = /(?<![\p{L}\d])(IA|AI|intelligence artificielle|ChatGPT|Gemini|Claude|Copilot|Siri|Grok|Mistral|OpenAI|deepfake|algorithme)(?![\p{L}\d])/u;
const FORMATS = {
  explique: ['ia expliquée simplement', 'intelligence artificielle expliquée', "c'est quoi l'intelligence artificielle"],
  protege: ['arnaque', 'comment éviter les arnaques', 'arnaque internet', 'cybersécurité'],
  dossier: ['actu tech', 'actualité tech', 'dossier tech'],
  semaine: ['actu tech', 'actualité tech', 'actu tech de la semaine', 'actualité intelligence artificielle'],
  tuto: ["comment utiliser l'ia", 'comment utiliser chatgpt', 'tuto ia', 'intelligence artificielle gratuit'],
};
const mot = (nom) => new RegExp(`(?<![\\p{L}\\d])${nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'u');

// Mots-clés YouTube : sans doublon, 450 caractères au plus (la limite est 500, et un mot-clé avec espace compte 2 de plus)
export const motsCles = (liste) => {
  const res = []; const vus = new Set(); let n = 0;
  for (const x of liste) {
    const c = String(x || '').replace(/[<>,"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); const k = c.toLowerCase();
    if (!c || vus.has(k) || n + c.length + 3 > 450) continue;
    vus.add(k); res.push(c); n += c.length + 3;
  }
  return res;
};
// Première ligne : ce que la vidéo est, avec la date (les gens cherchent « actu tech » et veulent du récent)
const dateFr = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});

// titres : le titre et les sujets de la vidéo (pas tout le texte : un nom cité en passant n'est pas le sujet)
const PAYS = NOMS.slice(NOMS.indexOf('Togo'));
export const seoTech = ({titres, date, format = null}) => {
  const texte = titres.filter(Boolean).join(' . ');
  const noms = NOMS.filter((n) => mot(n).test(texte));
  // « Meta AI » présent : pas besoin de « Meta » seul
  const principaux = noms.filter((n) => !noms.some((m) => m !== n && m.includes(n))).slice(0, 6);
  const sujets = SUJETS.filter((s) => s.re.test(texte)).slice(0, 3);
  const ia = EST_IA.test(texte) || ['explique', 'tuto'].includes(format);
  const generaux = format ? FORMATS[format] ?? [] : ['actu tech', 'actualité tech', 'info tech'];
  return {
    motsCles: motsCles([...principaux, format && titres[0]?.split('|')[0].replace(/[?!:]/g, ' '), ...principaux.filter((n) => !PAYS.includes(n)).slice(0, 2).map((n) => `actualité ${n}`), ...sujets.flatMap((s) => s.cles), ...generaux,
      ...(ia ? ['actualité intelligence artificielle', 'intelligence artificielle', 'ia', 'actu ia'] : []), 'technologie', 'tech afrique', 'Tech en 60']),
    hashtags: [...new Set([...principaux.slice(0, 3).map((n) => n.replace(/[^\p{L}\d]/gu, '')), ...sujets.slice(0, 2).map((s) => s.tag), ia ? 'IA' : null, 'tech', 'actutech',
      ia ? 'intelligenceartificielle' : null, format ? null : 'shorts'].filter(Boolean))].slice(0, 8).map((x) => `#${x}`).join(' '),
    entete: date ? `Actu tech${ia ? ' et intelligence artificielle' : ''} du ${dateFr(date)}` : null,
  };
};
