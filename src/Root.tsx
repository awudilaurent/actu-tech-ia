import React from 'react';
import {Composition} from 'remotion';
import config from '../config.json';
import exemple from '../data/exemple.json';
import {ActuProps, ActuVideo} from './ActuVideo';
import {calculer, FPS} from './timing';
import {BanniereTech, LogoTech} from './Marque';
import type {Script} from './types';
import {ChocVideo, DUREE_CHOC} from './Choc';
import {Vrai} from './Vrai';
import {TechLong} from './long/TechLong';

const defaut: ActuProps = {...(exemple as Script), nom: config.nom, compte: config.compte, voix: null, musique: null};

export const Root: React.FC = () => (
  <>
  {/* vidéos paysage de 3 minutes (scripts/long.mjs) */}
  <Composition id="TechLong" component={TechLong as any} width={1920} height={1080} fps={FPS} durationInFrames={300}
    defaultProps={{plans: [], sections: [], musique: null, compte: config.compte, total: 300}}
    calculateMetadata={({props}: any) => ({durationInFrames: Math.max(30, props.total)})} />
  {/* « La tech en vrai » : une petite scène drôle et une astuce (scripts/vrai.mjs) */}
  <Composition id="Vrai" component={Vrai} width={1080} height={1920} fps={FPS} durationInFrames={300} defaultProps={{scenes: [], voix: null}}
    calculateMetadata={({props}: any) => ({durationInFrames: Math.max(30, calculer(props.scenes, props.voix).total)})} />
  <Composition id="Logo" component={LogoTech} width={800} height={800} fps={FPS} durationInFrames={1} />
  <Composition id="Banniere" component={BanniereTech} width={2048} height={1152} fps={FPS} durationInFrames={1} />
  <Composition id="ChocImage" component={ChocVideo} width={1080} height={1350} fps={FPS} durationInFrames={DUREE_CHOC}
    defaultProps={{date: '2026-12-05', nom: config.nom, compte: config.compte, musique: null,
      scenes: [{titre: 'Un exemple de phrase choc pour la vidéo', motCle: 'choc', contexte: 'Une ligne de contexte.', valeur: 300, suffixe: 'millions de dollars'}]}} />
  <Composition id="Choc" component={ChocVideo} width={1080} height={1920} fps={FPS} durationInFrames={DUREE_CHOC}
    defaultProps={{date: '2026-12-05', nom: config.nom, compte: config.compte, musique: null,
      scenes: [{titre: 'Un exemple de phrase choc pour la vidéo', motCle: 'choc', contexte: 'Une ligne de contexte.', valeur: 300, suffixe: 'millions de dollars'}]}} />
  <Composition
    id="Actu"
    component={ActuVideo}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={calculer(defaut.scenes).total}
    defaultProps={defaut}
    calculateMetadata={({props}) => ({durationInFrames: calculer(props.scenes, props.voix).total})}
  />
  </>
);
