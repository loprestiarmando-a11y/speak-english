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
// Frasi con la [parola] da completare.
const plain = s => s.replace(/[[\]]/g, '');
const gapWord = s => s.match(/\[(.+?)\]/)[1];

// Mostra una schermata nuova con un'animazione di entrata.
function render(html, animate = true) {
  app.innerHTML = html;
  if (!animate) return;
  app.classList.remove('enter');
  void app.offsetWidth; // fa ripartire l'animazione
  app.classList.add('enter');
  window.scrollTo(0, 0);
}

// ---------- Impostazioni fisse ----------
const LEVELS = { A2: { rate: 0.8, pass: 0.6 }, B1: { rate: 0.9, pass: 0.7 }, B2: { rate: 1, pass: 0.8 } };
const DAILY_GOAL = 50; // punti al giorno
const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const HOURS_PER_LEVEL = 200; // stima Cambridge English: ore di studio guidato per salire di un livello
const CONTEXTS = { Lavoro: { icon: '💼', color: '#3b6ef5' }, Viaggi: { icon: '✈️', color: '#f08a24' }, Imparare: { icon: '🎓', color: '#8b5cf6' } };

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
// Campi aggiunti dopo la prima versione: se mancano (o sono rovinati) li crea.
function upgrade(s) {
  if (typeof s.sound !== 'boolean') s.sound = true;
  if (!isObj(s.today) || typeof s.today.day !== 'string' || typeof s.today.pts !== 'number') s.today = { day: day(), pts: 0 };
  if (!['dark', 'light', 'auto'].includes(s.theme)) s.theme = 'dark';
  if (!isObj(s.minutes) || !Object.values(s.minutes).every(n => typeof n === 'number')) s.minutes = {};
  if (s.freezeUsed !== null && typeof s.freezeUsed !== 'string') s.freezeUsed = null;
  if (typeof s.bestStreak !== 'number') s.bestStreak = s.streak;
  if (!isObj(s.read)) s.read = {};
  if (!Array.isArray(s.tests) || !s.tests.every(t => isObj(t) && LEVEL_ORDER.includes(t.level) && typeof t.date === 'string' &&
    typeof t.theta === 'number' && typeof t.sd === 'number' && isObj(t.skills) && Object.values(t.skills).every(v => typeof v === 'number'))) s.tests = [];
  if (!isObj(s.seenItems)) s.seenItems = {};
  const str = v => typeof v === 'string';
  if (!Array.isArray(s.myWords) || !s.myWords.every(w => isObj(w) && str(w.en) && str(w.it) && str(w.ex) && str(w.exIt) && str(w.emoji))) s.myWords = [];
  if (!(isObj(s.efset) && Number.isInteger(s.efset.score) && typeof s.efset.date === 'string')) s.efset = null;
  const g = s.goal, dateOk = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
  if (!(isObj(g) && LEVEL_ORDER.includes(g.level) && LEVEL_ORDER.includes(g.from) && dateOk(g.date) && dateOk(g.start))) s.goal = null;
  return s;
}

// Tema: scuro, chiaro o automatico (segue l'iPhone).
function applyTheme() {
  document.documentElement.dataset.theme = S.theme;
  const dark = S.theme === 'dark' || (S.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]').content = dark ? '#11131a' : '#f4f6fb';
}
function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return upgrade(fresh());
  try { const s = JSON.parse(raw); if (valid(s)) return upgrade(s); } catch {}
  localStorage.setItem(KEY + '-danneggiato', raw); // non buttiamo via dati illeggibili
  return upgrade(fresh());
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { alert('Attenzione: non riesco a salvare i progressi. Fai un backup dalle impostazioni.'); }
}
let S = load();
applyTheme();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

// Minuti di pratica: contati da soli mentre fai un esercizio o una lettura, più quelli aggiunti a mano.
let active = false;
function addMinutes(n) { S.minutes[day()] = (S.minutes[day()] || 0) + n; }
setInterval(() => { if (active && !document.hidden) { addMinutes(0.25); save(); } }, 15000);
const minutesSince = d => Object.entries(S.minutes).reduce((t, [k, v]) => k >= d ? t + v : t, 0);

