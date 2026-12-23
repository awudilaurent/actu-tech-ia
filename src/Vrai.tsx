import React from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, interpolate, Sequence, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import '@fontsource/poppins/700.css';
import {Dessin} from './FilNarratif';
import {SousTitres} from './Habillage';
import {C, ressort, STYLE} from './theme';
import {calculer, FPS, MARGE_VOIX, Piste} from './timing';

// « La tech en vrai » : la scène se joue sur un téléphone, au rythme de la voix (chaque élément arrive avec sa phrase)
const JAUNE = '#FFC93C', VERT = '#34D399', ROUGE = '#FF5D5D', FOND = '#14213D';
const P = '"Poppins", "Inter", sans-serif', I = '"Inter", sans-serif';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
type El = {seg?: number; part?: number; de?: string; nom?: string; texte?: string; vocal?: string; a?: number; icone?: string};
type S = {ecran: string; voix?: string; nom?: string; heure?: string; batterie?: number[]; reseau?: number; grand?: string; grandSeg?: number; montant?: string; titre?: string; duree?: number; coupe?: number; elements?: El[]; points?: El[]};
const Icone: React.FC<{nom: string; couleur: string; taille: number; p: number}> = ({nom, couleur, taille, p}) => <Dessin nom={nom} couleur={couleur} taille={taille} progres={p} epaisseur={1.8} />;
const quand = (e: {seg?: number; part?: number}, piste?: Piste | null) => {
  const s = piste?.segments ?? [];
  const x = s[Math.min(e.seg ?? 0, s.length - 1)];
  return x ? Math.round((x.debut + (e.part ?? 0) * (x.fin - x.debut)) * FPS) + MARGE_VOIX : 0;
};

