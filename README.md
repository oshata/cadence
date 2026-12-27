# Cadence — Interactive Piano & Chord Studio

A zero-backend, offline-ready **Vaporwave** piano learning studio (with optional *Classic Studio* and *Light* themes, **Focus Mode** zen practice, and decluttered native-popover controls) featuring a 20-lesson structured curriculum, pro chord voicing & substitution coach, accompaniment rhythm trainer, interactive lead sheets, MIDI phrase looper, Circle of Fifths, falling-notes & scrolling sheet-music songs (including 9 original FF/CT/CC-inspired JRPG etudes), spaced-repetition flashcards, sight-reading phrase trainer, `.wav` take recorder, and first-class **M-VAVE FM-1** hardware support.

**Live App:** [https://oshata.github.io/cadence/](https://oshata.github.io/cadence/)

## Learning Features
- **Beginner-First Simple Mode (`Start Here`) + 1-Click `Full Studio` Toggle**: Opens in a calm, jargon-free **Simple Mode** with 4 friendly tabs (**Start Here**, **Play Songs**, **Easy Chords**, **Step-by-Step**), a visual **Right Hand Finger Guide SVG**, live **note checkmarks & directional "Almost there!" nudges**, a 4-chord **Instant Song Loop** jammer (*Pop Anthem*, *JRPG Ballad*, *Vaporwave Sunset*), streamlined **Connect Keyboard & Settings** and **Sound & Keys** controls, and completion chimes with 1-click next-step suggestions — while keeping all 7 pro tabs and studio tools 1 click away via **Simple | Full Studio**.
- **Chords, Pro Voicing Coach & Voice-Leading Arcs**: Explore 12 roots × 19 chord qualities with **Close**, **Shell (3–7)**, **Drop-2**, **Rootless A/B**, and **Spread** voicings, inversions, RH/LH fingerings, clickable **Chord Substitutions**, and glowing **Voice-Leading Arcs** highlighting shared common tones (mint) and half-step pulls (magenta).
- **20 Guided Interactive Lessons, Scales, Two-Hand Independence & Expression Coach**: Progress through 5 structured tracks (including *JRPG Piano Craft*) with an adaptive **Today's Study Plan**, **⏱ Guided Practice Routines** (10 / 15 / 25-minute countdown sessions), the **Hand Independence Lab** (5 split-hand coordination & polyrhythm drills), and the **Expression & Balance Coach** (live RH/LH touch balance meter + Crescendo/Decrescendo velocity swell drills).
- **Progressions, Accompaniment Coach, Improv Jam, ✨ Inspire Me Generator, Lead Sheets & MIDI Riff Composer**:
  - Play 8 curated progressions with **Smooth Voice Leading** and 8 accompaniment rhythms (**Block**, **Pop Ballad**, **Alberti Bass**, **Crystal RPG**, **Synthwave Pulse**, **Bossa Nova**, **3/4 Waltz**, **Walking Bass**) plus live rhythm timing feedback, 1-click **Practice Pattern in Songs →**, and zero-backend **Share Loop** URL links.
  - Generate fresh 4- or 8-bar songwriting ideas in 1 click by mood (*Dreamy Vaporwave*, *Melancholy JRPG*, *Tokyo City Pop*, *Cinematic Fantasy*, *Smooth Neo-Soul*) inside **Custom Builder** and **Lead Sheets**, with **Print / PDF** cheat sheets for Lead Sheets, Chord Cards, and Circle of Fifths.
  - Jam live in **Improv Jam** (*Vaporwave Midnight*, *FF Crystal Dorian*, *Chrono Time Waltz*, *Tokyo City Pop*, *Lo-Fi Neo-Soul ii–V–I*) with dynamic 3rd & 7th guide-tone highlighting (`★`), safe scale notes, backing grooves, and live solo metrics.
  - Paste or edit chord charts (`| C | G/B | Am7 | Fmaj7 |`) in **Lead Sheets** with transposition, 1-click **Practice Pattern in Songs →**, and **Share Chart** URL links.
  - Record/overdub MIDI riffs from your FM-1 with a 1-bar metronome **Count-in**, custom title, auto-detected key & bar chords, quantization, an interactive **Piano-Roll Grid Editor** (click cells to add/remove notes & flip RH/LH), `.mid` export, **Share Riff** links, and 1-click **Save & Practice in Songs →**.
- **Circle of Fifths**: Accessible SVG wheel showing harmonic neighbors (`I / IV / V / ii / iii / vi`), key signatures, relative majors/minors, and clickable diatonic chords.
- **Falling-Notes Songs (19 Built-In), Search/Favorites, Easy Bass Mode, Post-Take Timing Heatmap & `.mid` / `.musicxml` / `.mxl` Importer**: Practice 19 built-in songs — including 12 original JRPG etudes (*Final Fantasy*, *Chrono Trigger*, and *Chrono Cross* styles) and 2 **Vaporwave / City Pop** etudes — with instant **Search**, **★ Favorites** pinning, **BPM/Level Sorting**, **Progress History Sparklines**, a **Full / Easy Bass** arrangement toggle, **Wait-for-Me / Flow Mode / Watch & Listen**, **Falling Notes / Sheet Music / Split View**, **Post-Take MIDI Review** (bar-by-bar rushed/dragged/missed heatmap, **Replay My Take** on animated neon keys, and **Loop Weakest Bars**), **Song Transpose (`±6 st` + Easy Key)**, **Harmony Analyzer**, **A–B Section Loop + Auto `+5%` Speed-Up**, and **27-Key FM-1 Smart Fit**.
- **Vaporwave FX Rack, Backing Grooves, One-Tap Chord Pads, Visualizer & `.wav` Take Recorder**: Shape any tone (including live DX7 patches) with **Stereo Chorus**, **Tape Echo**, **Hall Reverb**, and **Lo-Fi Warmth** (*Midnight Mall VHS*, *JRPG Cathedral*, *Dreamy Rhodes*, *Lo-Fi Tape*), trigger diatonic chords anywhere with the optional **One-Tap Chord Pad Strip**, jam with synthesized backing grooves and a neon spectrum visualizer, and record `.wav` takes.
- **Backup & Restore**: Export or restore your entire learning profile (lessons, flashcards, song mastery, imported songs, custom progressions, and preferences) as JSON from **Settings & Hardware**.
- **FM-1 Rolled-Chord Grace Window (220ms)**: Enabled by default in **Settings & Hardware** so rolling 3–4 note chords on the compact 27-key silicone M-VAVE FM-1 registers smoothly in **Songs** (Wait-for-Me), **Progressions** Play-Along, **Flashcards (SRS)**, and **Play Chord** drills.
- **Concert Grand Sampled Piano Option**: Choose **Concert Grand (Sampled)** in the Tone selector for lazily loaded Salamander Grand Piano multisamples cached offline in the service worker (`cadence-samples-v1`), with instant zero-latency fallback to the built-in Web Audio synth while loading or offline.
- **Practice, Sight-Reading Studio, Play-It-By-Ear Detective & Spaced-Repetition Flashcards**: 24-card SM-2 deck with daily streak tracking & 7-day activity chart, **Play Chord**, **Sight-Read** single notes, **Read Phrases** (10 key signatures, 4 progressive tiers from Landmarks to JRPG Melodies, Treble/Bass/**Grand Staff**, live wrong-note ghost feedback, and reaction-time stats), **Ear Training** for chords/intervals/progressions, and **Ear: Detective** (find & play 4-chord progressions by ear directly on your keyboard).
- **Hands-Free FM-1 Practice Flow, MIDI CC FX Control & 1-Click Quick-Start Profiles**: Enable **Auto-Advance**, **MIDI Hardware Shortcuts** (double-tap Sustain pedal CC64 for Restart/Next; hold lowest 2 keys for Play/Pause), and **Live MIDI CC → FX Rack** (`CC1 Mod Wheel`, `CC74 Cutoff/Warmth`, `CC91 Reverb`, `CC93 Chorus`, `CC94 Echo`, `CC7 Volume`), customize 5 **Vaporwave Accent Palettes**, track **Practice Milestones**, or apply 1-click **Quick-Start Studio Profiles** (*Complete Beginner*, *M-VAVE FM-1 Studio*, *Vaporwave Synth Jam*) in **Settings & Hardware**.

## M-VAVE FM-1 Setup
Open [Cadence](https://oshata.github.io/cadence/) in **Chrome**, **Edge**, or **Opera**:
1. **USB-C**: Plug in with a data cable and click **Connect MIDI / BLE → Connect USB MIDI** (enable **USB SysEx** in **FM-1 Patches** for patch transfers & live editing).
2. **Wireless Bluetooth BLE-MIDI**: Open **Settings & Hardware → Pair Bluetooth MIDI (FM-1)**.
3. **27-Key View, Auto-Octave & Smart Fit**: Toggle **FM-1 (27)** in the instrument HUD; pressing `OCT−` / `OCT+` on the FM-1 shifts the on-screen keyboard automatically, and **FM-1 Smart Fit** folds wider songs cleanly into `C3–D5`.
4. **Audio Routing**: Turn **Synth Off** when listening to the FM-1 directly, or turn the FM-1 volume down to hear Cadence's piano tones (*Grand (Synth)*, *Concert Grand (Sampled)*, *Electric*, *Felt*). External MIDI notes are never echoed back out, preventing feedback loops.
5. **DX7 `.syx` Patch Studio, Playable Live DX7 Tone & Live Editor**: Switch FM-1 banks (`A–D`) live via Program Change, audition and play **15 starter DX7 patches** (including 6 Vaporwave/80s patches — **VAPOR EP**, **NEON BRASS**, **MALL BELLS**, **DREAM PAD**, **CYBER BASS**, **DX7 PLUCK** — plus **CRYS BELL**, **CELT HARP**, and **CHRONO PAD**) polyphonically right on the live keyboard (`DX7: <Patch>` Tone) or beam them over USB SysEx, load 163B voices / 4,104B banks, and tweak all 6 operators live.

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
