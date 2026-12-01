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

export const TITRE = '"Space Grotesk", "Inter", sans-serif';
export const CORPS = '"Inter", sans-serif';

// Petit ressort réutilisable : 0 → 1 à partir de l'image `depart`
export const ressort = (frame: number, depart = 0, raideur = 120) =>
  spring({frame: frame - depart, fps: FPS, config: {damping: 16, stiffness: raideur, mass: 0.8}});

// Transition linéaire adoucie 0 → 1 entre deux images
export const progres = (frame: number, a: number, b: number) =>
  interpolate(frame, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
