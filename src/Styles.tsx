// Habillages : la mise en page complète change d'une vidéo à l'autre (pas seulement les couleurs).
//   nuit     : le style d'origine (fond sombre, décor animé) ;
//   jt       : journal télé (logo en coin, bandeau du bas, texte défilant) ;
//   magazine : page de magazine claire, très gros titres, filets noirs ;
//   ecran    : écran d'ordinateur (fond noir, texte vert qui s'écrit, lignes de balayage) ;
//   carnet   : page de cahier, écriture à la main, surligneur ;
//   cartes   : chaque info sur une carte blanche qui glisse, comme des stories ;
//   tableau  : tableau blanc, une main dessine et écrit au feutre.
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/playfair-display/900.css';
import '@fontsource/caveat/700.css';
import React from 'react';
import {AbsoluteFill, Easing, interpolate, random, useCurrentFrame} from 'remotion';
import {ACCENTS, ACCENTS_EDITION, C, CORPS, progres, regler, ressort, STYLE, TITRE} from './theme';
import {TRANSITION} from './timing';

export const HABILLAGES = ['nuit', 'jt', 'magazine', 'ecran', 'carnet', 'cartes', 'tableau'] as const;
export type Habillage = (typeof HABILLAGES)[number];

export const MONO = '"JetBrains Mono", Consolas, monospace';
export const MAIN = '"Caveat", cursive';
export const SERIF = '"Playfair Display", Georgia, serif';
export const ENCRE = '#1b1f27';

// Couleurs et polices propres à chaque habillage (« nuit » garde l'ambiance du jour)
type Reglage = {nuit: string; nuit2: string; texte: string; doux: string; afrique: string; titre: string; corps: string; accents: string[]};
const REGLAGES: Partial<Record<Habillage, Reglage>> = {
  jt: {nuit: '#06123A', nuit2: '#0C2470', texte: '#FFFFFF', doux: '#AFC0EA', afrique: '#FFB020', titre: '"Montserrat", "Inter", sans-serif', corps: '"Inter", sans-serif',
    accents: ['#E11D48', '#E11D48', '#22D3EE', '#FACC15', '#4ADE80', '#F472B6']},
  magazine: {nuit: '#F4EFE6', nuit2: '#E9E1D2', texte: '#111111', doux: '#5B5346', afrique: '#C2410C', titre: SERIF, corps: '"Inter", sans-serif',
    accents: ['#D7263D', '#D7263D', '#1D4ED8', '#0F766E', '#B45309', '#7C3AED']},
  ecran: {nuit: '#020604', nuit2: '#06140C', texte: '#D9FFE6', doux: '#5FAF7E', afrique: '#FFB020', titre: MONO, corps: MONO,
    accents: ['#39FF88', '#39FF88', '#22D3EE', '#FACC15', '#FF5FA2', '#A78BFA']},
  carnet: {nuit: '#FBF7EC', nuit2: '#F1EAD6', texte: '#1E2A44', doux: '#6B6250', afrique: '#C2410C', titre: MAIN, corps: '"Inter", sans-serif',
    accents: ['#2563EB', '#2563EB', '#DC2626', '#059669', '#D97706', '#9333EA']},
  cartes: {nuit: '#FFFFFF', nuit2: '#F2F2F7', texte: '#111827', doux: '#6B7280', afrique: '#C2410C', titre: '"Poppins", "Inter", sans-serif', corps: '"Inter", sans-serif',
    accents: ['#7C3AED', '#7C3AED', '#E11D48', '#0891B2', '#EA580C', '#16A34A']},
  tableau: {nuit: '#FBFBF8', nuit2: '#EFEFEA', texte: ENCRE, doux: '#4B5563', afrique: '#C2410C', titre: MAIN, corps: '"Inter", sans-serif',
    accents: ['#E03131', '#E03131', '#1971C2', '#2F9E44', '#E8590C', '#9C36B5']},
};

export const CLAIRS: Habillage[] = ['magazine', 'carnet', 'cartes', 'tableau'];
export const estClair = () => CLAIRS.includes(STYLE.nom as Habillage);

