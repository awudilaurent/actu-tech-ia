import {Easing, interpolate, spring} from 'remotion';
import {FPS} from './timing';

// Charte graphique : fond nuit, une couleur vive par info
export const C = {
  nuit: '#070B1A',
  nuit2: '#101a3a',
  texte: '#F4F7FF',
  doux: '#9AA6C8',
  afrique: '#FFB020',
};
export const ACCENTS = ['#22D3EE', '#22D3EE', '#A78BFA', '#FFB020', '#4ADE80']; // [intro, info 1, info 2, info 3, info 4]
export const accent = (info?: number) => ACCENTS[info ?? 0] ?? ACCENTS[0];
// Chaque édition a sa couleur : matin bleu, midi orange (Le Zoom), soir violet (Le Flash)
export const ACCENTS_EDITION: Record<string, string[]> = {
  matin: ACCENTS,
  midi: ['#FF8A3D', '#FF8A3D'],
  soir: ['#A78BFA', '#22D3EE', '#F472B6', '#4ADE80', '#60A5FA', '#FACC15'],
};
export const accentEdition = (edition: string | undefined, info?: number) => {
  const liste = ACCENTS_EDITION[edition ?? 'matin'] ?? ACCENTS;
  return liste[info ?? 0] ?? liste[liste.length - 1];
};

export let TITRE = '"Space Grotesk", "Inter", sans-serif';
export let CORPS = '"Inter", sans-serif';
// Habillage en cours (voir src/Styles.tsx) et réglage des polices
export const STYLE = {nom: 'nuit', st: 'surligne'}; // st : style des sous-titres (voir SOUS_TITRES dans Habillage.tsx)
export const regler = (r: {titre?: string; corps?: string}) => { if (r.titre) TITRE = r.titre; if (r.corps) CORPS = r.corps; };

// ---------- Ambiances : couleurs et police des titres changent selon le jour ----------
// (pour que deux vidéos de suite ne se ressemblent pas ; « nuit » est le style d'origine)
type Ambiance = {nom: string; nuit: string; nuit2: string; doux: string; afrique: string; titre: string; matin: string[]; midi: string; soir: string[]};
export const AMBIANCES: Ambiance[] = [
  {nom: 'nuit', nuit: '#070B1A', nuit2: '#101a3a', doux: '#9AA6C8', afrique: '#FFB020', titre: '"Space Grotesk", "Inter", sans-serif',
    matin: ['#22D3EE', '#22D3EE', '#A78BFA', '#FFB020', '#4ADE80'], midi: '#FF8A3D', soir: ['#A78BFA', '#22D3EE', '#F472B6', '#4ADE80', '#60A5FA', '#FACC15']},
  {nom: 'ocean', nuit: '#031A20', nuit2: '#073542', doux: '#8FB8C2', afrique: '#FFB020', titre: '"Montserrat", "Inter", sans-serif',
    matin: ['#2DD4BF', '#2DD4BF', '#FB7185', '#FDE047', '#38BDF8'], midi: '#FB923C', soir: ['#2DD4BF', '#FB7185', '#FDE047', '#38BDF8', '#A3E635', '#F0ABFC']},
  {nom: 'braise', nuit: '#170A06', nuit2: '#33160D', doux: '#C9A898', afrique: '#FDE047', titre: '"Poppins", "Inter", sans-serif',
    matin: ['#FB923C', '#FB923C', '#F472B6', '#FDE047', '#34D399'], midi: '#F97316', soir: ['#FB923C', '#F472B6', '#FDE047', '#34D399', '#60A5FA', '#C084FC']},
  {nom: 'foret', nuit: '#04140C', nuit2: '#0B2E1C', doux: '#94B8A3', afrique: '#FFB020', titre: '"Sora", "Inter", sans-serif',
    matin: ['#4ADE80', '#4ADE80', '#22D3EE', '#FFB020', '#F472B6'], midi: '#FACC15', soir: ['#4ADE80', '#22D3EE', '#FACC15', '#F472B6', '#A78BFA', '#FB923C']},
  {nom: 'encre', nuit: '#0D061F', nuit2: '#211044', doux: '#A99BC8', afrique: '#FFB020', titre: '"Montserrat", "Inter", sans-serif',
    matin: ['#C084FC', '#C084FC', '#22D3EE', '#FFB020', '#F472B6'], midi: '#F472B6', soir: ['#C084FC', '#22D3EE', '#F472B6', '#FDE047', '#4ADE80', '#60A5FA']},
];
// Applique l'ambiance n (modifie les couleurs partagées ; appelé en tête de la vidéo, avant de dessiner les scènes)
export const appliquerAmbiance = (n: number) => {
  const a = AMBIANCES[((n % AMBIANCES.length) + AMBIANCES.length) % AMBIANCES.length];
  Object.assign(C, {nuit: a.nuit, nuit2: a.nuit2, doux: a.doux, afrique: a.afrique});
  ACCENTS.splice(0, ACCENTS.length, ...a.matin);
  ACCENTS_EDITION.matin = ACCENTS;
  ACCENTS_EDITION.midi = [a.midi, a.midi];
  ACCENTS_EDITION.soir = a.soir;
  TITRE = a.titre;
  return a;
};

// Petit ressort réutilisable : 0 → 1 à partir de l'image `depart`
export const ressort = (frame: number, depart = 0, raideur = 120) =>
  spring({frame: frame - depart, fps: FPS, config: {damping: 16, stiffness: raideur, mass: 0.8}});

// Transition linéaire adoucie 0 → 1 entre deux images
export const progres = (frame: number, a: number, b: number) =>
  interpolate(frame, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
