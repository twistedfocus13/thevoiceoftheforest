// Little original 8-bit tunes for Ralts's dance and Rayson's Mail Run (her asks 10-27), made live with Web Audio: square-wave lead,
// triangle bass and a noise hi-hat, looping in time with the dance. Each arrow has its own note; a miss buzzes.
// Muting is remembered per device (localStorage dc.music).
let ctx = null; let master = null; let loop = 0; let nextAt = 0; let stepIdx = 0; let song = null;
const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note -> Hz
// 16 eighth-notes per bar, 4 bars: [lead MIDI or 0, bass MIDI or 0]
const LEAD = [76, 0, 79, 76, 74, 0, 72, 74, 76, 0, 76, 0, 79, 81, 79, 0,
  77, 0, 76, 74, 72, 0, 74, 76, 74, 0, 72, 0, 69, 72, 74, 0,
  76, 0, 79, 76, 74, 0, 72, 74, 76, 79, 81, 0, 84, 81, 79, 0,
  77, 76, 74, 72, 74, 0, 76, 0, 72, 0, 0, 0, 72, 74, 76, 79];
const BASS = [48, 0, 55, 0, 48, 0, 55, 0, 45, 0, 52, 0, 45, 0, 52, 0,
  41, 0, 48, 0, 41, 0, 48, 0, 43, 0, 50, 0, 43, 0, 47, 0,
  48, 0, 55, 0, 48, 0, 55, 0, 45, 0, 52, 0, 45, 0, 52, 0,
  41, 0, 48, 0, 43, 0, 50, 0, 48, 0, 43, 0, 48, 0, 0, 0];
// Rayson's Mail Run (her ask 10-27: beachy 8-bit music): an original breezy calypso loop, C F G C | Am F G C, one chord per 8 eighths.
// Square lead, calypso bass (root, root, fifth), soft high triangle "steel drum" plinks on the off-beats and a wave wash every 4 chords.
const BEACH_LEAD = [79, 0, 76, 79, 81, 0, 79, 76, 77, 0, 81, 0, 84, 81, 77, 0, 79, 0, 83, 81, 79, 0, 74, 0, 76, 79, 0, 76, 72, 0, 0, 0,
  76, 0, 72, 76, 81, 0, 79, 0, 77, 81, 0, 77, 74, 0, 72, 0, 74, 0, 79, 0, 83, 81, 79, 74, 72, 0, 76, 79, 84, 0, 0, 0];
const BEACH_CHORDS = [[48, [84, 88, 91]], [41, [81, 84, 89]], [43, [83, 86, 91]], [48, [84, 88, 91]], [45, [81, 84, 88]], [41, [81, 84, 89]], [43, [83, 86, 91]], [48, [84, 88, 91]]];
const CALYPSO = [0, null, null, 0, 7, null, 0, null]; // bass: semitones above the root per eighth
const BEACH_BASS = BEACH_CHORDS.flatMap(([r]) => CALYPSO.map((o) => (o === null ? 0 : r + o)));
const BEACH_ARP = BEACH_CHORDS.flatMap(([, ch]) => [0, ch[2], ch[1], 0, 0, ch[0], 0, ch[1]]);
// Noctowl's 21 (her ask 10-29: casino music): an original swinging lounge loop, C6 A7 Dm7 G7 twice, walking bass on the beats,
// soft vibraphone chord stabs on the off-beats and a smooth triangle lead. Swung eighths.
const CASINO_LEAD = [76, 0, 79, 0, 81, 79, 76, 0, 73, 0, 76, 0, 79, 0, 76, 73, 74, 0, 77, 0, 81, 0, 84, 0, 83, 0, 79, 0, 77, 74, 71, 0,
  72, 76, 79, 81, 84, 0, 81, 0, 82, 0, 81, 79, 76, 0, 73, 0, 74, 77, 81, 0, 79, 0, 77, 74, 76, 0, 72, 0, 0, 0, 0, 0];
const WALK = [[48, 52, 55, 56], [45, 49, 52, 51], [50, 48, 45, 44], [43, 47, 50, 47], [48, 52, 55, 56], [45, 49, 52, 51], [50, 53, 43, 47], [48, 52, 55, 47]];
const CASINO_BASS = WALK.flatMap((b) => b.flatMap((n) => [n, 0]));
const VOICE = { C6: [64, 67, 69], A7: [61, 64, 67], Dm7: [65, 69, 72], G7: [65, 71, 74] };
const CASINO_COMP = [['C6', 'C6'], ['A7', 'A7'], ['Dm7', 'Dm7'], ['G7', 'G7'], ['C6', 'C6'], ['A7', 'A7'], ['Dm7', 'G7'], ['C6', 'C6']]
  .flatMap(([a, b]) => [0, 0, 0, VOICE[a], 0, 0, VOICE[b], 0]);
