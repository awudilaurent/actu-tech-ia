import React from 'react';
import {AbsoluteFill, interpolateColors, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {C} from './theme';

// Fond « tech » animé en code : dégradé nuit, grille en perspective qui défile, halos colorés et poussières.
// La couleur des halos suit l'info en cours (fondu doux d'une couleur à l'autre).
// Décors qui changent chaque jour (la grille au sol est le décor « grille »)
export const FONDS_TECH = ['grille', 'hexagones', 'circuits', 'ondes', 'constellation'] as const;

const Decor: React.FC<{variante: string; couleur: string; graine: string}> = ({variante, couleur, graine}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  if (variante === 'hexagones') {
    const r = 70, w = r * Math.sqrt(3);
    const cases = [];
    for (let l = 0; l < Math.ceil(height / (r * 1.5)) + 1; l++) for (let c = 0; c < Math.ceil(width / w) + 1; c++) {
      const x = c * w + (l % 2) * (w / 2), y = l * r * 1.5;
      const onde = Math.sin(frame / 20 - (x + y) / 260 + random(`${graine}-h${l}-${c}`) * 2);
      cases.push(<polygon key={`${l}-${c}`} points={[0, 1, 2, 3, 4, 5].map((k) => `${x + r * 0.92 * Math.sin(k * Math.PI / 3)},${y + r * 0.92 * Math.cos(k * Math.PI / 3)}`).join(' ')}
        fill={couleur} fillOpacity={Math.max(0, onde) * 0.08} stroke={couleur} strokeOpacity={0.12 + Math.max(0, onde) * 0.15} strokeWidth={2} />);
    }
    return <svg width={width} height={height} style={{position: 'absolute'}}>{cases}</svg>;
  }
  if (variante === 'circuits') {
    const pistes = new Array(16).fill(0).map((_, i) => {
      const x0 = random(`${graine}-cx${i}`) * width, y0 = random(`${graine}-cy${i}`) * height;
      const d1 = 80 + random(`${graine}-d1${i}`) * 220, d2 = 60 + random(`${graine}-d2${i}`) * 200;
      const sens = random(`${graine}-s${i}`) > 0.5 ? 1 : -1;
      const pts = [[x0, y0], [x0 + d1 * sens, y0], [x0 + d1 * sens + d2 * 0.7 * sens, y0 + d2 * 0.7], [x0 + d1 * sens + d2 * 0.7 * sens, y0 + d2 * 0.7 + d1]];
      const longueur = d1 + d2 + d1;
      const t = ((frame * 3 + i * 40) % (longueur + 200)) / longueur;
      return (
        <g key={i}>
          <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={couleur} strokeOpacity={0.22} strokeWidth={4} />
          <circle cx={pts[0][0]} cy={pts[0][1]} r={9} fill="none" stroke={couleur} strokeOpacity={0.4} strokeWidth={4} />
          <circle cx={pts[3][0]} cy={pts[3][1]} r={9} fill={couleur} fillOpacity={0.4} />
          <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={couleur} strokeWidth={6} strokeOpacity={0.9}
            strokeDasharray={`40 ${longueur * 3}`} strokeDashoffset={-t * longueur} style={{filter: `drop-shadow(0 0 8px ${couleur})`}} />
        </g>
      );
    });
    return <svg width={width} height={height} style={{position: 'absolute'}}>{pistes}</svg>;
  }
  if (variante === 'ondes') {
    const cx = width * (0.3 + random(`${graine}-ox`) * 0.4), cy = height * 0.82;
    return (
      <svg width={width} height={height} style={{position: 'absolute'}}>
        {new Array(9).fill(0).map((_, k) => {
          const r = ((frame * 2.5 + k * 150) % 1350);
          return <circle key={k} cx={cx} cy={cy} r={r} fill="none" stroke={couleur} strokeWidth={4} opacity={0.35 * (1 - r / 1350)} />;
        })}
        {new Array(4).fill(0).map((_, k) => (
          <path key={`s${k}`} fill="none" stroke={couleur} strokeOpacity={0.18} strokeWidth={3}
            d={`M0 ${1500 + k * 70} ${new Array(28).fill(0).map((__, j) => `L${j * 40} ${1500 + k * 70 + Math.sin(j / 2.5 + frame / 14 + k) * (20 + k * 6)}`).join(' ')}`} />
        ))}
      </svg>
    );
  }
  if (variante === 'constellation') {
    const pts = new Array(34).fill(0).map((_, i) => [
      random(`${graine}-px${i}`) * width + Math.sin(frame / 50 + i) * 25,
      random(`${graine}-py${i}`) * height + Math.cos(frame / 60 + i) * 25,
    ]);
    const liens = [];
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < 260) liens.push(<line key={`${i}-${j}`} x1={pts[i][0]} y1={pts[i][1]} x2={pts[j][0]} y2={pts[j][1]} stroke={couleur} strokeWidth={2} strokeOpacity={0.35 * (1 - d / 260)} />);
    }
    return <svg width={width} height={height} style={{position: 'absolute'}}>{liens}{pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5} fill={couleur} opacity={0.6} />)}</svg>;
  }
  return null;
};

