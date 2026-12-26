import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { LeagueProvider } from '../data/store'
import type { League } from '../data/types'

vi.mock('../components/confetti', () => ({ celebrate: vi.fn() }))

const p = (id: string, name: string) => ({ id, name, emoji: '🎾', hue: 100, createdAt: '' })
const jugadores = Array.from({ length: 10 }, (_, i) => p(`p${i + 1}`, `Jugador ${i + 1}`))

function renderNew(players = jugadores) {
  window.localStorage.setItem(
    'casi-padel:v1',
    JSON.stringify({ version: 1, players, sessions: [] }),
  )
  render(
    <MemoryRouter initialEntries={['/new']}>
      <LeagueProvider>
        <App />
      </LeagueProvider>
    </MemoryRouter>,
  )
}

const ligaEnLocalStorage = () =>
  JSON.parse(window.localStorage.getItem('casi-padel:v1') ?? '') as League

const sortear = () => screen.getByRole('button', { name: /sortear/i })

async function elegir(cantidades: number[]) {
  for (const n of cantidades) fireEvent.click(await screen.findByText(`Jugador ${n}`))
}

describe('NewSession: con cuántos se juega', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('con menos de 4 jugadores en el grupo avisa que faltan', async () => {
    renderNew(jugadores.slice(0, 3))
    expect(await screen.findByText('Faltan jugadores')).toBeInTheDocument()
    expect(screen.getByText(/se necesitan al menos 4/i)).toBeInTheDocument()
  })

  it('sin elegir a nadie explica que se juega con 4, 6 u 8', async () => {
    renderNew()
    expect(await screen.findByText(/elegí 4, 6 u 8 jugadores/i)).toBeInTheDocument()
    expect(sortear()).toBeDisabled()
  })

  it('cantidad impar: explica que las parejas son de a 2 y no deja sortear', async () => {
    renderNew()
    await elegir([1, 2, 3])
    expect(await screen.findByText(/las parejas son de a 2/i)).toBeInTheDocument()
    expect(sortear()).toBeDisabled()
  })

  it('más de 8: avisa que con 2 canchas entran hasta 8', async () => {
    renderNew()
    await elegir([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(await screen.findByText(/entran hasta 8/i)).toBeInTheDocument()
    expect(sortear()).toBeDisabled()
  })

  it('elegir 4 dice qué se juega, habilita el sorteo y crea una serie de 2 parejas', async () => {
    renderNew()
    await screen.findByText('Jugador 1')
    expect(sortear()).toBeDisabled()
    await elegir([1, 2, 3, 4])
    expect(await screen.findByText('2 parejas · serie de 3 partidos · 1 cancha')).toBeInTheDocument()
    expect(sortear()).toBeEnabled()

    fireEvent.click(sortear())

    await waitFor(() => {
      const s = ligaEnLocalStorage().sessions[0]
      expect(s.status).toBe('live')
      expect([...s.playerIds].sort()).toEqual(['p1', 'p2', 'p3', 'p4'])
      expect(s.teams).toHaveLength(2)
      expect([...s.teams.flatMap(t => t.playerIds)].sort()).toEqual(['p1', 'p2', 'p3', 'p4'])
      expect(s.matches).toHaveLength(3)
      // las parejas se cruzan 3 veces: los ids tienen que ser distintos
      expect(new Set(s.matches.map(m => m.id)).size).toBe(3)
      expect(s.matches.map(m => m.round)).toEqual([1, 2, 3])
    })
  })

  it('elegir 6 crea un todos contra todos de 3 parejas', async () => {
    renderNew()
    await screen.findByText('Jugador 1')
    await elegir([1, 2, 3, 4, 5, 6])
    expect(await screen.findByText(/3 parejas · todos contra todos/i)).toBeInTheDocument()
    fireEvent.click(sortear())
    await waitFor(() => {
      const s = ligaEnLocalStorage().sessions[0]
      expect(s.teams).toHaveLength(3)
      expect(s.matches).toHaveLength(3)
      expect(s.matches.every(m => m.court === 1)).toBe(true)
    })
  })

  it('elegir 8 sigue siendo la jornada de siempre', async () => {
    renderNew()
    await screen.findByText('Jugador 1')
    await elegir([1, 2, 3, 4, 5, 6, 7, 8])
    expect(await screen.findByText(/4 parejas · todos contra todos en 3 rondas · 2 canchas/i)).toBeInTheDocument()
    fireEvent.click(sortear())
    await waitFor(() => {
      const s = ligaEnLocalStorage().sessions[0]
      expect(s.teams).toHaveLength(4)
      expect(s.matches).toHaveLength(6)
    })
  })
})
