import { Game, slowDuration, spawnX, gripHeight, hookDepth, trapTime } from './game'
import { center, cols, rows, cell, world, clamp, courses, buttons, walls, openings, label } from './courses'
import type { Dir, Platform } from './courses'
export const powerColor = { whip: '#ffcf82', double: '#9ce5fe', burst: '#ffac94' }
export const powerPath = {
  whip: 'M-10 10Q-6 -1 4 -1C15 -1 13 -13 3 -12C-6 -12 -9 -5 -5 1L4 10',
  double: 'M-10 10L0 1L10 10M-10 -1L0 -10L10 -1',
  burst: 'M2 -13L-10 3H-1L-3 13L11 -4H2Z',
}
const image = (name: string) => {
  const img = new Image()
  img.src = import.meta.env.BASE_URL + 'art/' + name + '.webp'
  return img
}
const first = image('greenwood'),
  more = image('groves')
const tau = Math.PI * 2
const sin = Math.sin
const cream = '#fff8d5'
const ink = '#072529'
const gold = '#ffe597'

export function scene(canvas: HTMLCanvasElement, g: Game) {
  let pad = false
  const c = canvas.getContext('2d')!
  const dot = (x: number, y: number, r: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    c.fill()
  }
  const glow = (x: number, y: number, r: number, color: string) => {
    const gradient = c.createRadialGradient(x, y, 0, x, y, r)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = gradient
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const path = (d: string, color: string, width = 0) => {
    const p = new Path2D(d)
    if (width) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke(p)
    } else {
      c.fillStyle = color
      c.fill(p)
    }
  }
  const star = (x: number, y: number, r: number, col: string) => {
    c.save()
    c.translate(x, y)
    c.scale(r, r)
    path('M0 -1 Q.1 -.1 .62 0 Q.1 .1 0 1 Q-.1 .1 -.62 0 Q-.1 -.1 0 -1', col)
    c.restore()
  }
  function crystal(x: number, y: number, scale: number, mirror: number) {
    c.save()
    c.translate(x, y)
    c.scale(mirror * scale, scale)
    glow(6, -26, 87, '#5bf9e63b')
    path('M-16 0L-21 -48L-6 -86L12 -54L17 2Z', '#3793a0')
    path('M-6 -86L-4 -46L-21 -48Z', '#b6fff1')
    path('M-6 -86L12 -54L-4 -46Z', '#65dbdc')
    path('M-4 -46L12 -54L17 2L-2 2Z', '#1d576e')
    path('M4 1L11 -33L34 -54L36 -28L26 0Z', '#509fbf')
    path('M11 -33L34 -54L24 -26Z', '#abfbf8')
    path('M-21 -48L-4 -46L12 -54M-4 -46L-2 -10', '#c3fff4', 1.65)
    c.restore()
  }

  function cave(shift: number, start: number, t: number) {
    const amount = clamp((shift + 555 - start) / 485, 0, 1)
    if (!amount) return
    c.save()
    c.globalAlpha *= amount
    const light = c.createRadialGradient(746, 489, 34, 720, 438, 815)
    light.addColorStop(0, '#235168')
    light.addColorStop(0.52, '#172d44')
    light.addColorStop(1, '#0a1422')
    c.fillStyle = light
    c.fillRect(0, 0, 1440, 810)
    for (let j = 0; j < 3; j++) {
      c.save()
      c.translate(0, (start - shift - 140) * (0.1 + j * 0.14))
      for (let i = 0; i < 24; i++) {
        c.save()
        const h = 65 + Math.abs(sin(i * 352 + j * 24)) * 233 + Math.abs(i - 11) * 20 - j * 90
        c.translate(i * 71 - 66, 0)
        const rock = ['#1b394f', '#11293a', '#0a1c2a'][j]
        c.fillStyle = rock
        c.fillRect(-53, -440, 115, Math.max(0, h + 392))
        c.translate(0, h)
        path('M-53 -55L-26 -34L-3 53L19 3L44 -18L62 -55Z', rock)
        path('M-3 53L6 -11L44 -18L19 3Z', '#82c8da0c')
        if (i % 3 === 0) {
          path('M-32 -61Q-39 14 -22 38T-26 94', '#296460', 2)
          for (let l = 0; l < 5; l++) dot(-27 + sin(l) * 7, -5 + l * 14, 3, '#52d9b8')
        }
        c.restore()
      }
      c.restore()
    }
    for (let i = 0; i < 31; i++) {
      const y = 712 + Math.sin(i * 37) * 63 + (start - shift) * 0.1
      const x = i * 52
      if (i % 4 === 0) crystal(x, y + 5, 0.51, i % 8 ? 1 : -1)
      path('M' + x + ' ' + y + 'l-67 130v174h151v-98Z', '#081a28')
      glow(x, y - 154 + sin(i * 65 + t * 0.38) * 76, 13, '#68ffef55')
    }
    c.restore()
  }

  function timeRipple() {
    c.save()
    c.translate(g.runner.x, g.runner.y - cell / 2)
    const a = sin((g.slowTime / slowDuration) * Math.PI)
    c.globalAlpha = a
    glow(0, 0, 141, '#99f7ff88')
    for (let k = 0; k < 15; k++) {
      c.rotate(tau / 15)
      path('M65 0H' + (k % 3 ? 73 : 86), '#c3fff7', 3)
    }
    c.beginPath()
    c.arc(0, 0, 60, -Math.PI / 2, (g.slowTime / slowDuration) * tau - Math.PI / 2)
    c.strokeStyle = '#cfffff'
    c.stroke()
    c.restore()
  }
  function background(stage: number, t: number, scroll: number) {
    const level = courses[stage].region
    const light = stage % 3
    const img = level ? more : first
    const shift = stage === g.level ? g.scrollY : 0
    c.save()
    c.translate(0, -Math.max(0, shift) * 0.083)
    c.scale(1, 1 + ((world.bottom - world.height + 4 * cell) * 0.083) / 810)
    if (img.naturalWidth) {
      if (level === 0) c.drawImage(img, -scroll, 0, 1440 + scroll, 810)
      else
        c.drawImage(
          img,
          ((level - 1) % 2) * 836 + 2,
          level >= 3 ? 473 : 1,
          832,
          467,
          -scroll,
          0,
          1440 + scroll,
          810,
        )
    }
    c.restore()
    c.fillStyle = 'rgba(2,30,51,' + clamp(shift / 2600, 0, 0.52) + ')'
    c.fillRect(0, 0, 1440, 810)
    if (light) {
      c.fillStyle = light === 1 ? '#ffc77516' : '#414bbb21'
      c.fillRect(0, 0, 1440, 810)
    }
    if (stage === 6 || stage === 7 || stage === 5) cave(shift + 500, 410, t)
    const fade = c.createLinearGradient(0, 0, 0, 810)
    fade.addColorStop(0, '#021819ed')
    fade.addColorStop(0.19, '#05212024')
    fade.addColorStop(0.35, '#0e382300')
    fade.addColorStop(0.74, '#011e270a')
    fade.addColorStop(1, '#02151be0')
    c.fillStyle = fade
    c.fillRect(0, 0, 1440, 810)
    for (let i = 1; i < 68 + stage * 2; i++) {
      const a = i * 2871.213 + stage * 33
      const x = (a + sin(t * 0.29 + i) * 27) % 1450,
        y = (i * 173.7 + t * ((i % 4) + 1) * 1.8 + 810 - shift * 0.32) % 810
      const k = (1 + sin(a + t * (0.6 + (i % 3) * 0.45))) * 0.5
      if (i % 7 === 0) {
        c.save()
        c.translate(x, y)
        c.rotate(t * 0.7 + i)
        c.scale(sin(i + t), 1)
        path('M-7 0 Q-3 -5 7 0 Q3 6 -7 0', i % 2 ? '#b8cc56a8' : '#69bb6c99')
        c.restore()
      } else {
        if (i % 3 === 0) glow(x, y, k * 17 + 1, '#ffec6e4a')
        if (i % 11 === 0) star(x, y, k * 8, gold)
        else dot(x, y, 0.4 + k * (i % 3 === 0 ? 2 : 1), 'rgba(255,244,154,' + (0.35 + 0.63 * k) + ')')
      }
    }
  }
  function lasso(t: number) {
    if (!g.rope) return
    const { anchor, length, tension } = g.rope
    const x = center(anchor),
      y = anchor.y * cell + hookDepth
    const dx = g.runner.x - x,
      dy = g.runner.y - gripHeight - y
    // Add sag only when the line is slack. The bright moving knots show
    // which way the line runs and speed up as the runner reels it in.
    const sag = clamp(length - Math.hypot(dx, dy), 0, 100) * 0.65
    const color = tension > 16500 ? '#ff7850' : g.reeling ? '#ffb341' : gold
    c.save()
    c.translate(x, y)
    const line = 'M0 0 q' + dx * 0.5 + ' ' + (dy * 0.5 + sag) + ' ' + dx + ' ' + dy
    path(line, '#19332cc9', 6)
    c.shadowBlur = 9
    c.shadowColor = color
    path(line, color, g.reeling ? 3.7 : 2.9)
    c.shadowBlur = 0
    glow(0, 0, 36 + 4 * sin(15 * t), color + 'af')
    c.strokeStyle = color
    c.lineWidth = 3
    c.beginPath()
    c.ellipse(0, 0, 12, 8, 0, 0, tau)
    c.stroke()
    for (let i = 0; i < 4; i++) {
      const u = (i * 0.25 + 1 - ((g.runner.timer * (g.reeling ? 1.55 : 0.4)) % 1)) % 1
      star(dx * u, dy * u + 2 * u * (1 - u) * sag, g.reeling ? 7 : 4, cream)
    }
    c.restore()
  }

  function block(p: Platform, t: number, active: boolean) {
    const w = p.w * cell,
      h = p.h * cell
    const target = active && g.target === p
    const finish = p.id === 'shrine'
    const color = p.button
      ? buttons[p.button].color
      : finish
        ? gold
        : p.gift
          ? powerColor[p.gift]
          : '#a8d7a0'
    const tint = p.button || finish || p.gift
    c.save()
    c.translate(p.x * cell, p.y * cell)
    // Square stone faces, with no lip or underside beyond the collision box.
    c.fillStyle = '#061d24'
    c.fillRect(0, 0, w, h)
    c.save()
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    for (let i = 0; i < p.w; i++)
      for (let j = 0; j < p.h; j++) {
        c.save()
        c.translate(i * cell, j * cell)
        const seed = i * 17 + j * 243 + p.homeX + p.homeY * 15
        const shade = c.createLinearGradient(0, 0, cell, cell)
        shade.addColorStop(0, j ? '#28474c' : '#385858')
        shade.addColorStop(1, j ? '#102732' : '#142f35')
        c.fillStyle = shade
        c.fillRect(1, 1, cell - 2, cell - 2)
        path('M2 50V2H51L46 7H7Z', '#c8ebc721')
        path('M2 52H52V3L46 11V45Z', '#0619207d')
        if (sin(seed) > 0.35) path('M4 13L20 6L34 16L25 25L8 30Z', '#96b4a80a')
        if (j > 0 && sin(seed * 53) < -0.2) path('M15 1L20 14L14 19L25 22L30 32', '#0e252a', 2)
        if (!j || p.button === 'B') {
          path('M0 26H14L27 12L40 26H54M14 26L27 40L40 26', tint ? color + '77' : '#a7c99332', 1.8)
          path('M21 26L27 20L33 26L27 32Z', tint ? color + 'af' : '#b0c49948')
        }
        c.restore()
      }
    const fade = c.createLinearGradient(0, 0, 0, h)
    fade.addColorStop(0, color + (target ? '70' : '38'))
    fade.addColorStop(1, '#00121d4a')
    c.fillStyle = fade
    c.fillRect(0, 0, w, h)
    c.strokeStyle = tint ? color + 'a6' : '#95b88680'
    c.lineWidth = 3
    c.strokeRect(0, 0, w, h)
    c.restore()
    if (!p.button) {
      for (let j = 3; j < w - 4; j += 6) {
        const a = sin(j * 3.4 + p.homeY)
        path(
          'M' + (j - 3) + ' 1l4 ' + (-3 - a * 3) + 'l2 4v' + (6 + 3 * sin(j)) + 'Z',
          a > 0.1 ? '#91b85b' : '#598342',
        )
        if (a > 0.94) dot(j, -3, 2.1, cream)
      }
    }
    c.fillStyle = tint ? color : '#badd77'
    c.shadowColor = color
    c.shadowBlur = target ? 18 : 6
    c.fillRect(0, 0, w, tint ? 4 : 3)
    c.shadowBlur = 0
    if (p.button) {
      const tag = p.id === 'Y2' && p.amount < 0.08 ? null : label(p.button, pad)
      c.save()
      c.translate(p.button === 'Y' && p.amount < 0.08 ? w : w / 2, cell / 2 + 1)
      if (tag) {
        c.fillStyle = target || p.goal !== p.amount ? color : '#062229'
        c.strokeStyle = color
        c.lineWidth = 2
        c.beginPath()
        c.roundRect(-23, -19, 46, 38, 10)
        c.fill()
        c.stroke()
        const fg = target || p.goal !== p.amount ? ink : color
        c.fillStyle = fg
        c.font = '900 26px "Nunito Sans"'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(tag, 0, 2)
      }
      c.restore()
    } else if (finish || p.gift) {
      c.save()
      c.translate(w / 2, cell / 2)
      c.fillStyle = '#09232c'
      c.beginPath()
      c.roundRect(-39, -17, 78, 34, 10)
      c.fill()
      if (finish) {
        glow(0, -14, 98, '#ffc752bf')
        path('M0 -21L13 0L0 21L-13 0Z', cream)
        path('M0 -13L7 0L0 13L-7 0Z', '#f3ac43')
      } else if (p.gift) {
        if (!p.claimed) glow(0, 0, 38, color + 'ab')
        path(powerPath[p.gift], p.claimed ? '#586b6c' : color, 2.9)
      }
      c.restore()
    }
    if (target && p.button && g.phase === 'race') {
      const y = -32 + sin(t * 5) * 3
      glow(w / 2, 0, 86, color + '6e')
      c.save()
      c.translate(w / 2, y)
      dot(0, 0, 19, '#052629cb')
      c.beginPath()
      c.arc(0, 0, 19, -Math.PI / 2, -Math.PI / 2 + g.progress * tau)
      c.lineWidth = 3.5
      c.strokeStyle = gold
      c.stroke()
      path('M-9 6Q-12 -7 10 -10Q10 10 -9 6', cream)
      path('M-9 9L5 -5', '#609457', 2)
      c.restore()
    }
    c.restore()
  }

  // Paint each solid span in local coordinates, with the playable side
  // along y=0. The break between two spans is a real passage.
  function frameRoom(id: number, t: number) {
    const wooded = id < 4 || id === 8
    c.save()
    c.scale(cell, cell)
    function orient(d: Dir, from: number) {
      if (d === 'N') c.translate(from, 0)
      if (d === 'S') {
        c.translate(from, rows)
        c.scale(1, -1)
      }
      if (d === 'W') {
        c.translate(0, from)
        c.transform(0, 1, 1, 0, 0, 0)
      }
      if (d === 'E') {
        c.translate(cols, from)
        c.rotate(Math.PI / 2)
      }
    }
    for (const { dir, from, to } of openings[id]) {
      c.save()
      orient(dir, from)
      const w = to - from
      const light = c.createLinearGradient(0, 0.35, 0, -4)
      light.addColorStop(0, '#83fed500')
      light.addColorStop(0.4, '#75ffc880')
      light.addColorStop(1, '#e1ffbfbd')
      c.fillStyle = light
      c.fillRect(0, -5, w, 5.35)
      for (const x of [0, w]) {
        c.fillStyle = '#cefcb9'
        c.fillRect(x - 0.04, -5, 0.08, 5)
        glow(x, -0.1, 0.85, '#d9ff93be')
      }
      for (let j = 0; j < 13; j++) {
        const d = (j * 0.769 + t * 0.68) % 4
        const x = w * (0.5 + 0.43 * sin(j * 91))
        dot(x, -d, 0.04 + sin(t * 3 + j) * 0.023, '#f6ffbf')
      }
      c.restore()
    }
    // Dark corners continue behind the trunks, outside the playable grid.
    c.fillStyle = '#071d24'
    for (const x of [-10, cols]) for (const y of [-10, rows]) c.fillRect(x, y, 10, 10)
    for (const { dir, from, to } of walls[id]) {
      const w = to - from
      c.save()
      orient(dir, from)
      c.beginPath()
      c.rect(0, -10, w, 10)
      c.clip()
      const light = c.createLinearGradient(0, 0, 0, -4.4)
      light.addColorStop(0, wooded ? '#375748' : '#37556a')
      light.addColorStop(0.36, wooded ? '#193733' : '#183047')
      light.addColorStop(1, '#061b22')
      c.fillStyle = light
      c.fillRect(0, -10, w, 10)
      if (wooded) {
        for (let j = 0; j < 10; j++) {
          c.save()
          c.translate(-3 + sin(j * 3) * 2, -j * 0.48)
          for (let k = 0; k < w + 5; k += 6) {
            c.save()
            c.translate(k, -0.11 * sin(j * 4 + k))
            if (j % 2) c.scale(1, -1)
            path(
              'M0 0L1.1 .14 2.8 -.1 3.8 -.24 4.2 -.22 6.6 .1 4.1 -.06 3.5 -.04 2 .12 1 .38Z',
              '#041c24a9',
            )
            path('M1 .1L3.8 -.34 4.4 -.27 5.2 -.04 4.1 -.19Z', '#bbda8533')
            c.restore()
          }
          c.restore()
        }
        for (let i = 1; i < w; i += 3.8) {
          c.save()
          c.translate(i, -0.8 - sin(i * 22) * 0.28)
          path('M-2 .4Q-.6 .1 0 -.36 Q.32 -.6 1.8 .19Q.4 -.13 0 .11Q-.62 .3 -2 .4', '#123231')
          path('M-.6 0Q.06 -.73 .64 0Q.06 .43 -.6 0Z', '#54705a')
          path('M-.36 0Q.05 -.47 .46 0Q0 .22 -.36 0Z', '#082626')
          c.restore()
        }
      } else {
        for (let j = 0; j < 5; j++)
          for (let i = -1; i < w; i += 2) {
            c.save()
            c.translate(i + (j % 2), -j)
            path('M0 -.9L.18 -1H1.95L2 -.23 1.83 -.04H.1Z', '#0a1a31a6')
            path('M.04 -.91L.2 -.97H1.92L1.66 -.83H.34L.08 -.56Z', '#7c9fb432')
            path('M.08 -.23L.45 -.07 1.24 -.24 1.8 -.05H.14Z', '#82aabb40')
            c.restore()
          }
      }
      c.restore()
      c.save()
      orient(dir, from)
      c.fillStyle = wooded ? '#90b868' : '#87b1b8'
      c.fillRect(0, -0.055, w, 0.055)
      if (dir === 'S') {
        c.fillStyle = '#421f31'
        c.fillRect(0, -0.65, w, 0.65)
        for (let j = 0; j < w * 3; j++) {
          c.save()
          c.translate(j / 3, 0)
          c.scale(0.34, 0.32 + 0.33 * Math.abs(sin(j * 77)))
          path('M0 -1L.44 0L1 -1Z', '#ae4050')
          path('M.1 -1L.44 0L.61 -.84Z', '#ffb768')
          c.restore()
        }
      } else if (wooded) {
        for (let j = 0.1; j < w; j += 0.32) {
          c.save()
          c.translate(j, -0.1 - Math.abs(sin(j * 4)) * 0.24)
          c.rotate(sin(j * 82) * 0.96)
          const size = 0.28 + 0.38 * Math.abs(sin(j * 13))
          c.scale(size, size)
          path('M0 -.38Q-.66 .16 0 1.03Q.49 .3 0 -.38Z', sin(j * 11) > 0.1 ? '#23604c' : '#417647')
          path('M0 -.18L0 1.03Q.46 .3 0 -.18Z', sin(j * 11) > 0.1 ? '#4c904c' : '#7ea746')
          c.restore()
        }
      }
      c.restore()
    }
    c.restore()
  }

  function room(id: number, scroll: number, t: number, active: boolean) {
    c.save()
    const viewportW = canvas.width / c.getTransform().a,
      viewportH = canvas.height / c.getTransform().a
    c.beginPath()
    c.rect((world.width - viewportW) / 2, (world.height - viewportH) / 2, viewportW, viewportH)
    c.clip()
    c.translate(0, -scroll)
    frameRoom(id, t)
    // Sparse registration points use the same tile pitch as the atlas.
    for (let x = 1; x < cols; x++)
      for (let y = 1; y < rows; y++) {
        dot(x * cell, y * cell, 1.35, '#ebffd547')
      }
    const platforms = g.rooms[id]
    for (const p of platforms) {
      if (!p.button) continue
      const x = p.homeX + (p.goal ? 0 : p.dx)
      const y = p.homeY + (p.goal ? 0 : p.dy)
      c.strokeStyle = buttons[p.button].color + '72'
      c.lineWidth = 1.6
      c.setLineDash([5, 7])
      c.strokeRect(x * cell, y * cell, p.w * cell, cell)
      c.setLineDash([])
    }
    for (const p of platforms) if (p.id !== 'Y') block(p, t, active)
    block(
      platforms.find((p) => p.id === 'Y')!,
      t,
      active,
    )
    if (active) {
      lasso(t)
      if (g.slowTime > 0) timeRipple()
      if (g.seal) {
        c.beginPath()
        c.arc(g.runner.x, g.runner.y - 32, 54, -Math.PI / 2, (tau * g.seal) / trapTime - Math.PI / 2)
        c.lineWidth = 5
        c.strokeStyle = gold
        c.stroke()
      }
      if (g.phase !== 'pan') runner(g.runner.x, g.runner.y, t)
    }
    c.restore()
  }
  // Pose coordinates use hundredths of the collision square. The feet sit
  // on y=100 and x=0 runs down the centre. Only the FX extend past a tile.
  function runner(x: number, y: number, t: number, passing = false) {
    const r = g.runner
    const run = passing || (r.action === 'run' && g.phase === 'race' && !g.windingUp)
    const jump = !passing && !r.under
    const swing = !!g.rope
    const wall = r.action === 'wall'
    const facing = passing ? (g.travel === 'W' ? -1 : 1) : r.facing
    const phase = passing ? t * 23 : (r.stride / cell) * 3.48
    const stride = sin(phase)
    const impact = run && !passing ? g.impact * Math.max(0, 1 - r.timer / 0.17) : 0
    const air = clamp(r.vy / 950, -1, 1)
    const kick = g.doubleJumped && r.action === 'jump' ? Math.max(0, 1 - r.timer / 0.32) : 0
    const sprint = run ? clamp(Math.abs(r.vx) / 400, 0.42, 1) : 0
    const outline = '#10242a',
      light = '#fff9dc',
      red = '#ff572c',
      skin = '#ffbe77'
    c.save()
    c.translate(x, y - cell)
    c.scale((facing * cell) / 100, cell / 100)

    if (g.burstTime > 0 && !passing) {
      glow(-6, 50, 73, '#ff934772')
      for (let j = 0; j < 5; j++) {
        const a = (r.timer * 3 + j * 0.29) % 1
        path(
          `M${-17 - a * 41} ${26 + j * 11}l${-21 - a * 42} ${j - 2}`,
          j % 2 ? '#ff8b38df' : '#ffeba0bd',
          3 * (1 - a) + 1.4,
        )
      }
    }
    if (kick) {
      c.strokeStyle = '#a1f4ff'
      c.lineWidth = 6 * kick
      c.beginPath()
      c.ellipse(0, 104 + (1 - kick) * 62, 12 + (1 - kick) * 72, 8, 0, 0, tau)
      c.stroke()
    }
    if (!jump) {
      c.fillStyle = '#061d2199'
      c.beginPath()
      c.ellipse(0, 100, 26 + impact * 13, 5, 0, 0, tau)
      c.fill()
      if (impact > 0)
        for (let j = 0; j < 6; j++) {
          const u = r.timer / 0.17
          dot((j - 2.5) * (8 + u * 21), 96 - sin(Math.PI * u) * (6 + 5 * (j % 3)), 4 * impact, '#ffe7a9')
        }
    }
    c.beginPath()
    c.rect(-50, 0, 100, 100)
    c.clip()
    // Settle into a bent stance on impact, then drive the hips forward.
    const tuck = wall
      ? 10
      : swing
        ? 6
        : jump
          ? 3 + kick * 6
          : run
            ? 5 - 4 * Math.abs(stride) + impact * 14
            : 1.2 * sin(t * 4)
    const lean = wall ? -10 : swing ? -5 : jump ? 8 - air * 4 : run ? 9 + 6 * sprint + impact * 3 : 3
    const hip = -lean * 0.43,
      waist = 49 + tuck
    const shoulder = hip + lean,
      top = waist - 23 + Math.abs(lean) * 0.15
    type Point = [number, number]
    const line = (points: Point[], width: number, color: string) => {
      c.lineWidth = width
      c.strokeStyle = color
      c.beginPath()
      for (const [x, y] of points) c.lineTo(x, y)
      c.stroke()
    }
    const limb = (joints: Point[], width: number, fill: string) => {
      line(joints, width + 5.4, outline)
      line(joints, width, fill)
    }
    const leg = (side: number) => {
      const near = side === 1,
        drive = side * stride
      let foot: Point, knee: Point
      if (wall) {
        knee = [near ? 24 : 6, waist + (near ? 0 : 20)]
        foot = near ? [41, 75] : [-12, 94]
      } else if (swing) {
        const trail = clamp((-r.vx * facing) / 26, -19, 19)
        knee = [12 + side * 7 + trail * 0.53, waist + 18]
        foot = [trail + side * 13, near ? 91 : 84]
      } else if (jump) {
        const extend = g.move === 'stretch' ? 7 : 0
        // Bring the feet down under the hips as the landing approaches.
        const reach = clamp((air - 0.16) / 0.84, 0, 1)
        knee = near ? [20 + kick * 5 - 7 * reach, waist + 7 + air * 6] : [-16 + reach * 19, waist + 18]
        foot = near ? [19 + extend - 12 * reach, 80 + air * 11] : [-33 - extend + reach * 25, 74 + air * 16]
      } else if (run) {
        const recovery = Math.max(0, side * Math.cos(phase))
        foot = [drive * 33 - 4, 95 - 27 * recovery - 11 * Math.abs(drive)]
        knee = [hip + drive * 19 + 12 + impact * 4, waist + 17 - drive * 9 - recovery * 11 - impact * 8]
      } else {
        foot = [side * 12, 95]
        knee = [side * 8 + 3, 72]
      }
      limb([[hip, waist], knee, foot], 8.3, near ? '#fff5ce' : '#96c4b8')
      line([[hip, waist], knee], 9, near ? '#273b50' : '#10282e')
      limb([foot, [foot[0] + 7, foot[1] + 0.5]], 6, near ? red : '#dd7341')
    }
    const arm = (side: number) => {
      const near = side === 1
      const drive = run ? -side * stride : jump ? -side * 0.86 : 0.06
      let elbow: Point = [shoulder - 8 + drive * 17, top + 15 - Math.abs(drive) * 7]
      let hand: Point = [shoulder + 3 + drive * 26, top + 13 - drive * 17]
      if (swing) {
        elbow = [near ? 14 : -13, 26]
        hand = [near ? 0 : -7, 11]
      } else if (wall) {
        elbow = [20, top + 10]
        hand = [42, top + side * 8]
      } else if (!run && !jump) {
        elbow = [shoulder - 5, top + 14]
        hand = [hip + 4, waist + 6]
      }
      limb([[shoulder, top + 3], elbow, hand], 6.5, near ? skin : '#c97843')
      dot(hand[0], hand[1], 4, light)
    }
    leg(-1)
    arm(-1)
    leg(1)
    // Tapered ivory racing vest with a vermilion diagonal and dark waistband.
    limb(
      [
        [hip, waist - 1],
        [shoulder, top],
      ],
      15,
      light,
    )
    line(
      [
        [hip, waist - 7],
        [shoulder, top],
      ],
      16,
      light,
    )
    line(
      [
        [hip - 5, waist - 10],
        [shoulder + 6, top + 6],
      ],
      6,
      red,
    )
    line(
      [
        [hip - 6, waist],
        [hip + 5, waist + 1],
      ],
      6,
      '#233342',
    )
    arm(1)
    c.translate(shoulder + lean * 0.24, top - 12)
    c.rotate(lean * 0.012)
    const head = 'M-8 -7L7 -7L10 -2L10 2L13 5L10 6L8 12H2L-7 6Z'
    path(head, outline, 5)
    path(head, skin)
    path('M-8 6L-14 -1L-10 -2L-16 -9L-8 -8L-11 -14L1 -11L11 -12L12 -7L7 -4L0 -5L-4 3Z', outline)
    path('M-13 -10L-7 -10L-9 -14L2 -12L10 -13L12 -10L0 -8Z', '#ff934b')
    path('M4 0L10 1', outline, 2.4)
    path('M0 6L8 9L10 6L8 12H2Z', '#86452f')
    c.restore()
  }

  return (time: number, controller: boolean) => {
    pad = controller
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    const w = Math.round(canvas.clientWidth * ratio),
      h = Math.round(canvas.clientHeight * ratio)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    c.setTransform(w / 1440, 0, 0, h / 810, 0, 0)
    c.lineCap = c.lineJoin = 'round'
    c.fillStyle = '#092f30'
    c.fillRect(0, 0, 1440, 810)
    const p = g.phase === 'pan' ? g.pan : 0
    background(g.level, time, p * 180)
    if (p) {
      c.save()
      c.globalAlpha = p
      background(g.nextLevel, time, 0)
      c.restore()
    }

    const scale = Math.min(w / world.viewWidth, h / world.height)
    c.setTransform(scale, 0, 0, scale, (w - scale * world.width) / 2, (h - scale * world.height) / 2)
    const dx = g.travel === 'E' ? w / scale : g.travel === 'W' ? -w / scale : 0
    const dy = g.travel === 'N' ? -h / scale : g.travel === 'S' ? h / scale : 0
    c.save()
    c.translate(-p * dx, -p * dy)
    room(g.level, g.scrollY, time, true)
    if (g.phase === 'pan') {
      c.translate(dx, dy)
      const entry = g.rooms[g.nextLevel].find((b) => b.id === g.nextEntry)!
      const scroll = g.camera(entry.y * cell)
      room(g.nextLevel, scroll, time, false)
      c.translate(-dx * (1 - p), -dy * (1 - p))
      // Track the runner through the two aligned mouths as the rooms scroll.
      const rise = g.travel === 'N'
      const along = rise ? clamp((p - 0.75) * 4, 0, 1) : p
      const x = g.runner.x + (spawnX(entry) - g.runner.x) * along
      const y = (g.runner.y - g.scrollY) * (1 - p) + (entry.y * cell - scroll) * p
      runner(x, y - (rise ? sin(along * Math.PI) * cell * 1.6 : 0), time, dx !== 0)
    }
    c.restore()
    // Soften the edges as the terrain passes behind the persistent controls.
    c.setTransform(w / 1440, 0, 0, h / 810, 0, 0)
    const veil = c.createLinearGradient(0, 0, 0, 810)
    veil.addColorStop(0, '#02151be0')
    veil.addColorStop(0.12, '#02151b3d')
    veil.addColorStop(0.2, '#02151b00')
    veil.addColorStop(0.78, '#02151b00')
    veil.addColorStop(0.9, '#02151b77')
    veil.addColorStop(1, '#02151bd6')
    c.fillStyle = veil
    c.fillRect(0, 0, 1440, 810)
  }
}
