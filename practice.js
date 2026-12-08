// Allenamento e "Le mie parole". Usa le funzioni di app.js.

// ---------- Le mie parole ----------
function myWordsScreen() {
  active = false;
  render(`<div class="top"><button id="exit" aria-label="Indietro">✕</button><h1 style="margin:0">⭐ Le mie parole</h1></div>
    <p class="hint">Aggiungi le parole che incontri al lavoro o in giro: entrano nelle parole nuove, nel ripasso e nella scrittura.</p>
    <label class="field">Inglese <input id="m-en" class="answer" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="es. switchboard"></label>
    <label class="field">Italiano <input id="m-it" class="answer" autocomplete="off" placeholder="es. centralino"></label>
    <label class="field">Frase d'esempio (se vuoi) <input id="m-ex" class="answer" autocomplete="off" autocapitalize="off" placeholder="es. Call the switchboard."></label>
    <label class="field">Traduzione della frase (se vuoi) <input id="m-exit" class="answer" autocomplete="off"></label>
    <label class="field">Emoji (se vuoi) <input id="m-emo" class="answer" autocomplete="off" maxlength="8" placeholder="⭐"></label>
    <button id="m-add" class="main" style="margin-top:16px">➕ Aggiungi</button>
    <p id="m-msg" class="hint"></p>
    <h2>Le tue parole (${S.myWords.length})</h2>
    ${S.myWords.length ? S.myWords.map((w, n) => `<div class="card" style="cursor:default"><span class="badge" style="--c:#f5b100">${esc(w.emoji)}</span>
      <span class="t">${esc(w.en)}<small>${esc(w.it)}${S.words[w.en] ? ' · vista ✓' : ''}</small></span>
      <button class="del" data-d="${n}" aria-label="Elimina ${esc(w.en)}">🗑️</button></div>`).join('')
      : '<p class="hint">Ancora nessuna parola.</p>'}`);
  on('exit', home);
  const val = id => document.getElementById(id).value.replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim();
  on('m-add', () => {
    const en = val('m-en'), it = val('m-it'), msg = document.getElementById('m-msg');
    if (!en || !it) { msg.textContent = 'Scrivi almeno la parola inglese e la traduzione italiana.'; return; }
    if (WORD_LIST.some(w => w.en.toLowerCase() === en.toLowerCase())) { msg.textContent = `"${en}" c'è già tra le parole.`; return; }
    // Nella frase d'esempio metto la parola tra [ ], così funziona l'esercizio "Completa la frase".
    let ex = val('m-ex');
    const at = ex.toLowerCase().indexOf(en.toLowerCase().replace(/^to /, ''));
    const len = en.replace(/^to /i, '').length;
    ex = ex && at >= 0 ? ex.slice(0, at) + '[' + ex.slice(at, at + len) + ']' + ex.slice(at + len) : ex;
    S.myWords.unshift({ en, it, ex, exIt: val('m-exit'), emoji: val('m-emo') || '⭐' });
    save(); buildWords(); beep(true); myWordsScreen();
  });
  app.querySelectorAll('[data-d]').forEach(b => {
    b.onclick = () => {
      const w = S.myWords[b.dataset.d];
      if (!confirm(`Eliminare "${w.en}" dalle tue parole?`)) return;
      S.myWords.splice(b.dataset.d, 1);
      save(); buildWords(); myWordsScreen();
    };
  });
}

// ---------- Frasi delle lezioni (per dettato, riordina e ascolto in auto) ----------
const PHRASES = [];
for (const l of LESSONS) for (const x of l.items) {
  for (const p of x.type === 'dialog' ? x.lines : [{ en: plain(x.en), it: x.it }]) {
    if (!PHRASES.some(q => q.en === p.en)) PHRASES.push({ en: p.en, it: p.it, c: l.context });
  }
}
const wordCount = s => s.split(' ').length;

