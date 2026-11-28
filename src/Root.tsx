import React from 'react';
import {Composition} from 'remotion';
import config from '../config.json';
import exemple from '../data/exemple.json';
import {ActuProps, ActuVideo} from './ActuVideo';
import {calculer, FPS} from './timing';
import type {Script} from './types';

const defaut: ActuProps = {...(exemple as Script), nom: config.nom, compte: config.compte, voix: null, musique: null};

export const Root: React.FC = () => (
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
);