// Fernshade Nursery (her ask 10-29: a slow 8-bit music box lullaby): an original waltz in F, 3/4, bell-like music box notes
// (a sine with a soft octave shimmer and a long ring), a low note on each downbeat and two little chord plinks.
const BOX_LEAD = [72, 0, 77, 0, 76, 0, 74, 0, 72, 0, 0, 0, 69, 0, 74, 0, 72, 0, 70, 0, 69, 0, 67, 0,
  69, 0, 72, 0, 77, 0, 76, 0, 74, 0, 72, 0, 74, 0, 72, 0, 70, 67, 65, 0, 0, 0, 0, 0,
  81, 0, 79, 0, 77, 0, 76, 0, 72, 0, 0, 0, 74, 0, 77, 0, 74, 0, 72, 0, 69, 0, 0, 0,
  70, 0, 74, 0, 79, 0, 77, 0, 76, 0, 74, 0, 72, 0, 74, 0, 76, 0, 77, 0, 0, 0, 0, 0];
const BOX_BARS = [[53, 57, 60], [48, 55, 60], [50, 57, 62], [46, 58, 62], [53, 57, 60], [48, 55, 60], [46, 58, 64], [53, 57, 60],
  [53, 57, 60], [45, 57, 60], [46, 58, 62], [53, 57, 60], [43, 58, 62], [48, 55, 60], [46, 58, 64], [53, 57, 60]];
const BOX_BASS = BOX_BARS.flatMap(([b]) => [b, 0, 0, 0, 0, 0]);
const BOX_ARP = BOX_BARS.flatMap(([, x, y]) => [0, 0, x + 12, 0, y + 12, 0]);
// Sentry Duty (her ask 10-29: serious 8-bit military music): an original march in D minor, square bugle lead,
// oom-pah triangle bass on the beats, a kick on 1 and 3, snare on 2 and 4 with a roll at the end of every phrase.
const MARCH_LEAD = [62, 0, 0, 62, 62, 0, 65, 0, 69, 0, 0, 0, 67, 0, 65, 0, 70, 0, 0, 70, 69, 0, 67, 0, 69, 0, 0, 0, 64, 0, 61, 0,
  62, 0, 0, 62, 62, 0, 69, 0, 70, 0, 69, 0, 67, 0, 65, 0, 64, 0, 65, 0, 67, 0, 61, 0, 62, 0, 0, 0, 0, 0, 0, 0];
const MARCH_BASS = [[38, 45], [38, 45], [34, 41], [33, 40], [38, 45], [31, 38], [33, 40], [38, 45]].flatMap(([r, f]) => [r, 0, f, 0, r, 0, f, 0]);
const MARCH_DRUMS = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((b) => (b === 7 ? ['k', 's', 's', 's', 's', 's', 's', 's'] : b === 3 ? ['k', 0, 's', 0, 'k', 0, 's', 's'] : ['k', 0, 's', 0, 'k', 0, 's', 0]));
// Spinda's Kitchen (her ask 10-29: an 8-bit cooking-game soundtrack): an original bouncy kitchen tune in G, short perky
// square notes, oom-pah bass and little xylophone plinks on the off-beats.
const KITCHEN_LEAD = [74, 0, 79, 74, 71, 0, 74, 0, 76, 0, 72, 76, 79, 0, 76, 0, 78, 79, 78, 0, 74, 0, 69, 0, 71, 0, 74, 0, 79, 0, 0, 0,
  71, 0, 76, 71, 67, 0, 71, 0, 72, 0, 76, 72, 69, 0, 72, 0, 74, 0, 78, 0, 81, 0, 78, 0, 79, 0, 74, 0, 67, 0, 0, 0];
const KITCHEN_BARS = [[43, 50, [83, 86]], [48, 43, [84, 88]], [50, 45, [81, 86]], [43, 50, [83, 86]], [40, 47, [83, 88]], [48, 43, [84, 88]], [50, 45, [84, 86]], [43, 50, [83, 86]]];
const KITCHEN_BASS = KITCHEN_BARS.flatMap(([r, f]) => [r, 0, f, 0, r, 0, f, 0]);
const KITCHEN_ARP = KITCHEN_BARS.flatMap(([, , [a, b]]) => [0, 0, 0, a, 0, 0, 0, b]);
// Battles (her ask 10-29: battle music): an original driving battle loop in E minor, Em Em C D | Em Em C B, pumping
// octave bass on every eighth, a square lead, kick and snare.
const BATTLE_LEAD = [76, 0, 74, 76, 79, 0, 76, 0, 74, 0, 71, 74, 76, 0, 0, 0, 72, 0, 76, 79, 84, 0, 83, 79, 81, 0, 78, 74, 78, 0, 81, 0,
  76, 76, 0, 79, 0, 83, 0, 79, 81, 79, 78, 76, 74, 0, 76, 0, 72, 0, 76, 0, 79, 0, 84, 0, 83, 0, 78, 0, 75, 0, 71, 0];