// ---------- Allenamento ----------
function training() {
  active = false;
  if (car) { car = null; speechSynthesis.cancel(); }
  const card = (id, color, icon, title, sub) => `<button id="${id}" class="card"><span class="badge" style="--c:${color}">${icon}</span>
    <span class="t">${title}<small>${sub}</small></span></button>`;
  render(`<div class="top"><button id="exit" aria-label="Indietro">✕</button><h1 style="margin:0">🏋️ Allenamento</h1></div>
    <p class="hint">Esercizi extra quando hai finito quelli di oggi, o quando vuoi allenare una cosa sola.</p>
    ${card('t-wri', '#22a35a', '✍️', 'Scrittura', 'Scrivi tu le parole imparate di recente')}
    ${card('t-dic', '#3b6ef5', '🎧', 'Dettato', 'Ascolti una frase e la scrivi')}
    ${card('t-ord', '#f08a24', '🧩', 'Riordina la frase', 'Metti le parole nell\'ordine giusto')}
    ${card('t-open', '#8b5cf6', '🗣️', 'Rispondi a voce', 'Domande aperte: rispondi con parole tue')}
    ${card('t-car', '#e5484d', '🚗', 'Ascolto in auto', 'A mani libere: inglese, italiano, inglese')}`);
  on('exit', home);
  on('t-wri', writing);
  on('t-dic', () => start({ title: 'Dettato', items: shuffle(PHRASES.filter(p => wordCount(p.en) <= 12)).slice(0, 10).map(p => ({ type: 'dictation', ...p })) }));
  on('t-ord', () => start({ title: 'Riordina la frase', items: shuffle(PHRASES.filter(p => wordCount(p.en) >= 4 && wordCount(p.en) <= 10)).slice(0, 10).map(p => ({ type: 'order', ...p })) }));
  on('t-open', () => start({ free: true, title: 'Rispondi a voce', items: shuffle([...OPEN_QUESTIONS]).slice(0, 5).map(q => ({ type: 'openQ', ...q })) }));
  on('t-car', carScreen);
}

// Dettato: ascolti e scrivi. Maiuscole e punteggiatura non contano.
function dictation(it, top) {
  render(top + `<p class="tag">🎧 Dettato: scrivi quello che senti</p>${playRow}
    <textarea id="ans" class="answer" rows="3" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
      placeholder="Scrivi qui…" aria-label="La tua risposta"></textarea>
    <button id="check" class="main">Controlla</button><div id="after"></div>`);
  wirePlay(it.en);
  speak(it.en);
  const input = document.getElementById('ans');
  on('check', () => {
    if (!input.value.trim()) return input.focus();
    const typed = input.value, good = score(it.en, typed) >= 0.9 || checkTyped(typed, [it.en]) !== 'no';
    beep(good);
    input.disabled = true;
    input.classList.add(good ? 'ok' : 'ko');
    document.getElementById('check').remove();
    document.getElementById('after').innerHTML = `<p class="${good ? 'yes' : 'no'}">${good ? '👍 Giusto!' : 'Le parole in rosso mancano o sono sbagliate:'}</p>
      <p class="target">${marked(it.en, typed)}</p><p class="hint">🇮🇹 ${esc(it.it)}</p><button id="go" class="main">Avanti</button>`;
    on('go', () => { record(good, it); advance(); });
  });
}

