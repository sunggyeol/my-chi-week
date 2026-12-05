import React from 'react';
import { AbsoluteFill, Audio, Composition, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import narration from '../public/narration.json';
import scenes from '../public/scenes.json';

// Timeline comes from the narration (tts.py) and the recording marks (record.cjs); edit those, not this file.
const FPS = 30, CARD = 4 * FPS, FADE = 12;
const INK = '#1d2b4f', PAPER = '#f8f5ee';
type Sent = { text: string; start: number; end: number };
const voiced = (narration as { id: string; audio?: string; sents: Sent[]; card?: string }[]);

const parts = (scenes as { id: string; start: number; end: number }[]).map((s) => ({ ...s, n: voiced.find((v) => v.id === s.id)!, len: Math.round((s.end - s.start) * FPS) }));
const TOTAL = CARD * 2 + parts.reduce((a, p) => a + p.len, 0);

const Card: React.FC<{ title: string; sub: string }> = ({ title, sub }) => {
  const f = useCurrentFrame(); const o = interpolate(f, [0, FADE, CARD - FADE, CARD], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ background: PAPER, alignItems: 'center', justifyContent: 'center', opacity: o, fontFamily: 'Inter, Helvetica, Arial, sans-serif', color: INK }}>
    <img src={staticFile('chi2027-logo.svg')} style={{ height: 150, marginBottom: 40 }} />
    <div style={{ fontSize: 96, fontWeight: 700 }}>{title}</div>
    <div style={{ fontSize: 34, marginTop: 24, color: '#4a5473', maxWidth: 1400, textAlign: 'center', whiteSpace: 'pre-line', lineHeight: 1.5 }}>{sub}</div>
  </AbsoluteFill>;
};

const Scene: React.FC<{ p: (typeof parts)[number] }> = ({ p }) => {
  const f = useCurrentFrame(); const t = f / FPS;
  const o = interpolate(f, [0, FADE], [0, 1], { extrapolateRight: 'clamp' });
  const zoom = interpolate(f, [0, p.len], [1, 1.035]);
  const cap = p.n.sents.find((s) => t >= s.start && t <= s.end + 0.25);
  return <AbsoluteFill style={{ background: PAPER, opacity: o }}>
    <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: '50% 40%' }}>
      <OffthreadVideo src={staticFile('recording.webm')} startFrom={Math.round(p.start * FPS)} muted style={{ width: '100%', height: '100%' }} />
    </AbsoluteFill>
    {p.n.audio && <Audio src={staticFile(p.n.audio)} />}
    {cap && <div style={{ position: 'absolute', left: 200, right: 200, bottom: 48, display: 'flex', justifyContent: 'center' }}>
      <div style={{ background: 'rgba(20,28,52,.86)', color: '#fff', fontFamily: 'Inter, Helvetica, Arial, sans-serif', fontSize: 38, lineHeight: 1.35, padding: '16px 30px', borderRadius: 14, textAlign: 'center' }}>{cap.text}</div>
    </div>}
  </AbsoluteFill>;
};

const Demo: React.FC = () => {
  let at = CARD;
  return <AbsoluteFill style={{ background: PAPER }}>
    <Sequence durationInFrames={CARD}><Card title="My CHI Week" sub="A personal week planner for CHI" /></Sequence>
    {parts.map((p) => { const from = at; at += p.len; return <Sequence key={p.id} from={from} durationInFrames={p.len}><Scene p={p} /></Sequence>; })}
    <Sequence from={at} durationInFrames={CARD}><Card title="My CHI Week" sub={'my-chi-week.my-chi-week.workers.dev  ·  github.com/sunggyeol/my-chi-week\nProgramme data © ACM CHI 2027, licensed under CC BY-NC-SA 4.0.'} /></Sequence>
  </AbsoluteFill>;
};

export const Root: React.FC = () => <Composition id="Demo" component={Demo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />;

