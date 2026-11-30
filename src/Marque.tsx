// Identité visuelle de la chaîne : logo (800×800) et bannière YouTube (2048×1152).
// Même univers que les vidéos : nuit tech, cyan, dessins au trait reliés par une ligne.
// Rendu : node scripts/marque.mjs → out/marque/
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import '@fontsource/space-grotesk/700.css';
import React from 'react';
import {AbsoluteFill, continueRender, delayRender} from 'remotion';
import {Dessin} from './FilNarratif';
import {C} from './theme';

const CYAN = '#22D3EE', VIOLET = '#A78BFA', ORANGE = '#FFB020';
const useFonts = () => {
  const [h] = React.useState(() => delayRender('polices'));
  React.useEffect(() => {
    Promise.all([document.fonts.load('700 80px "Space Grotesk"'), document.fonts.load('800 80px "Inter"')]).finally(() => continueRender(h));
  }, [h]);
};

const Hexagones: React.FC<{w: number; h: number; r?: number; opacite?: number}> = ({w, h, r = 60, opacite = 0.14}) => {
  const lw = r * Math.sqrt(3);
  const cases = [];
  for (let l = 0; l < h / (r * 1.5) + 2; l++) for (let c = 0; c < w / lw + 2; c++) {
    const x = c * lw + (l % 2) * (lw / 2), y = l * r * 1.5;
    cases.push(<polygon key={`${l}-${c}`} points={[0, 1, 2, 3, 4, 5].map((k) => `${x + r * 0.92 * Math.sin(k * Math.PI / 3)},${y + r * 0.92 * Math.cos(k * Math.PI / 3)}`).join(' ')}
      fill="none" stroke={CYAN} strokeOpacity={opacite} strokeWidth={2} />);
  }
  return <svg width={w} height={h} style={{position: 'absolute'}}>{cases}</svg>;
};

export const LogoTech: React.FC = () => {
  useFonts();
  return (
    <AbsoluteFill style={{background: `radial-gradient(circle at 50% 40%, #13224a 0%, ${C.nuit} 70%)`, alignItems: 'center', justifyContent: 'center'}}>
      <Hexagones w={800} h={800} r={50} opacite={0.1} />
      <svg width={800} height={800} style={{position: 'absolute'}}>
        <circle cx={400} cy={400} r={300} fill="none" stroke={CYAN} strokeWidth={22} strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 300 * 0.82} 9999`} transform="rotate(-90 400 400)"
          style={{filter: `drop-shadow(0 0 18px ${CYAN})`}} />
        <circle cx={400} cy={100} r={22} fill="#fff" style={{filter: `drop-shadow(0 0 14px ${CYAN})`}} />
      </svg>
      <div style={{position: 'relative', textAlign: 'center', lineHeight: 1}}>
        <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 84, letterSpacing: 10, color: '#fff', marginLeft: 10}}>TECH <span style={{color: ORANGE}}>EN</span></div>
        <div style={{fontFamily: '"Space Grotesk"', fontWeight: 700, fontSize: 340, color: CYAN, marginTop: -4, textShadow: `0 0 40px ${CYAN}88`}}>60</div>
      </div>
    </AbsoluteFill>
  );
};

// Bannière : la zone visible sur tous les écrans est le centre 1235×338 (YouTube rogne le reste selon l'appareil)
export const BanniereTech: React.FC = () => {
  useFonts();
  const etapes = ['robot', 'cpu', 'map-pin', 'rocket'];
  const xs = [140, 380, 620, 860];
  return (
    <AbsoluteFill style={{background: `linear-gradient(120deg, ${C.nuit} 0%, #101a3a 55%, #170f33 100%)`}}>
      <Hexagones w={2048} h={1152} r={70} />
      <AbsoluteFill style={{background: `radial-gradient(circle at 30% 50%, ${CYAN}33 0%, transparent 35%), radial-gradient(circle at 75% 50%, ${VIOLET}2a 0%, transparent 35%)`}} />
      {/* zone sûre centrale 1235×338 */}
      <div style={{position: 'absolute', left: (2048 - 1235) / 2 + 60, top: (1152 - 338) / 2, width: 1235 - 120, height: 338, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 30}}>
        <div style={{flex: '0 0 auto'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
            <div style={{width: 26, height: 26, borderRadius: 13, background: CYAN, boxShadow: `0 0 20px ${CYAN}`}} />
            <span style={{fontFamily: '"Space Grotesk"', fontWeight: 700, fontSize: 92, color: '#fff', letterSpacing: 2}}>TECH EN <span style={{color: CYAN}}>60</span></span>
          </div>
          <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 33, color: '#cbd5f5', marginTop: 8}}>La tech et l’IA en 60 secondes, <span style={{color: ORANGE}}>vues d’Afrique</span></div>
          <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 28, letterSpacing: 6, color: CYAN, marginTop: 16}}>3 INFOS · CHAQUE MATIN</div>
        </div>
        <div style={{position: 'relative', width: 470, height: 300, flex: '0 0 auto', transform: 'scale(0.88)', transformOrigin: 'left center'}}>
          <svg width={1000} height={300} style={{position: 'absolute', left: 0, top: 0, transform: 'scale(0.52)', transformOrigin: '0 0', overflow: 'visible'}}>
            {xs.slice(1).map((x, i) => <path key={i} d={`M${xs[i] + 75} 290 C ${xs[i] + 140} 190, ${x - 140} 390, ${x - 75} 290`} fill="none" stroke={CYAN} strokeWidth={9} strokeLinecap="round" />)}
          </svg>
          {etapes.map((e, i) => (
            <div key={e} style={{position: 'absolute', left: xs[i] * 0.52 - 39, top: 290 * 0.52 - 39 + (i % 2 ? 22 : -22), width: 78, height: 78, borderRadius: '50%',
              border: `4px solid ${i === 2 ? ORANGE : CYAN}`, background: '#0b1430', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 18px ${i === 2 ? ORANGE : CYAN}66`}}>
              <Dessin nom={e} taille={46} progres={1} />
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
