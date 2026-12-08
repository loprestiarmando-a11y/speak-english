// Speak English: logica dell'app.
const app = document.getElementById('app');
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition; // riconoscimento vocale (se c'è)

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const on = (id, fn) => { document.getElementById(id).onclick = fn; };
const shuffle = a => a.sort(() => Math.random() - 0.5);
// Frase inglese: toccandola compare la traduzione italiana.
const phrase = p => `<details class="phrase"><summary>${esc(p.en)}</summary>${esc(p.it)}</details>`;
// Data di oggi (o tra n giorni) nel formato 2026-12-08.
const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv'); };

// ---------- Livello: cambia velocità della voce e severità del microfono ----------
const LEVELS = { A2: { rate: 0.8, pass: 0.6 }, B1: { rate: 0.9, pass: 0.7 }, B2: { rate: 1, pass: 0.8 } };

// ---------- Progressi salvati sul telefono ----------
const KEY = 'speak-english';
const fresh = () => ({ v: 1, points: 0, streak: 0, lastDay: null, level: 'B1', done: {}, review: {}, words: {} });
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
function valid(s) {
  return isObj(s) && s.v === 1 && typeof s.points === 'number' && typeof s.streak === 'number' &&
    (s.lastDay === null || typeof s.lastDay === 'string') && s.level in LEVELS &&
    isObj(s.done) && Object.values(s.done).every(d => isObj(d) && typeof d.ok === 'number' && typeof d.total === 'number') &&
    isObj(s.review) && Object.values(s.review).every(r => isObj(r) &&
      typeof r.en === 'string' && typeof r.it === 'string' && typeof r.due === 'string' && typeof r.right === 'number') &&
    isObj(s.words);
}
function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return fresh();
  try { const s = JSON.parse(raw); if (valid(s)) return s; } catch {}
  localStorage.setItem(KEY + '-danneggiato', raw); // non buttiamo via dati illeggibili
  return fresh();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { alert('Attenzione: non riesco a salvare i progressi. Fai un backup dalle impostazioni.'); }
}
let S = load();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

// Serie di giorni: conta se oggi hai fatto una lezione, un ripasso o le parole.
function studied() {
  if (S.lastDay === day()) return;
  S.streak = S.lastDay === day(-1) ? S.streak + 1 : 1;
  S.lastDay = day();
}
const streakNow = () => (S.lastDay === day() || S.lastDay === day(-1)) ? S.streak : 0;

// Ripasso: una frase sbagliata torna dopo 1 giorno; giusta torna dopo 3, poi 7, poi esce.
const GAPS = [1, 3, 7];
function addReview(p) { S.review[p.en] = { en: p.en, it: p.it, due: day(1), right: 0 }; }
function reviewAnswer(p, good) {
  const r = S.review[p.en];
  if (!r) return;
  if (!good) return addReview(p);
  r.right++;
  if (r.right >= GAPS.length) delete S.review[p.en];
  else r.due = day(GAPS[r.right]);
}
const dueList = () => Object.values(S.review).filter(r => r.due <= day());

// ---------- Parole: le liste dei tre contesti, alternate ----------
const WORD_LIST = [];
for (let k = 0; k < Math.max(...Object.values(WORDS).map(a => a.length)); k++) {
  for (const c in WORDS) {
    const w = WORDS[c][k];
    if (w) WORD_LIST.push({ type: 'word', c, en: w[0], it: w[1], ex: w[2], exIt: w[3] });
  }
}
const WORDS_PER_DAY = 10;
const wordsLeftToday = () => Math.max(0, WORDS_PER_DAY - Object.values(S.words).filter(d => d === day()).length);

// ---------- Voce e microfono ----------
function speak(text) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = LEVELS[S.level].rate;
  speechSynthesis.speak(u);
}

function listen(onText, onFail) {
  speechSynthesis.cancel();
  const r = new Rec();
  r.lang = 'en-US';
  let got = false, err = 'no-speech';
  r.onresult = e => { got = true; onText(e.results[0][0].transcript); };
  r.onerror = e => { err = e.error; };
  r.onend = () => { if (!got) onFail(err); };
  try { r.start(); } catch { onFail('start'); }
}

// Quante parole della frase giusta hai detto (da 0 a 1).
const words = s => s.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
function score(target, said) {
  const t = words(target), s = new Set(words(said));
  return t.filter(w => s.has(w)).length / t.length;
}

