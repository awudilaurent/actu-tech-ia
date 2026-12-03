import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {C, CORPS, progres, ressort, TITRE} from './theme';
import {decoupe, FPS, MARGE_VOIX, Piste} from './timing';
import type {Source} from './types';

// Zones de l'écran (1080 × 1920). Le bas (> 1560) reste libre : YouTube y affiche titre et boutons.
export const ZONE = {haut: 300, bas: 1150, sousTitres: 1190, source: 1440};

// ---------- Barre du haut : nom du média, compteur d'info, progression ----------
export const BarreHaut: React.FC<{nom: string; edition?: string; date: string; info?: number; nbInfos: number; couleur: string; avance: number}> = (
  {nom, edition, date, info, nbInfos, couleur, avance},
) => {
  const frame = useCurrentFrame();
  const entree = ressort(frame, 0, 90);
  return (
    <div style={{position: 'absolute', top: 110, left: 70, right: 70, opacity: entree, transform: `translateY(${(1 - entree) * -30}px)`}}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
          <div style={{width: 22, height: 22, borderRadius: 11, background: couleur, boxShadow: `0 0 ${18 + 10 * Math.sin(frame / 8)}px ${couleur}`}} />
          <span style={{fontFamily: TITRE, fontWeight: 700, fontSize: 44, color: C.texte, letterSpacing: 1}}>{nom.toUpperCase()}</span>
        </div>
        {info ? (
          <span style={{fontFamily: TITRE, fontWeight: 700, fontSize: 36, color: C.nuit, background: couleur, padding: '8px 22px', borderRadius: 40}}>
            {edition === 'midi' ? 'LE ZOOM' : edition === 'soir' ? `FLASH ${info}/${nbInfos}` : `INFO ${info}/${nbInfos}`}
          </span>
        ) : (
          <span style={{fontFamily: CORPS, fontWeight: 600, fontSize: 34, color: C.doux}}>{date}</span>
        )}
      </div>
      <div style={{marginTop: 26, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.12)', overflow: 'hidden'}}>
        <div style={{width: `${avance * 100}%`, height: '100%', background: couleur, borderRadius: 4}} />
      </div>
    </div>
  );
};

// ---------- Source à l'écran ----------
export const BandeauSource: React.FC<{source: Source; couleur: string}> = ({source, couleur}) => {
  const frame = useCurrentFrame();
  const e = ressort(frame, 6, 100);
  return (
    <div style={{position: 'absolute', top: ZONE.source, left: 0, right: 0, display: 'flex', justifyContent: 'center',
      opacity: e, transform: `translateY(${(1 - e) * 20}px)`}}>
      <div style={{fontFamily: CORPS, fontSize: 32, color: C.texte, background: 'rgba(7,11,26,0.72)', border: `2px solid ${couleur}66`,
        padding: '12px 28px', borderRadius: 14, display: 'flex', gap: 14, alignItems: 'center'}}>
        <span style={{fontWeight: 800, color: couleur, letterSpacing: 2}}>SOURCE</span>
        <span style={{fontWeight: 600}}>{source.nom}</span>
        {source.via ? <span style={{color: C.doux}}>· via {source.via}</span> : null}
        {source.date ? <span style={{color: C.doux}}>· {source.date}</span> : null}
      </div>
    </div>
  );
};

// ---------- Badge AFRIQUE ----------
export const BadgeAfrique: React.FC<{depart?: number}> = ({depart = 4}) => {
  const frame = useCurrentFrame();
  const e = ressort(frame, depart, 160);
  return (
    <div style={{display: 'inline-flex', alignItems: 'center', gap: 14, transform: `scale(${e})`, transformOrigin: 'left center',
      fontFamily: TITRE, fontWeight: 700, fontSize: 38, color: C.nuit, background: C.afrique, padding: '10px 26px 10px 18px', borderRadius: 40}}>
      <svg width={34} height={34} viewBox="0 0 34 34">
        <circle cx={17} cy={17} r={14} fill="none" stroke={C.nuit} strokeWidth={3} />
        <ellipse cx={17} cy={17} rx={6} ry={14} fill="none" stroke={C.nuit} strokeWidth={3} />
        <line x1={3} y1={17} x2={31} y2={17} stroke={C.nuit} strokeWidth={3} />
      </svg>
      AFRIQUE
    </div>
  );
};

// ---------- Bandeau de statut (exemple / brouillon) : impossible de le confondre avec une vidéo validée ----------
export const Tampon: React.FC<{statut: string}> = ({statut}) => (
  <div style={{position: 'absolute', top: 222, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
    <div style={{fontFamily: CORPS, fontWeight: 800, fontSize: 28, letterSpacing: 3, color: '#fff', background: '#E11D48',
      padding: '6px 20px', borderRadius: 8}}>
      {statut === 'exemple' ? 'EXEMPLE FICTIF · NE PAS PUBLIER' : 'BROUILLON · NON VALIDÉ'}
    </div>
  </div>
);

// ---------- Sous-titres : les mots s'allument au rythme de la voix ----------
const MAX_MOTS = 7;

export const SousTitres: React.FC<{piste: Piste; couleur: string}> = ({piste, couleur}) => {
  const frame = useCurrentFrame();
  const t = (frame - MARGE_VOIX) / FPS;
  const segs = piste.segments ?? [];
  if (!segs.length || t < -0.1) return null;

  // Phrase en cours (la dernière commencée)
  let k = 0;
  for (let i = 0; i < segs.length; i++) if (segs[i].debut <= t + 0.05) k = i;
  const s = segs[k];
  const mots = decoupe(s.texte);
  const poids = mots.map((m) => m.length + 2);
  const total = poids.reduce((a, b) => a + b, 0);
  let cumul = 0;
  const departs = poids.map((p) => { const d = s.debut + (cumul / total) * (s.fin - s.debut) * 0.92; cumul += p; return d; });

  // Morceau de 7 mots maximum qui contient le mot en cours
  let courant = 0;
  for (let i = 0; i < mots.length; i++) if (departs[i] <= t) courant = i;
  const nbMorceaux = Math.ceil(mots.length / MAX_MOTS);
  const taille = Math.ceil(mots.length / nbMorceaux);
  const debut = Math.floor(courant / taille) * taille;
  const visibles = mots.slice(debut, debut + taille);
  const apparition = interpolate(t, [departs[debut] - 0.15, departs[debut]], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <div style={{position: 'absolute', top: ZONE.sousTitres, left: 80, right: 80, height: 220, display: 'flex', alignItems: 'center',
      justifyContent: 'center', opacity: apparition}}>
      <div style={{fontFamily: CORPS, fontWeight: 800, fontSize: 58, lineHeight: 1.25, textAlign: 'center', color: C.texte,
        textShadow: '0 4px 18px rgba(0,0,0,0.7)'}}>
        {visibles.map((m, j) => {
          const i = debut + j;
          const dit = departs[i] <= t;
          const actif = i === courant;
          return (
            <span key={i} style={{color: actif ? C.nuit : C.texte, background: actif ? couleur : 'transparent', borderRadius: 14, padding: actif ? '0 12px' : 0,
              textShadow: actif ? 'none' : undefined, opacity: dit ? 1 : 0.35, marginRight: '0.22em', display: 'inline-block',
              transform: `scale(${actif ? 1 + 0.1 * ressort(frame, departs[i] * FPS + MARGE_VOIX, 260) - 0.04 * progres(frame, departs[i] * FPS + MARGE_VOIX + 3, departs[i] * FPS + MARGE_VOIX + 9) : 1}) rotate(${actif ? -2 : 0}deg)`}}>
              {m}
            </span>
          );
        })}
      </div>
    </div>
  );
};
