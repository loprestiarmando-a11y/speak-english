// Test di livello che si adatta (come i test ufficiali al computer).
// Dopo ogni risposta l'app aggiorna la stima del tuo livello e sceglie la domanda successiva
// vicina a quella stima. Il calcolo usa un modello statistico semplice (Rasch con probabilità di indovinare).
// Usa funzioni di app.js (render, on, esc, S, save...): vengono chiamate solo dopo che app.js è caricato.

const T_SKILLS = { listen: '👂 Ascolto', read: '📖 Lettura', use: '🧩 Lessico e uso della lingua' };
const T_PER_SKILL = 15;                                   // 45 domande in tutto
const T_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const T_B = { A1: -2, A2: -1, B1: 0, B2: 1, C1: 2 };     // difficoltà di ogni livello sulla scala del test
const T_GRID = Array.from({ length: 61 }, (_, k) => -3 + k / 10);
const TEST_GAP_DAYS = 28;                                 // ogni quanto rifarlo
const EF_LEVEL = s => s <= 30 ? 'A1' : s <= 40 ? 'A2' : s <= 50 ? 'B1' : s <= 60 ? 'B2' : s <= 70 ? 'C1' : 'C2'; // scala EF SET

// ---------- Calcoli ----------
const tNorm = p => { const s = p.reduce((a, b) => a + b, 0); return p.map(x => x / s); };
// Probabilità di rispondere giusto: abilità t, difficoltà b, n risposte (si può anche indovinare).
const tProb = (t, b, n) => 1 / n + (1 - 1 / n) / (1 + Math.exp(-1.7 * (t - b)));
const tPrior = mu => tNorm(T_GRID.map(t => Math.exp(-((t - mu) ** 2) / (2 * 1.5 ** 2))));
const tUpdate = (p, b, n, right) => tNorm(p.map((x, k) => x * (right ? tProb(T_GRID[k], b, n) : 1 - tProb(T_GRID[k], b, n))));
function tEstimate(p) {
  const m = p.reduce((a, x, k) => a + x * T_GRID[k], 0);
  return { m, sd: Math.sqrt(p.reduce((a, x, k) => a + x * (T_GRID[k] - m) ** 2, 0)) };
}
// Da numero a livello: ogni livello è largo 1 punto, diviso in basso / medio / alto.
function tLevel(t) {
  const k = Math.max(0, Math.min(4, Math.round(t + 2))), pos = t + 2 - k;
  return { level: T_LEVELS[k], sub: pos < -0.17 ? 'basso' : pos > 0.17 ? 'alto' : '' };
}
const tLabel = r => r.level + (r.sub ? ' ' + r.sub : '');
const tPct = t => Math.max(0, Math.min(100, (t + 2.5) / 5 * 100)); // posizione sulla scala A1–C1
const lastTest = () => S.tests[S.tests.length - 1];
const precision = sd => sd < 0.3 ? 'alta' : sd < 0.5 ? 'buona' : 'bassa';

// Voce del test: sempre alla stessa velocità, per misurare tutti allo stesso modo.
function tSpeak(text) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = 0.95;
  speechSynthesis.speak(u);
}

