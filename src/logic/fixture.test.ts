import { describe, expect, it } from 'vitest'
import type { Match, Team, TeamColor } from '../data/types'
import { buildFixture } from './fixture'

const COLORS: TeamColor[] = ['lima', 'cian', 'magenta', 'naranja', 'naranja']

function makeTeams(n = 4): Team[] {
  return ['A', 'B', 'C', 'D', 'E'].slice(0, n).map((label, i) => ({
    id: label,
    playerIds: [`p${i * 2}`, `p${i * 2 + 1}`],
    name: `Equipo ${label}`,
    color: COLORS[i],
  }))
}

/** Un renglón por partido: "R1 A-B(c1)" */
const plano = (matches: Match[]) =>
  matches.map(m => `R${m.round} ${m.teamAId}-${m.teamBId}(c${m.court})`)

describe('buildFixture con 4 equipos (8 jugadores)', () => {
  const matches = buildFixture(makeTeams())

  it('genera 6 partidos', () => {
    expect(matches).toHaveLength(6)
  })

  it('cada par de equipos se enfrenta exactamente una vez', () => {
    const pairs = matches.map(m => [m.teamAId, m.teamBId].sort().join(''))
    expect(new Set(pairs).size).toBe(6)
    expect(pairs.sort()).toEqual(['AB', 'AC', 'AD', 'BC', 'BD', 'CD'])
  })

  it('cada ronda tiene 2 partidos, uno por cancha', () => {
    for (const round of [1, 2, 3] as const) {
      const roundMatches = matches.filter(m => m.round === round)
      expect(roundMatches).toHaveLength(2)
      expect(new Set(roundMatches.map(m => m.court)).size).toBe(2)
    }
  })

  it('es la tabla de siempre: no se movió ni un partido ni un id', () => {
    expect(plano(matches)).toEqual([
      'R1 A-B(c1)',
      'R1 C-D(c2)',
      'R2 A-C(c1)',
      'R2 B-D(c2)',
      'R3 B-C(c1)',
      'R3 A-D(c2)',
    ])
    expect(matches.map(m => m.id)).toEqual(['AvsB', 'CvsD', 'AvsC', 'BvsD', 'BvsC', 'AvsD'])
  })
})

describe('buildFixture con 3 equipos (6 jugadores)', () => {
  const matches = buildFixture(makeTeams(3))
  /** En qué ronda no juega cada equipo (su descanso) */
  const descansoDe = (id: string) =>
    [1, 2, 3].find(
      r => !matches.some(m => m.round === r && (m.teamAId === id || m.teamBId === id)),
    )

  it('genera 3 partidos, uno por ronda, todos en la cancha 1', () => {
    expect(matches).toHaveLength(3)
    expect(matches.map(m => m.round)).toEqual([1, 2, 3])
    expect(matches.every(m => m.court === 1)).toBe(true)
  })

  it('todos contra todos: cada par una sola vez y cada pareja descansa una ronda', () => {
    const pairs = matches.map(m => [m.teamAId, m.teamBId].sort().join(''))
    expect(pairs.sort()).toEqual(['AB', 'AC', 'BC'])
    expect([descansoDe('A'), descansoDe('B'), descansoDe('C')].sort()).toEqual([1, 2, 3])
  })

  it('ids únicos', () => {
    expect(new Set(matches.map(m => m.id)).size).toBe(3)
  })
})

describe('buildFixture con 2 equipos (4 jugadores)', () => {
  const matches = buildFixture(makeTeams(2))

  it('es una serie de 3 partidos entre las mismas parejas, en la cancha 1', () => {
    expect(matches).toHaveLength(3)
    expect(matches.map(m => m.round)).toEqual([1, 2, 3])
    expect(matches.every(m => m.court === 1 && m.teamAId === 'A' && m.teamBId === 'B')).toBe(true)
  })

  it('los ids no se repiten aunque las parejas se crucen 3 veces', () => {
    expect(matches.map(m => m.id)).toEqual(['AvsB', 'AvsB#2', 'AvsB#3'])
  })
})

describe('buildFixture con lo que no se puede jugar', () => {
  it('rechaza 0, 1 y 5 equipos', () => {
    for (const n of [0, 1, 5]) {
      expect(() => buildFixture(makeTeams(n))).toThrow()
    }
  })
})