// Obiettivo a tempo: quante ore servono, quante ne hai fatte, se sei in linea.
const fmtDate = d => new Date(d + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
function goalInfo() {
  const g = S.goal;
  if (!g) return null;
  const need = Math.max(1, LEVEL_ORDER.indexOf(g.level) - LEVEL_ORDER.indexOf(g.from)) * HOURS_PER_LEVEL * 60; // minuti
  const doneMin = minutesSince(g.start);
  const total = Math.max(1, daysBetween(g.start, g.date));
  const passed = Math.min(total, Math.max(0, daysBetween(g.start, day())));
  const left = Math.max(1, total - passed);
  return {
    need, doneMin,
    late: Math.round((need * passed / total - doneMin) / 60), // ore di ritardo (se positivo)
    perDay: Math.max(0, Math.ceil((need - doneMin) / left)),
    over: day() > g.date,
  };
}

// Punti: totali e di oggi (per l'obiettivo giornaliero).
const todayPts = () => S.today.day === day() ? S.today.pts : 0;
function addPoints(n) {
  if (S.today.day !== day()) S.today = { day: day(), pts: 0 };
  S.points += n; S.today.pts += n; earned += n;
}

// Serie di giorni: conta se oggi hai fatto una lezione, un ripasso, le parole o una lettura.
// Pausa 🧊: una volta a settimana puoi saltare un giorno senza perdere la serie.
const freezeReady = () => !S.freezeUsed || S.freezeUsed <= day(-7);
function studied() {
  if (S.lastDay === day()) return;
  if (S.lastDay === day(-1)) S.streak++;
  else if (S.lastDay === day(-2) && freezeReady()) { S.streak++; S.freezeUsed = day(-1); }
  else S.streak = 1;
  S.lastDay = day();
  S.bestStreak = Math.max(S.bestStreak, S.streak);
}
const streakNow = () => (S.lastDay === day() || S.lastDay === day(-1) || (S.lastDay === day(-2) && freezeReady())) ? S.streak : 0;

// Medaglie: si calcolano dai progressi, non serve salvarle.
const MEDALS = [
  ['🔥', '3 giorni di fila', () => S.bestStreak >= 3],
  ['🔥', '7 giorni di fila', () => S.bestStreak >= 7],
  ['🔥', '30 giorni di fila', () => S.bestStreak >= 30],
  ['📚', '10 parole', () => Object.keys(S.words).length >= 10],
  ['📚', '50 parole', () => Object.keys(S.words).length >= 50],
  ['📚', 'Tutte le parole', () => Object.keys(S.words).length >= WORD_LIST.length],
  ['💼', 'Tutte le lezioni Lavoro', () => LESSONS.filter(l => l.context === 'Lavoro').every(l => S.done[l.id])],
  ['✈️', 'Tutte le lezioni Viaggi', () => LESSONS.filter(l => l.context === 'Viaggi').every(l => S.done[l.id])],
  ['🎓', 'Tutte le lezioni Imparare', () => LESSONS.filter(l => l.context === 'Imparare').every(l => S.done[l.id])],
  ['🏆', 'Una lezione perfetta', () => Object.values(S.done).some(d => d.ok === d.total)],
  ['📖', 'Prima lettura', () => Object.keys(S.read).length >= 1],
  ['📖', 'Tutte le letture', () => READINGS.every(r => S.read[r.id])],
  ['⭐', '500 punti', () => S.points >= 500],
  ['⭐', '2000 punti', () => S.points >= 2000],
  ['⏱️', '10 ore di pratica', () => minutesSince('0000') >= 600],
  ['🎯', 'Obiettivo impostato', () => !!S.goal],
  ['📝', 'Primo test di livello', () => S.tests.length >= 1],
  ['📈', 'Livello migliorato', () => S.tests.some((t, k) => k && t.theta - S.tests[k - 1].theta > 0.3)],
];
const medalsWon = () => MEDALS.filter(m => m[2]()).map(m => m[1]);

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

// ---------- Parole: prima le tue, poi quelle dei tre contesti alternate ----------
const MINE = 'Le mie parole';
const WORD_LIST = [], WORD_BY_EN = {};
function buildWords() {
  WORD_LIST.length = 0;
  for (const k in WORD_BY_EN) delete WORD_BY_EN[k];
  for (const w of S.myWords) WORD_LIST.push({ type: 'word', c: MINE, ...w });
  for (let k = 0; k < Math.max(...Object.values(WORDS).map(a => a.length)); k++) {
    for (const c in WORDS) {
      const w = WORDS[c][k];
      if (w && !WORD_LIST.some(x => x.en === w[1])) WORD_LIST.push({ type: 'word', c, emoji: w[0], en: w[1], it: w[2], ex: w[3], exIt: w[4] });
    }
  }
  for (const w of WORD_LIST) WORD_BY_EN[w.en] = w;
}
buildWords();
const hasGap = w => /\[.+?\]/.test(w.ex); // le tue parole possono non avere la frase d'esempio
const WORDS_PER_DAY = 10;
const wordsLeftToday = () => Math.max(0, WORDS_PER_DAY - Object.values(S.words).filter(d => d === day()).length);

// Esercizio "Completa la frase" fatto con la frase d'esempio di una parola.
function wordCloze(w) {
  let pool = WORD_LIST.filter(x => x.c === w.c && x !== w && hasGap(x));
  if (pool.length < 3) pool = WORD_LIST.filter(x => x !== w && hasGap(x));
  const others = shuffle(pool).slice(0, 3).map(x => gapWord(x.ex));
  return { type: 'cloze', en: w.ex, it: w.exIt, wrong: others, rec: { en: w.en, it: w.it } };
}

// ---------- Voce, microfono e suoni ----------
let heard = false, utter = null; // heard: la frase è stata ascoltata fino in fondo
function speak(text, slow) {
  speechSynthesis.cancel();
  const u = utter = new SpeechSynthesisUtterance(text);
  heard = false;
  u.lang = 'en-US';
  u.rate = LEVELS[S.level].rate * (slow ? 0.6 : 1);
  u.onend = u.onerror = () => {
    if (u !== utter) return;
    heard = true;
    document.querySelectorAll('.after-listen').forEach(b => { b.disabled = false; });
  };
  speechSynthesis.speak(u);
}
const playRow = '<div class="row"><button id="play">🔊 Ascolta</button><button id="slow">🐢 Piano</button></div>';
function wirePlay(text) { on('play', () => speak(text)); on('slow', () => speak(text, true)); }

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

// Suonino: due note in salita se giusto, in discesa se sbagliato.
let audio;
function beep(good) {
  if (!S.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    (good ? [660, 880] : [300, 200]).forEach((f, k) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + k * 0.12;
      o.type = good ? 'sine' : 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + 0.22);
    });
  } catch {}
}