// Riordina: tocchi le parole nell'ordine giusto; toccando una parola già messa torna indietro.
function order(it, top) {
  const parts = it.en.split(' ');
  let pool = parts.map((w, k) => ({ w, k }));
  for (let t = 0; t < 5 && pool.every((p, k) => p.k === k); t++) shuffle(pool);
  if (pool.every((p, k) => p.k === k)) pool.reverse();
  const picked = [];
  render(top + `<p class="tag">🧩 Riordina la frase</p><p class="it-big">🇮🇹 ${esc(it.it)}</p>
    <div id="picked" class="tiles slot"></div><div id="pool" class="tiles"></div><div id="after"></div>`);
  const draw = () => {
    const tile = (p, where) => `<button class="opt tile" data-${where}="${p.k}">${esc(p.w)}</button>`;
    document.getElementById('picked').innerHTML = picked.map(p => tile(p, 'b')).join('') || '<span class="hint">Tocca le parole qui sotto</span>';
    document.getElementById('pool').innerHTML = pool.map(p => tile(p, 'a')).join('');
    app.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => move(pool, picked, +b.dataset.a); });
    app.querySelectorAll('[data-b]').forEach(b => { b.onclick = () => move(picked, pool, +b.dataset.b); });
    if (!pool.length) check();
  };
  const move = (from, to, k) => { to.push(...from.splice(from.findIndex(p => p.k === k), 1)); draw(); };
  const check = () => {
    const good = norm(picked.map(p => p.w).join(' ')) === norm(it.en);
    beep(good);
    app.querySelectorAll('.tile').forEach(b => { b.disabled = true; });
    document.getElementById('picked').classList.add(good ? 'ok' : 'ko');
    document.getElementById('after').innerHTML = `<p class="${good ? 'yes' : 'no'}">${good ? '👍 Giusto!' : 'Non proprio. Era:'}</p>
      ${good ? '' : `<p class="target">${esc(it.en)}</p>`}${playRow}<button id="go" class="main">Avanti</button>`;
    wirePlay(it.en);
    speak(it.en);
    on('go', () => { record(good, it); advance(); });
  };
  draw();
}

// Rispondi a voce: domanda aperta, controllo le idee chiave nella risposta (non la frase esatta).
function openQ(it, top) {
  render(top + `<p class="tag">🗣️ Rispondi a voce con parole tue</p>${phrase({ en: it.q, it: it.it })}${playRow}
    <p class="hint">Rispondi con almeno una frase intera. Esempio di cosa dire: ${esc(it.tip)}</p><div id="say"></div>`);
  wirePlay(it.q);
  speak(it.q);
  const box = document.getElementById('say');
  const example = `<p class="tag">Una risposta possibile</p>${phrase({ en: it.example, it: it.exIt })}<button id="ex">🔊 Ascolta l'esempio</button>`;
  const end = good => { record(good, { en: it.example, it: it.exIt }); advance(); };
  const selfCheck = (msg = '') => {
    box.innerHTML = msg + '<p class="hint">Rispondi ad alta voce, poi guarda un esempio e giudica tu.</p><button id="show" class="main">👀 Mostra un esempio</button>';
    on('show', () => {
      box.innerHTML = example + '<button id="good">✅ Ho risposto bene</button><button id="bad">🔁 Devo migliorare</button>';
      on('ex', () => speak(it.example));
      on('good', () => end(true));
      on('bad', () => end(false));
    });
  };
  const mic = (msg = '') => {
    box.innerHTML = msg + '<button id="mic" class="main">🎤 Rispondi</button><button id="skip">🤷 Non so cosa dire, mostrami</button>';
    on('skip', () => {
      box.innerHTML = example + '<button id="go" class="main">Avanti</button>';
      on('ex', () => speak(it.example));
      speak(it.example);
      on('go', () => end(false));
    });
    on('mic', () => {
      box.innerHTML = '<p class="listening"><i></i> Ti ascolto… parla ora.</p>';
      listen(said => {
        const text = ` ${norm(said)} `;
        const found = it.keys.filter(alts => alts.some(a => text.includes(` ${norm(a)} `)));
        const good = found.length >= it.need && words(said).length >= 5;
        beep(good);
        box.innerHTML = `<p class="hint">Hai detto: <i>${esc(said)}</i></p>
          <p class="${good ? 'yes' : 'no'}">${good ? '👍 Ottima risposta!' : words(said).length < 5 ? 'Troppo corta: prova a dire una frase intera.' : 'Ci sei quasi: prova a dire qualcosa in più.'}</p>
          <p class="hint">Idee che ho sentito: ${found.length ? found.map(a => `<b>${esc(a[0])}</b>`).join(', ') : 'nessuna'}</p>` +
          example + `<button id="again">🎤 Riprova</button><button id="go" class="main">Avanti</button>`;
        on('ex', () => speak(it.example));
        on('again', () => mic());
        on('go', () => end(good));
      }, err => {
        if (err === 'no-speech') mic('<p class="hint">Non ho sentito nulla, riprova.</p>');
        else selfCheck('<p class="hint">Il microfono non funziona qui (sei offline o non hai dato il permesso).</p>');
      });
    });
  };
  Rec ? mic() : selfCheck();
}

