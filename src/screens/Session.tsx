import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useLeague } from '../data/store'
import { getSession, playerMap, playerOf } from '../logic/selectors'
import { formatShortDate } from '../logic/dates'
import { cronicaDeJornada } from '../logic/cronica'
import { venganzasCumplidasEn, venganzasEnJuego } from '../logic/venganzas'
import BigButton from '../components/BigButton'
import MatchCard from '../components/MatchCard'
import ResultSheet from '../components/ResultSheet'
import ShareImageButton from '../components/ShareImageButton'
import StandingsTable from '../components/StandingsTable'

export default function Session() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { league, actions } = useLeague()
  const session = getSession(league, id)
  const players = useMemo(() => playerMap(league), [league])
  const [openMatchId, setOpenMatchId] = useState<string | null>(null)
  const [confirmClose, setConfirmClose] = useState(false)
  const [confirmReopen, setConfirmReopen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // 🔪 el sorteo de hoy: qué partidos arrastran revancha, y cuáles ya se saldaron
  const finished = session?.status === 'finished'
  const partidosConDeuda = useMemo(
    () =>
      new Set(
        (finished || session === undefined ? [] : venganzasEnJuego(league, session)).map(
          e => e.matchId,
        ),
      ),
    [league, session, finished],
  )
  const saldadas = useMemo(() => {
    if (session === undefined) return []
    const porPartido = new Map<
      string,
      { victimas: Set<string>; dominadores: Set<string>; racha: number }
    >()
    for (const c of venganzasCumplidasEn(league, session)) {
      const e =
        porPartido.get(c.matchId) ?? { victimas: new Set<string>(), dominadores: new Set<string>(), racha: 0 }
      e.victimas.add(c.victimaId)
      e.dominadores.add(c.dominadorId)
      e.racha = Math.max(e.racha, c.rachaVencida)
      porPartido.set(c.matchId, e)
    }
    return [...porPartido.entries()]
  }, [league, session])
  // 📰 la crónica solo existe para jornadas terminadas
  const cronica = useMemo(
    () => (session !== undefined ? cronicaDeJornada(league, session.id) : undefined),
    [league, session],
  )

  if (session === undefined) return <Navigate to="/" replace />

  const played = session.matches.filter(m => m.result !== undefined).length
  const total = session.matches.length
  const avance = total === 0 ? 0 : (played / total) * 100
  const rondas = [...new Set(session.matches.map(m => m.round))].sort((a, b) => a - b)
  // jornadas cortas (4 o 6 jugadores): una sola cancha, la etiqueta sobra
  const unaCancha = new Set(session.matches.map(m => m.court)).size === 1
  const teamById = new Map(session.teams.map(t => [t.id, t]))
  const openMatch = session.matches.find(m => m.id === openMatchId) ?? null
  const closeAndCelebrate = () => {
    actions.finishSession(session.id)
    navigate(`/session/${session.id}/champion`)
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg"
            aria-label="Volver"
          >
            ←
          </button>
          <div className="min-w-0">
            <h1 className="font-display truncate text-xl uppercase leading-none">
              {formatShortDate(session.date)}
            </h1>
            <p className="tnum mt-0.5 text-[11px] text-mute">
              {played}/{total} partidos
            </p>
          </div>
        </div>
        {finished ? (
          <span className="inline-flex shrink-0 items-center rounded-full border border-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-mute">
            Finalizada
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-lime/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-lime">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime" />
            En curso
          </span>
        )}
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full bg-lime"
          animate={{ width: `${avance}%` }}
        />
      </div>

      {!finished && played === 0 && (
        <button
          onClick={() => {
            actions.redrawTeams(session.id)
            navigate('/draw', { state: { sessionId: session.id } })
          }}
          className="mt-4 w-full rounded-2xl border border-white/10 py-2.5 text-xs text-mute"
        >
          ↻ Volver a sortear
        </button>
      )}

      {!finished && (
        <div className="mt-4">
          <ShareImageButton kind="previa" label="📣 Compartir la previa" variant="ghost" />
        </div>
      )}

      {rondas.map(round => (
        <section key={round} className="mt-6">
          <h3 className="section-title">Ronda {round}</h3>
          <div className="mt-2 flex flex-col gap-2.5">
            {session.matches
              .filter(m => m.round === round)
              .map(m => {
                const teamA = teamById.get(m.teamAId)
                const teamB = teamById.get(m.teamBId)
                if (teamA === undefined || teamB === undefined) return null
                return (
                  <MatchCard
                    key={m.id}
                    match={m}
                    teamA={teamA}
                    teamB={teamB}
                    players={players}
                    readOnly={finished}
                    venganza={partidosConDeuda.has(m.id)}
                    showCourt={!unaCancha}
                    onOpen={() => setOpenMatchId(m.id)}
                  />
                )
              })}
          </div>
        </section>
      ))}

      {saldadas.length > 0 && (
        <div className="glass mt-6 rounded-3xl border-lime/40 p-4">
          <p className="text-center text-[10px] font-bold uppercase tracking-[0.25em] text-mute">
            🔪 Se la cobró
          </p>
          {saldadas.map(([matchId, e]) => {
            const victimas = [...e.victimas].map(id => playerOf(players, id).name).join(' & ')
            const dominadores = [...e.dominadores].map(id => playerOf(players, id).name).join(' & ')
            return (
              <p key={matchId} className="mt-2 text-center text-sm font-semibold">
                {victimas} {e.victimas.size > 1 ? 'se la cobraron' : 'se la cobró'} a{' '}
                {dominadores} después de {e.racha} al hilo
              </p>
            )
          })}
        </div>
      )}

      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h3 className="section-title">Tabla del día</h3>
          <ShareImageButton
            kind="table"
            sessionId={session.id}
            label="Compartir tabla del día"
            compact
          />
        </div>
        <div className="mt-2">
          <StandingsTable session={session} players={players} />
        </div>
      </section>

      {!finished && total > 0 && played === total && (
        <div className="glass mt-8 rounded-3xl border-lime/40 p-5 text-center">
          <p className="font-display text-xl uppercase">Jornada completa 🎉</p>
          <p className="mt-1 text-xs text-mute">Cerrala y coroná a los campeones</p>
          <div className="mt-4">
            <BigButton onClick={closeAndCelebrate}>🏆 Cerrar y coronar</BigButton>
          </div>
        </div>
      )}

      {!finished && played > 0 && played < total && (
        <div className="glass mt-8 rounded-3xl p-5 text-center">
          <p className="font-display text-xl uppercase">Jornada incompleta</p>
          <p className="mt-1 text-xs text-mute">
            Van {played} de {total}: los que falten quedan sin jugar y no cuentan para la tabla ni
            el ranking.
          </p>
          {confirmClose ? (
            <div className="mt-4 flex gap-3">
              <BigButton variant="ghost" onClick={() => setConfirmClose(false)}>
                Seguir jugando
              </BigButton>
              <button
                type="button"
                onClick={closeAndCelebrate}
                className="font-display flex-1 rounded-full border border-danger/40 text-sm uppercase tracking-wide text-danger"
              >
                Cerrar con {played}/{total}
              </button>
            </div>
          ) : (
            <div className="mt-4">
              <BigButton onClick={() => setConfirmClose(true)}>🏆 Cerrar y coronar</BigButton>
            </div>
          )}
        </div>
      )}

      {finished && cronica !== undefined && cronica.lineas.length > 0 && (
        <div className="glass mt-6 rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-mute">
              📰 La crónica · {cronica.jornadaLabel}
            </p>
            <ShareImageButton
              kind="cronica"
              sessionId={session.id}
              label="Compartir la crónica"
              compact
            />
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {cronica.lineas.map((l, i) => (
              <div key={i} className="flex items-center gap-2.5">
                <span className="shrink-0 text-base">{l.emoji}</span>
                <p className="flex-1 text-sm leading-relaxed">{l.texto}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {finished && (
        <div className="mt-8">
          <BigButton variant="ghost" onClick={() => navigate('champion')}>
            👑 Ver celebración
          </BigButton>
          {confirmReopen ? (
            <div className="mt-3 flex gap-3">
              <BigButton variant="ghost" onClick={() => setConfirmReopen(false)}>
                Cancelar
              </BigButton>
              <button
                type="button"
                onClick={() => {
                  actions.reopenSession(session.id)
                  setConfirmReopen(false)
                }}
                className="font-display flex-1 rounded-full border border-danger/40 text-sm uppercase tracking-wide text-danger"
              >
                Sí, reabrir
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReopen(true)}
              className="mt-3 w-full py-2 text-xs font-semibold text-danger/80"
            >
              Reabrir jornada (corregir resultados)
            </button>
          )}
        </div>
      )}

      {confirmDelete ? (
        <div className="mt-8">
          <p className="text-center text-xs text-mute">
            ¿Eliminar la jornada del {formatShortDate(session.date)}? Se pierden sus
            resultados y no se puede deshacer.
          </p>
          <div className="mt-3 flex gap-3">
            <BigButton variant="ghost" onClick={() => setConfirmDelete(false)}>
              Cancelar
            </BigButton>
            <button
              type="button"
              onClick={() => {
                setConfirmDelete(false)
                actions.deleteSession(session.id)
                navigate('/history')
              }}
              className="font-display flex-1 rounded-full border border-danger/40 text-sm uppercase tracking-wide text-danger"
            >
              Sí, eliminar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="mt-8 w-full py-2 text-xs font-semibold text-danger/60"
        >
          Eliminar jornada
        </button>
      )}

      <AnimatePresence>
        {openMatch !== null && !finished && (
          <ResultSheet
            key={openMatch.id}
            session={session}
            match={openMatch}
            onClose={() => setOpenMatchId(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