// Coriandoli a fine lezione.
function confetti() {
  const colors = ['#22a35a', '#f08a24', '#3b6ef5', '#8b5cf6', '#f5b100', '#e5484d'];
  for (let k = 0; k < 60; k++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[k % colors.length];
    c.style.animationDuration = 1.6 + Math.random() * 1.6 + 's';
    c.style.animationDelay = Math.random() * 0.4 + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4000);
  }
}

// Confronto tra la frase giusta e quella detta.
const words = s => s.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
function score(target, said) {
  const t = words(target), s = new Set(words(said));
  return t.filter(w => s.has(w)).length / t.length;
}
// La frase giusta con in rosso le parole che mancano o sono sbagliate.
function marked(target, said) {
  const s = new Set(words(said));
  return target.split(' ').map(t => words(t).every(w => s.has(w)) ? esc(t) : `<span class="miss">${esc(t)}</span>`).join(' ');
}

// Risposte scritte: maiuscole e punteggiatura non contano; un solo errore di battitura viene perdonato.
const norm = s => s.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, k) => [k]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let x = 1; x <= a.length; x++) for (let j = 1; j <= b.length; j++)
    d[x][j] = Math.min(d[x - 1][j] + 1, d[x][j - 1] + 1, d[x - 1][j - 1] + (a[x - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function checkTyped(typed, answers) { // 'ok', 'typo' o 'no'
  const t = norm(typed), list = answers.map(norm);
  if (list.includes(t)) return 'ok';
  return list.some(a => a.length > 3 && editDistance(t, a) === 1) ? 'typo' : 'no';
}

// ---------- Schermata iniziale ----------
let car = null; // ascolto in auto in corso
function home() {
  active = false;
  if (car) { car = null; speechSynthesis.cancel(); }
  const due = dueList().length, left = wordsLeftToday(), pts = todayPts(), gi = goalInfo();
  const h = new Date().getHours();
  const hello = h < 12 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
  const C = 2 * Math.PI * 38; // circonferenza dell'anello
  const wordsSeen = Object.keys(S.words).length;
  render(`<h1>${hello}! 👋</h1>
    <div class="hero">
      <div class="ring" role="img" aria-label="Obiettivo di oggi: ${pts} punti su ${DAILY_GOAL}">
        <svg width="88" height="88"><circle class="bg" cx="44" cy="44" r="38"/>
          <circle class="fg" id="ring" cx="44" cy="44" r="38" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>
        <span><b>${Math.min(pts, DAILY_GOAL)}</b>su ${DAILY_GOAL}</span>
      </div>
      <p>${pts >= DAILY_GOAL ? '🎯 Obiettivo di oggi raggiunto!' : '🎯 Obiettivo di oggi'}<br>
        🔥 <b>${streakNow()}</b> giorni di fila<br>⭐ <b>${S.points}</b> punti
        ${freezeReady() ? '<br><span class="freeze">🧊 Pausa pronta: se salti un giorno la serie resta</span>' : ''}</p>
    </div>
    <div class="chips">
      <div class="chip"><b>${Object.keys(S.done).length}/${LESSONS.length}</b>lezioni</div>
      <div class="chip"><b>${wordsSeen}</b>parole viste</div>
      <div class="chip"><b>${Object.keys(S.review).length}</b>in ripasso</div>
    </div>
    <button id="goal" class="card"><span class="badge" style="--c:#8b5cf6">🎯</span>
      <span class="t">${gi
        ? `${S.goal.level} entro il ${fmtDate(S.goal.date)}<small>${Math.floor(gi.doneMin / 60)} di ${gi.need / 60} ore · ${
            gi.over ? 'data passata' : gi.late > 0 ? `indietro di ${gi.late} ore` : 'in linea ✅'} · ${gi.perDay} min al giorno</small>
           <span class="mini"><i style="width:${Math.min(100, 100 * gi.doneMin / gi.need)}%"></i></span>`
        : 'Imposta il tuo obiettivo<small>Es. B2 entro dicembre 2027</small>'}</span></button>
    <button id="test" class="card"><span class="badge" style="--c:#3b6ef5">📝</span>
      <span class="t">Test di livello<small>${lastTest() ? `Ultimo: ${esc(tLabel(lastTest()))} · ${fmtDate(lastTest().date)}` : 'Scopri il tuo livello vero (circa 40 minuti)'}</small></span></button>
    <button id="medals" class="card"><span class="badge" style="--c:#f5b100">🏅</span>
      <span class="t">Medaglie<small>${medalsWon().length} di ${MEDALS.length}</small></span></button>
    ${due ? `<button id="rev" class="accent card"><span class="badge" style="--c:#fff">🔁</span><span class="t">Ripasso<small style="color:#fff">${due} da fare oggi</small></span></button>` : ''}
    <button id="voc" class="card"><span class="badge" style="--c:#22a35a">📚</span>
      <span class="t">Parole nuove<small>${left ? `${left} da imparare oggi` : 'Fatte per oggi ✓'}</small></span></button>
    <button id="mine" class="card"><span class="badge" style="--c:#f5b100">⭐</span>
      <span class="t">Le mie parole<small>${S.myWords.length ? `${S.myWords.length} aggiunte da te` : 'Aggiungi le parole che ti servono'}</small></span></button>
    <button id="train" class="card"><span class="badge" style="--c:#e5484d">🏋️</span>
      <span class="t">Allenamento<small>Scrittura, dettato, riordina, rispondi a voce, ascolto in auto</small></span></button>` +
    Object.entries(CONTEXTS).map(([c, ctx]) => `<h2>${ctx.icon} ${c}</h2>` + LESSONS.map((l, n) => {
      if (l.context !== c) return '';
      const d = S.done[l.id];
      return `<button class="card" data-n="${n}"><span class="badge" style="--c:${ctx.color}">${esc(l.icon || ctx.icon)}</span>
        <span class="t">${esc(l.title)}<small>${d ? 'Completata · rifalla quando vuoi' : 'Da fare'}</small></span>
        ${d ? `<span class="best">✓ ${d.ok}/${d.total}</span>` : ''}</button>`;
    }).join('')).join('') +
    '<h2>📖 Letture</h2>' + READINGS.map((r, n) =>
      `<button class="card" data-r="${n}"><span class="badge" style="--c:#8b5cf6">${esc(r.icon)}</span>
        <span class="t">${esc(r.title)}<small>${S.read[r.id] ? 'Letta ✓ · rileggila quando vuoi' : `Da leggere · livello ${esc(r.level)}`}</small></span></button>`).join('') +
    `<details class="settings"><summary>⚙️ Impostazioni</summary>
      <label class="setting">Tema
        <select id="theme">${[['dark', 'Scuro'], ['light', 'Chiaro'], ['auto', 'Automatico']].map(([v, t]) =>
          `<option value="${v}"${v === S.theme ? ' selected' : ''}>${t}</option>`).join('')}</select>
      </label>
      <label class="setting">Livello
        <select id="level">${Object.keys(LEVELS).map(k => `<option${k === S.level ? ' selected' : ''}>${k}</option>`).join('')}</select>
      </label>
      <p class="hint">Il livello cambia la velocità della voce e quanto è severo il microfono.</p>
      <label class="setting">Suoni <input type="checkbox" id="sound"${S.sound ? ' checked' : ''}></label>
      <button id="export">💾 Esporta backup</button>
      <button id="import">📂 Importa backup</button>
      <input type="file" id="file" accept=".json,application/json" hidden>
    </details>`);

  // L'anello si riempie con un'animazione.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.getElementById('ring').style.strokeDashoffset = C * (1 - Math.min(1, pts / DAILY_GOAL));
  }));
  app.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => lesson(LESSONS[b.dataset.n]); });
  app.querySelectorAll('[data-r]').forEach(b => { b.onclick = () => reading(READINGS[b.dataset.r]); });
  if (due) on('rev', review);
  on('voc', vocab);
  on('mine', () => myWordsScreen());
  on('train', () => training());
  on('goal', goalScreen);
  on('medals', medalsScreen);
  on('test', testIntro);
  document.getElementById('theme').onchange = e => { S.theme = e.target.value; save(); applyTheme(); };
  document.getElementById('level').onchange = e => { S.level = e.target.value; save(); };
  document.getElementById('sound').onchange = e => { S.sound = e.target.checked; save(); beep(true); };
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
      S = upgrade(s); save(); applyTheme(); buildWords(); home();
    } catch { alert('Questo file non è un backup valido.'); }
    file.value = '';
  };
}

