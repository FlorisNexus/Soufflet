/**
 * @file Player.tsx
 * @description Song-learning screen; full-screen dark-studio layout matching FreePlay.
 * Left panel (songs with a left-hand part): the bass side with the next buttons.
 * Centre: falling notes + progress + practice controls. Right panel: vertical keyboard
 * with the next notes numbered. All session logic lives in usePracticeSession; the hand
 * selector remounts the session, so switching hands starts afresh.
 */

import { useState } from 'react'

import type { Song } from '../songs/schema'
import type { AccordionSystem } from '../constants/layouts'
import { midiToFrenchNameWithOctave } from '../constants/notes'
import { usePracticeSession } from '../hooks/usePracticeSession'
import ButtonLayout from '../display/ButtonLayout'
import FallingNotes from '../display/FallingNotes'
import FeedbackOverlay from '../display/FeedbackOverlay'
import ProgressBar from '../display/ProgressBar'
import PracticeBar from '../display/PracticeBar'
import KeyboardLegend from '../display/KeyboardLegend'
import { CountdownOverlay, FinishedOverlay, PassToast } from '../display/PlayerOverlays'
import { buildDrill } from '../practice/drill'
import BassLayout from '../display/BassLayout'
import HandsSelector from '../display/HandsSelector'
import { buttonInstruction } from '../display/leftLane'
import { availableHands, type Hands } from '../practice/hands'

type Props = {
  song: Song
  system: AccordionSystem
  onBack: () => void
  /** Opens another song in the Player (used for the targeted exercise). */
  onPlaySong?: (song: Song) => void
  /** Hand(s) to start with (the learning path sets it per step). */
  initialHands?: Hands
}

const LABEL = 'text-[10px] font-black uppercase tracking-widest text-gray-600'
const CONDENSED = { fontFamily: "'Barlow Condensed', sans-serif" }

export default function Player(props: Props) {
  const hands = availableHands(props.song)
  const [current, setCurrent] = useState<Hands>(
    props.initialHands && hands.includes(props.initialHands) ? props.initialHands : hands[0],
  )
  return <PlayerSession key={current} {...props} hands={current} available={hands} onHandsChange={setCurrent} />
}

type SessionProps = Props & { hands: Hands; available: Hands[]; onHandsChange: (h: Hands) => void }