// ---------- Schermata iniziale del test ----------
function testIntro() {
  active = false;
  const lt = lastTest();
  const next = lt ? new Date(new Date(lt.date + 'T12:00').getTime() + TEST_GAP_DAYS * 864e5).toLocaleDateString('sv') : null;
  const ef = S.efset;
  render(`<div class="top"><button id="exit" aria-label="Indietro">✕</button><h1 style="margin:0">📝 Test di livello</h1></div>
    ${lt ? `<div class="hero" style="display:block;margin-top:16px"><p>Ultimo risultato: <b>${esc(tLabel(lt))}</b><br>
      ${fmtDate(lt.date)} · precisione ${precision(lt.sd)}<br>Prossimo test consigliato: dal ${fmtDate(next)}</p></div>` : ''}
    <h2>Come funziona</h2>
    <p>${T_PER_SKILL * 3} domande mescolate di <b>ascolto</b>, <b>lettura</b> e <b>lessico</b>. Si adattano a te:
      più rispondi bene, più diventano difficili. Alla fine c'è il <b>parlato</b> (facoltativo): leggi 5 frasi ad alta voce.</p>
    <p class="hint">⏱️ Circa 40 minuti · nessuna traduzione · non si torna indietro · ogni audio si ascolta al massimo 2 volte.
      Se non sai una risposta, scegli quella che ti sembra più probabile.</p>
    ${lt && day() < next ? `<p class="no">Hai fatto il test da poco: per un risultato affidabile aspetta fino al ${fmtDate(next)}.</p>` : ''}
    <button id="tstart" class="main">Inizia il test</button>
    <h2>Controllo con EF SET</h2>
    <p class="hint">Per verificare che questo test sia preciso, fai una volta il test gratuito EF SET
      (<a href="https://www.efset.org/" target="_blank" rel="noopener">efset.org</a>, 50 minuti) e scrivi qui il punteggio (da 0 a 100).</p>
    ${ef ? `<p class="target">EF SET: <b>${ef.score}/100 = ${EF_LEVEL(ef.score)}</b> (${fmtDate(ef.date)})${lt ? '<br>' + efCompare(lt, ef) : ''}</p>` : ''}
    <div class="row"><input type="number" id="ef" min="0" max="100" inputmode="numeric" placeholder="Punteggio EF SET">
      <button id="efsave">Salva</button></div>
    ${S.tests.length ? '<h2>I tuoi test</h2>' + S.tests.slice().reverse().map(t => `<p class="target" style="font-weight:400">
      <b>${esc(tLabel(t))}</b> · ${fmtDate(t.date)}<br><small class="hint">
      ${Object.keys(T_SKILLS).map(s => `${T_SKILLS[s].split(' ')[1]} ${tLevel(Number(t.skills[s])).level}`).join(' · ')}
      ${t.speak ? ` · Parlato ${esc(t.speak)}` : ''}</small></p>`).join('') : ''}`);
  on('exit', home);
  on('tstart', startTest);
  on('efsave', () => {
    const v = Number(document.getElementById('ef').value);
    if (!Number.isInteger(v) || v < 0 || v > 100) return alert('Scrivi un numero intero da 0 a 100.');
    S.efset = { score: v, date: day() };
    save(); testIntro();
  });
}

function efCompare(t, ef) {
  const d = LEVEL_ORDER.indexOf(t.level) - LEVEL_ORDER.indexOf(EF_LEVEL(ef.score));
  return d === 0 ? '✅ Coincide con questo test.'
    : `⚠️ Questo test ti dà ${Math.abs(d)} livello${Math.abs(d) > 1 ? 'i' : ''} ${d > 0 ? 'in più' : 'in meno'}: dimmelo e correggo le domande.`;
}

// ---------- Domande ----------
let TS; // stato del test in corso

function startTest() {
  const lt = lastTest();
  const mu = lt ? lt.theta : T_B[S.level];
  begin({ test: true, title: 'Test di livello', items: [] });
  TS = { post: { listen: tPrior(mu), read: tPrior(mu), use: tPrior(mu), all: tPrior(mu) }, used: new Set(), n: 0, total: T_PER_SKILL * 3, log: [] };
  // Per il parlato: una frase per livello, dalla più facile.
  TS.speak = T_LEVELS.map(l => shuffle(TEST_BANK.filter(x => x.s === 'speak' && x.l === l))[0]).filter(Boolean);
  testQuestion();
}

