// Formats : la façon de RACONTER l'info change d'une vidéo à l'autre (pas seulement les couleurs).
// La voix, le texte et les sources restent les mêmes ; seule la mise en scène change.
//   discussion    : une conversation sur téléphone, les bulles arrivent au rythme de la voix ;
//   notifications : un écran verrouillé, chaque morceau de l'info arrive en notification ;
//   une           : chaque info devient une couverture de magazine ;
//   enquete       : un mur d'enquête en liège, photos punaisées reliées par un fil rouge ;
//   plateau       : un journal télé avec présentateur, écran géant et bandeau ;
//   pile          : des cartes empilées qu'on fait glisser une à une.
import React from 'react';
import {Img, staticFile} from 'remotion';
import {AbsoluteFill, Easing, interpolate, random, Sequence, spring, useCurrentFrame} from 'remotion';
import {Dessin, Etape, etapesDepuisVoix, moments} from './FilNarratif';
import {Personnage, ProfilPersonnage} from './Illustrations';
import {SousTitres} from './Habillage';
import {MAIN, MONO, SERIF} from './Styles';
import {FPS, Piste, TRANSITION} from './timing';
import type {Scene, Source} from './types';

export const FORMATS = ['actuel', 'discussion', 'notifications', 'une', 'enquete', 'plateau', 'pile'] as const;
export type Format = (typeof FORMATS)[number];

export type Contexte = {
  scenes: Scene[]; debuts: number[]; durees: number[]; pistes: (Piste | null)[]; total: number; couleurs: string[];
  nom: string; compte: string; date: string; dateLongue: string; edition?: string; sources: Source[]; profil: ProfilPersonnage;
  main?: boolean; // une vraie main écrit chaque élément au moment où il apparaît
};

const INTER = '"Inter", sans-serif';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ress = (f: number, d = 0, k = 140) => spring({frame: f - d, fps: FPS, config: {damping: 15, stiffness: k, mass: 0.8}});
type S = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const etapesDe = (s: S): Etape[] => (s.etapes?.length ? s.etapes : etapesDepuisVoix(s.voix ?? s.titre ?? '', s.titre ?? ''));
const nombre = (s: S) => `${s.prefixe ?? ''}${Number(s.valeur).toLocaleString('fr-FR', {maximumFractionDigits: s.decimales ?? 1})}`;
const etiquetteInfo = (s: S, n: number) => (s.info ? `INFO ${s.info}/${n}` : '');
const nbInfos = (c: Contexte) => Math.max(0, ...c.scenes.map((s) => s.info ?? 0));

// Sous-titres de chaque scène (sauf pour les formats qui écrivent déjà tout à l'écran)
const SousTitresScenes: React.FC<{c: Contexte; haut?: number}> = ({c, haut}) => (
  <>{c.scenes.map((_, i) => (c.pistes[i] ? (
    <Sequence key={i} from={c.debuts[i]} durationInFrames={c.durees[i]}><SousTitres piste={c.pistes[i]!} couleur={c.couleurs[i]} haut={haut} /></Sequence>
  ) : null))}</>
);

// Chaque scène dans sa séquence, avec un fondu de sortie
const ParScene: React.FC<{c: Contexte; rendu: (s: S, i: number, duree: number) => React.ReactNode; sortie?: (f: number, d: number) => React.CSSProperties}> = ({c, rendu, sortie}) => (
  <>{c.scenes.map((s, i) => (
    <Sequence key={i} from={c.debuts[i]} durationInFrames={c.durees[i]}>
      <Sortie duree={c.durees[i]} style={sortie}>{rendu(s as S, i, c.durees[i])}</Sortie>
    </Sequence>
  ))}</>
);
const Sortie: React.FC<{duree: number; style?: (f: number, d: number) => React.CSSProperties; children: React.ReactNode}> = ({duree, style, children}) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [duree - TRANSITION, duree], [1, 0], clamp);
  return <AbsoluteFill style={style ? style(f, duree) : {opacity: o}}>{children}</AbsoluteFill>;
};

// ====================================================================================
// LA MAIN QUI ÉCRIT (option de chaque format) : photo d'une vraie main (Pixabay, licence libre), feutre noir.
// Elle va sur chaque élément au moment où il apparaît et « l'écrit » de gauche à droite, puis s'écarte.
// ====================================================================================
type Cible = {a: number; x: number; y: number; w: number; d?: number};
const PHOTO = {src: 'main-ecrit.png', l: 360, h: 413, px: 52, py: 68, echelle: 1.45};
const DEHORS = {x: 1350, y: 1750};
const MainQuiEcrit: React.FC<{cibles: Cible[]}> = ({cibles}) => {
  const f = useCurrentFrame();
  const tri = [...cibles].sort((x, y) => x.a - y.a);
  const vise = (fr: number) => {
    let derniere: Cible | null = null;
    for (const c of tri) {
      const d = c.d ?? 18;
      if (fr >= c.a && fr < c.a + d) {
        const q = (fr - c.a) / d;
        return {x: c.x + c.w * q, y: c.y + 10 * Math.sin(fr * 1.7) + 6 * Math.sin(fr * 0.6)};
      }
      if (c.a + d <= fr) derniere = c;
    }
    if (derniere && fr - (derniere.a + (derniere.d ?? 18)) < 30) return {x: derniere.x + derniere.w + 70, y: derniere.y + 140};
    return DEHORS;
  };
  let x = 0, y = 0;
  for (let k = 0; k < 6; k++) { const p = vise(f - k); x += p.x; y += p.y; }
  x /= 6; y /= 6;
  if (x > 1250) return null;
  const e = PHOTO.echelle;
  return (
    <Img src={staticFile(PHOTO.src)} style={{position: 'absolute', left: x - PHOTO.px * e, top: y - PHOTO.py * e, width: PHOTO.l * e, height: PHOTO.h * e, maxWidth: 'none',
      pointerEvents: 'none', WebkitMaskImage: 'linear-gradient(180deg, #000 78%, transparent 99%)', maskImage: 'linear-gradient(180deg, #000 78%, transparent 99%)',
      filter: 'drop-shadow(14px 20px 16px rgba(0,0,0,0.3))'}} />
  );
};

