/**
 * Three-language lessons: English · తెలుగు · हिंदी side by side (docs/THREE-LANGUAGES.md).
 * Built by tools/pp/build.js through tools/pp/tri-lesson.js. Each word: en, te, hi, optional emoji / note.
 * Everyday, school-standard words; pronunciation in English letters is computed from the script.
 * Where Hindi needs a girl's / boy's form, the sentence avoids it or the note says so.
 */
const SRC = [
  "Cambridge English Young Learners (Pre A1 Starters, A1 Movers, A2 Flyers) thematic word lists",
  "Pearson / Mondly A1–A2 beginner themes; CEFR A1 can-do goals",
  "NCF-SE 2023: multilingual learning (R1, R2, R3) from the Foundational stage",
];
const W = (en, te, hi, emoji, note) => ({ en, te, hi, ...(emoji ? { emoji } : {}), ...(note ? { note } : {}) });
const S = (en, te, hi) => ({ en, te, hi });
const L1 = (o) => ({ grade: 1, strand: "words", sources: SRC, curriculum: "Three languages · Level 1 (words)", ...o });
const L2 = (o) => ({ grade: 3, strand: "talk", sources: SRC, curriculum: "Three languages · Level 2 (talking)", ...o });
const common = (topic) => ({
  writePrompt: `Write four ${topic} words in English, తెలుగు and हिंदी, one row each.`,
  teachBack: `Teach someone at home four ${topic} words in all three languages.`,
});

