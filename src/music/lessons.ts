import { getDueCards, type SrsCard } from './srs';
import { normalizePc } from './theory';

export type LessonMatchMode = 'exact_midis' | 'pitch_classes' | 'sequence';

export type LessonTrack =
  | 'Foundations'
  | 'Real Songs & Hands'
  | 'Color & Sevenths'
  | 'Pro Voicings & Improv'
  | 'JRPG Piano Craft';

export const LESSON_TRACKS: readonly LessonTrack[] = [
  'Foundations',
  'Real Songs & Hands',
  'Color & Sevenths',
  'Pro Voicings & Improv',
  'JRPG Piano Craft',
];

export interface LessonStep {
  id: string;
  prompt: string;
  instruction: string;
  tip: string;
  whyItWorks: string;
  targetMidis: number[];
  matchMode: LessonMatchMode;
  noteLabels?: string[];
}

export interface LessonDef {
  id: string;
  title: string;
  subtitle: string;
  track: LessonTrack;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  steps: LessonStep[];
}

export const LESSONS: readonly LessonDef[] = [
  // Track 1: Foundations
  {
    id: 'keyboard-geography',
    title: 'Keyboard Geography & Middle C',
    subtitle: 'Find landmarks quickly using groups of two and three black keys.',
    track: 'Foundations',
    level: 'Beginner',
    steps: [
      {
        id: 'kg-1',
        prompt: 'Find Middle C (C4)',
        instruction: 'C sits just to the left of every group of two black keys. Press C4 (key A on your computer).',
        tip: 'Look for the two-black-key island in the middle of the keyboard.',
        whyItWorks: 'Recognizing black-key clusters lets you navigate any piano or MIDI controller without reading stickers.',
        targetMidis: [60],
        matchMode: 'exact_midis',
      },
      {
        id: 'kg-2',
        prompt: 'Find F4',
        instruction: 'F sits just to the left of every group of three black keys. Press F4 (key F on your computer).',
        tip: 'Two black keys → C. Three black keys → F.',
        whyItWorks: 'C and F are the two white-key anchors that split each octave into halves of 5 and 7 semitones.',
        targetMidis: [65],
        matchMode: 'exact_midis',
      },
      {
        id: 'kg-3',
        prompt: 'Walk up the 5-finger C position',
        instruction: 'Play C4 → D4 → E4 → F4 → G4 one note at a time.',
        tip: 'Right hand fingers: 1 (thumb) on C through 5 (pinky) on G.',
        whyItWorks: 'This five-note pentascale covers every note of the C Major triad plus its two passing tones.',
        targetMidis: [60, 62, 64, 65, 67],
        matchMode: 'sequence',
      },
    ],
  },
  {
    id: 'intervals-thirds',
    title: 'Intervals: Major vs. Minor 3rds',
    subtitle: 'Hear the emotional difference between a 4-semitone and 3-semitone leap.',
    track: 'Foundations',
    level: 'Beginner',
    steps: [
      {
        id: 'int-1',
        prompt: 'Play a Major 3rd (C4 + E4)',
        instruction: 'Press C4 and E4 together. Notice the bright, open harmony across 4 semitones.',
        tip: 'Count up 4 keys from C (including black keys): C♯, D, D♯, E.',
        whyItWorks: 'The 3rd is the "emotion note" of a chord — it defines major vs. minor more strongly than any other tone.',
        targetMidis: [60, 64],
        matchMode: 'pitch_classes',
      },
      {
        id: 'int-2',
        prompt: 'Play a Minor 3rd (C4 + E♭4)',
        instruction: 'Lower the top note one key left to E♭4 (3 semitones). Hear how the mood shifts.',
        tip: 'That single semitone drop creates minor harmony.',
        whyItWorks: 'A minor 3rd sits slightly lower in the overtone series, giving the ear a darker, more poignant resonance.',
        targetMidis: [60, 63],
        matchMode: 'pitch_classes',
      },
      {
        id: 'int-3',
        prompt: 'Play a Perfect 5th (C4 + G4)',
        instruction: 'Press C4 and G4 together (7 semitones apart). Strong and hollow like a power chord.',
        tip: 'Together with a 3rd, this outer frame builds every triad.',
        whyItWorks: 'The 3:2 frequency ratio of a Perfect 5th sounds effortlessly stable, anchoring chords firmly.',
        targetMidis: [60, 67],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'major-triads',
    title: 'Major Triads (The 4 + 3 Rule)',
    subtitle: 'Build any major chord anywhere on the piano by counting semitones.',
    track: 'Foundations',
    level: 'Beginner',
    steps: [
      {
        id: 'maj-1',
        prompt: 'Play C Major (C – E – G)',
        instruction: 'Hold C4, E4, and G4 together using thumb, middle, and pinky (1–3–5).',
        tip: 'From C, go up 4 semitones (E), then 3 more semitones (G).',
        whyItWorks: 'Every major triad stacks a Major 3rd (4 semitones) on the bottom and a Minor 3rd (3 semitones) on top.',
        targetMidis: [60, 64, 67],
        matchMode: 'pitch_classes',
      },
      {
        id: 'maj-2',
        prompt: 'Play F Major (F – A – C)',
        instruction: 'Shift the same white-key triad shape up to F (F4, A4, C5).',
        tip: 'C, F, and G are the three all-white-key major triads.',
        whyItWorks: 'F Major is the IV chord of C — moving from I to IV feels like lifting off into the chorus.',
        targetMidis: [65, 69, 72],
        matchMode: 'pitch_classes',
      },
      {
        id: 'maj-3',
        prompt: 'Play G Major (G – B – D)',
        instruction: 'Hold G, B, and D together in any comfortable octave.',
        tip: 'Remember 4 + 3: G +4 = B, B +3 = D.',
        whyItWorks: 'G Major contains B — the leading tone just one semitone below C — creating pull back home.',
        targetMidis: [67, 71, 74],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'minor-triads',
    title: 'Minor Triads (Lowering the 3rd)',
    subtitle: 'Flip any major chord into minor with one finger shift (3 + 4 rule).',
    track: 'Foundations',
    level: 'Beginner',
    steps: [
      {
        id: 'min-1',
        prompt: 'Play C Minor (C – E♭ – G)',
        instruction: 'Take C Major and slide E down to the black key E♭.',
        tip: 'Minor formula: 3 semitones up, then 4 semitones up.',
        whyItWorks: 'Only one note changes between C Major and C Minor, preserving the solid C–G outer frame.',
        targetMidis: [60, 63, 67],
        matchMode: 'pitch_classes',
      },
      {
        id: 'min-2',
        prompt: 'Play A Minor (A – C – E)',
        instruction: 'Play A, C, and E together — all white keys, C Major’s relative minor.',
        tip: 'Same keys as C Major scale, just starting from A.',
        whyItWorks: 'A Minor shares C and E with C Major, making them effortless emotional substitutes.',
        targetMidis: [57, 60, 64],
        matchMode: 'pitch_classes',
      },
      {
        id: 'min-3',
        prompt: 'Play D Minor (D – F – A)',
        instruction: 'Play D, F, and A together. Notice how dark and expressive it feels.',
        tip: 'D, E, and A are the three all-white-key minor triads.',
        whyItWorks: 'D Minor is the ii chord in C Major — the most popular bridge chord before heading to G or G7.',
        targetMidis: [62, 65, 69],
        matchMode: 'pitch_classes',
      },
    ],
  },

  // Track 2: Real Songs & Hands
  {
    id: 'inversions-voice-leading',
    title: 'Inversions & Smooth Voice Leading',
    subtitle: 'Play chord progressions without jumping wildly across the keyboard.',
    track: 'Real Songs & Hands',
    level: 'Beginner',
    steps: [
      {
        id: 'inv-1',
        prompt: 'C Major Root Position (C4–E4–G4)',
        instruction: 'Anchor your hand right on C4, E4, and G4.',
        tip: 'Watch your thumb stay on C4 for the next chord.',
        whyItWorks: 'Holding common tones stationary connects chords into smooth melodies instead of disconnected blocks.',
        targetMidis: [60, 64, 67],
        matchMode: 'exact_midis',
      },
      {
        id: 'inv-2',
        prompt: 'F Major 2nd Inversion (C4–F4–A4)',
        instruction: 'Keep your thumb on C4 and only move fingers 3 and 5 up one white key to F4 and A4.',
        tip: 'This puts C in the bottom voice: F/C.',
        whyItWorks: 'Total finger movement is only 3 semitones total instead of 15 semitones jumping up to F4–A4–C5.',
        targetMidis: [60, 65, 69],
        matchMode: 'exact_midis',
      },
      {
        id: 'inv-3',
        prompt: 'G Major 1st Inversion (B3–D4–G4)',
        instruction: 'Move your thumb down half a step to B3, play D4 and G4 above it.',
        tip: 'Minimal movement gives piano playing its singing, connected sound.',
        whyItWorks: 'Leading tone B3 sits right underneath C4 so resolving back to C Major feels effortless.',
        targetMidis: [59, 62, 67],
        matchMode: 'exact_midis',
      },
    ],
  },
  {
    id: 'first-progression',
    title: 'Your First Progression (I–V–vi–IV)',
    subtitle: 'Chain four chords into the most famous progression in modern music.',
    track: 'Real Songs & Hands',
    level: 'Beginner',
    steps: [
      {
        id: 'pr-1',
        prompt: 'Chord 1 of 4: C Major (I)',
        instruction: 'Play C – E – G to establish home key.',
        tip: 'Try holding sustain (Space) if your keyboard supports it.',
        whyItWorks: 'Starting on I anchors the listener’s ear immediately to the key center of C Major.',
        targetMidis: [60, 64, 67],
        matchMode: 'pitch_classes',
      },
      {
        id: 'pr-2',
        prompt: 'Chord 2 of 4: G Major (V)',
        instruction: 'Move to G – B – D (in any inversion).',
        tip: 'Keep G right where it is if you want smooth voice leading.',
        whyItWorks: 'The V chord injects bright energy and forward momentum after the resting I chord.',
        targetMidis: [67, 71, 74],
        matchMode: 'pitch_classes',
      },
      {
        id: 'pr-3',
        prompt: 'Chord 3 of 4: A Minor (vi)',
        instruction: 'Play A – C – E to bring in the emotional contrast.',
        tip: 'Just one white key up from G.',
        whyItWorks: 'Stepping V → vi is a "deceptive" turn: it surprises the ear by landing on minor instead of C.',
        targetMidis: [57, 60, 64],
        matchMode: 'pitch_classes',
      },
      {
        id: 'pr-4',
        prompt: 'Chord 4 of 4: F Major (IV)',
        instruction: 'Finish with F – A – C — notice how naturally it pulls back to C.',
        tip: 'You just played the I–V–vi–IV progression!',
        whyItWorks: 'IV → I creates a warm plagal ("Amen") cadence that loops endlessly without fatigue.',
        targetMidis: [65, 69, 72],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'suspended-chords',
    title: 'Suspended Chords (Tension → Release)',
    subtitle: 'Create modern pop motion by swapping the 3rd for a 2nd or 4th.',
    track: 'Real Songs & Hands',
    level: 'Beginner',
    steps: [
      {
        id: 'sus-1',
        prompt: 'Play Csus4 (C – F – G)',
        instruction: 'Raise the middle note E up one white key to F.',
        tip: 'Feel how F wants to fall gently back down to E.',
        whyItWorks: 'Without a 3rd, sus4 sounds open and suspended — resolving F → E delivers an immediate sigh of relief.',
        targetMidis: [60, 65, 67],
        matchMode: 'pitch_classes',
      },
      {
        id: 'sus-2',
        prompt: 'Resolve to C Major (C – E – G)',
        instruction: 'Drop F down one semitone to E.',
        tip: 'Try alternating Csus4 → C over a slow pulse.',
        whyItWorks: 'That classic 4 → 3 voice motion is the heart of ballad intros and gospel endings.',
        targetMidis: [60, 64, 67],
        matchMode: 'pitch_classes',
      },
      {
        id: 'sus-3',
        prompt: 'Play Dsus2 (D – E – A)',
        instruction: 'Lower D Minor’s F down to E for a shimmering modern sound.',
        tip: 'D, E, and A are all white keys.',
        whyItWorks: 'Sus2 creates stacked open intervals that work beautifully over both major and minor grooves.',
        targetMidis: [62, 64, 69],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'two-hand-coord',
    title: 'Two-Hand Coordination (Bass + Chord)',
    subtitle: 'Anchor a deep left-hand root while your right hand plays clean voicings.',
    track: 'Real Songs & Hands',
    level: 'Intermediate',
    steps: [
      {
        id: 'th-1',
        prompt: 'C3 Bass + E4–G4–C5 RH',
        instruction: 'Press C3 with your left pinky and E4–G4–C5 with your right hand.',
        tip: 'Leave open space around middle C so the harmony breathes.',
        whyItWorks: 'Separating low bass from mid-register triads prevents acoustic muddiness and mimics a real pianist + bassist.',
        targetMidis: [48, 64, 67, 72],
        matchMode: 'exact_midis',
      },
      {
        id: 'th-2',
        prompt: 'F3 Bass + F4–A4–C5 RH',
        instruction: 'Move the left hand up to F3 and slide the right hand slightly to F4–A4–C5.',
        tip: 'Notice the C5 pinky stays pinned in place.',
        whyItWorks: 'Holding C5 as a common tone ties the right hand together while the bass leaps boldly C → F.',
        targetMidis: [53, 65, 69, 72],
        matchMode: 'exact_midis',
      },
      {
        id: 'th-3',
        prompt: 'G3 Bass + D4–G4–B4 RH',
        instruction: 'Step the bass up one white key to G3 and voice G Major below C5.',
        tip: 'Play G–B–D smoothly as D4–G4–B4.',
        whyItWorks: 'Leading G3–B4 up to C3–C5 resolves both outer voices smoothly by step and fifth.',
        targetMidis: [55, 62, 67, 71],
        matchMode: 'exact_midis',
      },
    ],
  },

  // Track 3: Color & Sevenths
  {
    id: 'seventh-chords',
    title: 'Seventh Chords for Color',
    subtitle: 'Add a fourth note on top for jazz warmth, tension, and soul.',
    track: 'Color & Sevenths',
    level: 'Intermediate',
    steps: [
      {
        id: 'sev-1',
        prompt: 'Play Cmaj7 (C – E – G – B)',
        instruction: 'Play a C Major triad and add B right underneath the top C.',
        tip: 'White keys only — sounds like a dreamy rooftop sunset.',
        whyItWorks: 'The Major 7th (B) sits a half-step below the root, creating shimmering, bittersweet nostalgia.',
        targetMidis: [60, 64, 67, 71],
        matchMode: 'pitch_classes',
      },
      {
        id: 'sev-2',
        prompt: 'Play Dm7 (D – F – A – C)',
        instruction: 'Build D Minor and stack C on top (1–♭3–5–♭7).',
        tip: 'The smooth "ii7" chord leading into G7.',
        whyItWorks: 'Adding the ♭7th softens the triad and hides an F Major triad inside its top three notes.',
        targetMidis: [62, 65, 69, 72],
        matchMode: 'pitch_classes',
      },
      {
        id: 'sev-3',
        prompt: 'Play G7 (G – B – D – F)',
        instruction: 'Build G Major and add F (the flat 7th). Listen for the pull back to C.',
        tip: 'All white keys starting on G.',
        whyItWorks: 'B and F form a tritone (6 semitones apart) — that magnetic tension resolves directly into C and E.',
        targetMidis: [55, 59, 62, 65],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'jazz-ii-v-i',
    title: 'The Jazz ii–V–I Cadence',
    subtitle: 'Master the single most important turnaround in jazz, R&B, and lo-fi.',
    track: 'Color & Sevenths',
    level: 'Intermediate',
    steps: [
      {
        id: 'j251-1',
        prompt: '1. Dm7 (ii7)',
        instruction: 'Play D – F – A – C.',
        tip: 'Focus your eyes on the guide tones F and C.',
        whyItWorks: 'ii7 sets up a circle-of-fifths bass drop (D → G → C) with warm minor color.',
        targetMidis: [62, 65, 69, 72],
        matchMode: 'pitch_classes',
      },
      {
        id: 'j251-2',
        prompt: '2. G7 (V7)',
        instruction: 'Move only the C down a half-step to B (plus G, D, F).',
        tip: 'Notice F stays right where it was!',
        whyItWorks: 'One single half-step shift (C → B) converts a mellow ii7 into a tense dominant V7.',
        targetMidis: [55, 59, 62, 65],
        matchMode: 'pitch_classes',
      },
      {
        id: 'j251-3',
        prompt: '3. Cmaj7 (Imaj7)',
        instruction: 'Now drop F down to E (landing on C – E – G – B).',
        tip: 'Feel how both guide tones stepped down cleanly.',
        whyItWorks: 'The classic 7 → 3 descending half-step chain (C→B then F→E) is the signature smoothness of jazz harmony.',
        targetMidis: [60, 64, 67, 71],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'minor-harmony',
    title: 'Minor-Key Harmony & Relative Majors',
    subtitle: 'Hear how a minor key shifts emotional weight across the same white keys.',
    track: 'Color & Sevenths',
    level: 'Intermediate',
    steps: [
      {
        id: 'mh-1',
        prompt: 'Play Am (i)',
        instruction: 'Play A – C – E to set a reflective minor home key.',
        tip: 'Now treat A as "1" instead of C.',
        whyItWorks: 'A Natural Minor uses the exact same key signature as C Major, simply rotating the tonal home to A.',
        targetMidis: [57, 60, 64],
        matchMode: 'pitch_classes',
      },
      {
        id: 'mh-2',
        prompt: 'Play F Major (♭VI)',
        instruction: 'Move to F – A – C.',
        tip: 'A classic dark, heroic cinema move.',
        whyItWorks: 'The ♭VI chord adds dramatic lift while sharing A and C with A Minor.',
        targetMidis: [53, 57, 60],
        matchMode: 'pitch_classes',
      },
      {
        id: 'mh-3',
        prompt: 'Play E7 (V7 from Harmonic Minor)',
        instruction: 'Play E – G♯ – B – D — notice the sharp black key G♯!',
        tip: 'G♯ leads straight back up to A.',
        whyItWorks: 'Borrowing G♯ from Harmonic Minor transforms the mild Em chord into a dramatic E7 resolving tightly to Am.',
        targetMidis: [52, 56, 59, 62],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'crystal-rpg-arps',
    title: 'Crystal RPG Add9 Arpeggios',
    subtitle: 'Recreate the sparkling harp-like arpeggios behind classic fantasy game title screens.',
    track: 'Color & Sevenths',
    level: 'Intermediate',
    steps: [
      {
        id: 'cr-1',
        prompt: 'Arpeggiate Cadd9 (C4 → D4 → E4 → G4)',
        instruction: 'Roll upward one note at a time: C4, D4, E4, G4.',
        tip: 'Hold Sustain (Space) to let the notes shimmer together.',
        whyItWorks: 'Adding the 9th (D) right beside the 3rd (E) adds a magical crystalline sheen without the pull of a 7th.',
        targetMidis: [60, 62, 64, 67],
        matchMode: 'sequence',
      },
      {
        id: 'cr-2',
        prompt: 'Arpeggiate Am9 (A3 → B3 → C4 → E4)',
        instruction: 'Drop down to A3 and roll B3, C4, E4.',
        tip: 'The closely voiced B3–C4 half-step gives classic JRPG nostalgia.',
        whyItWorks: 'Minor add9 chords sound wistful and adventurous, especially when voiced tightly in the middle octave.',
        targetMidis: [57, 59, 60, 64],
        matchMode: 'sequence',
      },
      {
        id: 'cr-3',
        prompt: 'Play Fadd9 (F – G – A – C)',
        instruction: 'Hold F, G, A, and C together.',
        tip: 'Try the Crystal Prelude etude in the Songs tab next!',
        whyItWorks: 'Keeping G in both Cadd9 and Fadd9 binds the whole fantasy chord loop together seamlessly.',
        targetMidis: [65, 67, 69, 72],
        matchMode: 'pitch_classes',
      },
    ],
  },

  // Track 4: Pro Voicings & Improv
  {
    id: 'diminished-passing',
    title: 'Diminished Passing Chords',
    subtitle: 'Link two chords a whole step apart with silky gospel & jazz tension.',
    track: 'Pro Voicings & Improv',
    level: 'Intermediate',
    steps: [
      {
        id: 'dim-1',
        prompt: '1. C Major (I)',
        instruction: 'Play C – E – G.',
        tip: 'We are climbing chromatically from C → C♯ → D.',
        whyItWorks: 'Strong anchor before introducing chromatic passing tension.',
        targetMidis: [60, 64, 67],
        matchMode: 'pitch_classes',
      },
      {
        id: 'dim-2',
        prompt: '2. C♯dim (♯i° passing)',
        instruction: 'Play C♯ – E – G — only move C up one black key!',
        tip: 'E and G never leave your hand.',
        whyItWorks: 'Raising the root by one half-step creates a diminished triad that acts like a temporary V7(♭9) pulling straight to Dm.',
        targetMidis: [61, 64, 67],
        matchMode: 'pitch_classes',
      },
      {
        id: 'dim-3',
        prompt: '3. D Minor (ii)',
        instruction: 'Slide C♯ up to D, E to F, and G to A.',
        tip: 'This C → C♯dim → Dm move is heard in jazz, gospel, and Beatles songs.',
        whyItWorks: 'Chromatic bass motion satisfies the ear by closing the gap between C and D step by half-step.',
        targetMidis: [62, 65, 69],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'shell-voicings',
    title: 'Shell Voicings (3-Note Jazz Secret)',
    subtitle: 'Drop the 5th to unlock crisp, effortless 7th-chord harmony.',
    track: 'Pro Voicings & Improv',
    level: 'Advanced',
    steps: [
      {
        id: 'sh-1',
        prompt: 'Dm7 Shell (D3 – F3 – C4)',
        instruction: 'Play root D3, ♭3rd F3, and ♭7th C4 — skip the A!',
        tip: 'Feel how clean and uncluttered three notes sound.',
        whyItWorks: 'The 5th adds very little harmonic identity; keeping only 1–3–7 conveys the complete chord quality.',
        targetMidis: [50, 53, 60],
        matchMode: 'exact_midis',
      },
      {
        id: 'sh-2',
        prompt: 'G7 Shell (G3 – B3 – F4)',
        instruction: 'Play G3, B3, and F4.',
        tip: 'Try the Shell (3–7) voicing button in the Chords tab too!',
        whyItWorks: 'The outer interval (B3–F4) spotlights the expressive dominant tritone without excess weight.',
        targetMidis: [55, 59, 65],
        matchMode: 'exact_midis',
      },
      {
        id: 'sh-3',
        prompt: 'Cmaj7 Shell (C3 – E3 – B3)',
        instruction: 'Settle warmly on C3, E3, and B3.',
        tip: 'Your right hand is now completely free to improvise above.',
        whyItWorks: 'Low shell voicings leave vast sonic space in the middle and upper octaves for solos and melodies.',
        targetMidis: [48, 52, 59],
        matchMode: 'exact_midis',
      },
    ],
  },
  {
    id: 'pentatonic-blues-improv',
    title: 'Pentatonic & Blues Improvisation',
    subtitle: 'Unlock expressive soloing with 5-note and 6-note scales that always sound musical.',
    track: 'Pro Voicings & Improv',
    level: 'Intermediate',
    steps: [
      {
        id: 'pb-1',
        prompt: 'Walk C Major Pentatonic',
        instruction: 'Play C4 → D4 → E4 → G4 → A4 in order.',
        tip: 'Notice we skipped F and B — zero harsh half-step clashes.',
        whyItWorks: 'Removing the two half-steps from Major creates a joyful 5-note palette that fits over nearly any chord in C.',
        targetMidis: [60, 62, 64, 67, 69],
        matchMode: 'sequence',
      },
      {
        id: 'pb-2',
        prompt: 'Walk A Blues Scale',
        instruction: 'Play A3 → C4 → D4 → E♭4 → E4 → G4 one note at a time.',
        tip: 'E♭ is the gritty "blue note" sandwiched right between D and E.',
        whyItWorks: 'Passing quickly through the ♭5 blue note adds unmistakable vocal tension and groove over minor and dominant vamps.',
        targetMidis: [57, 60, 62, 63, 64, 67],
        matchMode: 'sequence',
      },
    ],
  },
  {
    id: 'epic-jrpg-cadence',
    title: 'Epic JRPG Cadence (♭VI – ♭VII – I)',
    subtitle: 'Borrow chords from parallel minor to nail heroic fanfare and victory themes.',
    track: 'Pro Voicings & Improv',
    level: 'Intermediate',
    steps: [
      {
        id: 'ej-1',
        prompt: '1. A♭ Major (♭VI)',
        instruction: 'Play A♭ – C – E♭.',
        tip: 'C stays anchored as the common tone into our final C Major chord!',
        whyItWorks: 'Borrowed from C Natural Minor, ♭VI opens a sudden dramatic vista right before the heroic climb home.',
        targetMidis: [56, 60, 63],
        matchMode: 'pitch_classes',
      },
      {
        id: 'ej-2',
        prompt: '2. B♭ Major (♭VII)',
        instruction: 'Move up one whole step to B♭ – D – F.',
        tip: 'All three voices step upward together for rising momentum.',
        whyItWorks: 'Climbing A♭ → B♭ → C creates triumphant parallel energy heard in video-game overtures and film scores.',
        targetMidis: [58, 62, 65],
        matchMode: 'pitch_classes',
      },
      {
        id: 'ej-3',
        prompt: '3. C Major (I)',
        instruction: 'Land brightly on C – E – G.',
        tip: 'Check out Airship Overture in the Songs tab to play it in context!',
        whyItWorks: 'Resolving a borrowed minor climb onto a blazing Major I chord delivers maximum heroic contrast.',
        targetMidis: [60, 64, 67],
        matchMode: 'pitch_classes',
      },
    ],
  },

  // Track 5: JRPG Piano Craft (4 original lessons inspired by FF, CC, and CT piano writing)
  {
    id: 'ff-descending-bass',
    title: 'FF-Style Descending Bass Ballads',
    subtitle: 'Anchor a tender descending bassline under a ringing upper melody.',
    track: 'JRPG Piano Craft',
    level: 'Beginner',
    steps: [
      {
        id: 'ffdb-1',
        prompt: '1. G Major Root (G3 – B4 – D5)',
        instruction: 'Play G3 in the bass with B4 and D5 shimmering above.',
        tip: 'Let the right hand sing slightly louder than the left.',
        whyItWorks: 'A spacious tenth/twelfth gap between bass and melody creates the signature wistful ballad warmth.',
        targetMidis: [55, 71, 74],
        matchMode: 'exact_midis',
      },
      {
        id: 'ffdb-2',
        prompt: '2. D/F♯ (F♯3 – A4 – D5)',
        instruction: 'Step the bass down a half-step to F♯3 while holding D5 stationary.',
        tip: 'Only your left hand and right thumb need to move.',
        whyItWorks: 'Stepwise descending bass motion (G → F♯ → E) pulls the listener forward like a story unfolding.',
        targetMidis: [54, 69, 74],
        matchMode: 'exact_midis',
      },
      {
        id: 'ffdb-3',
        prompt: '3. Em7 (E3 – B4 – D5)',
        instruction: 'Drop the bass one more step to E3 and lift the inner voice to B4.',
        tip: 'Pair this with Starlight Piano Ballad in the Songs tab!',
        whyItWorks: 'Keeping D5 as a glowing pedal tone across all three chords unifies the harmony seamlessly.',
        targetMidis: [52, 71, 74],
        matchMode: 'exact_midis',
      },
    ],
  },
  {
    id: 'cc-celtic-dorian',
    title: 'Chrono Cross 6/8 Celtic Dorian',
    subtitle: 'Capture the sunlit coastal folk-harp sound using E Dorian and its raised 6th.',
    track: 'JRPG Piano Craft',
    level: 'Intermediate',
    steps: [
      {
        id: 'ccd-1',
        prompt: '1. Roll the E Dorian Harp Frame',
        instruction: 'Play E3 → B3 → E4 → G4 in a lilting arc.',
        tip: 'Count gently in 6/8: ONE-two-three, FOUR-five-six.',
        whyItWorks: 'Open fifths and tenths in the left hand evoke acoustic harp and guitar accompaniment.',
        targetMidis: [52, 59, 64, 67],
        matchMode: 'sequence',
      },
      {
        id: 'ccd-2',
        prompt: '2. Climb Through the Raised 6th (C♯5)',
        instruction: 'Play B4 → C♯5 → D5 → E5 one note at a time.',
        tip: 'C♯5 is the bright Dorian color note!',
        whyItWorks: 'Raising the 6th scale degree from C to C♯ swaps melancholy minor for bittersweet Celtic adventure.',
        targetMidis: [71, 73, 74, 76],
        matchMode: 'sequence',
      },
      {
        id: 'ccd-3',
        prompt: '3. Dorian D Major Lift (D4 – F♯4 – A4)',
        instruction: 'Hold D Major together — the sunlit VII chord in E Dorian.',
        tip: 'Practice Shoreline Celtic Waltz (CC-Style 6/8) next!',
        whyItWorks: 'Alternating Em ↔ D keeps the ear floating without harsh dominant tension.',
        targetMidis: [62, 66, 69],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'ct-modal-mixture',
    title: 'Chrono Trigger Modal Color & Ostinato',
    subtitle: 'Blend D Minor nostalgia with Dorian brightness and dramatic borrowed chords.',
    track: 'JRPG Piano Craft',
    level: 'Intermediate',
    steps: [
      {
        id: 'ctm-1',
        prompt: '1. Establish D Minor Home (D – F – A)',
        instruction: 'Play D – F – A cleanly in any octave.',
        tip: 'Picture a timeless clockwork town at dusk.',
        whyItWorks: 'Natural minor grounds the ear before surprising modal lifts.',
        targetMidis: [62, 65, 69],
        matchMode: 'pitch_classes',
      },
      {
        id: 'ctm-2',
        prompt: '2. Shift to Dorian G Major (G – B – D)',
        instruction: 'Move to G – B – D — notice the bright natural B instead of B♭!',
        tip: 'That B natural creates instant nostalgic lift.',
        whyItWorks: 'Borrowing IV Major from D Dorian injects hope inside a minor-key progression.',
        targetMidis: [55, 59, 62],
        matchMode: 'pitch_classes',
      },
      {
        id: 'ctm-3',
        prompt: '3. Warm B♭maj7 Landing (B♭ – D – F – A)',
        instruction: 'Now play B♭ – D – F – A for cinematic bittersweet color.',
        tip: 'Check out Chrono Waltz (3/4) and Wind Across Eras in Songs!',
        whyItWorks: 'Flipping quickly from B natural (in G) to B♭maj7 gives JRPG melodies their unforgettable emotional swing.',
        targetMidis: [58, 62, 65, 69],
        matchMode: 'pitch_classes',
      },
    ],
  },
  {
    id: 'jrpg-two-hand-arp',
    title: 'Two-Hand JRPG Arpeggio Independence',
    subtitle: 'Keep a steady flowing left-hand pattern while landing lush upper-structure chords.',
    track: 'JRPG Piano Craft',
    level: 'Intermediate',
    steps: [
      {
        id: 'j2h-1',
        prompt: '1. Flowing Left-Hand 5th–9th Pattern',
        instruction: 'Roll C3 → G3 → C4 → D4 with a relaxed wrist.',
        tip: 'Use Sustain (Space) to blend the fifth and ninth.',
        whyItWorks: 'The root–5th–octave–9th frame gives instant orchestral width using only one hand.',
        targetMidis: [48, 55, 60, 62],
        matchMode: 'sequence',
      },
      {
        id: 'j2h-2',
        prompt: '2. Hands Together: Cadd9 Spread',
        instruction: 'Hold C3 in the left hand with E4–G4–D5 in the right hand.',
        tip: 'Keep your shoulders loose and let the top D5 chime.',
        whyItWorks: 'Placing the 9th (D5) on top avoids muddiness and turns a plain triad into a glowing title-screen chord.',
        targetMidis: [48, 64, 67, 74],
        matchMode: 'exact_midis',
      },
      {
        id: 'j2h-3',
        prompt: '3. Resolve to Luminous Am9',
        instruction: 'Move to A3 bass with C4–E4–B4 in the right hand.',
        tip: 'Pair this technique with Another World Lullaby in Songs.',
        whyItWorks: 'Both C and E stay as common tones between Cadd9 and Am9, giving silky two-hand flow.',
        targetMidis: [57, 60, 64, 71],
        matchMode: 'exact_midis',
      },
    ],
  },
];

export interface LessonStepCheckResult {
  matched: boolean;
  nextSequenceIndex: number;
}

export function checkLessonStep(
  step: LessonStep,
  activeMidis: ReadonlySet<number>,
  sequenceIndex = 0,
): LessonStepCheckResult {
  if (step.matchMode === 'sequence') {
    const expectedMidi = step.targetMidis[sequenceIndex];
    if (expectedMidi === undefined) {
      return { matched: true, nextSequenceIndex: step.targetMidis.length };
    }
    if (activeMidis.has(expectedMidi)) {
      const next = sequenceIndex + 1;
      return {
        matched: next >= step.targetMidis.length,
        nextSequenceIndex: next,
      };
    }
    return { matched: false, nextSequenceIndex: sequenceIndex };
  }

  if (step.matchMode === 'exact_midis') {
    if (activeMidis.size < step.targetMidis.length) {
      return { matched: false, nextSequenceIndex: 0 };
    }
    const allPresent = step.targetMidis.every((m) => activeMidis.has(m));
    return { matched: allPresent, nextSequenceIndex: 0 };
  }

  const targetPcs = new Set(step.targetMidis.map((m) => normalizePc(m)));
  const activePcs = new Set<number>();
  for (const m of activeMidis) {
    activePcs.add(normalizePc(m));
  }
  if (activePcs.size !== targetPcs.size) {
    return { matched: false, nextSequenceIndex: 0 };
  }
  for (const pc of targetPcs) {
    if (!activePcs.has(pc)) {
      return { matched: false, nextSequenceIndex: 0 };
    }
  }
  return { matched: true, nextSequenceIndex: 0 };
}

export interface StudyRecommendation {
  nextLesson: LessonDef | null;
  dueFlashcardCount: number;
  weakestCard: SrsCard | null;
}

export function getRecommendedStudyStep(
  completedLessonIds: readonly string[],
  srsDeck: readonly SrsCard[],
  nowMs = Date.now(),
): StudyRecommendation {
  const nextLesson = LESSONS.find((l) => !completedLessonIds.includes(l.id)) ?? null;
  const due = getDueCards(srsDeck, nowMs);
  const lapsed = [...srsDeck]
    .filter((c) => c.lapses > 0)
    .sort((a, b) => b.lapses - a.lapses || a.easeFactor - b.easeFactor);
  return {
    nextLesson,
    dueFlashcardCount: due.length,
    weakestCard: lapsed[0] ?? null,
  };
}
