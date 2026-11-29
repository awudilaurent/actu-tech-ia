// Illustrations animées 100 % dessinées en code (aucune image externe, aucun droit d'auteur) :
//  - un « présentateur du jour » : personnage tiré au sort chaque jour (teint, coiffure, tenue, accessoires) ;
//  - des objets tech illustrés (robot, téléphone, argent, graphique, balance, bouclier, puce, globe, fusée, satellite,
//    ordinateur, ampoule), choisis selon les mots de l'info.
import React from 'react';
import {interpolate, random, spring, useCurrentFrame} from 'remotion';

const FPS = 30;
const tirer = <T,>(graine: string, liste: readonly T[]) => liste[Math.floor(random(graine) * liste.length) % liste.length];

// ====================================================================================
// PERSONNAGE
// ====================================================================================
const PEAUX = ['#4A2C17', '#5C3A21', '#6B4226', '#7B4A2A', '#8D5524', '#A0663D', '#B5774A', '#C68642', '#E0AC69'];
const CHEVEUX_COULEURS = ['#141010', '#1E1512', '#2B1B14', '#3B2418', '#14161C'];
const COIFFURES = ['afro', 'court', 'tresses', 'foulard', 'chignon', 'rase', 'locks', 'afro'] as const;
const TENUES = ['#22D3EE', '#A78BFA', '#FFB020', '#4ADE80', '#F472B6', '#F87171', '#60A5FA', '#FACC15', '#2DD4BF'];
const MOTIFS = ['uni', 'col', 'rayures', 'wax'] as const;
const ACCESSOIRES = ['aucun', 'lunettes', 'casque', 'aucun', 'boucles', 'lunettes'] as const;
export type Pose = 'salut' | 'pointe' | 'telephone' | 'hanches' | 'idee';

export type ProfilPersonnage = {
  peau: string; cheveux: string; coiffure: (typeof COIFFURES)[number]; tenue: string; tenue2: string; motif: (typeof MOTIFS)[number];
  accessoire: (typeof ACCESSOIRES)[number]; foulard: string; pantalon: string;
};
export const profilDuJour = (graine: string): ProfilPersonnage => ({
  peau: tirer(`${graine}-peau`, PEAUX),
  cheveux: tirer(`${graine}-chev`, CHEVEUX_COULEURS),
  coiffure: tirer(`${graine}-coif`, COIFFURES),
  tenue: tirer(`${graine}-tenue`, TENUES),
  tenue2: tirer(`${graine}-tenue2`, TENUES),
  motif: tirer(`${graine}-motif`, MOTIFS),
  accessoire: tirer(`${graine}-acc`, ACCESSOIRES),
  foulard: tirer(`${graine}-foul`, TENUES),
  pantalon: tirer(`${graine}-pant`, ['#1F2A44', '#2A2F3A', '#3B3355', '#1E3A3A', '#3A2A20']),
});

const assombrir = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

// Bras : épaule → coude → main, angles en degrés (0 = vers le bas)
const Bras: React.FC<{x: number; y: number; a1: number; a2: number; couleur: string; peau: string; tenir?: React.ReactNode}> = ({x, y, a1, a2, couleur, peau, tenir}) => {
  const L1 = 70, L2 = 62;
  const r = (d: number) => (d * Math.PI) / 180;
  const cx = x + Math.sin(r(a1)) * L1, cy = y + Math.cos(r(a1)) * L1;
  const mx = cx + Math.sin(r(a1 + a2)) * L2, my = cy + Math.cos(r(a1 + a2)) * L2;
  return (
    <g>
      <path d={`M${x} ${y} L${cx} ${cy} L${mx} ${my}`} stroke={couleur} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={`M${cx} ${cy} L${mx} ${my}`} stroke={peau} strokeWidth={22} strokeLinecap="round" fill="none" opacity={0.0001} />
      <circle cx={mx} cy={my} r={15} fill={peau} />
      {tenir ? <g transform={`translate(${mx} ${my})`}>{tenir}</g> : null}
    </g>
  );
};

