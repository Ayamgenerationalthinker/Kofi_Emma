// The Drummer's Library: short reads on what a teacher covers beyond the sticking.
// Keep every fact checkable; no claims about real people beyond widely documented ones.

export interface Article {
  id: string;
  category: "Musicality" | "Live Church" | "Ghanaian Heritage" | "Beginners" | "Technique";
  title: string;
  readTime: string;
  summary: string;
  content: string[];
}

export const ARTICLES: Article[] = [
  {
    id: "art-1",
    category: "Musicality",
    title: "Less is More: Why Mature Drummers Leave Space",
    readTime: "4 min read",
    summary: "The distinction between beginner shedding and professional musicianship is knowing when NOT to play a fill.",
    content: [
      "When drummers first develop speed and chops, there is an overwhelming temptation to fill every measure. Every two bars gets a snare roll; every four bars gets a 32nd-note tom cascade.",
      "In a church service or professional recording, overplaying destroys the song. The drummer's primary responsibility is not to showcase dexterity—it is to establish time, support the vocal lyrics, and anchor the band's low end.",
      "The Golden Rule of Church Drumming: Bad: constant fills. Better: fill at phrase endings. Best: a fill that directly serves the next vocal melody.",
      "Leaving space gives the bass guitar room to breathe, allows keyboard pads to create an emotional atmosphere, and lets the congregation understand every word the worship leader is singing.",
    ],
  },
  {
    id: "art-2",
    category: "Live Church",
    title: "Listening to the Rhythm Section: Bass, Keys & MD",
    readTime: "5 min read",
    summary: "How to lock your kick drum with the bass player and respond instantly to Music Director cues.",
    content: [
      "A great drummer does not play in isolation. In African gospel and church music, the rhythm section functions as a single living organism.",
      "1. Locking with the Bass Player: Your right foot (kick drum) and the bass guitar should sound like one unified instrument. Watch their fingers or neck—anticipate their root notes and syncopated pushes.",
      "2. Supporting Keyboard Chords: Keys provide harmony and rhythm. When keys play staccato praise riffs, your snare backbeat must line up with pinpoint precision. When keys hold lush worship pads, feather your kick and lay back.",
      "3. Watching the MD (Music Director): The MD directs section changes using hand signals or talkback mics. Keep your head up. Never stare solely at your snare head.",
    ],
  },
  {
    id: "art-3",
    category: "Live Church",
    title: "How to Recover from Mistakes in Real Time",
    readTime: "3 min read",
    summary: "Dropped a stick? Missed a fill? How professional drummers recover without stopping the church groove.",
    content: [
      "Every drummer drops a stick or misses a turnaround fill eventually. The difference between an amateur and a professional is what happens in the next 2 seconds.",
      "1. NEVER stop the groove: If you lose your right stick, keep the kick on 1 & 3 and left hand on 2 & 4. The congregation will not even realize a stick fell.",
      "2. Never make a face: If you grimace, wince, or apologize on stage, you draw the audience's attention directly to the mistake. Keep your expression confident and serene.",
      "3. Land cleanly on Beat 1: Whatever happened in bar 4, let it go. Land on beat 1 with a solid kick and crash, and lock right back into the pocket.",
    ],
  },
  {
    id: "art-4",
    category: "Ghanaian Heritage",
    title: "The Ghanaian Gospel Drumming Tradition & Kofi Emma Inspiration",
    readTime: "5 min read",
    summary: "The rhythmic heritage of Ghanaian church music: Highlife swing, 6/8 compound worship, and modern gospel pocket.",
    content: [
      "Ghanaian drumming heritage is rooted in rich polyrhythmic traditions—from traditional Gankogui bell timelines and Kpanlogo grooves to the evolution of Highlife and contemporary African church praise.",
      "Drummers such as Kofi Emma (Abele) are widely admired in Ghanaian church music for linear phrasing, deep pocket, and dynamic control in live services. Study how great church drummers serve the song, not just their chops.",
      "This application is built to honor that authentic musical tradition: teaching foundational timekeeping, African compound meters (6/8 and 12/8), syncopated highlife pocket, and disciplined church musicianship.",
      "Authenticity Note: Exercises in this coach are inspired by the Ghanaian gospel drumming tradition. Always listen to verified live recordings and study with church mentors to deepen your craft.",
    ],
  },
  {
    id: "art-5",
    category: "Beginners",
    title: "Essential Drumming Terms: The Complete Glossary",
    readTime: "4 min read",
    summary: "Clear, simple explanations of BPM, backbeat, ghost notes, subdivisions, and time signatures.",
    content: [
      "• BPM (Beats Per Minute): The speed or tempo of the music. 60 BPM = 1 beat per second. 120 BPM = 2 beats per second.",
      "• Backbeat: Snare drum hits on beats 2 and 4 in 4/4 time. This provides the punchy pulse people clap along with.",
      "• Ghost Notes: Extremely quiet snare strokes (1-2 inches stick height) played between the loud backbeats to add bounce and texture.",
      "• Subdivision: Dividing the main beat into smaller equal units (e.g., Quarter notes = 1 note per beat, 8th notes = 2 notes per beat, 16th notes = 4 notes per beat, Triplets = 3 notes per beat).",
      "• Time Signature: The top number indicates beats per measure; bottom indicates note value (e.g. 4/4 = 4 quarter notes per bar; 6/8 = 6 eighth notes per bar grouped into 2 main pulses).",
      "• Choke: Hitting a cymbal and instantly grabbing it with your hand to stop all sound abruptly.",
    ],
  },
  {
    id: "art-6",
    category: "Technique",
    title: "How to Practise With a Metronome",
    readTime: "5 min read",
    summary: "Clean first, fast later: the routine teachers use to build real, usable speed.",
    content: [
      "Start where it is easy. Find the tempo where you can play the exercise perfectly four times in a row — even sound, even spacing, relaxed shoulders. That is your starting tempo, even if it feels slow.",
      "Go up in small steps. Add 4–5 BPM only after a clean minute at the current tempo. If it falls apart, drop back two steps, play it clean again, then climb. This is exactly how the Tempo ladder in Practice works.",
      "Count out loud. Saying '1 e & a' while you play locks your hands to the grid. When counting out loud gets easy, you understand the pattern; when it's hard, you've found what to practise.",
      "Move the click. Once a groove is solid, set the metronome to half the tempo and hear the click as beats 2 and 4 — the backbeat. Later, let it click only on beat 1 of every bar. The less the click helps you, the more your own time has to carry the music.",
      "Record yourself. Your ears hear differently when you're not playing. A one-minute phone recording against the click shows you whether you rush fills or drag after them — use the Timing Coach for this too.",
      "Little and often beats long and rare. Twenty focused minutes a day builds more control than two hours once a week.",
    ],
  },
  {
    id: "art-7",
    category: "Technique",
    title: "Setting Up Your Kit So It Doesn't Fight You",
    readTime: "4 min read",
    summary: "Throne height, snare height and reach — small adjustments that make everything easier to play.",
    content: [
      "Throne first. Sit so your thighs slope slightly down from hips to knees. Too low and your legs do all the lifting; too high and you lose balance and power on the pedals.",
      "Snare height. The snare should sit a little above your thighs, roughly level with your belt, flat or tilted slightly towards you, so the sticks can hit the centre without your wrists bending sharply.",
      "Pedals. Your feet should rest naturally on the pedals with your knees at a comfortable angle — around 90 degrees or a little more. The hi-hat and bass drum pedals sit either side of the snare stand.",
      "Reach without stretching. Toms, hi-hat and ride should all be reachable without leaning or lifting your shoulders. Bring cymbals down and in rather than high and far — it looks less dramatic but plays better.",
      "Keep it the same. Mark your stand heights (a strip of tape works) so the kit feels identical every time. Consistency in setup gives you consistency in playing.",
    ],
  },
  {
    id: "art-8",
    category: "Technique",
    title: "Tuning Your Drums: The Basics",
    readTime: "5 min read",
    summary: "Even tension, a clear tone, and toms that sound like a family.",
    content: [
      "Start finger-tight. Loosen all tension rods, centre the head, then tighten every rod by hand until it just touches. Now every rod starts from the same place.",
      "Tighten in a star pattern. Go across the drum (like the points of a star), giving each rod the same small turn — a quarter or half turn at a time — so the head comes up evenly instead of being pulled to one side.",
      "Listen at each rod. Tap lightly about 3 cm in from each rod. Every spot should give the same pitch. Adjust the odd one out until they match.",
      "Snare: the top (batter) head medium-tight for a crisp response; the thin bottom (snare-side) head tighter so the wires react to soft ghost notes. Adjust the snare strainer only until the buzz is crisp, not choked.",
      "Toms: tune them as a family with an even gap in pitch from high tom to floor tom, so a fill down the toms sounds like a clear descending line. Bass drum: low and punchy; a little dampening (a small pillow or towel touching the head) controls a long boom.",
      "New heads stretch. Re-check tuning a few times in the first days, and before every service.",
    ],
  },
  {
    id: "art-9",
    category: "Technique",
    title: "Protect Your Hearing",
    readTime: "3 min read",
    summary: "An acoustic kit is loud enough to damage your ears for life. Protecting them is part of being a professional.",
    content: [
      "An acoustic drum kit played hard can easily go above 100 decibels at the drummer's seat. Hearing damage builds up quietly and does not heal.",
      "A widely used safety guideline (from NIOSH in the United States) allows 8 hours at 85 dB, and halves the safe time for every 3 dB louder. At 100 dB that is around 15 minutes.",
      "Wear musician's earplugs. Filtered earplugs turn the volume down evenly, so the kit still sounds natural. Foam earplugs are much better than nothing, though they cut the high frequencies more.",
      "Practise on a pad. A rubber practice pad is quiet enough for long technique sessions, and most rudiment work in this app sounds and feels right on one.",
      "Ringing ears after playing is a warning sign, not a badge of honour. If it happens, the next session needs more protection.",
    ],
  },
  {
    id: "art-10",
    category: "Musicality",
    title: "Dynamics in a Worship Set",
    readTime: "5 min read",
    summary: "How to take a song from a whisper to full praise — and back — without changing the tempo.",
    content: [
      "Plan the shape. Most worship songs build: a quiet verse, a fuller chorus, a big bridge, then often a quiet final chorus. Know where you are in that shape before you play a note.",
      "Choose the sound for the volume. Soft sections: cross-stick on the snare, the ride played lightly near the edge or a closed hi-hat, simple kick. Louder sections: snare centre with full backbeats, open hi-hat or ride bell, crash on section changes.",
      "Use the toms and floor tom to build. A steady floor-tom pulse or quarter notes on the toms under a bridge adds energy before you go to full cymbals.",
      "Cymbal swells belong to mallets. A soft roll on a cymbal with mallets (or the shoulder of the sticks, very lightly) creates the classic swell into a chorus.",
      "Never let louder mean faster. The most common dynamic mistake is rushing as the energy rises — practise crescendos with the metronome on.",
      "Listen to the singer. If you can't hear the worship leader's words clearly, you're too loud for that moment.",
    ],
  },
  {
    id: "art-11",
    category: "Musicality",
    title: "Building a Fill That Serves the Song",
    readTime: "4 min read",
    summary: "Start late, land on 1, and let the fill point to where the music is going.",
    content: [
      "A fill is a signpost. It tells the band and the congregation that something is about to change — a new section, a bigger chorus, a stop.",
      "Start late. Most good fills are one or two beats long, at the end of the phrase (often bar 4 or bar 8). Short fills that land perfectly sound more professional than long ones that drift.",
      "Land on beat 1 with the kick and a crash. The landing is more important than anything in the fill itself.",
      "Use what you know. A five stroke roll, a single paradiddle around the toms, or a few 16th notes down the kit make strong fills. The Rudiments section shows each rudiment as a 1-, 2- and 4-beat fill.",
      "Match the energy. A fill into a quiet verse should get softer, not louder. A fill into the final chorus can build with the toms and finish on the crash.",
      "Keep the groove's time. Fills are where most drummers rush. Practise groove–fill–groove with the click until the fill feels exactly as steady as the groove.",
    ],
  },
  {
    id: "art-12",
    category: "Live Church",
    title: "Following the Worship Leader and MD",
    readTime: "4 min read",
    summary: "Watch, listen, and be ready to change the plan in a heartbeat.",
    content: [
      "Every team uses its own signals, so learn yours at rehearsal. Common ones are a raised hand or fist for 'stop' or a cut-off, a circling finger for 'go round again', a flat hand pressing down for 'bring it down', and a raised palm for 'build'. Ask your MD which they use.",
      "Keep your head up. You can't follow cues if you're staring at the snare. Set your kit so you can see the worship leader and the MD without turning.",
      "Listen for vocal cues too. Many leaders signal the next section by singing its first words early. Learn the songs well enough to recognise this.",
      "Make cut-offs together. A stop sounds powerful only if the whole band ends on exactly the same note. Watch for the downbeat of the cut-off and hit it with the bass player.",
      "When unsure, simplify. If you missed a cue, keep a simple steady groove and wait for the next clear signal rather than guessing with a big fill.",
    ],
  },
  {
    id: "art-13",
    category: "Ghanaian Heritage",
    title: "Highlife on the Drum Kit",
    readTime: "5 min read",
    summary: "Where the highlife groove comes from and how the drum kit plays it.",
    content: [
      "Highlife grew up in Ghana in the 20th century, mixing local rhythms with brass-band, guitar and dance-band music. Bandleaders such as E.T. Mensah — often called the 'King of Highlife' — made the dance-band style hugely popular in the 1950s, and highlife feel runs through Ghanaian church music today.",
      "The groove is built on interlocking parts. In a band, bells, percussion, bass and guitars each play a short repeating figure that fits into the gaps of the others. On the drum kit you play several of those parts at once.",
      "A common kit approach: a bell-style pattern on the ride bell or a cowbell, cross-stick on the snare, the hi-hat foot keeping the pulse, and a bass drum pattern that dances around the beat rather than sitting on every downbeat.",
      "Keep it light. Highlife swings and floats; heavy backbeats and loud cymbals flatten it. Let the bass guitar carry the weight.",
      "Practise it in Level 9 of the lessons, then try moving the bell pattern between ride bell, hi-hat and cowbell to hear how each colour changes the song.",
    ],
  },
  {
    id: "art-14",
    category: "Ghanaian Heritage",
    title: "6/8, 12/8 and the Bell Timeline",
    readTime: "5 min read",
    summary: "Feeling West African compound time: count the big beats, hear the bell.",
    content: [
      "In 12/8 each bar has twelve quick pulses grouped into four big beats of three: 1-2-3, 4-5-6, 7-8-9, 10-11-12. In 6/8 it's two big beats of three. The big beats are what the congregation claps and dances to.",
      "Across much of West African music — including Ewe music from Ghana and Togo — a bell plays a repeating timeline that everyone else locks to. A widely used version over 12 pulses is: X . X . X X . X . X . X",
      "Play the timeline with your right hand on the ride bell while your hi-hat foot steps the four big beats. Count the big beats out loud, not the twelve small pulses.",
      "The tension between the bell and the big beats is the music. The bell seems to pull against the beat — that is the feel, not a mistake. Keep both steady and let them rub.",
      "The most common mistake is turning 12/8 into a straight 4/4. If your groove could be counted '1 e & a', you've lost the triplet feel — go back to the metronome on 12/8 and count the groups.",
    ],
  },
  {
    id: "art-15",
    category: "Beginners",
    title: "Reading Drum Notation",
    readTime: "4 min read",
    summary: "Where each drum and cymbal sits on the staff, and how to read a groove.",
    content: [
      "Drum music uses a five-line staff with a neutral clef (two short vertical bars). Each line or space is a drum or cymbal, not a pitch.",
      "Drums are written with normal note heads. From the bottom: bass drum in the bottom space, floor tom in the second space, snare in the third space, mid tom on the fourth line and high tom in the top space.",
      "Cymbals are written with an 'x'. The hi-hat sits just above the top line, the ride on the top line, and the crash above that on a short ledger line. The hi-hat pedal (foot) is an 'x' below the staff.",
      "Other marks: '>' is an accent, a note in brackets is a ghost note, a small grace note before a note is a flam (two small notes = a drag), and 'o' above a hi-hat note means open.",
      "Notation keys vary a little between books, so always check the legend at the start. This app's lessons show the same information as a grid — one row per instrument — which reads the same way.",
    ],
  },
  {
    id: "art-16",
    category: "Beginners",
    title: "Your First Month at the Drums",
    readTime: "4 min read",
    summary: "A simple, realistic plan for the first four weeks.",
    content: [
      "Week 1: grip, the four strokes, and counting out loud. Play quarter and eighth notes on a pad or snare with the metronome at 60–70 BPM. Ten to twenty minutes a day.",
      "Week 2: single strokes and double strokes. Even sound from both hands matters more than speed. Start every session with two minutes of each.",
      "Week 3: the single paradiddle and your first groove — hi-hat eighth notes, snare on 2 and 4, bass drum on 1 and 3. Build it one limb at a time.",
      "Week 4: groove plus a simple one-beat fill, landing on the crash. Play along with a slow worship song you know.",
      "Every week: follow the daily session in Practice, keep the tempo where it's clean, and don't skip the warm-up. If something hurts, stop and check your grip and setup.",
    ],
  },
];

export const LIBRARY_CATEGORIES = ["Technique", "Musicality", "Live Church", "Ghanaian Heritage", "Beginners"] as const;