const BATTLE_BASS = [40, 40, 36, 38, 40, 40, 36, 35].flatMap((r) => [r, r + 12, r, r + 12, r, r + 12, r, r + 12]);
const BATTLE_DRUMS = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((b) => (b === 7 ? ['k', 0, 's', 0, 's', 's', 's', 's'] : ['k', 0, 's', 0, 'k', 'k', 's', 0]));
// Celebi's visit (her ask 10-29: different music while Celebi plays): an original airy forest waltz in D, music box bells
// with a rising shimmer of high notes over each chord.
const CELEBI_LEAD = [74, 0, 78, 0, 81, 0, 86, 0, 0, 0, 85, 0, 83, 0, 81, 0, 78, 0, 81, 0, 0, 0, 0, 0,
  76, 0, 79, 0, 83, 0, 88, 0, 0, 0, 86, 0, 85, 0, 83, 0, 81, 0, 83, 0, 0, 0, 0, 0,
  86, 0, 85, 0, 83, 0, 81, 0, 78, 0, 81, 0, 83, 0, 79, 0, 76, 0, 78, 0, 0, 0, 0, 0,
  74, 0, 76, 0, 78, 0, 81, 0, 83, 0, 85, 0, 86, 0, 0, 0, 85, 0, 86, 0, 0, 0, 0, 0];
const CB = { D: [50, 66, 69], Bm: [47, 66, 71], Em: [52, 67, 71], A: [45, 64, 69], G: [43, 67, 71] };
const CELEBI_BARS = ['D', 'D', 'Bm', 'D', 'Em', 'Em', 'A', 'A', 'G', 'D', 'Em', 'D', 'D', 'A', 'G', 'D'].map((c) => CB[c]);
const CELEBI_BASS = CELEBI_BARS.flatMap(([b]) => [b, 0, 0, 0, 0, 0]);
const CELEBI_ARP = CELEBI_BARS.flatMap(([, x, y]) => [0, x + 12, y + 12, x + 24, y + 12, 0]);
// Boltund's Ball Lab (her ask 10-29: sciencey 8-bit music): an original bubbly lab tune in A minor, Am Am F G | Am Dm E E,
// a staccato lead, octave-pumping bass, high bleep arpeggios and random rising "bubble" blips like a bubbling beaker.
const LAB_LEAD = [69, 0, 72, 76, 0, 74, 72, 0, 69, 0, 72, 76, 81, 0, 79, 76, 77, 0, 76, 72, 0, 69, 72, 0, 74, 0, 71, 67, 74, 0, 79, 0,
  81, 0, 79, 76, 0, 72, 76, 0, 77, 0, 74, 69, 74, 77, 81, 0, 80, 0, 76, 71, 0, 68, 71, 0, 76, 0, 80, 83, 88, 0, 0, 0];
const LAB_CH = { Am: [45, 57, 60, 64], F: [41, 53, 57, 60], G: [43, 55, 59, 62], Dm: [38, 50, 53, 57], E: [40, 52, 56, 59] };
const LAB_BARS = ['Am', 'Am', 'F', 'G', 'Am', 'Dm', 'E', 'E'].map((c) => LAB_CH[c]);
const LAB_BASS = LAB_BARS.flatMap(([r]) => [r, 0, r + 12, 0, r, 0, r + 12, r]);
const LAB_ARP = LAB_BARS.flatMap(([, a, b, c]) => [0, a + 24, 0, b + 24, 0, c + 24, 0, b + 24]);
const LAB_DRUMS = LAB_BARS.flatMap((_, k) => (k === 7 ? ['k', 0, 's', 0, 's', 's', 's', 's'] : ['k', 0, 0, 0, 's', 0, 0, 0]));
// Machamp's caravan (her ask 10-29: a whimsical DS-style desert-adventure tune): an original bouncy tune in D Phrygian
// dominant (the "Arabian nights" scale), a fluttery flute lead, plucked offbeats, a darbuka-style kick/snare and tambourine.
const CARAVAN_LEAD = [74, 0, 75, 78, 79, 0, 78, 75, 74, 0, 0, 81, 79, 78, 75, 74, 79, 0, 82, 81, 79, 0, 78, 79, 81, 0, 0, 0, 78, 79, 81, 82,
  84, 0, 82, 81, 82, 0, 81, 79, 79, 81, 82, 0, 81, 79, 78, 0, 75, 0, 78, 79, 81, 0, 79, 78, 74, 0, 0, 0, 0, 0, 0, 0];
const CV = { D: [38, 62, 66, 69], Gm: [43, 62, 67, 70], Cm: [36, 60, 63, 67], Eb: [39, 63, 67, 70] };
const CARAVAN_BARS = ['D', 'D', 'Gm', 'D', 'Cm', 'Gm', 'Eb', 'D'].map((c) => CV[c]);
const CARAVAN_BASS = CARAVAN_BARS.flatMap(([r]) => [r, 0, r + 7, 0, r, r, r + 7, 0]);
const CARAVAN_ARP = CARAVAN_BARS.flatMap(([, a, b, c]) => [0, a + 12, 0, b + 12, 0, a + 12, 0, c + 12]);
const CARAVAN_DRUMS = CARAVAN_BARS.flatMap((_, k) => (k === 7 ? ['k', 0, 's', 's', 'k', 's', 's', 's'] : ['k', 0, 0, 'k', 's', 0, 's', 0]));
// Nursery Playdate (her ask 11-08: new nursery music): an original sunny little skip in C, a triangle lead, oom-pah bass
// and plinky off-beat arpeggios. Party Time (the nursery boombox): a livelier tune in D with kick, snare and hats.
const PLAY_LEAD = [72, 0, 76, 79, 76, 0, 72, 0, 69, 0, 72, 76, 72, 0, 69, 0, 65, 0, 69, 72, 77, 0, 72, 0, 67, 0, 71, 74, 79, 0, 74, 0,
  76, 0, 79, 84, 79, 0, 76, 0, 81, 0, 79, 76, 72, 0, 76, 0, 77, 0, 76, 72, 69, 0, 72, 0, 74, 0, 71, 67, 72, 0, 0, 0];