// Domande aperte. keys: gruppi di parole (basta una per gruppo); need: quanti gruppi servono.
const OPEN_QUESTIONS = [
  { q: 'What do you do for a living?', it: 'Che lavoro fai?', tip: 'il tuo lavoro, dove, cosa fai.',
    keys: [['i work', "i'm", 'i am', 'my job'], ['railway', 'railways', 'train', 'trains'], ['telecom', 'telecommunications', 'network', 'radio', 'engineer', 'technician'], ['company', 'team', 'office', 'site']], need: 2,
    example: 'I work for a railway company. I look after the telecommunications network.', exIt: "Lavoro per un'azienda ferroviaria. Mi occupo della rete di telecomunicazioni." },
  { q: 'Can you describe a typical day at work?', it: 'Mi descrivi una tua giornata tipo al lavoro?', tip: 'orari, cosa fai la mattina e il pomeriggio.',
    keys: [['morning', 'start', 'usually'], ['meeting', 'meetings', 'emails', 'email', 'calls'], ['afternoon', 'then', 'after that', 'later'], ['site', 'office', 'team', 'colleagues']], need: 2,
    example: 'I usually start at eight. In the morning I check my emails, then I have a meeting with the team.', exIt: 'Di solito inizio alle otto. La mattina controllo le email, poi ho una riunione con la squadra.' },
  { q: 'Tell me about a technical problem you solved recently.', it: 'Raccontami un problema tecnico che hai risolto di recente.', tip: 'cosa si era rotto, cosa hai fatto, com\'è finita.',
    keys: [['problem', 'fault', 'issue', 'failure'], ['found', 'checked', 'replaced', 'fixed', 'repaired', 'solved'], ['cable', 'radio', 'antenna', 'network', 'equipment', 'system'], ['now', 'works', 'working', 'finally']], need: 2,
    example: 'Last week there was a fault on the radio network. We checked the antenna and replaced a cable. Now it works fine.', exIt: "La settimana scorsa c'era un guasto sulla rete radio. Abbiamo controllato l'antenna e sostituito un cavo. Ora funziona bene." },
  { q: 'How would you explain a delay to a client?', it: 'Come spiegheresti un ritardo a un cliente?', tip: 'scusa, motivo, nuova data.',
    keys: [['sorry', 'apologise', 'apologize', 'unfortunately'], ['because', 'due to', 'reason'], ['new date', 'next week', 'by', 'deadline', 'soon'], ['update', 'keep you', 'let you know', 'inform']], need: 2,
    example: "I'm sorry, but the delivery is delayed because of a problem with the supplier. We expect to finish by next Friday.", exIt: 'Mi dispiace, ma la consegna è in ritardo per un problema con il fornitore. Contiamo di finire entro venerdì prossimo.' },
  { q: 'What do you like most about your job?', it: 'Cosa ti piace di più del tuo lavoro?', tip: 'una cosa che ti piace e perché.',
    keys: [['i like', 'i love', 'i enjoy', 'favourite', 'favorite'], ['because', 'since'], ['team', 'colleagues', 'people'], ['problems', 'technology', 'challenge', 'learn', 'different']], need: 2,
    example: 'I like solving problems, because every day is different and I always learn something new.', exIt: 'Mi piace risolvere problemi, perché ogni giorno è diverso e imparo sempre qualcosa di nuovo.' },
  { q: 'Where did you go on your last holiday?', it: "Dove sei andato nell'ultima vacanza?", tip: 'dove, con chi, cosa hai fatto.',
    keys: [['went', 'visited', 'travelled', 'traveled', 'was in'], ['with', 'family', 'friends', 'wife', 'husband', 'alone'], ['beach', 'mountains', 'city', 'museum', 'sea', 'lake'], ['it was', 'beautiful', 'great', 'amazing', 'nice']], need: 2,
    example: 'Last summer I went to Portugal with my family. We visited Lisbon and spent a few days at the beach.', exIt: "L'estate scorsa sono andato in Portogallo con la mia famiglia. Abbiamo visitato Lisbona e passato qualche giorno al mare." },
  { q: 'What do you usually pack for a short trip?', it: 'Cosa metti di solito in valigia per un viaggio breve?', tip: 'tre o quattro cose.',
    keys: [['pack', 'take', 'bring'], ['clothes', 'shirt', 'shoes', 'jacket', 'charger', 'phone', 'laptop', 'passport', 'toothbrush'], ['usually', 'always', 'never'], ['bag', 'suitcase', 'backpack']], need: 2,
    example: 'I usually take a small backpack with some clothes, my phone charger and my passport.', exIt: 'Di solito prendo uno zaino piccolo con qualche vestito, il caricatore del telefono e il passaporto.' },
  { q: 'Your flight is cancelled. What do you say at the desk?', it: 'Il tuo volo è cancellato. Cosa dici al banco?', tip: 'cosa è successo, cosa chiedi.',
    keys: [['flight', 'cancelled', 'canceled'], ['next flight', 'another flight', 'rebook', 'alternative', 'other flight'], ['hotel', 'refund', 'compensation', 'voucher'], ['could', 'can you', 'please', "i'd like"]], need: 2,
    example: 'Hi, my flight to London was cancelled. Could you put me on the next flight, please?', exIt: 'Salve, il mio volo per Londra è stato cancellato. Potrebbe mettermi sul prossimo volo, per favore?' },
  { q: 'How do you get to the city centre from your hotel?', it: "Come arrivi in centro dal tuo hotel?", tip: 'mezzo, tempo, biglietto.',
    keys: [['bus', 'train', 'metro', 'underground', 'taxi', 'walk', 'on foot', 'tram'], ['minutes', 'hour'], ['ticket', 'stop', 'station'], ['take', 'get', 'go']], need: 2,
    example: 'I take the bus from the stop in front of the hotel. It takes about twenty minutes.', exIt: "Prendo l'autobus alla fermata davanti all'hotel. Ci vogliono circa venti minuti." },
  { q: 'Order a meal at a restaurant.', it: 'Ordina un pasto al ristorante.', tip: 'cosa vuoi mangiare e bere, con cortesia.',
    keys: [["i'd like", 'i would like', 'can i have', 'could i have', "i'll have"], ['pizza', 'pasta', 'fish', 'chicken', 'steak', 'salad', 'soup', 'burger'], ['water', 'wine', 'beer', 'juice', 'coffee'], ['please', 'thank you', 'thanks']], need: 2,
    example: "I'd like the grilled fish with a salad, and a glass of water, please.", exIt: "Vorrei il pesce alla griglia con un'insalata e un bicchiere d'acqua, per favore." },
  { q: 'What is the best place you have ever visited, and why?', it: 'Qual è il posto più bello che hai visitato, e perché?', tip: 'il posto e il motivo.',
    keys: [['best', 'favourite', 'favorite', 'most beautiful'], ['because', 'since'], ['visited', 'been', 'went', 'saw'], ['people', 'food', 'view', 'landscape', 'history', 'sea', 'mountains']], need: 2,
    example: "The best place I've ever visited is Scotland, because the landscape is amazing and the people are very friendly.", exIt: 'Il posto più bello che ho visitato è la Scozia, perché il paesaggio è stupendo e le persone sono molto gentili.' },
  { q: 'How do you use artificial intelligence in your life?', it: "Come usi l'intelligenza artificiale nella tua vita?", tip: 'per cosa la usi e cosa ne pensi.',
    keys: [['use', 'using', 'ask'], ['ai', 'chatbot', 'assistant', 'claude', 'chatgpt'], ['write', 'emails', 'translate', 'learn', 'code', 'ideas', 'questions', 'summarise', 'summarize'], ['useful', 'helps', 'help', 'save time', 'faster']], need: 2,
    example: 'I use AI to write emails and to learn new things. It helps me save a lot of time.', exIt: "Uso l'AI per scrivere email e imparare cose nuove. Mi aiuta a risparmiare molto tempo." },
  { q: 'Which sport do you like, and why?', it: 'Che sport ti piace, e perché?', tip: 'lo sport, se lo pratichi o lo guardi, perché.',
    keys: [['football', 'soccer', 'padel', 'tennis', 'cycling', 'running', 'swimming', 'basketball', 'gym'], ['play', 'watch', 'practise', 'practice', 'go'], ['because', 'since'], ['fun', 'healthy', 'fit', 'friends', 'relax', 'exciting']], need: 2,
    example: 'I like padel because I can play with my friends and it keeps me fit.', exIt: 'Mi piace il padel perché posso giocare con gli amici e mi tiene in forma.' },
  { q: 'Describe your smart home, or the one you would like to have.', it: 'Descrivi la tua casa smart, o quella che vorresti.', tip: 'luci, sensori, cosa automatizzi.',
    keys: [['lights', 'light', 'bulbs', 'thermostat', 'heating', 'sensor', 'sensors', 'camera', 'lock', 'plugs'], ['app', 'phone', 'voice', 'assistant', 'automation', 'automatically'], ['turn on', 'turn off', 'switch', 'control', 'open', 'close'], ['save', 'energy', 'comfortable', 'safe', 'security']], need: 2,
    example: 'I control the lights and the heating from my phone, and a sensor turns on the lights when I come home.', exIt: 'Comando luci e riscaldamento dal telefono, e un sensore accende le luci quando torno a casa.' },
  { q: 'What new skill would you like to learn this year?', it: "Che nuova abilità vorresti imparare quest'anno?", tip: 'cosa e perché.',
    keys: [["i'd like", 'i would like', 'i want', 'i hope', "i'm going to"], ['learn', 'study', 'improve', 'get better'], ['because', 'so that', 'for my'], ['english', 'programming', 'coding', 'guitar', 'cooking', 'ai', 'photography', 'language']], need: 2,
    example: "I'd like to improve my English, because I want to speak confidently in meetings.", exIt: 'Vorrei migliorare il mio inglese, perché voglio parlare con sicurezza nelle riunioni.' },
  { q: 'What are the pros and cons of working from home?', it: 'Quali sono i pro e i contro del lavoro da casa?', tip: 'un vantaggio e uno svantaggio.',
    keys: [['advantage', 'good thing', 'pro', 'better', 'save time', 'no traffic', 'flexible'], ['disadvantage', 'bad thing', 'con', 'but', 'however', 'on the other hand'], ['colleagues', 'team', 'alone', 'lonely', 'distractions'], ['home', 'office']], need: 2,
    example: "The good thing is that I save time, but on the other hand I miss my colleagues.", exIt: "Il lato positivo è che risparmio tempo, ma d'altra parte mi mancano i colleghi." },
  { q: 'What did you do last weekend?', it: 'Cosa hai fatto lo scorso fine settimana?', tip: 'due o tre cose al passato.',
    keys: [['went', 'did', 'played', 'watched', 'visited', 'stayed', 'had', 'cooked', 'saw', 'met'], ['saturday', 'sunday', 'weekend', 'morning', 'evening'], ['with', 'family', 'friends'], ['relaxed', 'fun', 'nice', 'great', 'tired']], need: 2,
    example: 'On Saturday I played padel with my friends, and on Sunday I stayed at home with my family.', exIt: 'Sabato ho giocato a padel con gli amici e domenica sono rimasto a casa con la famiglia.' },
  { q: 'How are you planning to reach your English goal?', it: 'Come pensi di raggiungere il tuo obiettivo di inglese?', tip: 'cosa farai e quanto spesso.',
    keys: [["i'm going to", 'i will', "i'll", 'i plan', 'i want'], ['every day', 'each day', 'minutes', 'week', 'regularly'], ['practise', 'practice', 'study', 'listen', 'speak', 'read', 'watch'], ['app', 'podcasts', 'series', 'films', 'movies', 'books', 'colleagues']], need: 2,
    example: "I'm going to practise every day for twenty minutes, and listen to podcasts in the car.", exIt: 'Farò pratica ogni giorno per venti minuti e ascolterò podcast in macchina.' },
];

