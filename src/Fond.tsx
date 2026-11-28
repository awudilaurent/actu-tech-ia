import React from 'react';
import {AbsoluteFill, interpolateColors, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {C} from './theme';

// Fond « tech » animé en code : dégradé nuit, grille en perspective qui défile, halos colorés et poussières.
// La couleur des halos suit l'info en cours (fondu doux d'une couleur à l'autre).
export const Fond: React.FC<{couleurs: string[]; bornes: number[]; graine: string}> = ({couleurs, bornes, graine}) => {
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

      {/* Grille au sol en perspective (dessinée en SVG) : lignes fuyantes + lignes horizontales qui avancent */}
      <svg width={width} height={height} style={{position: 'absolute'}}>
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
      </svg>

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