// ---------- Obiettivo a tempo ----------
function goalScreen() {
  active = false;
  const gi = goalInfo(), g = S.goal;
  const from = g ? g.from : lastTest() ? lastTest().level : S.level;
  const targets = LEVEL_ORDER.slice(LEVEL_ORDER.indexOf(from) + 1);
  const today = Math.round(S.minutes[day()] || 0);
  render(`<div class="top"><button id="exit" aria-label="Indietro">✕</button><h1 style="margin:0">🎯 Il tuo obiettivo</h1></div>
    ${gi ? `<div class="hero" style="display:block;margin-top:16px"><p>
        Da <b>${g.from}</b> a <b>${g.level}</b> entro il ${fmtDate(g.date)}<br>
        ⏱️ <b>${Math.floor(gi.doneMin / 60)}</b> di ${gi.need / 60} ore fatte<br>
        ${gi.over ? '📅 La data è passata: scegline una nuova qui sotto.'
          : gi.late > 0 ? `⚠️ Sei indietro di <b>${gi.late}</b> ore` : '✅ Sei in linea'}<br>
        Ti servono <b>${gi.perDay}</b> minuti al giorno · oggi ne hai fatti <b>${today}</b></p>
        <span class="mini"><i style="width:${Math.min(100, 100 * gi.doneMin / gi.need)}%"></i></span></div>
      <h2>Hai fatto inglese fuori dall'app?</h2>
      <p class="hint">Video, articoli, riunioni, serie TV: aggiungi i minuti, contano per l'obiettivo.</p>
      <div class="plus">${[10, 20, 30, 60].map(n => `<button data-m="${n}">+${n}</button>`).join('')}</div>` : ''}
    <h2>${g ? 'Cambia obiettivo' : 'Scegli il tuo obiettivo'}</h2>
    <p class="hint">Parti dal livello <b>${from}</b>${g ? '' : lastTest() ? ' (dal tuo ultimo test di livello)' : ' (fai il test di livello per saperlo con precisione)'}.</p>
    <label class="setting">Voglio arrivare a
      <select id="gl">${targets.map(l => `<option${g && l === g.level ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="setting">Entro il <input type="date" id="gd" min="${day(30)}" value="${g ? g.date : day(365)}"></label>
    <p id="calc" class="target"></p>
    <button id="gsave" class="main">Salva obiettivo</button>
    ${g ? '<button id="gdel">🗑️ Togli l\'obiettivo</button>' : ''}
    <p class="hint">Stima: servono circa ${HOURS_PER_LEVEL} ore di studio per salire di un livello (fonte: Cambridge English).
      Il tempo nell'app si conta da solo mentre fai esercizi e letture.</p>`);
  on('exit', home);
  app.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { addMinutes(+b.dataset.m); save(); beep(true); goalScreen(); }; });
  const gl = document.getElementById('gl'), gd = document.getElementById('gd');
  const calc = () => {
    const days = daysBetween(day(), gd.value), need = (LEVEL_ORDER.indexOf(gl.value) - LEVEL_ORDER.indexOf(from)) * HOURS_PER_LEVEL * 60;
    const ok = /^\d{4}-\d\d-\d\d$/.test(gd.value) && days > 0;
    const perDay = ok ? Math.ceil((need - (g ? minutesSince(g.start) : 0)) / days) : 0;
    document.getElementById('calc').innerHTML = !ok ? 'Scegli una data futura.'
      : `Ti servono circa <b>${perDay}</b> minuti al giorno.` + (perDay > 90 ? '<br><span class="hint">È molto impegnativo: valuta una data più lontana.</span>' : '');
    document.getElementById('gsave').disabled = !ok;
  };
  gl.onchange = gd.oninput = gd.onchange = calc;
  calc();
  on('gsave', () => {
    S.goal = { level: gl.value, from, date: gd.value, start: g ? g.start : day() };
    save(); beep(true); goalScreen();
  });
  if (g) on('gdel', () => { if (confirm("Togliere l'obiettivo?")) { S.goal = null; save(); home(); } });
}

