/**
 * @file KeyboardLegend.tsx
 * @description One-line key under the keyboard explaining the badges, because the same
 * digits 1–5 can mean a finger or an order depending on the « Doigtés » switch.
 */

const DOT = 'inline-block w-2.5 h-2.5 rounded-full align-middle'

export default function KeyboardLegend({ showFingering }: { showFingering: boolean }) {
  return (
    <p className="shrink-0 text-[11px] leading-snug text-gray-500 text-center">
      {showFingering
        ? <>Chiffre = doigt conseillé : <b className="text-gray-300">2</b> index · 3 majeur · 4 annulaire · <b className="text-gray-300">5</b> auriculaire</>
        : <>Chiffre = ordre des prochaines notes</>}
      <br />
      <span className={DOT} style={{ background: '#F59E0B' }} /> maintenant{' '}
      <span className={DOT} style={{ background: '#E5E7EB' }} /> ensuite{' '}
      <span className={DOT} style={{ background: '#6B7280' }} /> après
    </p>
  )
}