export const Personnage: React.FC<{profil: ProfilPersonnage; pose?: Pose; parle?: boolean; depart?: number; taille?: number; miroir?: boolean}> = (
  {profil: p, pose = 'salut', parle = false, depart = 0, taille = 420, miroir = false},
) => {
  const frame = useCurrentFrame();
  const f = frame - depart;
  const entree = spring({frame: f, fps: FPS, config: {damping: 13, stiffness: 120}});
  const respire = Math.sin(f / 12) * 3;
  const cligne = f % 95 > 90 ? 0.1 : 1;
  const bouche = parle ? 0.25 + 0.75 * Math.abs(Math.sin(f * 0.55)) * (0.6 + 0.4 * Math.sin(f * 0.17)) : 0;
  const salut = Math.sin(f / 4.5) * 18;

  // Angles des bras selon la pose (bras gauche à l'écran = bras droit du personnage)
  const poses: Record<Pose, [number, number, number, number]> = {
    salut: [20, 10, 160 + salut * 0.4, 25 + salut],
    pointe: [15, 10, 105, 5 + Math.sin(f / 10) * 4],
    telephone: [20, 10, 30, 125],
    hanches: [35, -70, -35, 70],
    idee: [20, 10, 165, 15],
  };
  const [ga1, ga2, da1, da2] = poses[pose];
  const telephone = pose === 'telephone'
    ? <g transform="rotate(-15)"><rect x={-18} y={-50} width={36} height={64} rx={7} fill="#111827" /><rect x={-14} y={-45} width={28} height={50} rx={4} fill="#22D3EE" opacity={0.8 + 0.2 * Math.sin(f / 6)} /></g>
    : null;
  const ampoule = pose === 'idee'
    ? <g transform="translate(0 -70)"><circle r={26 + 3 * Math.sin(f / 5)} fill="#FDE047" opacity={0.95} /><circle r={44} fill="#FDE047" opacity={0.18 + 0.1 * Math.sin(f / 5)} /><rect x={-10} y={22} width={20} height={14} rx={3} fill="#9CA3AF" /></g>
    : null;

  const ombre = assombrir(p.peau, 0.82);
  const tenueSombre = assombrir(p.tenue, 0.8);
  const hautCheveux = () => {
    switch (p.coiffure) {
      case 'afro': return <circle cx={150} cy={118} r={92} fill={p.cheveux} />;
      case 'locks': return (
        <g fill={p.cheveux}>
          <ellipse cx={150} cy={112} rx={78} ry={66} />
          {[-62, -44, -26, 26, 44, 62].map((dx, i) => <rect key={i} x={150 + dx - 9} y={120} width={18} height={110 + (i % 3) * 14} rx={9} transform={`rotate(${Math.sin(f / 15 + i) * 3} ${150 + dx} 120)`} />)}
        </g>
      );
      case 'tresses': return (
        <g fill={p.cheveux}>
          <ellipse cx={150} cy={110} rx={72} ry={60} />
          {[-58, 58].map((dx, i) => <g key={i}>{[0, 1, 2, 3, 4].map((k) => <ellipse key={k} cx={150 + dx} cy={150 + k * 26} rx={13} ry={15} />)}</g>)}
        </g>
      );
      case 'chignon': return <g fill={p.cheveux}><ellipse cx={150} cy={112} rx={70} ry={56} /><circle cx={150} cy={52} r={34} /></g>;
      case 'foulard': return (
        <g>
          <path d="M70 140 Q70 40 150 38 Q230 40 230 140 Q190 100 150 102 Q110 100 70 140 Z" fill={p.foulard} />
          <path d="M150 38 Q205 0 230 40 Q200 30 160 60 Z" fill={assombrir(p.foulard, 0.8)} />
          <circle cx={208} cy={42} r={20} fill={assombrir(p.foulard, 0.88)} />
          {[0, 1, 2].map((k) => <path key={k} d={`M${95 + k * 30} ${70 - k * 6} q15 10 30 0`} stroke={p.tenue2} strokeWidth={5} fill="none" opacity={0.7} />)}
        </g>
      );
      case 'court': return <path d="M86 132 Q84 62 150 58 Q216 62 214 132 Q200 92 150 90 Q100 92 86 132 Z" fill={p.cheveux} />;
      default: return null; // rasé
    }
  };

  return (
    <svg viewBox="0 0 300 520" width={taille * (300 / 520)} height={taille} style={{overflow: 'visible', transform: `${miroir ? 'scaleX(-1) ' : ''}translateY(${(1 - entree) * 120}px)`, opacity: Math.min(1, entree * 1.5)}}>
      <g transform={`translate(0 ${respire})`}>
        {/* ombre au sol */}
        <ellipse cx={150} cy={512 - respire} rx={95} ry={10} fill="#000" opacity={0.25} />
        {/* jambes */}
        <rect x={108} y={385} width={36} height={115} rx={16} fill={p.pantalon} />
        <rect x={156} y={385} width={36} height={115} rx={16} fill={p.pantalon} />
        <ellipse cx={122} cy={502} rx={28} ry={12} fill="#111" /><ellipse cx={178} cy={502} rx={28} ry={12} fill="#111" />
        {/* cheveux derrière (afro, locks, tresses) */}
        {['afro', 'locks', 'tresses'].includes(p.coiffure) ? hautCheveux() : null}
        {/* corps */}
        <path d="M78 270 Q80 228 150 226 Q220 228 222 270 L214 400 Q150 412 86 400 Z" fill={p.tenue} />
        {p.motif === 'rayures' ? [0, 1, 2, 3].map((k) => <rect key={k} x={84} y={290 + k * 28} width={132} height={9} fill={tenueSombre} opacity={0.6} />) : null}
        {p.motif === 'wax' ? [0, 1, 2, 3, 4, 5].map((k) => <circle key={k} cx={105 + (k % 3) * 45} cy={300 + Math.floor(k / 3) * 55} r={14} fill="none" stroke={p.tenue2} strokeWidth={6} />) : null}
        {p.motif === 'col' ? <path d="M125 228 L150 262 L175 228 Z" fill={tenueSombre} /> : null}
        {/* bras */}
        <Bras x={92} y={262} a1={ga1} a2={ga2} couleur={tenueSombre} peau={p.peau} />
        <Bras x={208} y={262} a1={-da1} a2={-da2} couleur={tenueSombre} peau={p.peau} tenir={telephone ?? ampoule} />
        {/* cou + tête */}
        <rect x={132} y={192} width={36} height={44} rx={12} fill={ombre} />
        <circle cx={88} cy={150} r={14} fill={ombre} /><circle cx={212} cy={150} r={14} fill={ombre} />
        <ellipse cx={150} cy={146} rx={64} ry={70} fill={p.peau} />
        {!['afro', 'locks', 'tresses'].includes(p.coiffure) ? hautCheveux() : null}
        {['afro', 'locks', 'tresses'].includes(p.coiffure) ? <path d="M88 128 Q92 70 150 68 Q208 70 212 128 Q190 96 150 96 Q110 96 88 128 Z" fill={p.cheveux} /> : null}
        {/* visage */}
        <path d="M112 122 q14 -8 26 0" stroke="#1a1010" strokeWidth={5} fill="none" strokeLinecap="round" />
        <path d="M162 122 q14 -8 26 0" stroke="#1a1010" strokeWidth={5} fill="none" strokeLinecap="round" />
        <ellipse cx={125} cy={142} rx={8} ry={10 * cligne} fill="#1a1010" />
        <ellipse cx={175} cy={142} rx={8} ry={10 * cligne} fill="#1a1010" />
        <circle cx={128} cy={139} r={2.5} fill="#fff" opacity={cligne} /><circle cx={178} cy={139} r={2.5} fill="#fff" opacity={cligne} />
        <path d="M146 152 q4 14 -4 18" stroke={assombrir(p.peau, 0.7)} strokeWidth={4} fill="none" strokeLinecap="round" />
        <ellipse cx={112} cy={168} rx={11} ry={6} fill="#F87171" opacity={0.22} /><ellipse cx={188} cy={168} rx={11} ry={6} fill="#F87171" opacity={0.22} />
        {bouche > 0.05
          ? <ellipse cx={150} cy={184} rx={16} ry={4 + bouche * 11} fill="#5b1a1a" />
          : <path d="M130 180 Q150 198 170 180" stroke="#5b1a1a" strokeWidth={5} fill="none" strokeLinecap="round" />}
        {p.accessoire === 'lunettes' ? (
          <g stroke="#111" strokeWidth={5} fill="#ffffff22"><circle cx={125} cy={142} r={20} /><circle cx={175} cy={142} r={20} /><path d="M145 142 h10" /></g>
        ) : null}
        {p.accessoire === 'casque' ? (
          <g><path d="M80 150 Q80 60 150 58 Q220 60 220 150" stroke="#111827" strokeWidth={12} fill="none" /><rect x={68} y={130} width={26} height={46} rx={10} fill={p.tenue2} /><rect x={206} y={130} width={26} height={46} rx={10} fill={p.tenue2} /></g>
        ) : null}
        {p.accessoire === 'boucles' ? <g fill="#FACC15"><circle cx={88} cy={172} r={7} /><circle cx={212} cy={172} r={7} /></g> : null}
      </g>
    </svg>
  );
};

