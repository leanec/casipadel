import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { LeagueProvider } from '../data/store'
import type { League, Match, Session } from '../data/types'

vi.mock('../components/confetti', () => ({ celebrate: vi.fn() }))

const p = (id: string, name: string) => ({ id, name, emoji: '🎾', hue: 100, createdAt: '' })

const players = [
  p('p1', 'Ana'),
  p('p2', 'Ari'),
  p('p3', 'Ivo'),
  p('p4', 'Oti'),
  p('p5', 'Uva'),
  p('p6', 'Ema'),
  p('p7', 'Noe'),
  p('p8', 'Sol'),
]

const teams = [
  { id: 'TA', playerIds: ['p1', 'p2'] as [string, string], name: 'Equipo A', color: 'lima' as const },
  { id: 'TB', playerIds: ['p3', 'p4'] as [string, string], name: 'Equipo B', color: 'cian' as const },
  { id: 'TC', playerIds: ['p5', 'p6'] as [string, string], name: 'Equipo C', color: 'magenta' as const },
  { id: 'TD', playerIds: ['p7', 'p8'] as [string, string], name: 'Equipo D', color: 'naranja' as const },
]

const m = (id: string, round: 1 | 2 | 3, court: 1 | 2, a: string, b: string, winner?: 'A' | 'B'): Match => ({
  id,
  round,
  court,
  teamAId: a,
  teamBId: b,
  ...(winner === undefined ? {} : { result: { winner } }),
})

/** Sorteo completo de 6 partidos; `ganadores` dice quién gana cada uno (undefined = sin jugar) */
function sessionCon(ganadores: ('A' | 'B' | undefined)[]): Session {
  return {
    id: 's1',
    date: '2026-10-26',
    playerIds: players.map(x => x.id),
    teams,
    matches: [
      m('m1', 1, 1, 'TA', 'TB', ganadores[0]),
      m('m2', 1, 2, 'TC', 'TD', ganadores[1]),
      m('m3', 2, 1, 'TA', 'TC', ganadores[2]),
      m('m4', 2, 2, 'TB', 'TD', ganadores[3]),
      m('m5', 3, 1, 'TA', 'TD', ganadores[4]),
      m('m6', 3, 2, 'TB', 'TC', ganadores[5]),
    ],
    status: 'live',
  }
}

/** Jornada corta de 4 jugadores: serie de TA contra TB, una sola cancha */
function sessionDe4(ganadores: ('A' | 'B' | undefined)[]): Session {
  return {
    id: 's4',
    date: '2026-11-09',
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    teams: [teams[0], teams[1]],
    matches: ganadores.map((g, i) => m(`m${i + 1}`, (i + 1) as 1 | 2 | 3, 1, 'TA', 'TB', g)),
    status: 'live',
  }
}

/** Jornada corta de 6 jugadores: tres parejas, todos contra todos en una cancha */
function sessionDe6(ganadores: ('A' | 'B' | undefined)[]): Session {
  return {
    id: 's6',
    date: '2026-11-16',
    playerIds: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'],
    teams: teams.slice(0, 3),
    matches: [
      m('m1', 1, 1, 'TA', 'TB', ganadores[0]),
      m('m2', 2, 1, 'TA', 'TC', ganadores[1]),
      m('m3', 3, 1, 'TB', 'TC', ganadores[2]),
    ],
    status: 'live',
  }
}

function renderApp(ruta = '/session/s1') {
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <LeagueProvider>
        <App />
      </LeagueProvider>
    </MemoryRouter>,
  )
}

const ligaEnLocalStorage = () => JSON.parse(window.localStorage.getItem('casi-padel:v1') ?? '') as League

