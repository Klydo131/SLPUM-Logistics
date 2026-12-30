// A PowerPoint file with charts that can still be edited. PptxGenJS comes from public/powerpoint.js.
import { periodName } from '../../lib/rules.mjs';

const INK = '10263A', MUTED = '4F6172', COUNT = '27639A', GOLD = 'C07F0A', SEA = '0F3150', FOAM = 'BCD3E6', say = n => n.toLocaleString('en');

export async function makeDeck(deck) {
  const ppt = new globalThis.PptxGenJS(), MADE = 'SLPUM';
  ppt.layout = 'LAYOUT_WIDE'; ppt.title = deck.title; ppt.author = 'SLPUM Logistics';
  ppt.defineSlideMaster({ title: MADE, background: { color: 'FFFFFF' } });
  const add = (foot, first) => {
    const page = ppt.addSlide({ masterName: MADE }), quiet = first ? FOAM : MUTED;
    if (first) page.background = { color: SEA };
    const text = (words, x, y, w, h, size, color = INK, more = {}) => page.addText(String(words), { x, y, w, h, fontFace: 'Arial', fontSize: size, color, margin: 0, valign: 'middle', fit: 'shrink', ...more });
    text(deck.place, .6, .35, 8, .4, 14, quiet); text(periodName(deck.period), 8.7, .35, 4, .4, 14, quiet, { align: 'right' });
    text(deck.title, .6, 6.85, 6, .35, 12, quiet); text(foot, 6.7, 6.85, 6, .35, 12, quiet, { align: 'right' });
    return { page, text };
  };
  const { text } = add(say(deck.approved) + ' of ' + say(deck.expected) + ' reports approved', true);
  text(deck.title, .6, 2.3, 12, 1.6, 44, 'FFFFFF', { bold: true }); text(deck.about, .6, 4, 12, .6, 20, FOAM);
  for (const s of deck.slides) {
    const { page, text } = add('From ' + say(s.counted) + ' of ' + say(deck.expected) + ' places' + (s.counted < deck.expected ? ', not the full total' : ''));
    text(s.label, .6, 1.5, 4.6, .9, 26, INK, { bold: true });
    text(s.total === null ? 'Not counted' : say(s.total), .6, 2.5, 4.6, 1.4, s.total === null ? 30 : 66, INK, { bold: true });
    if (s.needed != null) text(say(s.needed) + ' needed', .6, 4, 4.6, .5, 18, MUTED);
    const rows = s.rows.filter(r => r.value !== null).sort((a, b) => b.value - a.value), some = rows.slice(0, 12), trend = s.trend.filter(p => p.value !== null);
    const list = some.length ? some.toReversed().map(r => [r.name, r.value, r.needed]) : trend.map(p => [periodName(p.period) + (p.full ? '' : ' (not complete)'), p.value]);
    if (!list.length) continue;
    const labels = list.map(x => x[0]), needs = list.some(x => x[2] != null), series = [{ name: s.label, labels, values: list.map(x => x[1]) }, ...(needs ? [{ name: 'Needed', labels, values: list.map(x => x[2] ?? 0) }] : [])];
    page.addChart(ppt.ChartType.bar, series, { x: 5.5, y: 1.2, w: 7.2, h: 5.3, barDir: some.length ? 'bar' : 'col', barGapWidthPct: 60, chartColors: needs ? [COUNT, GOLD] : [COUNT], showValue: true, showLegend: needs, legendPos: 'b', valAxisHidden: true, valAxisMinVal: 0,
      valGridLine: { style: 'none' }, catAxisLabelColor: INK, catAxisLabelFontSize: 13, dataLabelColor: INK, dataLabelFontSize: 13, dataLabelFormatCode: '#,##0', dataLabelPosition: 'outEnd', altText: s.label + ': ' + list.map(x => x[0] + ' ' + say(x[1])).join(', ') });
    if (rows.length > some.length) text('and ' + (rows.length - some.length) + ' more places', 5.5, 6.45, 7.2, .35, 12, MUTED);
  }
  // The library's own download sets an inline style, which our security policy blocks.
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await ppt.write({ outputType: 'blob' })), download: 'SLPUM ' + deck.title.replace(/[^\p{L}\p{N} -]/gu, '') + '.pptx' });
  link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
