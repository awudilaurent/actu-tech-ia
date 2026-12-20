// Les gabarits de motion design. Chacun reçoit sa scène (voir src/types.ts), la couleur de l'info
// et sa durée en images. Tout est dessiné en code : aucune image ni logo externe.
import React from 'react';
import {Easing, interpolate, useCurrentFrame, random} from 'remotion';
import {BadgeAfrique, ZONE} from './Habillage';
import {C, CORPS, progres, ressort, STYLE, TITRE} from './theme';
import {finDuTexte, HORS, lisser, Main, MAIN, MONO} from './Styles';
import {decoupe} from './timing';
import {Personnage, Pose, ProfilPersonnage} from './Illustrations';
import {Dessin, choisirDessin, etapesDepuisVoix, FilNarratif} from './FilNarratif';
import {Narration, StyleNarration} from './Narrations';
import type {Piste} from './timing';
import type {Scene, Source} from './types';

type Props<G extends Scene['gabarit']> = {scene: Extract<Scene, {gabarit: G}>; couleur: string; duree: number; graine?: string; profil?: ProfilPersonnage; piste?: Piste | null; narration?: StyleNarration};

const Zone: React.FC<{children: React.ReactNode; centre?: boolean}> = ({children, centre = true}) => (
  <div style={{position: 'absolute', top: ZONE.haut, left: 80, right: 80, height: ZONE.bas - ZONE.haut, display: 'flex',
    flexDirection: 'column', justifyContent: 'center', alignItems: centre ? 'center' : 'flex-start', textAlign: centre ? 'center' : 'left'}}>
    {children}
  </div>
);

// Mots qui apparaissent un par un
const MotsAnimes: React.FC<{texte: string; depart: number; pas?: number; style: React.CSSProperties}> = ({texte, depart, pas = 3, style}) => {
  const frame = useCurrentFrame();
  return (
    <div style={style}>
      {decoupe(texte).map((m, i) => {
        const e = ressort(frame, depart + i * pas, 140);
        return <span key={i} style={{display: 'inline-block', marginRight: '0.25em', opacity: e, transform: `translateY(${(1 - e) * 30}px)`}}>{m}</span>;
      })}
    </div>
  );
};

// 1. TITRE CHOC
export const TitreChoc: React.FC<Props<'titreChoc'>> = ({scene, couleur, graine = 'x'}) => {
  const frame = useCurrentFrame();
  return (
    <Zone>
      {scene.surtitre ? (
        <div style={{fontFamily: CORPS, fontWeight: 800, fontSize: 40, letterSpacing: 6, color: couleur, marginBottom: 40,
          opacity: progres(frame, 0, 10)}}>{scene.surtitre.toUpperCase()}</div>
      ) : null}
      {scene.lignes.map((l, i) => {
        const d = 4 + i * 6;
        const e = ressort(frame, d, 130);
        const surligne = i === scene.surligne;
        const balayage = progres(frame, d + 6, d + 16);
        return (
          <div key={i} style={{position: 'relative', margin: '6px 0', opacity: e, transform: `translateY(${(1 - e) * 90}px) scale(${0.9 + 0.1 * e})`}}>
            {surligne ? <div style={{position: 'absolute', inset: '4px -24px', background: couleur, borderRadius: 18,
              transform: `scaleX(${balayage}) rotate(-1.5deg)`, transformOrigin: 'left'}} /> : null}
            <span style={{position: 'relative', fontFamily: TITRE, fontWeight: 700, fontSize: 128, lineHeight: 1.05,
              color: surligne && balayage > 0.5 ? C.nuit : C.texte}}>{l}</span>
          </div>
        );
      })}
    </Zone>
  );
};

