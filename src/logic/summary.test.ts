import { describe, expect, it } from 'vitest'
import type { League, Match, Player, Session, Team } from '../data/types'
import { buildDayTable, buildSeasonSummary, buildSessionSummary } from './summary'

function player(id: string): Player {
  return { id, name: id.toUpperCase(), emoji: '🎾', hue: 100, createdAt: '' }
}

function team(id: string, p1: string, p2: string): Team {
  return { id, playerIds: [p1, p2], name: `Equipo ${id}`, color: 'lima' }
}

function match(id: string, a: string, b: string, round: 1 | 2 | 3, winner: 'A' | 'B', sets?: NonNullable<Match['result']>['sets']): Match {
  return { id, round, court: 1, teamAId: a, teamBId: b, result: { winner, sets } }
}

/** Jornada completa: A barre (3-0, campeón), B 2-1, C 1-2, D 0-3 */
function fullSession(id: string, date: string, champion: string[] = ['A'], flip = false): Session {
  const t = {
    A: team('A', 'pa', 'pb'),
    B: team('B', 'pc', 'pd'),
    C: team('C', 'pe', 'pf'),
    D: team('D', 'pg', 'ph'),
  }
  const w = (x: 'A' | 'B') => (flip ? (x === 'A' ? 'B' : 'A') : x) as 'A' | 'B'
  return {
    id,
    date,
    playerIds: ['pa', 'pb', 'pc', 'pd', 'pe', 'pf', 'pg', 'ph'],
    teams: [t.A, t.B, t.C, t.D],
    matches: [
      match(`${id}-1`, 'A', 'B', 1, w('A')),
      match(`${id}-2`, 'C', 'D', 1, w('A')),
      match(`${id}-3`, 'A', 'C', 2, w('A')),
      match(`${id}-4`, 'B', 'D', 2, w('A')),
      match(`${id}-5`, 'A', 'D', 3, w('A')),
      match(`${id}-6`, 'B', 'C', 3, w('A')),
    ],
    status: 'finished',
    championTeamIds: champion,
  }
}

function league(sessions: Session[]): League {
  const ids = ['pa', 'pb', 'pc', 'pd', 'pe', 'pf', 'pg', 'ph']
  return { version: 1, players: ids.map(player), sessions }
}

describe('buildSessionSummary', () => {
  const l = league([fullSession('s1', '2026-09-14')])

  it('campeón, orden de la tabla y barrida del día', () => {
    const m = buildSessionSummary(l, l.sessions[0])
    expect(m.championNames).toBe('PA & PB')
    expect(m.championTeamName).toBe('Equipo A')
    expect(m.coChampions).toBe(false)
    expect(m.rows).toHaveLength(4)
    // A barre: primero con 3-0 y la 🧹 en la fila
    expect(m.rows[0]).toMatchObject({ teamName: 'Equipo A', won: 3, lost: 0, badges: '🧹' })
    expect(m.rows[3]).toMatchObject({ won: 0, lost: 3, badges: '' })
    expect(m.badgeLines).toEqual(['🧹 Barrida · Equipo A'])
  })

  it('co-campeones: nombres y equipos unidos', () => {
    const co = league([fullSession('s1', '2026-09-14', ['A', 'B'])])
    const m = buildSessionSummary(co, co.sessions[0])
    expect(m.coChampions).toBe(true)
    expect(m.championNames).toBe('PA & PB & PC & PD')
    expect(m.championTeamName).toBe('Equipo A & Equipo B')
  })

  it('la remontada entra en los badges del día', () => {
    const s = fullSession('s1', '2026-09-14')
    s.matches[0] = match('s1-1', 'A', 'B', 1, 'A', [
      { a: 4, b: 6 },
      { a: 6, b: 3 },
      { a: 10, b: 8 },
    ])
    const m = buildSessionSummary(league([s]), s)
    expect(m.badgeLines).toContain('🔄 Remontada · Equipo A (r1)')
  })

  it('jornada sin resultados no explota', () => {
    const s: Session = {
      ...fullSession('s1', '2026-09-14'),
      status: 'live',
      championTeamIds: undefined,
      matches: fullSession('s1', '2026-09-14').matches.map(m => ({ ...m, result: undefined })),
    }
    const m = buildSessionSummary(league([s]), s)
    expect(m.championNames).toBe('')
    expect(m.rows.every(r => r.won === 0 && r.lost === 0)).toBe(true)
  })
})

