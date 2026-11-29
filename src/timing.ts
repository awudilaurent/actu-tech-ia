import type {Scene} from './types';

export const FPS = 30;
export const MARGE_VOIX = Math.round(0.25 * FPS); // petit silence au début de chaque scène
export const FIN_SCENE = Math.round(0.45 * FPS); // respiration après la dernière phrase
export const TRANSITION = 8; // images de fondu en sortie de scène

// Durée minimale de chaque gabarit (en secondes), même si la voix est courte
const MINIMUM: Record<Scene['gabarit'], number> = {
  titreChoc: 3, titreInfo: 3, entreprise: 3, chiffre: 3, comparaison: 3.5, chronologie: 4, citation: 3.5, pointsCles: 4, fin: 4,
};

export type Segment = {texte: string; debut: number; fin: number}; // une phrase, en secondes
export type Piste = {src: string; duree: number; segments?: Segment[]};

// Découpe en mots, en gardant la ponctuation française (« ; : ! ? ») collée au mot voisin
export const decoupe = (texte: string) => texte.split(/(?<!«)\s+(?![;:!?»])/).filter(Boolean);

// Sans voix : on estime la durée de parole (≈ 0,36 s par mot) et on fabrique des phrases fictives
export const estimer = (texte: string): Piste => {
  const morceaux = (texte.match(/[^;:.!?…]+[;:.!?…»"]*\s*/g) ?? [texte]).map((s) => s.trim()).filter(Boolean);
  const segments: Segment[] = [];
  let t = 0;
  for (const m of morceaux) {
    const d = decoupe(m).length * 0.36;
    segments.push({texte: m, debut: t, fin: t + d});
    t += d + 0.4;
  }
  return {src: '', duree: Math.max(0, t - 0.4), segments};
};

export const calculer = (scenes: Scene[], voix?: (Piste | null)[] | null) => {
  const pistes = scenes.map((s, i) => voix?.[i] ?? (s.voix ? estimer(s.voix) : null));
  const durees = scenes.map((s, i) => {
    const parole = pistes[i] ? MARGE_VOIX + Math.ceil(pistes[i]!.duree * FPS) + FIN_SCENE : 0;
    // scènes illustrées : 2,7 s de plus pour le récapitulatif (la caméra recule sur tout le tracé)
    const recap = s.gabarit === 'titreInfo' ? 80 : 0;
    return Math.max(Math.round(MINIMUM[s.gabarit] * FPS), parole + recap);
  });
  const debuts: number[] = [];
  let t = 0;
  for (const d of durees) { debuts.push(t); t += d; }
  return {durees, debuts, pistes, total: t};
};