// Sceglie la domanda più vicina al livello stimato; preferisce quelle mai viste nei test precedenti.
function pickItem(skill) {
  const t = tEstimate(TS.post[skill]).m;
  const pool = TEST_BANK.filter(x => x.s === skill && !TS.used.has(x.id))
    .map(x => ({ x, key: Math.abs(T_B[x.l] - t) + (S.seenItems[x.id] ? 0.6 : 0) + Math.random() * 0.05 }));
  pool.sort((a, b) => a.key - b.key);
  return pool.length ? pool[0].x : null;
}

const testTop = (n, total) => `<div class="top"><button id="exit" aria-label="Esci dal test">✕</button>
  <div class="bar"><div style="width:${100 * n / total}%"></div></div></div>`;
function testExit() { on('exit', () => { if (confirm('Uscire dal test? Le risposte non verranno salvate.')) home(); }); }

function testQuestion() {
  if (TS.n >= TS.total) return speakIntro();
  const skill = ['listen', 'read', 'use'][TS.n % 3];
  const it = pickItem(skill);
  if (!it) return speakIntro();
  TS.used.add(it.id);
  const opts = shuffle(it.o.map((o, k) => ({ o, right: k === 0 })));
  let plays = 2;
  render(testTop(TS.n, TS.total) + `<p class="tag">${T_SKILLS[skill]} · domanda ${TS.n + 1} di ${TS.total}</p>` +
    (skill === 'listen' ? `<button id="tplay" class="main">🔊 Ascolta (${plays})</button>` : '') +
    (skill === 'read' ? `<div class="target" style="font-weight:400">${esc(it.t)}</div>` : '') +
    `<p class="q">${esc(it.q)}</p>` +
    opts.map((x, k) => `<button class="opt" data-k="${k}"${skill === 'listen' ? ' disabled' : ''}>${esc(x.o)}</button>`).join(''));
  testExit();
  if (skill === 'listen') {
    const play = () => {
      if (!plays) return;
      plays--;
      tSpeak(it.t);
      const b = document.getElementById('tplay');
      b.textContent = plays ? `🔊 Ascolta ancora (${plays})` : '🔊 Ascolti finiti';
      b.disabled = !plays;
      app.querySelectorAll('.opt').forEach(x => { x.disabled = false; });
    };
    on('tplay', play);
    play();
  }
  app.querySelectorAll('.opt').forEach(b => {
    b.onclick = () => {
      const right = opts[b.dataset.k].right, n = it.o.length, diff = T_B[it.l];
      TS.post[skill] = tUpdate(TS.post[skill], diff, n, right);
      TS.post.all = tUpdate(TS.post.all, diff, n, right);
      TS.log.push({ id: it.id, l: it.l, s: skill, right });
      TS.n++;
      speechSynthesis.cancel();
      testQuestion();
    };
  });
}

// ---------- Parlato (facoltativo, non cambia il livello) ----------
function speakIntro() {
  if (!Rec || !TS.speak.length) return testResults(null, 'Il microfono non è disponibile qui: parlato saltato.');
  render(`<div class="trophy">🗣️</div><h1 style="text-align:center">Ultima parte: parlato</h1>
    <p>Leggi ad alta voce ${TS.speak.length} frasi, dalla più facile alla più difficile.</p>
    <p class="hint">Il microfono controlla solo se le parole si capiscono, non la pronuncia né la scioltezza:
      il voto è un'indicazione e non cambia il tuo livello.</p>
    <button id="sgo" class="main">🎤 Inizia</button><button id="sskip">Salta il parlato</button>`);
  on('sgo', () => speakItem(0, []));
  on('sskip', () => testResults(null));
}

