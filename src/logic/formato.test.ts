import { describe, expect, it } from 'vitest'
import type { Team } from '../data/types'
import { buildFixture } from './fixture'
import { JUGADORES_MAX, JUGADORES_MIN, esCantidadValida, formatoDe } from './formato'

const equipos = (n: number): Team[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `t${i}`,
    playerIds: ['a', 'b'],
    name: '',
    color: 'lima',
  }))

describe('esCantidadValida', () => {
  it('se juega con 4, 6 u 8', () => {
    for (const n of [4, 6, 8]) expect(esCantidadValida(n)).toBe(true)
  })

  it('rechaza impares, menos de 4 y más de 8', () => {
    for (const n of [-4, 0, 2, 5, 7, 10, 4.5]) expect(esCantidadValida(n)).toBe(false)
  })
})

describe('formatoDe', () => {
  it.each([
    [4, 2, 3, 3, 1],
    [6, 3, 3, 3, 1],
    [8, 4, 3, 6, 2],
  ] as const)('%i jugadores: %i parejas, %i rondas, %i partidos, %i cancha/s', (n, parejas, rondas, partidos, canchas) => {
    expect(formatoDe(n)).toMatchObject({ parejas, rondas, partidos, canchas })
  })

  it('las cifras salen del fixture real (no de una tabla aparte)', () => {
    for (let n = JUGADORES_MIN; n <= JUGADORES_MAX; n += 2) {
      const f = formatoDe(n)
      const partidos = buildFixture(equipos(f.parejas))
      expect(f.partidos).toBe(partidos.length)
      expect(f.rondas).toBe(new Set(partidos.map(m => m.round)).size)
      expect(f.canchas).toBe(new Set(partidos.map(m => m.court)).size)
      expect(f.descripcion).not.toBe('')
    }
  })

  it('con una cantidad que no se juega, error', () => {
    expect(() => formatoDe(5)).toThrow()
  })

  it('límites: de 4 a 8', () => {
    expect(JUGADORES_MIN).toBe(4)
    expect(JUGADORES_MAX).toBe(8)
  })
})
