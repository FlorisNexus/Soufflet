// App.tsx — root component; gates the app on calibration and routes between
// Home, Player, Listen, FreePlay, and Calibration.
// Single-page app: no router library — the active view is derived from local state.
// WHY: keeps bundle small and routing logic obvious. With only 5 views, a router
// is overkill.
import { useState } from 'react'
import Home from './pages/Home'
import Player from './pages/Player'
import Listen from './pages/Listen'
import FreePlay from './pages/FreePlay'
import Progress from './pages/Progress'
import Calibration from './pages/Calibration'
import { useCalibration } from './hooks/useCalibration'
import type { Song } from './songs/schema'
import type { Hands } from './practice/hands'

type View = 'home' | 'player' | 'listen' | 'free' | 'progress'

export default function App() {
  const { status, calibration, saveCalibration, clearCalibration } = useCalibration()
  const [view, setView] = useState<View>('home')
  const [activeSong, setActiveSong] = useState<Song | null>(null)
  // Bumped on every song opened: the Player is remounted even when ids repeat (drills).
  const [playKey, setPlayKey] = useState(0)
  const [playHands, setPlayHands] = useState<Hands | undefined>(undefined)
  const openPlayer = (song: Song, hands?: Hands) => {
    setActiveSong(song)
    setPlayHands(hands)
    setPlayKey(k => k + 1)
    setView('player')
  }

  // Calibration gate. Status is computed synchronously from localStorage on
  // first render so there is no loading flicker.
  if (status !== 'set' || !calibration) {
    return <Calibration onConfirmed={saveCalibration} />
  }

  if (view === 'player' && activeSong) {
    return (
      <Player
        key={playKey}
        song={activeSong}
        system={calibration.system}
        onBack={() => { setActiveSong(null); setView('home') }}
        onPlaySong={song => openPlayer(song)}
        initialHands={playHands}
      />
    )
  }

  if (view === 'listen' && activeSong) {
    return (
      <Listen
        song={activeSong}
        system={calibration.system}
        onBack={() => { setActiveSong(null); setView('home') }}
      />
    )
  }

  if (view === 'progress') {
    return <Progress onBack={() => setView('home')} />
  }

  if (view === 'free') {
    return (
      <FreePlay
        system={calibration.system}
        onBack={() => setView('home')}
        onRecalibrate={() => { clearCalibration(); setView('home') }}
      />
    )
  }

  return (
    <Home
      onPlay={openPlayer}
      onListen={song => { setActiveSong(song); setView('listen') }}
      onFreePlay={() => setView('free')}
      onRecalibrate={clearCalibration}
      onProgress={() => setView('progress')}
      system={calibration.system}
    />
  )
}