// ---------- Medaglie ----------
function medalsScreen() {
  const won = medalsWon();
  render(`<div class="top"><button id="exit" aria-label="Indietro">✕</button><h1 style="margin:0">🏅 Medaglie</h1></div>
    <p class="hint">${won.length} di ${MEDALS.length} conquistate.</p>
    <div class="medals">${MEDALS.map(([icon, name]) =>
      `<div class="medal${won.includes(name) ? '' : ' locked'}"><span>${icon}</span>${esc(name)}</div>`).join('')}</div>`);
  on('exit', home);
}

// ---------- Sessione: lezione, ripasso, parole, letture o errori da rifare ----------
let L, i, line, ok, total, mistakes, earned, barPct, medalsBefore;

function begin(session) {
  L = session; i = 0; line = 0; ok = 0; total = 0; mistakes = []; earned = 0; barPct = 0;
  medalsBefore = medalsWon();
  active = true;
}
function start(session) { begin(session); show(); }

// Lettura: tocchi una frase per sentirla e vedere la traduzione, poi due domande.
function reading(r) {
  begin({ reading: true, title: r.title, items: [] });
  render(`<div class="top"><button id="exit" aria-label="Esci">✕</button><h1 style="margin:0">${esc(r.icon)} ${esc(r.title)}</h1></div>
    <p class="hint">Tocca una frase per sentirla e vedere la traduzione.</p>${playRow}
    ${r.text.map(([en, it], n) => `<details class="sent" data-s="${n}"><summary>${esc(en)}</summary>${esc(it)}</details>`).join('')}
    <h2>Hai capito?</h2>
    ${r.questions.map((q, n) => `<p class="q">${esc(q.q)}</p>` +
      q.options.map((o, k) => `<button class="opt" data-q="${n}" data-k="${k}">${esc(o)}</button>`).join('')).join('')}
    <button id="rdone" class="main">Ho finito</button>`);
  on('exit', home);
  wirePlay(r.text.map(t => t[0]).join(' '));
  app.querySelectorAll('.sent').forEach(d => { d.ontoggle = () => { if (d.open) speak(r.text[d.dataset.s][0]); }; });
  app.querySelectorAll('[data-q]').forEach(b => {
    b.onclick = () => {
      const q = r.questions[b.dataset.q], good = +b.dataset.k === q.answer;
      beep(good);
      total++;
      if (good) { ok++; addPoints(10); }
      app.querySelectorAll(`[data-q="${b.dataset.q}"]`).forEach(x => {
        x.disabled = true;
        if (+x.dataset.k === q.answer) x.classList.add('right');
      });
      if (!good) b.classList.add('wrong');
      save();
    };
  });
  on('rdone', () => { S.read[r.id] = day(); addPoints(20); finish(); });
}

