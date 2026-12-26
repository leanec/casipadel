import type { Team } from '../data/types'
import { buildFixture } from './fixture'

/**
 * Qué jornada sale de cada cantidad de jugadores. Las parejas son de a 2 y
 * hay 2 canchas, así que se juega con 4, 6 u 8. Las cifras (rondas, partidos,
 * canchas) salen del fixture real: acá solo se elige la cantidad.
 */

export const JUGADORES_MIN = 4
export const JUGADORES_MAX = 8

export function esCantidadValida(jugadores: number): boolean {
  return jugadores >= JUGADORES_MIN && jugadores <= JUGADORES_MAX && jugadores % 2 === 0
}

export interface FormatoJornada {
  parejas: number
  rondas: number
  partidos: number
  canchas: number
  /** Una línea para la pantalla de sorteo */
  descripcion: string
}

const DESCRIPCION: Record<number, string> = {
  4: '2 parejas · serie de 3 partidos · 1 cancha',
  6: '3 parejas · todos contra todos · 1 cancha · cada pareja descansa una ronda',
  8: '4 parejas · todos contra todos en 3 rondas · 2 canchas',
}

export function formatoDe(jugadores: number): FormatoJornada {
  if (!esCantidadValida(jugadores)) throw new Error('La jornada se juega con 4, 6 u 8 jugadores')
  const parejas = jugadores / 2
  const dePrueba: Team[] = Array.from({ length: parejas }, (_, i) => ({
    id: `pareja-${i}`,
    playerIds: ['a', 'b'],
    name: '',
    color: 'lima',
  }))
  const partidos = buildFixture(dePrueba)
  return {
    parejas,
    rondas: new Set(partidos.map(m => m.round)).size,
    partidos: partidos.length,
    canchas: new Set(partidos.map(m => m.court)).size,
    descripcion: DESCRIPCION[jugadores],
  }
}
