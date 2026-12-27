import { analyze, segment } from './analyze.js';
import { STRINGS } from './i18n.js';
import { MESSAGES } from '../data/messages.js';

const ROUND = 8;
const VIEWS = ['check', 'train', 'help'];
const PHONES = [
  ['Kaspi Bank', '9999'], ['Halyk Bank', '9595'], ['ForteBank', '7575'],
  ['Alatau City Bank', '7711'], ['Bereke Bank', '5030'], ['Bank CenterCredit', '505'],
  ['Home Credit Bank', '7979'], ['Freedom Bank', '595'], ['Bank RBK', '7888'],
];
// Реті src/i18n.js ішіндегі exampleNames тізімімен бірдей.
const EXAMPLES = {
  kk: [0, 2, 5, 20], ru: [8, 9, 11, 27], en: [18, 19, 17, 35],
};

const main = document.getElementById('main');
const state = { lang: 'kk', view: 'check', text: '', result: null, game: null };

// --- Көмекші функциялар ---

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

const t = () => STRINGS[state.lang];
const lookup = (path) => path.split('.').reduce((obj, key) => obj[key], t());

function loadLang() {
  try {
    const saved = localStorage.getItem('saqbol-lang');
    if (STRINGS[saved]) return saved;
  } catch { /* жад жабық болса, браузер тілін аламыз */ }
  const wanted = navigator.languages?.map((l) => l.slice(0, 2)).find((l) => STRINGS[l]);
  return wanted ?? 'kk';
}

function setLang(lang) {
  state.lang = lang;
  try { localStorage.setItem('saqbol-lang', lang); } catch { /* міндетті емес */ }
  render();
}

// --- Белгіленген хабарлама мен түсіндірмелер ---

function markedMessage(text, signals) {
  const numbers = new Map(signals.map((s, i) => [s.id, i + 1]));
  const labelled = new Set();
  const strong = new Set(signals.filter((s) => s.weight >= 40).map((s) => s.id));
  const parts = segment(text, signals).map(({ text: piece, ids }) => {
    if (!ids.length) return piece;
    const fresh = ids.filter((id) => !labelled.has(id));
    fresh.forEach((id) => labelled.add(id));
    return el('mark', { class: ids.some((id) => strong.has(id)) ? 'strong' : null, 'data-ids': ids.join(' ') },
      piece,
      fresh.map((id) => el('sup', {}, String(numbers.get(id)))));
  });
  return el('p', { class: 'message', dir: 'auto' }, parts);
}

function notesList(signals) {
  const highlight = (id, on) => {
    for (const mark of main.querySelectorAll('mark')) {
      if (mark.dataset.ids.split(' ').includes(id)) mark.classList.toggle('active', on);
    }
  };
  return el('ol', { class: 'notes' }, signals.map((s) => el('li', {
    onmouseenter: () => highlight(s.id, true),
    onmouseleave: () => highlight(s.id, false),
  },
  el('h3', {}, t().signals[s.id].title),
  el('p', {}, t().signals[s.id].why))));
}

// --- Тексеру беті ---

function runCheck(text) {
  state.text = text;
  state.result = analyze(text);
  render();
  document.getElementById('verdict')?.focus();
}

function checkForm() {
  const s = t().check;
  const error = el('p', { class: 'error', id: 'input-error', role: 'alert' });
  const input = el('textarea', {
    id: 'input', rows: 6, maxlength: 5000, placeholder: s.placeholder,
    'aria-describedby': 'input-error', autocomplete: 'off', spellcheck: 'false',
    oninput: () => { state.text = input.value; error.textContent = ''; },
  });
  input.value = state.text;
  const submit = () => {
    if (!input.value.trim()) {
      error.textContent = s.empty;
      input.focus();
      return;
    }
    runCheck(input.value);
  };
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit();
  });
  return [
    el('div', { class: 'intro' }, el('h1', {}, s.heading), el('p', { class: 'lead' }, s.lead)),
    el('div', { class: 'sheet composer' },
      el('label', { for: 'input' }, s.inputLabel), input, error,
      el('button', { type: 'button', class: 'primary', onclick: submit }, s.submit)),
    el('section', { class: 'examples' },
      el('h2', {}, s.examples),
      el('ul', {}, EXAMPLES[state.lang].map((index, i) => el('li', {},
        el('button', { type: 'button', class: 'plain', onclick: () => runCheck(MESSAGES[index].text) },
          s.exampleNames[i]))))),
  ];
}

