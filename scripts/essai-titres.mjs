// Essai : refait les titres d'éditions déjà écrites, sans rien enregistrer ni publier. Usage : node scripts/essai-titres.mjs <clé> [<clé>…]
import fs from 'node:fs';
import {accrocherTitres} from './titres.mjs';
const {modeles = [], verificateurs = []} = JSON.parse(fs.readFileSync('config.json', 'utf8')).redaction?.gemini ?? {};
const MODELES = {redacteur: [...modeles, 'gemini-3.1-flash-lite', 'gemini-flash-latest'], verificateur: [...verificateurs, 'gemini-flash-latest', 'gemini-flash-lite-latest']};
const chat = async (role, c) => {
  let erreur;
  for (const m of MODELES[role]) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {method: 'POST', signal: AbortSignal.timeout(120_000),
      headers: {'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY},
      body: JSON.stringify({systemInstruction: {parts: [{text: c.messages[0].content}]}, contents: [{role: 'user', parts: [{text: c.messages[1].content}]}],
        generationConfig: {temperature: c.options.temperature, responseMimeType: 'application/json', responseJsonSchema: c.format}})});
    const j = await r.json();
    if (r.ok) return JSON.parse(j.candidates[0].content.parts.map((p) => p.text ?? '').join(''));
    erreur = new Error(`${m} ${r.status}`);
  }
  throw erreur;
};
for (const cle of process.argv.slice(2)) {
  const s = JSON.parse(fs.readFileSync(`data/${cle}.json`, 'utf8'));
  const choc = cle.endsWith('choc');
  const nb = Math.max(...s.scenes.map((x) => x.info ?? 0));
  const infos = Array.from({length: nb}, (_, k) => {
    const sc = s.scenes.filter((x) => x.info === k + 1);
    return {it: {titre: s.auto.titres[k]}, r: {titre_ecran: sc[0].titre, phrase_choc: sc[0].titre, mot_cle: sc[0].motCle, contexte: sc[0].contexte, phrase1: sc.map((x) => x.voix).filter(Boolean).join(' ')}};
  });
  console.log(`\n== ${cle}`);
  await accrocherTitres(infos, chat, {choc});
  if (!choc) console.log(`  ouverture : ${infos[0].r.accroche}`);
}