const PLAY_BARS = [[48, 55, [64, 67]], [45, 52, [64, 69]], [41, 48, [65, 69]], [43, 50, [62, 67]], [48, 55, [64, 67]], [45, 52, [64, 69]], [41, 48, [65, 69]], [43, 50, [62, 67]]];
const PLAY_BASS = PLAY_BARS.flatMap(([r, f]) => [r, 0, f, 0, r, 0, f, 0]);
const PLAY_ARP = PLAY_BARS.flatMap(([, , [a, b]]) => [0, 0, a + 12, 0, 0, 0, b + 12, 0]);
const PARTY_LEAD = [74, 0, 78, 81, 78, 0, 74, 0, 79, 0, 83, 86, 83, 0, 79, 0, 81, 0, 85, 88, 85, 81, 0, 85, 86, 0, 81, 78, 74, 0, 0, 0];
const PARTY_BASS = [38, 43, 45, 38].flatMap((r) => [r, 0, r + 12, 0, r, 0, r + 12, r]);
const PARTY_DRUMS = [0, 1, 2, 3].flatMap((b) => (b === 3 ? ['k', 0, 's', 0, 'k', 's', 's', 's'] : ['k', 0, 's', 0, 'k', 0, 's', 0]));
// Star Carnival (her ask 11-11: the look, music and games of the 102 Dalmatians carnival, Jirachi's Wishmaker festival):
// an original calliope waltz in A minor with a little spooky edge (chromatic turns), 3/4 at six eighths a bar, oom-pah-pah:
// a low note on the downbeat, organ chords on beats 2 and 3, and a glockenspiel twinkle at the end of every other bar.
const CARN_LEAD = [76, 75, 76, 0, 72, 0, 69, 0, 72, 0, 76, 0, 74, 73, 74, 0, 71, 0, 68, 0, 71, 0, 74, 0,
  76, 0, 74, 0, 71, 0, 68, 0, 0, 0, 64, 0, 69, 0, 72, 0, 76, 0, 81, 0, 0, 0, 0, 0,
  77, 76, 77, 0, 74, 0, 69, 0, 74, 0, 77, 0, 76, 75, 76, 0, 72, 0, 69, 0, 72, 0, 76, 0,
  71, 0, 74, 0, 80, 0, 83, 0, 80, 0, 74, 0, 76, 0, 72, 0, 71, 0, 69, 0, 0, 0, 0, 0];
const CARN_CH = { Am: [45, [60, 64, 69]], E7: [40, [59, 62, 68]], E: [40, [59, 64, 68]], Dm: [38, [62, 65, 69]] };
const CARN_BARS = ['Am', 'Am', 'E7', 'E7', 'E7', 'E7', 'Am', 'Am', 'Dm', 'Dm', 'Am', 'Am', 'E', 'E7', 'Am', 'Am'].map((c) => CARN_CH[c]);
const CARN_BASS = CARN_BARS.flatMap(([r]) => [r, 0, 0, 0, 0, 0]);
const CARN_COMP = CARN_BARS.flatMap(([, ch]) => [0, 0, ch, 0, ch, 0]);
const CARN_ARP = CARN_BARS.flatMap(([, ch], k) => [0, 0, 0, 0, 0, k % 2 ? ch[2] + 24 : 0]);
// The Harvest Feast clearing (fall event): "Rain at the Table", an original 8-bar loop in G, 4/4 at 72 BPM (about 27 s).
// Fingerpicked guitar chords and a soft felt-piano melody, one melody note per beat (0 = hold the note before), with steady
// rain and now and then a low gust of wind underneath. Gadd9 D/F# Em7 Cmaj7 | G/B Am7 Cadd9 Dsus4-D.
const FEAST_BARS = [ // [bass, guitar chord, melody (4 beats)] (+ a second chord for beats 3-4)
  [43, [55, 59, 62, 69], [71, 69, 67, 0]], [42, [57, 62, 66, 69], [69, 66, 64, 0]],
  [40, [52, 55, 59, 62], [67, 71, 69, 67]], [48, [52, 55, 59, 64], [64, 0, 67, 0]],
  [47, [55, 59, 62, 67], [74, 71, 69, 67]], [45, [55, 60, 64, 67], [69, 72, 71, 0]],
  [48, [55, 60, 62, 64], [67, 64, 62, 0]], [50, [57, 62, 67, 69], [67, 0, 66, 69], [57, 62, 66, 69]]];
