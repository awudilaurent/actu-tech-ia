// Couleurs des vidéos paysage de Tech en 60 (mêmes noms que celles de Verset du jour, teintes « tech »)
export type Palette = {
  fond1: string; // couleur centrale du dégradé
  fond2: string; // couleur des bords
  accent: string; // mot-clé, particules, lueur
  texte: string;
};

export const PALETTES: Record<string, Palette> = {
  nuit: {fond1: '#14234a', fond2: '#050914', accent: '#4fd1ff', texte: '#f2f7ff'},
  violet: {fond1: '#2e1b5c', fond2: '#0a0617', accent: '#b794ff', texte: '#f7f2ff'},
  mer: {fond1: '#0c4250', fond2: '#03131a', accent: '#3ee8c8', texte: '#effcfb'},
  alerte: {fond1: '#4a1620', fond2: '#120407', accent: '#ff7a59', texte: '#fff4f0'},
  or: {fond1: '#3d2f0c', fond2: '#100c03', accent: '#ffc94d', texte: '#fffaf0'},
};

export const getPalette = (nom: string): Palette => PALETTES[nom] ?? PALETTES.nuit;
