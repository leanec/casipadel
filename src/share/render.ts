import type { DayTableModel, SeasonSummaryModel, SessionSummaryModel } from '../logic/summary'
import { filasDeEquipos, type PreviaModel } from '../logic/previa'
import type { CronicaModel } from '../logic/cronica'

/**
 * Motor de dibujo de las imágenes compartibles (canvas 2D puro, sin dependencias).
 * El contenido lo decide `src/logic/summary.ts`; acá solo se dibuja con el look
 * de la casa: noche, glass, lima neón, Anton + Inter.
 */

export const IMAGE_SIZE = { w: 1080, h: 1350 }

const NIGHT = '#070D1B'
const INK = '#EDF2FF'
const MUTE = '#8A97B8'
const LIME = '#C6F432'

const FONT_DISPLAY = 'Anton, "Arial Narrow", sans-serif'
const FONT_BODY = 'Inter, system-ui, sans-serif'

async function ensureFonts(): Promise<void> {
  try {
    await Promise.all([
      document.fonts.load(`76px ${FONT_DISPLAY}`),
      document.fonts.load(`600 40px ${FONT_BODY}`),
      document.fonts.load(`800 40px ${FONT_BODY}`),
    ])
    await document.fonts.ready
  } catch {
    /* sin fuentes cargadas ⇒ el sistema responde con su fallback */
  }
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function glassCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 28,
) {
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = 'rgba(21, 32, 58, 0.55)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.lineWidth = 2
  ctx.stroke()
}

/** Líneas de cancha sutiles de fondo */
function courtBackdrop(ctx: CanvasRenderingContext2D) {
  ctx.save()
  ctx.strokeStyle = 'rgba(198, 244, 50, 0.05)'
  ctx.lineWidth = 3
  // red central vertical + dos service lines
  ctx.beginPath()
  ctx.moveTo(540, 0)
  ctx.lineTo(540, IMAGE_SIZE.h)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, 380)
  ctx.lineTo(IMAGE_SIZE.w, 380)
  ctx.moveTo(0, 1000)
  ctx.lineTo(IMAGE_SIZE.w, 1000)
  ctx.stroke()
  ctx.restore()
}

function wordmark(ctx: CanvasRenderingContext2D, y: number) {
  ctx.save()
  ctx.translate(540, y)
  ctx.transform(1, 0, -0.14, 1, 0, 0)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `76px ${FONT_DISPLAY}`
  const wCasi = ctx.measureText('CASI ').width
  const wPadel = ctx.measureText('PÁDEL').width
  const startX = -(wCasi + wPadel) / 2
  ctx.textAlign = 'left'
  ctx.fillStyle = INK
  ctx.fillText('CASI ', startX, 0)
  ctx.fillStyle = LIME
  ctx.fillText('PÁDEL', startX + wCasi, 0)
  ctx.restore()
}

function tracking(ctx: CanvasRenderingContext2D, px: number) {
  ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`
}

function avatar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  hue: number,
  emoji: string,
) {
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  g.addColorStop(0, `hsl(${hue} 70% 55%)`)
  g.addColorStop(1, `hsl(${hue} 75% 34%)`)
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.font = `${Math.round(r * 0.95)}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = INK
  ctx.fillText(emoji, cx, cy + r * 0.06)
}

/** Reduce el cuerpo de la fuente hasta que el texto entre en maxWidth (mínimo 34px) */
function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: string,
  max: number,
  maxWidth: number,
  family: string,
): number {
  let size = max
  for (; size > 34; size -= 2) {
    ctx.font = weight !== '' ? `${weight} ${size}px ${family}` : `${size}px ${family}`
    if (ctx.measureText(text).width <= maxWidth) break
  }
  return size
}

function ellipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let out = text
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1)
  }
  return `${out}…`
}

function footer(ctx: CanvasRenderingContext2D, y = IMAGE_SIZE.h - 56) {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `800 22px ${FONT_BODY}`
  tracking(ctx, 4)
  ctx.fillStyle = MUTE
  ctx.fillText('CASIPADEL · LEANEC.GITHUB.IO/CASIPADEL', 540, y)
  tracking(ctx, 0)
}

/** Inicio de una tabla de hasta 4 parejas: con menos filas se centra en el lugar de las 4 */
function topCentrado(top: number, filas: number, filaH: number, gap: number): number {
  return top + (Math.max(0, 4 - filas) * (filaH + gap)) / 2
}