const Reseau: React.FC<{n: number}> = ({n}) => (
  <div style={{display: 'flex', gap: 5, alignItems: 'flex-end'}}>{[0, 1, 2, 3].map((k) => <div key={k} style={{width: 9, height: 12 + k * 7, borderRadius: 3, background: k < n ? '#fff' : 'rgba(255,255,255,0.28)'}} />)}</div>
);
const Batterie: React.FC<{v: number}> = ({v}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 10, fontFamily: I, fontWeight: 800, fontSize: 28, color: v <= 20 ? ROUGE : '#fff'}}>{Math.round(v)} %
    <div style={{width: 56, height: 28, border: `4px solid ${v <= 20 ? ROUGE : '#fff'}`, borderRadius: 8, padding: 3, boxSizing: 'border-box'}}>
      <div style={{width: `${Math.max(6, v)}%`, height: '100%', borderRadius: 2, background: v <= 20 ? ROUGE : VERT}} /></div></div>
);
const Telephone: React.FC<{s: S; f: number; duree: number; reseau?: number; eteint?: boolean; children?: React.ReactNode; secoue?: number; dx?: number; dy?: number}> = ({s, f, duree, reseau, eteint, children, secoue = 0, dx = 0, dy = 0}) => {
  const e = ressort(f, 0, 110);
  const b = s.batterie ?? [80, 80];
  return (
    <div style={{position: 'absolute', left: 190, top: 330, width: 700, height: 830, borderRadius: 70, background: '#05070f', padding: 18, boxSizing: 'border-box',
      boxShadow: '0 40px 90px rgba(0,0,0,0.5), inset 0 0 0 4px #39415c', transform: `translate(${dx + Math.sin(f * 1.9) * secoue}px, ${dy + (1 - e) * 60}px) rotate(${Math.sin(f * 1.4) * secoue * 0.12}deg) scale(${0.95 + 0.05 * e})`}}>
      <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 54, overflow: 'hidden', background: eteint ? '#000' : 'linear-gradient(170deg, #2b3a67, #10182f)'}}>
        {eteint ? null : <div style={{position: 'absolute', top: 24, left: 44, right: 40, display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 3}}>
          <span style={{fontFamily: I, fontWeight: 800, fontSize: 30, color: '#fff'}}>{s.heure ?? '12:00'}</span>
          <div style={{display: 'flex', gap: 22, alignItems: 'center'}}><Reseau n={reseau ?? s.reseau ?? 4} /><Batterie v={interpolate(f, [0, duree], [b[0], b[1] ?? b[0]], cl)} /></div></div>}
        {children}
      </div>
    </div>
  );
};
const Entete: React.FC<{nom: string; sous?: string}> = ({nom, sous = 'en ligne'}) => (
  <div style={{position: 'absolute', top: 80, left: 0, right: 0, padding: '14px 40px', display: 'flex', gap: 22, alignItems: 'center', background: 'rgba(0,0,0,0.25)'}}>
    <div style={{width: 74, height: 74, borderRadius: 40, background: JAUNE, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: P, fontWeight: 700, fontSize: 38, color: FOND}}>{nom.replace(/^(Le|La) /, '')[0].toUpperCase()}</div>
    <div><div style={{fontFamily: P, fontWeight: 700, fontSize: 36, color: '#fff', lineHeight: 1.2}}>{nom}</div><div style={{fontFamily: I, fontWeight: 600, fontSize: 24, color: VERT}}>{sous}</div></div>
  </div>
);
const Onde: React.FC<{p: number; clair?: boolean}> = ({p, clair}) => (
  <div style={{display: 'flex', gap: 5, alignItems: 'center', flex: 1}}>{Array.from({length: 30}, (_, k) => <div key={k} style={{flex: 1, height: 10 + Math.abs(Math.sin(k * 1.7) * Math.cos(k * 0.6)) * 44, borderRadius: 3, background: k / 30 < p ? JAUNE : clair ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.45)'}} />)}</div>
);
const Lecture: React.FC<{taille?: number}> = ({taille = 58}) => <svg width={taille} height={taille} viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill={JAUNE} /><path d="M9.5 7.5v9l7-4.5z" fill={FOND} /></svg>;
const mmss = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;

const Ecran: React.FC<{s: S; duree: number; piste?: Piste | null}> = ({s, duree, piste}) => {
  const f = useCurrentFrame();
  const els = (s.elements ?? []).map((e) => ({...e, t: quand(e, piste)}));
  if (s.ecran === 'chat') return (
    <Telephone s={s} f={f} duree={duree}>
      <Entete nom={s.nom ?? ''} />
      <div style={{position: 'absolute', top: 210, left: 30, right: 30, display: 'flex', flexDirection: 'column', gap: 22}}>
        {els.map((e, i) => { const a = ressort(f, e.t, 170); const moi = e.de === 'moi'; return f < e.t ? null : (
          <div key={i} style={{alignSelf: moi ? 'flex-end' : 'flex-start', width: e.vocal ? 540 : undefined, maxWidth: 540, padding: '22px 28px', boxSizing: 'border-box', borderRadius: 34, borderBottomRightRadius: moi ? 8 : 34, borderBottomLeftRadius: moi ? 34 : 8,
            background: moi ? '#1F7A5C' : '#3A4675', fontFamily: I, fontWeight: 600, fontSize: 38, lineHeight: 1.3, color: '#fff', transform: `scale(${0.6 + 0.4 * a})`, opacity: a, transformOrigin: moi ? 'right bottom' : 'left bottom'}}>
            {e.vocal ? <div style={{display: 'flex', gap: 18, alignItems: 'center'}}><Lecture /><Onde p={0} /><b style={{fontSize: 34, color: JAUNE}}>{e.vocal}</b></div> : e.texte}</div>); })}
      </div>
    </Telephone>
  );
  if (s.ecran === 'vocal') {
    const total = s.duree ?? 432;
    const xs = [0, ...els.map((e) => e.t), duree]; const ys = [0, ...els.map((e) => e.a ?? 0), total];
    const pos = interpolate(f, xs, ys, cl);
    const cour = [...els].reverse().find((e) => f >= e.t);
    return (
      <Telephone s={s} f={f} duree={duree}>
        <Entete nom={s.nom ?? ''} sous="vocal en cours" />
        <div style={{position: 'absolute', top: 250, left: 0, right: 0, textAlign: 'center', fontFamily: P, fontWeight: 700, fontSize: 130, color: '#fff'}}>{mmss(pos)}</div>
        <div style={{position: 'absolute', top: 440, left: 50, right: 50, display: 'flex', gap: 20, alignItems: 'center'}}><Lecture taille={70} /><Onde p={pos / total} clair /><b style={{fontFamily: I, fontSize: 32, color: JAUNE}}>{mmss(total)}</b></div>
        {cour ? <div style={{position: 'absolute', top: 580, left: 40, right: 40, textAlign: 'center', fontFamily: P, fontWeight: 700, fontSize: 48, lineHeight: 1.2, color: FOND, background: JAUNE, borderRadius: 30, padding: '26px 20px', transform: `scale(${0.7 + 0.3 * ressort(f, cour.t, 200)}) rotate(-1.5deg)`}}>{cour.texte}</div> : null}
      </Telephone>
    );
  }
  if (s.ecran === 'appels') return (
    <Telephone s={s} f={f} duree={duree} secoue={els.some((e) => f >= e.t) ? 5 : 0}>
      {f < (els[0]?.t ?? 0) ? <div style={{position: 'absolute', top: 260, left: 0, right: 0, textAlign: 'center'}}><div style={{fontFamily: P, fontWeight: 700, fontSize: 210, color: ROUGE, transform: `scale(${1 + 0.04 * Math.sin(f / 4)})`}}>{s.batterie?.[0]} %</div></div> : null}
      <div style={{position: 'absolute', top: 110, left: 28, right: 28, display: 'flex', flexDirection: 'column', gap: 22}}>
        {els.map((e, i) => f < e.t ? null : (
          <div key={i} style={{display: 'flex', alignItems: 'center', gap: 22, background: '#3A4675', borderRadius: 36, padding: '26px 28px', transform: `translateY(${(1 - ressort(f, e.t, 180)) * -90}px)`}}>
            <div style={{flex: 1}}><div style={{fontFamily: P, fontWeight: 700, fontSize: 42, color: '#fff', lineHeight: 1.2}}>{e.nom}</div><div style={{fontFamily: I, fontWeight: 600, fontSize: 30, color: '#C9D2F2'}}>{e.texte}</div></div>
            <div style={{width: 84, height: 84, borderRadius: 50, background: VERT, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `rotate(${Math.sin(f * 1.6) * 14}deg)`}}><Icone nom="phone-call" couleur="#fff" taille={52} p={1} /></div>
          </div>))}
      </div>
    </Telephone>
  );
  if (s.ecran === 'noir') return <Telephone s={s} f={f} duree={duree} eteint={f > quand({seg: 2}, piste)}>
    {f > quand({seg: 2}, piste) ? null : <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 30}}><Icone nom="phone-call" couleur={VERT} taille={200} p={1} /><div style={{fontFamily: P, fontWeight: 700, fontSize: 64, color: '#fff'}}>Allô ?</div></div>}</Telephone>;
  if (s.ecran === 'accueil') return (
    <Telephone s={s} f={f} duree={duree}>
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34}}>
        <div style={{fontFamily: P, fontWeight: 700, fontSize: 150, color: '#fff', lineHeight: 1}}>{s.heure}</div>
        <div style={{opacity: s.grandSeg != null && f < quand({seg: s.grandSeg}, piste) ? 0 : 1, fontFamily: P, fontWeight: 700, fontSize: 56, color: JAUNE, background: 'rgba(0,0,0,0.3)', borderRadius: 30, padding: '18px 40px'}}>{s.grand}</div>
      </div>
    </Telephone>
  );
  if (s.ecran === 'paiement') {
    const coupe = quand({seg: s.coupe ?? 3}, piste); const valide = quand({seg: 2}, piste); const ko = f >= coupe;
    return (
      <Telephone s={s} f={f} duree={duree} reseau={ko ? 0 : f >= valide ? 2 : 4} secoue={ko && f < coupe + 16 ? 9 : 0}>
        <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 32}}>
          <div style={{fontFamily: I, fontWeight: 600, fontSize: 36, color: '#C9D2F2'}}>Paiement</div>
          <div style={{fontFamily: P, fontWeight: 700, fontSize: 120, color: '#fff', lineHeight: 1}}>{s.montant}</div>
          {ko ? <div style={{background: ROUGE, color: '#fff', borderRadius: 30, padding: '24px 44px', fontFamily: P, fontWeight: 700, fontSize: 50, transform: `scale(${0.6 + 0.4 * ressort(f, coupe, 200)})`}}>Pas de réseau</div>
            : f >= valide ? <div style={{width: 110, height: 110, borderRadius: 60, border: '14px solid rgba(255,255,255,0.2)', borderTopColor: JAUNE, transform: `rotate(${f * 12}deg)`, boxSizing: 'border-box'}} />
              : <div style={{background: VERT, color: FOND, borderRadius: 30, padding: '24px 60px', fontFamily: P, fontWeight: 700, fontSize: 50}}>Valider</div>}
        </div>
      </Telephone>
    );
  }
  if (s.ecran === 'recherche') {
    const cour = [...els].reverse().find((e) => f >= e.t);
    const n = Math.floor(f / 14) % 5 === 0 ? 1 : 0;
    return (
      <Telephone s={s} f={f} duree={duree} reseau={n} dx={Math.sin(f / 11) * 70} dy={Math.cos(f / 17) * 34}>
        <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40}}>
          <Icone nom="antenna-bars-5" couleur={n ? VERT : ROUGE} taille={260} p={1} />
          {cour ? <div style={{fontFamily: P, fontWeight: 700, fontSize: 48, color: FOND, background: JAUNE, borderRadius: 30, padding: '20px 36px', textAlign: 'center', maxWidth: 580}}>{cour.texte}</div> : null}
        </div>
      </Telephone>
    );
  }
  if (s.ecran === 'astuce') return (
    <div style={{position: 'absolute', left: 90, right: 90, top: 370, bottom: 780, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 34}}>
      <div style={{alignSelf: 'flex-start', background: VERT, color: FOND, fontFamily: P, fontWeight: 700, fontSize: 40, padding: '10px 30px', borderRadius: 40}}>LA VRAIE ASTUCE</div>
      <div style={{fontFamily: P, fontWeight: 700, fontSize: 76, color: '#fff', lineHeight: 1.1}}>{s.titre}</div>
      {(s.points ?? []).map((e, i) => { const t = quand(e, piste) + (e.part === undefined && i && s.points![i - 1].seg === e.seg ? 24 : 0); const a = ressort(f, t, 150); return (
        <div key={i} style={{display: 'flex', gap: 30, alignItems: 'center', background: 'rgba(255,255,255,0.1)', borderRadius: 34, padding: '24px 32px', opacity: f < t ? 0 : a, transform: `translateX(${(1 - a) * 120}px)`}}>
          <Icone nom={e.icone ?? 'bulb'} couleur={JAUNE} taille={84} p={1} /><div style={{fontFamily: I, fontWeight: 800, fontSize: 46, color: '#fff', lineHeight: 1.2}}>{e.texte}</div></div>); })}
    </div>
  );
  return (
    <div style={{position: 'absolute', left: 90, right: 90, top: 380, bottom: 800, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 50}}>
      <Icone nom="messages" couleur={JAUNE} taille={220} p={1} />
      <div style={{fontFamily: P, fontWeight: 700, fontSize: 92, color: '#fff', lineHeight: 1.12, textAlign: 'center', transform: `scale(${0.8 + 0.2 * ressort(f, 0, 140)})`}}>{s.titre}</div>
    </div>
  );
};