// ---------- Schermata iniziale ----------
function home() {
  const due = dueList().length, left = wordsLeftToday();
  app.innerHTML = `<h1>Speak English 🇬🇧</h1>
    <p class="stats">🔥 ${streakNow()} giorni di fila · ⭐ ${S.points} punti</p>
    ${due ? `<button id="rev" class="main">🔁 Ripasso: ${due} da fare</button>` : ''}
    <button id="voc">📚 Parole nuove${left ? ` (${left} per oggi)` : ': fatte per oggi ✓'}</button>` +
    ['Lavoro', 'Viaggi', 'Imparare'].map(c => `<h2>${c}</h2>` + LESSONS.map((l, n) => {
      if (l.context !== c) return '';
      const d = S.done[l.id];
      return `<button class="card" data-n="${n}">${esc(l.title)}${d ? ` <span class="best">✓ ${d.ok}/${d.total}</span>` : ''}</button>`;
    }).join('')).join('') +
    `<h2>Impostazioni</h2>
    <label class="level">Livello
      <select id="level">${Object.keys(LEVELS).map(k => `<option${k === S.level ? ' selected' : ''}>${k}</option>`).join('')}</select>
    </label>
    <p class="hint">Il livello cambia la velocità della voce e quanto è severo il microfono.</p>
    <button id="export">💾 Esporta backup</button>
    <button id="import">📂 Importa backup</button>
    <input type="file" id="file" accept=".json,application/json" hidden>`;

  app.querySelectorAll('.card').forEach(b => { b.onclick = () => start(LESSONS[b.dataset.n]); });
  if (due) on('rev', review);
  on('voc', vocab);
  document.getElementById('level').onchange = e => { S.level = e.target.value; save(); };
  on('export', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = `speak-english-backup-${day()}.json`;
    a.click();
  });
  const file = document.getElementById('file');
  on('import', () => file.click());
  file.onchange = async () => {
    try {
      const s = JSON.parse(await file.files[0].text());
      if (!valid(s)) throw new Error();
      if (!confirm('Sostituire i progressi attuali con quelli del backup?')) return;
      S = s; save(); home();
    } catch { alert('Questo file non è un backup valido.'); }
    file.value = '';
  };
}

// ---------- Sessione: lezione, ripasso o parole ----------
let L, i, line, ok, total, mistakes;

function start(session) {
  L = session; i = 0; line = 0; ok = 0; total = 0; mistakes = [];
  show();
}

function review() {
  start({ review: true, title: 'Ripasso', items: shuffle(dueList()).slice(0, 20).map(r => ({ type: 'repeat', en: r.en, it: r.it })) });
}

function vocab() {
  const items = WORD_LIST.filter(w => !S.words[w.en]).slice(0, wordsLeftToday());
  if (!items.length) {
    app.innerHTML = `<h1>📚 Parole nuove</h1>
      <p>${wordsLeftToday() ? 'Hai già visto tutte le parole. Presto ne aggiungeremo altre!' : 'Hai fatto le tue 10 parole di oggi. Torna domani! Quelle che non sapevi le trovi nel ripasso.'}</p>
      <button id="home" class="main">Torna all'inizio</button>`;
    return on('home', home);
  }
  start({ vocab: true, title: 'Parole nuove', items });
}

function record(good, p) {
  total++;
  if (good) { ok++; S.points += 10; } else mistakes.push(p);
  if (L.review) reviewAnswer(p, good);
  else if (!good) addReview(p);
  save();
}

function advance() { i++; line = 0; show(); }

function show() {
  if (i >= L.items.length) return finish();
  const it = L.items[i];
  const top = `<div class="top"><button id="exit" aria-label="Esci">✕</button>
    <div class="bar"><div style="width:${100 * i / L.items.length}%"></div></div></div>`;
  ({ repeat, choose, dialog, word })[it.type](it, top);
  on('exit', home);
}

// Parte "parla": microfono se c'è, altrimenti giudichi tu.
function sayBlock(p, done) {
  const box = document.getElementById('say');
  const selfCheck = (msg = '') => {
    box.innerHTML = msg + `<p class="hint">Dilla ad alta voce, poi giudica tu:</p>
      <button id="good">✅ Detta bene</button>
      <button id="bad">🔁 Da rifare (torna nel ripasso)</button>`;
    on('good', () => done(true));
    on('bad', () => done(false));
  };
  const mic = (msg = '', good) => {
    box.innerHTML = msg + `<button id="mic">🎤 ${good === undefined ? 'Parla' : 'Riprova'}</button>` +
      (good === undefined ? '' : '<button id="go" class="main">Avanti</button>');
    on('mic', () => {
      box.innerHTML = '<p class="hint">🎤 Ti ascolto… parla ora.</p>';
      listen(said => {
        const g = score(p.en, said) >= LEVELS[S.level].pass;
        mic(`<p>Hai detto: <i>${esc(said)}</i></p><p class="${g ? 'yes' : 'no'}">${g ? '👍 Ottimo!' : 'Non proprio: riascolta e riprova.'}</p>`, g);
      }, err => {
        if (err === 'no-speech') mic('<p class="hint">Non ho sentito nulla, riprova.</p>');
        else selfCheck('<p class="hint">Il microfono non funziona qui (sei offline o non hai dato il permesso).</p>');
      });
    });
    if (good !== undefined) on('go', () => done(good));
  };
  Rec ? mic() : selfCheck();
}

