import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, VolumeX } from 'lucide-react';
import data from '../data/instagram-reels.json';

const INSTAGRAM = 'https://www.instagram.com/preetiandyou';

/* A self-hosted clip: plays muted on loop while on screen, pauses when scrolled away. */
function VideoReel({ reel }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window)) return undefined;
    node.muted = true;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) node.play().catch(() => {});
      else node.pause();
    }, { threshold: 0.4 });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return (
    <>
      <video ref={ref} className="reel-video" src={reel.video} poster={reel.poster} muted loop playsInline preload="metadata" aria-label="Preeti & You reel" />
      <span className="reel-muted" aria-hidden="true"><VolumeX size={14} /></span>
      {reel.id && (
        <a className="reel-link" href={`https://www.instagram.com/reel/${reel.id}/`} target="_blank" rel="noreferrer">
          <Play size={14} /> Watch on Instagram
        </a>
      )}
    </>
  );
}

/* Instagram's own player, only loaded once the card is near the screen. */
function EmbedReel({ reel }) {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window)) { setNear(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); io.disconnect(); }
    }, { rootMargin: '300px' });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="reel-embed">
      {near ? (
        <iframe
          title="Preeti & You on Instagram"
          src={`https://www.instagram.com/reel/${reel.id}/embed/`}
          loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture"
          scrolling="no"
        />
      ) : (
        <span className="reel-placeholder"><Play size={28} /></span>
      )}
    </div>
  );
}

export default function ReelsSection() {
  const reels = (data.reels || []).filter((r) => r.id || r.video);
  const rowRef = useRef(null);
  if (!reels.length) return null;

  const scroll = (dir) => rowRef.current?.scrollBy({ left: dir * rowRef.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <section className="reels-section" aria-labelledby="reels-title">
      <div className="container">
        <div className="reels-head">
          <div>
            <span className="script-kicker light">straight from the gram</span>
            <h2 id="reels-title">Watch the vibe 🎥</h2>
            <p>Real gifts, real unboxings. Follow <b>@preetiandyou</b> for drops first.</p>
          </div>
          <div className="reels-actions">
            <button type="button" className="reel-arrow" onClick={() => scroll(-1)} aria-label="Previous reels"><ChevronLeft size={20} /></button>
            <button type="button" className="reel-arrow" onClick={() => scroll(1)} aria-label="Next reels"><ChevronRight size={20} /></button>
            <a className="btn btn-insta" href={INSTAGRAM} target="_blank" rel="noreferrer">Follow on Instagram</a>
          </div>
        </div>
        <div className="reels-row" ref={rowRef}>
          {reels.map((reel) => (
            <div className="reel-card" key={reel.id || reel.video}>
              {reel.video ? <VideoReel reel={reel} /> : <EmbedReel reel={reel} />}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
