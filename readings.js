// Letture brevi per "Imparare": tocchi una frase per sentirla e vedere la traduzione.
// text: [[inglese, italiano], ...]   questions: { q, options, answer: indice della risposta giusta }
// id: unico, non cambiarlo (serve per i progressi).
const READINGS = [
  {
    id: 'read-ai',
    icon: '🤖',
    title: 'How AI chatbots learn',
    level: 'B1',
    text: [
      ['Have you ever wondered how an AI chatbot can answer almost any question?', 'Ti sei mai chiesto come un chatbot di AI riesca a rispondere a quasi ogni domanda?'],
      ['First, the model reads a huge amount of text from books, websites and articles.', 'Prima, il modello legge un\'enorme quantità di testo da libri, siti web e articoli.'],
      ['From this text, it learns which words usually come after other words.', 'Da questo testo impara quali parole di solito vengono dopo altre parole.'],
      ['This stage is called training, and it can take several weeks on thousands of computers.', 'Questa fase si chiama addestramento e può durare diverse settimane su migliaia di computer.'],
      ['After that, people test the model and give it feedback on its answers.', 'Dopo, delle persone mettono alla prova il modello e gli danno un riscontro sulle risposte.'],
      ['This helps the chatbot become more useful and more polite.', 'Questo aiuta il chatbot a diventare più utile e più educato.'],
      ["However, a chatbot doesn't really know if something is true.", 'Però un chatbot non sa davvero se una cosa è vera.'],
      ["Sometimes it makes mistakes with great confidence, so it's always worth checking important facts.", 'A volte sbaglia con grande sicurezza, quindi vale sempre la pena controllare i fatti importanti.'],
    ],
    questions: [
      { q: 'What does the model read during training?', options: ['Only books', 'A huge amount of text from many sources', 'Only questions from users'], answer: 1 },
      { q: 'Why should you check important facts?', options: ['Because chatbots are always slow', 'Because chatbots can make confident mistakes', "Because chatbots can't read"], answer: 1 },
    ],
  },
  {
    id: 'read-padel',
    icon: '🎾',
    title: 'The rise of padel',
    level: 'B1',
    text: [
      ['Padel is one of the fastest-growing sports in Europe.', 'Il padel è uno degli sport che crescono più in fretta in Europa.'],
      ["It's a mix of tennis and squash, played in pairs on a small court with glass walls.", 'È un misto tra tennis e squash, si gioca in coppia su un campo piccolo con pareti di vetro.'],
      ['The ball can bounce off the walls, so the rallies are often long and exciting.', 'La palla può rimbalzare sulle pareti, quindi gli scambi sono spesso lunghi ed emozionanti.'],
      ["Many people love it because it's easy to learn but hard to master.", 'Molte persone lo adorano perché è facile da imparare ma difficile da padroneggiare.'],
      ['In Italy, thousands of new courts have opened in the last few years.', 'In Italia, migliaia di nuovi campi hanno aperto negli ultimi anni.'],
      ['Even some famous football players have become big fans of the game.', 'Anche alcuni calciatori famosi sono diventati grandi appassionati di questo gioco.'],
      ['If you want to try it, you only need a racket, some balls and three friends.', 'Se vuoi provarlo, ti servono solo una racchetta, qualche pallina e tre amici.'],
    ],
    questions: [
      { q: 'How many players are on the court in a normal game?', options: ['Two', 'Four', 'Six'], answer: 1 },
      { q: 'Why are the rallies often long?', options: ['The ball can bounce off the walls', 'The court is very big', 'The ball is very heavy'], answer: 0 },
    ],
  },
  {
    id: 'read-smarthome',
    icon: '🏠',
    title: 'Starting with home automation',
    level: 'B1',
    text: [
      ['Home automation sounds complicated, but you can start with just one device.', 'La domotica sembra complicata, ma puoi iniziare con un solo dispositivo.'],
      ["A smart plug is a good first step: it lets you switch things on and off from your phone.", 'Una presa intelligente è un buon primo passo: ti permette di accendere e spegnere le cose dal telefono.'],
      ['Next, many people add motion sensors to turn on the lights automatically.', 'Poi molte persone aggiungono sensori di movimento per accendere le luci in automatico.'],
      ['A smart thermostat can save energy by heating the house only when you need it.', 'Un termostato intelligente può far risparmiare energia scaldando la casa solo quando serve.'],
      ['When you have several devices, a hub helps them work together.', 'Quando hai diversi dispositivi, un hub li aiuta a funzionare insieme.'],
      ['Before you buy, check that everything is compatible with the same platform.', 'Prima di comprare, controlla che tutto sia compatibile con la stessa piattaforma.'],
      ['Also think about privacy: some devices send data to the cloud, while others work locally.', 'Pensa anche alla privacy: alcuni dispositivi mandano dati al cloud, mentre altri funzionano in locale.'],
    ],
    questions: [
      { q: 'What is a good first device?', options: ['A smart plug', 'A robot vacuum', 'A new router'], answer: 0 },
      { q: 'What should you check before buying?', options: ['The colour of the device', 'That everything is compatible with the same platform', 'That the device is heavy'], answer: 1 },
    ],
  },
];
