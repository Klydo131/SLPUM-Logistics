// Pages are written as h`...`. Every value put into one is escaped, so what a person types can never become part of the page.
class Safe { constructor(text) { this.text = text; } toString() { return this.text; } }
const CODES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const put = value => value instanceof Safe ? value.text : Array.isArray(value) ? value.map(put).join('') :
  value === null || value === undefined || value === false || value === true ? '' : String(value).replace(/[&<>"']/g, c => CODES[c]);
export const h = (parts, ...values) => new Safe(parts.reduce((page, part, i) => page + put(values[i - 1]) + part));
// Data for a script. The browser never runs it, and < is written so that it cannot close the tag.
export const data = (id, value) => new Safe('<script type="application/json" id="' + id + '">' + JSON.stringify(value).replaceAll('<', '\\u003c') + '</script>');
