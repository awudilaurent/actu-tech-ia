import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {C, CORPS, progres, ressort, STYLE, TITRE} from './theme';
import {decoupe, FPS, MARGE_VOIX, Piste} from './timing';
import type {Source} from './types';
import {estClair} from './Styles';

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
      <div style={{fontFamily: CORPS, fontSize: 32, color: C.texte, background: estClair() ? 'rgba(255,255,255,0.88)' : 'rgba(7,11,26,0.72)', border: `2px solid ${couleur}66`,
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
// Styles de sous-titres qui changent d'une vidéo à l'autre :
//   surligne : le mot dit est surligné dans une pastille de couleur (style d'origine) ;
//   karaoke  : les mots se colorent au fur et à mesure, comme au karaoké ;
//   mot      : un seul gros mot à la fois au centre, qui saute (style TikTok) ;
//   bandeau  : bande blanche, texte foncé, le mot dit en gras de couleur ;
//   souligne : le mot dit est souligné d'un trait épais qui glisse ;
//   machine  : les mots s'écrivent un à un, sans retour, avec un curseur.
export const SOUS_TITRES = ['surligne', 'karaoke', 'mot', 'bandeau', 'souligne', 'machine'] as const;

export const SousTitres: React.FC<{piste: Piste; couleur: string; haut?: number}> = ({piste, couleur, haut = ZONE.sousTitres}) => {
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
  const st = STYLE.st;
  if (STYLE.nom === 'nuit' && st !== 'surligne') {
    const base: React.CSSProperties = {fontFamily: CORPS, fontWeight: 800, fontSize: 58, lineHeight: 1.25, textAlign: 'center', color: C.texte};
    const cadre = (enfant: React.ReactNode, style: React.CSSProperties = {}) => (
      <div style={{position: 'absolute', top: haut, left: 70, right: 70, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: apparition}}>
        <div style={{...base, maxWidth: '100%', ...style}}>{enfant}</div>
      </div>
    );
    if (st === 'mot') {
      // un seul mot, gros, qui saute à chaque mot dit
      const d = departs[courant] * FPS + MARGE_VOIX;
      const e = ressort(frame, d, 300);
      return cadre(<span style={{display: 'inline-block', transform: `scale(${0.7 + 0.3 * e}) rotate(${(courant % 2 ? 1 : -1) * 3 * (1 - e)}deg)`,
        color: courant % 3 === 2 ? couleur : C.texte, textTransform: 'uppercase', WebkitTextStroke: '3px rgba(0,0,0,0.75)', paintOrder: 'stroke'}}>{mots[courant]}</span>,
        {fontSize: 110, fontWeight: 900, letterSpacing: 1, textShadow: '0 8px 24px rgba(0,0,0,0.6)'});
    }
    if (st === 'machine') {
      const dits = visibles.filter((_, j) => departs[debut + j] <= t);
      return cadre(<>{dits.join(' ')}<span style={{color: couleur, opacity: Math.floor(frame / 8) % 2}}>▌</span></>,
        {fontFamily: '"JetBrains Mono", Consolas, monospace', fontWeight: 700, fontSize: 50, textAlign: 'left', background: 'rgba(0,0,0,0.55)', padding: '16px 26px', borderRadius: 12});
    }
    return cadre(visibles.map((m, j) => {
      const i = debut + j;
      const dit = departs[i] <= t;
      const actif = i === courant;
      if (st === 'karaoke') {
        // le mot se remplit de couleur de gauche à droite pendant qu'il est dit
        const fin = i + 1 < departs.length ? departs[i + 1] : s.fin;
        const p = Math.max(0, Math.min(1, (t - departs[i]) / Math.max(0.05, fin - departs[i])));
        return <span key={i} style={{display: 'inline-block', marginRight: '0.22em', backgroundImage: `linear-gradient(90deg, ${couleur} ${p * 100}%, ${C.texte} ${p * 100}%)`,
          WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.7))'}}>{m}</span>;
      }
      if (st === 'bandeau') {
        return <span key={i} style={{display: 'inline-block', marginRight: '0.22em', color: actif ? couleur : '#0B1220', opacity: dit ? 1 : 0.35}}>{m}</span>;
      }
      // souligne
      return <span key={i} style={{display: 'inline-block', marginRight: '0.22em', opacity: dit ? 1 : 0.4, borderBottom: `8px solid ${actif ? couleur : 'transparent'}`,
        textShadow: '0 4px 18px rgba(0,0,0,0.7)', paddingBottom: 2}}>{m}</span>;
    }), st === 'bandeau' ? {background: '#fff', padding: '18px 34px', borderRadius: 16, boxShadow: '0 12px 30px rgba(0,0,0,0.35)', fontSize: 52} : {});
  }
  const h = STYLE.nom;
  if (h !== 'nuit') {
    // sous-titres propres à chaque habillage
    const boite: React.CSSProperties = h === 'jt' ? {background: '#fff', padding: '18px 30px', borderLeft: `16px solid ${couleur}`, boxShadow: '0 10px 30px rgba(0,0,0,0.4)'}
      : h === 'ecran' ? {background: 'rgba(0,0,0,0.6)', padding: '14px 24px', border: `2px solid ${couleur}66`}
      : h === 'cartes' ? {background: '#F3F4F6', padding: '18px 28px', borderRadius: 28} : {};
    const police = h === 'ecran' ? CORPS : h === 'carnet' || h === 'tableau' ? '"Caveat", cursive' : h === 'magazine' ? TITRE : CORPS;
    const taille = h === 'carnet' || h === 'tableau' ? 74 : h === 'ecran' ? 48 : h === 'magazine' ? 62 : 56;
    const texte = h === 'jt' ? '#06123A' : C.texte;
    return (
      <div style={{position: 'absolute', top: haut, left: 70, right: 70, height: 220, display: 'flex', alignItems: 'center',
        justifyContent: h === 'jt' || h === 'ecran' ? 'flex-start' : 'center', opacity: apparition}}>
        <div style={{...boite, fontFamily: police, fontWeight: h === 'magazine' ? 900 : 800, fontSize: taille, lineHeight: 1.2, textAlign: h === 'jt' || h === 'ecran' ? 'left' : 'center', color: texte}}>
          {h === 'ecran' ? <span style={{color: couleur}}>{'> '}</span> : null}
          {visibles.map((m, j) => {
            const i = debut + j;
            const dit = departs[i] <= t;
            const actif = i === courant;
            const fond = !actif ? 'transparent' : h === 'carnet' ? 'rgba(250,204,21,0.75)' : h === 'magazine' ? `linear-gradient(transparent 60%, ${couleur}88 60%)`
              : h === 'tableau' ? 'transparent' : h === 'ecran' ? couleur : couleur;
            const coul = actif ? (h === 'jt' || h === 'cartes' || h === 'ecran' ? (h === 'ecran' ? '#000' : '#fff') : h === 'tableau' ? couleur : texte) : texte;
            return (
              <span key={i} style={{color: coul, background: fond, borderRadius: h === 'carnet' ? 6 : h === 'ecran' ? 0 : 10, padding: actif && h !== 'tableau' ? '0 8px' : 0,
                opacity: dit ? 1 : 0.3, marginRight: '0.22em', display: 'inline-block', textDecoration: actif && h === 'tableau' ? `underline ${couleur} 5px` : undefined}}>
                {m}
              </span>
            );
          })}
          {h === 'ecran' ? <span style={{color: couleur, opacity: Math.floor(frame / 8) % 2}}>█</span> : null}
        </div>
      </div>
    );
  }

  return (
    <div style={{position: 'absolute', top: haut, left: 80, right: 80, height: 220, display: 'flex', alignItems: 'center',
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