const FEAST_LEAD = []; const FEAST_LEN = []; const FEAST_BASS = []; const FEAST_ARP = [];
const PICK = [0, 1, 2, 3, 0, 2, 1, 3];   // the fingerpicking order over one bar's eight eighths
for (const [bass, ch, mel, ch2] of FEAST_BARS) {
  for (let e = 0; e < 8; e++) {
    const beat = e >> 1; const n = e % 2 === 0 ? mel[beat] : 0; let len = 0;
    if (n) { len = 2; for (let b = beat + 1; b < 4 && mel[b] === 0; b++) len += 2; }
    FEAST_LEAD.push(n); FEAST_LEN.push(len);
    FEAST_BASS.push(e === 0 || e === 4 ? bass : 0);
    FEAST_ARP.push((e >= 4 && ch2 ? ch2 : ch)[PICK[e]]);
  }
}
const SONGS = {
  feast: { bpm: 72, lead: FEAST_LEAD, leadLens: FEAST_LEN, bass: FEAST_BASS, arp: FEAST_ARP, felt: true, wind: true },
  battle: { bpm: 168, lead: BATTLE_LEAD, bass: BATTLE_BASS, drums: BATTLE_DRUMS, hat: 1, leadVol: 0.045, leadLen: 0.8 },
  dance: { bpm: 160, lead: LEAD, bass: BASS, hat: 2 },
  beach: { bpm: 132, lead: BEACH_LEAD, bass: BEACH_BASS, arp: BEACH_ARP, hat: 4, waves: 32, leadVol: 0.04 },
  kitchen: { bpm: 150, lead: KITCHEN_LEAD, bass: KITCHEN_BASS, arp: KITCHEN_ARP, hat: 2, leadLen: 0.5, leadVol: 0.045 },
  march: { bpm: 112, lead: MARCH_LEAD, bass: MARCH_BASS, drums: MARCH_DRUMS, leadVol: 0.05 },
  musicbox: { bpm: 84, lead: BOX_LEAD, bass: BOX_BASS, arp: BOX_ARP, bell: true },
  lab: { bpm: 128, lead: LAB_LEAD, bass: LAB_BASS, arp: LAB_ARP, drums: LAB_DRUMS, hat: 2, leadLen: 0.6, leadVol: 0.045, bubbles: true },
  caravan: { bpm: 132, lead: CARAVAN_LEAD, bass: CARAVAN_BASS, arp: CARAVAN_ARP, drums: CARAVAN_DRUMS, hat: 1, leadType: 'triangle', leadVol: 0.075, leadLen: 0.8 },
  playdate: { bpm: 126, lead: PLAY_LEAD, bass: PLAY_BASS, arp: PLAY_ARP, hat: 4, leadType: 'triangle', leadVol: 0.07, leadLen: 0.7 },
  party: { bpm: 152, lead: PARTY_LEAD, bass: PARTY_BASS, drums: PARTY_DRUMS, hat: 2, leadVol: 0.045, leadLen: 0.7 },
  celebi: { bpm: 100, lead: CELEBI_LEAD, bass: CELEBI_BASS, arp: CELEBI_ARP, bell: true },
  carnival: { bpm: 150, bar: 6, lead: CARN_LEAD, bass: CARN_BASS, comp: CARN_COMP, arp: CARN_ARP, leadVol: 0.05, leadLen: 0.85 },
  casino: { bpm: 116, lead: CASINO_LEAD, bass: CASINO_BASS, comp: CASINO_COMP, hat: 2, swing: 0.33, leadType: 'triangle', leadVol: 0.07 },
};
const STEP_NOTE = { up: 84, right: 79, left: 76, down: 72 };

export const muted = () => { try { return localStorage.getItem('dc.music') === 'off'; } catch { return false; } };
export function setMuted(m) { try { localStorage.setItem('dc.music', m ? 'off' : 'on'); } catch { /* ignore */ } if (master) master.gain.value = m ? 0 : 0.5; }

