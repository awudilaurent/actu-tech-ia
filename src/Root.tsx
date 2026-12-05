import React from 'react';
import {Composition} from 'remotion';
import config from '../config.json';
import exemple from '../data/exemple.json';
import {ActuProps, ActuVideo} from './ActuVideo';
import {calculer, FPS} from './timing';
import {BanniereTech, LogoTech} from './Marque';
import type {Script} from './types';
import {ChocVideo, DUREE_CHOC} from './Choc';

const defaut: ActuProps = {...(exemple as Script), nom: config.nom, compte: config.compte, voix: null, musique: null};

export const Root: React.FC = () => (
  <>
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
