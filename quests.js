// Built-in quest packs — the game is fully playable without an API key.
// Question types: "mc" (choices + answer index) and "text" (answers = accepted strings, lowercase).
// `whyWrong` (mc only): one misconception note per choice, "" for the correct one. Powers the
// offline Misconception Coach; when AI is on it shows instantly while Claude's diagnosis loads.
const BUILTIN_QUESTS = [
  {
    id: "solar-system",
    title: "Guardians of the Solar System",
    emoji: "🪐",
    tagline: "Defend the planets from Cosmo the Void Dragon — one fact at a time.",
    bossName: "Cosmo the Void Dragon",
    bossEmoji: "🐉",
    levels: [
      {
        name: "Level 1 · Rookie Stargazer",
        questions: [
          { type: "mc", q: "Which planet is closest to the Sun?", choices: ["Venus", "Mercury", "Mars", "Earth"], answer: 1, answers: [], whyWrong: ["Venus is second from the Sun and the hottest — but hottest isn't closest.", "", "Mars is the fourth planet, well outside Earth's orbit.", "Earth is third; two planets orbit closer to the Sun."], hint: "It's also the smallest planet.", explain: "Mercury orbits just 58 million km from the Sun and zips around it in only 88 days." },
          { type: "mc", q: "Which is the largest planet in the solar system?", choices: ["Saturn", "Neptune", "Jupiter", "Earth"], answer: 2, answers: [], whyWrong: ["Saturn is second-largest — huge, but Jupiter is bigger.", "Neptune is large but far smaller than the gas giant Jupiter.", "", "Earth is tiny next to the gas giants — over 1,300 fit inside Jupiter."], hint: "Over 1,300 Earths could fit inside it.", explain: "Jupiter is so massive that all the other planets combined would fit inside it twice." },
          { type: "text", q: "Which planet is known as the Red Planet?", choices: [], answer: 0, answers: ["mars"], hint: "Named after the Roman god of war.", explain: "Mars looks red because its surface is covered in iron oxide — literally rust." },
          { type: "mc", q: "What force keeps the planets in orbit around the Sun?", choices: ["Magnetism", "Gravity", "Friction", "Radiation"], answer: 1, answers: [], whyWrong: ["Magnetism acts on charged particles, not on holding whole planets in orbit.", "", "There's no friction in the vacuum of space to sustain an orbit.", "Radiation pushes outward; it doesn't bind planets to the Sun."], hint: "The same thing that keeps your feet on the ground.", explain: "The Sun holds 99.8% of the solar system's mass, and its gravity keeps everything circling it." },
        ],
      },
      {
        name: "Level 2 · Orbit Explorer",
        questions: [
          { type: "mc", q: "Which planet has the most spectacular ring system?", choices: ["Jupiter", "Uranus", "Saturn", "Neptune"], answer: 2, answers: [], whyWrong: ["Jupiter has faint, dark rings — nothing like Saturn's bright ones.", "Uranus has thin, dark rings that are very hard to see.", "", "Neptune's rings are faint and clumpy, not spectacular."], hint: "You can see its rings with a backyard telescope.", explain: "Saturn's rings are made of billions of chunks of ice and rock, some as small as dust grains." },
          { type: "text", q: "What is the name of Earth's only natural satellite?", choices: [], answer: 0, answers: ["moon", "the moon", "luna"], hint: "You can see it most nights.", explain: "The Moon formed about 4.5 billion years ago, likely from debris after a giant impact with Earth." },
          { type: "mc", q: "Which planet rotates on its side, rolling around the Sun like a ball?", choices: ["Uranus", "Venus", "Mercury", "Neptune"], answer: 0, answers: [], whyWrong: ["", "Venus spins backwards, but upright — not tipped on its side.", "Mercury rotates slowly, but on a fairly upright axis.", "Neptune's tilt is normal, close to Earth's."], hint: "Its axis is tilted about 98 degrees.", explain: "Uranus was probably knocked sideways by a massive collision early in its history." },
          { type: "mc", q: "Why is Venus the hottest planet, even though Mercury is closer to the Sun?", choices: ["It has active volcanoes", "Its thick CO₂ atmosphere traps heat", "It spins very fast", "It has no moons"], answer: 1, answers: [], whyWrong: ["Volcanoes aren't what keep Venus's whole surface at 465°C.", "", "Venus actually spins very slowly — its day is longer than its year.", "Having no moons has nothing to do with a planet's temperature."], hint: "Think greenhouse effect — on maximum overdrive.", explain: "Venus's runaway greenhouse effect keeps its surface at about 465°C — hot enough to melt lead." },
        ],
      },
      {
        name: "Level 3 · Deep Space Voyager",
        questions: [
          { type: "mc", q: "The asteroid belt lies between which two planets?", choices: ["Earth and Mars", "Mars and Jupiter", "Jupiter and Saturn", "Venus and Earth"], answer: 1, answers: [], whyWrong: ["The belt sits one planet farther out — just past Mars.", "", "That's beyond the belt; it lies inside Jupiter's orbit, not outside it.", "These are inner planets, well inside the belt."], hint: "Between the last rocky planet and the first gas giant.", explain: "Jupiter's gravity prevented the asteroid belt's material from ever forming a planet." },
          { type: "text", q: "Which dwarf planet was famously reclassified from planet status in 2006?", choices: [], answer: 0, answers: ["pluto"], hint: "It shares a name with a cartoon dog.", explain: "Pluto was reclassified because it hasn't 'cleared its orbital neighborhood' of other objects." },
          { type: "mc", q: "What is one Astronomical Unit (AU)?", choices: ["The Earth–Moon distance", "The average Earth–Sun distance", "The Sun's diameter", "One light-year"], answer: 1, answers: [], whyWrong: ["The Earth–Moon distance is far smaller — about 384,000 km.", "", "The Sun's diameter (~1.4 million km) isn't how an AU is defined.", "A light-year is vastly larger — how far light travels in a year."], hint: "About 150 million kilometers.", explain: "Astronomers use AU to measure solar-system distances — Neptune orbits at about 30 AU." },
          { type: "mc", q: "What is Jupiter's Great Red Spot?", choices: ["A giant volcano", "A frozen ocean", "A giant storm", "An impact crater"], answer: 2, answers: [], whyWrong: ["Jupiter is a gas giant with no solid surface for volcanoes.", "It's far too hot and gaseous to hold a frozen ocean.", "", "Jupiter has no surface to crater — the Spot is purely atmospheric."], hint: "It's been raging for at least 190 years.", explain: "The Great Red Spot is a storm bigger than Earth, with winds over 400 km/h." },
        ],
      },
    ],
    boss: {
      questions: [
        { type: "mc", q: "Which planet has the fastest winds in the solar system — up to 2,100 km/h?", choices: ["Jupiter", "Saturn", "Neptune", "Mars"], answer: 2, answers: [], whyWrong: ["Jupiter's winds are fierce but slower than Neptune's supersonic gales.", "Saturn is windy, yet Neptune holds the record.", "", "Mars has a thin atmosphere and comparatively gentle winds."], hint: "It's the farthest planet from the Sun.", explain: "Neptune's supersonic winds are a mystery — it receives very little energy from the distant Sun." },
        { type: "text", q: "Which planet completes an orbit of the Sun in just 88 Earth days?", choices: [], answer: 0, answers: ["mercury"], hint: "Shortest year in the solar system.", explain: "Mercury races around the Sun at 47 km per second — the fastest orbital speed of any planet." },
        { type: "mc", q: "Roughly how old is the solar system?", choices: ["4.6 million years", "4.6 billion years", "13.8 billion years", "100 million years"], answer: 1, answers: [], whyWrong: ["Off by a factor of a thousand — it's billions, not millions, of years.", "", "13.8 billion years is the age of the whole universe, not the solar system.", "The solar system is far older than 100 million years."], hint: "13.8 billion is the age of the universe itself.", explain: "The solar system condensed from a cloud of gas and dust about 4.6 billion years ago." },
        { type: "mc", q: "What is the Kuiper Belt?", choices: ["A ring of icy bodies beyond Neptune", "Jupiter's group of moons", "The Sun's outer atmosphere", "Another name for the asteroid belt"], answer: 0, answers: [], whyWrong: ["", "Jupiter's moons orbit close to the planet, not beyond Neptune.", "The Sun's outer atmosphere is the corona — a different thing entirely.", "The asteroid belt is inside Jupiter's orbit; the Kuiper Belt is far beyond Neptune."], hint: "Pluto lives there.", explain: "The Kuiper Belt holds trillions of icy objects — leftovers from the solar system's formation." },
        { type: "mc", q: "Which spacecraft was the first to leave the solar system and enter interstellar space?", choices: ["Apollo 11", "Voyager 1", "Hubble", "Curiosity"], answer: 1, answers: [], whyWrong: ["Apollo 11 went to the Moon, not out of the solar system.", "", "Hubble is a telescope orbiting Earth.", "Curiosity is a rover on the surface of Mars."], hint: "Launched in 1977, it carries a golden record.", explain: "Voyager 1 crossed into interstellar space in 2012 and is now over 24 billion km from Earth." },
      ],
    },
  },
  {
    id: "javascript",
    title: "The Code Warrior's Gauntlet",
    emoji: "⚔️",
    tagline: "Battle through JavaScript fundamentals and slay the Null Pointer Wraith.",
    bossName: "The Null Pointer Wraith",
    bossEmoji: "👾",
    levels: [
      {
        name: "Level 1 · Syntax Squire",
        questions: [
          { type: "mc", q: "Which keyword declares a block-scoped variable that CAN be reassigned?", choices: ["var", "let", "const", "def"], answer: 1, answers: [], whyWrong: ["`var` is function-scoped, not block-scoped.", "", "`const` is block-scoped but CANNOT be reassigned.", "`def` isn't a JavaScript keyword at all."], hint: "It's not the one that means 'constant'.", explain: "`let` is block-scoped and reassignable; `const` is block-scoped but can't be reassigned." },
          { type: "mc", q: "What does `typeof \"hello\"` return?", choices: ["'text'", "'string'", "'char'", "'String'"], answer: 1, answers: [], whyWrong: ["typeof never returns 'text'.", "", "JavaScript has no separate 'char' type.", "typeof returns lowercase 'string', not capitalized 'String'."], hint: "typeof always returns lowercase names.", explain: "JavaScript's typeof returns lowercase primitive names: 'string', 'number', 'boolean', etc." },
          { type: "text", q: "What three-character operator checks strict equality (value AND type)?", choices: [], answer: 0, answers: ["===", "triple equals"], hint: "One more than ==.", explain: "`===` doesn't coerce types, so `1 === '1'` is false while `1 == '1'` is true." },
          { type: "mc", q: "Which of these is NOT a JavaScript primitive type?", choices: ["number", "boolean", "object", "string"], answer: 2, answers: [], whyWrong: ["`number` is a primitive.", "`boolean` is a primitive.", "", "`string` is a primitive."], hint: "Primitives are immutable single values.", explain: "Objects are reference types; the primitives are string, number, boolean, null, undefined, symbol, and bigint." },
        ],
      },
      {
        name: "Level 2 · Function Fighter",
        questions: [
          { type: "mc", q: "What does `[1, 2, 3].map(x => x * 2)` return?", choices: ["[1, 2, 3]", "[2, 4, 6]", "6", "[1, 4, 9]"], answer: 1, answers: [], whyWrong: ["map returns a new transformed array, not the original unchanged.", "", "map returns an array, not a single summed number.", "That would be squaring (x*x), not doubling (x*2)."], hint: "map transforms every element.", explain: "`map` builds a new array by applying the function to each element — it never mutates the original." },
          { type: "text", q: "Which keyword sends a value back out of a function?", choices: [], answer: 0, answers: ["return"], hint: "Without it, a function gives you `undefined`.", explain: "`return` ends function execution and hands the value to the caller." },
          { type: "mc", q: "What is a closure?", choices: ["A function bundled with its outer scope's variables", "A loop that never ends", "A class with private fields", "A promise that resolved"], answer: 0, answers: [], whyWrong: ["", "That's an infinite loop, unrelated to closures.", "That's encapsulation in classes, a different idea.", "That's a fulfilled promise, not a closure."], hint: "Functions 'remember' where they were born.", explain: "A closure lets an inner function keep access to its outer function's variables even after the outer function returns." },
          { type: "mc", q: "What does `console.log(0.1 + 0.2 === 0.3)` print?", choices: ["true", "false", "NaN", "SyntaxError"], answer: 1, answers: [], whyWrong: ["Floating-point rounding makes 0.1 + 0.2 slightly more than 0.3.", "", "The expression is valid and returns a boolean, not NaN.", "It's valid syntax — it just evaluates to false."], hint: "Floating-point math has surprises.", explain: "0.1 + 0.2 equals 0.30000000000000004 in binary floating point — a classic JS gotcha." },
        ],
      },
      {
        name: "Level 3 · Async Assassin",
        questions: [
          { type: "mc", q: "A Promise that completed successfully is in which state?", choices: ["pending", "rejected", "fulfilled", "cancelled"], answer: 2, answers: [], whyWrong: ["'pending' means it hasn't settled yet.", "'rejected' means it failed — the opposite of success.", "", "'cancelled' isn't a Promise state at all."], hint: "The opposite of rejected.", explain: "Promises are pending, then settle to either fulfilled (success) or rejected (failure)." },
          { type: "mc", q: "What does `await` do inside an async function?", choices: ["Blocks the entire browser", "Pauses that function until the promise settles", "Converts a value to a promise", "Retries a failed request"], answer: 1, answers: [], whyWrong: ["await pauses only its own async function; the main thread keeps running.", "", "That's what Promise.resolve does, not await.", "await doesn't retry anything on its own."], hint: "Only that one function waits — everything else keeps running.", explain: "`await` suspends the async function without blocking the main thread — other code keeps running." },
          { type: "text", q: "Which array method adds an element to the END of an array?", choices: [], answer: 0, answers: ["push", ".push", "push()"], hint: "Its opposite is pop.", explain: "`push` appends and returns the new length; `pop` removes and returns the last element." },
          { type: "mc", q: "What does `JSON.parse('{\"a\":1}').a` evaluate to?", choices: ["'1'", "1", "undefined", "It throws"], answer: 1, answers: [], whyWrong: ["JSON parses the number 1, not the string '1'.", "", "The key 'a' exists, so it isn't undefined.", "The JSON is valid, so parse doesn't throw."], hint: "JSON numbers become real numbers.", explain: "JSON.parse converts the JSON string into a live object, so `.a` is the number 1." },
        ],
      },
    ],
    boss: {
      questions: [
        { type: "mc", q: "What does `typeof null` return?", choices: ["'null'", "'object'", "'undefined'", "'NaN'"], answer: 1, answers: [], whyWrong: ["Intuitive, but typeof null is NOT 'null' — it's a historical quirk.", "", "null is not undefined; typeof undefined is 'undefined'.", "typeof never returns 'NaN'."], hint: "It's a famous 30-year-old bug.", explain: "`typeof null` returning 'object' is a bug from JavaScript's first version, kept for compatibility." },
        { type: "mc", q: "Which runs first: a `Promise.resolve().then(...)` callback or `setTimeout(..., 0)`?", choices: ["setTimeout", "The promise callback", "They run simultaneously", "It's random"], answer: 1, answers: [], whyWrong: ["Timers (macrotasks) run AFTER the microtask queue drains.", "", "The event loop is deterministic, not simultaneous.", "It's never random — microtasks always win over timers."], hint: "Microtasks beat macrotasks.", explain: "The event loop drains the microtask queue (promises) before macrotasks (timers) — every time." },
        { type: "text", q: "What three-character operator spreads an array into individual elements?", choices: [], answer: 0, answers: ["...", "spread", "spread operator"], hint: "Dot dot dot.", explain: "The spread operator `...` expands iterables: `Math.max(...[1, 2, 3])` becomes `Math.max(1, 2, 3)`." },
        { type: "mc", q: "After `let a = [1,2]; let b = a; b.push(3);` — what is `a`?", choices: ["[1, 2]", "[1, 2, 3]", "[3]", "undefined"], answer: 1, answers: [], whyWrong: ["Arrays are shared by reference, so a changed too.", "", "push adds to the existing array; it doesn't replace it.", "a still points to a valid array."], hint: "Arrays are copied by reference, not value.", explain: "`b` and `a` point to the same array in memory, so mutating one mutates 'both'." },
        { type: "mc", q: "What does `NaN === NaN` evaluate to?", choices: ["true", "false", "NaN", "TypeError"], answer: 1, answers: [], whyWrong: ["NaN is the one value not equal to itself.", "", "=== returns a boolean, not NaN.", "It's valid — no error thrown, just false."], hint: "NaN is the only value not equal to itself.", explain: "By the floating-point spec, NaN never equals anything — use `Number.isNaN()` to test for it." },
      ],
    },
  },
  {
    id: "ancient-rome",
    title: "Legends of Ancient Rome",
    emoji: "🏛️",
    tagline: "March through history and defeat Emperor Chronos, devourer of forgotten facts.",
    bossName: "Emperor Chronos",
    bossEmoji: "⏳",
    levels: [
      {
        name: "Level 1 · Plebeian",
        questions: [
          { type: "mc", q: "Which river runs through the city of Rome?", choices: ["The Nile", "The Tiber", "The Danube", "The Po"], answer: 1, answers: [], whyWrong: ["The Nile runs through Egypt, not Italy.", "", "The Danube is in central and eastern Europe.", "The Po is in northern Italy, nowhere near Rome."], hint: "Legend says twin babies were abandoned on its banks.", explain: "Rome was founded on seven hills beside the Tiber, a natural crossroads for trade." },
          { type: "text", q: "According to legend, Rome was founded by Romulus and his twin brother, ___?", choices: [], answer: 0, answers: ["remus"], hint: "The twins were raised by a she-wolf.", explain: "In the myth, Romulus killed Remus in a quarrel and named the city after himself in 753 BC." },
          { type: "mc", q: "Roman soldiers were organized into large units of about 5,000 men called what?", choices: ["Phalanxes", "Legions", "Battalions", "Cohorts"], answer: 1, answers: [], whyWrong: ["The phalanx was a Greek formation, not a Roman unit.", "", "'Battalion' is a modern military term, not Roman.", "A cohort was a subdivision of a legion (~480 men), not the full 5,000."], hint: "The word survives in 'Foreign ___'.", explain: "A legion of ~5,000 was divided into cohorts and centuries, led by centurions." },
          { type: "mc", q: "What language did the ancient Romans speak?", choices: ["Greek", "Italian", "Latin", "Etruscan"], answer: 2, answers: [], whyWrong: ["Greek was widely known, but it wasn't Rome's own language.", "Italian evolved from Latin much later, in the Middle Ages.", "", "The Etruscans predated Rome; Romans spoke Latin."], hint: "It's the ancestor of French, Spanish, and Italian.", explain: "Latin evolved into the Romance languages and still dominates law, medicine, and science vocabulary." },
        ],
      },
      {
        name: "Level 2 · Centurion",
        questions: [
          { type: "mc", q: "Who famously crossed the Rubicon river with his army in 49 BC?", choices: ["Augustus", "Julius Caesar", "Nero", "Pompey"], answer: 1, answers: [], whyWrong: ["Augustus was Caesar's heir, prominent later.", "", "Nero ruled a full century after the Rubicon crossing.", "Pompey was Caesar's rival — he fled from Caesar, not across it."], hint: "'The die is cast.'", explain: "Crossing the Rubicon under arms was treason — Caesar's gamble started a civil war he won." },
          { type: "mc", q: "The Colosseum was mainly used for what?", choices: ["Senate meetings", "Chariot racing", "Gladiator contests", "Religious ceremonies"], answer: 2, answers: [], whyWrong: ["The Senate met in the Curia, not the Colosseum.", "Chariot races were held at the Circus Maximus.", "", "It was built for spectacle and combat, not worship."], hint: "Thumbs up or thumbs down.", explain: "The Colosseum held ~50,000 spectators and could even be flooded for mock naval battles." },
          { type: "text", q: "Who was the first Roman emperor?", choices: [], answer: 0, answers: ["augustus", "octavian", "augustus caesar", "caesar augustus"], hint: "A month is named after him.", explain: "Octavian took the title Augustus in 27 BC, ending the Republic and starting the Empire." },
          { type: "mc", q: "During the Republic, Rome was largely governed by which body?", choices: ["The Senate", "The Pharaohs", "The Oracle", "The Assembly of Gods"], answer: 0, answers: [], whyWrong: ["", "Pharaohs ruled Egypt, not Rome.", "Oracles were Greek religious figures, not a government.", "That's mythology, not a real governing body."], hint: "SPQR — the Senate and People of Rome.", explain: "The Senate of wealthy patricians steered Rome for centuries; 'senate' comes from senex, 'old man'." },
        ],
      },
      {
        name: "Level 3 · Senator",
        questions: [
          { type: "mc", q: "Which enemy general famously crossed the Alps with war elephants?", choices: ["Attila", "Hannibal", "Alexander", "Vercingetorix"], answer: 1, answers: [], whyWrong: ["Attila the Hun came centuries later and didn't use elephants.", "", "Alexander the Great campaigned in the East, not across the Alps.", "Vercingetorix was a Gallic chief who fought Caesar in Gaul."], hint: "He fought for Carthage.", explain: "Hannibal's alpine crossing in 218 BC stunned Rome — he ravaged Italy for 15 years." },
          { type: "mc", q: "What was the Pax Romana?", choices: ["A gladiator tournament", "A 200-year era of peace and stability", "A Roman tax", "A peace treaty with Egypt"], answer: 1, answers: [], whyWrong: ["'Pax' means peace, not a tournament.", "", "It wasn't a tax — it was an era of stability.", "It was empire-wide peace, not a single treaty."], hint: "Pax means peace.", explain: "From Augustus (27 BC) to about AD 180, the empire enjoyed unprecedented stability and trade." },
          { type: "text", q: "Which volcano erupted in AD 79 and buried the city of Pompeii?", choices: [], answer: 0, answers: ["vesuvius", "mount vesuvius", "mt vesuvius", "mt. vesuvius"], hint: "It looms over the Bay of Naples.", explain: "Vesuvius buried Pompeii in ash, preserving a snapshot of Roman daily life for archaeologists." },
          { type: "mc", q: "Which Roman building still stands with the world's largest unreinforced concrete dome?", choices: ["The Forum", "Circus Maximus", "The Pantheon", "Hadrian's Wall"], answer: 2, answers: [], whyWrong: ["The Forum was an open public square, not a domed building.", "The Circus Maximus was an open-air chariot racetrack.", "", "Hadrian's Wall was a defensive wall in Britain, not a dome."], hint: "Its name means 'all the gods'.", explain: "The Pantheon's 43-meter dome, finished around AD 126, has never been surpassed in unreinforced concrete." },
        ],
      },
    ],
    boss: {
      questions: [
        { type: "mc", q: "In what year did the Western Roman Empire fall?", choices: ["44 BC", "AD 476", "AD 1453", "AD 800"], answer: 1, answers: [], whyWrong: ["44 BC is when Caesar died — the Empire hadn't even begun.", "", "AD 1453 is when the EASTERN (Byzantine) Empire fell.", "AD 800 is when Charlemagne was crowned, after Rome's fall."], hint: "The last emperor was a teenager named Romulus Augustulus.", explain: "In AD 476 the Germanic leader Odoacer deposed the last western emperor — the East lived on for another millennium." },
        { type: "mc", q: "Who was assassinated on the Ides of March, 44 BC?", choices: ["Augustus", "Julius Caesar", "Mark Antony", "Cicero"], answer: 1, answers: [], whyWrong: ["Augustus lived on to become the first emperor.", "", "Mark Antony was an ally who survived the assassination.", "Cicero was killed later, in 43 BC — not on the Ides."], hint: "'Et tu, Brute?'", explain: "About 60 senators stabbed Caesar, fearing he would make himself king — it backfired and birthed the Empire." },
        { type: "text", q: "Who was the Roman goddess of wisdom, equivalent to the Greek Athena?", choices: [], answer: 0, answers: ["minerva"], hint: "Her sacred animal is the owl.", explain: "Minerva formed Rome's Capitoline Triad alongside Jupiter and Juno." },
        { type: "mc", q: "Which emperor legalized Christianity in the Roman Empire?", choices: ["Nero", "Constantine", "Caligula", "Trajan"], answer: 1, answers: [], whyWrong: ["Nero persecuted Christians — the opposite.", "", "Caligula ruled long before Christianity was tolerated.", "Trajan's era still treated Christianity as illegal."], hint: "He also founded a city on the Bosporus.", explain: "Constantine's Edict of Milan (AD 313) ended persecution; he later founded Constantinople." },
        { type: "mc", q: "The Eastern Roman Empire, which survived until 1453, is known to historians as what?", choices: ["The Holy Roman Empire", "The Byzantine Empire", "The Ottoman Empire", "The Latin Empire"], answer: 1, answers: [], whyWrong: ["The Holy Roman Empire was a later, separate realm in medieval central Europe.", "", "The Ottoman Empire is what conquered Byzantium in 1453.", "The Latin Empire was a brief crusader state, not the whole Eastern Empire."], hint: "Named after the old Greek city where its capital stood.", explain: "Byzantium became Constantinople; its Greek-speaking empire preserved Roman law and learning for 1,000 years." },
      ],
    },
  },
];