// À appeler après appliquerAmbiance : remplace couleurs et polices si l'habillage n'est pas « nuit »
export const appliquerHabillage = (nom: string | undefined) => {
  const h = (HABILLAGES as readonly string[]).includes(nom ?? '') ? (nom as Habillage) : 'nuit';
  STYLE.nom = h;
  const r = REGLAGES[h];
  if (!r) { C.texte = '#F4F7FF'; regler({corps: '"Inter", sans-serif'}); return h; }
  Object.assign(C, {nuit: r.nuit, nuit2: r.nuit2, texte: r.texte, doux: r.doux, afrique: r.afrique});
  ACCENTS.splice(0, ACCENTS.length, ...r.accents.slice(0, 5));
  ACCENTS_EDITION.matin = ACCENTS;
  ACCENTS_EDITION.midi = [r.accents[0], r.accents[0]];
  ACCENTS_EDITION.soir = r.accents;
  regler({titre: r.titre, corps: r.corps});
  return h;
};

// Habillage d'une vidéo : un cran de plus à chaque vidéo (matin, midi, soir), donc jamais le même deux fois de suite
export const habillageDe = (date: string, edition?: string) => {
  const jour = Math.floor(new Date(`${date}T12:00:00Z`).getTime() / 86400000) || 0;
  const n = jour * 3 + ({matin: 0, midi: 1, soir: 2}[edition ?? 'matin'] ?? 0);
  return HABILLAGES[((n % HABILLAGES.length) + HABILLAGES.length) % HABILLAGES.length];
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// ====================================================================================
// FONDS
// ====================================================================================
export const FondHabillage: React.FC<{couleur: string; total: number}> = ({couleur, total}) => {
  const frame = useCurrentFrame();
  const h = STYLE.nom;
  if (h === 'jt') {
    // studio : dégradé bleu profond, faisceaux lumineux qui glissent, globe en fil de fer
    return (
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 30%, ${C.nuit2} 0%, ${C.nuit} 70%)`}}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{position: 'absolute', top: 260 + i * 330, left: -600 + ((frame * (2 + i) + i * 400) % 2200), width: 520, height: 8 + i * 4,
            background: 'linear-gradient(90deg, transparent, rgba(120,170,255,0.25), transparent)', transform: 'skewX(-30deg)'}} />
        ))}
        <svg width={1080} height={1920} style={{position: 'absolute', opacity: 0.12}}>
          <g transform={`translate(540 760) rotate(${frame * 0.15})`} fill="none" stroke="#9FC2FF" strokeWidth={2}>
            <circle r={430} />
            {[-1, -0.6, -0.2, 0.2, 0.6, 1].map((k, i) => <ellipse key={i} rx={430 * Math.abs(k) + 1} ry={430} />)}
            {[-300, -150, 0, 150, 300].map((y, i) => <line key={i} x1={-Math.sqrt(430 ** 2 - y * y)} x2={Math.sqrt(430 ** 2 - y * y)} y1={y} y2={y} />)}
          </g>
        </svg>
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 700, background: `linear-gradient(0deg, ${C.nuit}, transparent)`}} />
      </AbsoluteFill>
    );
  }
  if (h === 'magazine') {
    return (
      <AbsoluteFill style={{background: C.nuit}}>
        <div style={{position: 'absolute', left: 60, right: 60, top: 250, height: 4, background: C.texte}} />
        <div style={{position: 'absolute', left: 60, right: 60, top: 262, height: 1.5, background: C.texte}} />
        <div style={{position: 'absolute', left: 60, right: 60, top: 1555, height: 2, background: C.texte, opacity: 0.6}} />
        <div style={{position: 'absolute', right: -40, top: 980, fontFamily: SERIF, fontWeight: 900, fontSize: 620, lineHeight: 1, color: couleur, opacity: 0.08}}>&</div>
      </AbsoluteFill>
    );
  }
  if (h === 'ecran') {
    const lignes = Array.from({length: 26}, (_, i) => i);
    return (
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 45%, ${C.nuit2}, ${C.nuit} 75%)`}}>
        {/* colonnes de caractères qui défilent, très discrètes */}
        {lignes.map((i) => (
          <div key={i} style={{position: 'absolute', left: 20 + i * 41, top: ((frame * (3 + (i % 4)) + i * 157) % 2400) - 600, fontFamily: MONO, fontSize: 26, lineHeight: 1.2,
            color: couleur, opacity: 0.07, whiteSpace: 'pre'}}>
            {Array.from({length: 18}, (_, k) => (random(`c${i}-${k}`) > 0.5 ? '1' : '0')).join('\n')}
          </div>
        ))}
        <AbsoluteFill style={{backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.35) 0px, rgba(0,0,0,0.35) 2px, transparent 2px, transparent 5px)'}} />
        <AbsoluteFill style={{boxShadow: 'inset 0 0 260px rgba(0,0,0,0.9)'}} />
      </AbsoluteFill>
    );
  }
  if (h === 'carnet') {
    return (
      <AbsoluteFill style={{background: C.nuit, backgroundImage: 'linear-gradient(rgba(37,99,235,0.16) 2px, transparent 2px)', backgroundSize: '100% 64px',
        backgroundPosition: '0 30px'}}>
        <div style={{position: 'absolute', left: 120, top: 0, bottom: 0, width: 3, background: 'rgba(220,38,38,0.45)'}} />
        {[300, 960, 1620].map((y, i) => <div key={i} style={{position: 'absolute', left: 38, top: y, width: 44, height: 44, borderRadius: 22, background: '#E5DCC4',
          boxShadow: 'inset 0 4px 8px rgba(0,0,0,0.25)'}} />)}
      </AbsoluteFill>
    );
  }
  if (h === 'cartes') {
    const a = interpolate(frame, [0, total], [0, 60]);
    return (
      <AbsoluteFill style={{background: `linear-gradient(${150 + a}deg, ${couleur} 0%, #111827 120%)`}}>
        {[0, 1, 2].map((i) => <div key={i} style={{position: 'absolute', width: 700, height: 700, borderRadius: 350, background: 'rgba(255,255,255,0.08)',
          left: -200 + i * 420 + 60 * Math.sin(frame / 50 + i), top: [100, 1200, 650][i] + 60 * Math.cos(frame / 60 + i)}} />)}
      </AbsoluteFill>
    );
  }
  if (h === 'tableau') {
    return <AbsoluteFill style={{background: `radial-gradient(circle at 50% 40%, #FFFFFF, ${C.nuit} 60%, #ECECE6)`}} />;
  }
  return null;
};

