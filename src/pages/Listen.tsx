/**
 * @file Listen.tsx
 * @description Listen mode — plays the song with synthesized accordion sound so the
 * user can internalize the melody and tempo before attempting to play it themselves.
 * Songs with a chord chart also play the left-hand accompaniment (bass + chords), with
 * the bass side drawn on the left; either hand can be heard alone.
 * No microphone, no scoring — just the music and the visual keyboards.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import type { Song, SongNote } from '../songs/schema'
import { usePlayerState } from '../hooks/usePlayerState'
import ButtonLayout from '../display/ButtonLayout'
import FallingNotes from '../display/FallingNotes'
import type { AccordionSystem } from '../constants/layouts'
import { AccordionSynth } from '../audio/AccordionSynth'
import { midiToColor, midiToFrenchNameWithOctave } from '../constants/notes'
import ProgressBar from '../display/ProgressBar'
import { MicrophoneManager } from '../audio/MicrophoneManager'
import { PitchDetector } from '../audio/PitchDetector'
import { useNoteCrossings } from '../hooks/useNoteCrossings'
import { TEMPO_STEP } from '../practice/tempoRamp'
import { suggestFingering } from '../practice/fingering'
import { loadPracticePrefs } from '../store/practicePrefs'
import KeyboardLegend from '../display/KeyboardLegend'
import type { UpcomingNote } from '../display/ButtonLayout'
import BassLayout, { type LeftCue } from '../display/BassLayout'
import HandsSelector from '../display/HandsSelector'
import { availableHands, type Hands } from '../practice/hands'
import { songEndBeat, songLeftEvents } from '../songs/leftHand'
import { leftEventMidis } from '../audio/leftHandSound'

/** Synth levels: the melody leads, the accompaniment sits under it. */
const BASS_GAIN = 0.11
const CHORD_GAIN = 0.06

type Props = {
  song: Song
  system: AccordionSystem
  onBack: () => void
}

