# 🪗 Soufflet

**Soufflet** (French for *Bellows*) is a web app that helps Florian learn his grandfather's **chromatic button accordion** (Sabatini Musette Doré, Belgian/French Continental C-system) — without solfège, without staff, and without theory.

It listens through the microphone, names every note you play in real time, and shows you exactly *where* on your accordion that note lives — including all the alternative fingerings.

## ✨ Features

### 🎯 Calibration
On first launch, the app calibrates itself to your accordion: play your reference button, the app figures out whether you're on a C-system or B-system, and remembers it forever. Recalibrate anytime from the home screen if you switch instruments.

### 🎤 Free Play mode (`/free`) — the daily-use mode
Play whatever you want. The app gives you, in real time:
- A **scrolling ribbon** (PianoRoll Canvas, 100 px/s) listing every note you just played, with its French name and octave (`Do 4`, `Sol# 5`, …).
- A **central readout** showing the current note's raw frequency in Hz and deviation from equal-temperament in cents (`Do 4 — 261.6 Hz — +5¢`) — cross-checkable against any online tuner.
- A **5-row keyboard visualisation** with **every** physical button that produces the played note highlighted. Principal candidates are filled with the note's color and pulse; mechanical duplicates (rows 4-5) are outlined only — so you learn that a Do, for instance, is reachable from two different positions on your accordion.
- A **WebAudio reference tone** button (▶ Référence) playing the equal-temperament target so you can compare by ear what you just played.

### 🗓️ Daily session and progress
Home opens on **today's practice**, built from your progress like a teacher's lesson plan: a warm-up on an exercise you already master, the next step of the path, a drill on the notes you miss most, and a review of a mastered song you haven't played for a while — ticked as you play them. **Mes progrès** shows your streak, minutes per day and, for every piece, precision and tempo curves.

### ⏱ Rhythm feedback
Beyond the right note: in Tempo mode the app tells you if you are **ahead or behind** (median of your attacks, corrected for the ~70 ms the microphone needs to hear a note), flags **long notes let go too early**, and says « un peu tard / tôt » live. A **metronome** clicks every beat and stops while wait mode holds a note.

### 🧭 Learning path (Home)
Thirteen steps in teaching order: short exercises (Do Ré Mi, five notes, C major scale, arpeggios, one whole row, chromatic scale, a musette phrase) interleaved with the easy songs. A step is mastered at 4 stars; the next one to work on is highlighted, nothing is locked.

### ✋ Fingering
For every note the app suggests **which button** (principal row or its mechanical duplicate) and **which finger** (2 index … 5 little finger), keeping the hand as still as possible. The finger is shown on the keyboard badge (orange = now, grey = next) and on the falling note (« Do ② »). Switch « Doigtés / Ordre » to see the note order instead.

### 🫲 Left hand (basses and chords)
Songs can carry a chord chart; the app turns it into the accompaniment (bass on 1 and 3, chord on 2 and 4 — or bass, chord, chord for a waltz). The bass side is drawn like the instrument — Do in the middle with its marker, Fa just above, Sol just below, the six rows from the bellows outward — with the next button and its finger (3 bass, 2 chord). **Listen** plays both hands; **Play** offers « Main droite / Main gauche / Les deux »: in *Main gauche* the app recognises basses and chords through the microphone (bass by register, chord by matching the notes heard against major / minor / 7th / diminished shapes). The learning path has left-hand-only exercises before the Ode à la joie with both hands.

### 🎯 Notes à travailler
Every pass records which notes you miss or play after a wrong note. The end screen lists the 3 notes of the song you get wrong most often, with a one-click targeted exercise built from them.

### 🎵 Player mode — the song-learning mode
Pick a song from the library and play it Synthesia-style: colored rectangles fall toward the play line in **3 lanes, one per principal row** (same order as the keyboard beside them), and the **next 3 notes are numbered 1-2-3 on the keyboard** so you see the hand path before the notes arrive. The mic checks every note with a human tolerance (from 0.25 s early until the note ends).
- **✋ Attends-moi** (default): the song waits on each note until you play it. Score = notes right the first time; wrong notes are named ("Joué Ré 4 · Attendu Do 4").
- **⏱ Tempo**: the song runs at its own pace; score = notes played on time. This is where stars are earned.
- **⟲ Passage**: press A at the start of a tricky passage and B at its end — it loops (with a 2-beat run-up) and shows your result after every lap.
- **Auto tempo**: ≥ 90 % on a lap → +5 %, < 60 % → −5 % (30 %–100 %). The tempo is remembered per song, so tomorrow starts where today ended.
- **Space bar** starts / stops — both hands stay on the instrument.

Built-in starters: *Au Clair de la Lune*, *Frère Jacques*, *La Marseillaise*, …

### 💾 Progress tracking
0–5 stars per song stored locally via `localStorage`. No account, no backend, no tracking.

## 📐 Florian's keyboard, in one sentence

Italian Continental C-system: **5 rows, 17/18/17/18/17 buttons, +3 semitones (minor third) per position**, the 3 principal rows being diminished-7th arpeggios that interlock to cover the chromatic scale. See [`docs/keyboard-layout.md`](docs/keyboard-layout.md) for the full picture with reference tables, examples, and how to play a C-major scale across the 3 rows.

## 🛠️ Tech Stack

