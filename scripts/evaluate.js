// Тексеру сапасын есептейді: npm run evaluate
import { analyze } from '../src/analyze.js';
import { MESSAGES } from '../data/messages.js';
import { CHECK_1 } from '../data/check-1.js';
import { CHECK_2 } from '../data/check-2.js';

function report(name, rows) {
  const flagged = (m) => analyze(m.text).level !== 'low';
  const scams = rows.filter((m) => m.scam);
  const legit = rows.filter((m) => !m.scam);
  const caught = scams.filter(flagged);
  const falseAlarms = legit.filter(flagged);
  console.log(`\n${name}: ${rows.length} messages`);
  console.log(`  scams flagged:      ${caught.length}/${scams.length}`);
  console.log(`  legitimate flagged: ${falseAlarms.length}/${legit.length}`);
  for (const m of rows) {
    const r = analyze(m.text);
    if ((r.level !== 'low') !== m.scam || process.argv.includes('--all')) {
      const mark = (r.level !== 'low') === m.scam ? 'ok  ' : 'MISS';
      console.log(`  ${mark} [${m.scam ? 'scam' : 'legit'} ${r.level} ${r.score}] ${m.text}`);
      console.log(`       ${r.signals.map((s) => s.id).join(', ') || 'no signs'}`);
    }
  }
}

report('Tuning set', MESSAGES);
report('Check set 1 (first unseen run: 10/18 scams, 0/18 false alarms)', CHECK_1);
report('Check set 2 (first unseen run: 14/18 scams, 2/18 false alarms)', CHECK_2);
console.log('\nRules were improved after each first run, so the numbers above are regression checks,');
console.log('not an independent accuracy estimate. All messages were written by the author.');