export const Fond: React.FC<{couleurs: string[]; bornes: number[]; graine: string; variante?: string}> = ({couleurs, bornes, graine, variante = 'grille'}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const couleur = bornes.length > 1 ? interpolateColors(frame, bornes, couleurs) : couleurs[0];
  const defile = (frame * 2.2) % 120;

  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${C.nuit} 0%, ${C.nuit2} 55%, ${C.nuit} 100%)`}}>
      {/* Halos */}
      <AbsoluteFill style={{
        background: `radial-gradient(circle at ${50 + Math.sin(frame / 70) * 22}% ${30 + Math.cos(frame / 90) * 8}%, ${couleur}55 0%, transparent 42%)`,
        filter: 'blur(40px)',
      }} />
      <AbsoluteFill style={{
        background: `radial-gradient(circle at ${30 + Math.cos(frame / 60) * 18}% ${78 + Math.sin(frame / 80) * 6}%, ${couleur}33 0%, transparent 38%)`,
        filter: 'blur(50px)',
      }} />

      <Decor variante={variante} couleur={couleur} graine={graine} />

      {/* Grille au sol en perspective (dessinée en SVG) : lignes fuyantes + lignes horizontales qui avancent */}
      {variante === 'grille' ? <svg width={width} height={height} style={{position: 'absolute'}}>
        <defs>
          <linearGradient id="fondu-grille" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" stopOpacity="1" />
          </linearGradient>
          <mask id="masque-grille"><rect x={0} y={height * 0.62} width={width} height={height * 0.38} fill="url(#fondu-grille)" /></mask>
        </defs>
        <g mask="url(#masque-grille)" stroke={couleur} strokeWidth={2} opacity={0.5}>
          {new Array(17).fill(0).map((_, i) => {
            const xBas = width / 2 + (i - 8) * 260;
            return <line key={`v${i}`} x1={width / 2 + (i - 8) * 18} y1={height * 0.62} x2={xBas} y2={height} />;
          })}
          {new Array(10).fill(0).map((_, i) => {
            // position 0 → 1 qui avance ; le carré accentue l'effet de profondeur
            const p = ((i + defile / 120) / 10) ** 2;
            const y = height * 0.62 + p * height * 0.38;
            return <line key={`h${i}`} x1={0} y1={y} x2={width} y2={y} />;
          })}
        </g>
      </svg> : null}

      {/* Points de lumière */}
      <svg width={width} height={height} style={{position: 'absolute'}}>
        {new Array(40).fill(0).map((_, i) => {
          const x = random(`${graine}-x-${i}`) * width;
          const v = 0.3 + random(`${graine}-v-${i}`) * 0.9;
          const y = (random(`${graine}-y-${i}`) * height - frame * v + height * 20) % height;
          const r = 1.5 + random(`${graine}-r-${i}`) * 3;
          const o = 0.15 + 0.45 * (0.5 + 0.5 * Math.sin(frame / 18 + i));
          return <circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 0 ? couleur : C.texte} opacity={o} />;
        })}
      </svg>

      {/* Légère vignette */}
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)'}} />
    </AbsoluteFill>
  );
};
