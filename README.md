# Cadence — Interactive Piano & Chord Studio

A zero-backend, offline-ready **Vaporwave** piano learning studio (with optional *Classic Studio* and *Light* themes, **Focus Mode** zen practice, and decluttered native-popover controls) featuring a 20-lesson structured curriculum, pro chord voicing & substitution coach, accompaniment rhythm trainer, interactive lead sheets, MIDI phrase looper, Circle of Fifths, falling-notes & scrolling sheet-music songs (including 9 original FF/CT/CC-inspired JRPG etudes), spaced-repetition flashcards, sight-reading phrase trainer, `.wav` take recorder, and first-class **M-VAVE FM-1** hardware support.

**Live App:** [https://oshata.github.io/cadence/](https://oshata.github.io/cadence/)

## Learning Features
- **Chords & Pro Voicing Coach**: Explore 12 roots × 19 chord qualities with **Close**, **Shell (3–7)**, **Drop-2**, **Rootless A/B**, and **Spread** voicings, inversions, RH/LH fingerings, and clickable **Chord Substitutions** explaining *why* each reharmonization works.
- **20 Guided Interactive Lessons (5 Tracks)**: Progress through *Foundations*, *Real Songs & Hands*, *Color & Sevenths*, *Pro Voicings & Improv*, and *JRPG Piano Craft* (4 lessons covering *Final Fantasy* descending bass ballads, *Chrono Cross* 6/8 Celtic Dorian, *Chrono Trigger* modal mixture, and two-hand arpeggio independence) — with an adaptive **Today's Study Plan**, live key verification, and **Why It Works** harmony insights on every step.
- **Progressions, Accompaniment Pattern Coach, Lead Sheets & MIDI Riff Composer**:
  - Play 8 curated progressions with **Smooth Voice Leading** and 8 accompaniment rhythms (**Block**, **Pop Ballad**, **Alberti Bass**, **Crystal RPG**, **Synthwave Pulse**, **Bossa Nova**, **3/4 Waltz**, **Walking Bass**) plus live rhythm timing feedback (*Perfect / On Beat / Early / Late*) and 1-click **Practice Pattern in Songs →** (including 27-key FM-1 Smart Fit).
  - Paste or edit chord charts (`| C | G/B | Am7 | Fmaj7 |`) in **Lead Sheets** with transposition, starter templates (*Crystal Overworld*, *16-Bit Time Waltz*, *Pop Ballad*, *Jazz Turnaround*), and 1-click **Practice Pattern in Songs →**.
  - Build and save custom Roman-numeral loops, or record/overdub MIDI riffs directly from your FM-1 with a 1-bar metronome **Count-in**, custom title, auto-detected key & bar chords, quantization, `.mid` export, and 1-click **Save & Practice in Songs →**.
- **Circle of Fifths**: Accessible SVG wheel showing harmonic neighbors (`I / IV / V / ii / iii / vi`), key signatures, relative majors/minors, and clickable diatonic chords.
- **Falling-Notes Songs, Post-Take Timing Heatmap, Flow Mode, Harmony Analyzer, Transpose & `.mid` / `.musicxml` / `.mxl` Importer**: Practice 14 built-in songs — including 9 original JRPG etudes (*Final Fantasy*, *Chrono Trigger*, and *Chrono Cross* styles) — in **Wait-for-Me**, **Flow Mode** (1-bar count-in + live *Perfect / On Beat / Early / Late / Missed* grading), or **Watch & Listen** with **Falling Notes**, **Sheet Music**, or **Split View** scrolling Grand Staff, **Post-Take MIDI Review** (bar-by-bar rushed/dragged/missed heatmap, **Replay My Take** on animated neon keys, and **Loop Weakest Bars**), **Song Transpose (`±6 st` + Easy Key)**, **Harmony Analyzer ("Why This Song Works" + 1-click Open in Lead Sheets)**, per-song mastery stars & **Loop Tricky Bars**, **A–B Section Loop + Auto `+5%` Speed-Up**, and **27-Key FM-1 Smart Fit**. Import local Format 0/1 `.mid` (with CC64 sustain pedal cues), `.musicxml`, or compressed MuseScore `.mxl` archives with an interactive **Track & Hand Assignment** picker.
- **Vaporwave Backing Grooves, Reactive Visualizer, `.wav` Take Recorder & Touch Dynamics (`pp`–`ff`)**: Jam with synthesized backing grooves (*Lo-Fi Vaporwave*, *80s Synthwave*, *JRPG 3/4 Chime*, *Jazz Brush*, *Click Only*) and a toggleable neon spectrum visualizer (respecting reduced motion), record live piano takes to `.wav`, and train expressive touch with the live velocity/dynamics meter.
- **Backup & Restore**: Export or restore your entire learning profile (lessons, flashcards, song mastery, imported songs, custom progressions, and preferences) as JSON from **Settings & Hardware**.
- **FM-1 Rolled-Chord Grace Window (220ms)**: Enabled by default in **Settings & Hardware** so rolling 3–4 note chords on the compact 27-key silicone M-VAVE FM-1 registers smoothly in **Songs** (Wait-for-Me), **Progressions** Play-Along, **Flashcards (SRS)**, and **Play Chord** drills.
- **Concert Grand Sampled Piano Option**: Choose **Concert Grand (Sampled)** in the Tone selector for lazily loaded Salamander Grand Piano multisamples cached offline in the service worker (`cadence-samples-v1`), with instant zero-latency fallback to the built-in Web Audio synth while loading or offline.
- **Practice, Sight-Reading Studio & Spaced-Repetition Flashcards**: 24-card SM-2 deck with daily streak tracking & 7-day activity chart, **Play Chord**, **Sight-Read** single notes, **Read Phrases** (10 key signatures, 4 progressive tiers from Landmarks to JRPG Melodies, Treble/Bass/**Grand Staff**, live wrong-note ghost feedback on the staff, and reaction-time stats), and **Ear Training** for chords, intervals, and progressions.

## M-VAVE FM-1 Setup
Open [Cadence](https://oshata.github.io/cadence/) in **Chrome**, **Edge**, or **Opera**:
1. **USB-C**: Plug in with a data cable and click **Connect MIDI / BLE → Connect USB MIDI** (enable **USB SysEx** in **FM-1 Patches** for patch transfers & live editing).
2. **Wireless Bluetooth BLE-MIDI**: Open **Settings & Hardware → Pair Bluetooth MIDI (FM-1)**.
3. **27-Key View, Auto-Octave & Smart Fit**: Toggle **FM-1 (27)** in the instrument HUD; pressing `OCT−` / `OCT+` on the FM-1 shifts the on-screen keyboard automatically, and **FM-1 Smart Fit** folds wider songs cleanly into `C3–D5`.
4. **Audio Routing**: Turn **Synth Off** when listening to the FM-1 directly, or turn the FM-1 volume down to hear Cadence's piano tones (*Grand (Synth)*, *Concert Grand (Sampled)*, *Electric*, *Felt*). External MIDI notes are never echoed back out, preventing feedback loops.
5. **DX7 `.syx` Patch Studio & Live Editor**: Switch FM-1 banks (`A–D`) live via Program Change, send 9 starter DX7 patches (including **CRYS BELL**, **CELT HARP**, and **CHRONO PAD**), load 163-byte single voices or 4,104-byte 32-voice DX7 banks, or tweak algorithm (`1–32`), feedback, and all 6 operators in the **Live DX7 Editor**.

## Keyboard Shortcuts
- **White keys:** `A S D F G H J K L ; '`
- **Black keys:** `W E` `T Y U` `O P`
- **Octave down / up:** `Z` / `X`
- **Sustain pedal (hold):** `Space`

## Offline Mode (PWA)
Cadence caches its app shell via a service worker (`public/sw.js`) so you can install it via **Install app / Add to Home Screen** and practice completely offline with your FM-1.

## Local Development & Verification
```bash
npm install
npm run dev        # Start local dev server
npm test           # Run Vitest unit & SSR smoke suite
npm run typecheck  # Strict TypeScript check
npm run build      # Production build to dist/
npm run test:e2e   # Run Playwright E2E + visual screenshot suite (also enforced in CI)
```
