// Petits appels à Gemini (titres, répétitions) : modèles rapides, 35 s au plus chacun, puis le suivant (un modèle saturé ne retarde pas la vidéo)
const MODELES = {
  redacteur: ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest'],
  verificateur: ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.1-flash-lite'],
};
const satures = new Set(); // modèles saturés : on ne les attend pas deux fois dans la même édition
export const demanderGemini = async (role, {messages, format, temperature}) => {
  let erreur;
  for (const modele of MODELES[role].filter((m) => !satures.has(m))) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
        method: 'POST', signal: AbortSignal.timeout(35_000),
        headers: {'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY ?? ''},
        body: JSON.stringify({systemInstruction: {parts: [{text: messages[0].content}]}, contents: [{role: 'user', parts: [{text: messages[1].content}]}],
          generationConfig: {temperature, responseMimeType: 'application/json', responseJsonSchema: format, ...(/gemini-3/.test(modele) ? {thinkingConfig: {thinkingLevel: 'low'}} : {})}}),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(`${r.status} ${j.error?.message?.slice(0, 80) ?? ''}`);
      return JSON.parse((j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join(''));
    } catch (e) { if (/^5|429|timeout/i.test(e.message)) satures.add(modele); erreur = new Error(`${modele} : ${e.message}`); console.log(`    (${erreur.message})`); }
  }
  satures.clear();
  throw erreur ?? new Error('aucun modèle disponible');
};