// ---------- Ascolto in auto: inglese, pausa, italiano, pausa, di nuovo inglese ----------
const CAR_SOURCES = {
  review: ['🔁 Le frasi da ripassare', () => Object.values(S.review).map(r => ({ en: r.en, it: r.it }))],
  Lavoro: ['💼 Frasi di lavoro', () => PHRASES.filter(p => p.c === 'Lavoro')],
  Viaggi: ['✈️ Frasi di viaggio', () => PHRASES.filter(p => p.c === 'Viaggi')],
  Imparare: ['🎓 Frasi per imparare', () => PHRASES.filter(p => p.c === 'Imparare')],
  words: ['📚 Le parole che hai visto', () => WORD_LIST.filter(w => S.words[w.en]).map(w => ({ en: w.en, it: w.it }))],
};
let carSrc = 'Lavoro', carList = [], carIdx = 0;

// Legge un testo e aspetta che finisca. Si ferma se l'ascolto è stato messo in pausa.
function say(text, lang, token) {
  return new Promise(done => {
    if (car !== token) return done();
    const u = utter = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = lang === 'it-IT' ? 1 : LEVELS[S.level].rate;
    u.onend = u.onerror = done;
    speechSynthesis.speak(u);
  });
}
const pause = ms => new Promise(r => setTimeout(r, ms));