function PlayerSession({ song, system, onBack, onPlaySong, hands, available, onHandsChange }: SessionProps) {
  const s = usePracticeSession(song, system, hands)
  const { isPlaying, currentBeat, tempoMultiplier, totalBeats } = s.clock
  const { isListening, detectedNote, error } = s.audio
  const judged = s.summary.hits + s.summary.misses
  const showLeft = hands !== 'droite' && s.leftEvents.length > 0
  // The note (or bass/chord button) to play next, as a name.
  const nextName = s.leftOnly
    ? (s.leftCues[0] ? buttonInstruction(s.leftCues[0].kind, s.leftCues[0].column) : undefined)
    : (s.upcoming[0] ? midiToFrenchNameWithOctave(s.upcoming[0].midi) : undefined)

  const quit = () => { s.halt(); onBack() }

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
          onClick={quit}
          aria-label="Retour"
          className="w-9 h-9 flex items-center justify-center rounded-xl border text-gray-400 hover:text-white transition-all active:scale-90 text-lg"
          style={{ borderColor: 'rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.04)' }}
        >
          ←
        </button>
        <span className="text-sm font-bold uppercase text-gray-300 truncate" style={{ ...CONDENSED, letterSpacing: '0.25em' }}>
          {song.title}
        </span>
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0"
          style={{
            background: isListening ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.06)',
            color: isListening ? '#4ade80' : '#6b7280',
            border: `1px solid ${isListening ? 'rgba(34,197,94,0.25)' : 'rgba(255,255,255,0.08)'}`,
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: isListening ? '#4ade80' : '#374151' }} />
          {isListening ? 'Micro actif' : 'Micro coupé'}
        </span>
        <div className="flex-1" />
        {s.precision !== null && (
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg shrink-0"
            style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)' }}
          >
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">
              {s.prefs.waitMode ? 'Du 1er coup' : 'Précision'}
            </span>
            <span className="text-sm font-black" style={{ fontFamily: "'JetBrains Mono', monospace", color: '#f59e0b' }}>
              {Math.round(s.precision * 100)}%
            </span>
          </div>
        )}
      </header>

      {error && (
        <div className="shrink-0 px-5 py-2 text-sm font-bold text-red-300 bg-red-950/60 border-b border-red-900/50">
          Micro indisponible ({error}) — autorise le micro dans le navigateur pour que tes notes soient entendues.
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {/* ── LEFT PANEL — bass side ───────────────────────────────────── */}
        {showLeft && (
          <aside className="shrink-0 border-r overflow-y-auto py-3 px-2" style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(8,8,18,0.95)' }}>
            <BassLayout
              cues={s.leftCues}
              activeCode={s.leftCode}
              showFingering={s.prefs.showFingering}
              focusColumns={[...new Set(s.leftEvents.map(e => e.column))]}
            />
          </aside>
        )}
        {/* ── LEFT COLUMN ─────────────────────────────────────────────── */}
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <div className="flex-1 relative overflow-hidden" style={{ background: '#06060f' }}>
            <FallingNotes
              song={song}
              currentBeat={currentBeat}
              system={system}
              verdicts={s.leftOnly ? undefined : s.judge.verdicts}
              waitingIndex={s.leftOnly ? -1 : s.waitingIndex}
              fingers={s.fingers}
              left={showLeft ? {
                events: s.leftEvents,
                verdicts: s.leftOnly ? s.judge.verdicts : undefined,
                waitingIndex: s.leftOnly ? s.waitingIndex : -1,
                showFingers: s.prefs.showFingering,
              } : undefined}
              rightDimmed={s.leftOnly}
            />
            <FeedbackOverlay result={s.feedback?.result ?? null} expectedName={s.feedback?.expectedName} playedName={s.feedback?.playedName} detail={s.feedback?.detail} />
            {s.lapToast && <PassToast lap={s.lapToast.lap} result={s.lapToast.result} />}
            {s.waitingIndex !== -1 && nextName !== undefined && (
              <div
                className="absolute bottom-10 left-1/2 -translate-x-1/2 px-5 py-2 rounded-2xl text-lg font-black pointer-events-none animate-pulse"
                style={{ background: 'rgba(245,158,11,0.15)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.4)' }}
              >
                ✋ Joue {nextName}
              </div>
            )}
          </div>

          <ProgressBar
            currentBeat={currentBeat}
            totalBeats={totalBeats}
            bpm={song.bpm}
            tempoMultiplier={tempoMultiplier}
            onSeek={s.handleSeek}
            color="#f59e0b"
            loop={s.loop}
            loopDraftStart={s.loopDraft}
          />

          {/* ── STATS + PRACTICE CONTROLS ─────────────────────────────── */}
          <div
            className="shrink-0 flex flex-wrap items-end gap-x-6 gap-y-3 px-6 py-3 border-t"
            style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(8,8,16,0.9)' }}
          >
            <div className="flex flex-col gap-0.5 min-w-[5.5rem]">
              <span className={LABEL}>{s.prefs.waitMode ? 'Notes jouées' : 'Notes justes'}</span>
              <span className="text-xl font-black text-gray-200" style={CONDENSED}>
                {s.prefs.waitMode
                  ? `${s.summary.hits} / ${s.summary.armed}`
                  : judged > 0 ? `${s.summary.hits} / ${judged}` : '—'}
              </span>
            </div>
            {s.prefs.waitMode && (
              <div className="flex flex-col gap-0.5">
                <span className={LABEL}>Fausses notes</span>
                <span className="text-xl font-black text-gray-200" style={CONDENSED}>{s.summary.wrongNotes}</span>
              </div>
            )}
            {available.length > 1 && <HandsSelector value={hands} onChange={onHandsChange} available={available} />}
            <PracticeBar
              waitMode={s.prefs.waitMode}
              onWaitModeChange={waitMode => s.updatePrefs({ waitMode })}
              tempo={tempoMultiplier}
              onTempoStep={s.tempoStep}
              autoTempo={s.prefs.autoTempo}
              onAutoTempoChange={autoTempo => s.updatePrefs({ autoTempo })}
              showFingering={s.prefs.showFingering}
              onShowFingeringChange={showFingering => s.updatePrefs({ showFingering })}
              metronome={s.prefs.metronome}
              onMetronomeChange={metronome => s.updatePrefs({ metronome })}
              loopState={s.loopState}
              laps={s.laps}
              onLoopClick={s.handleLoopClick}
              onLoopClear={s.handleLoopClear}
            />
            <div className="flex-1" />
            {nextName !== undefined && (
              <div
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#6b7280' }}
              >
                <span>Prochaine :</span>
                <span style={{ color: '#e5e7eb' }}>{nextName}</span>
              </div>
            )}
          </div>

          {/* ── START / STOP ──────────────────────────────────────────── */}
          <div className="shrink-0 flex items-center gap-3 px-6 py-3 border-t" style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(6,6,14,0.95)' }}>
            {isPlaying ? (
              <button
                onClick={s.halt}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-bold uppercase tracking-wider transition-all active:scale-[0.98] border"
                style={{ background: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.2)', color: '#f87171' }}
              >
                ⏸ Arrêter <span className="opacity-60 normal-case font-normal">(espace)</span>
              </button>
            ) : (
              <button
                onClick={s.start}
                className="flex-1 flex items-center justify-center gap-3 py-3.5 rounded-2xl font-black text-base uppercase tracking-wider transition-all active:scale-[0.98]"
                style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#000', boxShadow: '0 0 24px rgba(245,158,11,0.3)' }}
              >
                ▶ {s.loop ? 'Travailler le passage' : 'Démarrer'} <span className="opacity-60 normal-case font-bold text-sm">(espace)</span>
              </button>
            )}
          </div>
        </div>

        {/* ── RIGHT PANEL — vertical keyboard, scaled to fit ────────────── */}
        <aside
          className="shrink-0 border-l flex flex-col gap-2"
          style={{ width: '24rem', borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(8,8,18,0.95)', padding: '0.75rem' }}
        >
          <div className="flex-1 min-h-0">
            <ButtonLayout
              system={system}
              activeMidi={detectedNote?.midiNote ?? null}
              upcoming={s.upcoming}
              orientation="vertical"
              fit
            />
          </div>
          <KeyboardLegend showFingering={s.prefs.showFingering} />
        </aside>
      </div>

      {s.countdown !== null && <CountdownOverlay count={s.countdown} />}
      {s.finalResult && (
        <FinishedOverlay
          title={song.title}
          result={s.finalResult}
          onRetry={s.start}
          onQuit={quit}
          onDrill={onPlaySong && s.finalResult.weakNotes?.length
            ? () => onPlaySong(buildDrill(s.finalResult!.weakNotes!.map(n => n.midi), system))
            : undefined}
        />
      )}
    </div>
  )
}