// Lezione: alla fine due frasi già viste da tradurre tu (come Pimsleur).
function lesson(l) {
  const recall = shuffle(l.items.filter(x => x.type === 'repeat')).slice(0, 2).map(x => ({ type: 'translate', en: x.en, it: x.it }));
  start({ ...l, items: [...l.items, ...recall] });
}

// Ripasso: le parole da completare (a tessere o scrivendo), le frasi come "Traduci tu".
function review() {
  start({ review: true, title: 'Ripasso', items: shuffle(dueList()).slice(0, 20).map(r => {
    const w = WORD_BY_EN[r.en];
    if (!w) return { type: 'translate', en: r.en, it: r.it };
    const k = hasGap(w) ? Math.floor(Math.random() * 3) : 2;
    return k === 0 ? wordCloze(w) : { type: 'write', mode: k === 1 ? 'gap' : 'word', w };
  }) });
}

// Scrittura: 10 esercizi sulle 20 parole viste più di recente, metà con lo spazio vuoto e metà da tradurre.
function writing() {
  const seen = WORD_LIST.filter(w => S.words[w.en]).sort((a, b) => S.words[b.en].localeCompare(S.words[a.en]));
  if (!seen.length) {
    render(`<div class="trophy">✍️</div><h1 style="text-align:center">Scrittura</h1>
      <p>Prima impara qualche parola nuova: poi qui le scriverai tu.</p>
      <button id="voc" class="main">📚 Vai alle parole nuove</button><button id="home">Torna all'inizio</button>`);
    on('voc', vocab);
    return on('home', home);
  }
  start({ title: 'Scrittura', items: shuffle(seen.slice(0, 20)).slice(0, 10).map((w, k) => ({ type: 'write', mode: k % 2 || !hasGap(w) ? 'word' : 'gap', w })) });
}

function vocab() {
  const items = WORD_LIST.filter(w => !S.words[w.en]).slice(0, wordsLeftToday());
  if (!items.length) {
    render(`<div class="trophy">📚</div><h1 style="text-align:center">Parole nuove</h1>
      <p>${wordsLeftToday() ? 'Hai già visto tutte le parole. Presto ne aggiungeremo altre!' : 'Hai fatto le tue 10 parole di oggi. Torna domani! Quelle che non sapevi le trovi nel ripasso.'}</p>
      <button id="home" class="main">Torna all'inizio</button>`);
    return on('home', home);
  }
  start({ vocab: true, title: 'Parole nuove', items });
}

function record(good, p) {
  total++;
  if (good) { ok++; addPoints(10); } else if (!mistakes.some(m => m.en === p.en)) mistakes.push(p);
  if (L.retry || L.free) { save(); return; } // rifare gli errori e le risposte libere non cambiano il ripasso
  if (L.review) reviewAnswer(p, good);
  else if (!good) addReview(p);
  save();
}

function advance() { i++; line = 0; show(); }

function show(animate = true) {
  if (i >= L.items.length) return finish();
  const it = L.items[i];
  const pct = 100 * i / L.items.length;
  const top = `<div class="top"><button id="exit" aria-label="Esci">✕</button>
    <div class="bar"><div id="bar" style="width:${barPct}%"></div></div></div>`;
  ({ repeat, translate, choose, cloze, dialog, word, write, dictation, order, openQ })[it.type](it, top, animate);
  on('exit', home);
  // La barra avanza con un'animazione.
  requestAnimationFrame(() => requestAnimationFrame(() => { document.getElementById('bar').style.width = pct + '%'; }));
  barPct = pct;
}

// Parte "parla". hidden = la frase inglese è nascosta (la traduci tu).
// Con il microfono: controlla le parole. Senza: ascolti la frase e giudichi tu.
function sayBlock(p, done, hidden) {
  const box = document.getElementById('say');
  const answer = said => `<p class="tag">Risposta giusta</p><p class="target">${said === undefined ? esc(p.en) : marked(p.en, said)}</p>` + playRow;
  const judge = hint => `<p class="hint">${hint}</p>
    <button id="good" class="after-listen"${heard ? '' : ' disabled'}>✅ Detta bene</button>
    <button id="bad" class="after-listen"${heard ? '' : ' disabled'}>🔁 Da rifare (torna nel ripasso)</button>`;
  const wireJudge = () => { on('good', () => done(true)); on('bad', () => done(false)); };

  const selfCheck = (msg = '') => {
    if (hidden) {
      box.innerHTML = msg + '<p class="hint">Dilla ad alta voce in inglese, poi controlla.</p><button id="show" class="main">👀 Mostra la risposta</button>';
      return on('show', () => {
        speak(p.en);
        box.innerHTML = answer() + judge("Com'era?");
        wirePlay(p.en);
        wireJudge();
      });
    }
    box.innerHTML = msg + judge('Ascolta la frase fino in fondo, ripetila ad alta voce, poi giudica tu:');
    wireJudge();
  };

  const mic = (msg = '', good) => {
    const first = good === undefined;
    box.innerHTML = msg + `<button id="mic"${first ? ' class="main"' : ''}>🎤 ${first ? (hidden ? 'Dilla in inglese' : 'Parla') : 'Riprova'}</button>` +
      (first ? (hidden ? '<button id="idk">🤷 Non lo so, mostrami</button>' : '') : '<button id="go" class="main">Avanti</button>');
    on('mic', () => {
      box.innerHTML = '<p class="listening"><i></i> Ti ascolto… parla ora.</p>';
      listen(said => {
        const g = score(p.en, said) >= LEVELS[S.level].pass;
        beep(g);
        if (hidden) speak(p.en);
        mic(`<p class="hint">Hai detto: <i>${esc(said)}</i></p>` + (hidden ? answer(said) : `<p class="target">${marked(p.en, said)}</p>`) +
          `<p class="${g ? 'yes' : 'no'}">${g ? '👍 Ottimo!' : 'Non proprio: le parole in rosso mancano o sono sbagliate. Riascolta e riprova.'}</p>`, g);
        if (hidden) wirePlay(p.en);
      }, err => {
        if (err === 'no-speech') mic('<p class="hint">Non ho sentito nulla, riprova.</p>');
        else selfCheck('<p class="hint">Il microfono non funziona qui (sei offline o non hai dato il permesso).</p>');
      });
    });
    if (first && hidden) on('idk', () => {
      speak(p.en);
      mic(answer() + '<p class="hint">Ascoltala e prova a ripeterla.</p>', false);
      wirePlay(p.en);
    });
    if (!first) on('go', () => done(good));
  };
  Rec ? mic() : selfCheck();
}

