'use strict';

const $ = selector => document.querySelector(selector);
const NONE = 'אין שורש ממשי';
const names = {
  squares: 'ריבוע', cubes: 'חזקה שלישית', fourths: 'חזקה רביעית',
  higher: 'חזקות 5 עד 10', roots: 'שורש ריבועי'
};
const bank = new Map();

function addPowerPair(n, exponent, group) {
  for (const base of [n, -n]) {
    const id = 'p:' + base + ':' + exponent;
    bank.set(id, { id, group, base, exponent, value: base ** exponent });
  }
}
for (let n = 1; n <= 20; n++) {
  addPowerPair(n, 2, 'squares');
  if (n <= 6) addPowerPair(n, 3, 'cubes');
  if (n <= 5) addPowerPair(n, 4, 'fourths');
  for (const type of ['ordinary', 'outside', 'inside']) {
    const id = 'r:' + type + ':' + n;
    const radicand = type === 'inside' ? -n * n : n * n;
    const value = type === 'inside' ? NONE : type === 'outside' ? -n : n;
    bank.set(id, { id, group: 'roots', type, n, radicand, value });
  }
}
addPowerPair(3, 5, 'higher');
for (let e = 5; e <= 10; e++) addPowerPair(2, e, 'higher');

function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function optionsFor(q) {
  const choices = new Set([q.value]);
  if (q.group === 'roots') {
    choices.add(NONE);
    choices.add(q.n);
    choices.add(-q.n);
    const near = q.n === 1 ? 2 : q.n - 1;
    choices.add(Math.random() < 0.5 ? near : -near);
  } else {
    const { base, exponent, value } = q;
    const candidates = shuffle([
      -value, base * exponent, base ** (exponent - 1),
      (Math.abs(base) + 1) ** exponent * Math.sign(value),
      (Math.abs(base) - 1) ** exponent * Math.sign(value),
      value + Math.sign(value), exponent, -exponent
    ]);
    for (const v of candidates) {
      if (choices.size === 4) break;
      if (Math.abs(v) <= 1024) choices.add(v);
    }
  }
  return shuffle(choices);
}

const show = value => String(value).replace('-', '−');
const number = v => v === NONE ? NONE : '<bdi dir="ltr">' + show(v) + '</bdi>';
const baseText = x => x < 0 ? '(' + show(x) + ')' : show(x);
function formula(q) {
  let inner, label;
  if (q.group === 'roots') {
    const outer = q.type === 'outside';
    label = (outer ? 'מינוס ' : '') + 'שורש ריבועי של ' + (q.radicand < 0 ? 'מינוס ' : '') + Math.abs(q.radicand);
    inner = (outer ? '−' : '') + '<span class="root"><svg aria-hidden="true" viewBox="0 0 30 60" preserveAspectRatio="none"><path d="M1 33 L7 30 L15 55 L28 1.6 H30" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"/></svg><span class="radicand">' + show(q.radicand) + '</span></span>';
  } else {
    inner = baseText(q.base) + '<sup>' + q.exponent + '</sup>';
    label = (q.base < 0 ? 'מינוס ' : '') + Math.abs(q.base) + ' בחזקת ' + q.exponent;
  }
  return '<span dir="ltr" class="formula" role="img" aria-label="' + label + '">' + inner + '</span>';
}

function explanation(q) {
  if (q.type === 'inside') {
    return 'ריבוע של כל מספר ממשי הוא אפס או מספר חיובי. לכן אין מספר ממשי שהריבוע שלו הוא ' + number(q.radicand) + '.';
  }
  if (q.group === 'roots') {
    const reason = q.type === 'outside'
      ? 'קודם מחשבים את השורש ואז מחליפים את הסימן.'
      : 'סימן השורש מציין את התוצאה הלא־שלילית.';
    return reason + ' <bdi dir="ltr">' + q.n + ' × ' + q.n + ' = ' + q.radicand + '</bdi>';
  }
  const sign = q.base < 0 ? (q.exponent % 2 === 0
    ? 'מספר הגורמים השליליים זוגי, ולכן התוצאה חיובית.'
    : 'מספר הגורמים השליליים אי־זוגי, ולכן התוצאה שלילית.') : '';
  const product = q.exponent <= 5
    ? Array(q.exponent).fill(baseText(q.base)).join(' × ')
    : show(q.base ** (q.exponent - 1)) + ' × ' + baseText(q.base);
  const detail = q.exponent <= 5 ? '' : 'נשתמש בחזקה הקודמת ונכפיל שוב בבסיס. ';
  return sign + ' ' + detail + '<bdi dir="ltr">' + product + ' = ' + show(q.value) + '</bdi>';
}

const storageKey = 'zinuk.powers.v1';
let historyData;
try { historyData = JSON.parse(localStorage.getItem(storageKey)); } catch {}
if (!historyData?.rounds || !['basic','advanced'].includes(historyData.mode) ||
    !['all', ...Object.keys(names)].includes(historyData.topic)) {
  historyData = { mode: 'basic', topic: 'all', rounds: {} };
}
let state;
const slot = () => historyData.mode + ':' + historyData.topic;
const current = () => bank.get(state.ids[state.index]);
const done = () => state.index === state.ids.length;
const answered = () => state.answers.length > state.index;
const mistakes = () => state.answers.flatMap((v,i) =>
  bank.get(state.ids[i]).value === v ? [] : [state.ids[i]]);

function save() {
  historyData.rounds[slot()] = state;
  try { localStorage.setItem(storageKey, JSON.stringify(historyData)); }
  catch { $('#notice').hidden = false; }
}

