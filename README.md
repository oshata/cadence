# Cadence — Interactive Piano & Chord Studio

A zero-backend, offline-ready piano learning web app with a 14-lesson structured curriculum, pro chord voicing coach, phrase looper, Circle of Fifths, falling-notes songs, spaced-repetition flashcards, and first-class **M-VAVE FM-1** hardware support (USB-C, Bluetooth BLE-MIDI, and DX7 `.syx` patch editing).

**Live App:** [https://oshata.github.io/cadence/](https://oshata.github.io/cadence/)

## Learning Features
- **Chords & Pro Voicing Coach**: Explore 12 roots × 19 chord qualities with **Close**, **Shell (3–7)**, **Drop-2**, **Rootless A/B**, and **Spread** voicings, inversions, RH/LH fingerings, and clickable **Chord Substitutions** explaining *why* each reharmonization works.
- **14 Guided Interactive Lessons (4 Tracks)**: Progress through *Foundations*, *Real Songs & Hands*, *Color & Sevenths*, and *Pro Voicings & Improv* — with an adaptive **Today's Study Plan**, live key verification, and **Why It Works** harmony insights on every step.
- **Progressions, Custom Builder & Phrase Looper**: Play 8 curated progressions with **Smooth Voice Leading**, build and save custom Roman-numeral loops, record/overdub phrases directly from your MIDI keyboard with quantization and a metronome, export `.mid` files, or open your loop inside **Songs**.
- **Circle of Fifths**: Accessible SVG wheel showing harmonic neighbors (`I / IV / V / ii / iii / vi`), key signatures, relative majors/minors, and clickable diatonic chords.
- **Falling-Notes Songs & `.mid` Importer**: Practice 5 built-in songs or drop any Format 0/1 `.mid` file into **Songs** with **Wait-for-Me** and **Watch & Listen** modes, hand filters, and speed scaling (`50%–125%`).
- **Practice & Spaced-Repetition Flashcards**: 24-card SM-2 deck with daily streak tracking & 7-day activity chart, **Play Chord**, **Sight-Read Staff**, and **Ear Training** for chords, intervals, and progressions.

## M-VAVE FM-1 Setup
Open [Cadence](https://oshata.github.io/cadence/) in **Chrome**, **Edge**, or **Opera**:
1. **USB-C**: Plug in with a data cable and click **Connect MIDI / BLE → Connect USB MIDI** (enable **USB SysEx** in **FM-1 Patches** for patch transfers & live editing).
2. **Wireless Bluetooth BLE-MIDI**: Open **Settings & Hardware → Pair Bluetooth MIDI (FM-1)**.
3. **27-Key View & Auto-Octave**: Toggle **FM-1 (27)** in the instrument HUD; pressing `OCT−` / `OCT+` on the FM-1 shifts the on-screen keyboard automatically.
4. **Audio Routing**: Turn **Synth Off** when listening to the FM-1 directly, or turn the FM-1 volume down to hear Cadence's Web Audio piano tones (*Grand*, *Electric*, *Felt*). External MIDI notes are never echoed back out, preventing feedback loops.
5. **DX7 `.syx` Patch Studio & Live Editor**: Switch FM-1 banks (`A–D`) live via Program Change, load 163-byte single voices or 4,104-byte 32-voice DX7 banks, or tweak algorithm (`1–32`), feedback, and all 6 operators in the **Live DX7 Editor**.

## Keyboard Shortcuts
- **White keys:** `A S D F G H J K L ; '`
- **Black keys:** `W E` `T Y U` `O P`
- **Octave down / up:** `Z` / `X`
- **Sustain pedal (hold):** `Space`

## Offline Mode (PWA)
Cadence caches its app shell via a service worker (`public/sw.js`) so you can install it via **Install app / Add to Home Screen** and practice completely offline with your FM-1.

## Local Development
```bash
npm install
npm run dev        # Start local dev server
npm test           # Run Vitest unit & SSR smoke suite
npm run typecheck  # Strict TypeScript check
npm run build      # Production build to dist/
```
