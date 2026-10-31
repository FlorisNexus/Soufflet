// useLeftHand.ts — microphone + LeftHandDetector while the left hand is practised.
// The code heard is written to a ref straight from the audio callback (the judge polls
// it) and mirrored in state only when it changes (the bass panel lights the button).

import { useEffect, useRef, useState } from 'react'
import { MicrophoneManager } from '../audio/MicrophoneManager'
import { LeftHandDetector } from '../audio/LeftHandDetector'

export function useLeftHand(active: boolean) {
  const codeRef = useRef<number | null>(null)
  const [code, setCode] = useState<number | null>(null)

  useEffect(() => {
    if (!active) return
    const mic = new MicrophoneManager()
    const detector = new LeftHandDetector()
    let cancelled = false
    mic.start()
      .then(() => {
        const stream = mic.getStream()
        if (cancelled || !stream) return
        detector.start(stream, c => {
          if (codeRef.current === c) return
          codeRef.current = c
          setCode(c)
        })
      })
      .catch(() => { /* no microphone: nothing is heard */ })
    return () => {
      cancelled = true
      detector.stop()
      mic.stop()
      codeRef.current = null
    }
  }, [active])

  return { codeRef, code: active ? code : null }
}