function shareText() {
  const s = t();
  const { level, signals } = state.result;
  const lines = [`${s.share.level}: ${s.levels[level].name}`, s.levels[level].text];
  if (signals.length) lines.push(`${s.share.signs}:`, ...signals.map((x) => `- ${s.signals[x.id].title}`));
  lines.push(...s.advice[level]);
  if (location.protocol.startsWith('http')) lines.push(`${s.share.check}: ${location.href.split('#')[0]}`);
  return lines.join('\n');
}

function checkResult() {
  const s = t();
  const { level, signals } = state.result;
  const copyButton = el('button', {
    type: 'button', class: 'secondary',
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(shareText());
        copyButton.textContent = s.check.copied;
      } catch {
        copyButton.textContent = s.check.copyFailed;
      }
    },
  }, s.check.copy);
  return [
    el('div', { class: `verdict ${level}`, id: 'verdict', tabindex: '-1' },
      el('h1', {}, s.levels[level].name), el('p', {}, s.levels[level].text)),
    el('div', { class: 'reading' },
      el('section', { class: 'sheet' }, el('h2', {}, s.check.message), markedMessage(state.text, signals)),
      el('section', { class: 'margin' },
        el('h2', {}, s.check.notes),
        signals.length ? notesList(signals) : el('p', {}, s.check.nothing))),
    el('section', { class: 'next' },
      el('h2', {}, s.check.next),
      el('ul', {}, s.advice[level].map((line) => el('li', {}, line))),
      el('div', { class: 'actions' },
        el('button', {
          type: 'button', class: 'primary',
          onclick: () => {
            state.result = null;
            state.text = '';
            render();
            document.getElementById('input').focus();
          },
        }, s.check.again),
        copyButton)),
  ];
}

// --- Жаттығу беті ---