function speakItem(k, scores) {
  if (k >= TS.speak.length) return testResults(scores);
  const it = TS.speak[k];
  render(testTop(k, TS.speak.length) + `<p class="tag">🗣️ Parlato · frase ${k + 1} di ${TS.speak.length}</p>
    <p class="it-big">${esc(it.t)}</p><p class="hint">Leggila ad alta voce, con calma.</p>
    <div id="sbox"><button id="smic" class="main">🎤 Parla</button></div>`, false);
  testExit();
  on('smic', () => {
    document.getElementById('sbox').innerHTML = '<p class="listening"><i></i> Ti ascolto… parla ora.</p>';
    listen(said => speakItem(k + 1, [...scores, { l: it.l, s: score(it.t, said) }]),
      err => err === 'no-speech' ? speakItem(k, scores)
        : testResults(scores.length ? scores : null, 'Il microfono si è fermato: parlato incompleto.'));
  });
}

// Livello del parlato: il più alto in cui la frase è stata capita quasi tutta.
function speakLevel(scores) {
  const good = scores.filter(x => x.s >= 0.8).map(x => x.l);
  return good.length ? good[good.length - 1] : 'sotto A1';
}

// ---------- Risultati ----------
function testResults(scores, note = '') {
  const est = tEstimate(TS.post.all), lv = tLevel(est.m), prev = lastTest();
  const skills = Object.fromEntries(Object.keys(T_SKILLS).map(s => [s, +tEstimate(TS.post[s]).m.toFixed(2)]));
  const rec = { date: day(), level: lv.level, sub: lv.sub, theta: +est.m.toFixed(2), sd: +est.sd.toFixed(2), skills,
    speak: scores ? speakLevel(scores) : null, right: TS.log.filter(x => x.right).length, n: TS.log.length };
  S.tests.push(rec);
  TS.log.forEach(x => { S.seenItems[x.id] = day(); });
  S.level = lv.level === 'A1' || lv.level === 'A2' ? 'A2' : lv.level === 'B1' ? 'B1' : 'B2'; // voce e microfono
  studied();
  addPoints(50);
  active = false;
  save();
  const newMedals = MEDALS.filter(m => m[2]() && !medalsBefore.includes(m[1]));
  const delta = prev ? rec.theta - prev.theta : 0;
  render(`<div class="done"><div class="trophy">🎓</div>
    <p class="tag" style="text-align:center">Il tuo livello stimato</p>
    <h1 style="font-size:44px">${esc(tLabel(rec))}</h1>
    <p class="hint" style="text-align:center">Precisione ${precision(rec.sd)} · ${rec.right} risposte giuste su ${rec.n}</p>
    ${note ? `<p class="hint">${esc(note)}</p>` : ''}
    <h2>Per abilità</h2>
    ${Object.keys(T_SKILLS).map(s => `<p style="margin:12px 0 0">${T_SKILLS[s]}: <b>${tLabel(tLevel(skills[s]))}</b></p>
      <span class="mini"><i style="width:${tPct(skills[s])}%"></i></span>`).join('')}
    <p class="hint" style="display:flex;justify-content:space-between">${T_LEVELS.map(l => `<span>${l}</span>`).join('')}</p>
    <p>🗣️ Parlato (indicativo): <b>${rec.speak ? esc(rec.speak) : 'non fatto'}</b></p>
    ${prev ? `<p class="${delta > 0.1 ? 'yes' : delta < -0.1 ? 'no' : 'target'}">${delta > 0.1 ? '📈 Sei migliorato' : delta < -0.1 ? '📉 Un po\' più basso' : '➡️ Stabile'}
      rispetto al test del ${fmtDate(prev.date)} (${esc(tLabel(prev))}).</p>` : ''}
    ${S.efset ? `<p class="target" style="font-weight:400">${efCompare(rec, S.efset)}</p>` : ''}
    ${newMedals.map(([icon, name]) => `<p class="yes">🏅 Nuova medaglia: ${icon} ${esc(name)}</p>`).join('')}
    <p class="hint">Voce e microfono dell'app ora sono regolati sul livello ${S.level}. Rifai il test tra ${TEST_GAP_DAYS} giorni
      per vedere i progressi: le domande saranno diverse.</p>
    <button id="home" class="main">Torna all'inizio</button></div>`);
  confetti();
  beep(true);
  on('home', home);
}
