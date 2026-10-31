/**
 * @file songLoader.ts
 * @description Build-time import and validation of song library JSON files
 * (songs for the library grid, exercises for the learning path).
 */

import type { Song } from './schema'
import auClairDeLaLune from './library/au-clair-de-la-lune.json'
import frereJacques from './library/frere-jacques.json'
import joyeuxAnniversaire from './library/joyeux-anniversaire.json'
import douceNuit from './library/douce-nuit.json'
import laMarseillaise from './library/la-marseillaise.json'
import laBambaIntro from './library/la-bamba-intro.json'
import valseMusette from './library/valse-musette.json'
import odeALaJoie from './library/ode-a-la-joie.json'
import tarantella from './library/tarantella.json'
import toZanarkand from './library/to-zanarkand.json'
import erika from './library/erika.json'
import exTroisVoisins from './exercises/ex-trois-voisins.json'
import exCinqNotes from './exercises/ex-cinq-notes.json'
import exGammeDo from './exercises/ex-gamme-do.json'
import exArpegeDo from './exercises/ex-arpege-do.json'
import exUneRangee from './exercises/ex-une-rangee.json'
import exChromatique from './exercises/ex-chromatique.json'
import exArpegeSol from './exercises/ex-arpege-sol.json'
import exPhraseMusette from './exercises/ex-phrase-musette.json'
import exMgDo from './exercises/ex-mg-do.json'
import exMgDoSol7 from './exercises/ex-mg-do-sol7.json'
import exMgDoFaSol7 from './exercises/ex-mg-do-fa-sol7.json'
import exMgValse from './exercises/ex-mg-valse.json'
import exMgBasseAlternee from './exercises/ex-mg-basse-alternee.json'

/**
 * Validates a raw object against the Song schema.
 * @throws Error if the data is invalid.
 * @param data - The raw JSON data.
 * @returns The validated Song object.
 */
function assertSong(data: unknown): Song {
  const s = data as Song
  if (!s.id || !s.title || !s.bpm || !Array.isArray(s.notes) || (s.notes.length === 0 && !s.chords?.length)) {
    throw new Error(`Invalid song data: ${JSON.stringify(data).slice(0, 100)}`)
  }
  return s
}

/**
 * The complete collection of available songs.
 */
export const SONGS: Song[] = [
  assertSong(auClairDeLaLune),
  assertSong(frereJacques),
  assertSong(joyeuxAnniversaire),
  assertSong(douceNuit),
  assertSong(laMarseillaise),
  assertSong(laBambaIntro),
  assertSong(valseMusette),
  assertSong(odeALaJoie),
  assertSong(tarantella),
  assertSong(toZanarkand),
  assertSong(erika),
]

/**
 * Short technical exercises of the learning path (see path.ts), easiest first.
 * They are ordinary songs, so the Player, wait mode, loop and auto tempo all apply.
 */
export const EXERCISES: Song[] = [
  assertSong(exTroisVoisins),
  assertSong(exCinqNotes),
  assertSong(exGammeDo),
  assertSong(exArpegeDo),
  assertSong(exUneRangee),
  assertSong(exChromatique),
  assertSong(exArpegeSol),
  assertSong(exPhraseMusette),
  assertSong(exMgDo),
  assertSong(exMgDoSol7),
  assertSong(exMgDoFaSol7),
  assertSong(exMgValse),
  assertSong(exMgBasseAlternee),
]

/**
 * Finds a song or an exercise by its unique ID.
 * @param id - The song ID to search for.
 * @returns The Song object if found, otherwise undefined.
 */
export function getSongById(id: string): Song | undefined {
  return SONGS.find(s => s.id === id) ?? EXERCISES.find(s => s.id === id)
}
