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
  return s;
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
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

// Punti: totali e di oggi (per l'obiettivo giornaliero).
const todayPts = () => S.today.day === day() ? S.today.pts : 0;
function addPoints(n) {
  if (S.today.day !== day()) S.today = { day: day(), pts: 0 };
  S.points += n; S.today.pts += n; earned += n;
}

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
    if (w) WORD_LIST.push({ type: 'word', c, emoji: w[0], en: w[1], it: w[2], ex: w[3], exIt: w[4] });
  }
}
const WORD_BY_EN = Object.fromEntries(WORD_LIST.map(w => [w.en, w]));
const WORDS_PER_DAY = 10;
const wordsLeftToday = () => Math.max(0, WORDS_PER_DAY - Object.values(S.words).filter(d => d === day()).length);

// Esercizio "Completa la frase" fatto con la frase d'esempio di una parola.
function wordCloze(w) {
  const others = shuffle(WORD_LIST.filter(x => x.c === w.c && x !== w)).slice(0, 3).map(x => gapWord(x.ex));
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

// ---------- Schermata iniziale ----------
function home() {
  const due = dueList().length, left = wordsLeftToday(), pts = todayPts();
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
        🔥 <b>${streakNow()}</b> giorni di fila<br>⭐ <b>${S.points}</b> punti</p>
    </div>
    <div class="chips">
      <div class="chip"><b>${Object.keys(S.done).length}/${LESSONS.length}</b>lezioni</div>
      <div class="chip"><b>${wordsSeen}</b>parole viste</div>
      <div class="chip"><b>${Object.keys(S.review).length}</b>in ripasso</div>
    </div>
    ${due ? `<button id="rev" class="accent card"><span class="badge" style="--c:#fff">🔁</span><span class="t">Ripasso<small style="color:#fff">${due} da fare oggi</small></span></button>` : ''}
    <button id="voc" class="card"><span class="badge" style="--c:#22a35a">📚</span>
      <span class="t">Parole nuove<small>${left ? `${left} da imparare oggi` : 'Fatte per oggi ✓'}</small></span></button>` +
    Object.entries(CONTEXTS).map(([c, ctx]) => `<h2>${ctx.icon} ${c}</h2>` + LESSONS.map((l, n) => {
      if (l.context !== c) return '';
      const d = S.done[l.id];
      return `<button class="card" data-n="${n}"><span class="badge" style="--c:${ctx.color}">${esc(l.icon || ctx.icon)}</span>
        <span class="t">${esc(l.title)}<small>${d ? 'Completata · rifalla quando vuoi' : 'Da fare'}</small></span>
        ${d ? `<span class="best">✓ ${d.ok}/${d.total}</span>` : ''}</button>`;
    }).join('')).join('') +
    `<details class="settings"><summary>⚙️ Impostazioni</summary>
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
  if (due) on('rev', review);
  on('voc', vocab);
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
      S = upgrade(s); save(); home();
    } catch { alert('Questo file non è un backup valido.'); }
    file.value = '';
  };
}

// ---------- Sessione: lezione, ripasso, parole o errori da rifare ----------
let L, i, line, ok, total, mistakes, earned, barPct;

function start(session) {
  L = session; i = 0; line = 0; ok = 0; total = 0; mistakes = []; earned = 0; barPct = 0;
  show();
}

// Lezione: alla fine due frasi già viste da tradurre tu (come Pimsleur).
function lesson(l) {
  const recall = shuffle(l.items.filter(x => x.type === 'repeat')).slice(0, 2).map(x => ({ type: 'translate', en: x.en, it: x.it }));
  start({ ...l, items: [...l.items, ...recall] });
}

// Ripasso: le parole come "Completa la frase", le frasi come "Traduci tu".
function review() {
  start({ review: true, title: 'Ripasso', items: shuffle(dueList()).slice(0, 20).map(r =>
    WORD_BY_EN[r.en] ? wordCloze(WORD_BY_EN[r.en]) : { type: 'translate', en: r.en, it: r.it }) });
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
  if (L.retry) { save(); return; } // rifare gli errori non cambia il ripasso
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
  ({ repeat, translate, choose, cloze, dialog, word })[it.type](it, top, animate);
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

// Scheda della parola: tocchi e si gira.
function word(it, top) {
  const ex = plain(it.ex);
  render(top + `<p class="tag">✨ Parola nuova · ${esc(it.c)}</p>
    <button id="card" class="flip" aria-label="Gira la scheda"><div class="inner">
      <div class="face"><span class="emoji">${esc(it.emoji)}</span><span class="big">${esc(it.en)}</span><small>Tocca per girare la scheda</small></div>
      <div class="face back"><b>${esc(it.it)}</b><p>${esc(ex)}</p><small>${esc(it.exIt)}</small></div>
    </div></button>${playRow}
    <p class="hint">Ripeti la parola ad alta voce. La sapevi?</p>
    <div class="row"><button id="bad">❌ Non la so</button><button id="good" class="main">✅ La so</button></div>`);
  on('card', () => document.getElementById('card').classList.toggle('on'));
  on('play', () => speak(`${it.en}. ${ex}`));
  on('slow', () => speak(`${it.en}. ${ex}`, true));
  speak(`${it.en}. ${ex}`);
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
  save();
  const perfect = !mistakes.length;
  render(`<div class="done">
    <div class="trophy">${perfect ? '🏆' : '🎉'}</div>
    <h1>${esc(L.title)}: fatto!</h1>
    <div class="chips">
      <div class="chip"><b>${ok}/${total}</b>giuste</div>
      <div class="chip"><b>+${earned}</b>punti</div>
      <div class="chip"><b>🔥 ${streakNow()}</b>giorni</div>
    </div>` +
    (perfect ? '<p class="yes">Nessun errore, perfetto!</p>'
      : '<p class="tag">Da ripassare</p>' + mistakes.map(phrase).join('') +
        (L.retry ? '' : '<button id="retry" class="accent">🔁 Rifai subito gli errori</button>')) +
    '<button id="home" class="main">Torna all\'inizio</button></div>');
  if (perfect || ok / total >= 0.7) confetti();
  beep(true);
  on('home', home);
  if (!perfect && !L.retry) on('retry', () => start({ retry: true, title: 'Errori',
    items: mistakes.map(m => ({ type: 'translate', en: m.en, it: m.it })) }));
}

home();

// Funzionamento offline.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