function shuffle(items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Таңдалған тілдегі алаяқтық пен шынайы хабарламаны теңдей араластырады. */
function newGame() {
  const pick = (scam) => {
    const own = shuffle(MESSAGES.filter((m) => m.scam === scam && m.lang === state.lang));
    const other = shuffle(MESSAGES.filter((m) => m.scam === scam && m.lang !== state.lang));
    return [...own, ...other].slice(0, ROUND / 2);
  };
  state.game = { rounds: shuffle([...pick(true), ...pick(false)]), index: 0, answers: [], done: false };
}

function trainStart() {
  const s = t().train;
  return el('div', { class: 'intro' }, el('h1', {}, s.heading), el('p', { class: 'lead' }, s.lead),
    el('button', {
      type: 'button', class: 'primary', onclick: () => { newGame(); render(); focusMain(); },
    }, s.start));
}

function trainRound() {
  const s = t().train;
  const { game } = state;
  const message = game.rounds[game.index];
  const answer = game.answers[game.index];
  const answered = answer !== undefined;
  const { signals } = analyze(message.text);
  const choose = (value) => {
    game.answers[game.index] = value;
    render();
    document.getElementById('verdict')?.focus();
  };
  const last = game.index === game.rounds.length - 1;
  const correct = answer === message.scam;
  return [
    el('p', { class: 'progress' }, s.progress(game.index + 1, game.rounds.length)),
    el('div', { class: answered && message.scam ? 'reading' : 'reading single' },
      el('section', { class: 'sheet' }, answered && message.scam
        ? markedMessage(message.text, signals)
        : el('p', { class: 'message', dir: 'auto' }, message.text)),
      answered && message.scam ? el('section', { class: 'margin' }, notesList(signals)) : null),
    answered
      ? el('div', { class: `answer ${correct ? 'right' : 'wrong'}` },
        el('p', { id: 'verdict', tabindex: '-1' },
          el('strong', {}, correct ? s.right : s.wrong), ' ',
          message.scam ? s.wasScam : `${s.wasLegit} ${s.reasons[message.reason]}`),
        el('button', {
          type: 'button', class: 'primary',
          onclick: () => {
            if (last) game.done = true;
            else game.index += 1;
            render();
            focusMain();
          },
        }, last ? s.finish : s.next))
      : el('div', { class: 'choices' },
        el('button', { type: 'button', class: 'choice scam', onclick: () => choose(true) }, s.scam),
        el('button', { type: 'button', class: 'choice legit', onclick: () => choose(false) }, s.legit)),
  ];
}

function trainResult() {
  const s = t().train;
  const { rounds, answers } = state.game;
  const wrong = rounds.filter((m, i) => answers[i] !== m.scam);
  const right = rounds.length - wrong.length;
  let grade = 'low';
  if (right >= rounds.length - 1) grade = 'good';
  else if (right >= rounds.length / 2) grade = 'mid';
  return [
    el('div', { class: 'intro' }, el('h1', {}, s.result(right, rounds.length)),
      el('p', { class: 'lead' }, s.resultText[grade]),
      el('button', {
        type: 'button', class: 'primary', onclick: () => { newGame(); render(); focusMain(); },
      }, s.again)),
    wrong.length ? el('section', { class: 'mistakes' }, el('h2', {}, s.mistakes),
      wrong.map((m) => el('div', { class: 'sheet' },
        m.scam ? markedMessage(m.text, analyze(m.text).signals) : el('p', { class: 'message' }, m.text),
        el('p', { class: 'reason' }, m.scam ? s.wasScam : `${s.wasLegit} ${s.reasons[m.reason]}`)))) : null,
  ];
}

function trainView() {
  if (!state.game) return trainStart();
  return state.game.done ? trainResult() : trainRound();
}

// --- Көмек беті ---

function helpView() {
  const s = t().help;
  const phone = ([name, number]) => el('div', {}, el('dt', {}, name),
    el('dd', {}, el('a', { href: `tel:${number}` }, number)));
  return [
    el('div', { class: 'intro' }, el('h1', {}, s.heading), el('p', { class: 'lead' }, s.lead)),
    el('div', { class: 'reading' },
      el('ol', { class: 'steps sheet' }, s.steps.map((step) => el('li', {},
        el('h2', {}, step.title), el('p', {}, step.text)))),
      el('section', { class: 'margin' }, el('h2', {}, s.phones),
        el('dl', { class: 'phones' },
          [[s.police, '102'], [s.unified, '116'], [s.nationalBank, '1477'], ...PHONES].map(phone)),
        el('p', { class: 'source' }, s.source))),
  ];
}

// --- Бетті салу ---

function focusMain() {
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function render() {
  document.documentElement.lang = state.lang;
  document.title = t().title;
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = lookup(node.dataset.t);
  for (const node of document.querySelectorAll('[data-aria]')) node.setAttribute('aria-label', lookup(node.dataset.aria));
  for (const node of document.querySelectorAll('[data-lang]')) {
    node.setAttribute('aria-pressed', String(node.dataset.lang === state.lang));
  }
  for (const link of document.querySelectorAll('.nav a')) {
    if (link.hash === `#${state.view}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const views = {
    check: () => (state.result ? checkResult() : checkForm()),
    train: trainView,
    help: helpView,
  };
  main.replaceChildren(...[views[state.view]()].flat().filter(Boolean));
  main.dataset.view = state.view;
}

function route() {
  const wanted = location.hash.slice(1);
  if (!VIEWS.includes(wanted) && wanted) return; // #main сияқты бет ішіндегі сілтеме
  const next = wanted || 'check';
  const changed = next !== state.view;
  state.view = next;
  render();
  if (changed) focusMain();
}

for (const button of document.querySelectorAll('[data-lang]')) {
  button.addEventListener('click', () => setLang(button.dataset.lang));
}
window.addEventListener('hashchange', route);
state.lang = loadLang();
route();