// 1 bis. TITRE D'INFO : le titre en haut, puis le « fil narratif » — chaque idée devient un dessin au trait,
// relié au suivant par une ligne qui se trace au rythme de la voix.
export const TitreInfo: React.FC<Props<'titreInfo'>> = ({scene, couleur, duree, piste, narration = 'fil'}) => {
  const frame = useCurrentFrame();
  const trait = progres(frame, 2, 16);
  const nbMots = decoupe(scene.titre).length;
  const taille = nbMots > 10 ? 50 : nbMots > 7 ? 56 : 62;
  const etapes = scene.etapes?.length ? scene.etapes : etapesDepuisVoix(scene.voix ?? scene.titre, scene.titre);
  return (
    <div style={{position: 'absolute', top: ZONE.haut - 40, left: 80, right: 80, height: ZONE.bas - ZONE.haut + 60}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 20, marginBottom: 12}}>
        {scene.afrique ? <BadgeAfrique /> : null}
        <div style={{fontFamily: CORPS, fontWeight: 800, fontSize: 32, letterSpacing: 5, color: couleur, opacity: progres(frame, 0, 10)}}>
          {(scene.surtitre ?? (scene.info ? `INFO ${scene.info}` : 'INFO')).toUpperCase()}
        </div>
        <div style={{flex: 1, height: 6, borderRadius: 3, background: couleur, transform: `scaleX(${trait})`, transformOrigin: 'left', opacity: 0.6}} />
      </div>
      <TitreHabille titre={scene.titre} taille={taille} couleur={couleur} />
      <Narration style={narration} etapes={etapes} couleur={couleur} duree={duree} piste={piste} titre={scene.titre} apres={STYLE.nom === 'tableau' ? finEcriture(scene.titre) + 4 : 0} />
    </div>
  );
};

