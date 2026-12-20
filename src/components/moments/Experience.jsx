import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Music, Volume2, VolumeX } from 'lucide-react';
import Fx from './Fx';
import RoyalDecor from './RoyalDecor';
import { RunContext, first, hasContent, isLightColor, photoList, themeFor, withDefaults } from './run';
import { playMusic, setMusicOn, setMuted, setSong, sfx as playSfx, stopMusic, unlockAudio } from './sound';
import { MOMENT_BY_KEY, celebrationYear, momentVideo } from '../../data/moments';
import { Welcome, Countdown, Celebrate } from './scenes/Opening';
import { Balloons, Cake, Quiz, Scratch, Cards, Secrets, List, Counter, Certificate, GiftBox, Rose, Santa, Ring, Random, Puzzle } from './scenes/Play';
import { Gallery, Timeline, Letter, Voice, Video, Note, Question, Final } from './scenes/Heart';
import Invitation from './scenes/Invitation';
import { Story, Stats, Catch, Wheel, Lanterns, PhotoHeart, Hold, ThisThat, Fortune } from './scenes/More';

// Runs one digital gift: its scenes in order, with the sender's theme, music and effects.

const SCENES = {
  welcome: Welcome, countdown: Countdown, celebrate: Celebrate,
  balloons: Balloons, cake: Cake, quiz: Quiz, scratch: Scratch, cards: Cards, secrets: Secrets, list: List,
  counter: Counter, certificate: Certificate, giftbox: GiftBox, rose: Rose, santa: Santa, ring: Ring, random: Random, puzzle: Puzzle,
  gallery: Gallery, timeline: Timeline, letter: Letter, voice: Voice, video: Video, note: Note, question: Question, final: Final,
  story: Story, stats: Stats, catch: Catch, wheel: Wheel, lanterns: Lanterns, photoheart: PhotoHeart, hold: Hold, thisthat: ThisThat, fortune: Fortune,
};

/** A soft moving video behind the gift (dark themes only, so text stays readable). */
function VideoBg({ src }) {
  const [skip] = useState(() => typeof window === 'undefined'
    || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    || navigator.connection?.saveData === true);
  if (!src || skip) return null;
  return <video className="mo-videobg" src={src} autoPlay muted loop playsInline preload="auto" aria-hidden="true" />;
}

export function Stage({ theme, fx = 'none', burst = 0, bgPhoto, sparkle, children, top, video, cover }) {
  const vars = theme ? {
    '--bg': theme.bg, '--fg': theme.fg, '--soft': theme.soft, '--accent': theme.accent, '--btn': theme.btn, '--card': theme.card, '--font': theme.font,
  } : undefined;
  return (
    <div className={`mo ${sparkle ? 'mo-sparkle' : ''}`} style={vars}>
      {bgPhoto && <div className="mo-bgphoto" style={{ backgroundImage: `url("${bgPhoto}")` }} aria-hidden="true" />}
      {!bgPhoto && !cover && <VideoBg src={video} />}
      {cover && <div className={`mo-cover ${cover.dark ? 'dark' : 'light'}`} style={{ backgroundImage: `url("${cover.src}")` }} aria-hidden="true" />}
      {!bgPhoto && theme?.art && <RoyalDecor art={theme.art} />}
      <Fx mode={fx} burst={burst} palette={fx === 'gold' ? 'gold' : undefined} />
      {top}
      <div className="mo-scene-holder">{children}</div>
    </div>
  );
}