// ====================================================================================
// 1. DISCUSSION : une seule conversation pour toute la vidéo
// ====================================================================================
type Bulle = {a: number; cote: 'g' | 'd'; contenu: React.ReactNode; large?: boolean};
const bullesDe = (c: Contexte): Bulle[] => {
  const b: Bulle[] = [];
  const n = nbInfos(c);
  c.scenes.forEach((sc, i) => {
    const s = sc as S, d0 = c.debuts[i], dur = c.durees[i], coul = c.couleurs[i];
    const t = (x: number) => d0 + x;
    if (s.gabarit === 'titreChoc') {
      b.push({a: t(4), cote: 'd', contenu: <span>{(s.lignes ?? []).join(' ')}</span>});
      if (s.surtitre) b.push({a: t(Math.min(40, dur * 0.4)), cote: 'g', contenu: <span>Voici <b>{s.surtitre}</b> 👇</span>});
    } else if (s.gabarit === 'titreInfo') {
      const e = etapesDe(s), m = moments(e.length, dur, c.pistes[i]);
      b.push({a: t(4), cote: 'g', large: true, contenu: (
        <div>
          <div style={{fontSize: 28, fontWeight: 800, letterSpacing: 3, color: coul, marginBottom: 8}}>{s.afrique ? 'AFRIQUE · ' : ''}{etiquetteInfo(s, n) || 'INFO'}</div>
          <div style={{fontSize: 50, fontWeight: 800, lineHeight: 1.12}}>{s.titre}</div>
        </div>)});
      e.forEach((et, k) => b.push({a: t(Math.max(16, m[k]) + 6), cote: 'g', contenu: (
        <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
          <div style={{flexShrink: 0, width: 76, height: 76, borderRadius: 38, background: `${coul}33`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <Dessin nom={et.icone} taille={48} progres={1} couleur={coul} epaisseur={2} />
          </div>
          <span>{et.texte}</span>
        </div>)}));
      if (s.source) b.push({a: t(Math.max(30, dur - 34)), cote: 'g', contenu: (
        <div style={{borderLeft: `6px solid ${coul}`, paddingLeft: 18}}>
          <div style={{fontSize: 30, color: '#8FA3B8'}}>Source</div>
          <div style={{fontSize: 38, fontWeight: 700}}>{s.source.nom}{s.source.date ? ` · ${s.source.date}` : ''}</div>
        </div>)});
    } else if (s.gabarit === 'chiffre') {
      b.push({a: t(6), cote: 'g', contenu: (
        <div style={{textAlign: 'center', padding: '6px 20px'}}>
          <div style={{fontSize: 150, fontWeight: 800, lineHeight: 1, color: coul}}>{nombre(s)}</div>
          {s.suffixe ? <div style={{fontSize: 40, fontWeight: 700, marginTop: 8}}>{s.suffixe}</div> : null}
          {s.legende ? <div style={{fontSize: 34, color: '#B7C4D3', marginTop: 6}}>{s.legende}</div> : null}
        </div>)});
    } else if (s.gabarit === 'pointsCles') {
      b.push({a: t(4), cote: 'd', contenu: <span>{s.titre} ?</span>});
      const pts: string[] = s.points ?? [];
      pts.forEach((p, k) => b.push({a: t(22 + k * Math.max(14, Math.min(40, (dur - 40) / pts.length))), cote: 'g', contenu: <span><span style={{color: coul, fontWeight: 800}}>✓</span> {p}</span>}));
    } else if (s.gabarit === 'citation') {
      b.push({a: t(6), cote: 'g', large: true, contenu: <div><i>« {s.texte} »</i><div style={{marginTop: 10, color: coul, fontWeight: 700}}>— {s.auteur}</div></div>});
    } else if (s.gabarit === 'fin') {
      b.push({a: t(4), cote: 'g', large: true, contenu: <span style={{fontWeight: 800}}>{s.titre}</span>});
      b.push({a: t(Math.min(50, dur * 0.4)), cote: 'g', contenu: (
        <div style={{textAlign: 'center', background: coul, color: '#0B1220', borderRadius: 20, padding: '14px 30px', fontWeight: 800}}>S'abonner à {c.nom}</div>)});
      b.push({a: t(Math.min(80, dur * 0.65)), cote: 'd', contenu: <span>Abonné ✅</span>});
    } else if (s.voix) {
      b.push({a: t(6), cote: 'g', contenu: <span>{s.titre ?? s.voix}</span>});
    }
  });
  return b.sort((x, y) => x.a - y.a);
};

const Discussion: React.FC<{c: Contexte}> = ({c}) => {
  const f = useCurrentFrame();
  const bulles = bullesDe(c);
  const visibles = bulles.filter((x) => x.a <= f).slice(-14);
  const prochaine = bulles.find((x) => x.a > f);
  const ecrit = prochaine && prochaine.cote === 'g' && prochaine.a - f <= 16;
  const coul = c.couleurs[Math.max(0, c.debuts.filter((d) => d <= f).length - 1)];
  return (
    <AbsoluteFill style={{background: '#0E1621', fontFamily: INTER}}>
      {/* motif discret du fond de conversation */}
      <AbsoluteFill style={{opacity: 0.06, backgroundImage: 'radial-gradient(circle at 20px 20px, #fff 3px, transparent 4px)', backgroundSize: '80px 80px'}} />
      {/* en-tête */}
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 250, background: '#17212B', display: 'flex', alignItems: 'flex-end', padding: '0 40px 30px', gap: 26}}>
        <div style={{width: 96, height: 96, borderRadius: 48, background: coul, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 800, fontSize: 40, color: '#0B1220'}}>60</div>
        <div>
          <div style={{fontSize: 44, fontWeight: 800, color: '#fff'}}>{c.nom}</div>
          <div style={{fontSize: 32, color: ecrit ? coul : '#8FA3B8'}}>{ecrit ? 'écrit…' : 'en ligne'}</div>
        </div>
      </div>
      {/* messages, ancrés en bas : les nouveaux poussent les anciens vers le haut */}
      <div style={{position: 'absolute', top: 270, bottom: 400, left: 34, right: 34, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden'}}>
        {visibles.map((x) => {
          const e = ress(f, x.a, 170);
          const droite = x.cote === 'd';
          return (
            <div key={`${x.a}-${x.cote}`} style={{maxHeight: e * 700, overflow: 'visible', display: 'flex', justifyContent: droite ? 'flex-end' : 'flex-start', marginTop: 18 * e}}>
              <div style={{maxWidth: x.large ? 920 : 800, padding: '22px 30px', borderRadius: 34, fontSize: 44, lineHeight: 1.25, color: droite ? '#0B1220' : '#fff',
                background: droite ? coul : '#1F2C3A', borderBottomRightRadius: droite ? 8 : 34, borderBottomLeftRadius: droite ? 34 : 8,
                transform: `scale(${0.6 + 0.4 * e})`, transformOrigin: droite ? 'right bottom' : 'left bottom', opacity: e}}>
                {x.contenu}
              </div>
            </div>
          );
        })}
        {ecrit ? (
          <div style={{display: 'flex', marginTop: 18}}>
            <div style={{padding: '24px 30px', borderRadius: 34, borderBottomLeftRadius: 8, background: '#1F2C3A', display: 'flex', gap: 12}}>
              {[0, 1, 2].map((k) => <div key={k} style={{width: 18, height: 18, borderRadius: 9, background: '#8FA3B8', opacity: 0.4 + 0.6 * Math.abs(Math.sin((f + k * 5) / 6))}} />)}
            </div>
          </div>
        ) : null}
      </div>
      {c.main ? <MainQuiEcrit cibles={bullesDe(c).map((x) => ({a: x.a - 2, x: x.cote === 'g' ? 110 : 480, y: 1400, w: 480}))} /> : null}
      {/* barre de saisie */}
      <div style={{position: 'absolute', top: 1440, left: 34, right: 34, height: 100, borderRadius: 50, background: '#17212B', display: 'flex', alignItems: 'center',
        padding: '0 36px', fontSize: 36, color: '#5E7186'}}>Écris un message…</div>
    </AbsoluteFill>
  );
};

// ====================================================================================
// 2. NOTIFICATIONS : écran verrouillé
// ====================================================================================
const HEURES: Record<string, string> = {matin: '07:30', midi: '12:30', soir: '19:00'};
type Notif = {a: number; titre: string; texte?: string; icone?: string; grand?: React.ReactNode};
const notifsDe = (s: S, dur: number, piste: Piste | null, nom: string, n: number): Notif[] => {
  if (s.gabarit === 'titreChoc') return [{a: 4, titre: s.surtitre ?? nom, texte: (s.lignes ?? []).join(' ')}];
  if (s.gabarit === 'titreInfo') {
    const e = etapesDe(s), m = moments(e.length, dur, piste);
    return [{a: 4, titre: `${etiquetteInfo(s, n) ? etiquetteInfo(s, n) + ' · ' : ''}${s.titre}`, texte: s.source ? `Source : ${s.source.nom}` : undefined},
      ...e.map((et, k) => ({a: Math.max(16, m[k]) + 6, titre: et.texte, icone: et.icone}))];
  }
  if (s.gabarit === 'chiffre') return [{a: 4, titre: s.legende ?? '', grand: <>{nombre(s)}<span style={{fontSize: 54, marginLeft: 14}}>{s.suffixe ?? ''}</span></>}];
  if (s.gabarit === 'pointsCles') {
    const pts: string[] = s.points ?? [];
    return [{a: 4, titre: s.titre}, ...pts.map((p, k) => ({a: 20 + k * Math.max(14, Math.min(40, (dur - 40) / pts.length)), titre: `✓ ${p}`}))];
  }
  if (s.gabarit === 'fin') return [{a: 4, titre: s.titre, texte: 'Réponds en commentaire'}, {a: Math.min(40, dur * 0.4), titre: `Abonne-toi à ${nom}`, texte: 'Une vidéo matin et soir'}];
  return [{a: 4, titre: s.titre ?? s.texte ?? '', texte: s.voix}];
};
const Notifications: React.FC<{c: Contexte}> = ({c}) => {
  const f = useCurrentFrame();
  const n = nbInfos(c);
  const coul = c.couleurs[Math.max(0, c.debuts.filter((d) => d <= f).length - 1)];
  return (
    <AbsoluteFill style={{fontFamily: INTER}}>
      {/* fond d'écran : taches de couleur floues qui bougent doucement */}
      <AbsoluteFill style={{background: '#0B0F1E'}} />
      {[0, 1, 2].map((k) => (
        <div key={k} style={{position: 'absolute', width: 900, height: 900, borderRadius: 450, background: [coul, '#6D28D9', '#0EA5E9'][k], opacity: 0.55, filter: 'blur(120px)',
          left: [-300, 400, -100][k] + 80 * Math.sin(f / 70 + k), top: [-100, 500, 1200][k] + 80 * Math.cos(f / 80 + k)}} />
      ))}
      {/* heure et date */}
      <div style={{position: 'absolute', top: 170, left: 0, right: 0, textAlign: 'center', color: '#fff'}}>
        <div style={{fontSize: 40, fontWeight: 600, opacity: 0.85}}>{c.dateLongue}</div>
        <div style={{fontSize: 230, fontWeight: 700, lineHeight: 1, letterSpacing: -6}}>{HEURES[c.edition ?? 'matin'] ?? '07:30'}</div>
      </div>
      <ParScene c={c} rendu={(s, i, dur) => <PileNotifs notifs={notifsDe(s, dur, c.pistes[i], c.nom, n)} couleur={c.couleurs[i]} nom={c.nom} />}
        sortie={(fr, d) => ({opacity: interpolate(fr, [d - TRANSITION, d], [1, 0], clamp), transform: `translateY(${interpolate(fr, [d - TRANSITION, d], [0, -120], clamp)}px)`})} />
      <SousTitresScenes c={c} haut={1250} />
      {c.main ? <MainQuiEcrit cibles={c.scenes.flatMap((s, i) => notifsDe(s as S, c.durees[i], c.pistes[i], c.nom, n).map((x) => ({a: c.debuts[i] + x.a, x: 100, y: 690, w: 620})))} /> : null}
    </AbsoluteFill>
  );
};
const PileNotifs: React.FC<{notifs: Notif[]; couleur: string; nom: string}> = ({notifs, couleur, nom}) => {
  const f = useCurrentFrame();
  const arrivees = notifs.filter((x) => x.a <= f);
  const dernieres = arrivees.slice(-3).reverse(); // la plus récente en haut
  const cachees = arrivees.length - dernieres.length;
  const vibre = arrivees.length && f - arrivees[arrivees.length - 1].a < 8 ? Math.sin(f * 3) * 6 : 0;
  return (
    <div style={{position: 'absolute', top: 560, left: 50, right: 50, transform: `translateX(${vibre}px)`}}>
      <div style={{position: 'absolute', top: -56, left: 0, right: 0, textAlign: 'center', fontSize: 30, color: 'rgba(255,255,255,0.8)', fontWeight: 600,
        opacity: cachees > 0 ? 1 : 0}}>{cachees + dernieres.length} notifications</div>
      {dernieres.map((x, k) => {
        const e = ress(f, x.a, 160);
        return (
          <div key={x.a} style={{marginBottom: 22, padding: '26px 30px', borderRadius: 42, background: 'rgba(245,246,250,0.86)', boxShadow: '0 20px 50px rgba(0,0,0,0.3)',
            transform: `translateY(${(1 - e) * -80}px) scale(${(0.9 + 0.1 * e) * (1 - k * 0.02)})`, opacity: e * (1 - k * 0.12)}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 16, marginBottom: 10}}>
              <div style={{width: 52, height: 52, borderRadius: 14, background: couleur, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800,
                fontSize: 24, color: '#0B1220'}}>60</div>
              <span style={{fontSize: 30, fontWeight: 700, color: '#3B3F4C', letterSpacing: 1}}>{nom.toUpperCase()}</span>
              <span style={{marginLeft: 'auto', fontSize: 28, color: '#6B7080'}}>{k === 0 ? 'maintenant' : `il y a ${k * 5} s`}</span>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
              <div style={{flex: 1}}>
                {x.grand ? <div style={{fontSize: 140, fontWeight: 800, lineHeight: 1, color: '#0B1220'}}>{x.grand}</div> : null}
                <div style={{fontSize: 40, fontWeight: 700, lineHeight: 1.2, color: '#111'}}>{x.titre}</div>
                {x.texte ? <div style={{fontSize: 34, lineHeight: 1.25, color: '#3B3F4C', marginTop: 6}}>{x.texte}</div> : null}
              </div>
              {x.icone ? <div style={{flexShrink: 0, width: 110, height: 110, borderRadius: 24, background: `${couleur}30`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                <Dessin nom={x.icone} taille={70} progres={interpolate(f, [x.a, x.a + 16], [0, 1], clamp)} couleur="#111" epaisseur={1.8} />
              </div> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ====================================================================================
// 3. UNE DE MAGAZINE : chaque scène est une couverture, la page tourne entre deux
// ====================================================================================
const Une: React.FC<{c: Contexte}> = ({c}) => {
  const n = nbInfos(c);
  return (
    <AbsoluteFill style={{background: '#111'}}>
      <ParScene c={c} rendu={(s, i, dur) => <Couverture s={s} i={i} dur={dur} c={c} n={n} />}
        sortie={(fr, d) => {
          const p = interpolate(fr, [d - TRANSITION - 4, d], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
          return {transform: `perspective(2400px) rotateY(${-p * 100}deg)`, transformOrigin: '0% 50%', opacity: 1 - p * 0.3};
        }} />
      <SousTitresScenes c={c} haut={1300} />
      {c.main ? <MainQuiEcrit cibles={c.scenes.flatMap((sc, i) => {
        const s = sc as S;
        const e = s.gabarit === 'titreInfo' ? etapesDe(s) : s.gabarit === 'pointsCles' ? s.points ?? [] : [];
        const m = moments(e.length, c.durees[i], c.pistes[i]);
        return [{a: c.debuts[i] + 6, x: 70, y: 1180, w: 700, d: 24},
          ...e.slice(0, 4).map((_: unknown, k: number) => ({a: c.debuts[i] + Math.max(10, m[k]) + 4, x: 80, y: 690 + k * 70, w: 380}))];
      })} /> : null}
    </AbsoluteFill>
  );
};
const Couverture: React.FC<{s: S; i: number; dur: number; c: Contexte; n: number}> = ({s, i, dur, c, n}) => {
  const f = useCurrentFrame();
  const coul = c.couleurs[i];
  const mast = ress(f, 0, 120);
  const fond = `linear-gradient(170deg, ${coul} 0%, #0B0B12 78%)`;
  const titreUne = s.gabarit === 'titreChoc' ? (s.lignes ?? []).join(' ') : s.gabarit === 'chiffre' ? s.legende ?? '' : s.titre ?? '';
  const e = s.gabarit === 'titreInfo' ? etapesDe(s) : s.gabarit === 'pointsCles' ? (s.points ?? []).map((p: string) => ({icone: 'check', texte: p})) : [];
  const m = moments(e.length, dur, c.pistes[i]);
  const icone = s.gabarit === 'titreInfo' ? e[0]?.icone : s.gabarit === 'fin' ? 'bell' : s.gabarit === 'pointsCles' ? 'checklist' : 'sparkles';
  return (
    <AbsoluteFill style={{background: fond, overflow: 'hidden'}}>
      {/* titre du magazine */}
      <div style={{position: 'absolute', top: 120, left: 50, right: 50, fontFamily: SERIF, fontWeight: 900, fontSize: 168, lineHeight: 0.9, color: '#fff', letterSpacing: -4,
        transform: `translateY(${(1 - mast) * -60}px)`, opacity: mast}}>{c.nom.toUpperCase()}</div>
      <div style={{position: 'absolute', top: 290, left: 56, right: 56, display: 'flex', justifyContent: 'space-between', fontFamily: INTER, fontWeight: 700, fontSize: 28,
        letterSpacing: 3, color: 'rgba(255,255,255,0.85)', borderTop: '3px solid rgba(255,255,255,0.8)', paddingTop: 12}}>
        <span>{c.dateLongue.toUpperCase()}</span><span>{s.afrique ? 'SPÉCIAL AFRIQUE' : etiquetteInfo(s, n) || 'ÉDITION'}</span>
      </div>
      {/* grande image : un dessin géant, ou le chiffre */}
      <div style={{position: 'absolute', top: 360, right: -60, width: 760, height: 620, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.95}}>
        {s.gabarit === 'chiffre' ? (
          <div style={{fontFamily: SERIF, fontWeight: 900, fontSize: 330, color: '#fff', lineHeight: 1, transform: `scale(${ress(f, 4, 90)})`}}>{nombre(s)}</div>
        ) : <Dessin nom={icone ?? 'sparkles'} taille={560} progres={interpolate(f, [2, 34], [0, 1], clamp)} couleur="rgba(255,255,255,0.92)" epaisseur={0.9} />}
      </div>
      {/* pastille ronde */}
      <div style={{position: 'absolute', top: 380, left: 60, width: 210, height: 210, borderRadius: 105, background: '#FACC15', display: 'flex', alignItems: 'center',
        justifyContent: 'center', textAlign: 'center', fontFamily: INTER, fontWeight: 900, fontSize: s.gabarit === 'chiffre' ? 34 : 40, lineHeight: 1.05, color: '#111',
        transform: `rotate(-12deg) scale(${ress(f, 10, 180)})`}}>
        {s.gabarit === 'chiffre' ? (s.suffixe ?? 'CHIFFRE').toUpperCase().slice(0, 22) : s.gabarit === 'fin' ? 'À TOI !' : s.gabarit === 'titreChoc' ? 'NOUVEAU' : 'EXCLU'}
      </div>
      {/* lignes de couverture (les étapes) */}
      <div style={{position: 'absolute', top: 640, left: 60, width: 480}}>
        {e.slice(0, 4).map((et: Etape, k: number) => {
          const a = ress(f, Math.max(10, m[k]) + 4, 150);
          return <div key={k} style={{fontFamily: INTER, fontWeight: 800, fontSize: 38, lineHeight: 1.1, color: '#fff', marginBottom: 22, opacity: a,
            transform: `translateX(${(1 - a) * -60}px)`, borderLeft: '8px solid #FACC15', paddingLeft: 16}}>{et.texte}</div>;
        })}
      </div>
      {/* gros titre */}
      <div style={{position: 'absolute', bottom: 650, left: 56, right: 220, fontFamily: SERIF, fontWeight: 900, fontSize: titreUne.length > 55 ? 76 : 92, lineHeight: 1,
        color: '#fff', textShadow: '0 6px 30px rgba(0,0,0,0.5)', opacity: ress(f, 6, 110)}}>
        {s.gabarit === 'fin' ? s.titre : titreUne}
      </div>
      {s.source ? <div style={{position: 'absolute', bottom: 610, left: 58, fontFamily: INTER, fontSize: 26, color: 'rgba(255,255,255,0.7)'}}>Source : {s.source.nom}</div> : null}
      {/* code-barres */}
      <div style={{position: 'absolute', bottom: 660, right: 60, width: 130, height: 80, background: '#fff', padding: 8, display: 'flex', gap: 3}}>
        {Array.from({length: 22}, (_, k) => <div key={k} style={{flex: random(`cb${k}`) > 0.5 ? 2 : 1, background: '#111'}} />)}
      </div>
    </AbsoluteFill>
  );
};

// ====================================================================================
// 4. MUR D'ENQUÊTE : liège, fiche tapée à la machine, photos punaisées, fil rouge
// ====================================================================================
const POS_ENQUETE = [{x: 270, y: 770, r: -6}, {x: 790, y: 820, r: 5}, {x: 300, y: 1110, r: 4}, {x: 800, y: 1140, r: -5}];
const Liege: React.FC = () => (
  <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 40%, #C79A68, #9C6E42 80%)'}}>
    <svg width={1080} height={1920} style={{position: 'absolute'}}>
      {Array.from({length: 900}, (_, k) => <circle key={k} cx={random(`lx${k}`) * 1080} cy={random(`ly${k}`) * 1920} r={1 + random(`lr${k}`) * 3}
        fill={random(`lc${k}`) > 0.5 ? '#7A512C' : '#E0B98A'} opacity={0.35} />)}
    </svg>
    <AbsoluteFill style={{boxShadow: 'inset 0 0 0 26px #5B3A1E, inset 0 0 120px rgba(0,0,0,0.45)'}} />
  </AbsoluteFill>
);
const Punaise: React.FC<{x: number; y: number}> = ({x, y}) => (
  <div style={{position: 'absolute', left: x - 16, top: y - 16, width: 32, height: 32, borderRadius: 16, background: 'radial-gradient(circle at 35% 35%, #ff8a8a, #C81E1E 60%, #7a0f0f)',
    boxShadow: '3px 5px 6px rgba(0,0,0,0.4)'}} />
);
const Enquete: React.FC<{c: Contexte}> = ({c}) => (
  <AbsoluteFill>
    <Liege />
    <ParScene c={c} rendu={(s, i, dur) => <MurScene s={s} i={i} dur={dur} c={c} />} />
    <SousTitresScenes c={c} haut={1360} />
    {c.main ? <MainQuiEcrit cibles={c.scenes.flatMap((sc, i) => {
      const s = sc as S;
      const titre = s.gabarit === 'titreChoc' ? (s.lignes ?? []).join(' ') : s.gabarit === 'chiffre' ? s.legende ?? '' : s.titre ?? '';
      const e = s.gabarit === 'titreInfo' ? etapesDe(s).slice(0, 4) : s.gabarit === 'pointsCles' ? (s.points ?? []).slice(0, 4) : [];
      const m = moments(e.length, c.durees[i], c.pistes[i]).map((x, k) => Math.max(x, 18 + k * 14));
      return [{a: c.debuts[i] + 4, x: 150, y: 400, w: 740, d: Math.max(16, Math.round(titre.length * 0.7))},
        ...e.map((_: unknown, k: number) => ({a: c.debuts[i] + m[k], x: POS_ENQUETE[k].x - 110, y: POS_ENQUETE[k].y + 150, w: 220}))];
    })} /> : null}
  </AbsoluteFill>
);
const MurScene: React.FC<{s: S; i: number; dur: number; c: Contexte}> = ({s, i, dur, c}) => {
  const f = useCurrentFrame();
  const coul = c.couleurs[i];
  const fiche = ress(f, 0, 130);
  const titre = s.gabarit === 'titreChoc' ? (s.lignes ?? []).join(' ') : s.gabarit === 'chiffre' ? s.legende ?? '' : s.titre ?? '';
  const lettres = Math.round(interpolate(f, [4, 4 + titre.length * 0.7], [0, titre.length], clamp));
  const e: Etape[] = s.gabarit === 'titreInfo' ? etapesDe(s).slice(0, 4) : s.gabarit === 'pointsCles' ? (s.points ?? []).slice(0, 4).map((p: string) => ({icone: 'check', texte: p})) : s.gabarit === 'titreChoc' ? (s.etapes ?? []).slice(0, 2) : [];
  // ouverture avec photos (facultatif, « etapes » dans le script) : elles vont sous le tampon
  const pos = s.gabarit === 'titreChoc' ? POS_ENQUETE.slice(2) : POS_ENQUETE;
  const m = moments(e.length, dur, c.pistes[i]).map((x, k) => Math.max(x, 18 + k * 14));
  const pins = [{x: 540, y: 300}, ...pos.slice(0, e.length).map((p) => ({x: p.x, y: p.y - 150}))];
  return (
    <AbsoluteFill>
      {/* fil rouge, tendu d'une punaise à la suivante au rythme de la voix */}
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        {pins.slice(1).map((b, k) => {
          const a = pins[k];
          const p = interpolate(f, [m[k] - 8, m[k] + 4], [0, 1], clamp);
          const d = `M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + 70} ${b.x} ${b.y}`;
          return <path key={k} d={d} fill="none" stroke="#C81E1E" strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p}
            style={{filter: 'drop-shadow(2px 4px 3px rgba(0,0,0,0.35))'}} />;
        })}
      </svg>
      {/* fiche tapée à la machine */}
      <div style={{position: 'absolute', top: 290, left: 90, right: 90, minHeight: 200, background: '#FBF8EF', padding: '40px 40px 30px', transform: `rotate(-1.5deg) scale(${fiche})`,
        boxShadow: '6px 12px 24px rgba(0,0,0,0.35)', backgroundImage: 'linear-gradient(rgba(37,99,235,0.15) 2px, transparent 2px)', backgroundSize: '100% 54px'}}>
        <div style={{fontFamily: MONO, fontWeight: 700, fontSize: 28, color: coul, letterSpacing: 3, marginBottom: 10}}>
          {s.gabarit === 'fin' ? 'AFFAIRE À SUIVRE' : s.afrique ? 'DOSSIER AFRIQUE' : s.info ? `DOSSIER N°${s.info}` : 'DOSSIER'}
        </div>
        <div style={{fontFamily: MONO, fontWeight: 700, fontSize: titre.length > 50 ? 44 : 52, lineHeight: 1.2, color: '#1b1b1b'}}>{titre.slice(0, lettres)}</div>
      </div>
      <Punaise x={540} y={300} />
      {/* tampon */}
      {s.gabarit === 'titreChoc' || s.gabarit === 'fin' ? (
        <div style={{position: 'absolute', top: 640, left: 200, right: 200, textAlign: 'center', fontFamily: MONO, fontWeight: 700, fontSize: 90, color: '#C81E1E',
          border: '10px solid #C81E1E', padding: '10px 0', transform: `rotate(-8deg) scale(${2 - ress(f, 26, 200)})`, opacity: ress(f, 26, 200) * 0.85}}>
          {s.gabarit === 'fin' ? 'À TOI ?' : 'URGENT'}
        </div>
      ) : null}
      {/* chiffre : un post-it avec le nombre entouré */}
      {s.gabarit === 'chiffre' ? (
        <div style={{position: 'absolute', top: 680, left: 190, width: 700, height: 560, background: '#FDE047', transform: `rotate(3deg) scale(${ress(f, 8, 120)})`,
          boxShadow: '6px 14px 26px rgba(0,0,0,0.35)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{position: 'relative', fontFamily: MAIN, fontWeight: 700, fontSize: 230, lineHeight: 1, color: '#1b1b1b'}}>
            {nombre(s)}
            <svg width={560} height={300} style={{position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', overflow: 'visible'}}>
              <ellipse cx={280} cy={150} rx={270} ry={130} fill="none" stroke="#C81E1E" strokeWidth={9} pathLength={1} strokeDasharray={1}
                strokeDashoffset={1 - interpolate(f, [24, 44], [0, 1], clamp)} transform="rotate(-4 280 150)" />
            </svg>
          </div>
          <div style={{fontFamily: MAIN, fontWeight: 700, fontSize: 60, color: '#1b1b1b', textAlign: 'center', padding: '0 30px'}}>{s.suffixe ?? ''}</div>
        </div>
      ) : null}
      {/* photos punaisées (une par étape) */}
      {e.map((et, k) => {
        const p = pos[k];
        const a = ress(f, m[k], 150);
        const postit = s.gabarit === 'pointsCles';
        return (
          <div key={k} style={{position: 'absolute', left: p.x - 170, top: p.y - 170, width: 340, opacity: a, transform: `rotate(${p.r}deg) scale(${1.4 - 0.4 * a})`}}>
            <div style={{background: postit ? ['#FDE047', '#86EFAC', '#93C5FD', '#F9A8D4'][k] : '#fff', padding: postit ? 26 : '18px 18px 14px', boxShadow: '6px 12px 22px rgba(0,0,0,0.35)'}}>
              {postit ? null : (
                <div style={{height: 220, background: 'linear-gradient(160deg, #E5E7EB, #CBD5E1)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                  <Dessin nom={et.icone} taille={150} progres={interpolate(f, [m[k], m[k] + 18], [0, 1], clamp)} couleur="#1f2937" epaisseur={1.6} />
                </div>
              )}
              <div style={{fontFamily: MAIN, fontWeight: 700, fontSize: postit ? 54 : 46, lineHeight: 1.05, color: '#1b1b1b', textAlign: 'center', marginTop: postit ? 0 : 10}}>{et.texte}</div>
            </div>
            <Punaise x={170} y={10} />
          </div>
        );
      })}
      {s.source ? (
        <div style={{position: 'absolute', top: 1290, right: 70, background: '#FBF8EF', padding: '10px 20px', transform: 'rotate(2deg)', fontFamily: MONO, fontSize: 26,
          color: '#1b1b1b', boxShadow: '3px 6px 12px rgba(0,0,0,0.3)', opacity: ress(f, 20, 120)}}>Source : {s.source.nom}</div>
      ) : null}
    </AbsoluteFill>
  );
};

// ====================================================================================
// 5. PLATEAU TÉLÉ : présentateur, écran géant, bandeau titre, sous-titres sur le bureau
// ====================================================================================
const Plateau: React.FC<{c: Contexte}> = ({c}) => {
  const f = useCurrentFrame();
  const k = Math.max(0, c.debuts.filter((d) => d <= f).length - 1);
  const coul = c.couleurs[k];
  const parle = !!c.pistes[k];
  return (
    <AbsoluteFill style={{fontFamily: INTER, background: 'linear-gradient(180deg, #050B24 0%, #0B1B4D 55%, #081236 100%)'}}>
      {/* lumières du studio */}
      {[0, 1, 2, 3, 4].map((j) => <div key={j} style={{position: 'absolute', top: 960, left: 60 + j * 220, width: 120, height: 340, background: `linear-gradient(180deg, ${coul}55, transparent)`,
        opacity: 0.5 + 0.2 * Math.sin(f / 20 + j), filter: 'blur(8px)'}} />)}
      {/* écran géant */}
      <div style={{position: 'absolute', top: 230, left: 50, right: 50, height: 620, borderRadius: 24, background: '#020617', border: `6px solid ${coul}`,
        boxShadow: `0 0 60px ${coul}66`, overflow: 'hidden'}}>
        <ParScene c={c} rendu={(s, i, dur) => <Ecran s={s} i={i} dur={dur} c={c} />} />
      </div>
      {/* présentateur derrière le bureau */}
      <div style={{position: 'absolute', left: 250, top: 830}}>
        <Personnage profil={c.profil} pose={k % 2 ? 'pointe' : 'salut'} parle={parle} taille={820} miroir />
      </div>
      {/* bureau */}
      <div style={{position: 'absolute', left: -40, right: -40, top: 1330, height: 600, background: 'linear-gradient(180deg, #13245E, #070F2E)',
        clipPath: 'polygon(4% 0, 96% 0, 100% 100%, 0 100%)'}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 1330, height: 12, background: coul}} />
      {/* bandeau du titre */}
      <ParScene c={c} rendu={(s) => <BandeauPlateau s={s} c={c} couleur={coul} />} />
      <SousTitresScenes c={c} haut={1350} />
      {c.main ? <MainQuiEcrit cibles={c.scenes.flatMap((sc, i) => {
        const s = sc as S;
        const n = s.gabarit === 'titreInfo' ? etapesDe(s).length : s.gabarit === 'pointsCles' ? (s.points ?? []).length : s.gabarit === 'fin' ? 3 : 1;
        return moments(n, c.durees[i], c.pistes[i]).map((x) => ({a: c.debuts[i] + x, x: 400, y: 560, w: 280, d: 20}));
      })} /> : null}
    </AbsoluteFill>
  );
};
const BandeauPlateau: React.FC<{s: S; c: Contexte; couleur: string}> = ({s, c, couleur}) => {
  const f = useCurrentFrame();
  const e = ress(f, 4, 130);
  const texte = s.gabarit === 'titreChoc' ? s.surtitre ?? (s.lignes ?? []).join(' ') : s.gabarit === 'chiffre' ? s.legende ?? '' : s.titre ?? '';
  if (!texte) return null;
  return (
    <div style={{position: 'absolute', top: 870, left: 40, right: 40, display: 'flex', transform: `translateX(${(1 - e) * -1100}px)`}}>
      <div style={{background: couleur, color: '#fff', fontWeight: 900, fontSize: 30, padding: '0 20px', display: 'flex', alignItems: 'center', letterSpacing: 2}}>
        {s.info ? `INFO ${s.info}` : 'DIRECT'}
      </div>
      <div style={{flex: 1, background: '#fff', color: '#06123A', fontWeight: 800, fontSize: texte.length > 55 ? 36 : 42, lineHeight: 1.15, padding: '14px 22px'}}>{texte}</div>
    </div>
  );
};
const Ecran: React.FC<{s: S; i: number; dur: number; c: Contexte}> = ({s, i, dur, c}) => {
  const f = useCurrentFrame();
  const coul = c.couleurs[i];
  if (s.gabarit === 'chiffre') {
    return (
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', color: '#fff', textAlign: 'center'}}>
        <div style={{fontSize: 260, fontWeight: 900, lineHeight: 1, color: coul, transform: `scale(${ress(f, 4, 110)})`}}>{nombre(s)}</div>
        <div style={{fontSize: 52, fontWeight: 800, marginTop: 10}}>{s.suffixe ?? ''}</div>
      </AbsoluteFill>
    );
  }
  const e: Etape[] = s.gabarit === 'titreInfo' ? etapesDe(s) : s.gabarit === 'pointsCles' ? (s.points ?? []).map((p: string) => ({icone: 'check', texte: p}))
    : s.gabarit === 'fin' ? [{icone: 'thumb-up', texte: 'Like'}, {icone: 'messages', texte: 'Ton avis'}, {icone: 'bell', texte: 'Abonne-toi'}]
    : [{icone: 'broadcast', texte: s.surtitre ?? c.nom}];
  const m = moments(e.length, dur, c.pistes[i]);
  let k = 0;
  m.forEach((x, j) => { if (f >= x) k = j; });
  const d = m[k] ?? 0;
  const a = ress(f, d, 150);
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', color: '#fff'}}>
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 45%, ${coul}44, transparent 70%)`}} />
      <div style={{transform: `scale(${0.7 + 0.3 * a})`, opacity: a, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <Dessin nom={e[k]?.icone ?? 'broadcast'} taille={300} progres={interpolate(f, [d, d + 18], [0, 1], clamp)} couleur="#fff" epaisseur={1.3} />
        <div style={{fontSize: 56, fontWeight: 800, marginTop: 20, textAlign: 'center', padding: '0 40px'}}>{e[k]?.texte}</div>
      </div>
      <div style={{position: 'absolute', bottom: 20, right: 30, display: 'flex', gap: 10}}>
        {e.map((_, j) => <div key={j} style={{width: 18, height: 18, borderRadius: 9, background: j <= k ? coul : 'rgba(255,255,255,0.25)'}} />)}
      </div>
      {s.source ? <div style={{position: 'absolute', bottom: 18, left: 30, fontSize: 26, color: 'rgba(255,255,255,0.7)'}}>Source : {s.source.nom}</div> : null}
    </AbsoluteFill>
  );
};

// ====================================================================================
// 6. PILE DE CARTES : la carte du dessus part en glissant et révèle la suivante
// ====================================================================================
type Carte = {haut?: string; titre: string; icone?: string; grand?: string; bas?: string};
const cartesDe = (s: S, n: number, nom: string): Carte[] => {
  if (s.gabarit === 'titreChoc') return [{haut: s.surtitre ?? nom, titre: (s.lignes ?? []).join(' '), icone: 'sparkles'}];
  if (s.gabarit === 'titreInfo') {
    const e = etapesDe(s);
    return [{haut: `${s.afrique ? 'AFRIQUE · ' : ''}${etiquetteInfo(s, n) || 'INFO'}`, titre: s.titre, icone: e[0]?.icone, bas: s.source ? `Source : ${s.source.nom}` : undefined},
      ...e.map((et, k) => ({haut: `${k + 1}/${e.length}`, titre: et.texte, icone: et.icone}))];
  }
  if (s.gabarit === 'chiffre') return [{haut: 'LE CHIFFRE', grand: nombre(s), titre: [s.suffixe, s.legende].filter(Boolean).join(' · ')}];
  if (s.gabarit === 'pointsCles') return [{haut: 'POUR TOI', titre: s.titre, icone: 'user'}, ...(s.points ?? []).map((p: string, k: number) => ({haut: `${k + 1}/${s.points.length}`, titre: p, icone: 'check'}))];
  if (s.gabarit === 'fin') return [{haut: 'À TOI', titre: s.titre, icone: 'messages'}, {haut: nom, titre: 'Abonne-toi pour la suite', icone: 'bell'}];
  return [{titre: s.titre ?? s.texte ?? ''}];
};
const Pile: React.FC<{c: Contexte}> = ({c}) => {
  const f = useCurrentFrame();
  const k = Math.max(0, c.debuts.filter((d) => d <= f).length - 1);
  const coul = c.couleurs[k];
  const n = nbInfos(c);
  return (
    <AbsoluteFill style={{fontFamily: INTER, background: `linear-gradient(160deg, ${coul}, #0F172A 85%)`}}>
      <div style={{position: 'absolute', top: 120, left: 60, right: 60, display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff'}}>
        <span style={{fontWeight: 800, fontSize: 44}}>{c.nom}</span>
        <span style={{fontWeight: 600, fontSize: 32, opacity: 0.8}}>{c.dateLongue}</span>
      </div>
      <ParScene c={c} rendu={(s, i, dur) => <PileScene cartes={cartesDe(s, n, c.nom)} dur={dur} piste={c.pistes[i]} couleur={c.couleurs[i]} />} sortie={() => ({})} />
      <SousTitresScenes c={c} haut={1260} />
      {c.main ? <MainQuiEcrit cibles={c.scenes.flatMap((sc, i) => {
        const nb = cartesDe(sc as S, n, c.nom).length;
        const t = nb > 1 ? [0, ...moments(nb - 1, c.durees[i], c.pistes[i]).map((x, k) => Math.max(x + 4, 20 + k * 16))] : [0];
        return t.map((x) => ({a: c.debuts[i] + x + 4, x: 260, y: 820, w: 560, d: 20}));
      })} /> : null}
    </AbsoluteFill>
  );
};
const PileScene: React.FC<{cartes: Carte[]; dur: number; piste: Piste | null; couleur: string}> = ({cartes, dur, piste, couleur}) => {
  const f = useCurrentFrame();
  // moments où chaque carte (sauf la première) devient la carte du dessus ; à la fin, la dernière part aussi
  const t = cartes.length > 1 ? [0, ...moments(cartes.length - 1, dur, piste).map((x, k) => Math.max(x + 4, 20 + k * 16))] : [0];
  const departs = [...t.slice(1), dur - TRANSITION - 2];
  return (
    <AbsoluteFill>
      {cartes.map((ca, k) => k).reverse().map((k) => {
        const ca = cartes[k];
        const part = interpolate(f, [departs[k] - 6, departs[k] + 6], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
        if (part >= 1) return null;
        const dessus = cartes.findIndex((_, j) => f < departs[j] + 6);
        const rang = Math.max(0, k - Math.max(0, dessus));
        const entree = ress(f, k === 0 ? 0 : -100, 120);
        const sens = k % 2 ? 1 : -1;
        const y = 300 + rang * 34;
        return (
          <div key={k} style={{position: 'absolute', top: y, left: 70, right: 70, height: 860, borderRadius: 56, background: '#fff', boxShadow: '0 30px 70px rgba(0,0,0,0.35)',
            transform: `translateX(${part * sens * 1300}px) rotate(${part * sens * 22 + (rang ? (k % 2 ? 2 : -2) : 0)}deg) scale(${(1 - rang * 0.05) * (0.85 + 0.15 * entree)})`,
            opacity: rang > 2 ? 0 : 1, padding: 60, display: 'flex', flexDirection: 'column', justifyContent: 'space-between'}}>
            <div style={{fontWeight: 800, fontSize: 32, letterSpacing: 3, color: couleur}}>{ca.haut}</div>
            <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
              {ca.grand ? <div style={{fontWeight: 900, fontSize: 220, lineHeight: 1, color: couleur}}>{ca.grand}</div>
                : ca.icone ? <div style={{width: 260, height: 260, borderRadius: 130, background: `${couleur}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 40}}>
                  <Dessin nom={ca.icone} taille={160} progres={rang === 0 ? interpolate(f, [t[k], t[k] + 16], [0, 1], clamp) : 1} couleur={couleur} epaisseur={1.6} /></div> : null}
              <div style={{fontWeight: 800, fontSize: ca.titre.length > 50 ? 56 : 66, lineHeight: 1.15, color: '#0F172A', marginTop: ca.grand ? 30 : 0}}>{ca.titre}</div>
            </div>
            <div style={{fontSize: 28, color: '#64748B', minHeight: 34}}>{ca.bas ?? ''}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ====================================================================================
export const FormatVideo: React.FC<{format: Format; c: Contexte}> = ({format, c}) => {
  if (format === 'discussion') return <Discussion c={c} />;
  if (format === 'notifications') return <Notifications c={c} />;
  if (format === 'une') return <Une c={c} />;
  if (format === 'enquete') return <Enquete c={c} />;
  if (format === 'plateau') return <Plateau c={c} />;
  if (format === 'pile') return <Pile c={c} />;
  return null;
};