export const Vrai: React.FC<any> = ({scenes, voix, musique, ding, nom, compte, accroche}) => {
  const f = useCurrentFrame();
  const [h] = React.useState(() => delayRender('polices'));
  React.useEffect(() => { Promise.all([document.fonts.load('700 80px "Poppins"'), document.fonts.load('800 80px "Inter"'), document.fonts.load('600 40px "Inter"')]).finally(() => continueRender(h)); }, [h]);
  STYLE.nom = 'nuit'; STYLE.st = 'surligne';
  const t = calculer(scenes, voix);
  const k = Math.max(0, t.debuts.filter((d) => d <= f).length - 1);
  return (
    <AbsoluteFill style={{background: `radial-gradient(circle at ${50 + 20 * Math.sin(f / 90)}% 35%, #2A4494, ${FOND} 60%, #0B1226)`}}>
      <div style={{position: 'absolute', top: 120, left: 80, right: 80, display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <span style={{fontFamily: P, fontWeight: 700, fontSize: 36, color: C.texte}}>{nom}</span>
        <span style={{fontFamily: P, fontWeight: 700, fontSize: 34, color: FOND, background: JAUNE, padding: '8px 26px', borderRadius: 40, transform: 'rotate(-2deg)'}}>LA TECH EN VRAI</span>
      </div>
      {!['astuce', 'question'].includes(scenes[k].ecran) ? <div style={{position: 'absolute', top: 212, left: 60, right: 60, textAlign: 'center', fontFamily: P, fontWeight: 700, fontSize: String(accroche).length > 18 ? 62 : 76, color: JAUNE, lineHeight: 1.15, whiteSpace: 'nowrap'}}>{accroche}</div> : null}
      {musique ? <Audio src={staticFile(musique)} loop volume={(x) => interpolate(x, [0, 15, t.total - 40, t.total], [0, 0.08, 0.08, 0], cl)} /> : null}
      {scenes.map((s: S, i: number) => (
        <Sequence key={i} from={t.debuts[i]} durationInFrames={t.durees[i]}>
          <Ecran s={s} duree={t.durees[i]} piste={t.pistes[i]} />
          {t.pistes[i] ? <SousTitres piste={t.pistes[i]!} couleur={JAUNE} haut={1210} /> : null}
          {voix?.[i] ? <Sequence from={MARGE_VOIX}><Audio src={staticFile(voix[i].src)} /></Sequence> : null}
          {ding ? [...(s.elements ?? []), ...(s.points ?? [])].map((e, j) => <Sequence key={j} from={quand(e, t.pistes[i])} durationInFrames={20}><Audio src={staticFile(ding)} volume={0.35} /></Sequence>) : null}
        </Sequence>
      ))}
      <div style={{position: 'absolute', bottom: 330, left: 0, right: 0, textAlign: 'center', fontFamily: I, fontWeight: 600, fontSize: 32, color: '#C9D2F2'}}>{compte}</div>
      <div style={{position: 'absolute', bottom: 300, left: 80, right: 80, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.15)'}}><div style={{width: `${(f / t.total) * 100}%`, height: '100%', borderRadius: 4, background: JAUNE}} /></div>
    </AbsoluteFill>
  );
};