function repeat(it, top) {
  app.innerHTML = top + `<p class="tag">Ascolta e ripeti</p>${phrase(it)}
    <button id="play">🔊 Ascolta</button><div id="say"></div>`;
  on('play', () => speak(it.en));
  speak(it.en);
  sayBlock(it, g => { record(g, it); advance(); });
}

function choose(it, top) {
  const opts = shuffle([it.it, ...it.wrong]);
  app.innerHTML = top + `<p class="tag">Ascolta e scegli il significato</p>
    <button id="play" class="main">🔊 Ascolta</button>
    ${opts.map((o, n) => `<button class="opt" data-n="${n}">${esc(o)}</button>`).join('')}
    <div id="after"></div>`;
  on('play', () => speak(it.en));
  speak(it.en);
  app.querySelectorAll('.opt').forEach(b => {
    b.onclick = () => {
      const g = opts[b.dataset.n] === it.it;
      app.querySelectorAll('.opt').forEach(x => {
        x.disabled = true;
        if (opts[x.dataset.n] === it.it) x.classList.add('right');
      });
      if (!g) b.classList.add('wrong');
      document.getElementById('after').innerHTML =
        `<p class="${g ? 'yes' : 'no'}">${g ? '👍 Giusto!' : 'Sbagliato.'}</p>${phrase(it)}
         <button id="go" class="main">Avanti</button>`;
      on('go', () => { record(g, it); advance(); });
    };
  });
}

function dialog(it, top) {
  const cur = it.lines[line];
  app.innerHTML = top + `<p class="tag">Dialogo: ${esc(it.title)}</p>` +
    it.lines.slice(0, line + 1).map(l =>
      `<div class="msg ${l.who === 'you' ? 'me' : ''}"><b>${l.who === 'you' ? 'Tu' : esc(l.who)}</b>${phrase(l)}</div>`).join('') +
    `<p class="tag">${cur.who === 'you' ? 'Tocca a te: di\' la tua battuta' : ''}</p>
     <button id="play">🔊 Ascolta</button><div id="say"></div>`;
  const nextLine = () => { line++; line < it.lines.length ? show() : advance(); };
  on('play', () => speak(cur.en));
  if (cur.who === 'you') {
    sayBlock(cur, g => { record(g, cur); nextLine(); });
  } else {
    speak(cur.en);
    document.getElementById('say').innerHTML = '<button id="go" class="main">Avanti</button>';
    on('go', nextLine);
  }
  window.scrollTo(0, document.body.scrollHeight);
}

function word(it, top) {
  app.innerHTML = top + `<p class="tag">Parola nuova · ${esc(it.c)}</p>
    <details class="phrase word"><summary>${esc(it.en)}</summary>${esc(it.it)}</details>
    <p class="tag">Esempio</p>${phrase({ en: it.ex, it: it.exIt })}
    <button id="play">🔊 Ascolta</button>
    <p class="hint">Ripeti la parola ad alta voce. La sapevi?</p>
    <button id="good">✅ La so</button>
    <button id="bad">❌ Non la so (torna nel ripasso)</button>`;
  on('play', () => speak(`${it.en}. ${it.ex}`));
  speak(`${it.en}. ${it.ex}`);
  const done = g => { S.words[it.en] = day(); record(g, it); advance(); };
  on('good', () => done(true));
  on('bad', () => done(false));
}

function finish() {
  studied();
  if (L.id) {
    S.points += 20; // bonus fine lezione
    const best = S.done[L.id];
    if (!best || ok > best.ok) S.done[L.id] = { ok, total };
  }
  save();
  app.innerHTML = `<h1>🎉 ${esc(L.title)}: fatto!</h1>
    <p>Risposte giuste: <b>${ok} su ${total}</b>${L.id ? ' · bonus +20 ⭐' : ''}</p>
    <p class="stats">🔥 ${streakNow()} giorni di fila · ⭐ ${S.points} punti</p>` +
    (mistakes.length ? '<p class="tag">Da ripassare:</p>' + mistakes.map(phrase).join('') : '<p>Nessun errore, perfetto!</p>') +
    '<button id="home" class="main">Torna all\'inizio</button>';
  on('home', home);
}

home();

// Funzionamento offline.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