// Titre d'info selon l'habillage : écrit à la main, tapé à l'ordinateur, en bandeau télé…
const finEcriture = (titre: string) => 4 + Math.round(titre.length * 0.8);
const TitreHabille: React.FC<{titre: string; taille: number; couleur: string}> = ({titre, taille, couleur}) => {
  const frame = useCurrentFrame();
  const h = STYLE.nom;
  if (h === 'tableau' || h === 'carnet') {
    // écrit lettre par lettre au feutre ; au tableau, la main tient le feutre au bout du texte
    const t2 = Math.round(taille * 1.35);
    const n = Math.round(interpolate(frame, [4, finEcriture(titre)], [0, titre.length], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
    const cible = (f: number) => {
      if (f < 0 || f > finEcriture(titre) + 2) return {x: HORS.x - 80, y: HORS.y - 300};
      const k = Math.round(interpolate(f, [4, finEcriture(titre)], [0, titre.length], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
      return finDuTexte(titre, k, t2, 920, 1.05, 0.4);
    };
    const pointe = lisser(cible, frame, 4);
    const souligne = progres(frame, finEcriture(titre), finEcriture(titre) + 10);
    return (
      <div style={{position: 'relative', marginBottom: 14}}>
        <div style={{fontFamily: MAIN, fontWeight: 700, fontSize: t2, lineHeight: 1.05, color: C.texte}}>{titre.slice(0, n)}</div>
        <svg width={920} height={30} style={{display: 'block'}}>
          <path d="M4 16 C 200 6, 500 26, 900 10" fill="none" stroke={couleur} strokeWidth={8} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - souligne} />
        </svg>
        {h === 'tableau' && frame <= finEcriture(titre) + 8 ? <Main x={pointe.x} y={pointe.y} /> : null}
      </div>
    );
  }
  if (h === 'ecran') {
    const n = Math.round(interpolate(frame, [4, 4 + titre.length * 0.7], [0, titre.length], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
    return (
      <div style={{fontFamily: MONO, fontWeight: 700, fontSize: Math.round(taille * 0.92), lineHeight: 1.2, color: C.texte, marginBottom: 18, textShadow: `0 0 18px ${couleur}88`}}>
        <span style={{color: couleur}}>$ </span>{titre.slice(0, n)}<span style={{color: couleur, opacity: Math.floor(frame / 8) % 2}}>█</span>
      </div>
    );
  }
  if (h === 'jt') {
    const e = ressort(frame, 2, 120);
    return (
      <div style={{display: 'flex', marginBottom: 22, transform: `translateX(${(1 - e) * -700}px)`}}>
        <div style={{width: 18, background: couleur}} />
        <div style={{background: '#fff', padding: '18px 26px', fontFamily: TITRE, fontWeight: 800, fontSize: Math.round(taille * 0.9), lineHeight: 1.12, color: C.nuit}}>{titre}</div>
      </div>
    );
  }
  if (h === 'magazine') {
    return <MotsAnimes texte={titre} depart={4} pas={2} style={{fontFamily: TITRE, fontWeight: 900, fontSize: Math.round(taille * 1.2), lineHeight: 1.02, letterSpacing: -1,
      color: C.texte, marginBottom: 18}} />;
  }
  return <MotsAnimes texte={titre} depart={4} pas={2} style={{fontFamily: TITRE, fontWeight: 700, fontSize: taille, lineHeight: 1.1, color: C.texte, marginBottom: 18}} />;
};

// 2. NOM D'ENTREPRISE EN TYPOGRAPHIE (pas de logo)
export const Entreprise: React.FC<Props<'entreprise'>> = ({scene, couleur}) => {
  const frame = useCurrentFrame();
  const c = scene.couleur ?? couleur;
  const carte = ressort(frame, 2, 110);
  const lettres = Math.round(progres(frame, 6, 6 + scene.nom.length * 1.6) * scene.nom.length);
  return (
    <Zone>
      {scene.afrique ? <div style={{marginBottom: 40}}><BadgeAfrique /></div> : null}
      <div style={{display: 'flex', alignItems: 'center', gap: 34, padding: '34px 54px', borderRadius: 36, background: 'rgba(255,255,255,0.06)',
        border: `3px solid ${c}`, boxShadow: `0 0 60px ${c}44`, transform: `scale(${carte})`}}>
        <div style={{width: 120, height: 120, borderRadius: 30, background: c, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: TITRE, fontWeight: 700, fontSize: 80, color: C.nuit, transform: `rotate(${(1 - carte) * -90}deg)`}}>
          {scene.nom.charAt(0).toUpperCase()}
        </div>
        <span style={{fontFamily: TITRE, fontWeight: 700, fontSize: 110, color: C.texte, minWidth: 200, textAlign: 'left'}}>
          {scene.nom.slice(0, lettres)}
          <span style={{opacity: lettres < scene.nom.length || Math.floor(frame / 8) % 2 ? 1 : 0, color: c}}>|</span>
        </span>
      </div>
      <MotsAnimes texte={scene.titre} depart={14 + scene.nom.length} style={{marginTop: 60, fontFamily: CORPS, fontWeight: 700, fontSize: 70,
        lineHeight: 1.2, color: C.texte}} />
    </Zone>
  );
};

// 3. CHIFFRE ANIMÉ
export const Chiffre: React.FC<Props<'chiffre'>> = ({scene, couleur, graine = 'x'}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [4, 40], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.exp)});
  const dec = scene.decimales ?? (Number.isInteger(scene.valeur) ? 0 : 1);
  const nombre = (scene.valeur * p).toLocaleString('fr-FR', {minimumFractionDigits: dec, maximumFractionDigits: dec});
  const R = 270;
  const circ = 2 * Math.PI * R;
  const pulse = frame > 40 ? 1 + 0.03 * Math.sin((frame - 40) / 6) : 1;
  return (
    <Zone>
      <div style={{position: 'absolute', right: 10, top: 10, padding: 22, borderRadius: '50%', border: `5px solid ${couleur}`, background: `${couleur}22`,
        transform: `scale(${ressort(frame, 6, 140)})`}}>
        <Dessin nom={choisirDessin(`${scene.suffixe ?? ''} ${scene.legende ?? ''} ${scene.voix ?? ''}`)} taille={110} progres={progres(frame, 8, 34)} />
      </div>
      <div style={{position: 'relative', width: 640, height: 640, transform: `scale(${ressort(frame, 0, 100) * pulse})`}}>
        <svg width={640} height={640} style={{position: 'absolute', left: 0, top: 0}}>
          <g transform="rotate(-90 320 320)">
          <circle cx={320} cy={320} r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={26} />
          <circle cx={320} cy={320} r={R} fill="none" stroke={couleur} strokeWidth={26} strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={circ * (1 - 0.82 * p)} style={{filter: `drop-shadow(0 0 16px ${couleur})`}} />
          </g>
        </svg>
        <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
          <span style={{fontFamily: TITRE, fontWeight: 700, fontSize: 230, lineHeight: 1, color: C.texte}}>
            {scene.prefixe ?? ''}{nombre}
          </span>
          {scene.suffixe ? <span style={{fontFamily: CORPS, fontWeight: 800, fontSize: scene.suffixe.length > 14 ? 40 : scene.suffixe.length > 8 ? 48 : 64, color: couleur, marginTop: 10,
            maxWidth: 440, textAlign: 'center', lineHeight: 1.1}}>{scene.suffixe}</span> : null}
        </div>
      </div>
      {scene.legende ? <MotsAnimes texte={scene.legende} depart={30} style={{marginTop: 40, fontFamily: CORPS, fontWeight: 600, fontSize: 56,
        color: C.texte}} /> : null}
    </Zone>
  );
};

// 4. COMPARAISON (deux barres)
export const Comparaison: React.FC<Props<'comparaison'>> = ({scene, couleur}) => {
  const frame = useCurrentFrame();
  const max = Math.max(scene.gauche.valeur, scene.droite.valeur) || 1;
  const H = 470;
  const barre = (col: typeof scene.gauche, depart: number, coul: string) => {
    const p = progres(frame, depart, depart + 26);
    const h = Math.max(14, (col.valeur / max) * H) * p;
    return (
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', width: 300}}>
        <div style={{height: H + 90, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center'}}>
          <span style={{fontFamily: TITRE, fontWeight: 700, fontSize: 76, color: C.texte, marginBottom: 14, opacity: progres(frame, depart + 18, depart + 28)}}>
            {col.affiche}
          </span>
          <div style={{width: 210, height: h, borderRadius: '22px 22px 6px 6px', background: `linear-gradient(180deg, ${coul}, ${coul}88)`,
            boxShadow: `0 0 40px ${coul}55`}} />
        </div>
        <span style={{fontFamily: CORPS, fontWeight: 800, fontSize: 52, color: C.doux, marginTop: 20}}>{col.label}</span>
      </div>
    );
  };
  const badge = ressort(frame, 52, 180);
  return (
    <Zone>
      <MotsAnimes texte={scene.titre} depart={0} pas={2} style={{fontFamily: CORPS, fontWeight: 700, fontSize: 58, lineHeight: 1.2, color: C.texte, marginBottom: 30}} />
      <div style={{position: 'relative', display: 'flex', gap: 80, alignItems: 'flex-end'}}>
        {barre(scene.gauche, 10, '#8B95B5')}
        {barre(scene.droite, 22, couleur)}
        {scene.ecart ? (
          <div style={{position: 'absolute', top: 150, left: '74%', whiteSpace: 'nowrap', transform: `translateX(-50%) scale(${badge}) rotate(-8deg)`,
            fontFamily: TITRE, fontWeight: 700, fontSize: 84, color: C.nuit, background: couleur, padding: '8px 30px', borderRadius: 20}}>
            {scene.ecart}
          </div>
        ) : null}
      </div>
    </Zone>
  );
};

// 5. CHRONOLOGIE
export const Chronologie: React.FC<Props<'chronologie'>> = ({scene, couleur, duree}) => {
  const frame = useCurrentFrame();
  const n = scene.etapes.length;
  const pas = Math.max(12, Math.min(45, (duree - 40) / n));
  const ligne = progres(frame, 8, 8 + pas * n);
  return (
    <Zone centre={false}>
      {scene.afrique ? <div style={{marginBottom: 30}}><BadgeAfrique /></div> : null}
      {scene.titre ? <MotsAnimes texte={scene.titre} depart={0} style={{fontFamily: TITRE, fontWeight: 700, fontSize: 76, color: C.texte, marginBottom: 50}} /> : null}
      <div style={{position: 'relative', paddingLeft: 90}}>
        <div style={{position: 'absolute', left: 26, top: 20, width: 8, borderRadius: 4, background: couleur, height: `calc((100% - 150px) * ${ligne})`,
          boxShadow: `0 0 20px ${couleur}`}} />
        {scene.etapes.map((e, i) => {
          const d = 10 + i * pas;
          const s = ressort(frame, d, 150);
          return (
            <div key={i} style={{position: 'relative', marginBottom: 56, opacity: s, transform: `translateX(${(1 - s) * 60}px)`}}>
              <div style={{position: 'absolute', left: -82, top: 14, width: 44, height: 44, borderRadius: 22, background: C.nuit,
                border: `8px solid ${couleur}`, transform: `scale(${s})`}} />
              <div style={{fontFamily: TITRE, fontWeight: 700, fontSize: 72, color: couleur, lineHeight: 1}}>{e.date}</div>
              <div style={{fontFamily: CORPS, fontWeight: 600, fontSize: 54, color: C.texte, marginTop: 8}}>{e.texte}</div>
            </div>
          );
        })}
      </div>
    </Zone>
  );
};

// 6. CITATION
export const Citation: React.FC<Props<'citation'>> = ({scene, couleur}) => {
  const frame = useCurrentFrame();
  const g = ressort(frame, 0, 120);
  const nbMots = decoupe(scene.texte).length;
  const auteur = ressort(frame, 8 + nbMots * 2 + 6, 120);
  return (
    <Zone>
      <div style={{fontFamily: 'Georgia, serif', fontSize: 340, lineHeight: 0.6, height: 180, color: couleur, transform: `scale(${g}) rotate(${(1 - g) * -30}deg)`,
        textShadow: `0 0 40px ${couleur}88`}}>“</div>
      <MotsAnimes texte={scene.texte} depart={8} pas={2} style={{fontFamily: CORPS, fontWeight: 700, fontStyle: 'italic', fontSize: 70, lineHeight: 1.25,
        color: C.texte}} />
      <div style={{marginTop: 50, opacity: auteur, transform: `translateY(${(1 - auteur) * 30}px)`}}>
        <div style={{width: 90, height: 6, background: couleur, margin: '0 auto 24px', borderRadius: 3}} />
        <div style={{fontFamily: TITRE, fontWeight: 700, fontSize: 52, color: couleur}}>{scene.auteur}</div>
        {scene.role ? <div style={{fontFamily: CORPS, fontWeight: 500, fontSize: 38, color: C.doux, marginTop: 8}}>{scene.role}</div> : null}
      </div>
    </Zone>
  );
};

// 7. POINTS CLÉS (« Pour toi, ça change quoi ? »)
export const PointsCles: React.FC<Props<'pointsCles'>> = ({scene, couleur, duree}) => {
  const frame = useCurrentFrame();
  const pas = Math.max(10, Math.min(40, (duree - 30) / scene.points.length));
  return (
    <Zone centre={false}>
      {scene.afrique ? <div style={{marginBottom: 30}}><BadgeAfrique /></div> : null}
      <MotsAnimes texte={scene.titre} depart={0} style={{fontFamily: TITRE, fontWeight: 700, fontSize: 88, lineHeight: 1.1, color: C.texte, marginBottom: 56}} />
      {scene.points.map((pt, i) => {
        const d = 14 + i * pas;
        const s = ressort(frame, d, 140);
        const coche = progres(frame, d + 4, d + 14);
        return (
          <div key={i} style={{display: 'flex', alignItems: 'center', gap: 30, marginBottom: 38, opacity: s, transform: `translateX(${(1 - s) * -80}px)`}}>
            <svg width={84} height={84} viewBox="0 0 84 84" style={{flexShrink: 0}}>
              <circle cx={42} cy={42} r={38} fill={couleur} />
              <path d="M24 43 L37 56 L61 30" fill="none" stroke={C.nuit} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round"
                strokeDasharray={60} strokeDashoffset={60 * (1 - coche)} />
            </svg>
            <span style={{fontFamily: CORPS, fontWeight: 700, fontSize: 58, lineHeight: 1.2, color: C.texte}}>{pt}</span>
          </div>
        );
      })}
    </Zone>
  );
};

// 8. FIN : question au public, abonnement, sources — 4 mises en scène qui tournent (jamais la même deux vidéos de suite)
//   fil    : les gestes (like, commentaire, abonnement) dessinés dans le style de narration du jour ;
//   bulle  : une grande bulle de commentaire où la question s'écrit lettre par lettre ;
//   recap  : les titres de la vidéo en cartes numérotées, puis la question ;
//   bouton : un gros bouton « S'abonner » qui se fait cliquer et une cloche qui sonne.
export const STYLES_FIN = ['fil', 'bulle', 'recap', 'bouton'] as const;
const GESTES = [
  [{icone: 'thumb-up', texte: 'Like'}, {icone: 'messages', texte: 'Ton avis en commentaire'}, {icone: 'bell', texte: 'Abonne-toi'}],
  [{icone: 'messages', texte: 'Réponds en commentaire'}, {icone: 'user-plus', texte: 'Partage à un ami'}, {icone: 'bell', texte: 'Active la cloche'}],
  [{icone: 'heart-handshake', texte: 'Soutiens la chaîne'}, {icone: 'messages', texte: 'Donne ton avis'}, {icone: 'star', texte: 'Abonne-toi'}],
];
const Sources: React.FC<{sources: Source[]; frame: number}> = ({sources, frame}) => (sources.length ? (
  <div style={{position: 'absolute', bottom: -10, left: 0, right: 0, textAlign: 'center', opacity: progres(frame, 30, 44), fontFamily: CORPS, fontSize: 28, color: C.doux}}>
    Sources : {sources.map((x) => x.nom).join(' · ')}
  </div>
) : null);

export const Fin: React.FC<Props<'fin'> & {sources: Source[]; compte: string; variante?: number; titres?: string[]}> = (
  {scene, couleur, sources, compte, duree, narration = 'fil', variante = 0, titres = [], piste},
) => {
  const frame = useCurrentFrame();
  const style = STYLES_FIN[((variante % STYLES_FIN.length) + STYLES_FIN.length) % STYLES_FIN.length];
  const cadre = {position: 'absolute' as const, top: ZONE.haut - 40, left: 80, right: 80, height: ZONE.bas - ZONE.haut + 60};
  const question = (taille = 70) => <MotsAnimes texte={scene.titre} depart={0} style={{fontFamily: TITRE, fontWeight: 700, fontSize: taille, lineHeight: 1.1, color: C.texte, marginBottom: 10}} />;
  const nomCompte = (d = 10) => <div style={{fontFamily: CORPS, fontWeight: 600, fontSize: 36, color: couleur, opacity: progres(frame, d, d + 10)}}>{compte}</div>;

  if (style === 'bulle') {
    // la question s'écrit dans une bulle de commentaire, puis un cœur apparaît
    const n = Math.floor(progres(frame, 8, Math.max(30, duree * 0.45)) * scene.titre.length);
    const s = ressort(frame, 2, 110);
    const coeur = ressort(frame, Math.max(34, duree * 0.5), 160);
    return (
      <div style={cadre}>
        <div style={{fontFamily: CORPS, fontWeight: 800, fontSize: 32, letterSpacing: 5, color: couleur, opacity: progres(frame, 0, 10)}}>À TOI LA PAROLE</div>
        <div style={{position: 'relative', marginTop: 50, padding: '50px 56px', borderRadius: 48, background: 'rgba(255,255,255,0.06)', border: `4px solid ${couleur}`,
          transform: `scale(${0.85 + 0.15 * s})`, opacity: s, transformOrigin: 'left bottom'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 22, marginBottom: 26}}>
            <Dessin nom="messages" taille={70} progres={progres(frame, 4, 20)} couleur={couleur} />
            <span style={{fontFamily: CORPS, fontWeight: 600, fontSize: 34, color: C.doux}}>Ton commentaire</span>
          </div>
          <div style={{fontFamily: TITRE, fontWeight: 700, fontSize: 66, lineHeight: 1.15, color: C.texte, minHeight: 160}}>
            {scene.titre.slice(0, n)}<span style={{opacity: Math.floor(frame / 8) % 2 ? 1 : 0, color: couleur}}>|</span>
          </div>
          <div style={{position: 'absolute', left: 70, bottom: -46, width: 0, height: 0, borderLeft: '30px solid transparent', borderRight: '30px solid transparent', borderTop: `46px solid ${couleur}`}} />
          <div style={{position: 'absolute', right: 40, bottom: -60, transform: `scale(${coeur})`}}>
            <Dessin nom="heart-handshake" taille={110} progres={coeur} couleur={couleur} />
          </div>
        </div>
        <div style={{marginTop: 120}}>{nomCompte(20)}</div>
        <Sources sources={sources} frame={frame} />
      </div>
    );
  }

  if (style === 'recap' && titres.length) {
    // les titres de la vidéo défilent en cartes numérotées, puis la question
    const pas = Math.max(8, Math.min(16, (duree * 0.4) / titres.length));
    const finCartes = 6 + titres.length * pas;
    return (
      <div style={cadre}>
        <div style={{fontFamily: CORPS, fontWeight: 800, fontSize: 32, letterSpacing: 5, color: couleur, opacity: progres(frame, 0, 10), marginBottom: 26}}>EN RÉSUMÉ</div>
        {titres.slice(0, 5).map((t, i) => {
          const e = ressort(frame, 6 + i * pas, 140);
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 24, marginBottom: 20, padding: '18px 24px', borderRadius: 24, background: 'rgba(255,255,255,0.06)',
              opacity: e, transform: `translateX(${(1 - e) * 120}px)`}}>
              <div style={{flexShrink: 0, width: 62, height: 62, borderRadius: 31, background: couleur, color: C.nuit, fontFamily: TITRE, fontWeight: 700, fontSize: 36,
                display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{i + 1}</div>
              <span style={{fontFamily: CORPS, fontWeight: 600, fontSize: titres.length > 3 ? 34 : 40, lineHeight: 1.2, color: C.texte}}>{t}</span>
            </div>
          );
        })}
        <div style={{marginTop: 30, opacity: progres(frame, finCartes, finCartes + 12)}}>
          <div style={{fontFamily: TITRE, fontWeight: 700, fontSize: 60, lineHeight: 1.1, color: couleur}}>{scene.titre}</div>
        </div>
        <Sources sources={sources} frame={frame} />
      </div>
    );
  }

  if (style === 'bouton') {
    // un curseur vient cliquer « S'abonner », le bouton devient « Abonné » et la cloche sonne
    const t0 = Math.max(26, duree * 0.35);
    const arrivee = progres(frame, t0 - 18, t0);
    const clic = frame >= t0;
    const appui = clic ? 1 - 0.08 * Math.max(0, 1 - (frame - t0) / 6) : 1;
    const cloche = clic ? Math.sin((frame - t0) / 2.2) * 22 * Math.max(0, 1 - (frame - t0) / 40) : 0;
    return (
      <div style={cadre}>
        {question(72)}
        <div style={{position: 'relative', marginTop: 90, display: 'flex', alignItems: 'center', gap: 40}}>
          <div style={{padding: '34px 70px', borderRadius: 70, fontFamily: TITRE, fontWeight: 700, fontSize: 64, letterSpacing: 1,
            background: clic ? 'rgba(255,255,255,0.12)' : couleur, color: clic ? C.texte : C.nuit, transform: `scale(${appui * ressort(frame, 8, 120)})`,
            boxShadow: clic ? 'none' : `0 0 50px ${couleur}`}}>
            {clic ? 'ABONNÉ ✓' : 'S’ABONNER'}
          </div>
          <div style={{transform: `rotate(${cloche}deg)`, transformOrigin: '50% 10%', opacity: progres(frame, 12, 22)}}>
            <Dessin nom="bell" taille={120} progres={progres(frame, 12, 30)} couleur={couleur} />
          </div>
          <svg width={80} height={100} viewBox="0 0 80 100" style={{position: 'absolute', left: 400 + (1 - arrivee) * 260, top: 105 + (1 - arrivee) * 220, opacity: arrivee}}>
            <path d="M8 4 L8 78 L26 62 L40 94 L54 88 L40 56 L66 56 Z" fill={C.texte} stroke={C.nuit} strokeWidth={5} strokeLinejoin="round" />
          </svg>
        </div>
        <div style={{marginTop: 90}}>{nomCompte(14)}</div>
        <Sources sources={sources} frame={frame} />
      </div>
    );
  }

  // « fil » (et recap sans titres) : les gestes dessinés dans le style de narration du jour
  return (
    <div style={cadre}>
      {question(70)}
      {nomCompte(10)}
      <div style={{position: 'relative', height: 720, marginTop: 10}}>
        <Narration style={narration} etapes={GESTES[Math.floor(variante / STYLES_FIN.length) % GESTES.length]} couleur={couleur} duree={duree} piste={piste} titre={scene.titre} />
      </div>
      <Sources sources={sources} frame={frame} />
    </div>
  );
};