// her ask 10-29: every tune upgraded to Nintendo DS style. Up to 16 parts at once (lead pair with vibrato, a string
// double, bass + sub, a three-voice pad on every bar, arpeggio, chords, drums, hats, bubbles, rain), each placed left or
// right in stereo, through a shared hall reverb and an echo, then a gentle compressor so nothing gets harsh.
let dsOut = null; let rev = null; let echo = null;
function busses(c, out) {
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
  const m = c.createGain(); m.connect(comp); comp.connect(out);
  // hall reverb: a decaying stereo noise burst as the room's echo print
  const len = Math.floor(c.sampleRate * 2.2); const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  const cv = c.createConvolver(); cv.buffer = ir; const r = c.createGain(); r.gain.value = 0.9; r.connect(cv); const rw = c.createGain(); rw.gain.value = 0.55; cv.connect(rw); rw.connect(m);
  // echo: a soft repeating delay, darker each time
  const dl = c.createDelay(1); dl.delayTime.value = 0.3; const fb = c.createGain(); fb.gain.value = 0.28; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
  const e = c.createGain(); e.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); const ew = c.createGain(); ew.gain.value = 0.5; lp.connect(ew); ew.connect(m);
  return { m, r, e };
}
function init() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = muted() ? 0 : 0.5; master.connect(ctx.destination);
  ({ m: dsOut, r: rev, e: echo } = busses(ctx, master));
  return true;
}
function tone(freq, t, dur, type = 'square', vol = 0.08) {
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
// one DS-style instrument note: an attack/decay shape, optional detuned twin, vibrato, filter, stereo place and sends
function voice(freq, t, dur, { type = 'square', vol = 0.05, pan = 0, attack = 0.006, detune = 0, vib = 0, cut = 0, send = 0.2, delay = 0, glide = 0 } = {}) {
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const oscs = [0, ...(detune ? [detune] : [])].map((dt) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur * 0.7); o.detune.value = dt; o.connect(g); return o; });
  if (vib && dur > 0.2) { const l = ctx.createOscillator(); const lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(freq * vib, t + Math.min(0.35, dur * 0.6)); l.connect(lg); oscs.forEach((o) => lg.connect(o.frequency)); l.start(t); l.stop(t + dur + 0.05); }
  let last = g; if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; g.connect(f); last = f; }
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; last.connect(p); last = p; }
  last.connect(dsOut);
  if (send) { const sg = ctx.createGain(); sg.gain.value = send; last.connect(sg); sg.connect(rev); }
  if (delay) { const dg = ctx.createGain(); dg.gain.value = delay; last.connect(dg); dg.connect(echo); }
  oscs.forEach((o) => { o.start(t); o.stop(t + dur + 0.05); });
}
function hat(t) {
  const len = Math.floor(ctx.sampleRate * 0.03); const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(); const g = ctx.createGain(); g.gain.value = 0.03; s.buffer = buf; s.connect(g); g.connect(master); s.start(t);
}
// a soft wave washing in and out: low-passed noise that swells and fades
function wave(t) {
  const len = Math.floor(ctx.sampleRate * 2.6); const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); const f = ctx.createBiquadFilter(); const g = ctx.createGain(); s.buffer = buf; f.type = 'lowpass'; f.frequency.value = 900;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + 2.7);
}

// a low gust of wind (the feast clearing): band-passed noise that swells, sweeps and dies away
function gust(t) {
  const dur = 3 + Math.random() * 2.5; const len = Math.floor(ctx.sampleRate * dur); const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); const f = ctx.createBiquadFilter(); const g = ctx.createGain(); s.buffer = buf;
  f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(520 + Math.random() * 200, t + dur * 0.5); f.frequency.linearRampToValueAtTime(240, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.045, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
}

// march drums: a low thump that drops in pitch, and a crisp noise snare
function kick(t) {
  const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
}
function snare(t) {
  const len = Math.floor(ctx.sampleRate * 0.12); const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const s = ctx.createBufferSource(); const f = ctx.createBiquadFilter(); const g = ctx.createGain(); s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1800; g.gain.value = 0.22;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
  tone(190, t, 0.06, 'triangle', 0.05);
}

