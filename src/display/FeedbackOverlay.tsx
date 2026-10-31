/**
 * @file FeedbackOverlay.tsx
 * @description Brief visual feedback on note hit/miss.
 */

type Props = {
  /** The result of the note evaluation */
  result: 'correct' | 'wrong' | null
  /** The name of the expected note (shown on error) */
  expectedName?: string
  /** The wrong note that was heard, if any (shown next to the expected one) */
  playedName?: string
  /** Extra word on a correct note ("un peu tard"). */
  detail?: string
}

/**
 * Component that displays a discreet visual indicator of the user's performance.
 * Updated to be non-blocking and more professional.
 */
export default function FeedbackOverlay({ result, expectedName, playedName, detail }: Props) {
  if (!result) return null

  // Use a smaller, floating indicator instead of a full-screen overlay
  const isCorrect = result === 'correct'
  const bgColor = isCorrect ? 'bg-green-500/90' : 'bg-red-500/90'
  const icon = isCorrect ? '✓' : '✗'

  return (
    <div
      className={`absolute top-0 right-0 m-4 pointer-events-none ${bgColor} backdrop-blur-md 
                  flex items-center gap-3 px-6 py-3 rounded-2xl shadow-2xl 
                  animate-in fade-in zoom-in duration-200 border border-white/20`}
    >
      <span className="text-2xl font-black text-white leading-none">{icon}</span>
      {isCorrect && detail && <span className="text-sm font-bold text-white/90">{detail}</span>}
      {!isCorrect && playedName && (
        <div className="flex flex-col leading-tight">
          <span className="text-[10px] uppercase font-bold text-white/70 tracking-widest">Joué</span>
          <span className="text-lg font-black text-white">{playedName}</span>
        </div>
      )}
      {!isCorrect && expectedName && (
        <div className="flex flex-col leading-tight">
          <span className="text-[10px] uppercase font-bold text-white/70 tracking-widest">Attendu</span>
          <span className="text-lg font-black text-white">{expectedName}</span>
        </div>
      )}
    </div>
  )
}