describe('buildDayTable', () => {
  it('filas ordenadas con sets, diferencia y estado final', () => {
    const s = fullSession('s1', '2026-09-14')
    s.matches[0] = match('s1-1', 'A', 'B', 1, 'A', [
      { a: 6, b: 4 },
      { a: 6, b: 2 },
    ])
    const l = league([s])
    const m = buildDayTable(l, l.sessions[0])
    expect(m.live).toBe(false)
    expect(m.statusLabel).toBe('JORNADA FINAL')
    expect(m.rows).toHaveLength(4)
    expect(m.rows[0]).toMatchObject({
      pos: 1,
      teamName: 'Equipo A',
      playerNames: 'PA & PB',
      played: 3,
      won: 3,
      lost: 0,
      sets: '2-0',
      diff: 6,
      badges: '🧹',
    })
    expect(m.rows[3]).toMatchObject({ pos: 4, won: 0, lost: 3, diff: 0 })
  })

  it('jornada en curso: etiqueta con avance y sin badges de barrida', () => {
    const s: Session = {
      ...fullSession('s1', '2026-09-21'),
      status: 'live',
      championTeamIds: undefined,
      matches: fullSession('s1', '2026-09-21').matches.map(m => ({ ...m, result: undefined })),
    }
    s.matches[0].result = { winner: 'A', sets: [{ a: 6, b: 3 }] }
    const l = league([s])
    const m = buildDayTable(l, l.sessions[0])
    expect(m.live).toBe(true)
    expect(m.statusLabel).toBe('EN CURSO · 1/6')
    expect(m.rows[0]).toMatchObject({ played: 1, won: 1, sets: '1-0', diff: 3 })
    expect(m.rows.every(r => r.badges === '')).toBe(true)
  })
})

describe('buildSeasonSummary', () => {
  it('top 5 ordenado por ELO con datos del jugador', () => {
    const l = league([fullSession('s1', '2026-09-14')])
    const m = buildSeasonSummary(l)
    expect(m.jornadas).toBe(1)
    expect(m.rows).toHaveLength(5)
    expect(['PA', 'PB']).toContain(m.rows[0].name)
    expect(m.rows[0].elo).toBeGreaterThan(1000)
    expect(m.rows[0].titles).toBe(1)
    expect(m.rows[4].elo).toBeLessThan(m.rows[0].elo)
  })

  it('sin jornadas terminadas no hay filas de ELO movido', () => {
    const s = fullSession('s1', '2026-09-14')
    s.status = 'live'
    const m = buildSeasonSummary(league([s]))
    expect(m.jornadas).toBe(0)
  })
})

describe('imágenes con jornadas cortas', () => {
  /** Serie de 4 jugadores: A contra B tres veces */
  function serie(ganadores: ('A' | 'B' | undefined)[], status: Session['status'] = 'finished'): Session {
    return {
      id: 's4',
      date: '2026-10-12',
      playerIds: ['pa', 'pb', 'pc', 'pd'],
      teams: [team('A', 'pa', 'pb'), team('B', 'pc', 'pd')],
      matches: ganadores.map((winner, i) => ({
        id: `s4-${i + 1}`,
        round: (i + 1) as 1 | 2 | 3,
        court: 1 as const,
        teamAId: 'A',
        teamBId: 'B',
        ...(winner === undefined ? {} : { result: { winner } }),
      })),
      status,
      ...(status === 'finished' ? { championTeamIds: ['A'] } : {}),
    }
  }

  it('resumen de la serie: 2 filas, campeón, y la escoba solo con el 3-0', () => {
    const l = league([serie(['A', 'A', 'B'])])
    const m = buildSessionSummary(l, l.sessions[0])
    expect(m.championNames).toBe('PA & PB')
    expect(m.rows.map(r => [r.teamName, r.won, r.lost, r.badges])).toEqual([
      ['Equipo A', 2, 1, ''],
      ['Equipo B', 1, 2, ''],
    ])
    expect(m.badgeLines).toEqual([])

    const barrida = league([serie(['A', 'A', 'A'])])
    const mb = buildSessionSummary(barrida, barrida.sessions[0])
    expect(mb.rows[0]).toMatchObject({ won: 3, lost: 0, badges: '🧹' })
    expect(mb.badgeLines).toEqual(['🧹 Barrida · Equipo A'])
  })

  it('tabla del día en curso: el total es el de la jornada (1/3)', () => {
    const l = league([serie(['B', undefined, undefined], 'live')])
    const m = buildDayTable(l, l.sessions[0])
    expect(m.statusLabel).toBe('EN CURSO · 1/3')
    expect(m.rows).toHaveLength(2)
    expect(m.rows[0]).toMatchObject({ pos: 1, teamName: 'Equipo B', played: 1, won: 1 })
  })
})
