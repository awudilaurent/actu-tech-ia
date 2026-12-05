// « L'info choc » (10 h) : une seule image forte, animée doucement, en musique, sans voix.
// Un chiffre géant qui défile (s'il y en a un), la phrase choc avec un mot surligné, une ligne de contexte et la source.
import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import '@fontsource/space-grotesk/700.css';
import {Fond, FONDS_TECH} from './Fond';
import {BandeauSource} from './Habillage';
import {C, CORPS, progres, ressort, TITRE} from './theme';
import type {Source} from './types';

export const DUREE_CHOC = 360; // 12 s : le temps de lire l'explication
export const IMAGE_CHOC = 230; // image fixe (format 4:5, 1080×1350) : l'image prise quand tout est affiché
const ROUGE = '#FF4D6D';

export type ChocProps = {
  date: string; nom: string; compte: string; musique: string | null; statut?: string;
  scenes: {titre: string; motCle?: string; contexte?: string; valeur?: number; suffixe?: string; source?: Source}[];
};

const formater = (v: number) => v.toLocaleString('fr-FR', {maximumFractionDigits: v < 10 && !Number.isInteger(v) ? 1 : 0});

export const ChocVideo: React.FC<ChocProps> = ({date, nom, compte, musique, scenes}) => {
  const frame = useCurrentFrame();
  const {durationInFrames, height} = useVideoConfig();
  const image = height < 1500; // publication en image fixe (Facebook, Instagram) : mise en page plus compacte
  const s = scenes[0] ?? {titre: ''};
  const numJour = Math.floor(new Date(`${date}T12:00:00Z`).getTime() / 86400000) || 0;
  const decor = FONDS_TECH[(numJour + 3) % FONDS_TECH.length];
  const zoom = image ? 1 : interpolate(frame, [0, durationInFrames], [1, 1.06]);
  const sortie = image ? 1 : interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const avecChiffre = s.valeur != null;
  const depart = avecChiffre ? 34 : 8; // la phrase arrive après le chiffre
  const mots = s.titre.split(/\s+/).filter(Boolean);
  const cle = (s.motCle ?? '').toLowerCase().replace(/[^\p{L}\d]/gu, '');
  const taille = (mots.length > 11 ? 74 : mots.length > 7 ? 86 : 100) * (image ? 0.88 : 1);
  const compte1 = progres(frame, 6, 40);

  return (
    <AbsoluteFill style={{backgroundColor: C.nuit}}>
      <Fond couleurs={[ROUGE]} bornes={[0]} graine={`${date}-choc`} variante={decor} />
      {musique ? <Audio src={staticFile(musique)} volume={(f) => interpolate(f, [0, 15, durationInFrames - 25, durationInFrames], [0, 0.9, 0.9, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} /> : null}
      <AbsoluteFill style={{opacity: sortie, transform: `scale(${zoom})`}}>
        {/* barre du haut */}
        <div style={{position: 'absolute', top: image ? 60 : 110, left: 70, right: 70, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: progres(frame, 0, 10)}}>
          <span style={{fontFamily: TITRE, fontWeight: 700, fontSize: 44, color: C.texte, letterSpacing: 1}}>{nom.toUpperCase()}</span>
          <span style={{fontFamily: TITRE, fontWeight: 700, fontSize: 36, color: C.nuit, background: ROUGE, padding: '8px 22px', borderRadius: 40}}>L’INFO CHOC</span>
        </div>
        <div style={{position: 'absolute', top: image ? 170 : 330, left: 80, right: 80, bottom: image ? 170 : 520, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
          {avecChiffre ? (
            <div style={{marginBottom: 40, transform: `scale(${0.7 + 0.3 * ressort(frame, 2, 120)})`, transformOrigin: 'left center'}}>
              <div style={{fontFamily: TITRE, fontWeight: 700, fontSize: (String(Math.round(s.valeur!)).length > 5 ? 190 : 250) * (image ? 0.8 : 1), lineHeight: 1, color: ROUGE,
                textShadow: `0 0 60px ${ROUGE}66`}}>{formater(s.valeur! * compte1)}</div>
              {s.suffixe ? <div style={{fontFamily: CORPS, fontWeight: 800, fontSize: 56, color: C.texte, marginTop: 6, opacity: progres(frame, 20, 32)}}>{s.suffixe}</div> : null}
            </div>
          ) : null}
          <div style={{fontFamily: TITRE, fontWeight: 700, fontSize: taille, lineHeight: 1.12, color: C.texte}}>
            {mots.map((m, i) => {
              const d = depart + i * 3;
              const e = ressort(frame, d, 140);
              const estCle = cle && m.toLowerCase().replace(/[^\p{L}\d]/gu, '') === cle;
              const balayage = progres(frame, d + 8, d + 18);
              return (
                <span key={i} style={{display: 'inline-block', marginRight: '0.25em', position: 'relative', opacity: e, transform: `translateY(${(1 - e) * 40}px)`}}>
                  {estCle ? <span style={{position: 'absolute', inset: '6px -10px', background: ROUGE, borderRadius: 12, transform: `scaleX(${balayage}) rotate(-1.5deg)`, transformOrigin: 'left'}} /> : null}
                  <span style={{position: 'relative', color: estCle && balayage > 0.5 ? C.nuit : C.texte}}>{m}</span>
                </span>
              );
            })}
          </div>
          {s.contexte ? (
            <div style={{marginTop: image ? 34 : 44, opacity: progres(frame, depart + mots.length * 3 + 12, depart + mots.length * 3 + 26)}}>
              <div style={{fontFamily: CORPS, fontWeight: 800, fontSize: 28, letterSpacing: 4, color: ROUGE, marginBottom: 10}}>EN CLAIR</div>
              <div style={{fontFamily: CORPS, fontWeight: 600, fontSize: (s.contexte.split(/\s+/).length > 30 ? 36 : 40) * (image ? 0.92 : 1), lineHeight: 1.32,
                color: C.texte, opacity: 0.92, borderLeft: `5px solid ${ROUGE}`, paddingLeft: 22}}>{s.contexte}</div>
            </div>
          ) : null}
        </div>
        {s.source && !image ? <BandeauSource source={s.source} couleur={ROUGE} /> : null}
        {image ? (
          <div style={{position: 'absolute', bottom: 60, left: 80, right: 80, display: 'flex', justifyContent: 'space-between', fontFamily: CORPS, fontSize: 30, color: C.doux}}>
            <span>{s.source ? <><b style={{color: ROUGE, letterSpacing: 2}}>SOURCE</b> {s.source.nom}{s.source.via ? ` · via ${s.source.via}` : ''}</> : null}</span>
            <span style={{color: ROUGE, fontWeight: 600}}>{compte}</span>
          </div>
        ) : null}
        <div style={{display: image ? 'none' : 'block', position: 'absolute', bottom: 230, left: 0, right: 0, textAlign: 'center', fontFamily: CORPS, fontWeight: 600, fontSize: 36, color: ROUGE,
          opacity: progres(frame, durationInFrames - 70, durationInFrames - 55)}}>Abonne-toi pour ne rien rater · {compte}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