// schedule a little ahead so the tune never stutters
function pump(until = ctx.currentTime + 0.25) {
  const S = song; const EIGHTH = 60 / S.bpm / 2; const BAR = S.bar || (S.bell ? 6 : 8);
  while (nextAt < until) {
    const i = stepIdx % S.lead.length; const t = nextAt;
    // the pad: a soft three-voice chord on each bar, built on that bar's lowest bass note
    if (i % BAR === 0) {
      const lows = S.bass.slice(i, i + BAR).filter(Boolean);
      if (lows.length) { const r = Math.min(...lows) % 12 + 48; [[r, -0.5], [r + 7, 0.5], [r + 12, 0]].forEach(([n, pan]) => voice(N(n), t, EIGHTH * BAR * 1.1, { type: 'sawtooth', vol: S.bell ? 0.008 : 0.011, pan, attack: EIGHTH * 2, detune: 7, cut: 900, send: 0.5 })); }
    }
    if (S.felt) { // the feast clearing: a soft felt piano over a fingerpicked nylon guitar, quiet under the rain
      if (S.lead[i]) { const d = EIGHTH * (S.leadLens[i] || 2);
        voice(N(S.lead[i]), t, d * 1.1, { type: 'triangle', vol: 0.07, pan: 0.12, attack: 0.012, cut: 1700, send: 0.42, delay: 0.1 });
        voice(N(S.lead[i] + 12), t, Math.min(d, EIGHTH * 1.6), { type: 'sine', vol: 0.014, pan: 0.2, send: 0.35 }); }
      if (S.bass[i]) voice(N(S.bass[i]), t, EIGHTH * 3.6, { type: 'sine', vol: 0.075, send: 0.12 });
      if (S.arp?.[i]) voice(N(S.arp[i]), t, EIGHTH * 3, { type: 'triangle', vol: 0.03, pan: i % 2 ? 0.35 : -0.35, attack: 0.003, cut: 2400, send: 0.3 });
      if (S.wind && i % 16 === 0 && Math.random() < 0.4) gust(t + Math.random() * EIGHTH * 8);
    } else if (S.bell) { // music box: everything rings like little tuned teeth, in a big soft hall
      if (S.lead[i]) { voice(N(S.lead[i]), t, EIGHTH * 5, { type: 'sine', vol: 0.085, pan: 0.15, send: 0.45, delay: 0.15 }); voice(N(S.lead[i] + 12), t, EIGHTH * 1.5, { type: 'triangle', vol: 0.018, pan: -0.2, send: 0.4 }); }
      if (S.bass[i]) voice(N(S.bass[i] + 12), t, EIGHTH * 5, { type: 'sine', vol: 0.05, send: 0.3 });
      if (S.arp?.[i]) voice(N(S.arp[i]), t, EIGHTH * 3, { type: 'sine', vol: 0.032, pan: i % 2 ? 0.55 : -0.55, send: 0.5 });
    } else {
      const lv = S.leadVol || 0.05; const ll = EIGHTH * (S.leadLen || 0.9);
      if (S.lead[i]) {
        voice(N(S.lead[i]), t, ll, { type: S.leadType || 'square', vol: lv * 0.7, pan: 0.15, detune: 9, vib: 0.012, cut: 3800, send: 0.22, delay: 0.22 });
        voice(N(S.lead[i]), t, Math.max(ll, EIGHTH * 1.2), { type: 'sawtooth', vol: lv * 0.35, pan: -0.3, attack: 0.03, vib: 0.008, cut: 1600, send: 0.35 }); // string double
      }
      if (S.bass[i]) { voice(N(S.bass[i]), t, EIGHTH * 1.8, { type: 'triangle', vol: 0.12, send: 0.06 }); voice(N(S.bass[i] - 12), t, EIGHTH * 1.5, { type: 'sine', vol: 0.05, send: 0 }); }
      if (S.arp?.[i]) voice(N(S.arp[i]), t, EIGHTH * 1.4, { type: 'triangle', vol: 0.032, pan: i % 4 < 2 ? 0.5 : -0.5, send: 0.35, delay: 0.15 });
    }
    if (S.hat && i % S.hat === 0) hat(t);
    if (S.drums?.[i] === 'k') kick(t); else if (S.drums?.[i] === 's') snare(t);
    if (S.waves && i % S.waves === 0) wave(t);
    if (S.comp?.[i]) S.comp[i].forEach((n, k) => voice(N(n), t, EIGHTH * 1.6, { type: 'sine', vol: 0.032, pan: (k - 1) * 0.4, send: 0.35 }));
    if (S.bubbles && Math.random() < 0.22) voice(N(84 + Math.floor(Math.random() * 10)), t + EIGHTH * 0.5, 0.09, { type: 'sine', vol: 0.03, pan: Math.random() * 1.6 - 0.8, glide: 2, send: 0.5 });
    nextAt += EIGHTH * (S.swing ? (i % 2 ? 1 - S.swing : 1 + S.swing) : 1); stepIdx++;
  }
}
// render a few seconds of a tune without playing it (to check levels: no clipping, nothing too quiet)
export async function renderSong(name, secs = 8) {
  const keep = [ctx, master, dsOut, rev, echo, song, nextAt, stepIdx];
  const oc = new OfflineAudioContext(2, Math.floor(44100 * secs), 44100); ctx = oc; master = oc.createGain(); master.gain.value = 0.5; master.connect(oc.destination);
  ({ m: dsOut, r: rev, e: echo } = busses(oc, master)); song = SONGS[name]; nextAt = 0.05; stepIdx = 0; pump(secs - 0.5);
  [ctx, master, dsOut, rev, echo, song, nextAt, stepIdx] = keep;
  const buf = await oc.startRendering(); const d = buf.getChannelData(0); let peak = 0; let sum = 0;
  for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += d[i] * d[i]; }
  return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4) };
}
// sound effects without the dance tune (the Mail Run): make sure audio is ready after a tap
export function ensureAudio() { if (init()) ctx.resume?.(); }
export function startMusic(name = 'dance') {
  if (!init()) return; song = SONGS[name] || SONGS.dance;
  ctx.resume?.();
  stopMusic(); stepIdx = 0; nextAt = ctx.currentTime + 0.05;
  loop = setInterval(pump, 60); pump();
}
export function stopMusic() { clearInterval(loop); loop = 0; stopRain(); }
// rain under the music (her ask 10-29, nursery on rainy days): soft filtered noise for the downpour plus little random drip
// ticks; heavy = a typhoon. Made live like the tunes (no sound files) and quiet when the music is muted.
let rainNodes = null; let dripLoop = 0;
export function startRain(heavy = false) {
  if (!init() || rainNodes) return;
  const len = ctx.sampleRate * 2; const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const lo = ctx.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = heavy ? 2600 : 1800;
  const hi = ctx.createBiquadFilter(); hi.type = 'highpass'; hi.frequency.value = 400;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(heavy ? 0.16 : 0.09, ctx.currentTime + 1.5);
  src.connect(lo); lo.connect(hi); hi.connect(g); g.connect(master); src.start();
  rainNodes = { src, g };
  dripLoop = setInterval(() => {
    if (!ctx) return; const t = ctx.currentTime;
    for (let i = 0; i < (heavy ? 4 : 2); i++) if (Math.random() < 0.7) tone(1400 + Math.random() * 2200, t + Math.random() * 0.25, 0.04, 'sine', heavy ? 0.025 : 0.018);
  }, 260);
}
export function stopRain() {
  clearInterval(dripLoop); dripLoop = 0; if (!rainNodes || !ctx) return;
  const { src, g } = rainNodes; rainNodes = null;
  g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6); src.stop(ctx.currentTime + 0.7);
}
// the feast clearing: fade the music (and rain) in or out over a moment; muted stays silent
export function fadeMusic(to, secs = 1.2) {
  if (!ctx || !master) return; const t = ctx.currentTime; const g = master.gain;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(muted() ? 0 : to, t + secs);
}
// a crunchy rustle of leaves (the leaf pile): a few quick bursts of bright noise, loud enough over the rain
export function rustle() {
  try { ensureAudio(); } catch { return; } if (!ctx) return; const t = ctx.currentTime;
  for (let i = 0; i < 7; i++) swish(t + i * 0.045 + Math.random() * 0.03, 0.09 + Math.random() * 0.06, 0.32, 1500 + Math.random() * 1500);
}
export function stepSound(dir) { if (!ctx) return; const t = ctx.currentTime; tone(N(STEP_NOTE[dir] || 76), t, 0.18, 'square', 0.09); tone(N((STEP_NOTE[dir] || 76) + 12), t + 0.05, 0.12, 'square', 0.04); }
export function missSound() { if (!ctx) return; const t = ctx.currentTime; tone(110, t, 0.25, 'sawtooth', 0.08); tone(98, t + 0.08, 0.25, 'sawtooth', 0.06); }
export function jingle(good) {
  if (!ctx) return; const t = ctx.currentTime + 0.05;
  (good ? [72, 76, 79, 84] : [72, 69, 65, 60]).forEach((n, i) => tone(N(n), t + i * 0.13, 0.22, 'square', 0.08));
}

