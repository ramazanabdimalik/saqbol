import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, segment, foldLookalikes } from '../src/analyze.js';
import { findLinks, judgeLink, editDistance } from '../src/links.js';
import { SIGNALS, COMPUTED_WEIGHTS, COMBOS } from '../src/signals.js';
import { STRINGS } from '../src/i18n.js';
import { MESSAGES } from '../data/messages.js';
import { CHECK_1 } from '../data/check-1.js';
import { CHECK_2 } from '../data/check-2.js';

const ids = (text) => analyze(text).signals.map((s) => s.id);
const linkId = (text) => judgeLink(findLinks(text)[0])?.id ?? null;

test('empty input has its own level', () => {
  assert.equal(analyze('').level, 'empty');
  assert.equal(analyze('  \n ').level, 'empty');
  assert.equal(analyze(undefined).level, 'empty');
});

test('every example message gets the expected verdict', () => {
  for (const m of [...MESSAGES, ...CHECK_1, ...CHECK_2]) {
    const { level, score } = analyze(m.text);
    assert.equal(level !== 'low', m.scam, `${level} ${score}: ${m.text}`);
  }
});

test('asking for a code is high risk, warning about a code is not', () => {
  assert.equal(analyze('Сообщите код из смс').level, 'high');
  assert.equal(analyze('SMS кодты айтыңыз').level, 'high');
  assert.equal(analyze('Send me the code').level, 'high');
  assert.ok(!ids('Никому не сообщайте код').includes('code_request'));
  assert.ok(!ids('Кодты ешкімге айтпаңыз').includes('code_request'));
  assert.ok(!ids('Never share your code').includes('code_request'));
});

test('official domains pass, imitations do not', () => {
  assert.equal(linkId('https://kaspi.kz/shop'), null);
  assert.equal(linkId('my.egov.kz'), null);
  assert.equal(linkId('kaspi.kz.login.top'), 'link_fake_brand');
  assert.equal(linkId('kaspl.kz'), 'link_fake_brand');
  assert.equal(linkId('https://kaspi.kz@evil.com/x'), 'link_hidden');
  assert.equal(linkId('http://192.168.4.20/pay'), 'link_hidden');
  assert.equal(linkId('https://kаspi.kz'), 'link_hidden'); // кириллше «а»
  assert.equal(linkId('bit.ly/abc'), 'link_short');
  assert.equal(linkId('t.me/someone'), 'link_chat');
});

test('numbers, times and e-mails are not links', () => {
  assert.deepEqual(findLinks('Сома 4.350 тг, 10.30-да, кездесу 12.05.2026'), []);
  assert.deepEqual(findLinks('Хат: aigul@mail.kz'), []);
});

test('look-alike letters are caught, Kazakh suffixes are not', () => {
  assert.equal(foldLookalikes('Kаspi').spans.length, 1); // кириллше «а»
  assert.equal(foldLookalikes('Kaspiге кір').spans.length, 0);
  assert.equal(foldLookalikes('SMS-код').spans.length, 0);
  assert.equal(foldLookalikes('Kаspi').text, 'Kaspi');
});

test('edit distance', () => {
  assert.equal(editDistance('kaspi', 'kaspi'), 0);
  assert.equal(editDistance('kaspi', 'kaspl'), 1);
  assert.equal(editDistance('kaspi', 'halyk'), 5 - 1);
});

test('spans stay inside the text and segments rebuild it exactly', () => {
  for (const m of [...MESSAGES, ...CHECK_1, ...CHECK_2]) {
    const { signals } = analyze(m.text);
    for (const s of signals) {
      for (const { start, end } of s.spans) assert.ok(start >= 0 && end > start && end <= m.text.length);
    }
    assert.equal(segment(m.text, signals).map((p) => p.text).join(''), m.text);
  }
});

test('long hostile input finishes quickly', () => {
  const started = performance.now();
  analyze('код '.repeat(1250) + 'a'.repeat(3000) + 'вам положена '.repeat(200));
  assert.ok(performance.now() - started < 1500);
});

test('every signal and interface string exists in all three languages', () => {
  const signalIds = [...SIGNALS.map((s) => s.id), ...Object.keys(COMPUTED_WEIGHTS)];
  const keys = (obj, prefix = '') => Object.entries(obj).flatMap(([k, v]) => (
    v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
  const reference = keys(STRINGS.kk).sort();
  for (const lang of ['kk', 'ru', 'en']) {
    assert.deepEqual(keys(STRINGS[lang]).sort(), reference, lang);
    for (const id of signalIds) {
      assert.ok(STRINGS[lang].signals[id]?.title, `${lang} ${id} title`);
      assert.ok(STRINGS[lang].signals[id]?.why, `${lang} ${id} why`);
    }
  }
  for (const c of COMBOS) for (const id of c.ids) assert.ok(signalIds.includes(id), id);
});