function repeat(it, top) {
  render(top + `<p class="tag">🔊 Ascolta e ripeti</p>${phrase(it)}${playRow}<div id="say"></div>`);
  wirePlay(it.en);
  speak(it.en);
  sayBlock(it, g => { record(g, it); advance(); });
}

function translate(it, top) {
  render(top + `<p class="tag">🇮🇹 → 🇬🇧 Traduci tu: come si dice in inglese?</p>
    <p class="it-big">${esc(it.it)}</p><div id="say"></div>`);
  sayBlock(it, g => { record(g, it); advance(); }, true);
}

function choose(it, top) {
  const opts = shuffle([it.it, ...it.wrong]);
  render(top + `<p class="tag">👂 Ascolta e scegli il significato</p>${playRow}
    ${opts.map((o, n) => `<button class="opt" data-n="${n}">${esc(o)}</button>`).join('')}
    <div id="after"></div>`);
  wirePlay(it.en);
  speak(it.en);
  app.querySelectorAll('.opt').forEach(b => {
    b.onclick = () => {
      const g = opts[b.dataset.n] === it.it;
      beep(g);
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

// Completa la frase: scegli la parola mancante, poi ascolti e ripeti la frase intera.
function cloze(it, top) {
  const answer = gapWord(it.en).toLowerCase(), full = plain(it.en);
  const opts = shuffle([answer, ...it.wrong.map(w => w.toLowerCase())]);
  render(top + `<p class="tag">🧩 Completa la frase</p>
    ${phrase({ en: it.en.replace(/\[.+?\]/, '_____'), it: it.it })}
    <div class="tiles">${opts.map((o, n) => `<button class="opt tile" data-n="${n}">${esc(o)}</button>`).join('')}</div>
    <div id="after"></div>`);
  app.querySelectorAll('.tile').forEach(b => {
    b.onclick = () => {
      const g = opts[b.dataset.n] === answer;
      beep(g);
      app.querySelectorAll('.tile').forEach(x => {
        x.disabled = true;
        if (opts[x.dataset.n] === answer) x.classList.add('right');
      });
      if (!g) b.classList.add('wrong');
      document.getElementById('after').innerHTML =
        `<p class="${g ? 'yes' : 'no'}">${g ? '👍 Giusto! Ora ripeti tutta la frase.' : 'Sbagliato. Ascolta e ripeti la frase giusta.'}</p>
         ${phrase({ en: full, it: it.it })}${playRow}<div id="say"></div>`;
      wirePlay(full);
      speak(full);
      sayBlock({ en: full }, g2 => { record(g && g2, it.rec || { en: full, it: it.it }); advance(); });
    };
  });
}

// Dialogo a fumetti: nuova battuta con animazione, senza far scorrere tutta la pagina.
function dialog(it, top, animate) {
  const cur = it.lines[line], me = cur.who === 'you';
  render(top + `<p class="tag">💬 Dialogo: ${esc(it.title)}</p>` +
    it.lines.slice(0, line).map(l =>
      `<div class="msg ${l.who === 'you' ? 'me' : ''}"><b>${l.who === 'you' ? 'Tu' : esc(l.who)}</b>${phrase(l)}</div>`).join('') +
    (me
      ? `<div class="msg me new"><b>Tu</b><p class="it-big">🇮🇹 ${esc(cur.it)}</p></div>
         <p class="tag">Tocca a te: dilla in inglese</p>`
      : `<div class="msg new"><b>${esc(cur.who)}</b>${phrase(cur)}</div>${playRow}`) +
    '<div id="say"></div>', animate);
  const nextLine = () => { line++; line < it.lines.length ? show(false) : advance(); };
  if (me) {
    sayBlock(cur, g => { record(g, cur); nextLine(); }, true);
  } else {
    wirePlay(cur.en);
    speak(cur.en);
    document.getElementById('say').innerHTML = '<button id="go" class="main">Avanti</button>';
    on('go', nextLine);
  }
  if (line) window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

// Scrivi tu: la parola che manca nella frase (gap) o la traduzione inglese di una parola italiana (word).
function write(it, top) {
  const w = it.w, gap = it.mode === 'gap', full = plain(w.ex) || w.en;
  const answer = gap ? gapWord(w.ex) : w.en;
  const answers = gap ? [answer] : [w.en, w.en.replace(/^to /, '')];
  let hints = 0;
  render(top + `<p class="tag">✍️ ${gap ? 'Scrivi la parola che manca' : 'Come si dice in inglese?'}</p>` +
    (gap ? `<p class="it-big">${esc(w.ex.replace(/\[.+?\]/, '_____'))}</p><p class="hint">🇮🇹 ${esc(w.exIt)}</p>`
      : `<p class="it-big" style="text-align:center"><span class="emoji" style="display:block">${esc(w.emoji)}</span>${esc(w.it)}</p>`) +
    `<input id="ans" class="answer" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
       enterkeyhint="done" placeholder="Scrivi qui…" aria-label="La tua risposta">
     <div class="row"><button id="hint">💡 Aiuto</button><button id="check" class="main">Controlla</button></div>
     <div id="after"></div>`);
  const input = document.getElementById('ans');
  input.focus();
  // Aiuto: mostra una lettera in più a ogni tocco.
  on('hint', () => { hints = Math.min(answer.length, hints + 1); input.placeholder = answer.slice(0, hints) + '…'; });
  const check = () => {
    if (!input.value.trim()) return input.focus();
    const res = checkTyped(input.value, answers), good = res !== 'no';
    beep(good);
    input.disabled = true;
    document.querySelector('#hint').parentElement.remove();
    input.classList.add(good ? 'ok' : 'ko');
    document.getElementById('after').innerHTML =
      `<p class="${good ? 'yes' : 'no'}">${res === 'ok' ? '👍 Giusto!' : res === 'typo' ? `👍 Quasi! Si scrive <b>${esc(answer)}</b>` : `Era <b>${esc(answer)}</b>`}</p>
       ${phrase({ en: full, it: w.exIt || w.it })}${playRow}<button id="go" class="main">Avanti</button>`;
    const say = gap || full === w.en ? full : `${w.en}. ${full}`;
    wirePlay(say);
    speak(say);
    on('go', () => { record(good, { en: w.en, it: w.it }); advance(); });
  };
  on('check', check);
  input.onkeydown = e => { if (e.key === 'Enter') check(); };
}

// Scheda della parola: tocchi e si gira.
function word(it, top) {
  const ex = plain(it.ex), say = ex ? `${it.en}. ${ex}` : it.en;
  render(top + `<p class="tag">✨ Parola nuova · ${esc(it.c)}</p>
    <button id="card" class="flip" aria-label="Gira la scheda"><div class="inner">
      <div class="face"><span class="emoji">${esc(it.emoji)}</span><span class="big">${esc(it.en)}</span><small>Tocca per girare la scheda</small></div>
      <div class="face back"><b>${esc(it.it)}</b>${ex ? `<p>${esc(ex)}</p><small>${esc(it.exIt)}</small>` : ''}</div>
    </div></button>${playRow}
    <p class="hint">Ripeti la parola ad alta voce. La sapevi?</p>
    <div class="row"><button id="bad">❌ Non la so</button><button id="good" class="main">✅ La so</button></div>`);
  on('card', () => document.getElementById('card').classList.toggle('on'));
  wirePlay(say);
  speak(say);
  const done = g => { S.words[it.en] = day(); record(g, it); advance(); };
  on('good', () => done(true));
  on('bad', () => done(false));
}

function finish() {
  studied();
  if (L.id) {
    addPoints(20); // bonus fine lezione
    const best = S.done[L.id];
    if (!best || ok > best.ok) S.done[L.id] = { ok, total };
  }
  active = false;
  save();
  const perfect = ok === total;
  const newMedals = MEDALS.filter(m => m[2]() && !medalsBefore.includes(m[1]));
  render(`<div class="done">
    <div class="trophy">${perfect ? '🏆' : '🎉'}</div>
    <h1>${esc(L.title)}: fatto!</h1>
    <div class="chips">
      <div class="chip"><b>${ok}/${total}</b>giuste</div>
      <div class="chip"><b>+${earned}</b>punti</div>
      <div class="chip"><b>🔥 ${streakNow()}</b>giorni</div>
    </div>` +
    newMedals.map(([icon, name]) => `<p class="yes">🏅 Nuova medaglia: ${icon} ${esc(name)}</p>`).join('') +
    (perfect ? '<p class="yes">Nessun errore, perfetto!</p>' : '') +
    (mistakes.length ? '<p class="tag">Da ripassare</p>' + mistakes.map(phrase).join('') +
      (L.retry || L.free ? '' : '<button id="retry" class="accent">🔁 Rifai subito gli errori</button>') : '') +
    '<button id="home" class="main">Torna all\'inizio</button></div>');
  if (perfect || ok / total >= 0.7 || newMedals.length) confetti();
  beep(true);
  on('home', home);
  if (mistakes.length && !L.retry && !L.free) on('retry', () => start({ retry: true, title: 'Errori',
    items: mistakes.map(m => ({ type: 'translate', en: m.en, it: m.it })) }));
}

home();

// Funzionamento offline.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
