import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Film, ImagePlus, Loader2, Mic, Music, Pause, Play, Plus, Square, Trash2, Upload, X } from 'lucide-react';
import { BACKGROUNDS, EFFECTS, FONTS, MOMENT_MAX_PHOTOS, MOMENT_VIDEOS, MUSIC, ROYAL_BY_ID, ROYAL_SHADES, ROYAL_THEMES, SECTION_LIMITS, SONG_MAX_BYTES, MAP_URL } from '../../data/moments';
import { emptyEvent } from './sections';
import { toWav, uploadMomentPhoto, uploadMomentSong, uploadMomentVideo, uploadMomentVoice } from '../../lib/momentApi';
import { playMusic, setSong, stopMusic, unlockAudio } from './sound';
import RoyalDecor from './RoyalDecor';
import { ROYAL_ART, royalPalette, shadeColor } from './royalArt';
import { CARD_COLOURS, cardColour, cardSlides, cardThumb } from '../../lib/wedding';

// Pieces of the digital gift builder (src/pages/DigitalGifts.jsx).

// ---------- photos with captions ----------
export function Photos({ photos, onChange, hint, error }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(0);
  const [failed, setFailed] = useState('');
  const add = async (files) => {
    setFailed('');
    const list = [...files].slice(0, MOMENT_MAX_PHOTOS - photos.length);
    if (!list.length) return;
    setBusy(list.length);
    let current = photos;
    for (const file of list) {
      try {
        const url = await uploadMomentPhoto(file);
        current = [...current, { url, caption: '' }];
        onChange(current);
      } catch (err) {
        setFailed(err.message);
      }
      setBusy((b) => b - 1);
    }
  };
  const move = (i) => { const next = [...photos]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; onChange(next); };
  const caption = (i, value) => onChange(photos.map((p, k) => (k === i ? { ...p, caption: value } : p)));
  return (
    <div className="dg-field">
      <span className="dg-label">Photos <small>({photos.length}/{MOMENT_MAX_PHOTOS})</small></span>
      <small className="dg-hint">{hint} Add a caption under any photo.</small>
      <div className="dg-photos">
        {photos.map((p, i) => (
          <figure key={p.url}>
            <img src={p.url} alt={`Photo ${i + 1}`} />
            {i === 0 && <span className="dg-first">First</span>}
            <button type="button" className="dg-photo-x" onClick={() => onChange(photos.filter((x) => x.url !== p.url))} aria-label={`Remove photo ${i + 1}`}><X size={14} /></button>
            {i > 0 && <button type="button" className="dg-photo-left" onClick={() => move(i)} aria-label={`Move photo ${i + 1} earlier`}><ArrowLeft size={14} /></button>}
            <input className="dg-caption" value={p.caption} maxLength={80} placeholder="Caption" onChange={(e) => caption(i, e.target.value)} aria-label={`Caption for photo ${i + 1}`} />
          </figure>
        ))}
        {Array.from({ length: busy }, (_, i) => <figure key={`busy-${i}`} className="dg-photo-busy"><Loader2 className="spin" size={20} /></figure>)}
        {photos.length + busy < MOMENT_MAX_PHOTOS && (
          <button type="button" className="dg-photo-add" onClick={() => input.current?.click()}><ImagePlus size={22} /> Add photos</button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      {(error || failed) && <span className="dg-err">{failed || error}</span>}
    </div>
  );
}

// ---------- the sender's own sections ----------
function Timeline({ value, onChange }) {
  const L = SECTION_LIMITS.timeline;
  const set = (i, key, v) => onChange(value.map((x, k) => (k === i ? { ...x, [key]: v } : x)));
  return (
    <div className="dg-rows">
      {value.map((x, i) => (
        <div className="dg-tl" key={i}>
          <div className="dg-row">
            <input className="input" value={x.title} maxLength={L.title} placeholder="Title (e.g. First date)" onChange={(e) => set(i, 'title', e.target.value)} />
            <input className="input" value={x.when} maxLength={L.when} placeholder="When (e.g. March 2022)" onChange={(e) => set(i, 'when', e.target.value)} />
          </div>
          <textarea className="input" rows={2} value={x.text} maxLength={L.text} placeholder="What happened? Leave empty to skip this one." onChange={(e) => set(i, 'text', e.target.value)} />
          {value.length > 1 && <button type="button" className="dg-mini" onClick={() => onChange(value.filter((_, k) => k !== i))}><Trash2 size={13} /> Remove</button>}
        </div>
      ))}
      {value.length < L.max && <button type="button" className="dg-mini" onClick={() => onChange([...value, { when: '', title: '', text: '' }])}><Plus size={14} /> Add a memory</button>}
    </div>
  );
}

/** Wedding functions: each with its own day, time, place and map. */
function Events({ value, onChange }) {
  const L = SECTION_LIMITS.events;
  const set = (i, patch) => onChange(value.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  return (
    <div className="dg-rows">
      {value.map((x, i) => {
        const badMap = x.map?.trim() && !MAP_URL.test(x.map.trim());
        return (
          <div className="dg-tl" key={x.id || i}>
            <input className="input" value={x.title} maxLength={L.title} placeholder="Function (e.g. Haldi)" aria-label={`Function ${i + 1} name`} onChange={(e) => set(i, { title: e.target.value })} />
            <div className="dg-row">
              <input className="input" type="date" value={x.date || ''} aria-label={`${x.title || 'Function'} date`} onChange={(e) => set(i, { date: e.target.value })} />
              <input className="input" type="time" value={x.time || ''} aria-label={`${x.title || 'Function'} time`} onChange={(e) => set(i, { time: e.target.value })} />
            </div>
            {x.when && !x.date && <small className="dg-hint">Now shown as “{x.when}”. Pick a date to add a calendar button.</small>}
            <input className="input" value={x.text} maxLength={L.text} placeholder="Place, dress code or a note" aria-label={`${x.title || 'Function'} place`} onChange={(e) => set(i, { text: e.target.value })} />
            <input className="input" inputMode="url" value={x.map || ''} placeholder="Google Maps link (optional)" aria-label={`${x.title || 'Function'} map link`} onChange={(e) => set(i, { map: e.target.value })} />
            {badMap && <span className="dg-err">Please paste a Google Maps link, or leave it empty.</span>}
            {value.length > 1 && <button type="button" className="dg-mini" onClick={() => onChange(value.filter((_, k) => k !== i))}><Trash2 size={13} /> Remove</button>}
          </div>
        );
      })}
      {value.length < L.max && <button type="button" className="dg-mini" onClick={() => onChange([...value, emptyEvent()])}><Plus size={14} /> Add a function</button>}
    </div>
  );
}

function Quiz({ value, onChange }) {
  const L = SECTION_LIMITS.quiz;
  const set = (i, patch) => onChange(value.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  return (
    <div className="dg-rows">
      {value.map((x, i) => (
        <div className="dg-quiz" key={i}>
          <input className="input" value={x.q} maxLength={L.q} placeholder={`Question ${i + 1} (e.g. Where was our first date?)`} onChange={(e) => set(i, { q: e.target.value })} />
          <div className="dg-opts">
            {x.options.map((o, k) => (
              <label key={k} className={`dg-opt ${x.answer === k ? 'right' : ''}`}>
                <input type="radio" name={`quiz-${i}`} checked={x.answer === k} onChange={() => set(i, { answer: k })} aria-label={`Answer ${k + 1} is right`} />
                <input className="input" value={o} maxLength={L.option} placeholder={k < 2 ? `Answer ${k + 1}` : `Answer ${k + 1} (optional)`}
                  onChange={(e) => set(i, { options: x.options.map((y, j) => (j === k ? e.target.value : y)) })} />
              </label>
            ))}
          </div>
          <input className="input" value={x.reveal} maxLength={L.reveal} placeholder="After they answer, say… (optional)" onChange={(e) => set(i, { reveal: e.target.value })} />
          <div className="dg-quiz-foot">
            <small className="dg-hint">Tick the right answer.</small>
            {value.length > 1 && <button type="button" className="dg-mini" onClick={() => onChange(value.filter((_, k) => k !== i))}><Trash2 size={13} /> Remove</button>}
          </div>
        </div>
      ))}
      {value.length < L.max && <button type="button" className="dg-mini" onClick={() => onChange([...value, { q: '', options: ['', '', '', ''], answer: 0, reveal: '' }])}><Plus size={14} /> Add a question</button>}
    </div>
  );
}

export function SectionInput({ sec, value, onChange }) {
  return (
    <div className="dg-field dg-section">
      <span className="dg-label">{sec.label} <small>(optional)</small></span>
      {sec.hint && <small className="dg-hint">{sec.hint}</small>}
      {sec.type === 'list' && <textarea className="input" rows={4} value={value} onChange={(e) => onChange(e.target.value)} placeholder={sec.placeholder} />}
      {sec.type === 'text' && <textarea className="input" rows={3} value={value} maxLength={SECTION_LIMITS.text.len} onChange={(e) => onChange(e.target.value)} placeholder={sec.placeholder} />}
      {sec.type === 'timeline' && <Timeline value={value} onChange={onChange} />}
      {sec.type === 'events' && <Events value={value} onChange={onChange} />}
      {sec.type === 'quiz' && <Quiz value={value} onChange={onChange} />}
      {sec.type === 'list' && <small className="dg-hint">One per line · up to {SECTION_LIMITS.list.max}</small>}
    </div>
  );
}

// ---------- voice note ----------
export function VoiceRecorder({ voice, onChange }) {
  const [state, setState] = useState('idle'); // idle | recording | saving
  const [secs, setSecs] = useState(0);
  const [error, setError] = useState('');
  const [local, setLocal] = useState('');
  const rec = useRef(null);
  const timer = useRef(null);

  useEffect(() => () => { clearInterval(timer.current); rec.current?.stream?.getTracks().forEach((t) => t.stop()); }, []);

  const start = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const chunks = [];
      const r = new MediaRecorder(stream);
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = async () => {
        clearInterval(timer.current);
        stream.getTracks().forEach((t) => t.stop());
        setState('saving');
        const raw = new Blob(chunks, { type: r.mimeType || 'audio/webm' });
        try {
          let blob = raw;
          try { blob = (await toWav(raw)).blob; } catch { /* keep the original format */ }
          const url = await uploadMomentVoice(blob);
          setLocal(URL.createObjectURL(blob));
          onChange({ url });
        } catch (err) {
          setError(err.message);
        }
        setState('idle');
      };
      rec.current = r;
      r.start(250);
      setSecs(0);
      setState('recording');
      const began = Date.now();
      timer.current = setInterval(() => {
        const s = Math.floor((Date.now() - began) / 1000);
        setSecs(s);
        if (s >= 60 && r.state === 'recording') r.stop();
      }, 250);
    } catch {
      setError('Please allow the microphone to record your voice.');
    }
  };
  const stop = () => rec.current?.state === 'recording' && rec.current.stop();

  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return null;
  return (
    <div className="dg-field">
      <span className="dg-label"><Mic size={15} /> Voice message <small>(optional)</small></span>
      <small className="dg-hint">Record up to 60 seconds. They hear it inside the gift; the music goes quiet while it plays.</small>
      <div className="dg-media">
        {state === 'recording' && (
          <>
            <span className="dg-rec"><i /> Recording… {secs}s / 60s</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={stop}><Square size={14} /> Stop</button>
          </>
        )}
        {state === 'saving' && <span><Loader2 className="spin" size={16} /> Saving your voice…</span>}
        {state === 'idle' && voice?.url && (
          <>
            <audio controls src={local || voice.url} preload="none" />
            <button type="button" className="dg-mini" onClick={() => { onChange(null); setLocal(''); }}><Trash2 size={13} /> Remove</button>
            <button type="button" className="dg-mini" onClick={start}><Mic size={13} /> Record again</button>
          </>
        )}
        {state === 'idle' && !voice?.url && <button type="button" className="btn btn-outline btn-sm" onClick={start}><Mic size={15} /> Record my voice</button>}
      </div>
      {error && <span className="dg-err">{error}</span>}
    </div>
  );
}

// ---------- video ----------
export function VideoUpload({ video, onChange }) {
  const input = useRef(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [local, setLocal] = useState('');
  const pick = async (file) => {
    if (!file) return;
    setError('');
    if (file.size > 60_000_000) { setError('Please pick a video under 60 MB (about a minute).'); return; }
    setProgress(0);
    try {
      const out = await uploadMomentVideo(file, setProgress);
      setLocal(URL.createObjectURL(file));
      onChange({ id: out.id, url: out.url || '' });
    } catch (err) {
      setError(err.message);
    }
    setProgress(null);
  };
  return (
    <div className="dg-field">
      <span className="dg-label"><Film size={15} /> Video message <small>(optional)</small></span>
      <small className="dg-hint">MP4 or MOV, up to 60 MB (about a minute).</small>
      <div className="dg-media">
        {progress !== null && <span className="dg-progress"><i style={{ width: `${Math.round(progress * 100)}%` }} /> Uploading {Math.round(progress * 100)}%</span>}
        {progress === null && video?.id && (
          <>
            {(local || video.url) ? <video src={local || video.url} controls playsInline preload="metadata" className="dg-video" /> : <span>🎬 Video added (processing)</span>}
            <button type="button" className="dg-mini" onClick={() => { onChange(null); setLocal(''); }}><Trash2 size={13} /> Remove</button>
          </>
        )}
        {progress === null && !video?.id && <button type="button" className="btn btn-outline btn-sm" onClick={() => input.current?.click()}><Film size={15} /> Add a video</button>}
      </div>
      <input ref={input} type="file" accept="video/mp4,video/quicktime,video/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      {error && <span className="dg-err">{error}</span>}
    </div>
  );
}

// ---------- your own song ----------
function SongPicker({ song, onChange, playing, onListen }) {
  const input = useRef(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const pick = async (file) => {
    if (!file) return;
    setError('');
    if (file.size > SONG_MAX_BYTES) { setError('Please pick a song under 15 MB.'); return; }
    setProgress(0);
    try {
      const url = await uploadMomentSong(file, setProgress);
      onChange({ url, name: file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 80) });
    } catch (err) {
      setError(err.message);
    }
    setProgress(null);
  };
  return (
    <div className="dg-song">
      <b className="dg-song-head"><Music size={16} /> Your own song</b>
      {progress !== null && <span className="dg-progress"><i style={{ width: `${Math.round(progress * 100)}%` }} /> Uploading your song {Math.round(progress * 100)}%</span>}
      {progress === null && song?.url && (
        <>
          <span className="dg-song-name">{song.name || 'Your song'}</span>
          <button type="button" className="dg-mini" onClick={onListen}>{playing ? <Pause size={13} /> : <Play size={13} />} {playing ? 'Stop' : 'Listen'}</button>
          <button type="button" className="dg-mini" onClick={() => input.current?.click()}><Upload size={13} /> Change</button>
          <button type="button" className="dg-mini" onClick={() => onChange(null)}><Trash2 size={13} /> Remove</button>
        </>
      )}
      {progress === null && !song?.url && <button type="button" className="btn btn-outline btn-sm" onClick={() => input.current?.click()}><Upload size={15} /> Add your song</button>}
      <small className="dg-hint">MP3, M4A, WAV or OGG, up to 15 MB. It starts when they open your page, plays in a loop and goes quiet during your voice or video. Please use a song you are allowed to share.</small>
      <input ref={input} type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      {error && <span className="dg-err">{error}</span>}
    </div>
  );
}

// ---------- theme: the gift's own colours, or one of the royal themes with its colour plate ----------
export function ThemePicker({ def, style, onChange }) {
  if (def.invite) return <CardPicker style={style} onChange={onChange} />;
  return <GiftThemes def={def} style={style} onChange={onChange} />;
}

/** A wedding invitation is a painted card: they pick its design. */
function CardPicker({ style, onChange }) {
  const now = cardColour(style);
  return (
    <div className="dg-field dg-style">
      <div className="dg-cards" role="radiogroup" aria-label="Card design">
        {CARD_COLOURS.map((c) => (
          <button type="button" key={c.id} role="radio" aria-checked={now === c.id} className={now === c.id ? 'on' : ''} onClick={() => onChange({ ...style, theme: c.theme, shade: null, accent: '' })}>
            <img src={cardThumb(c)} alt="" width="768" height="1344" loading="lazy" />{c.name}
          </button>
        ))}
      </div>
      {now !== 'rajasthani' && !cardSlides(now) && (
        <label className="dg-check">
          <input type="checkbox" checked={style.art !== false} onChange={(e) => onChange({ ...style, art: e.target.checked })} />
          <span>Painted lake palace on the cover</span>
        </label>
      )}
    </div>
  );
}

function GiftThemes({ def, style, onChange }) {
  const royal = ROYAL_BY_ID[style.theme] ? royalPalette(style.theme, style.shade) : null;
  const pickRoyal = (t) => onChange({ ...style, theme: t.id, shade: null, font: t.font, fx: t.fx, accent: '' });
  return (
    <div className="dg-field dg-style">
      {def.art && (
        <label className="dg-artpick">
          <span className="dg-artthumb" style={{ backgroundImage: `url("${def.art}")` }} />
          <span>
            <b><input type="checkbox" checked={style.art !== false} onChange={(e) => onChange({ ...style, art: e.target.checked })} /> Painted cover picture</b>
            <small>A painted scene behind the opening screen. The theme below colours the rest of the gift.</small>
          </span>
        </label>
      )}
      <small className="dg-hint">{def.name} colours</small>
      <div className="dg-palettes" role="radiogroup" aria-label={`${def.name} colours`}>
        {def.palettes.map((p, i) => {
          const on = !style.theme && style.palette === i;
          return (
            <button type="button" key={p.name} role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => onChange({ ...style, palette: i, theme: '' })}>
              <span style={{ background: p.bg }}><i style={{ background: p.accent }} /></span>{p.name}
            </button>
          );
        })}
      </div>
      <small className="dg-hint">Or a royal theme 👑</small>
      <div className="dg-royal" role="radiogroup" aria-label="Royal themes">
        {ROYAL_THEMES.map((t) => {
          const p = royalPalette(t.id, style.theme === t.id ? style.shade : undefined);
          return (
            <button type="button" key={t.id} role="radio" aria-checked={style.theme === t.id} className={style.theme === t.id ? 'on' : ''} onClick={() => pickRoyal(t)}>
              <span style={{ background: p.bg }}><RoyalDecor art={p.art} contained /></span>
              <strong>{t.name}</strong>
              <small>{t.line}</small>
            </button>
          );
        })}
      </div>
      {royal && (
        <>
          <small className="dg-hint">Colour plate: pick a shade for {ROYAL_BY_ID[style.theme].name}</small>
          <div className="dg-shades" role="radiogroup" aria-label="Colour plate">
            {Array.from({ length: ROYAL_SHADES }, (_, i) => (
              <button type="button" key={i} role="radio" aria-checked={royal.shade === i} aria-label={`Shade ${i + 1}`}
                className={royal.shade === i ? 'on' : ''} style={{ background: shadeColor(ROYAL_ART[style.theme], i) }}
                onClick={() => onChange({ ...style, shade: i })} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ---------- look and sound ----------
export function StyleInput({ def, style, onChange, song, onSong }) {
  const [playing, setPlaying] = useState('');
  useEffect(() => () => stopMusic(), []);
  const set = (key, value) => onChange({ ...style, [key]: value });
  const music = style.music === 'custom' && !song?.url ? def.music : style.music;
  const pickSong = (v) => { stopMusic(); setPlaying(''); onSong(v); };
  const listen = () => {
    unlockAudio();
    if (playing) { stopMusic(); setPlaying(''); return; }
    if (music === 'none') return;
    if (music === 'custom') setSong(song.url);
    playMusic(music);
    setPlaying(music);
  };
  const palette = (ROYAL_BY_ID[style.theme] && royalPalette(style.theme, style.shade)) || def.palettes[style.palette] || def.palettes[0];
  return (
    <div className="dg-field dg-style">
      <span className="dg-label">Look and sound</span>
      <SongPicker song={song} onChange={pickSong} playing={playing === 'custom'} onListen={() => {
        if (music !== 'custom') { set('music', 'custom'); stopMusic(); unlockAudio(); setSong(song.url); playMusic('custom'); setPlaying('custom'); } else listen();
      }} />
      <div className="dg-row dg-row3">
        {!def.invite && <label><small>Font</small>
          <select className="input" value={style.font} onChange={(e) => set('font', e.target.value)} style={{ fontFamily: FONTS.find((f) => f.id === style.font)?.css }}>
            {FONTS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>}
        <label><small>Effect</small>
          <select className="input" value={style.fx} onChange={(e) => set('fx', e.target.value)}>
            {EFFECTS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        {!def.invite && <label><small>Background</small>
          <select className="input" value={style.bg} onChange={(e) => set('bg', e.target.value)}>
            {BACKGROUNDS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>}
      </div>
      {!def.invite && <label className="dg-field"><small>Moving video background (plays on dark themes)</small>
        <select className="input" value={style.video || 'auto'} onChange={(e) => set('video', e.target.value)}>
          {MOMENT_VIDEOS.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      </label>}
      <div className="dg-row dg-row3">
        <label className="dg-music-pick"><small>{song?.url ? 'Music' : 'Or pick our music'}</small>
          <span className="dg-music">
            <select className="input" value={music} onChange={(e) => { stopMusic(); setPlaying(''); set('music', e.target.value); }}>
              {MUSIC.filter((m) => m.id !== 'custom' || song?.url).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            {music !== 'none' && <button type="button" className="dg-mini" onClick={listen} aria-label={playing ? 'Stop the music' : 'Listen'}>{playing ? <Pause size={14} /> : <Play size={14} />}</button>}
          </span>
        </label>
        {!def.invite && <label><small>Your colour</small>
          <span className="dg-colour">
            <input type="color" value={style.accent || palette.accent.slice(0, 7)} onChange={(e) => set('accent', e.target.value)} aria-label="Accent colour" />
            {style.accent && <button type="button" className="dg-mini" onClick={() => set('accent', '')}>Reset</button>}
          </span>
        </label>}
        <label className="dg-check dg-sfx">
          <input type="checkbox" checked={style.sfx !== false} onChange={(e) => set('sfx', e.target.checked)} />
          <span><Music size={14} /> Sound effects</span>
        </label>
      </div>
    </div>
  );
}
