// Émojis animés (Lottie) : « Noto Animated Emoji » de Google, licence CC BY 4.0
// (https://googlefonts.github.io/noto-emoji-animation/) — l'attribution est ajoutée dans la description YouTube.
// Les fichiers sont dans public/lottie/<nom>.json.
import {Lottie, LottieAnimationData} from '@remotion/lottie';
import React from 'react';
import {cancelRender, continueRender, delayRender, random, spring, staticFile, useCurrentFrame} from 'remotion';

export const EMOJIS = ['fusee', 'robot', 'argent', 'graphique', 'ampoule', 'feu', 'etincelles', 'fete', 'explose', 'reflechit', 'yeux', 'globe',
  'ordinateur', 'cadenas', 'attention', 'eclair', 'gyrophare', 'applaudit', 'pouce', 'salut', 'mains', 'cent', 'coche', 'croix', 'reveil', 'choque',
  'ebloui', 'nerd', 'fetard', 'balance', 'muscle', 'cerveau', 'bouche', 'cible', 'trophee', 'bombe', 'voiture', 'avion', 'cloche', 'lunettes', 'casse', 'pointe'] as const;
export type NomEmoji = (typeof EMOJIS)[number];

const cache = new Map<string, Promise<LottieAnimationData>>();
const charger = (nom: string) => {
  if (!cache.has(nom)) cache.set(nom, fetch(staticFile(`lottie/${nom}.json`)).then((r) => r.json()));
  return cache.get(nom)!;
};

export const Emoji: React.FC<{nom: NomEmoji; taille: number; depart?: number; vitesse?: number; style?: React.CSSProperties}> = (
  {nom, taille, depart = 0, vitesse = 1, style},
) => {
  const frame = useCurrentFrame();
  const [data, setData] = React.useState<LottieAnimationData | null>(null);
  const [handle] = React.useState(() => delayRender(`emoji ${nom}`));
  React.useEffect(() => {
    charger(nom).then((d) => { setData(d); continueRender(handle); }).catch((e) => cancelRender(e));
  }, [nom, handle]);
  const e = spring({frame: frame - depart, fps: 30, config: {damping: 10, stiffness: 140, mass: 0.7}});
  if (!data) return null;
  return (
    <div style={{width: taille, height: taille, transform: `scale(${e})`, opacity: frame < depart ? 0 : 1, ...style}}>
      <Lottie animationData={data} loop playbackRate={vitesse} style={{width: '100%', height: '100%'}} />
    </div>
  );
};

// ---------- Choix selon les mots de l'info ----------
const OBJETS: [RegExp, NomEmoji[]][] = [
  [/justice|procès|tribunal|plainte|accuse|amende|loi|régul|interdi|enquête|condamn|juge/i, ['balance']],
  [/sécurité|piratage|pirate|hack|cyber|faille|virus|arnaque|fraude|vie privée|mot de passe|données personnelles/i, ['cadenas', 'attention']],
  [/lève|levée|millions|milliards|dollars|euros|fcfa|financ|investi|fonds|prix|abonnement|payant|mobile money|paiement|banque/i, ['argent']],
  [/croissance|hausse|record|ventes|marché|bourse|chiffre d'affaires|utilisateurs/i, ['graphique', 'trophee']],
  [/fusée|spacex|lancement|lune|mars|nasa|espace|satellite|starlink/i, ['fusee']],
  [/voiture|véhicule|électrique|tesla|autonome|batterie/i, ['voiture', 'eclair']],
  [/avion|aérien|drone|vol /i, ['avion']],
  [/code|codex|développeur|logiciel|ordinateur|pc|windows|mac|programm|application|appli/i, ['ordinateur']],
  [/panne|bug|crash|alerte|danger|menace|guerre/i, ['gyrophare', 'attention']],
  [/polémique|scandale|choc|explos|conflit/i, ['bombe', 'feu']],
  [/monde|pays|afrique|international|mondial|global|europe|chine|états-unis/i, ['globe']],
  [/idée|innovation|invente|découverte|recherche|science/i, ['ampoule', 'cerveau']],
  [/ia\b|intelligence artificielle|chatgpt|openai|gemini|claude|robot|modèle|agent|llm|automat/i, ['robot', 'cerveau']],
];
export const emojiObjet = (texte: string, graine: string): NomEmoji => {
  for (const [re, liste] of OBJETS) if (re.test(texte)) return liste[Math.floor(random(`${graine}-eo`) * liste.length) % liste.length];
  const repli: NomEmoji[] = ['ampoule', 'fusee', 'eclair', 'cible', 'globe', 'etincelles'];
  return repli[Math.floor(random(`${graine}-er`) * repli.length) % repli.length];
};
const REACTIONS: NomEmoji[] = ['explose', 'choque', 'reflechit', 'yeux', 'bouche', 'nerd'];
export const emojiReaction = (graine: string): NomEmoji => REACTIONS[Math.floor(random(`${graine}-rea`) * REACTIONS.length) % REACTIONS.length];