// ====================================================================================
// CADRE DE SCÈNE (mouvement d'entrée et de sortie propre à chaque habillage)
// ====================================================================================
export const CadreScene: React.FC<{duree: number; index: number; children: React.ReactNode}> = ({duree, index, children}) => {
  const frame = useCurrentFrame();
  const h = STYLE.nom;
  const sortie = interpolate(frame, [duree - TRANSITION - 2, duree], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  const entree = interpolate(frame, [0, 14], [1, 0], {...clamp, easing: Easing.out(Easing.cubic)});
  if (h === 'cartes') {
    // une carte blanche qui arrive de la droite et part vers la gauche, légèrement inclinée
    return (
      <AbsoluteFill style={{transform: `translateX(${entree * 1000 - sortie * 1100}px) rotate(${entree * 6 - sortie * 6}deg)`}}>
        <div style={{position: 'absolute', left: 40, right: 40, top: 240, bottom: 330, borderRadius: 56, background: '#FFFFFF',
          boxShadow: '0 30px 80px rgba(0,0,0,0.35)'}} />
        {children}
      </AbsoluteFill>
    );
  }
  if (h === 'jt') {
    // volet : la scène glisse de droite à gauche
    return <AbsoluteFill style={{transform: `translateX(${entree * 1080 - sortie * 1080}px)`}}>{children}</AbsoluteFill>;
  }
  if (h === 'magazine') {
    // on tourne la page vers le haut
    return <AbsoluteFill style={{transform: `translateY(${entree * 500 - sortie * 700}px)`, opacity: 1 - sortie}}>{children}</AbsoluteFill>;
  }
  if (h === 'ecran') {
    // petit « bug » d'écran à l'arrivée et au départ
    const bug = frame < 8 || frame > duree - TRANSITION ? (random(`g${index}-${frame}`) - 0.5) * 60 : 0;
    const o = frame < 8 ? (frame % 2 ? 0.4 : 1) : 1 - sortie;
    return <AbsoluteFill style={{transform: `translateX(${bug}px)`, opacity: o, filter: bug ? 'hue-rotate(60deg)' : undefined}}>{children}</AbsoluteFill>;
  }
  if (h === 'carnet') {
    return (
      <AbsoluteFill style={{transform: `translateX(${-sortie * 1200}px) rotate(${-sortie * 8 + entree * 3}deg)`, opacity: 1 - entree * 0.9, transformOrigin: '0% 100%'}}>
        {children}
      </AbsoluteFill>
    );
  }
  // tableau : on efface le tableau (fondu), rien ne bouge
  return <AbsoluteFill style={{opacity: 1 - sortie}}>{children}</AbsoluteFill>;
};

// ====================================================================================
// BARRE DU HAUT
// ====================================================================================
export const BarreHabillage: React.FC<{nom: string; edition?: string; date: string; info?: number; nbInfos: number; couleur: string; avance: number;
  nbScenes: number; scene: number}> = ({nom, edition, date, info, nbInfos, couleur, avance, nbScenes, scene}) => {
  const frame = useCurrentFrame();
  const h = STYLE.nom;
  const e = ressort(frame, 0, 90);
  const etiquette = info ? (edition === 'midi' ? 'LE ZOOM' : edition === 'soir' ? `FLASH ${info}/${nbInfos}` : `INFO ${info}/${nbInfos}`) : date;

  if (h === 'jt') {
    return (
      <div style={{position: 'absolute', top: 110, left: 60, right: 60, display: 'flex', alignItems: 'stretch', justifyContent: 'space-between', opacity: e}}>
        <div style={{display: 'flex', alignItems: 'stretch', boxShadow: '0 10px 30px rgba(0,0,0,0.4)'}}>
          <div style={{background: couleur, padding: '14px 20px', fontFamily: TITRE, fontWeight: 800, fontSize: 40, color: '#fff'}}>60</div>
          <div style={{background: '#fff', padding: '14px 24px', fontFamily: TITRE, fontWeight: 800, fontSize: 40, color: C.nuit, letterSpacing: 1}}>{nom.toUpperCase()}</div>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 14, background: 'rgba(0,0,0,0.45)', padding: '10px 22px', borderRadius: 6}}>
          <div style={{width: 18, height: 18, borderRadius: 9, background: '#E11D48', opacity: Math.floor(frame / 15) % 2 ? 1 : 0.35}} />
          <span style={{fontFamily: CORPS, fontWeight: 800, fontSize: 32, color: '#fff', letterSpacing: 2}}>{etiquette.toUpperCase()}</span>
        </div>
      </div>
    );
  }
  if (h === 'magazine') {
    return (
      <div style={{position: 'absolute', top: 120, left: 60, right: 60, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', opacity: e}}>
        <span style={{fontFamily: SERIF, fontWeight: 900, fontSize: 76, color: C.texte, letterSpacing: -1}}>{nom}</span>
        <span style={{fontFamily: CORPS, fontWeight: 800, fontSize: 28, letterSpacing: 4, color: couleur}}>{etiquette.toUpperCase()}</span>
      </div>
    );
  }
  if (h === 'ecran') {
    const n = Math.min(nom.length, Math.floor(frame / 2));
    return (
      <div style={{position: 'absolute', top: 115, left: 60, right: 60, fontFamily: MONO, fontWeight: 700, fontSize: 34, color: couleur}}>
        <div style={{display: 'flex', justifyContent: 'space-between'}}>
          <span>{'> '}{nom.toLowerCase().replace(/\s+/g, '_').slice(0, n)}<span style={{opacity: Math.floor(frame / 10) % 2}}>█</span></span>
          <span style={{color: C.doux}}>[{etiquette.toLowerCase()}]</span>
        </div>
        <div style={{marginTop: 18, fontSize: 26, color: C.doux, whiteSpace: 'pre'}}>
          {'['}{'#'.repeat(Math.round(avance * 30))}{'.'.repeat(30 - Math.round(avance * 30))}{'] '}{Math.round(avance * 100)}%
        </div>
      </div>
    );
  }
  if (h === 'carnet') {
    return (
      <div style={{position: 'absolute', top: 110, left: 150, right: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', opacity: e}}>
        <div style={{position: 'relative', padding: '6px 34px', background: 'rgba(250,204,21,0.55)', transform: 'rotate(-2deg)'}}>
          <span style={{fontFamily: MAIN, fontWeight: 700, fontSize: 64, color: C.texte}}>{nom}</span>
        </div>
        <span style={{fontFamily: MAIN, fontWeight: 700, fontSize: 52, color: couleur, transform: 'rotate(3deg)'}}>{info ? etiquette.toLowerCase() : date}</span>
      </div>
    );
  }
  if (h === 'cartes') {
    // segments façon stories : un par scène
    return (
      <div style={{position: 'absolute', top: 100, left: 50, right: 50}}>
        <div style={{display: 'flex', gap: 10}}>
          {Array.from({length: nbScenes}, (_, i) => (
            <div key={i} style={{flex: 1, height: 9, borderRadius: 5, background: 'rgba(255,255,255,0.35)', overflow: 'hidden'}}>
              <div style={{height: '100%', background: '#fff', width: i < scene ? '100%' : i > scene ? 0 : `${Math.min(100, avance * 100)}%`}} />
            </div>
          ))}
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 18, marginTop: 24}}>
          <div style={{width: 64, height: 64, borderRadius: 32, background: '#fff', color: couleur, fontFamily: TITRE, fontWeight: 700, fontSize: 30,
            display: 'flex', alignItems: 'center', justifyContent: 'center'}}>60</div>
          <span style={{fontFamily: TITRE, fontWeight: 700, fontSize: 38, color: '#fff'}}>{nom}</span>
          <span style={{fontFamily: CORPS, fontWeight: 600, fontSize: 30, color: 'rgba(255,255,255,0.75)'}}>{etiquette}</span>
        </div>
      </div>
    );
  }
  if (h === 'tableau') {
    return (
      <div style={{position: 'absolute', top: 110, left: 70, right: 70, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
        <span style={{fontFamily: MAIN, fontWeight: 700, fontSize: 60, color: ENCRE}}>{nom}</span>
        <span style={{fontFamily: MAIN, fontWeight: 700, fontSize: 50, color: couleur}}>{etiquette.toLowerCase()}</span>
      </div>
    );
  }
  return null;
};

// ====================================================================================
// BANDEAU DÉFILANT (journal télé) : remplace le bandeau « source »
// ====================================================================================
export const Defilant: React.FC<{textes: string[]; couleur: string}> = ({textes, couleur}) => {
  const frame = useCurrentFrame();
  const texte = textes.filter(Boolean).join('   •   ');
  return (
    <div style={{position: 'absolute', top: 1450, left: 0, right: 0, height: 70, display: 'flex', alignItems: 'stretch', overflow: 'hidden'}}>
      <div style={{zIndex: 1, background: couleur, padding: '0 26px', display: 'flex', alignItems: 'center', fontFamily: CORPS, fontWeight: 800, fontSize: 30,
        color: '#fff', letterSpacing: 2}}>INFOS</div>
      <div style={{flex: 1, background: 'rgba(255,255,255,0.95)', position: 'relative', overflow: 'hidden'}}>
        <div style={{position: 'absolute', top: 14, left: 1000 - frame * 5, whiteSpace: 'nowrap', fontFamily: CORPS, fontWeight: 700, fontSize: 34, color: '#06123A'}}>
          {`${texte}   •   ${texte}   •   ${texte}`}
        </div>
      </div>
    </div>
  );
};

// ====================================================================================
// LA MAIN QUI DESSINE (tableau blanc) : une main tient un feutre, la pointe est en (x, y)
// ====================================================================================
const PEAU = '#A86B45', OMBRE = '#8A5434', CONTOUR = '#3A2414';
// Un doigt = un tube arrondi avec un contour (trait épais foncé, puis trait de peau par-dessus)
const Doigt: React.FC<{d: string; l: number; c?: string}> = ({d, l, c = PEAU}) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} stroke={CONTOUR} strokeWidth={l + 8} />
    <path d={d} stroke={c} strokeWidth={l} />
  </g>
);
export const Main: React.FC<{x: number; y: number; angle?: number; echelle?: number}> = ({x, y, angle = 0, echelle = 1}) => (
  <svg width={10} height={10} style={{position: 'absolute', left: x, top: y, overflow: 'visible', pointerEvents: 'none',
    transform: `rotate(${angle}deg) scale(${echelle})`, transformOrigin: '0 0', filter: 'drop-shadow(16px 24px 16px rgba(0,0,0,0.22))'}}>
    {/* manche de chemise qui s'efface : le bras reste court */}
    <defs>
      <linearGradient id="manche" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2F5BBA" stopOpacity={1} />
        <stop offset="0.55" stopColor="#2F5BBA" stopOpacity={0.9} />
        <stop offset="1" stopColor="#2F5BBA" stopOpacity={0} />
      </linearGradient>
    </defs>
    <path d="M206 290 L 416 270 L 470 560 L 196 580 Z" fill="url(#manche)" />
    {/* paume et poignet */}
    <path d="M118 -168 C 196 -236, 322 -196, 344 -92 C 362 -4, 334 74, 340 140 L 392 300 L 214 316 L 188 166 C 146 112, 104 40, 116 -24 Z"
      fill={PEAU} stroke={CONTOUR} strokeWidth={4} />
    <path d="M200 286 L 410 266 L 418 312 L 206 332 Z" fill="#244A9C" stroke="#1B3570" strokeWidth={3} />
    <path d="M300 -60 C 320 20, 300 90, 300 150" fill="none" stroke={OMBRE} strokeWidth={5} strokeLinecap="round" opacity={0.7} />
    {/* doigts repliés sous le feutre */}
    <Doigt d="M262 -118 Q 214 -102 176 -88" l={40} c={OMBRE} />
    <Doigt d="M272 -62 Q 226 -48 190 -40" l={38} c={OMBRE} />
    {/* le feutre : pointe en (0,0), corps vers le haut à droite */}
    <g transform="rotate(-56)">
      <path d="M0 -5 L0 5 L32 15 L32 -15 Z" fill="#222" />
      <rect x={30} y={-23} width={44} height={46} rx={6} fill="#2B2B2B" />
      <rect x={72} y={-25} width={270} height={50} rx={12} fill="#F4F4F4" stroke="#B8B8B8" strokeWidth={3} />
      <rect x={250} y={-25} width={40} height={50} fill="#1f1f1f" />
      <rect x={336} y={-27} width={70} height={54} rx={14} fill="#1f1f1f" />
    </g>
    {/* pouce et index qui pincent le feutre */}
    <Doigt d="M196 -14 Q 128 -4 74 -44" l={46} />
    <ellipse cx={80} cy={-46} rx={13} ry={10} fill="#E9BFA2" stroke={CONTOUR} strokeWidth={2.5} transform="rotate(30 80 -46)" />
    <Doigt d="M214 -164 Q 124 -142 62 -84" l={44} />
    <ellipse cx={70} cy={-90} rx={15} ry={11} fill="#E9BFA2" stroke={CONTOUR} strokeWidth={2.5} transform="rotate(-42 70 -90)" />
  </svg>
);

// Pointe de la main lissée : moyenne des positions visées sur les dernières images (glisse au lieu de sauter)
export const lisser = (cible: (f: number) => {x: number; y: number}, frame: number, n = 6) => {
  let x = 0, y = 0;
  for (let k = 0; k < n; k++) { const p = cible(frame - k); x += p.x; y += p.y; }
  return {x: x / n, y: y / n};
};
export const HORS = {x: 1250, y: 1500};

// Main « générique » pour les scènes sans dessin suivi : elle écrit en zigzag sur la zone, puis sort
export const MainBalayage: React.FC<{debut?: number; lignes?: number}> = ({debut = 2, lignes = 4}) => {
  const frame = useCurrentFrame();
  const pas = 10;
  const fin = debut + lignes * pas;
  const cible = (f: number) => {
    if (f < debut - 4) return HORS;
    if (f > fin) return HORS;
    const k = Math.max(0, Math.min(lignes - 1, Math.floor((f - debut) / pas)));
    const p = Math.max(0, Math.min(1, (f - debut - k * pas) / pas));
    return {x: 180 + p * 720, y: 520 + k * 130 + 10 * Math.sin(f * 1.7)};
  };
  const t = lisser(cible, frame);
  if (t.x > 1180) return null;
  return <Main x={t.x} y={t.y} />;
};

// Où se trouve la fin du texte écrit (pour poser la pointe du feutre) : approximation sans mesure du navigateur
export const finDuTexte = (texte: string, n: number, taille: number, largeur: number, interligne = 1.1, chasse = 0.42) => {
  const mots = texte.slice(0, n).split(' ');
  const max = largeur / (taille * chasse);
  let ligne = 0, col = 0;
  for (let i = 0; i < mots.length; i++) {
    const m = mots[i].length;
    if (col > 0 && col + 1 + m > max) { ligne++; col = m; } else col += (col > 0 ? 1 : 0) + m;
  }
  return {x: col * taille * chasse, y: ligne * taille * interligne + taille * 0.85};
};
export {progres};