function setup(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  canvas.width = IMAGE_SIZE.w
  canvas.height = IMAGE_SIZE.h
  const ctx = canvas.getContext('2d')
  if (ctx === null) throw new Error('canvas 2d no disponible')
  ctx.fillStyle = NIGHT
  ctx.fillRect(0, 0, IMAGE_SIZE.w, IMAGE_SIZE.h)
  courtBackdrop(ctx)
  return ctx
}

export async function drawSessionSummary(
  canvas: HTMLCanvasElement,
  model: SessionSummaryModel,
): Promise<void> {
  await ensureFonts()
  const ctx = setup(canvas)

  wordmark(ctx, 110)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `800 26px ${FONT_BODY}`
  tracking(ctx, 5)
  ctx.fillStyle = MUTE
  ctx.fillText(model.dateLabel.toUpperCase(), 540, 168)
  tracking(ctx, 0)

  ctx.font = '150px sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText('🏆', 540, 300)

  ctx.textBaseline = 'alphabetic'
  ctx.font = `800 24px ${FONT_BODY}`
  tracking(ctx, 6)
  ctx.fillStyle = MUTE
  ctx.fillText(
    model.coChampions ? 'CO-CAMPEONES DEL DÍA' : 'CAMPEONES DEL DÍA',
    540,
    424,
  )
  tracking(ctx, 0)

  const nameSize = fitFont(ctx, model.championNames, '', 84, 950, FONT_DISPLAY)
  ctx.font = `${nameSize}px ${FONT_DISPLAY}`
  ctx.save()
  ctx.shadowColor = 'rgba(198, 244, 50, 0.45)'
  ctx.shadowBlur = 34
  ctx.fillStyle = LIME
  ctx.fillText(ellipsis(ctx, model.championNames, 960), 540, 512)
  ctx.restore()

  ctx.font = `600 30px ${FONT_BODY}`
  ctx.fillStyle = INK
  ctx.fillText(ellipsis(ctx, model.championTeamName.toUpperCase(), 900), 540, 560)

  // tabla del día
  const rowH = 108
  const gap = 16
  const top = topCentrado(630, model.rows.length, rowH, gap)
  model.rows.forEach((row, i) => {
    const y = top + i * (rowH + gap)
    glassCard(ctx, 60, y, 960, rowH, 24)
    ctx.textBaseline = 'middle'

    ctx.textAlign = 'left'
    ctx.font = `600 34px ${FONT_BODY}`
    ctx.fillStyle = INK
    ctx.fillText(ellipsis(ctx, row.playerNames, 560), 100, y + rowH / 2 - 12)
    ctx.font = `800 20px ${FONT_BODY}`
    tracking(ctx, 3)
    ctx.fillStyle = MUTE
    ctx.fillText(ellipsis(ctx, row.teamName.toUpperCase(), 560), 100, y + rowH / 2 + 30)
    tracking(ctx, 0)

    ctx.textAlign = 'right'
    ctx.font = `44px ${FONT_DISPLAY}`
    // lima = barrida (récord perfecto del día, con 2, 3 o 4 parejas)
    ctx.fillStyle = row.badges !== '' ? LIME : INK
    const score = `${row.won}–${row.lost}`
    ctx.fillText(score, 940, y + rowH / 2)
    if (row.badges !== '') {
      const scoreWidth = ctx.measureText(score).width
      ctx.font = '36px sans-serif'
      ctx.fillText(row.badges, 940 - scoreWidth - 56, y + rowH / 2)
    }
  })

  // badges del día como chips centradas (debajo de la última fila de la tabla)
  if (model.badgeLines.length > 0) {
    const chipY = top + model.rows.length * (rowH + gap) + 26
    ctx.font = `600 24px ${FONT_BODY}`
    const gapX = 16
    const widths = model.badgeLines.map(t => ctx.measureText(t).width + 56)
    const total = widths.reduce((s, w) => s + w, 0) + gapX * (model.badgeLines.length - 1)
    let x = 540 - total / 2
    model.badgeLines.forEach((text, i) => {
      const h = 52
      glassCard(ctx, x, chipY, widths[i], h, h / 2)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = INK
      ctx.fillText(text, x + widths[i] / 2, chipY + h / 2 + 1)
      x += widths[i] + gapX
    })
  }

  footer(ctx)
}