export default function Listen({ song, system, onBack }: Props) {
  const [countdown, setCountdown] = useState<number | null>(null)
  const [currentNote, setCurrentNote] = useState<SongNote | null>(null)
  const [liveNote, setLiveNote] = useState<number | null>(null)
  const [synth] = useState(() => new AccordionSynth())
  const clearNoteTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const kbMicRef = useRef(new MicrophoneManager())
  const kbDetectorRef = useRef(new PitchDetector())
  const [showFingering] = useState(() => loadPracticePrefs().showFingering)
  const fingering = useMemo(() => suggestFingering(song.notes, system), [song.notes, system])
  const fingers = useMemo(() => (showFingering ? fingering.map(f => f?.finger ?? null) : undefined), [fingering, showFingering])

  const leftEvents = useMemo(() => songLeftEvents(song), [song])
  const leftAsNotes = useMemo(
    () => leftEvents.map((e, i): SongNote => ({ midiNote: i, startBeat: e.startBeat, durationBeats: e.durationBeats })),
    [leftEvents],
  )
  const hands = availableHands(song)
  const [heard, setHeard] = useState<Hands>(hands.includes('deux') ? 'deux' : hands[0])
  const withLeft = heard !== 'droite' && leftEvents.length > 0
  const withRight = heard !== 'gauche'

  const { isPlaying, isFinished, currentBeat, tempoMultiplier, play, stop, seek, setTempoMultiplier, totalBeats, beatRef, seekEpochRef } =
    usePlayerState(song, { endBeat: songEndBeat(song) })

  // Auto-start mic for keyboard display — shows played notes even before pressing Ecouter.
  useEffect(() => {
    const mic = kbMicRef.current
    const detector = kbDetectorRef.current
    mic.start()
      .then(ctx => {
        detector.start(ctx, mic.getSourceNode(), (note) => setLiveNote(note?.midiNote ?? null))
      })
      .catch(() => {})
    return () => { detector.stop(); mic.stop() }
  }, [])

  const handleStop = useCallback(() => {
    stop()
    synth.stopAll()
    setCountdown(null)
    setCurrentNote(null)
  }, [stop, synth])

  const handleSeek = useCallback((beat: number) => {
    synth.stopAll()
    setCurrentNote(null)
    seek(beat)
  }, [synth, seek])

  const handleStart = useCallback(() => {
    // Clear isFinished immediately so the finished overlay doesn't cover the countdown.
    stop()
    setCountdown(3)
    setCurrentNote(null)
    synth.stopAll()
    let count = 3
    const interval = setInterval(() => {
      count -= 1
      if (count <= 0) {
        clearInterval(interval)
        setCountdown(null)
        play()
      } else {
        setCountdown(count)
      }
    }, 1000)
  }, [stop, play, synth])

  const handleNoteAtLine = useCallback((note: SongNote) => {
    if (!withRight) return
    const durationS = (note.durationBeats * 60) / (song.bpm * tempoMultiplier)
    synth.playNote(note.midiNote, durationS)
    setCurrentNote(note)

    if (clearNoteTimer.current) clearTimeout(clearNoteTimer.current)
    clearNoteTimer.current = setTimeout(() => setCurrentNote(null), durationS * 1000 + 200)
  }, [synth, song.bpm, tempoMultiplier, withRight])

  const handleLeftAtLine = useCallback((note: SongNote) => {
    if (!withLeft) return
    const e = leftEvents[note.midiNote]
    const durationS = (e.durationBeats * 60) / (song.bpm * tempoMultiplier)
    const gain = e.kind === 'bass' || e.kind === 'counter' ? BASS_GAIN : CHORD_GAIN
    leftEventMidis(e).forEach(m => synth.playNote(m, durationS, gain))
  }, [withLeft, leftEvents, synth, song.bpm, tempoMultiplier])

  // Each note plays exactly once as it reaches the line (it used to restart every frame).
  useNoteCrossings(song.notes, isPlaying, beatRef, seekEpochRef, handleNoteAtLine)
  useNoteCrossings(leftAsNotes, isPlaying, beatRef, seekEpochRef, handleLeftAtLine)

  useEffect(() => {
    if (isFinished) synth.stopAll()
  }, [isFinished, synth])

  useEffect(() => {
    return () => {
      handleStop()
      synth.dispose()
      if (clearNoteTimer.current) clearTimeout(clearNoteTimer.current)
    }
  }, [handleStop, synth])

  const noteColor = currentNote ? midiToColor(currentNote.midiNote) : null
  // Next notes numbered on the keyboard, so the hand path can be watched while listening.
  const firstLeft = leftEvents.findIndex(e => e.startBeat >= currentBeat - 1e-3)
  const leftCues: LeftCue[] = firstLeft === -1 ? [] : leftEvents.slice(firstLeft, firstLeft + 3)
    .map(e => ({ kind: e.kind, column: e.column, finger: e.finger }))
  const firstUpcoming = withRight ? song.notes.findIndex(n => n.startBeat >= currentBeat - 1e-3) : -1
  const upcoming: UpcomingNote[] = firstUpcoming === -1 ? [] : song.notes.slice(firstUpcoming, firstUpcoming + 3).map((n, k) => {
    const f = fingering[firstUpcoming + k]
    return { midi: n.midiNote, ...(f ? { row: f.row, col: f.col } : {}), ...(f && showFingering ? { finger: f.finger } : {}) }
  })

  return (
    <div
      className="fixed inset-0 flex flex-col overflow-hidden"
      style={{ background: 'linear-gradient(160deg, #080810 0%, #0d0d18 50%, #080810 100%)' }}
    >
      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <header
        className="flex items-center gap-3 px-5 py-3 shrink-0 border-b z-40"
        style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(10,10,18,0.85)', backdropFilter: 'blur(12px)' }}
      >
        <button
          onClick={() => { handleStop(); onBack() }}
          className="w-9 h-9 flex items-center justify-center rounded-xl border text-gray-400 hover:text-white transition-all active:scale-90 text-lg"
          style={{ borderColor: 'rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.04)' }}
        >
          ←
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span
            className="text-sm font-bold uppercase tracking-widest text-gray-300 truncate"
            style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.25em' }}
          >
            {song.title}
          </span>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0"
            style={{
              background: 'rgba(99,102,241,0.12)',
              color: '#818cf8',
              border: '1px solid rgba(99,102,241,0.25)',
            }}
          >
            Écoute
          </span>
        </div>

        <div className="flex-1" />

        {hands.length > 1 && <HandsSelector value={heard} onChange={setHeard} available={hands} />}

        {/* Tempo controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTempoMultiplier(tempoMultiplier - TEMPO_STEP)}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-sm font-bold transition-colors"
            style={{ background: 'rgba(255,255,255,0.06)', color: '#9ca3af' }}
          >−</button>
          <span
            className="text-sm font-black w-10 text-center"
            style={{ fontFamily: "'JetBrains Mono', monospace", color: '#818cf8' }}
          >
            {Math.round(tempoMultiplier * 100)}%
          </span>
          <button
            onClick={() => setTempoMultiplier(tempoMultiplier + TEMPO_STEP)}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-sm font-bold transition-colors"
            style={{ background: 'rgba(255,255,255,0.06)', color: '#9ca3af' }}
          >+</button>
        </div>
      </header>

      {/* ── MAIN AREA ───────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── LEFT PANEL — bass side, when the left hand plays ─────────── */}
        {withLeft && (
          <aside className="shrink-0 border-r overflow-y-auto py-3 px-2" style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(8,8,18,0.95)' }}>
            <BassLayout cues={leftCues} showFingering={showFingering} focusColumns={[...new Set(leftEvents.map(e => e.column))]} />
          </aside>
        )}

        {/* ── LEFT COLUMN ─────────────────────────────────────────────── */}
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">

          {/* Falling notes */}
          <div className="flex-1 relative overflow-hidden" style={{ background: '#06060f' }}>
            <FallingNotes
              song={song}
              currentBeat={currentBeat}
              system={system}
              fingers={fingers}
              left={withLeft ? { events: leftEvents, showFingers: showFingering } : undefined}
              rightDimmed={!withRight}
            />
          </div>

          <ProgressBar
            currentBeat={currentBeat}
            totalBeats={totalBeats}
            bpm={song.bpm}
            tempoMultiplier={tempoMultiplier}
            onSeek={handleSeek}
            color="#818cf8"
          />

          {/* ── NOTE HERO ─────────────────────────────────────────────── */}
          <div
            className="shrink-0 flex items-center gap-6 px-8 py-5 border-t"
            style={{
              borderColor: 'rgba(255,255,255,0.06)',
              background: 'rgba(8,8,16,0.9)',
              minHeight: '5.5rem',
            }}
          >
            <div
              className="w-1 self-stretch rounded-full shrink-0 transition-all duration-200"
              style={{
                background: noteColor ?? 'rgba(255,255,255,0.08)',
                boxShadow: noteColor ? `0 0 16px ${noteColor}88` : 'none',
              }}
            />
            <div
              className="leading-none transition-all duration-150"
              style={{
                fontFamily: "'Barlow Condensed', sans-serif",
                fontSize: 'clamp(2.5rem, 5vw, 4rem)',
                fontWeight: 900,
                color: noteColor ?? '#374151',
                textShadow: noteColor ? `0 0 40px ${noteColor}66` : 'none',
                minWidth: '5ch',
              }}
            >
              {currentNote ? midiToFrenchNameWithOctave(currentNote.midiNote) : '—'}
            </div>
          </div>

          {/* ── CONTROLS ──────────────────────────────────────────────── */}
          <div
            className="shrink-0 flex items-center gap-3 px-6 py-4 border-t"
            style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(6,6,14,0.95)' }}
          >
            {!isPlaying && !isFinished && countdown === null ? (
              <button
                onClick={handleStart}
                className="flex-1 flex items-center justify-center gap-3 py-3.5 rounded-2xl font-black text-base uppercase tracking-wider transition-all active:scale-[0.98]"
                style={{
                  background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                  color: '#fff',
                  boxShadow: '0 0 24px rgba(99,102,241,0.3)',
                }}
              >
                <span>▶</span> Écouter
              </button>
            ) : isPlaying ? (
              <button
                onClick={handleStop}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold uppercase tracking-wider transition-all active:scale-[0.98] border"
                style={{
                  background: 'rgba(239,68,68,0.08)',
                  borderColor: 'rgba(239,68,68,0.2)',
                  color: '#f87171',
                }}
              >
                ⏸ Arrêter
              </button>
            ) : null}
          </div>
        </div>

        {/* ── RIGHT PANEL — vertical keyboard ─────────────────────────── */}
        <aside
          className="shrink-0 border-l flex flex-col gap-2"
          style={{
            width: '24rem',
            borderColor: 'rgba(255,255,255,0.06)',
            background: 'rgba(8,8,18,0.95)',
            padding: '1rem 0.75rem',
            boxShadow: '-1px 0 0 0 rgba(99,102,241,0.08)',
          }}
        >
          <div className="flex-1 min-h-0">
            <ButtonLayout
              system={system}
              activeMidi={liveNote ?? currentNote?.midiNote ?? null}
              upcoming={upcoming}
              orientation="vertical"
              fit
            />
          </div>
          <KeyboardLegend showFingering={showFingering} />
        </aside>
      </div>

      {/* ── COUNTDOWN OVERLAY ───────────────────────────────────────────── */}
      {countdown !== null && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 backdrop-blur-xl">
          <div className="relative">
            <span className="text-[12rem] font-black text-indigo-500 animate-ping absolute inset-0 flex items-center justify-center opacity-20">{countdown}</span>
            <span className="text-[12rem] font-black text-white relative z-10">{countdown}</span>
          </div>
        </div>
      )}

      {/* ── FINISHED OVERLAY ────────────────────────────────────────────── */}
      {isFinished && (
        <div className="fixed inset-0 bg-black/95 flex flex-col items-center justify-center z-50 gap-12 backdrop-blur-2xl p-6 text-center">
          <div className="animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="text-8xl mb-6">🎵</div>
            <h2
              className="text-7xl font-black text-white tracking-tighter mb-4"
              style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
            >
              TERMINÉ !
            </h2>
            <div className="h-1 w-24 bg-indigo-500 mx-auto rounded-full mb-8" />
            <p className="text-gray-400 text-xl max-w-xs mx-auto leading-relaxed">
              Tu as écouté <span className="text-white font-bold">{song.title}</span>. Prêt à l'essayer ?
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 w-full max-w-sm animate-in fade-in zoom-in duration-1000 delay-300">
            <button
              onClick={handleStart}
              className="flex-1 px-8 py-5 rounded-3xl font-black text-xl transition-all active:scale-95"
              style={{ background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: '#fff' }}
            >
              RÉÉCOUTER
            </button>
            <button
              onClick={() => { handleStop(); onBack() }}
              className="flex-1 px-8 py-5 rounded-3xl font-bold text-xl transition-all active:scale-95 border"
              style={{ background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.1)', color: '#fff' }}
            >
              RETOUR
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