// ====================================================================================
// OBJETS TECH
// ====================================================================================
export const OBJETS = ['robot', 'telephone', 'argent', 'graphique', 'balance', 'bouclier', 'puce', 'globe', 'fusee', 'satellite', 'ordinateur', 'ampoule', 'reseau', 'voiture'] as const;
export type NomObjet = (typeof OBJETS)[number];

const MOTS_OBJETS: [RegExp, NomObjet][] = [
  [/justice|procès|tribunal|plainte|accuse|amende|loi|régul|interdi|enquête|condamn|juge/i, 'balance'],
  [/sécurité|piratage|pirate|hack|cyber|faille|virus|arnaque|fraude|données personnelles|vie privée|mot de passe/i, 'bouclier'],
  [/lève|levée|millions|milliards|dollars|euros|fcfa|financ|investi|fonds|startup|prix|abonnement|payant|mobile money|paiement|banque/i, 'argent'],
  [/croissance|hausse|record|ventes|marché|part de marché|bourse|chiffre d'affaires|utilisateurs/i, 'graphique'],
  [/satellite|starlink|espace|orbite|connexion|internet|fibre|couverture/i, 'satellite'],
  [/fusée|spacex|lancement|lune|mars|nasa/i, 'fusee'],
  [/puce|processeur|semi-conducteur|nvidia|gpu|intel|amd|qualcomm|tsmc|arm/i, 'puce'],
  [/téléphone|smartphone|iphone|android|samsung|appli|application|whatsapp|tiktok|sms/i, 'telephone'],
  [/code|codex|développeur|logiciel|ordinateur|pc|windows|mac|programm/i, 'ordinateur'],
  [/voiture|véhicule|électrique|tesla|autonome|batterie/i, 'voiture'],
  [/réseau social|réseaux|meta|facebook|instagram|x\b|twitter|communauté/i, 'reseau'],
  [/monde|pays|afrique|international|mondial|global|europe|chine|états-unis/i, 'globe'],
  [/idée|innovation|invente|découverte|recherche|science/i, 'ampoule'],
  [/ia\b|intelligence artificielle|chatgpt|openai|gemini|claude|robot|modèle|agent|llm|automat/i, 'robot'],
];
export const choisirObjet = (texte: string, graine: string): NomObjet => {
  for (const [re, o] of MOTS_OBJETS) if (re.test(texte)) return o;
  return tirer(`${graine}-objet`, OBJETS);
};

export const Objet: React.FC<{nom: NomObjet; couleur: string; depart?: number; taille?: number}> = ({nom, couleur, depart = 0, taille = 360}) => {
  const frame = useCurrentFrame();
  const f = frame - depart;
  const e = spring({frame: f, fps: FPS, config: {damping: 12, stiffness: 110}});
  const flotte = Math.sin(f / 14) * 8;
  const pulse = 0.5 + 0.5 * Math.sin(f / 8);
  const c2 = assombrir(couleur, 0.6);
  const lumiere = <circle cx={150} cy={150} r={130} fill={couleur} opacity={0.12 + 0.06 * pulse} />;

  const dessins: Record<NomObjet, React.ReactNode> = {
    robot: (
      <g>
        <line x1={150} y1={40} x2={150} y2={70} stroke="#CBD5E1" strokeWidth={8} />
        <circle cx={150} cy={36} r={12} fill={couleur} opacity={0.5 + 0.5 * pulse} />
        <rect x={80} y={70} width={140} height={110} rx={34} fill="#E2E8F0" />
        <rect x={98} y={92} width={104} height={62} rx={22} fill="#0F172A" />
        <circle cx={127} cy={123} r={11 * (f % 80 > 75 ? 0.2 : 1)} fill={couleur} />
        <circle cx={173} cy={123} r={11 * (f % 80 > 75 ? 0.2 : 1)} fill={couleur} />
        <rect x={70} y={112} width={14} height={30} rx={6} fill="#94A3B8" /><rect x={216} y={112} width={14} height={30} rx={6} fill="#94A3B8" />
        <rect x={96} y={190} width={108} height={74} rx={22} fill="#CBD5E1" />
        <circle cx={150} cy={226} r={16} fill={couleur} opacity={0.6 + 0.4 * pulse} />
        <rect x={66} y={196} width={22} height={58} rx={11} fill="#94A3B8" transform={`rotate(${Math.sin(f / 7) * 20} 77 200)`} />
        <rect x={212} y={196} width={22} height={58} rx={11} fill="#94A3B8" transform={`rotate(${-Math.sin(f / 7) * 20} 223 200)`} />
      </g>
    ),
    telephone: (
      <g>
        <rect x={92} y={30} width={116} height={230} rx={22} fill="#0F172A" />
        <rect x={102} y={48} width={96} height={190} rx={12} fill={c2} />
        {[0, 1, 2].map((k) => {
          const a = interpolate((f - k * 14) % 90, [0, 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          return <rect key={k} x={110} y={62 + k * 52} width={80} height={40} rx={10} fill="#fff" opacity={a * 0.9} transform={`translate(${(1 - a) * 30} 0)`} />;
        })}
        <circle cx={150} cy={250} r={5} fill="#334155" />
      </g>
    ),
    argent: (
      <g>
        <rect x={60} y={150} width={180} height={90} rx={12} fill="#16A34A" transform={`rotate(-8 150 195)`} />
        <circle cx={150} cy={190} r={26} fill="#15803D" transform="rotate(-8 150 195)" />
        {[0, 1, 2, 3, 4].map((k) => {
          const saut = Math.max(0, Math.sin((f - k * 6) / 6)) * 30;
          return <g key={k} transform={`translate(${70 + k * 40} ${120 - saut})`}><ellipse rx={24} ry={24} fill="#FACC15" /><ellipse rx={16} ry={16} fill="none" stroke="#CA8A04" strokeWidth={4} /></g>;
        })}
      </g>
    ),
    graphique: (
      <g>
        <line x1={50} y1={250} x2={260} y2={250} stroke="#CBD5E1" strokeWidth={6} />
        {[0.35, 0.55, 0.45, 0.8, 1].map((h, k) => {
          const p = interpolate(f, [8 + k * 6, 26 + k * 6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          return <rect key={k} x={62 + k * 40} y={250 - h * 180 * p} width={28} height={h * 180 * p} rx={6} fill={k === 4 ? couleur : '#64748B'} />;
        })}
        <path d="M60 200 L110 170 L150 185 L195 120 L245 70" stroke={couleur} strokeWidth={8} fill="none" strokeLinecap="round"
          strokeDasharray={300} strokeDashoffset={300 * (1 - interpolate(f, [20, 50], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}))} />
        <path d="M228 62 L252 64 L246 88" stroke={couleur} strokeWidth={8} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={f > 45 ? 1 : 0} />
      </g>
    ),
    balance: (
      <g>
        <rect x={142} y={70} width={16} height={180} rx={6} fill="#CBD5E1" />
        <rect x={100} y={244} width={100} height={18} rx={8} fill="#94A3B8" />
        <g transform={`rotate(${Math.sin(f / 18) * 10} 150 80)`}>
          <rect x={50} y={74} width={200} height={12} rx={6} fill="#E2E8F0" />
          <line x1={62} y1={80} x2={62} y2={150} stroke="#94A3B8" strokeWidth={3} /><line x1={238} y1={80} x2={238} y2={150} stroke="#94A3B8" strokeWidth={3} />
          <g transform={`rotate(${-Math.sin(f / 18) * 10} 62 150)`}><path d="M22 150 h80 a40 22 0 0 1 -80 0 Z" fill={couleur} /></g>
          <g transform={`rotate(${-Math.sin(f / 18) * 10} 238 150)`}><path d="M198 150 h80 a40 22 0 0 1 -80 0 Z" fill={couleur} /></g>
        </g>
        <circle cx={150} cy={70} r={14} fill={couleur} />
      </g>
    ),
    bouclier: (
      <g>
        <path d="M150 30 L240 64 Q240 190 150 260 Q60 190 60 64 Z" fill={couleur} />
        <path d="M150 52 L220 78 Q218 178 150 234 Q82 178 80 78 Z" fill={c2} />
        <rect x={118} y={128} width={64} height={54} rx={10} fill="#F8FAFC" />
        <path d="M130 128 v-16 a20 20 0 0 1 40 0 v16" stroke="#F8FAFC" strokeWidth={10} fill="none" />
        <circle cx={150} cy={152} r={8} fill={c2} />
        <circle cx={150} cy={145} r={110 + pulse * 12} fill="none" stroke={couleur} strokeWidth={4} opacity={0.4 * (1 - pulse)} />
      </g>
    ),
    puce: (
      <g>
        {[0, 1, 2, 3, 4].map((k) => <g key={k}>
          <rect x={92 + k * 26} y={40} width={10} height={40} fill="#94A3B8" /><rect x={92 + k * 26} y={220} width={10} height={40} fill="#94A3B8" />
          <rect x={40} y={92 + k * 26} width={40} height={10} fill="#94A3B8" /><rect x={220} y={92 + k * 26} width={40} height={10} fill="#94A3B8" />
        </g>)}
        <rect x={76} y={76} width={148} height={148} rx={18} fill="#1E293B" />
        <rect x={104} y={104} width={92} height={92} rx={10} fill={couleur} opacity={0.6 + 0.4 * pulse} />
        <text x={150} y={162} textAnchor="middle" fontFamily="Space Grotesk, sans-serif" fontWeight={700} fontSize={40} fill="#0F172A">IA</text>
      </g>
    ),
    globe: (
      <g>
        <circle cx={150} cy={150} r={105} fill={c2} />
        {[-60, -30, 0, 30, 60].map((d, k) => <ellipse key={k} cx={150} cy={150} rx={Math.abs(105 * Math.cos(((d + f * 2) % 180) * Math.PI / 180))} ry={105} fill="none" stroke={couleur} strokeWidth={3} opacity={0.7} />)}
        {[-50, 0, 50].map((dy, k) => <ellipse key={k} cx={150} cy={150 + dy} rx={Math.sqrt(105 * 105 - dy * dy)} ry={10} fill="none" stroke={couleur} strokeWidth={3} opacity={0.7} />)}
        <circle cx={150} cy={150} r={105} fill="none" stroke={couleur} strokeWidth={6} />
        <circle cx={150 + 120 * Math.cos(f / 15)} cy={150 + 40 * Math.sin(f / 15)} r={10} fill="#FACC15" />
      </g>
    ),
    fusee: (
      <g transform={`translate(0 ${-Math.max(0, f - 40) * 0.6})`}>
        <path d={`M130 220 Q150 ${270 + 20 * pulse} 170 220 Z`} fill="#F97316" />
        <path d={`M138 220 Q150 ${250 + 14 * pulse} 162 220 Z`} fill="#FDE047" />
        <path d="M150 30 Q200 80 190 210 L110 210 Q100 80 150 30 Z" fill="#E2E8F0" />
        <circle cx={150} cy={110} r={22} fill={couleur} stroke="#94A3B8" strokeWidth={6} />
        <path d="M110 160 L78 220 L112 208 Z" fill={couleur} /><path d="M190 160 L222 220 L188 208 Z" fill={couleur} />
      </g>
    ),
    satellite: (
      <g transform={`rotate(${Math.sin(f / 30) * 8} 150 150)`}>
        <rect x={20} y={125} width={90} height={50} fill={couleur} stroke="#1E293B" strokeWidth={4} />
        <rect x={190} y={125} width={90} height={50} fill={couleur} stroke="#1E293B" strokeWidth={4} />
        {[50, 80, 220, 250].map((x) => <line key={x} x1={x} y1={125} x2={x} y2={175} stroke="#1E293B" strokeWidth={3} />)}
        <rect x={115} y={110} width={70} height={80} rx={12} fill="#E2E8F0" />
        <line x1={150} y1={190} x2={150} y2={220} stroke="#94A3B8" strokeWidth={6} />
        {[0, 1, 2].map((k) => <path key={k} d={`M${120 - k * 18} ${236 + k * 16} Q150 ${262 + k * 22} ${180 + k * 18} ${236 + k * 16}`} stroke={couleur} strokeWidth={5} fill="none" opacity={((f / 10 + k) % 3) / 3} />)}
      </g>
    ),
    ordinateur: (
      <g>
        <rect x={60} y={60} width={180} height={124} rx={12} fill="#1E293B" />
        <rect x={72} y={72} width={156} height={100} rx={6} fill="#0F172A" />
        {[0, 1, 2, 3, 4].map((k) => {
          const w = interpolate((f - k * 8) % 100, [0, 20], [0, [90, 120, 70, 110, 60][k]], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          return <rect key={k} x={84 + (k % 2) * 12} y={84 + k * 17} width={w} height={8} rx={4} fill={k % 2 ? couleur : '#64748B'} />;
        })}
        <path d="M40 196 h220 l-16 22 h-188 Z" fill="#94A3B8" />
      </g>
    ),
    ampoule: (
      <g>
        <circle cx={150} cy={120} r={90 + pulse * 10} fill="#FDE047" opacity={0.18} />
        <path d="M150 40 a72 72 0 0 1 42 130 v24 h-84 v-24 a72 72 0 0 1 42 -130 Z" fill="#FDE047" />
        <rect x={112} y={200} width={76} height={18} rx={6} fill="#94A3B8" /><rect x={118} y={222} width={64} height={16} rx={6} fill="#64748B" />
        <path d="M130 150 q20 -30 40 0" stroke="#CA8A04" strokeWidth={6} fill="none" />
      </g>
    ),
    reseau: (
      <g>
        {[[150, 70], [70, 150], [230, 150], [100, 240], [200, 240]].map(([x, y], k, t) => (
          <g key={k}>
            {t.slice(k + 1).map(([x2, y2], j) => <line key={j} x1={x} y1={y} x2={x2} y2={y2} stroke={couleur} strokeWidth={4} opacity={0.5} />)}
          </g>
        ))}
        {[[150, 70], [70, 150], [230, 150], [100, 240], [200, 240]].map(([x, y], k) => (
          <g key={k} transform={`translate(${x} ${y}) scale(${1 + 0.12 * Math.sin(f / 6 + k)})`}>
            <circle r={30} fill="#E2E8F0" /><circle cy={-6} r={10} fill={c2} /><path d="M-16 18 q16 -22 32 0" fill={c2} />
          </g>
        ))}
      </g>
    ),
    voiture: (
      <g transform={`translate(${Math.sin(f / 20) * 10} 0)`}>
        <path d="M40 190 Q50 140 100 135 L130 100 Q150 90 200 95 L235 135 Q265 140 265 190 Z" fill={couleur} />
        <path d="M110 135 L135 108 h55 l25 27 Z" fill="#BAE6FD" />
        {[95, 215].map((x) => <g key={x} transform={`translate(${x} 195) rotate(${f * 8})`}><circle r={28} fill="#111827" /><circle r={12} fill="#9CA3AF" /><rect x={-3} y={-24} width={6} height={20} fill="#6B7280" /></g>)}
        <path d="M150 150 l-10 22 h12 l-6 20 l18 -28 h-12 l6 -14 Z" fill="#FDE047" />
      </g>
    ),
  };

  return (
    <svg viewBox="0 0 300 300" width={taille} height={taille} style={{overflow: 'visible', transform: `translateY(${flotte}px) scale(${e})`}}>
      {lumiere}
      {dessins[nom]}
    </svg>
  );
};
