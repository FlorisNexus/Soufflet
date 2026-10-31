/**
 * @file Home.tsx
 * @description Song picker screen; shows all available songs with progress indicators.
 */

import { useState } from 'react'
import { SONGS } from '../songs/songLoader'
import { progressStore } from '../store/progressStore'
import type { Song } from '../songs/schema'
import PathSection from '../display/PathSection'
import DailySession from '../display/DailySession'
import type { AccordionSystem } from '../constants/layouts'
import type { Hands } from '../practice/hands'

type Props = {
  /** `hands` comes from a learning-path step that is about one hand (or both). */
  onPlay: (song: Song, hands?: Hands) => void
  onListen: (song: Song) => void
  onFreePlay: () => void
  onRecalibrate: () => void
  /** Opens « Mes progrès ». */
  onProgress: () => void
  system: AccordionSystem
}

/**
 * Presentational component for displaying star rating achievement.
 */
function StarRating({ stars }: { stars: number }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} className={`text-xl ${i <= stars ? 'text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]' : 'text-gray-700'}`}>
          ★
        </span>
      ))}
    </div>
  )
}

/**
 * Main entrance screen for the application.
 * Displays a grid of song cards with their titles, BPMs, and user progress.
 */
export default function Home({ onPlay, onListen, onFreePlay, onRecalibrate, onProgress, system }: Props) {
  // forceRender used to refresh progress indicators after returning from player
  const [, forceRender] = useState(0)

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6 selection:bg-amber-500/30">
      <div className="w-full max-w-4xl animate-in fade-in slide-in-from-top-4 duration-700">
        {/* Header Section */}
        <header className="mb-16 text-center">
          <div className="inline-block p-4 rounded-3xl bg-amber-500/10 border border-amber-500/20 mb-6 animate-bounce duration-[3000ms]">
            <span className="text-6xl">🪗</span>
          </div>
          <h1 className="text-7xl font-black text-white tracking-tighter mb-4">
            Soufflet
          </h1>
          <p className="text-gray-400 text-xl font-medium max-w-md mx-auto leading-relaxed">
            Apprends l'accordéon chromatique <span className="text-amber-500">sans solfège</span>, par l'écoute et le jeu.
          </p>
        </header>

        {/* Today's practice, composed from progress */}
        <DailySession system={system} onPlay={onPlay} onProgress={onProgress} />

        {/* Free Play entry */}
        <button
          onClick={onFreePlay}
          className="w-full mb-8 group relative bg-gradient-to-br from-amber-500/20 to-amber-600/10 hover:from-amber-500/30 hover:to-amber-600/20 rounded-[2.5rem] p-6 text-left border border-amber-500/30 hover:border-amber-500/60 transition-all active:scale-[0.99] shadow-xl"
        >
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 bg-amber-500 rounded-2xl flex items-center justify-center text-3xl shadow-lg shadow-amber-500/30 group-hover:scale-110 transition-transform">
              🎤
            </div>
            <div className="flex-1">
              <h3 className="font-black text-2xl mb-1 text-amber-300">Mode libre</h3>
              <p className="text-gray-400 text-sm">
                Joue ce que tu veux — l'app te dit la note et où elle se trouve sur le clavier.
              </p>
            </div>
            <span className="text-3xl text-amber-400">→</span>
          </div>
        </button>

        {/* Learning path: exercises before songs */}
        <PathSection onPlay={onPlay} onListen={onListen} />

        {/* Song Library Grid */}
        <h2 className="text-2xl font-black text-white mb-4 px-1">🎵 Morceaux</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SONGS.map((song, index) => {
            const plays = progressStore.getPlays(song.id)
            const bestStars = progressStore.getBestStars(song.id)

            return (
              <div
                key={song.id}
                style={{ animationDelay: `${index * 100}ms` }}
                className="group relative bg-gray-900 hover:bg-gray-800 rounded-[2.5rem] p-8
                           border border-white/5 hover:border-white/10 transition-all
                           shadow-xl animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both"
              >
                <div className="absolute top-6 right-8 text-gray-800 text-5xl font-black">
                  {index + 1}
                </div>

                <div className="relative z-10">
                  <div className="w-14 h-14 bg-gray-800 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
                    <span className="text-2xl">🎵</span>
                  </div>

                  <h3 className="font-black text-2xl mb-1 leading-tight text-white">
                    {song.title}
                  </h3>

                  <div className="flex items-center gap-2 mb-6">
                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-500 py-0.5 px-2 bg-black/30 rounded-md">
                      {song.bpm} BPM
                    </span>
                    {plays > 0 && (
                      <span className="text-[10px] font-black uppercase tracking-widest text-amber-500/80">
                        Joué {plays}×
                      </span>
                    )}
                  </div>

                  <div className="pt-6 border-t border-white/5 flex items-center gap-2">
                    <StarRating stars={bestStars} />
                    <div className="flex-1" />
                    {/* Listen: hear the melody before playing */}
                    <button
                      onClick={() => onListen(song)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black uppercase tracking-wide transition-all active:scale-95 border"
                      style={{
                        background: 'rgba(99,102,241,0.08)',
                        borderColor: 'rgba(99,102,241,0.25)',
                        color: '#818cf8',
                      }}
                    >
                      👂 Écouter
                    </button>
                    {/* Play: practice with microphone */}
                    <button
                      onClick={() => { onPlay(song); forceRender(n => n + 1) }}
                      className="w-10 h-10 rounded-full flex items-center justify-center font-black text-lg transition-all active:scale-95"
                      style={{
                        background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                        color: '#000',
                      }}
                    >
                      →
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer info */}
        <footer className="mt-20 text-center text-gray-600 font-bold text-sm tracking-widest uppercase">
          FlorisNexus &copy; 2026 — Chromatic Button Accordion Trainer
        </footer>

        <div className="text-center mt-4">
          <button
            onClick={onRecalibrate}
            className="text-xs text-gray-600 hover:text-amber-400 uppercase tracking-widest font-bold transition-colors"
          >
            ⚙ Recalibrer le clavier
          </button>
        </div>
      </div>
    </div>
  )
}