async function carLoop(token) {
  while (car === token) {
    const p = carList[carIdx % carList.length];
    document.getElementById('car-en').textContent = p.en;
    document.getElementById('car-it').textContent = p.it;
    document.getElementById('car-n').textContent = `${carIdx % carList.length + 1} di ${carList.length}`;
    await say(p.en, 'en-US', token); await pause(1500);
    await say(p.it, 'it-IT', token); await pause(1500);
    await say(p.en, 'en-US', token); await pause(2500);
    if (car !== token) return;
    carIdx++;
    if (carIdx % 10 === 0) { studied(); save(); } // conta come studio
  }
}

function carScreen() {
  active = false;
  render(`<div class="top"><button id="exit" aria-label="Indietro">✕</button><h1 style="margin:0">🚗 Ascolto in auto</h1></div>
    <p class="hint">Senti la frase in inglese, poi in italiano, poi di nuovo in inglese. Ripetila ad alta voce nelle pause.
      Tieni lo schermo acceso: se il telefono si blocca, l'ascolto si ferma.</p>
    <label class="setting">Cosa ascolti
      <select id="car-src">${Object.entries(CAR_SOURCES).map(([k, [t]]) => `<option value="${k}"${k === carSrc ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    <div class="hero" style="display:block;text-align:center"><p class="hint" id="car-n"></p>
      <p class="it-big" id="car-en">Premi ▶️ per iniziare</p><p class="hint" id="car-it"></p></div>
    <div class="row"><button id="car-play" class="main">▶️ Avvia</button><button id="car-next">⏭️ Prossima</button></div>`);
  on('exit', () => training());
  const btn = document.getElementById('car-play');
  const stop = () => { car = null; active = false; speechSynthesis.cancel(); btn.textContent = '▶️ Avvia'; };
  carList = [];
  const go = () => {
    if (!carList.length) carList = shuffle(CAR_SOURCES[carSrc][1]());
    if (!carList.length) { document.getElementById('car-en').textContent = 'Qui non ci sono ancora frasi: scegline un altro.'; return; }
    speechSynthesis.cancel();
    car = {}; active = true; btn.textContent = '⏸️ Pausa';
    carLoop(car);
  };
  document.getElementById('car-src').onchange = e => { carSrc = e.target.value; carIdx = 0; carList = []; if (car) go(); };
  btn.onclick = () => car ? stop() : go();
  on('car-next', () => { carIdx++; if (car) go(); });
}
