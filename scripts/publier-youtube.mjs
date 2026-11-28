// Publie la vidéo d'un jour sur YouTube Shorts (API gratuite).
// Variables d'environnement : YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN (sinon publication ignorée)
// Usage : node scripts/publier-youtube.mjs AAAA-MM-JJ
import {google} from 'googleapis';
import fs from 'node:fs';
import path from 'node:path';

const cle = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const {YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN} = process.env;
if (!YT_CLIENT_ID || !YT_CLIENT_SECRET || !YT_REFRESH_TOKEN) {
  console.log('Identifiants YouTube absents : publication ignorée.');
  process.exit(0);
}
const dossier = path.resolve(import.meta.dirname, '..', 'out');
const meta = JSON.parse(fs.readFileSync(path.join(dossier, `${cle}.json`), 'utf8'));
if (meta.statut !== 'valide') {
  console.error(`✖ Le script du ${cle} n'est pas validé (statut « ${meta.statut} ») : publication refusée.`);
  process.exit(1);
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
  media: {body: fs.createReadStream(path.join(dossier, meta.fichier))},
});
const url = `https://youtube.com/shorts/${res.data.id}`;
meta.youtube = url;
fs.writeFileSync(path.join(dossier, `${cle}.json`), JSON.stringify(meta, null, 2));
console.log(`✔ Publié : ${url}`);
