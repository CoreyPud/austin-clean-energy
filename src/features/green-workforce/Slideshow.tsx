import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export interface Slide { title: string; body: ReactNode }

// A simple slideshow: arrows, keyboard, dots. Works on phones and with a screen reader.
export function Slideshow({ slides, label }: { slides: Slide[]; label: string }) {
  const [raw, setI] = useState(0);
  const i = Math.min(raw, slides.length - 1); // never past the last slide when the deck changes
  const box = useRef<HTMLDivElement>(null);
  const go = (n: number) => setI(Math.min(slides.length - 1, Math.max(0, n)));
  useEffect(() => { setI(0); }, [slides]);
  const s = slides[i];
  return (
    <div className="deck" role="region" aria-roledescription="carousel" aria-label={label} tabIndex={0} ref={box}
      onKeyDown={e => { if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); } if (e.key === 'Home') go(0); if (e.key === 'End') go(slides.length - 1); }}>
      <div className="deck-head">
        <span className="muted" aria-live="polite">Slide {i + 1} of {slides.length}</span>
        <div className="btns">
          <button type="button" onClick={() => go(i - 1)} disabled={i === 0}>Back</button>
          <button type="button" className="primary" onClick={() => go(i + 1)} disabled={i === slides.length - 1}>Next</button>
        </div>
      </div>
      <article className="slide" aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}: ${s.title}`}>
        <h3>{s.title}</h3>
        {s.body}
      </article>
      <div className="dots">
        {slides.map((sl, n) => <button key={n} type="button" className={n === i ? 'dot on' : 'dot'} aria-label={`Go to slide ${n + 1}: ${sl.title}`} aria-current={n === i ? 'true' : undefined} onClick={() => go(n)} />)}
      </div>
    </div>
  );
}