export async function drawDayTable(
  canvas: HTMLCanvasElement,
  model: DayTableModel,
): Promise<void> {
  await ensureFonts()
  const ctx = setup(canvas)

  wordmark(ctx, 110)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `800 26px ${FONT_BODY}`
  tracking(ctx, 5)
  ctx.fillStyle = MUTE
  ctx.fillText(model.dateLabel.toUpperCase(), 540, 168)
  tracking(ctx, 0)

  ctx.font = `64px ${FONT_DISPLAY}`
  ctx.fillStyle = INK
  ctx.fillText('TABLA DEL DÍA', 540, 252)

  // chip de estado: en curso (lima) o jornada final
  ctx.font = `800 24px ${FONT_BODY}`
  tracking(ctx, 3)
  const chipW = ctx.measureText(model.statusLabel).width + 76
  const chipY = 296
  glassCard(ctx, 540 - chipW / 2, chipY, chipW, 54, 27)
  if (model.live) {
    rr(ctx, 540 - chipW / 2, chipY, chipW, 54, 27)
    ctx.strokeStyle = 'rgba(198, 244, 50, 0.45)'
    ctx.lineWidth = 3
    ctx.stroke()
  }
  ctx.fillStyle = model.live ? LIME : MUTE
  ctx.textBaseline = 'middle'
  ctx.fillText(model.statusLabel, 540, chipY + 28)
  tracking(ctx, 0)

  // encabezados de columnas
  const X = { pj: 700, pg: 800, sets: 895, dj: 975 }
  ctx.textBaseline = 'alphabetic'
  ctx.font = `800 22px ${FONT_BODY}`
  tracking(ctx, 2)
  ctx.fillStyle = MUTE
  ctx.textAlign = 'center'
  ctx.fillText('#', 120, 430)
  ctx.textAlign = 'left'
  ctx.fillText('PAREJA', 170, 430)
  ctx.textAlign = 'right'
  ctx.fillText('PJ', X.pj, 430)
  ctx.fillText('PG', X.pg, 430)
  ctx.fillText('SETS', X.sets, 430)
  ctx.fillText('ΔJ', X.dj, 430)
  tracking(ctx, 0)

  const rowH = 150
  const gap = 20
  const top = topCentrado(460, model.rows.length, rowH, gap)
  model.rows.forEach((row, i) => {
    const y = top + i * (rowH + gap)
    const primero = row.pos === 1
    glassCard(ctx, 60, y, 960, rowH, 28)
    if (primero) {
      rr(ctx, 60, y, 960, rowH, 28)
      ctx.strokeStyle = 'rgba(198, 244, 50, 0.45)'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    ctx.textBaseline = 'middle'

    ctx.textAlign = 'center'
    ctx.font = `46px ${FONT_DISPLAY}`
    ctx.fillStyle = primero ? LIME : MUTE
    ctx.fillText(String(row.pos), 120, y + rowH / 2)

    ctx.textAlign = 'left'
    ctx.font = `600 34px ${FONT_BODY}`
    ctx.fillStyle = INK
    ctx.fillText(ellipsis(ctx, row.teamName.toUpperCase(), 360), 170, y + rowH / 2 - 18)
    ctx.font = `600 24px ${FONT_BODY}`
    ctx.fillStyle = MUTE
    ctx.fillText(ellipsis(ctx, row.playerNames, 360), 170, y + rowH / 2 + 26)

    if (row.badges !== '') {
      ctx.font = '34px sans-serif'
      ctx.fillText(row.badges, 565, y + rowH / 2)
    }

    ctx.textAlign = 'right'
    ctx.font = `600 28px ${FONT_BODY}`
    ctx.fillStyle = MUTE
    ctx.fillText(String(row.played), X.pj, y + rowH / 2)
    ctx.font = `44px ${FONT_DISPLAY}`
    ctx.fillStyle = primero ? LIME : INK
    ctx.fillText(String(row.won), X.pg, y + rowH / 2)
    ctx.font = `600 28px ${FONT_BODY}`
    ctx.fillStyle = MUTE
    ctx.fillText(row.sets, X.sets, y + rowH / 2)
    ctx.fillText(`${row.diff > 0 ? '+' : ''}${row.diff}`, X.dj, y + rowH / 2)
  })

  footer(ctx)
}

/** La previa: parejas sorteadas (si hay jornada en curso) + líneas de color */
export async function drawPrevia(canvas: HTMLCanvasElement, model: PreviaModel): Promise<void> {
  await ensureFonts()
  const ctx = setup(canvas)

  wordmark(ctx, 110)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `800 26px ${FONT_BODY}`
  tracking(ctx, 5)
  ctx.fillStyle = MUTE
  ctx.fillText(model.fechaLabel.toUpperCase(), 540, 168)
  tracking(ctx, 0)

  ctx.font = `72px ${FONT_DISPLAY}`
  ctx.save()
  ctx.shadowColor = 'rgba(198, 244, 50, 0.35)'
  ctx.shadowBlur = 24
  ctx.fillStyle = LIME
  ctx.fillText('LA PREVIA', 540, 252)
  ctx.restore()

  // chip de estado: en cancha (lima) o se viene el lunes (neutro)
  ctx.font = `800 24px ${FONT_BODY}`
  tracking(ctx, 3)
  const chipW = ctx.measureText(model.statusLabel).width + 76
  const chipY = 292
  glassCard(ctx, 540 - chipW / 2, chipY, chipW, 54, 27)
  if (model.live) {
    rr(ctx, 540 - chipW / 2, chipY, chipW, 54, 27)
    ctx.strokeStyle = 'rgba(198, 244, 50, 0.45)'
    ctx.lineWidth = 3
    ctx.stroke()
  }
  ctx.textBaseline = 'middle'
  ctx.fillStyle = model.live ? LIME : MUTE
  ctx.fillText(model.statusLabel, 540, chipY + 28)
  tracking(ctx, 0)

  let top: number
  const conEquipos = model.equipos.length > 0
  if (conEquipos) {
    // hasta 3 parejas entran en una fila (misma regla que filasDeEquipos de la previa)
    const columnas = model.equipos.length <= 3 ? model.equipos.length : 2
    const filas = filasDeEquipos(model.equipos.length)
    const separacion = 20
    const cardW = (960 - separacion * (columnas - 1)) / columnas
    const cardH = 170
    model.equipos.forEach((eq, i) => {
      const x = 60 + (i % columnas) * (cardW + separacion)
      const y = 380 + Math.floor(i / columnas) * (cardH + 18)
      glassCard(ctx, x, y, cardW, cardH, 24)
      avatar(ctx, x + 58, y + 60, 34, eq.hue1, eq.emoji1)
      avatar(ctx, x + 138, y + 60, 34, eq.hue2, eq.emoji2)
      ctx.textAlign = 'left'
      ctx.font = `600 28px ${FONT_BODY}`
      ctx.fillStyle = INK
      ctx.fillText(ellipsis(ctx, eq.jugadores, cardW - 48), x + 24, y + 126)
      ctx.font = `800 18px ${FONT_BODY}`
      tracking(ctx, 2)
      ctx.fillStyle = MUTE
      ctx.fillText(ellipsis(ctx, eq.nombre.toUpperCase(), cardW - 48), x + 24, y + 152)
      tracking(ctx, 0)
    })
    top = 380 + filas * (cardH + 18) + 26
  } else {
    top = 366
  }

  const rowH = conEquipos ? 92 : 104
  const gap = conEquipos ? 14 : 16
  model.lineas.forEach((linea, i) => {
    const y = top + i * (rowH + gap)
    glassCard(ctx, 60, y, 960, rowH, 22)
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.font = '40px sans-serif'
    ctx.fillText(linea.emoji, 92, y + rowH / 2)
    ctx.font = `600 30px ${FONT_BODY}`
    ctx.fillStyle = INK
    ctx.fillText(ellipsis(ctx, linea.texto, 800), 150, y + rowH / 2)
  })

  footer(ctx)
}

/** Reparte el texto en dos líneas que entren en maxWidth (o una si entra) */
function wrapDos(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): [string] | [string, string] {
  if (ctx.measureText(text).width <= maxWidth) return [text]
  const words = text.split(' ')
  let linea1 = ''
  for (let i = 0; i < words.length; i++) {
    const candidato = linea1 === '' ? words[i] : `${linea1} ${words[i]}`
    if (linea1 !== '' && ctx.measureText(candidato).width > maxWidth) {
      return [linea1, ellipsis(ctx, words.slice(i).join(' '), maxWidth)]
    }
    linea1 = candidato
  }
  return [linea1]
}

/** La crónica: las líneas del lunes, hermana de la previa sin parejas */
export async function drawCronica(canvas: HTMLCanvasElement, model: CronicaModel): Promise<void> {
  await ensureFonts()
  const ctx = setup(canvas)

  wordmark(ctx, 110)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `800 26px ${FONT_BODY}`
  tracking(ctx, 5)
  ctx.fillStyle = MUTE
  ctx.fillText(model.fechaLabel.toUpperCase(), 540, 168)
  tracking(ctx, 0)

  ctx.font = `72px ${FONT_DISPLAY}`
  ctx.save()
  ctx.shadowColor = 'rgba(198, 244, 50, 0.35)'
  ctx.shadowBlur = 24
  ctx.fillStyle = LIME
  ctx.fillText('LA CRÓNICA', 540, 252)
  ctx.restore()

  // chip de la jornada (J4)
  ctx.font = `800 24px ${FONT_BODY}`
  tracking(ctx, 3)
  const chipW = ctx.measureText(model.jornadaLabel).width + 76
  const chipY = 292
  glassCard(ctx, 540 - chipW / 2, chipY, chipW, 54, 27)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = MUTE
  ctx.fillText(model.jornadaLabel, 540, chipY + 28)
  tracking(ctx, 0)

  const top = 392
  const rowH = 122
  const gap = 18
  model.lineas.forEach((linea, i) => {
    const y = top + i * (rowH + gap)
    glassCard(ctx, 60, y, 960, rowH, 22)
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.font = '44px sans-serif'
    ctx.fillText(linea.emoji, 92, y + rowH / 2)
    ctx.font = `600 ${fitFont(ctx, linea.texto, '600', 40, 800, FONT_BODY)}px ${FONT_BODY}`
    ctx.fillStyle = INK
    const lineasTexto = wrapDos(ctx, linea.texto, 800)
    if (lineasTexto.length === 1) {
      ctx.fillText(lineasTexto[0], 158, y + rowH / 2)
    } else {
      ctx.fillText(lineasTexto[0], 158, y + rowH / 2 - 20)
      ctx.fillText(lineasTexto[1], 158, y + rowH / 2 + 22)
    }
  })

  footer(ctx)
}

export async function drawSeasonSummary(  canvas: HTMLCanvasElement,
  model: SeasonSummaryModel,
): Promise<void> {
  await ensureFonts()
  const ctx = setup(canvas)

  wordmark(ctx, 110)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `64px ${FONT_DISPLAY}`
  ctx.fillStyle = INK
  ctx.fillText('TEMPORADA', 540, 216)

  ctx.font = `800 26px ${FONT_BODY}`
  tracking(ctx, 5)
  ctx.fillStyle = MUTE
  const plural = model.jornadas === 1 ? 'JORNADA' : 'JORNADAS'
  ctx.fillText(`${model.jornadas} ${plural} · RANKING ELO`, 540, 262)
  tracking(ctx, 0)

  const top = 330
  const rowH = 148
  const gap = 20
  model.rows.forEach((row, i) => {
    const y = top + i * (rowH + gap)
    const primero = row.pos === 1
    glassCard(ctx, 60, y, 960, rowH, 28)
    if (primero) {
      rr(ctx, 60, y, 960, rowH, 28)
      ctx.strokeStyle = 'rgba(198, 244, 50, 0.45)'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    ctx.textBaseline = 'middle'

    ctx.textAlign = 'center'
    ctx.font = `46px ${FONT_DISPLAY}`
    ctx.fillStyle = primero ? LIME : MUTE
    ctx.fillText(String(row.pos), 122, y + rowH / 2)

    avatar(ctx, 240, y + rowH / 2, 46, row.hue, row.emoji)

    ctx.textAlign = 'left'
    ctx.font = `600 36px ${FONT_BODY}`
    ctx.fillStyle = INK
    ctx.fillText(ellipsis(ctx, row.name, 480), 320, y + rowH / 2 - 14)
    ctx.font = `600 26px ${FONT_BODY}`
    ctx.fillStyle = MUTE
    const sub: string[] = []
    if (row.titles > 0) sub.push(`👑×${row.titles}`)
    if (row.streak >= 2) sub.push(`🔥${row.streak}`)
    ctx.fillText(sub.join('  ') || (row.pos === 1 ? 'Líder de la temporada' : '—'), 320, y + rowH / 2 + 28)

    ctx.textAlign = 'right'
    ctx.font = `52px ${FONT_DISPLAY}`
    ctx.fillStyle = primero ? LIME : INK
    ctx.fillText(String(row.elo), 940, y + rowH / 2)
  })

  footer(ctx)
}
