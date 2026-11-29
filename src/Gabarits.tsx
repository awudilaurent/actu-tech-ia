// Les gabarits de motion design. Chacun reçoit sa scène (voir src/types.ts), la couleur de l'info
// et sa durée en images. Tout est dessiné en code : aucune image ni logo externe.
import React from 'react';
import {Easing, interpolate, useCurrentFrame, random} from 'remotion';
import {BadgeAfrique, ZONE} from './Habillage';
import {C, CORPS, progres, ressort, TITRE} from './theme';
import {decoupe} from './timing';
import {Personnage, Pose, ProfilPersonnage} from './Illustrations';
import {Emoji, emojiObjet, emojiReaction, NomEmoji} from './Emoji';
import type {Scene, Source} from './types';

type Props<G extends Scene['gabarit']> = {scene: Extract<Scene, {gabarit: G}>; couleur: string; duree: number; graine?: string; profil?: ProfilPersonnage};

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
  const reaction = emojiReaction(`${graine}-choc`);
  return (
    <Zone>
      <div style={{position: 'absolute', right: -30, top: -150, transform: `rotate(${Math.sin(frame / 8) * 8}deg)`}}><Emoji nom={reaction} taille={190} depart={14} /></div>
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

// 1 bis. TITRE D'INFO en « mini-film » de 3 plans :
//   plan 1 : l'émoji animé du sujet en grand, la caméra avance ;
//   plan 2 : il glisse sur le côté, le présentateur du jour entre en marchant et le montre, une réaction apparaît ;
//   plan 3 : la caméra resserre sur le titre.
export const TitreInfo: React.FC<Props<'titreInfo'>> = ({scene, couleur, duree, graine = 'x', profil}) => {
  const frame = useCurrentFrame();
  const g = `${graine}-${scene.info}`;
  const p2 = Math.round(duree * 0.34), p3 = Math.round(duree * 0.7);
  const trait = progres(frame, 2, 16);
  const nbMots = decoupe(scene.titre).length;
  const taille = nbMots > 12 ? 58 : nbMots > 8 ? 66 : 76;
  const objet = (scene.illustration as NomEmoji | undefined) ?? emojiObjet(`${scene.titre} ${scene.voix ?? ''}`, g);
  const reaction = emojiReaction(g);
  const POSES: Pose[] = ['pointe', 'telephone', 'idee', 'hanches', 'salut'];
  const pose = (scene.pose as Pose | undefined) ?? POSES[(Math.floor(random(`${graine}-pose`) * POSES.length) + (scene.info ?? 0)) % POSES.length];
  const cote = (scene.info ?? 0) % 2 === 1 ? 1 : -1; // le présentateur arrive par la droite (1) ou la gauche (-1)

  // Plan 1 → 2 : l'objet passe du centre (grand) au côté opposé (moyen)
  const glisse = interpolate(frame, [p2 - 6, p2 + 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});
  const tailleObjet = interpolate(glisse, [0, 1], [430, 300]);
  const xObjet = interpolate(glisse, [0, 1], [0, -cote * 230]);
  // Le présentateur entre en marchant (plan 2)
  const marche = interpolate(frame, [p2, p2 + 22], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const pas = marche > 0.02 ? Math.sin(frame / 2.2) * 6 : 0;
  // Plan 3 : resserrement sur le titre
  const serre = interpolate(frame, [p3, p3 + 18], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});

  return (
    <Zone centre={false}>
      <div style={{position: 'relative', width: '100%', height: 440, marginBottom: 20, transform: `translateY(${serre * -40}px) scale(${1 - serre * 0.12})`, transformOrigin: '50% 0%', opacity: 1 - serre * 0.35}}>
        <div style={{position: 'absolute', left: '50%', bottom: 0, transform: `translateX(calc(-50% + ${xObjet}px))`}}>
          <div style={{position: 'absolute', inset: '15%', borderRadius: '50%', background: couleur, opacity: 0.18, filter: 'blur(40px)'}} />
          <Emoji nom={objet} taille={tailleObjet} depart={2} />
        </div>
        {profil && frame >= p2 - 2 ? (
          <div style={{position: 'absolute', left: '50%', bottom: 0, transform: `translateX(calc(-50% + ${cote * 170 + cote * marche * 520}px)) translateY(${-Math.abs(pas)}px)`}}>
            <Personnage profil={profil} pose={marche > 0.3 ? 'hanches' : pose} parle depart={p2 - 2} taille={430} miroir={cote === 1} />
            <div style={{position: 'absolute', top: -95, left: cote === 1 ? -60 : 170}}>
              <Emoji nom={reaction} taille={130} depart={p2 + 26} />
            </div>
          </div>
        ) : null}
      </div>
      <div style={{transform: `scale(${1 + serre * 0.08})`, transformOrigin: '0% 50%'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 20, marginBottom: 18}}>
          {scene.afrique ? <BadgeAfrique /> : null}
          <div style={{fontFamily: CORPS, fontWeight: 800, fontSize: 34, letterSpacing: 5, color: couleur, opacity: progres(frame, 0, 10)}}>
            {(scene.surtitre ?? (scene.info ? `INFO ${scene.info}` : 'INFO')).toUpperCase()}
          </div>
        </div>
        <div style={{width: `${trait * 200}px`, height: 10, borderRadius: 5, background: couleur, marginBottom: 24, boxShadow: `0 0 24px ${couleur}`}} />
        <MotsAnimes texte={scene.titre} depart={6} pas={2} style={{fontFamily: TITRE, fontWeight: 700, fontSize: taille, lineHeight: 1.12, color: C.texte}} />
      </div>
    </Zone>
  );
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
      <div style={{position: 'absolute', right: 0, top: 20}}><Emoji nom={emojiObjet(`${scene.suffixe ?? ''} ${scene.legende ?? ''} ${scene.voix ?? ''}`, `${graine}-ch`)} taille={190} depart={8} /></div>
      <div style={{position: 'absolute', left: 0, bottom: 120}}><Emoji nom="fete" taille={200} depart={40} /></div>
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
          {scene.suffixe ? <span style={{fontFamily: CORPS, fontWeight: 800, fontSize: 64, color: couleur, marginTop: 10}}>{scene.suffixe}</span> : null}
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

// 8. FIN : question au public, abonnement, sources du jour
export const Fin: React.FC<Props<'fin'> & {sources: Source[]; compte: string}> = ({scene, couleur, sources, compte, profil}) => {
  const frame = useCurrentFrame();
  const bouton = ressort(frame, 14, 150);
  const pulse = 1 + 0.05 * Math.sin(frame / 5);
  return (
    <Zone>
      <MotsAnimes texte={scene.titre} depart={0} style={{fontFamily: TITRE, fontWeight: 700, fontSize: 84, lineHeight: 1.1, color: C.texte}} />
      <div style={{marginTop: 30, display: 'flex', alignItems: 'center', gap: 10}}>
        {profil ? <Personnage profil={profil} pose="salut" depart={6} taille={380} /> : null}
        <div style={{position: 'absolute', right: 30, top: 380, transform: `rotate(${Math.sin(frame / 3) * 14}deg)`}}><Emoji nom="cloche" taille={150} depart={24} /></div>
        <div style={{transform: `scale(${bouton * pulse})`, fontFamily: TITRE, fontWeight: 700, fontSize: 56, color: C.nuit,
          background: couleur, padding: '22px 52px', borderRadius: 60, boxShadow: `0 0 50px ${couleur}88`}}>
          ABONNE-TOI
        </div>
      </div>
      <div style={{marginTop: 22, fontFamily: CORPS, fontWeight: 600, fontSize: 40, color: C.doux, opacity: progres(frame, 20, 30)}}>{compte}</div>
      {sources.length ? (
        <div style={{marginTop: 50, opacity: progres(frame, 26, 40)}}>
          <div style={{fontFamily: CORPS, fontWeight: 800, fontSize: 32, letterSpacing: 4, color: couleur, marginBottom: 14}}>SOURCES DU JOUR</div>
          {sources.map((s, i) => (
            <div key={i} style={{fontFamily: CORPS, fontWeight: 500, fontSize: 36, color: C.texte, lineHeight: 1.5}}>
              {s.nom}{s.date ? ` · ${s.date}` : ''}
            </div>
          ))}
        </div>
      ) : null}
    </Zone>
  );
};