function start(ids) {
  const list = ids || [...bank.keys()].filter(id => historyData.topic === 'all' || bank.get(id).group === historyData.topic);
  state = { ids: shuffle(list), index: 0, answers: [], review: !!ids };
  render();
}
function openRound() {
  $('#topic').value = historyData.topic;
  for (const btn of document.querySelectorAll('[data-mode]')) {
    btn.setAttribute('aria-pressed', String(historyData.mode === btn.dataset.mode));
  }
  state = historyData.rounds[slot()];
  if (state?.ids?.length && state.ids.every(id => bank.has(id)) && Array.isArray(state.answers)) render();
  else start();
}

function render() {
  const total = state.ids.length;
  const errors = mistakes();
  const correct = state.answers.length - errors.length;
  const basic = historyData.mode === 'basic';
  $('#position').textContent = (state.review ? 'חזרה על טעויות · ' : '') +
    (done() ? 'סיכום' : 'שאלה ' + (state.index + 1) + ' מתוך ' + total);
  $('#score').textContent = correct + ' נכונות';
  $('progress').max = total;
  $('progress').value = state.answers.length;
  $('#exercise').hidden = done();
  $('#summary').hidden = !done();
  if (done()) {
    $('#summaryTitle').textContent = errors.length ? 'סיימתם את הסבב!' : 'כל התשובות נכונות!';
    $('#summaryText').textContent = 'עניתם נכון על ' + correct + ' מתוך ' + total + ' (' + Math.round(100 * correct / total) + '%).';
    $('#retry').hidden = !errors.length;
    $('#retry').textContent = 'תרגול טעויות (' + errors.length + ')';
    $('#mistakes').innerHTML = errors.length ? '<h3>תרגילים לחזרה</h3>' + errors.map(id => {
      const q = bank.get(id);
      return '<div class="row">' + formula(q) + '<div>עניתם ' + number(state.answers[state.ids.indexOf(id)]) +
        '<br><strong>התשובה הנכונה היא ' + number(q.value) + '</strong></div></div>';
    }).join('') : '';
    save();
    return;
  }
  const q = current();
  $('#category').textContent = names[q.group];
  $('#question').innerHTML = formula(q) + '<span>=</span><span class="unknown">?</span>';
  $('#options').hidden = !basic;
  $('#entry').hidden = basic || answered();
  $('#feedback').hidden = !answered();
  $('#answer').value = '';
  $('#error').textContent = '';
  $('#noRoot').hidden = q.group !== 'roots';
  $('#options').replaceChildren();
  if (basic) {
    if (!state.options) state.options = optionsFor(q);
    state.options.forEach((v,i) => {
      const button = document.createElement('button');
      button.className = 'choice';
      button.disabled = answered();
      const right = answered() && v === q.value;
      const wrong = answered() && v !== q.value && v === state.answers[state.index];
      if (right) button.classList.add('correct');
      if (wrong) button.classList.add('wrong');
      button.innerHTML = '<b>' + 'אבגד'[i] + '</b><span dir="' + (v === NONE ? 'rtl' : 'ltr') + '">' +
        show(v) + '</span><span>' + (right ? '✓' : wrong ? '×' : '') + '</span>';
      button.onclick = () => submit(v);
      $('#options').append(button);
    });
  }
  if (answered()) {
    const answer = state.answers[state.index];
    const right = answer === q.value;
    $('#feedback').classList.toggle('wrong', !right);
    $('#result').innerHTML = right ? 'נכון מאוד! ' + number(q.value)
      : 'עניתם ' + number(answer) + '. התשובה הנכונה היא ' + number(q.value) + '.';
    $('#solution').innerHTML = explanation(q);
    $('#next span').textContent = state.index + 1 === total ? 'לסיכום הסבב' : 'לשאלה הבאה';
  }
  save();
}

function submit(v) {
  if (done() || answered()) return;
  state.answers.push(v);
  render();
  $('#next').focus({preventScroll:true});
  $('#feedback').scrollIntoView({block:'nearest'});
}

$('#entry').onsubmit = event => {
  event.preventDefault();
  const value = $('#answer').value.trim().replace(/^[−–]/, '-');
  if (!/^[+-]?\d+$/.test(value)) {
    $('#error').textContent = 'הקלידו מספר שלם. למספר שלילי הוסיפו מינוס בתחילתו.';
    $('#answer').focus();
    return;
  }
  submit(Number(value));
};
$('#answer').oninput = () => { $('#error').textContent = ''; };
$('#sign').onclick = () => {
  const input = $('#answer');
  const text = input.value.trim();
  input.value = /^[-−–]/.test(text) ? text.slice(1) : '-' + text.replace(/^\+/, '');
  input.focus();
  input.setSelectionRange(input.value.length,input.value.length);
};
$('#noRoot').onclick = () => submit(NONE);
$('#next').onclick = () => {
  if (!answered()) return;
  state.index++;
  state.options = null;
  render();
  if (done()) $('#summaryTitle').focus();
  else if (historyData.mode === 'advanced') $('#answer').focus();
  else $('#question').focus();
};
$('#retry').onclick = () => { start(mistakes()); window.scrollTo(0,0); };
$('#again').onclick = () => { start(); window.scrollTo(0,0); };
$('#restart').onclick = () => {
  if (state.answers.length && !done()) {
    $('dialog').returnValue = '';
    $('dialog').showModal();
  } else start();
};
$('dialog').onclose = () => { if ($('dialog').returnValue === 'restart') start(); };
for (const btn of document.querySelectorAll('[data-mode]')) {
  btn.onclick = () => {
    if (historyData.mode === btn.dataset.mode) return;
    historyData.mode = btn.dataset.mode;
    openRound();
  };
}
$('#topic').onchange = event => {
  historyData.topic = event.target.value;
  openRound();
};
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
openRound();