- **Frontend:** [React 19](https://react.dev/) + [TypeScript 5](https://www.typescriptlang.org/)
- **Build:** [Vite 6](https://vitejs.dev/)
- **Styling:** [Tailwind CSS 4](https://tailwindcss.com/)
- **Audio in:** Web Audio API + [Pitchy](https://github.com/ianprime0509/pitchy) (YIN monophonic pitch detection, ~50 KB, ~30 ms latency)
- **Audio out (reference tone):** WebAudio `OscillatorNode` (sine, 10 ms attack / 50 ms release)
- **Rendering:** SVG (Keyboard) + HTML5 Canvas (Falling Notes, Piano Roll)
- **Testing:** [Vitest](https://vitest.dev/) + [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) (240 tests across 35 files)
- **CI/CD:** GitHub Actions

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v22.12.0+
- [mkcert](https://github.com/FiloSottile/mkcert) (recommended — the microphone requires HTTPS even on localhost)

### Installation

```bash
git clone https://github.com/FlorisNexus/Soufflet.git
cd Soufflet
npm install
```

### (Recommended) Setup local HTTPS

```bash
mkcert -install
mkcert localhost
```

Vite detects `localhost.pem` / `localhost-key.pem` in the project root and serves over HTTPS automatically.

### Run the dev server

```bash
npm run dev
```

On the same computer you can skip the certificate: `http://localhost` is already a secure context, so the microphone works over plain HTTP:

```bash
npm run dev -- --mode http
```

HTTPS (mkcert) is only needed to open the app from another device on the network (tablet on the music stand).

Open [https://localhost:5173](https://localhost:5173). On first launch you'll be redirected to the calibration screen — play your reference button (rangée 2 position 6 on a Sabatini-style accordion → should be a Do), confirm, and you're in.

## 🧪 Development

```bash
npm run test            # Watch mode (Vitest)
npm run test -- --run   # Single run (CI)
npm run lint            # ESLint + typescript-eslint
npm run build           # tsc -b + vite build (production)
```

For Windows users: the Vitest default `forks` pool can hang. Use `--pool=threads`:
```bash
npm run test -- --run --pool=threads
```

## 📖 Project Structure

```
src/
├── audio/
│   ├── MicrophoneManager.ts        getUserMedia + AudioContext lifecycle
│   ├── PitchDetector.ts            pitchy YIN wrapper (Float32 → {midi, Hz, clarity})
│   ├── NoteMapper.ts               MIDI → principal-row button position
│   └── AudioReferencePlayer.ts     WebAudio sine reference tone
├── constants/
│   ├── notes.ts                    MIDI ↔ French note names, Boomwhacker colors, Hz, cents
│   └── layouts.ts                  5-row Sabatini layout (THE source of truth)
├── display/
│   ├── ButtonLayout.tsx            SVG 5-row keyboard with principal/duplicate highlighting
│   ├── PianoRoll.tsx               Canvas scrolling ribbon (Free Play)
│   ├── FallingNotes.tsx            Canvas Synthesia-style falling rectangles (Player)
│   └── FeedbackOverlay.tsx         green/red flash overlay (Player)
├── hooks/
│   ├── useAudio.ts                 Coordinates mic + detector + mapper (Player)
│   ├── useFreePlaySession.ts       Wires the reducer to mic + RAF
│   ├── freePlayReducer.ts          Pure state machine (open/close/continue notes)
│   ├── useCalibration.ts           localStorage shape + system inference
│   ├── usePlayerState.ts           BPM clock: wait-mode gate, loop end, finish callbacks
│   ├── usePracticeSession.ts       Player orchestration: mic + clock + judge + loop + tempo
│   ├── useSongJudge.ts             Runs the note judge every 30 ms, drives the wait gate
│   └── useNoteCrossings.ts         Fires each note once as it reaches the line (Listen)
├── practice/
│   ├── noteJudge.ts                Pure scoring engine (timing windows, wait mode, wrong notes)
│   ├── fingering.ts                Suggested button + finger per note (dynamic programming)
│   ├── weakNotes.ts                Per-note outcomes and weakest notes
│   ├── drill.ts                    Targeted exercise from weak notes
│   ├── loop.ts                     A-B loop snapping
│   └── tempoRamp.ts                Tempo bounds + automatic progression
├── pages/
│   ├── Home.tsx                    Song picker + Mode libre entry + Recalibrer button
│   ├── Player.tsx                  Player mode (layout; logic in hooks/usePracticeSession.ts)
│   ├── FreePlay.tsx                Free Play mode (the new mode)
│   └── Calibration.tsx             First-launch C/B-system detection
├── songs/
│   ├── schema.ts                   TypeScript types
│   ├── library/*.json              Built-in songs
│   ├── exercises/*.json            Learning-path exercises (with a coaching tip)
│   ├── path.ts                     Learning path order + mastered / recommended status
│   └── songLoader.ts               JSON import + validation
└── store/
    └── progressStore.ts            localStorage for play counts / star ratings

docs/
└── keyboard-layout.md              Detailed reference of Florian's accordion
```

## 📜 Documentation

- [`docs/keyboard-layout.md`](docs/keyboard-layout.md) — the precise layout of Florian's Sabatini accordion, with all 87 buttons mapped, the diminished-arpeggio logic explained, and notes for adapting the app to a different instrument.
- [`CHANGELOG.md`](CHANGELOG.md) — version history.
- [`CLAUDE.md`](CLAUDE.md) — architect notes (Claude).
- [`GEMINI.md`](GEMINI.md) — agent instructions (Gemini).

## 🤝 Contribution

This is a personal project under the **FlorisNexus** organization, primarily built for Florian's own learning journey. Architectural feedback and pull requests welcome.

## 📄 License

MIT © 2026 FlorisNexus.
