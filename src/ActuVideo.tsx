import React from 'react';
import {AbsoluteFill, Audio, Easing, continueRender, delayRender, interpolate, Sequence, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/700-italic.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/montserrat/800.css';
import '@fontsource/poppins/700.css';
import '@fontsource/sora/700.css';
import {Fond, FONDS_TECH} from './Fond';
import {FondPhotos} from './FondPhotos';
import {STYLES_NARRATION, StyleNarration} from './Narrations';
import {profilDuJour, ProfilPersonnage} from './Illustrations';
import {Chiffre, Chronologie, Citation, Comparaison, Entreprise, Fin, PointsCles, TitreChoc, TitreInfo} from './Gabarits';
import {BandeauSource, BarreHaut, SOUS_TITRES, SousTitres, Tampon} from './Habillage';
import {accentEdition, AMBIANCES, appliquerAmbiance, C, STYLE} from './theme';
import {calculer, MARGE_VOIX, Piste, TRANSITION} from './timing';
import type {Scene, Script, Source} from './types';
import {FormatVideo, FORMATS, Format} from './Formats';
import {appliquerHabillage, BarreHabillage, CadreScene, Defilant, FondHabillage, MainBalayage} from './Styles';

export type ActuProps = Script & {
  nom: string;
  compte: string;
  voix: (Piste | null)[] | null;
  musique: string | null;
  personnage?: string; // graine du présentateur (par défaut : la date)
  decor?: string; // décor du fond (par défaut : rotation quotidienne)
  narration?: string; // style de narration (par défaut : rotation quotidienne)
  ambiance?: string; // couleurs et police (par défaut : rotation quotidienne)
  photos?: (string | null)[] | null; // vraies photos en fond, une par scène (essai)
  sousTitres?: string; // style des sous-titres (voir SOUS_TITRES dans Habillage.tsx)
  main?: boolean; // avec un nouveau format : une vraie main écrit les éléments
  format?: string; // façon de raconter (voir src/Formats.tsx) ; par défaut « actuel »
  habillage?: string; // mise en page complète (voir src/Styles.tsx) ; par défaut « nuit », le style d'origine
};

export const couleurScene = (s: Scene, edition?: string) => (s.afrique ? C.afrique : accentEdition(edition, s.info));
// Décalage pour que les 3 vidéos d'un même jour n'aient ni le même décor, ni la même narration, ni les mêmes mouvements
const DECALAGE: Record<string, number> = {matin: 0, midi: 1, soir: 2};

const Gabarit: React.FC<{scene: Scene; couleur: string; duree: number; sources: Source[]; compte: string; graine: string; profil: ProfilPersonnage; piste?: Piste | null; narration: StyleNarration; variante: number; titres: string[]}> = ({scene, ...p}) => {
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

// Caméra : chaque scène a son mouvement (avance, recule, glisse) + sortie en fondu
const MOUVEMENTS = ['avance', 'gauche', 'recule', 'droite'] as const;
const Camera: React.FC<{duree: number; mouvement: string; children: React.ReactNode}> = ({duree, mouvement, children}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, duree], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const o = interpolate(frame, [duree - TRANSITION, duree], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const echelle = mouvement === 'avance' ? 1 + p * 0.06 : mouvement === 'recule' ? 1.06 - p * 0.06 : 1.03;
  const x = mouvement === 'gauche' ? 24 - p * 48 : mouvement === 'droite' ? -24 + p * 48 : 0;
  const entree = interpolate(frame, [0, 12], [140, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const sortie = interpolate(frame, [duree - TRANSITION - 4, duree], [0, -180], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.cubic)});
  return <AbsoluteFill style={{opacity: o, transform: `translate(${x}px, ${entree + sortie}px) scale(${echelle})`}}>{children}</AbsoluteFill>;
};

// Habillage d'origine : la caméra ; sinon le cadre propre à l'habillage
const Cadre: React.FC<{origine: boolean; duree: number; index: number; mouvement: string; children: React.ReactNode}> = ({origine, duree, index, mouvement, children}) =>
  origine ? <Camera duree={duree} mouvement={mouvement}>{children}</Camera> : <CadreScene duree={duree} index={index}>{children}</CadreScene>;

export const ActuVideo: React.FC<ActuProps> = (props) => {
  const frame = useCurrentFrame();
  const [handle] = React.useState(() => delayRender('polices'));
  React.useEffect(() => {
    Promise.all([
      document.fonts.load('700 80px "Space Grotesk"'),
      document.fonts.load('800 80px "Montserrat"'),
      document.fonts.load('700 80px "Poppins"'),
      document.fonts.load('700 80px "Sora"'),
      document.fonts.load('800 80px "Inter"'),
      document.fonts.load('italic 700 80px "Inter"'),
      document.fonts.load('700 60px "Caveat"'),
      document.fonts.load('900 80px "Playfair Display"'),
      document.fonts.load('700 60px "JetBrains Mono"'),
    ]).finally(() => continueRender(handle));
  }, [handle]);

  const {scenes} = props;
  // Chaque jour : un présentateur différent et un décor différent
  const profil = profilDuJour(props.personnage ?? props.date);
  const numJour = (Math.floor(new Date(`${props.date}T12:00:00Z`).getTime() / 86400000) || 0) + (DECALAGE[props.edition ?? 'matin'] ?? 0);
  const decor = props.decor ?? FONDS_TECH[numJour % FONDS_TECH.length];
  // ambiance du jour (couleurs + police des titres) : décalée d'un cran tous les 5 jours pour ne pas toujours tomber avec le même décor
  const iAmbiance = props.ambiance ? Math.max(0, AMBIANCES.findIndex((a) => a.nom === props.ambiance)) : numJour + Math.floor(numJour / 5);
  appliquerAmbiance(iAmbiance);
  const hab = appliquerHabillage(props.habillage);
  const origine = hab === 'nuit';
  // style de narration du jour (fil, carte mentale, frise, tableau blanc) : jamais le même deux jours de suite
  const narration: StyleNarration = hab === 'tableau' ? 'tableau' : (props.narration as StyleNarration | undefined) ?? STYLES_NARRATION[numJour % STYLES_NARRATION.length];
  const t = calculer(scenes, props.voix);
  const couleurs = scenes.map((s) => couleurScene(s, props.edition));
  const bornes = t.debuts.map((d, i) => (i === 0 ? 0 : d + 4));
  const nbInfos = Math.max(0, ...scenes.map((s) => s.info ?? 0));
  const sources = scenes.map((s) => s.source).filter((s): s is Source => !!s)
    .filter((s, i, tab) => tab.findIndex((x) => x.nom === s.nom) === i);
  const dateAffichee = new Date(`${props.date}T12:00:00Z`).toLocaleDateString('fr-FR', {day: 'numeric', month: 'long'});
  const sceneCourante = Math.max(0, t.debuts.filter((d) => d <= frame).length - 1);
  const courante = scenes[sceneCourante];

  // Rotation : chaque édition (matin, midi, soir) prend le format suivant parmi les 7 ;
  // d'un tour à l'autre, un même format alterne sans main / avec la main qui écrit. « format » ou « main » dans le script imposent.
  const edi = ({matin: 0, midi: 1, soir: 2} as Record<string, number>)[props.edition ?? 'matin'] ?? 0;
  const tour = (Math.floor(new Date(`${props.date}T12:00:00Z`).getTime() / 86400000) || 0) * 3 + edi;
  const format = (FORMATS as readonly string[]).includes(props.format ?? '') ? (props.format as Format) : FORMATS[((tour % FORMATS.length) + FORMATS.length) % FORMATS.length];
  const avecMain = props.main ?? Math.floor(tour / FORMATS.length) % 2 === 1;
  // style des sous-titres : imposé, sinon il tourne avec les nouveaux formats (le format actuel garde le sien)
  STYLE.st = (SOUS_TITRES as readonly string[]).includes(props.sousTitres ?? '') ? props.sousTitres! : format === 'actuel' ? 'surligne' : SOUS_TITRES[((numJour * 5) % SOUS_TITRES.length + SOUS_TITRES.length) % SOUS_TITRES.length];
  if (format !== 'actuel') {
    const dateLongue = new Date(`${props.date}T12:00:00Z`).toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'});
    return (
      <AbsoluteFill style={{backgroundColor: '#000'}}>
        <FormatVideo format={format} c={{scenes, debuts: t.debuts, durees: t.durees, pistes: t.pistes, total: t.total, couleurs, nom: props.nom, compte: props.compte,
          date: props.date, dateLongue, edition: props.edition, sources, profil, main: avecMain}} />
        {props.musique ? <Audio src={staticFile(props.musique)} volume={(f) =>
          interpolate(f, [0, 20, t.total - 40, t.total], [0, 0.06, 0.06, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} loop /> : null}
        {scenes.map((s, i) => (props.voix?.[i] ? (
          <Sequence key={i} from={t.debuts[i] + MARGE_VOIX} durationInFrames={t.durees[i]}><Audio src={staticFile(props.voix[i]!.src)} /></Sequence>
        ) : null))}
        {props.statut === 'exemple' || props.statut === 'brouillon' || !props.statut ? <Tampon statut={props.statut ?? 'brouillon'} /> : null}
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{backgroundColor: C.nuit}}>
      {origine ? <Fond couleurs={couleurs} bornes={bornes} graine={props.date} variante={decor} /> : <FondHabillage couleur={couleurs[sceneCourante]} total={t.total} />}
      {props.photos?.length && ['nuit', 'jt', 'ecran'].includes(hab) ? <FondPhotos photos={props.photos} plans={t.debuts} voile={C.nuit} teinte={couleurs[sceneCourante]} /> : null}

      {props.musique ? <Audio src={staticFile(props.musique)} volume={(f) =>
        interpolate(f, [0, 20, t.total - 40, t.total], [0, 0.06, 0.06, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})} loop /> : null}

      {scenes.map((s, i) => (
        <Sequence key={i} from={t.debuts[i]} durationInFrames={t.durees[i]} name={`${i + 1}. ${s.gabarit}`}>
          <Cadre origine={origine} duree={t.durees[i]} index={i} mouvement={MOUVEMENTS[(i + numJour) % MOUVEMENTS.length]}>
            <Gabarit scene={s} couleur={couleurs[i]} duree={t.durees[i]} sources={sources} compte={props.compte} graine={props.date} profil={profil} piste={t.pistes[i]} narration={narration}
              variante={numJour} titres={scenes.filter((x) => x.gabarit === 'titreInfo').map((x) => (x as {titre: string}).titre)} />
            {t.pistes[i] ? <SousTitres piste={t.pistes[i]!} couleur={couleurs[i]} /> : null}
            {s.source && hab !== 'jt' ? <BandeauSource source={s.source} couleur={couleurs[i]} /> : null}
            {hab === 'tableau' && s.gabarit !== 'titreInfo' ? <MainBalayage lignes={s.gabarit === 'fin' ? 3 : 4} /> : null}
          </Cadre>
          {props.voix?.[i] ? <Sequence from={MARGE_VOIX}><Audio src={staticFile(props.voix[i]!.src)} /></Sequence> : null}
        </Sequence>
      ))}

      {hab === 'jt' ? <Defilant couleur={couleurs[sceneCourante]} textes={[...scenes.filter((x) => x.gabarit === 'titreInfo').map((x) => (x as {titre: string}).titre),
        ...sources.map((x) => `Source : ${x.nom}`)]} /> : null}
      {origine ? <BarreHaut nom={props.nom} edition={props.edition} date={dateAffichee} info={courante?.info} nbInfos={nbInfos} couleur={couleurs[sceneCourante]}
        avance={frame / Math.max(1, t.total - 1)} /> : <BarreHabillage nom={props.nom} edition={props.edition} date={dateAffichee} info={courante?.info} nbInfos={nbInfos}
        couleur={couleurs[sceneCourante]} nbScenes={scenes.length} scene={sceneCourante}
        avance={hab === 'cartes' ? (frame - t.debuts[sceneCourante]) / Math.max(1, t.durees[sceneCourante]) : frame / Math.max(1, t.total - 1)} />}
      {props.statut === 'exemple' || props.statut === 'brouillon' || !props.statut ? <Tampon statut={props.statut ?? 'brouillon'} /> : null}
    </AbsoluteFill>
  );
};
