// Small helpers. Every page also works without them.
const $ = id => document.getElementById(id);

const invalid = event => event.target.matches?.('input, textarea, select') && event.target.toggleAttribute('aria-invalid', event.target.matches(':user-invalid')) && event.target.setAttribute('aria-invalid', 'true');
document.addEventListener('blur', invalid, true);
document.addEventListener('input', event => event.target.hasAttribute?.('aria-invalid') && invalid(event));

// A second press while the first is on its way would only give an error.
document.addEventListener('submit', event => { if (event.target.dataset.sent) event.preventDefault(); else event.target.dataset.sent = '1'; });
addEventListener('pageshow', () => document.querySelectorAll('form[data-sent]').forEach(form => delete form.dataset.sent));

// Saves a report while it is being filled in, one save at a time.
const report = $('report');
if (report) {
  const say = text => { $('saved').textContent = text; };
  let timer, busy = null, changed = false, stopped = false;
  const save = async () => {
    if (busy || stopped || !changed || report.dataset.sent) return;
    if (!report.checkValidity()) return say('Not saved yet: one figure is not a whole number.');
    changed = false;
    const body = new URLSearchParams(new FormData(report));
    body.set('step', 'save');
    say('Saving…');
    busy = fetch(location.pathname, { method: 'POST', body, headers: { Accept: 'application/json' } }).then(async answer => {
      const result = await answer.json();
      if (answer.ok) { report.elements.version.value = result.version; return say('Saved'); }
      // Trying again helps only when the server was busy. After any other answer a person has to look.
      stopped = answer.status < 500; changed = true; say('Not saved. ' + result.error);
    }).catch(() => { changed = true; say('Not saved yet. Check the connection.'); }).finally(() => { busy = null; });
    await busy;
    if (changed && !stopped) timer = setTimeout(save, 3000);
  };
  report.addEventListener('input', () => { changed = true; clearTimeout(timer); timer = setTimeout(save, 900); });
  // Sending waits for a save that is under way, or it would carry an old version number.
  report.addEventListener('submit', event => {
    clearTimeout(timer);
    if (!busy) { changed = false; return; }
    event.preventDefault();
    const button = event.submitter;
    busy.finally(() => { delete report.dataset.sent; report.requestSubmit(button); });
  });
  addEventListener('beforeunload', event => { if (changed) event.preventDefault(); });
}

const show = $('show');
if (show) {
  const slides = [...show.children], bar = $('bar');
  let at = Math.min(slides.length, Math.max(1, Number(location.hash.slice(1)) || 1)) - 1, rest;
  const go = to => {
    at = Math.min(slides.length - 1, Math.max(0, to));
    slides.forEach((slide, i) => { slide.classList.toggle('now', i === at); slide.classList.toggle('past', i < at); slide.inert = i !== at; });
    $('where').textContent = at + 1 + ' of ' + slides.length;
    $('back').disabled = at === 0; $('next').disabled = at === slides.length - 1;
    history.replaceState(null, '', '#' + (at + 1));
  };
  const wake = () => { bar.classList.remove('rest'); clearTimeout(rest); rest = setTimeout(() => bar.classList.add('rest'), 2500); };
  // The keys of a PowerPoint show, so a clicker works too.
  const KEYS = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, Enter: 1, n: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Backspace: -1, p: -1, Home: -Infinity, End: Infinity };
  addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && !document.fullscreenElement) location.href = show.dataset.back;
    if (!KEYS[event.key] || ([' ', 'Enter'].includes(event.key) && event.target.closest('button, a'))) return;
    event.preventDefault(); go(at + KEYS[event.key]);
  });
  $('next').onclick = () => go(at + 1); $('back').onclick = () => go(at - 1);
  if (document.fullscreenEnabled) $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); else $('full').hidden = true;
  let from;
  show.addEventListener('pointerdown', event => { from = event.clientX; });
  show.addEventListener('pointerup', event => { const moved = event.clientX - from; if (Math.abs(moved) > 50) go(at + (moved < 0 ? 1 : -1)); });
  addEventListener('pointermove', wake); addEventListener('focusin', wake);
  document.documentElement.classList.add('presenting'); bar.hidden = false; go(at); wake();
}

const download = $('powerpoint');
if (download) {
  download.hidden = false;
  download.onclick = async () => {
    $('made').textContent = 'Making the file…';
    try { const { makeDeck } = await import('./powerpoint.mjs'); await makeDeck(JSON.parse($('deck').textContent)); $('made').textContent = 'Look in your downloads.'; }
    catch { $('made').textContent = 'The file could not be made. Try again, or print this page.'; }
  };
}
