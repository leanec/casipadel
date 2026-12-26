import type { Match, Team } from '../data/types'

/**
 * Partidos de la jornada según cuántas parejas se sortearon.
 *
 * Con 4 equipos es la tabla Berger fija de siempre, en 2 canchas: cada par de
 * equipos se enfrenta exactamente una vez
 *   R1: A-B (c1)  C-D (c2)
 *   R2: A-C (c1)  B-D (c2)
 *   R3: A-D (c2)  B-C (c1)
 *
 * Con 3 equipos (6 jugadores) sobra una cancha: todos contra todos de a un
 * partido por ronda y cada pareja descansa una ronda.
 *
 * Con 2 equipos (4 jugadores) no hay todos contra todos que valga: juegan una
 * serie de 3 partidos, al mejor de 3. Los ids llevan #2 y #3 porque las parejas
 * se cruzan más de una vez.
 */
export function buildFixture(teams: Team[]): Match[] {
  const mk = (
    round: 1 | 2 | 3,
    court: 1 | 2,
    teamAId: string,
    teamBId: string,
    id = `${teamAId}vs${teamBId}`,
  ): Match => ({ id, round, court, teamAId, teamBId })

  const ids = teams.map(t => t.id)
  if (ids.length === 4) {
    const [A, B, C, D] = ids
    return [
      mk(1, 1, A, B),
      mk(1, 2, C, D),
      mk(2, 1, A, C),
      mk(2, 2, B, D),
      mk(3, 1, B, C),
      mk(3, 2, A, D),
    ]
  }
  if (ids.length === 3) {
    const [A, B, C] = ids
    return [
      mk(1, 1, A, B), // descansa C
      mk(2, 1, A, C), // descansa B
      mk(3, 1, B, C), // descansa A
    ]
  }
  if (ids.length === 2) {
    const [A, B] = ids
    return [mk(1, 1, A, B), mk(2, 1, A, B, `${A}vs${B}#2`), mk(3, 1, A, B, `${A}vs${B}#3`)]
  }
  throw new Error('El fixture necesita 2, 3 o 4 equipos')
}