// card table sounds for Noctowl's 21 (her ask 10-29): a riffle shuffle, a card snapping down, chips clinking
function swish(t, dur, vol, hp) {
  const len = Math.floor(ctx.sampleRate * dur); const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const s = ctx.createBufferSource(); const f = ctx.createBiquadFilter(); const g = ctx.createGain(); s.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
export function cardSound(kind, delay = 0) {
  if (!ctx) return; const t = ctx.currentTime + delay;
  if (kind === 'shuffle') for (let i = 0; i < 14; i++) swish(t + i * 0.035 + Math.random() * 0.01, 0.03, 0.25, 2500);
  else if (kind === 'card') { swish(t, 0.07, 0.4, 1800); tone(220, t + 0.01, 0.05, 'triangle', 0.08); }
  else if (kind === 'chips') [2637, 3136, 2794].forEach((f, i) => { tone(f, t + i * 0.06, 0.12, 'sine', 0.04); swish(t + i * 0.06, 0.02, 0.15, 5000); });
}

// a page's own background tune (the nursery): starts now if the visitor has tapped already, else on their first tap;
// stops once the page's music button is gone (they left). Safe to call again when the page redraws.
let tempSong = null; let pageSong = ''; let pageBtnId = ''; let pageRain = '';
export function pageMusic(main, name, btnId, { rain = '' } = {}) {
  const btn = document.getElementById(btnId);
  if (btn) { btn.textContent = muted() ? '🔇 Music off' : '🔊 Music on'; btn.onclick = () => { const m = !muted(); setMuted(m); btn.textContent = m ? '🔇 Music off' : '🔊 Music on'; go(); }; }
  pageBtnId = btnId;
  function go() { if (pageSong === name || !document.getElementById(btnId)) return; ensureAudio(); startMusic(name); if (rain) startRain(rain === 'heavy'); pageSong = name; pageRain = rain; }
  if (pageSong === name) return;
  main.addEventListener('pointerdown', go, { once: true });
  if (navigator.userActivation?.hasBeenActive) go();
  const leave = () => setTimeout(() => { if (document.getElementById(pageBtnId)) return; window.removeEventListener('hashchange', leave); if (pageSong) { if (song === SONGS[pageSong] || song === SONGS.celebi || song === tempSong) stopMusic(); pageSong = ''; } }, 300);
  window.addEventListener('hashchange', leave);
}
// a visitor's tune in place of the page tune for a while (Celebi in the nursery); visitMusic() puts the page tune back
export function visitMusic(name = '') { if (!loop || !pageSong) return; startMusic(name || pageSong); if (!name && pageRain) startRain(pageRain === 'heavy'); }
// new mail (her ask 10-29): a little three-note bell chime, quiet when music is muted
export function mailChime() {
  try { ensureAudio(); } catch { return; } if (!ctx || muted()) return; const t = ctx.currentTime + 0.05;
  [[84, 0], [88, 0.12], [91, 0.24], [96, 0.36]].forEach(([n, d]) => voice(N(n), t + d, 1.2, { type: 'sine', vol: 0.09, pan: d - 0.2, send: 0.5 }));
}
// a short tune in place of the page tune (the nursery boombox party), then the page tune comes back; silent when music is off
export function tempMusic(name, ms = 30000) {
  if (muted()) return; try { ensureAudio(); } catch { return; } startMusic(name); tempSong = SONGS[name];
  setTimeout(() => { if (song !== tempSong) return; tempSong = null; if (pageSong && document.getElementById(pageBtnId)) startMusic(pageSong); else stopMusic(); }, ms);
}