describe('Session: cierre de jornada', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('permite cerrar con menos de 6 partidos, pidiendo confirmación', async () => {
    // 4 jugados (TA gana 2), 2 quedan sin jugar
    window.localStorage.setItem('casi-padel:v1', JSON.stringify({ version: 1, players, sessions: [sessionCon(['A', 'A', 'A', 'B', undefined, undefined])] }))
    renderApp()
    expect(await screen.findByText('4/6 partidos')).toBeInTheDocument()
    expect(screen.getByText(/jornada incompleta/i)).toBeInTheDocument()

    // primero pide confirmación
    fireEvent.click(screen.getByText(/cerrar y coronar/i))
    expect(screen.getByText('Cerrar con 4/6')).toBeInTheDocument()
    expect(screen.getByText(/seguir jugando/i)).toBeInTheDocument()

    fireEvent.click(screen.getByText('Cerrar con 4/6'))

    // termina en la celebración con TA de campeón
    expect(await screen.findByText(/campeones del día/i)).toBeInTheDocument()
    expect(screen.getByText('Ana & Ari')).toBeInTheDocument()
    await waitFor(() => {
      const liga = ligaEnLocalStorage()
      expect(liga.sessions[0].status).toBe('finished')
      expect(liga.sessions[0].championTeamIds).toEqual(['TA'])
    })
  })

  it('con los 6 jugados cierra directo, sin confirmación', async () => {
    window.localStorage.setItem('casi-padel:v1', JSON.stringify({ version: 1, players, sessions: [sessionCon(['A', 'B', 'A', 'B', 'A', 'B'])] }))
    renderApp()
    expect(await screen.findByText(/jornada completa/i)).toBeInTheDocument()

    fireEvent.click(screen.getByText(/cerrar y coronar/i))

    expect(await screen.findByText(/campeones del día/i)).toBeInTheDocument()
    expect(screen.queryByText(/seguir jugando/i)).not.toBeInTheDocument()
  })

  it('con 0 partidos jugados no ofrece cerrar', async () => {
    window.localStorage.setItem('casi-padel:v1', JSON.stringify({ version: 1, players, sessions: [sessionCon([undefined, undefined, undefined, undefined, undefined, undefined])] }))
    renderApp()
    expect(await screen.findByText('0/6 partidos')).toBeInTheDocument()
    expect(screen.queryByText(/cerrar y coronar/i)).not.toBeInTheDocument()
    expect(screen.getByText(/volver a sortear/i)).toBeInTheDocument()
  })
})

describe('Session: jornadas cortas', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('de 4 jugadores: 3 partidos en una cancha, sin etiqueta de cancha, y se cierra con el total real', async () => {
    window.localStorage.setItem(
      'casi-padel:v1',
      JSON.stringify({ version: 1, players, sessions: [sessionDe4(['A', 'A', undefined])] }),
    )
    renderApp('/session/s4')
    expect(await screen.findByText('2/3 partidos')).toBeInTheDocument()
    expect(screen.queryByText(/cancha \d/i)).not.toBeInTheDocument()
    // tres rondas de un partido cada una
    expect(screen.getAllByRole('heading', { name: /^ronda [123]$/i })).toHaveLength(3)
    expect(screen.getAllByText(/ingresar →/i)).toHaveLength(1)
    expect(screen.getByText(/van 2 de 3/i)).toBeInTheDocument()

    fireEvent.click(screen.getByText(/cerrar y coronar/i))
    fireEvent.click(screen.getByText('Cerrar con 2/3'))

    expect(await screen.findByText(/campeones del día/i)).toBeInTheDocument()
    expect(screen.getByText('Ana & Ari')).toBeInTheDocument()
    await waitFor(() => {
      expect(ligaEnLocalStorage().sessions[0].championTeamIds).toEqual(['TA'])
    })
  })

  it('de 4 jugadores completa (3/3) ofrece el cierre directo, igual que la de 8', async () => {
    window.localStorage.setItem(
      'casi-padel:v1',
      JSON.stringify({ version: 1, players, sessions: [sessionDe4(['A', 'B', 'A'])] }),
    )
    renderApp('/session/s4')
    expect(await screen.findByText('3/3 partidos')).toBeInTheDocument()
    expect(screen.getByText(/jornada completa/i)).toBeInTheDocument()
    expect(screen.queryByText(/cancha \d/i)).not.toBeInTheDocument()
  })

  it('de 6 jugadores: tres rondas de un partido, sin etiqueta de cancha', async () => {
    window.localStorage.setItem(
      'casi-padel:v1',
      JSON.stringify({ version: 1, players, sessions: [sessionDe6([undefined, undefined, undefined])] }),
    )
    renderApp('/session/s6')
    expect(await screen.findByText('0/3 partidos')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: /^ronda [123]$/i })).toHaveLength(3)
    expect(screen.getAllByText(/ingresar →/i)).toHaveLength(3)
    expect(screen.queryByText(/cancha \d/i)).not.toBeInTheDocument()
  })

  it('la de 8 sigue mostrando la etiqueta de cancha', async () => {
    window.localStorage.setItem(
      'casi-padel:v1',
      JSON.stringify({ version: 1, players, sessions: [sessionCon([undefined, undefined, undefined, undefined, undefined, undefined])] }),
    )
    renderApp()
    await screen.findByText('0/6 partidos')
    expect(screen.getAllByText(/cancha [12]/i)).toHaveLength(6)
  })
})
