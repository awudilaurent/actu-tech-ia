import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, interpolate, Sequence, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/700-italic.css';
import '@fontsource/space-grotesk/700.css';
import {Fond, FONDS_TECH} from './Fond';
import {profilDuJour, ProfilPersonnage} from './Illustrations';
import {Chiffre, Chronologie, Citation, Comparaison, Entreprise, Fin, PointsCles, TitreChoc, TitreInfo} from './Gabarits';
import {BandeauSource, BarreHaut, SousTitres, Tampon} from './Habillage';
import {accent, C} from './theme';
import {calculer, MARGE_VOIX, Piste, TRANSITION} from './timing';
import type {Scene, Script, Source} from './types';

export type ActuProps = Script & {
  nom: string;
  compte: string;
  voix: (Piste | null)[] | null;
  musique: string | null;
  personnage?: string; // graine du présentateur (par défaut : la date)
  decor?: string; // décor du fond (par défaut : rotation quotidienne)
};

export const couleurScene = (s: Scene) => (s.afrique ? C.afrique : accent(s.info));

const Gabarit: React.FC<{scene: Scene; couleur: string; duree: number; sources: Source[]; compte: string; graine: string; profil: ProfilPersonnage}> = ({scene, ...p}) => {
  switch (scene.gabarit) {
    case 'titreChoc': return <TitreChoc scene={scene} {...p} />;
    case 'titreInfo': return <TitreInfo scene={scene} {...p} />;
    case 'entreprise': return <Entreprise scene={scene} {...p} />;
    case 'chiffre': return <Chiffre scene={scene} {...p} />;
    case 'comparaison': return <Comparaison scene={scene} {...p} />;
    case 'chronologie': return <Chronologie scene={scene} {...p} />;
    case 'citation': return <Citation scene={scene} {...p} />;
    case 'pointsCles': return <PointsCles scene={scene} {...p} />;
    case 'fin': return <Fin scene={scene} {...p} />;
  }
};

// Sortie de scène : léger fondu + recul
const Sortie: React.FC<{duree: number; children: React.ReactNode}> = ({duree, children}) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [duree - TRANSITION, duree], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return <AbsoluteFill style={{opacity: o, transform: `scale(${0.96 + 0.04 * o})`}}>{children}</AbsoluteFill>;
};

export const ActuVideo: React.FC<ActuProps> = (props) => {
  const frame = useCurrentFrame();
  const [handle] = React.useState(() => delayRender('polices'));
  React.useEffect(() => {
    Promise.all([
      document.fonts.load('700 80px "Space Grotesk"'),
      document.fonts.load('800 80px "Inter"'),
      document.fonts.load('italic 700 80px "Inter"'),
    ]).finally(() => continueRender(handle));
  }, [handle]);

  const {scenes} = props;
  // Chaque jour : un présentateur différent et un décor différent
  const profil = profilDuJour(props.personnage ?? props.date);
  const numJour = Math.floor(new Date(`${props.date}T12:00:00Z`).getTime() / 86400000) || 0;
  const decor = props.decor ?? FONDS_TECH[numJour % FONDS_TECH.length];
  const t = calculer(scenes, props.voix);
  const couleurs = scenes.map(couleurScene);
  const bornes = t.debuts.map((d, i) => (i === 0 ? 0 : d + 4));
  const nbInfos = Math.max(0, ...scenes.map((s) => s.info ?? 0));
  const sources = scenes.map((s) => s.source).filter((s): s is Source => !!s)
    .filter((s, i, tab) => tab.findIndex((x) => x.nom === s.nom) === i);
  const dateAffichee = new Date(`${props.date}T12:00:00Z`).toLocaleDateString('fr-FR', {day: 'numeric', month: 'long'});
  const sceneCourante = Math.max(0, t.debuts.filter((d) => d <= frame).length - 1);
  const courante = scenes[sceneCourante];

  return (
    <AbsoluteFill style={{backgroundColor: C.nuit}}>
      <Fond couleurs={couleurs} bornes={bornes} graine={props.date} variante={decor} />

      {props.musique ? <Audio src={staticFile(props.musique)} volume={0.12} loop /> : null}

      {scenes.map((s, i) => (
        <Sequence key={i} from={t.debuts[i]} durationInFrames={t.durees[i]} name={`${i + 1}. ${s.gabarit}`}>
          <Sortie duree={t.durees[i]}>
            <Gabarit scene={s} couleur={couleurs[i]} duree={t.durees[i]} sources={sources} compte={props.compte} graine={props.date} profil={profil} />
            {t.pistes[i] ? <SousTitres piste={t.pistes[i]!} couleur={couleurs[i]} /> : null}
            {s.source ? <BandeauSource source={s.source} couleur={couleurs[i]} /> : null}
          </Sortie>
          {props.voix?.[i] ? <Sequence from={MARGE_VOIX}><Audio src={staticFile(props.voix[i]!.src)} /></Sequence> : null}
        </Sequence>
      ))}

      <BarreHaut nom={props.nom} date={dateAffichee} info={courante?.info} nbInfos={nbInfos} couleur={couleurs[sceneCourante]}
        avance={frame / Math.max(1, t.total - 1)} />
      {props.statut === 'exemple' || props.statut === 'brouillon' || !props.statut ? <Tampon statut={props.statut ?? 'brouillon'} /> : null}
    </AbsoluteFill>
  );
};