module.exports = [
  // ------------------------------------------------------------------ Level 1
  L1({
    id: "tri-01-greetings", name: "Greetings and Polite Words · నమస్కారం · नमस्ते", ...common("greeting"),
    whatIsIt: "Hello, thank you, please and sorry in English, Telugu and Hindi.",
    pattern: { rule: "When we meet someone we greet them, and we ask how they are. Learn the same sentence in all three languages.", examples: [S("How are you?", "మీరు ఎలా ఉన్నారు?", "आप कैसे हैं?"), S("I am fine.", "నేను బాగున్నాను.", "मैं ठीक हूँ।")] },
    words: [
      W("hello", "నమస్కారం", "नमस्ते", "🙏"), W("thank you", "ధన్యవాదాలు", "धन्यवाद", "😊"), W("please", "దయచేసి", "कृपया"), W("sorry", "క్షమించండి", "माफ़ कीजिए"),
      W("good morning", "శుభోదయం", "सुप्रभात", "🌅"), W("good night", "శుభరాత్రి", "शुभ रात्रि", "🌙"), W("yes", "అవును", "हाँ", "👍"), W("no", "కాదు", "नहीं", "👎"),
    ],
    sentences: [S("Good morning, Mother!", "శుభోదయం, అమ్మా!", "सुप्रभात, माँ!"), S("Thank you very much.", "చాలా ధన్యవాదాలు.", "बहुत-बहुत धन्यवाद।")],
    remember: "hello · నమస్కారం · नमस्ते; thank you · ధన్యవాదాలు · धन्यवाद; please · దయచేసి · कृपया; sorry · క్షమించండి · माफ़ कीजिए.",
  }),
  L1({
    id: "tri-02-numbers", name: "Numbers 1–10 · అంకెలు · गिनती", ...common("number"),
    whatIsIt: "Counting from one to ten in English, Telugu and Hindi.",
    pattern: { rule: "Numbers help us say how many. Count your fingers in all three languages.", examples: [S("I have two hands.", "నాకు రెండు చేతులు ఉన్నాయి.", "मेरे दो हाथ हैं।"), S("One hand has five fingers.", "ఒక చేతికి ఐదు వేళ్ళు.", "एक हाथ में पाँच उँगलियाँ हैं।")] },
    words: [
      W("one (1)", "ఒకటి", "एक"), W("two (2)", "రెండు", "दो"), W("three (3)", "మూడు", "तीन"), W("four (4)", "నాలుగు", "चार"), W("five (5)", "ఐదు", "पाँच", "🖐️"),
      W("six (6)", "ఆరు", "छह"), W("seven (7)", "ఏడు", "सात"), W("eight (8)", "ఎనిమిది", "आठ"), W("nine (9)", "తొమ్మిది", "नौ"), W("ten (10)", "పది", "दस"),
    ],
    remember: "one ఒకటి एक, two రెండు दो, three మూడు तीन … ten పది दस.",
  }),
  L1({
    id: "tri-03-colours", name: "Colours · రంగులు · रंग", ...common("colour"),
    whatIsIt: "The names of colours in English, Telugu and Hindi.",
    pattern: { rule: "Say what colour something is.", examples: [S("The leaf is green.", "ఆకు ఆకుపచ్చగా ఉంది.", "पत्ता हरा है।"), S("Milk is white.", "పాలు తెల్లగా ఉంటాయి.", "दूध सफ़ेद होता है।")] },
    words: [
      W("red", "ఎరుపు", "लाल", "🍅"), W("yellow", "పసుపు", "पीला", "🍌"), W("green", "ఆకుపచ్చ", "हरा", "🍃"), W("blue", "నీలం", "नीला", "🌊"),
      W("white", "తెలుపు", "सफ़ेद", "🥛"), W("black", "నలుపు", "काला", "🐦‍⬛"), W("orange", "నారింజ", "नारंगी", "🥕"), W("pink", "గులాబీ", "गुलाबी", "🌸"),
    ],
    remember: "red ఎరుపు लाल, yellow పసుపు पीला, green ఆకుపచ్చ हरा, blue నీలం नीला.",
  }),
  L1({
    id: "tri-04-shapes", name: "Shapes · ఆకారాలు · आकार", ...common("shape"),
    whatIsIt: "Circle, square, triangle and more shapes in three languages.",
    pattern: { rule: "Look around: everything has a shape.", examples: [S("The ball is round like a circle.", "బంతి వృత్తంలా గుండ్రంగా ఉంటుంది.", "गेंद वृत्त की तरह गोल होती है।")] },
    words: [
      W("circle", "వృత్తం", "वृत्त", "🔵"), W("square", "చతురస్రం", "वर्ग", "🟩"), W("triangle", "త్రిభుజం", "त्रिभुज", "🔺"), W("rectangle", "దీర్ఘచతురస్రం", "आयत"),
      W("star", "నక్షత్రం", "तारा", "⭐"), W("heart", "హృదయం", "दिल", "❤️"), W("line", "గీత", "रेखा"), W("dot", "చుక్క", "बिंदु"),
    ],
    remember: "circle వృత్తం वृत्त, square చతురస్రం वर्ग, triangle త్రిభుజం त्रिभुज, rectangle దీర్ఘచతురస్రం आयत.",
  }),
  L1({
    id: "tri-05-body", name: "My Body and Face · నా శరీరం · मेरा शरीर", ...common("body"),
    whatIsIt: "Parts of the body and face in English, Telugu and Hindi.",
    pattern: { rule: "Say what each part does.", examples: [S("We see with our eyes.", "మనం కళ్ళతో చూస్తాం.", "हम आँखों से देखते हैं।"), S("We hear with our ears.", "మనం చెవులతో వింటాం.", "हम कानों से सुनते हैं।")] },
    words: [
      W("head", "తల", "सिर"), W("hair", "జుట్టు", "बाल"), W("eyes", "కళ్ళు", "आँखें", "👀"), W("ears", "చెవులు", "कान", "👂"),
      W("nose", "ముక్కు", "नाक", "👃"), W("mouth", "నోరు", "मुँह", "👄"), W("hands", "చేతులు", "हाथ", "🤲"), W("legs", "కాళ్ళు", "पैर", "🦵"),
    ],
    remember: "eyes కళ్ళు आँखें, ears చెవులు कान, nose ముక్కు नाक, hands చేతులు हाथ.",
  }),
  L1({
    id: "tri-06-family", name: "Family · కుటుంబం · परिवार", ...common("family"),
    whatIsIt: "Family words in English, Telugu and Hindi.",
    pattern: { rule: "Show someone your family photo and say who is who.", examples: [S("This is my family.", "ఇది మా కుటుంబం.", "यह मेरा परिवार है।"), S("This is my mother.", "ఈమె మా అమ్మ.", "ये मेरी माँ हैं।")] },
    words: [
      W("mother", "అమ్మ", "माँ", "👩"), W("father", "నాన్న", "पिता", "👨"), W("brother", "సోదరుడు", "भाई", "👦", "Telugu also says అన్నయ్య (elder) and తమ్ముడు (younger)."),
      W("sister", "సోదరి", "बहन", "👧", "Telugu also says అక్క (elder) and చెల్లి (younger)."), W("grandfather", "తాతయ్య", "दादा", "👴", "Hindi दादा is father's father; mother's father is नाना."),
      W("grandmother", "నానమ్మ", "दादी", "👵", "Both mean father's mother; mother's mother is అమ్మమ్మ · नानी."), W("baby", "పాపాయి", "शिशु", "👶"), W("family", "కుటుంబం", "परिवार", "👨‍👩‍👧"),
    ],
    remember: "mother అమ్మ माँ, father నాన్న पिता, brother సోదరుడు भाई, sister సోదరి बहन, family కుటుంబం परिवार.",
  }),
  L1({
    id: "tri-07-feelings", name: "Feelings · భావాలు · भावनाएँ", ...common("feeling"),
    whatIsIt: "Words for how we feel, in English, Telugu and Hindi.",
    pattern: { rule: "Telling others how we feel helps them understand us.", examples: [S("I am happy.", "నాకు సంతోషంగా ఉంది.", "मैं खुश हूँ।"), S("I am hungry.", "నాకు ఆకలిగా ఉంది.", "मुझे भूख लगी है।")] },
    words: [
      W("happy", "సంతోషం", "खुशी", "😀"), W("sad", "బాధ", "दुख", "😢"), W("angry", "కోపం", "गुस्सा", "😠"), W("scared", "భయం", "डर", "😨"),
      W("tired", "అలసట", "थकान", "😩"), W("hungry", "ఆకలి", "भूख", "🍽️"), W("surprised", "ఆశ్చర్యం", "हैरानी", "😮"), W("sleepy", "నిద్ర", "नींद", "😴"),
    ],
    remember: "happy సంతోషం खुशी, sad బాధ दुख, angry కోపం गुस्सा, scared భయం डर.",
  }),
  L1({
    id: "tri-08-clothes", name: "Clothes · బట్టలు · कपड़े", ...common("clothes"),
    whatIsIt: "What we wear, in English, Telugu and Hindi.",
    pattern: { rule: "We wear different clothes for sun, rain and cold.", examples: [S("We wear a cap in the sun.", "మనం ఎండలో టోపీ పెట్టుకుంటాం.", "हम धूप में टोपी पहनते हैं।"), S("We wear a sweater in the cold.", "మనం చలిలో స్వెటర్ వేసుకుంటాం.", "हम ठंड में स्वेटर पहनते हैं।")] },
    words: [
      W("shirt", "చొక్కా", "कमीज़", "👕"), W("frock", "గౌను", "फ्रॉक", "👗"), W("trousers", "ప్యాంటు", "पैंट", "👖"), W("saree", "చీర", "साड़ी", "🥻"),
      W("cap", "టోపీ", "टोपी", "🧢"), W("shoes", "బూట్లు", "जूते", "👟"), W("socks", "మేజోళ్ళు", "मोज़े", "🧦"), W("sweater", "స్వెటర్", "स्वेटर", "🧥"),
    ],
    remember: "shirt చొక్కా कमीज़, cap టోపీ टोपी, shoes బూట్లు जूते, saree చీర साड़ी.",
  }),
  L1({
    id: "tri-09-food", name: "Food and Drinks · ఆహారం · खाना", ...common("food"),
    whatIsIt: "Everyday food and drinks in English, Telugu and Hindi.",
    pattern: { rule: "Ask politely for what you want.", examples: [S("I want water, please.", "దయచేసి నాకు నీళ్ళు కావాలి.", "कृपया मुझे पानी चाहिए।")] },
    words: [
      W("rice", "అన్నం", "चावल", "🍚"), W("roti", "రొట్టె", "रोटी", "🫓"), W("dal", "పప్పు", "दाल", "🍲"), W("milk", "పాలు", "दूध", "🥛"),
      W("water", "నీళ్ళు", "पानी", "💧"), W("egg", "గుడ్డు", "अंडा", "🥚"), W("sweet", "మిఠాయి", "मिठाई", "🍬"), W("tea", "టీ", "चाय", "🍵"),
    ],
    sentences: [S("I eat rice and dal.", "నేను అన్నం, పప్పు తింటాను.", "मैं चावल और दाल खाता हूँ।")],
    remember: "rice అన్నం चावल, roti రొట్టె रोटी, milk పాలు दूध, water నీళ్ళు पानी.",
  }),
  L1({
    id: "tri-10-fruits", name: "Fruits · పండ్లు · फल", ...common("fruit"),
    whatIsIt: "Fruits in English, Telugu and Hindi.",
    pattern: { rule: "Say how a fruit tastes.", examples: [S("The mango is sweet.", "మామిడిపండు తియ్యగా ఉంటుంది.", "आम मीठा होता है।")] },
    words: [
      W("mango", "మామిడిపండు", "आम", "🥭"), W("banana", "అరటిపండు", "केला", "🍌"), W("apple", "ఆపిల్", "सेब", "🍎"), W("grapes", "ద్రాక్ష", "अंगूर", "🍇"),
      W("orange", "కమలాపండు", "संतरा", "🍊"), W("watermelon", "పుచ్చకాయ", "तरबूज़", "🍉"), W("pineapple", "అనాస", "अनानास", "🍍"), W("coconut", "కొబ్బరికాయ", "नारियल", "🥥"),
    ],
    remember: "mango మామిడిపండు आम, banana అరటిపండు केला, apple ఆపిల్ सेब, orange కమలాపండు संतरा.",
  }),
  L1({
    id: "tri-11-vegetables", name: "Vegetables · కూరగాయలు · सब्ज़ियाँ", ...common("vegetable"),
    whatIsIt: "Vegetables in English, Telugu and Hindi.",
    pattern: { rule: "Vegetables keep us healthy.", examples: [S("Vegetables keep us healthy.", "కూరగాయలు మనల్ని ఆరోగ్యంగా ఉంచుతాయి.", "सब्ज़ियाँ हमें स्वस्थ रखती हैं।")] },
    words: [
      W("tomato", "టమాటా", "टमाटर", "🍅"), W("potato", "బంగాళాదుంప", "आलू", "🥔"), W("onion", "ఉల్లిపాయ", "प्याज़", "🧅"), W("carrot", "క్యారెట్", "गाजर", "🥕"),
      W("brinjal", "వంకాయ", "बैंगन", "🍆"), W("chilli", "మిరపకాయ", "मिर्च", "🌶️"), W("cucumber", "దోసకాయ", "खीरा", "🥒"), W("corn", "మొక్కజొన్న", "भुट्टा", "🌽"),
    ],
    remember: "tomato టమాటా टमाटर, potato బంగాళాదుంప आलू, onion ఉల్లిపాయ प्याज़, brinjal వంకాయ बैंगन.",
  }),
  L1({
    id: "tri-12-animals", name: "Animals · జంతువులు · जानवर", ...common("animal"),
    whatIsIt: "Animals in English, Telugu and Hindi.",
    pattern: { rule: "Say what an animal gives or does.", examples: [S("The cow gives milk.", "ఆవు పాలు ఇస్తుంది.", "गाय दूध देती है।"), S("The monkey climbs trees.", "కోతి చెట్లు ఎక్కుతుంది.", "बंदर पेड़ पर चढ़ता है।")] },
    words: [
      W("cow", "ఆవు", "गाय", "🐄"), W("dog", "కుక్క", "कुत्ता", "🐕"), W("cat", "పిల్లి", "बिल्ली", "🐈"), W("goat", "మేక", "बकरी", "🐐"),
      W("monkey", "కోతి", "बंदर", "🐒"), W("elephant", "ఏనుగు", "हाथी", "🐘"), W("lion", "సింహం", "शेर", "🦁"), W("tiger", "పులి", "बाघ", "🐅"),
    ],
    remember: "cow ఆవు गाय, dog కుక్క कुत्ता, cat పిల్లి बिल्ली, elephant ఏనుగు हाथी.",
  }),
  L1({
    id: "tri-13-birds-creatures", name: "Birds and Small Creatures · పక్షులు, చిన్న జీవులు · पक्षी, छोटे जीव", ...common("bird and creature"),
    whatIsIt: "Birds, insects and small creatures in English, Telugu and Hindi.",
    pattern: { rule: "Say how they move.", examples: [S("The bird flies.", "పక్షి ఎగురుతుంది.", "चिड़िया उड़ती है।"), S("The fish swims.", "చేప ఈదుతుంది.", "मछली तैरती है।")] },
    words: [
      W("parrot", "చిలుక", "तोता", "🦜"), W("crow", "కాకి", "कौआ", "🐦‍⬛"), W("peacock", "నెమలి", "मोर", "🦚"), W("hen", "కోడి", "मुर्गी", "🐔"),
      W("ant", "చీమ", "चींटी", "🐜"), W("butterfly", "సీతాకోకచిలుక", "तितली", "🦋"), W("fish", "చేప", "मछली", "🐟"), W("frog", "కప్ప", "मेंढक", "🐸"),
    ],
    remember: "parrot చిలుక तोता, peacock నెమలి मोर, butterfly సీతాకోకచిలుక तितली, fish చేప मछली.",
  }),
  L1({
    id: "tri-14-home", name: "At Home · ఇంట్లో · घर में", ...common("home"),
    whatIsIt: "Things at home in English, Telugu and Hindi.",
    pattern: { rule: "Ask politely at home.", examples: [S("Please open the door.", "దయచేసి తలుపు తెరవండి.", "कृपया दरवाज़ा खोलिए।")] },
    words: [
      W("house", "ఇల్లు", "घर", "🏠"), W("door", "తలుపు", "दरवाज़ा", "🚪"), W("window", "కిటికీ", "खिड़की", "🪟"), W("bed", "మంచం", "पलंग", "🛏️"),
      W("chair", "కుర్చీ", "कुर्सी", "🪑"), W("plate", "కంచం", "थाली", "🍽️"), W("broom", "చీపురు", "झाड़ू", "🧹"), W("clock", "గడియారం", "घड़ी", "🕰️"),
    ],
    remember: "house ఇల్లు घर, door తలుపు दरवाज़ा, window కిటికీ खिड़की, chair కుర్చీ कुर्सी.",
  }),
  L1({
    id: "tri-15-school", name: "At School · బడిలో · स्कूल में", ...common("school"),
    whatIsIt: "Things and people at school in English, Telugu and Hindi.",
    pattern: { rule: "Say what is yours.", examples: [S("This is my book.", "ఇది నా పుస్తకం.", "यह मेरी किताब है।"), S("She is my teacher.", "ఆమె మా టీచర్.", "वे मेरी शिक्षिका हैं।")] },
    words: [
      W("school", "బడి", "स्कूल", "🏫"), W("teacher", "ఉపాధ్యాయుడు", "शिक्षक", "🧑‍🏫", "A woman teacher: ఉపాధ్యాయిని · शिक्षिका."), W("book", "పుస్తకం", "किताब", "📖"), W("pen", "కలం", "कलम", "🖊️"),
      W("pencil", "పెన్సిల్", "पेंसिल", "✏️"), W("bag", "సంచి", "बस्ता", "🎒"), W("ball", "బంతి", "गेंद", "⚽"), W("friend", "స్నేహితుడు", "दोस्त", "🤝"),
    ],
    remember: "school బడి स्कूल, teacher ఉపాధ్యాయుడు शिक्षक, book పుస్తకం किताब, friend స్నేహితుడు दोस्त.",
  }),
  L1({
    id: "tri-16-transport", name: "Transport · వాహనాలు · वाहन", ...common("transport"),
    whatIsIt: "Ways to travel in English, Telugu and Hindi.",
    pattern: { rule: "Say how you travel.", examples: [S("We go to school by bus.", "మనం బస్సులో బడికి వెళ్తాం.", "हम बस से स्कूल जाते हैं।")] },
    words: [
      W("bus", "బస్సు", "बस", "🚌"), W("car", "కారు", "कार", "🚗"), W("train", "రైలు", "रेलगाड़ी", "🚆"), W("aeroplane", "విమానం", "हवाई जहाज़", "✈️"),
      W("bicycle", "సైకిల్", "साइकिल", "🚲"), W("ship", "ఓడ", "जहाज़", "🚢"), W("boat", "పడవ", "नाव", "⛵"), W("auto-rickshaw", "ఆటో", "ऑटो रिक्शा", "🛺"),
    ],
    remember: "bus బస్సు बस, train రైలు रेलगाड़ी, aeroplane విమానం हवाई जहाज़, boat పడవ नाव.",
  }),
  L1({
    id: "tri-17-nature", name: "Nature · ప్రకృతి · प्रकृति", ...common("nature"),
    whatIsIt: "Sun, moon, sky, trees and more in English, Telugu and Hindi.",
    pattern: { rule: "Talk about what you see outside.", examples: [S("The sun rises in the east.", "సూర్యుడు తూర్పున ఉదయిస్తాడు.", "सूरज पूर्व में उगता है।")] },
    words: [
      W("sun", "సూర్యుడు", "सूरज", "☀️"), W("moon", "చంద్రుడు", "चाँद", "🌙"), W("star", "నక్షత్రం", "तारा", "⭐"), W("sky", "ఆకాశం", "आसमान", "🌌"),
      W("tree", "చెట్టు", "पेड़", "🌳"), W("flower", "పువ్వు", "फूल", "🌸"), W("river", "నది", "नदी", "🏞️"), W("mountain", "కొండ", "पहाड़", "⛰️"),
    ],
    remember: "sun సూర్యుడు सूरज, moon చంద్రుడు चाँद, tree చెట్టు पेड़, river నది नदी.",
  }),
  L1({
    id: "tri-18-days", name: "Days of the Week · వారాలు · दिन", ...common("day"),
    whatIsIt: "The seven days of the week in English, Telugu and Hindi.",
    pattern: { rule: "Say today's day every morning.", examples: [S("Today is Monday.", "ఈ రోజు సోమవారం.", "आज सोमवार है।")] },
    words: [
      W("Sunday", "ఆదివారం", "रविवार"), W("Monday", "సోమవారం", "सोमवार"), W("Tuesday", "మంగళవారం", "मंगलवार"), W("Wednesday", "బుధవారం", "बुधवार"),
      W("Thursday", "గురువారం", "गुरुवार"), W("Friday", "శుక్రవారం", "शुक्रवार"), W("Saturday", "శనివారం", "शनिवार"),
    ],
    remember: "Sunday ఆదివారం रविवार, Monday సోమవారం सोमवार … Saturday శనివారం शनिवार.",
  }),
  // ------------------------------------------------------------------ Level 2
  L2({
    id: "tri-19-introduce", name: "Introducing Yourself · నా పరిచయం · अपना परिचय", ...common("introduction"),
    whatIsIt: "Say your name, age, class and where you live, in English, Telugu and Hindi.",
    pattern: { rule: "Use these sentences to introduce yourself. Change the name and number to your own.", examples: [S("My name is Ravi.", "నా పేరు రవి.", "मेरा नाम रवि है।"), S("I am eight years old.", "నా వయస్సు ఎనిమిది సంవత్సరాలు.", "मेरी उम्र आठ साल है।"), S("I am in class three.", "నేను మూడో తరగతిలో ఉన్నాను.", "मैं तीसरी कक्षा में हूँ।")] },
    words: [
      W("name", "పేరు", "नाम"), W("age", "వయస్సు", "उम्र"), W("year", "సంవత్సరం", "साल"), W("class", "తరగతి", "कक्षा"),
      W("school", "పాఠశాల", "विद्यालय", "🏫"), W("friend", "స్నేహితుడు", "दोस्त", "🤝"), W("city", "నగరం", "शहर", "🏙️"), W("home", "ఇల్లు", "घर", "🏠"),
    ],
    sentences: [S("My home is in Hyderabad.", "మా ఇల్లు హైదరాబాదులో ఉంది.", "मेरा घर हैदराबाद में है।"), S("My favourite colour is blue.", "నాకు ఇష్టమైన రంగు నీలం.", "मेरा पसंदीदा रंग नीला है।")],
    remember: "My name is … · నా పేరు … · मेरा नाम … है. I am … years old · నా వయస్సు … · मेरी उम्र … साल है.",
  }),
  L2({
    id: "tri-20-months", name: "Months of the Year · నెలలు · महीने", ...common("month"),
    whatIsIt: "January to December in English, Telugu and Hindi. Telugu and Hindi use the same month names, written in their own scripts.",
    pattern: { rule: "Say when your birthday is.", examples: [S("My birthday is in May.", "నా పుట్టినరోజు మేలో.", "मेरा जन्मदिन मई में है।")] },
    words: [
      W("January", "జనవరి", "जनवरी"), W("February", "ఫిబ్రవరి", "फ़रवरी"), W("March", "మార్చి", "मार्च"), W("April", "ఏప్రిల్", "अप्रैल"),
      W("May", "మే", "मई"), W("June", "జూన్", "जून"), W("July", "జూలై", "जुलाई"), W("August", "ఆగస్టు", "अगस्त"),
      W("September", "సెప్టెంబరు", "सितंबर"), W("October", "అక్టోబరు", "अक्टूबर"), W("November", "నవంబరు", "नवंबर"), W("December", "డిసెంబరు", "दिसंबर"),
    ],
    remember: "January జనవరి जनवरी … December డిసెంబరు दिसंबर.",
  }),
  L2({
    id: "tri-21-time-words", name: "Time Words · సమయం · समय", ...common("time"),
    whatIsIt: "Today, tomorrow, yesterday, morning, night and more, in English, Telugu and Hindi.",
    pattern: { rule: "Hindi uses कल for both yesterday and tomorrow; the sentence tells you which.", examples: [S("Today is Monday. Tomorrow is Tuesday.", "ఈ రోజు సోమవారం. రేపు మంగళవారం.", "आज सोमवार है। कल मंगलवार है।"), S("Yesterday was Sunday.", "నిన్న ఆదివారం.", "कल रविवार था।")] },
    words: [
      W("today", "ఈ రోజు", "आज"), W("tomorrow", "రేపు", "कल (आने वाला)", null, "Hindi कल means tomorrow when the sentence is about the future."), W("yesterday", "నిన్న", "कल (बीता हुआ)", null, "Hindi कल means yesterday when the sentence is about the past."),
      W("morning", "ఉదయం", "सुबह", "🌄"), W("afternoon", "మధ్యాహ్నం", "दोपहर", "☀️"), W("evening", "సాయంత్రం", "शाम", "🌆"), W("night", "రాత్రి", "रात", "🌙"), W("now", "ఇప్పుడు", "अभी"),
    ],
    remember: "today ఈ రోజు आज, tomorrow రేపు कल, yesterday నిన్న कल, morning ఉదయం सुबह, night రాత్రి रात.",
  }),
  L2({
    id: "tri-22-places", name: "Places in Town · ఊరిలో ప్రదేశాలు · शहर की जगहें", ...common("place"),
    whatIsIt: "Market, hospital, bank and other places in town, in English, Telugu and Hindi.",
    pattern: { rule: "Ask the way to a place.", examples: [S("Where is the hospital?", "ఆసుపత్రి ఎక్కడ ఉంది?", "अस्पताल कहाँ है?")] },
    words: [
      W("market", "బజారు", "बाज़ार", "🛒"), W("hospital", "ఆసుపత్రి", "अस्पताल", "🏥"), W("bank", "బ్యాంకు", "बैंक", "🏦"), W("post office", "తపాలా కార్యాలయం", "डाकघर", "🏤"),
      W("park", "పార్కు", "पार्क", "🌳"), W("shop", "దుకాణం", "दुकान", "🏪"), W("bus stand", "బస్టాండ్", "बस अड्डा", "🚏"), W("police station", "పోలీస్ స్టేషన్", "पुलिस थाना", "🚓"),
    ],
    remember: "market బజారు बाज़ार, hospital ఆసుపత్రి अस्पताल, shop దుకాణం दुकान, post office తపాలా కార్యాలయం डाकघर.",
  }),
  L2({
    id: "tri-23-jobs", name: "Jobs · వృత్తులు · पेशे", ...common("job"),
    whatIsIt: "People and their work, in English, Telugu and Hindi.",
    pattern: { rule: "Say what someone does.", examples: [S("My father is a farmer.", "మా నాన్న రైతు.", "मेरे पिता किसान हैं।")] },
    words: [
      W("doctor", "వైద్యుడు", "डॉक्टर", "🧑‍⚕️"), W("teacher", "ఉపాధ్యాయుడు", "शिक्षक", "🧑‍🏫"), W("farmer", "రైతు", "किसान", "🧑‍🌾"), W("police officer", "పోలీసు", "पुलिस", "👮"),
      W("driver", "డ్రైవర్", "ड्राइवर", "🚕"), W("cook", "వంటవాడు", "रसोइया", "🧑‍🍳"), W("tailor", "దర్జీ", "दर्ज़ी", "🧵"), W("shopkeeper", "దుకాణదారు", "दुकानदार", "🏪"),
    ],
    remember: "doctor వైద్యుడు डॉक्टर, farmer రైతు किसान, cook వంటవాడు रसोइया, tailor దర్జీ दर्ज़ी.",
  }),
  L2({
    id: "tri-24-weather", name: "Weather and Seasons · వాతావరణం · मौसम", ...common("weather"),
    whatIsIt: "Sunny, rainy, cold, summer and winter in English, Telugu and Hindi.",
    pattern: { rule: "Say what the weather is like today.", examples: [S("It is raining today.", "ఈ రోజు వర్షం పడుతోంది.", "आज बारिश हो रही है।")] },
    words: [
      W("sunshine", "ఎండ", "धूप", "☀️"), W("rain", "వర్షం", "बारिश", "🌧️"), W("clouds", "మేఘాలు", "बादल", "☁️"), W("wind", "గాలి", "हवा", "🌬️"),
      W("cold", "చలి", "ठंड", "🥶"), W("heat", "వేడి", "गरमी", "🥵"), W("summer", "వేసవికాలం", "ग्रीष्म ऋतु"), W("winter", "చలికాలం", "शीत ऋतु"),
    ],
    remember: "rain వర్షం बारिश, clouds మేఘాలు बादल, cold చలి ठंड, summer వేసవికాలం ग्रीष्म ऋतु.",
  }),
  L2({
    id: "tri-25-positions", name: "Positions and Directions · దిశలు · दिशाएँ", ...common("direction"),
    whatIsIt: "Up, down, left, right, inside, outside, near and far, in English, Telugu and Hindi.",
    pattern: { rule: "Give and follow directions.", examples: [S("Turn left.", "ఎడమవైపు తిరగండి.", "बाएँ मुड़िए।"), S("The school is near.", "బడి దగ్గర్లో ఉంది.", "स्कूल पास है।")] },
    words: [
      W("up", "పైకి", "ऊपर"), W("down", "కిందికి", "नीचे"), W("left", "ఎడమ", "बाएँ"), W("right", "కుడి", "दाएँ"),
      W("inside", "లోపల", "अंदर"), W("outside", "బయట", "बाहर"), W("near", "దగ్గర", "पास"), W("far", "దూరం", "दूर"),
    ],
    remember: "up పైకి ऊपर, down కిందికి नीचे, left ఎడమ बाएँ, right కుడి दाएँ, near దగ్గర पास, far దూరం दूर.",
  }),
  L2({
    id: "tri-26-actions", name: "Action Words · క్రియలు · क्रियाएँ", ...common("action"),
    whatIsIt: "Eat, drink, sleep, run, read, write, play and sing in English, Telugu and Hindi.",
    pattern: { rule: "Say what you like to do.", examples: [S("I like to play.", "నాకు ఆడటం ఇష్టం.", "मुझे खेलना पसंद है।"), S("I like to read.", "నాకు చదవటం ఇష్టం.", "मुझे पढ़ना पसंद है।")] },
    words: [
      W("eat", "తిను", "खाना", "😋"), W("drink", "తాగు", "पीना", "🥤"), W("sleep", "నిద్రపో", "सोना", "😴"), W("run", "పరుగెత్తు", "दौड़ना", "🏃"),
      W("read", "చదువు", "पढ़ना", "📖"), W("write", "రాయి", "लिखना", "✍️"), W("play", "ఆడు", "खेलना", "⚽"), W("sing", "పాడు", "गाना", "🎤"),
    ],
    remember: "eat తిను खाना, drink తాగు पीना, read చదువు पढ़ना, write రాయి लिखना, play ఆడు खेलना.",
  }),
  L2({
    id: "tri-27-describing", name: "Describing Words and Opposites · విశేషణాలు · विशेषण", ...common("describing"),
    whatIsIt: "Big and small, hot and cold, new and old, good and bad, in English, Telugu and Hindi.",
    pattern: { rule: "Describing words come in pairs of opposites.", examples: [S("The elephant is big. The ant is small.", "ఏనుగు పెద్దది. చీమ చిన్నది.", "हाथी बड़ा है। चींटी छोटी है।")] },
    words: [
      W("big", "పెద్ద", "बड़ा", "🐘"), W("small", "చిన్న", "छोटा", "🐜"), W("hot", "వేడి", "गरम", "🔥"), W("cold", "చల్లని", "ठंडा", "🧊"),
      W("new", "కొత్త", "नया"), W("old", "పాత", "पुराना"), W("good", "మంచి", "अच्छा", "👍"), W("bad", "చెడు", "बुरा", "👎"),
    ],
    remember: "big పెద్ద बड़ा ↔ small చిన్న छोटा; hot వేడి गरम ↔ cold చల్లని ठंडा; new కొత్త नया ↔ old పాత पुराना.",
  }),
  L2({
    id: "tri-28-questions", name: "Question Words · ప్రశ్న పదాలు · प्रश्न शब्द", ...common("question"),
    whatIsIt: "What, who, where, when, why, how, how many and which, in English, Telugu and Hindi.",
    pattern: { rule: "Ask questions to learn more.", examples: [S("What is your name?", "నీ పేరు ఏమిటి?", "तुम्हारा नाम क्या है?"), S("Where is your school?", "నీ బడి ఎక్కడ ఉంది?", "तुम्हारा स्कूल कहाँ है?")] },
    words: [
      W("what", "ఏమిటి", "क्या"), W("who", "ఎవరు", "कौन"), W("where", "ఎక్కడ", "कहाँ"), W("when", "ఎప్పుడు", "कब"),
      W("why", "ఎందుకు", "क्यों"), W("how", "ఎలా", "कैसे"), W("how many", "ఎన్ని", "कितने"), W("which", "ఏది", "कौन-सा"),
    ],
    remember: "what ఏమిటి क्या, who ఎవరు कौन, where ఎక్కడ कहाँ, when ఎప్పుడు कब, why ఎందుకు क्यों, how ఎలా कैसे.",
  }),
  L2({
    id: "tri-29-my-day", name: "My Day · నా దినచర్య · मेरी दिनचर्या", ...common("daily routine"),
    whatIsIt: "Words for a day's routine: waking up, brushing, bathing, school, homework, dinner and sleep.",
    pattern: { rule: "Talk about a good routine.", examples: [S("It is good to wake up early.", "త్వరగా నిద్ర లేవడం మంచిది.", "जल्दी उठना अच्छा है।"), S("First brush your teeth, then take a bath.", "ముందు పళ్ళు తోముకో, తర్వాత స్నానం చెయ్యి.", "पहले दाँत साफ़ करो, फिर नहाओ।")] },
    words: [
      W("to wake up", "నిద్ర లేవడం", "उठना", "⏰"), W("to brush teeth", "పళ్ళు తోముకోవడం", "दाँत साफ़ करना", "🪥"), W("bath", "స్నానం", "स्नान", "🛁"), W("breakfast", "అల్పాహారం", "नाश्ता", "🥣"),
      W("to go to school", "బడికి వెళ్ళడం", "स्कूल जाना", "🎒"), W("homework", "ఇంటిపని", "गृहकार्य", "📝"), W("dinner", "రాత్రి భోజనం", "रात का खाना", "🍛"), W("to sleep", "నిద్రపోవడం", "सोना", "🛌"),
    ],
    remember: "wake up నిద్ర లేవడం उठना, bath స్నానం स्नान, breakfast అల్పాహారం नाश्ता, homework ఇంటిపని गृहकार्य.",
  }),
  L2({
    id: "tri-30-shopping", name: "Shopping and Money · కొనుగోలు · ख़रीदारी", ...common("shopping"),
    whatIsIt: "Words and sentences for buying things: money, price, cheap, costly and how much.",
    pattern: { rule: "Ask the price politely.", examples: [S("How much is this?", "ఇది ఎంత?", "यह कितने का है?"), S("Give me two bananas, please.", "దయచేసి రెండు అరటిపళ్ళు ఇవ్వండి.", "कृपया दो केले दीजिए।")] },
    words: [
      W("money", "డబ్బు", "पैसा", "💰"), W("rupee", "రూపాయి", "रुपया", "🪙"), W("price", "ధర", "दाम", "🏷️"), W("shop", "దుకాణం", "दुकान", "🏪"),
      W("cheap", "చౌక", "सस्ता"), W("costly", "ఖరీదైన", "महँगा"), W("to buy", "కొనడం", "ख़रीदना", "🛍️"), W("how much", "ఎంత", "कितना"),
    ],
    sentences: [S("This is costly.", "ఇది ఖరీదైనది.", "यह महँगा है।")],
    remember: "money డబ్బు पैसा, price ధర दाम, cheap చౌక सस्ता, costly ఖరీదైన महँगा, how much ఎంత कितना.",
  }),
  L2({
    id: "tri-31-health", name: "Health · ఆరోగ్యం · स्वास्थ्य", ...common("health"),
    whatIsIt: "Telling someone you are unwell, in English, Telugu and Hindi.",
    pattern: { rule: "Tell an elder when you are not well.", examples: [S("I am not well.", "నాకు ఒంట్లో బాగాలేదు.", "मेरी तबीयत ठीक नहीं है।"), S("I have a fever.", "నాకు జ్వరంగా ఉంది.", "मुझे बुखार है।")] },
    words: [
      W("fever", "జ్వరం", "बुखार", "🤒"), W("cough", "దగ్గు", "खाँसी"), W("headache", "తలనొప్పి", "सिरदर्द"), W("stomach ache", "కడుపునొప్పి", "पेटदर्द"),
      W("doctor", "వైద్యుడు", "डॉक्टर", "🧑‍⚕️"), W("medicine", "మందు", "दवाई", "💊"), W("rest", "విశ్రాంతి", "आराम", "🛌"), W("hospital", "ఆసుపత్రి", "अस्पताल", "🏥"),
    ],
    sentences: [S("Please call the doctor.", "దయచేసి వైద్యుడిని పిలవండి.", "कृपया डॉक्टर को बुलाइए।")],
    remember: "fever జ్వరం बुखार, cough దగ్గు खाँसी, medicine మందు दवाई, doctor వైద్యుడు डॉक्टर.",
  }),
  L2({
    id: "tri-32-help-safety", name: "Help and Safety · సహాయం, భద్రత · मदद और सुरक्षा", ...common("safety"),
    whatIsIt: "What to say when you need help, in English, Telugu and Hindi. In an emergency in India, call 112.",
    pattern: { rule: "If you are lost or in danger, ask a police officer, a shopkeeper or a mother with children for help, and call 112. In Hindi a girl says खो गई हूँ, a boy says खो गया हूँ.", examples: [S("Help! I am lost.", "సహాయం చేయండి! నేను తప్పిపోయాను.", "मदद कीजिए! मैं खो गया हूँ।"), S("Please call my mother.", "దయచేసి మా అమ్మకు ఫోన్ చేయండి.", "कृपया मेरी माँ को फ़ोन कीजिए।")] },
    words: [
      W("help", "సహాయం", "मदद", "🙋"), W("police", "పోలీసు", "पुलिस", "👮"), W("danger", "ప్రమాదం", "ख़तरा", "⚠️"), W("stop", "ఆగు", "रुको", "🛑"),
      W("be careful", "జాగ్రత్త", "सावधान"), W("lost", "తప్పిపోవడం", "खो जाना"), W("toilet", "మరుగుదొడ్డి", "शौचालय"), W("phone", "ఫోన్", "फ़ोन", "📞"),
    ],
    sentences: [S("In an emergency, call 112.", "అత్యవసర పరిస్థితిలో 112కి ఫోన్ చేయండి.", "आपात स्थिति में 112 पर फ़ोन करें।"), S("Where is the toilet?", "మరుగుదొడ్డి ఎక్కడ ఉంది?", "शौचालय कहाँ है?")],
    remember: "help సహాయం मदद, police పోలీసు पुलिस, danger ప్రమాదం ख़तरा, be careful జాగ్రత్త सावधान. Emergency: 112.",
  }),
];
