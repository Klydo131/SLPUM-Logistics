'use client';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

// The keys of a PowerPoint show, so a clicker works too.
const KEYS = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, Enter: 1, n: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Backspace: -1, p: -1, Home: -Infinity, End: Infinity };

export function Show({ back, children }) {
  const show = useRef(null), bar = useRef(null), router = useRouter();
  useEffect(() => {
    const stage = show.current, tools = bar.current, slides = [...stage.children], [previous, where, next, full] = tools.children, off = new AbortController(), on = { signal: off.signal };
    let at = Math.min(slides.length, Math.max(1, Number(location.hash.slice(1)) || 1)) - 1, rest, from;
    const go = to => {
      at = Math.min(slides.length - 1, Math.max(0, to));
      slides.forEach((slide, i) => { slide.classList.toggle('now', i === at); slide.classList.toggle('past', i < at); slide.inert = i !== at; });
      where.textContent = at + 1 + ' of ' + slides.length;
      previous.disabled = at === 0; next.disabled = at === slides.length - 1;
      history.replaceState(history.state, '', '#' + (at + 1));
    };
    const wake = () => { tools.classList.remove('rest'); clearTimeout(rest); rest = setTimeout(() => tools.classList.add('rest'), 2500); };
    addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'Escape' && !document.fullscreenElement) return router.push(back);
      if (!KEYS[event.key] || ([' ', 'Enter'].includes(event.key) && event.target.closest('button, a'))) return;
      event.preventDefault(); go(at + KEYS[event.key]);
    }, on);
    previous.addEventListener('click', () => go(at - 1), on); next.addEventListener('click', () => go(at + 1), on);
    full.hidden = !document.fullscreenEnabled;
    full.addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(), on);
    stage.addEventListener('pointerdown', event => { from = event.clientX; }, on);
    stage.addEventListener('pointerup', event => { const moved = event.clientX - from; if (Math.abs(moved) > 50) go(at + (moved < 0 ? 1 : -1)); }, on);
    addEventListener('pointermove', wake, on); addEventListener('focusin', wake, on);
    document.documentElement.classList.add('presenting'); tools.hidden = false; go(at); wake();
    return () => { off.abort(); clearTimeout(rest); document.documentElement.classList.remove('presenting'); if (document.fullscreenElement) document.exitFullscreen(); };
  }, [back, router]);
  return <><div id="show" ref={show}>{children}</div>
    <div className="bar" id="bar" ref={bar} hidden suppressHydrationWarning><button id="back" aria-label="Previous slide">Back</button><output id="where" /><button id="next" aria-label="Next slide">Next</button><button id="full">Full screen</button><a href={back}>Close</a></div></>;
}
