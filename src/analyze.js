import { findLinks, judgeLink } from './links.js';
import { SIGNALS, COMPUTED_WEIGHTS, COMBOS } from './signals.js';

export const HIGH_FROM = 60;
export const MEDIUM_FROM = 25;

// Көзге бірдей көрінетін әріптер: латын -> кирилл.
const TO_CYR = { a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', i: 'і' };
const TO_LAT = Object.fromEntries(Object.entries(TO_CYR).map(([lat, cyr]) => [cyr, lat]));

const isLatin = (ch) => /[a-z]/iu.test(ch);
const isCyrillic = (ch) => /\p{Script=Cyrillic}/iu.test(ch);

/**
 * «Kаspi» сөзіндегі кириллше «а» сияқты алмастырылған әріптерді табады.
 * Мәтіннің ұзындығы өзгермейді, сондықтан табылған орындар түпнұсқамен дәл келеді.
 */
export function foldLookalikes(text, skipRanges = []) {
  const spans = [];
  let folded = '';
  let last = 0;
  for (const match of text.matchAll(/\p{L}{3,}/gu)) {
    const word = match[0];
    const start = match.index;
    if (skipRanges.some((r) => start < r.end && start + word.length > r.start)) continue;
    const latin = [...word].filter(isLatin);
    const cyrillic = [...word].filter(isCyrillic);
    if (!latin.length || !cyrillic.length) continue;
    const latinIsMinor = latin.length <= cyrillic.length;
    const [minor, map] = latinIsMinor ? [latin, TO_CYR] : [cyrillic, TO_LAT];
    if (!minor.every((ch) => map[ch.toLowerCase()])) continue; // «Kaspiге»: жалғау, алдау емес
    folded += text.slice(last, start);
    folded += [...word].map((ch) => (minor.includes(ch) ? map[ch.toLowerCase()] : ch)).join('');
    last = start + word.length;
    spans.push({ start, end: last });
  }
  return { text: folded + text.slice(last), spans };
}

function sentenceAround(text, start, end) {
  const before = Math.max(...['.', '!', '?', '\n'].map((ch) => text.lastIndexOf(ch, start - 1)));
  const after = text.slice(end).search(/[.!?\n]/u);
  return text.slice(before + 1, after === -1 ? text.length : end + after);
}

/** Салмақтарды қосады: әр белгі «қауіпсіз» ықтималдығын азайтады, нәтиже 0–100. */
function combine(weights) {
  const safe = weights.reduce((left, w) => left * (1 - w / 100), 1);
  return Math.round((1 - safe) * 100);
}

/**
 * @param {string} input Тексерілетін хабарлама
 * @returns {{score:number, level:'empty'|'low'|'medium'|'high',
 *   signals:{id:string, weight:number, brand?:string, spans:{start:number,end:number}[]}[]}}
 */
export function analyze(input) {
  const text = String(input ?? '');
  if (!text.trim()) return { score: 0, level: 'empty', signals: [] };

  const found = new Map();
  const add = (id, weight, span, extra = {}) => {
    if (!found.has(id)) found.set(id, { id, weight, spans: [], ...extra });
    found.get(id).spans.push(span);
  };

  const links = findLinks(text);
  for (const link of links) {
    const verdict = judgeLink(link);
    if (!verdict) continue;
    const { id, ...extra } = verdict;
    add(id, COMPUTED_WEIGHTS[id], { start: link.start, end: link.end }, extra);
  }

  const folded = foldLookalikes(text, links);
  for (const span of folded.spans) add('mixed_letters', COMPUTED_WEIGHTS.mixed_letters, span);

  for (const signal of SIGNALS) {
    for (const pattern of signal.patterns) {
      for (const match of folded.text.matchAll(pattern)) {
        const start = match.index;
        const end = start + match[0].trimEnd().length;
        if (signal.unless?.(sentenceAround(folded.text, start, end))) continue;
        const spans = found.get(signal.id)?.spans ?? [];
        if (spans.some((s) => start < s.end && end > s.start)) continue;
        add(signal.id, signal.weight, { start, end });
      }
    }
  }

  const signals = [...found.values()].sort((a, b) => b.weight - a.weight);
  for (const s of signals) s.spans.sort((a, b) => a.start - b.start);

  const combos = COMBOS.filter((c) => c.ids.every((id) => found.has(id))).map((c) => c.weight);
  const score = combine([...signals.map((s) => s.weight), ...combos]);
  let level = 'low';
  if (score >= HIGH_FROM) level = 'high';
  else if (score >= MEDIUM_FROM) level = 'medium';
  return { score, level, signals };
}

/** Мәтінді белгіленген және белгіленбеген бөліктерге бөледі (бір жерде бірнеше белгі болуы мүмкін). */
export function segment(text, signals) {
  const cuts = new Set([0, text.length]);
  for (const s of signals) for (const { start, end } of s.spans) cuts.add(start).add(end);
  const points = [...cuts].sort((a, b) => a - b);
  const parts = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [start, end] = [points[i], points[i + 1]];
    const ids = signals
      .filter((s) => s.spans.some((r) => r.start <= start && r.end >= end))
      .map((s) => s.id);
    parts.push({ text: text.slice(start, end), ids });
  }
  return parts;
}