export default function Experience({ gift: raw, preview = false, onAnswer }) {
  const def = MOMENT_BY_KEY[raw.occasion] || MOMENT_BY_KEY.newyear;
  // Parts the sender left empty get ready-made words, so every gift plays in full.
  const gift = useMemo(() => ({ ...raw, sections: withDefaults(def, raw.sections), style: raw.style || {} }), [raw, def]);
  const style = gift.style;
  const theme = useMemo(() => themeFor(def, style), [def, style]);
  const scenes = useMemo(() => def.scenes.filter((s) => hasContent(s, gift)), [def, gift]);
  // Their own song if they uploaded one, else the chosen track.
  const songUrl = gift.song?.url || '';
  const music = style.music === 'custom' ? (songUrl ? 'custom' : def.music) : style.music || def.music;
  const invite = def.layout === 'invite';
  // Moving video only on dark backgrounds (light ones would wash it out).
  const darkTheme = isLightColor(theme.fg); // light text means a dark background
  const videoSrc = darkTheme ? momentVideo(def.key, style.video) : '';
  // The painted cover picture on the opening screen (and the invitation's cover).
  const coverArt = style.art !== false && def.art ? { src: def.art, dark: def.artDark } : null;
  const sfxOn = style.sfx !== false;

  const [step, setStep] = useState(0);
  const [burst, setBurst] = useState(0);
  const [started, setStarted] = useState(false);
  const [mute, setMute] = useState(false);
  const [musicOn, setMusicState] = useState(true);

  useEffect(() => () => stopMusic(), []);
  useEffect(() => { setSong(songUrl); }, [songUrl]);
  // Load every photo up front so scenes do not wait on the network.
  useEffect(() => { photoList(gift).forEach((p) => { const img = new Image(); img.src = p.url; }); }, [gift]);

  const next = useCallback(() => setStep((s) => Math.min(s + 1, scenes.length - 1)), [scenes.length]);
  const back = useCallback(() => setStep((s) => Math.max(0, s - 1)), []);
  const fire = useCallback(() => setBurst((b) => b + 1), []);
  const replay = useCallback(() => setStep(0), []);
  const start = useCallback(() => {
    unlockAudio();
    setStarted((was) => {
      if (!was && music !== 'none') playMusic(music);
      return true;
    });
  }, [music]);
  const sfx = useCallback((name, delay) => { if (sfxOn) playSfx(name, delay); }, [sfxOn]);
  const year = celebrationYear(gift.opensAt);
  const fill = useCallback((text) => String(text || '')
    .replaceAll('{to}', first(gift.toName)).replaceAll('{from}', first(gift.fromName))
    .replaceAll('{year}', String(year)).replaceAll('{lastYear}', String(year - 1)), [gift.toName, gift.fromName, year]);

  const run = useMemo(() => ({
    gift, def, theme, preview, onAnswer: onAnswer || (async () => {}), next, back, fire, replay, start, sfx, fill, year,
  }), [gift, def, theme, preview, onAnswer, next, back, fire, replay, start, sfx, fill, year]);

  const scene = scenes[step] || { type: 'final' };
  const View = SCENES[scene.type];
  const photos = photoList(gift);
  const { type: _t, ...props } = scene;
  // Fireworks wait for the big moment: before it, a quiet starry sky.
  const chosen = scene.fx || style.fx || def.fx;
  const fx = chosen === 'fireworks' && (scene.type === 'welcome' || scene.type === 'countdown') ? 'stars' : chosen;

  const toggleMute = () => { unlockAudio(); setMute(!mute); setMuted(!mute); };
  const toggleMusic = () => { unlockAudio(); const on = !musicOn; setMusicState(on); setMusicOn(on, started && music !== 'none' ? music : undefined); };

  const audioButtons = (
    <div className="mo-audio">
      {music !== 'none' && (
        <button type="button" onClick={toggleMusic} aria-label={musicOn ? 'Turn music off' : 'Turn music on'} className={musicOn ? '' : 'off'}><Music size={16} /></button>
      )}
      <button type="button" onClick={toggleMute} aria-label={mute ? 'Turn sound on' : 'Mute'}>{mute ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
    </div>
  );

  // A wedding invitation is one long page that guests scroll, not a run of scenes.
  if (invite) {
    return (
      <RunContext.Provider value={run}>
        <Stage theme={theme} video={videoSrc} cover={null} fx={started ? style.fx || def.fx : 'none'} burst={burst} sparkle={style.bg === 'sparkle'}
          bgPhoto={style.bg === 'photo' ? photos[0]?.url : ''} top={audioButtons}>
          <div className={`mo-invite mo-k-${def.key}`}><Invitation cover={coverArt} /></div>
        </Stage>
      </RunContext.Provider>
    );
  }

  const top = (
    <>
      <div className="mo-progress" aria-label={`Part ${step + 1} of ${scenes.length}`}>
        {scenes.map((_, i) => <span key={i} className={i <= step ? 'on' : ''} />)}
      </div>
      {step > 0 && <button type="button" className="mo-back" onClick={back} aria-label="Go back"><ChevronLeft size={20} /></button>}
      {audioButtons}
    </>
  );

  return (
    <RunContext.Provider value={run}>
      <Stage theme={theme} video={videoSrc} cover={step === 0 ? coverArt : null} fx={fx} burst={burst} sparkle={style.bg === 'sparkle'}
        bgPhoto={style.bg === 'photo' ? photos[0]?.url : ''} top={top}>
        <div className={`mo-scene mo-s-${scene.type} mo-k-${def.key} ${step === 0 && coverArt ? `on-cover ${coverArt.dark ? 'dark' : 'light'}` : ''}`} key={step}>
          <View {...props} />
        </div>
      </Stage>
    </RunContext.Provider>
  );
}
