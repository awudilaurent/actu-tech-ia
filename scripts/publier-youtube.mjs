// Publie la vidéo d'un jour sur YouTube Shorts (API gratuite), seulement si le script est validé.
// Variables d'environnement : YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN (sans elles : « YouTube non connecté »)
// Usage : node scripts/publier-youtube.mjs AAAA-MM-JJ   (lit out/AAAA-MM-JJ.json et out/AAAA-MM-JJ.mp4)
import {google} from 'googleapis';
import fs from 'node:fs';
import path from 'node:path';

const racine = path.resolve(import.meta.dirname, '..');
const cle = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const fichierMeta = path.join(racine, 'out', `${cle}.json`);
const meta = JSON.parse(fs.readFileSync(fichierMeta, 'utf8'));
const script = JSON.parse(fs.readFileSync(path.join(racine, 'data', `${cle}.json`), 'utf8'));
if (script.statut !== 'valide') {
  console.error(`✖ Le script du ${cle} n'est pas validé (statut « ${script.statut} ») : publication refusée.`);
  process.exit(1);
}
meta.statut = 'valide';
const enregistrer = () => fs.writeFileSync(fichierMeta, JSON.stringify(meta, null, 2));

if (meta.youtube) { console.log(`Déjà publié : ${meta.youtube}`); enregistrer(); process.exit(0); }
const {YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN} = process.env;
if (!YT_CLIENT_ID || !YT_CLIENT_SECRET || !YT_REFRESH_TOKEN) {
  meta.publication = 'youtube-non-connecte';
  enregistrer();
  console.log('Identifiants YouTube absents : vidéo validée, mais pas publiée (YouTube non connecté).');
  process.exit(0);
}

const auth = new google.auth.OAuth2(YT_CLIENT_ID, YT_CLIENT_SECRET);
auth.setCredentials({refresh_token: YT_REFRESH_TOKEN});
const youtube = google.youtube({version: 'v3', auth});
const res = await youtube.videos.insert({
  part: ['snippet', 'status'],
  requestBody: {
    snippet: {title: meta.titre.slice(0, 100), description: meta.description, categoryId: '28', defaultLanguage: 'fr'},
    status: {privacyStatus: 'public', selfDeclaredMadeForKids: false},
  },
  media: {body: fs.createReadStream(path.join(racine, 'out', meta.fichier))},
});
meta.youtube = `https://youtube.com/shorts/${res.data.id}`;
meta.publication = 'publie';
enregistrer();
console.log(`✔ Publié : ${meta.youtube}`);
