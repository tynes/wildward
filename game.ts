import {
  advance,
  bounds,
  cell,
  center,
  clamp,
  courses,
  finish,
  neighbor,
  openings,
  peer,
  platforms,
  world,
} from './courses.ts'
import type { Button, Dir, Gift, Platform } from './courses.ts'
export type Cue = 'grab' | 'jump' | 'land' | 'block' | 'cross' | 'pan' | 'start' | 'move' | 'snap' | 'catch'
export type Phase = 'ready' | 'prepare' | 'race' | 'pan' | 'point' | 'over'
type Action = 'idle' | 'run' | 'jump' | 'wall' | 'swing' | 'flung' | 'fall' | 'rebound'
type Runner = {
  x: number
  y: number
  vx: number
  vy: number
  facing: number
  stride: number
  action: Action
  under: Platform | null
  timer: number
}
type Rope = { anchor: Platform; length: number; reach: number; tension: number; strain: number }
const gravity = 2680,
  jumpGravity = 2625
// Position is the centre of the bottom edge of a one-tile square.
export const height = cell,
  radius = cell / 2
export const gripHeight = cell * 0.89,
  hookDepth = 10
export const cooldown = { whip: 12, double: 9, burst: 13 }
export const slowDuration = 2,
  slowCooldown = 14,
  burstDuration = 1.65
export const trapTime = 2.4
const speed = 510,
  airAcceleration = 4800
const countdown = (t: number, dt: number) => (t - dt < 1e-8 ? 0 : t - dt)
export const spawnX = (p: Platform) => (p.gate === 'W' || p.id === 'start' ? cell * 0.65 : center(p))
const spawn = (p: Platform): Runner => ({
  x: spawnX(p),
  y: p.y * cell,
  vx: 0,
  vy: 0,
  facing: 1,
  stride: 0,
  action: 'idle',
  under: p,
  timer: 0,
})
const emptyTimers = () => ({ whip: 0, double: 0, burst: 0 })

export class Game {
  phase: Phase = 'ready'
  clock = 0
  elapsed = 0
  level = 0
  rooms = courses.map((_, i) => platforms(i))
  get terrain() {
    return this.rooms[this.level]
  }
  get course() {
    return courses[this.level]
  }
  get entry() {
    return this.block(this.entryId)
  }
  entryId = 'start'
  runner = spawn(this.entry)
  target: Platform | null = null
  move: 'stretch' | 'dive' | 'hop' | 'bound' = 'bound'
  practice = false
  lives = 3
  path = [0]
  passages = new Set<string>()
  reason: '' | 'fall' | 'trap' | 'shrine' | 'passage' = ''
  slowTime = 0
  slowWait = 0
  burstTime = 0
  get runnerRate() {
    return (this.slowTime > 0 ? 0.4 : 1) * (this.burstTime > 0 ? 1.4 : 1)
  }
  slow() {
    if (this.phase !== 'race' || this.slowWait > 0) return false
    this.slowTime = slowDuration
    this.slowWait = slowCooldown
    this.cue('catch')
    return true
  }
  timers = emptyTimers()
  lastGift?: Gift
  giftTime = 0
  rope: Rope | null = null
  scrollY = this.camera(this.runner.y)
  nextLevel = 0
  nextEntry = ''
  travel: Dir = 'E'
  seal = 0
  fastFall = false
  answered = false
  cue: (cue: Cue) => void = () => {}
  private takeoff: Platform | null = null
  private startOffset = 0
  private flight = 0
  private aim = 0
  private catchY = 0
  private originY = 0
  private launchY = 0
  private wallSide = 0
  private visits = new Map<Platform, number>()
  doubleJumped = false
  impact = 0
  private airSpeed = 0
  block(id: string) {
    return this.terrain.find((p) => p.id === id)!
  }
  get pan() {
    const k = clamp(this.clock / 0.72, 0, 1)
    return k * k * (3 - 2 * k)
  }
  get windingUp() {
    return this.runner.action === 'run' && this.runner.vx === 0
  }
  get reeling() {
    return !!this.rope && this.runner.timer >= 2.15
  }
  get progress() {
    return this.runner.action === 'jump'
      ? clamp(this.runner.timer / this.flight, 0, 1)
      : this.runner.action === 'fall'
        ? clamp(1 - (this.catchY - this.runner.y) / (8 * cell), 0, 1)
        : 0
  }
  get won() {
    return this.reason === 'trap' || this.reason === 'fall'
  }
  get inPit() {
    return !!this.course.pit && this.runner.under?.id === this.course.pit
  }
  get waysOut() {
    if (!this.inPit) return []
    return ['X', 'B'].map((id) => this.block(id)).filter((p) => p.amount < 0.65)
  }
  get sealed() {
    return this.inPit && !this.waysOut.length
  }
  get cameraHeight() {
    return world.height
  }
  camera(y: number) {
    return clamp((y - 12 * cell) * 0.82 - 1.25 * cell, -3.6 * cell, world.bottom - world.height + 4 * cell)
  }
  private change(phase: Phase) {
    this.clock = 0
    this.phase = phase
  }
  start(practice = false, area = 0) {
    this.practice = practice
    if (this.phase !== 'ready' || practice) this.rooms = courses.map((_, i) => platforms(i))
    this.lives = 3
    this.elapsed = 0
    this.timers = emptyTimers()
    this.slowTime = this.slowWait = this.burstTime = 0
    this.path = [practice ? area : 0]
    this.passages.clear()
    this.enter(this.path[0], courses[this.path[0]].entry)
    this.cue('start')
  }
  private enter(id: number, entry: string) {
    this.level = id
    this.entryId = entry
    this.runner = spawn(this.entry)
    this.scrollY = this.camera(this.runner.y)
    this.visits.clear()
    this.seal = 0
    this.giftTime = 0
    this.reason = ''
    this.resetJump()
    this.change('prepare')
  }
  private resetJump() {
    this.target = null
    this.rope = null
    this.doubleJumped = false
    this.answered = false
    this.fastFall = false
    this.wallSide = 0
  }
  press(b: Button) {
    if (this.phase !== 'ready' && this.phase !== 'prepare' && this.phase !== 'race') return
    for (const p of this.terrain) if (p.button === b) p.goal = 1 - p.goal
    if (this.target?.button === b && !this.runner.under) this.answered = true
    this.cue('grab')
  }
  private finishRoom(reason: Game['reason']) {
    this.slowTime = this.burstTime = 0
    this.reason = reason
    if (reason === 'fall') this.lives--
    this.cue(this.won ? 'block' : 'cross')
    this.change('point')
  }
  private leave(p: Platform) {
    if (p.id === 'shrine' && this.level === finish) {
      this.finishRoom('shrine')
      return
    }
    if (!p.gate) return
    const to = neighbor(this.level, p.gate)
    if (to === undefined) return
    this.slowTime = this.burstTime = 0
    this.travel = p.gate
    this.nextLevel = to
    this.nextEntry = peer(this.level, p.id).id
    this.rope = null
    if (this.practice) this.finishRoom('passage')
    else {
      this.passages.add(this.level + '/' + p.id)
      this.passages.add(to + '/' + this.nextEntry)
      this.cue('pan')
      this.change('pan')
    }
  }
  step(real: number) {
    let dt = real
    if (this.phase === 'over') return
    // Powers and player-controlled blocks use unscaled time. Only the
    // autonomous runner's physics use the two speed multipliers.
    if (this.phase === 'race' || this.phase === 'pan') {
      this.elapsed += real
      for (const kind of ['whip', 'double', 'burst'] as const)
        this.timers[kind] = countdown(this.timers[kind], real)
      this.slowWait = countdown(this.slowWait, real)
      this.giftTime = countdown(this.giftTime, real)
      if (this.phase === 'race') {
        dt *= this.runnerRate
        this.slowTime = countdown(this.slowTime, real)
        this.burstTime = countdown(this.burstTime, real)
      }
    }
    this.clock += dt
    if (this.phase === 'point') {
      if (this.clock < 0.84) return
      if (this.practice) this.start(true, this.level)
      else if (this.reason === 'fall' && this.lives > 0) {
        // Rewind the room but keep power cooldowns and world progress.
        this.rooms[this.level] = platforms(this.level)
        this.enter(this.level, this.entryId)
      } else this.change('over')
      return
    }
    if (this.phase === 'pan') {
      if (this.pan === 1) {
        this.path.push(this.nextLevel)
        this.enter(this.nextLevel, this.nextEntry)
      }
      return
    }
    const r = this.runner
    for (const p of this.terrain) {
      advance(p, real)
      // Express support motion in runner seconds for sweeps and rope tension.
      p.vx *= real / dt
      p.vy *= real / dt
    }
    if (r.under) {
      r.x += r.under.vx * dt
      r.y = r.under.y * cell
    }
    if (this.phase === 'ready') return
    if (this.phase === 'prepare') {
      if (this.clock < (this.level === 0 ? 1.8 : 1.04)) return
      this.change('race')
      this.land(this.entry)
    }
    r.timer += dt
    if (r.under) {
      this.run(r.under, dt, real)
      if (r.under) this.clearSides(r.under)
    } else if (r.action === 'wall') {
      // A neighbouring slide can close the gap during wall contact.
      this.collide(dt, r.x, r.y)
      if (r.action === 'wall' && r.timer > 0.15) {
        r.action = 'rebound'
        r.timer = 0
        r.vx = -this.wallSide * 295
        r.vy = -990
        r.facing = -this.wallSide
        this.cue('jump')
      }
    } else if (this.rope) this.swing(dt, this.rope)
    else this.air(dt)
    const dest = this.target?.y !== undefined ? this.target.y * cell : r.y
    let gaze = r.y + clamp((dest - r.y) * 0.45, -144, 140)
    if (r.action === 'jump')
      gaze = Math.min(r.y + 230, this.originY + (this.launchY - this.originY) * this.progress)
    if (r.action === 'fall') gaze = r.y + 150
    if (this.rope) gaze = r.y - 112
    this.scrollY += (this.camera(gaze) - this.scrollY) * (1 - Math.exp(-dt * 6))
  }
  // The runner can be standing still as a wall moves into their side.
  // Keep the square flush with that wall, including on the landing frame.
  private clearSides(support?: Platform) {
    const r = this.runner
    for (const p of this.terrain) {
      if (p === support) continue
      const { top, bottom, left, right } = bounds(p)
      if (r.y <= top || r.y - height >= bottom || r.x <= left - radius || r.x >= right + radius) continue
      r.x = r.x < center(p) ? left - radius : right + radius
    }
  }
  private land(p: Platform) {
    this.resetJump()
    const r = this.runner
    this.impact = clamp(r.vy / 1100, 0, 1)
    r.under = p
    r.y = p.y * cell
    r.action = 'run'
    r.timer = r.vy = r.vx = 0
    this.clearSides(p)
    this.takeoff = p
    this.startOffset = r.x - center(p)
    if (p.gift && !p.claimed) {
      this.lastGift = p.gift
      p.claimed = true
      this.giftTime = this.timers[p.gift] > 0 ? 1.5 : 0
      this.timers[p.gift] = Math.max(0, this.timers[p.gift] - 4)
      this.cue('catch')
    } else this.cue('land')
    const count = (this.visits.get(p) ?? 0) + 1
    this.visits.set(p, count)
    if (count >= 3) {
      this.finishRoom('trap')
      return
    }
    this.target = p.next ? this.block(p.next) : null
    if (this.target) r.facing = Math.sign(center(this.target) - r.x) || 1
    // Sprint off a switch towards the next ledge, never on a room spawn.
    if (p.button && this.target && this.timers.burst === 0 && !this.inPit) {
      this.use('burst')
      this.burstTime = burstDuration
      this.cue('move')
    }
  }
  private run(p: Platform, dt: number, real: number) {
    const r = this.runner
    if (this.inPit) {
      const escape = this.waysOut
      this.target = escape[0] ?? null
      if (!this.target) {
        this.seal += real
        r.timer = 0
        r.facing = Math.sin(this.seal * 7) > 0 ? 1 : -1
        this.startOffset = r.x - center(p)
        if (this.seal >= trapTime) this.finishRoom('trap')
        return
      }
      this.seal = 0
    }
    if (this.level === 0 && p.button === 'B') this.target = this.block(p.amount > 0.6 ? 'E-low' : 'E')
    const t = this.target
    if (!t) {
      const endX = p.gate === 'E' ? world.width : p.gate === 'S' ? (p.x + p.w) * cell : center(p)
      const dx = endX - r.x
      if (Math.abs(dx) > speed * dt) {
        r.facing = Math.sign(dx)
        r.vx = r.facing * speed
        r.x += r.vx * dt
        r.stride += speed * dt
      } else if (r.timer > 0.26) {
        r.x = endX
        if (p.gate === 'S' || p.gate === 'N') {
          // Move through the shaft. Its opening is the only way out.
          r.under = null
          r.action = 'rebound'
          r.timer = 0
          r.vy = p.gate === 'S' ? -174 : -1100
          r.vx = p.gate === 'S' ? 248 : 0
          this.cue('jump')
        } else this.leave(p)
      }
      return
    }
    const dir = Math.sign(center(t) - center(p)) || r.facing
    r.facing = dir
    // Leave room to clear the near corner of a raised slide, even if
    // it has moved flush against the takeoff block since the last jump.
    const edge = center(p) + dir * (this.inPit ? cell : (p.w * cell) / 2 - radius)
    const approach = (center(t) - edge) * dir - (t.w * cell) / 2
    const backoff = t.y < p.y ? clamp(cell - approach, 0, (p.w * cell) / 2 - radius) : 0
    // Spend the approach time gaining speed. Measure the run-up relative
    // to the moving support so it can carry the runner during the stride.
    const takeoff = edge - dir * backoff
    const start = center(p) + this.startOffset
    const delay = this.inPit ? 1.45 : t.button ? 0.49 : 0.24
    const u = clamp(r.timer / delay, 0, 1)
    const stride = u * (0.48 + 0.52 * u)
    const destination = start + (takeoff - start) * stride
    const walk = clamp(destination - r.x, -speed * dt, speed * dt)
    r.vx = walk / dt
    r.x += walk
    r.stride += Math.abs(walk)
    if (u < 1 || Math.abs(takeoff - r.x) > 0.01) return
    this.launch(t)
  }
  private launch(p: Platform) {
    if (this.level === 0 && p.button === 'Y' && p.amount > 0.65) {
      p = this.block('A')
      this.target = p
    }
    const r = this.runner
    const dx = center(p) - r.x,
      dy = p.y * cell - r.y
    const duration = Math.max(0.677, Math.abs(dx) / 772, Math.sqrt(Math.abs((2 * dy) / jumpGravity)) + 0.24)
    this.flight = duration
    this.launchY = p.y * cell
    this.originY = r.y
    r.under = null
    r.timer = 0
    r.action = 'jump'
    this.move = dy > 135 ? 'dive' : Math.abs(dx) > 360 ? 'stretch' : Math.abs(dx) < 165 ? 'hop' : 'bound'
    r.vx = dx / duration
    r.vy = dy / duration - (jumpGravity * duration) / 2
    r.facing = Math.sign(dx) || r.facing
    this.cue('jump')
  }
  private use(kind: Gift) {
    this.timers[kind] = cooldown[kind]
  }
  private tryDoubleJump() {
    const target = this.target,
      back = this.takeoff,
      r = this.runner
    if (
      !target ||
      !back ||
      !this.answered ||
      this.doubleJumped ||
      this.timers.double > 0 ||
      this.progress < 0.43 ||
      this.progress > 0.8
    )
      return
    const projected = r.x + r.vx * (this.flight - r.timer)
    if (
      Math.abs(center(target) - projected) < (target.w * cell) / 2 + radius &&
      Math.abs(target.y * cell - this.launchY) < cell * 1.35
    )
      return

    // A second upward impulse buys air time. Preserve momentum and accelerate
    // towards the new heading instead of flipping horizontal velocity.
    const impulse = 610
    const acceleration = airAcceleration
    const candidates = [back, target]
    for (const ledge of candidates) {
      const dy = ledge.y * cell - r.y
      const d = impulse * impulse + 2 * jumpGravity * dy
      if (d < 0) continue
      const time = (impulse + Math.sqrt(d)) / jumpGravity
      const dx = center(ledge) - r.x
      // Solve dx = v*t - (v-v0)*abs(v-v0)/(2*a) for the cruise speed.
      const distance = dx - r.vx * time
      const root = time * time - (2 * Math.abs(distance)) / acceleration
      if (root < 0) continue
      const vx = r.vx + Math.sign(distance) * acceleration * (time - Math.sqrt(root))
      if (Math.abs(vx) > 800) continue
      this.use('double')
      this.doubleJumped = true
      this.target = ledge
      this.airSpeed = vx
      this.flight = time
      this.originY = r.y
      this.launchY = ledge.y * cell
      r.timer = 0
      r.vy = -impulse
      this.answered = false
      this.cue('jump')
      return
    }
  }

  // Check the whole body against the opening. A closed side stops
  // motion, a closed ceiling cuts the jump short, and thorns cost a life.
  private boundary() {
    const r = this.runner
    const side = r.x < radius ? 'W' : r.x > world.width - radius ? 'E' : null
    const dir = r.y > world.bottom ? 'S' : r.y < height ? 'N' : side
    if (!dir) return false
    if (side && dir !== side) {
      r.x = clamp(r.x, radius, world.width - radius)
      r.vx = 0
    }
    const horizontal = dir === 'E' || dir === 'W'
    const from = horizontal ? r.y - height : r.x - radius
    const to = horizontal ? r.y : r.x + radius
    const gap = openings[this.level].find(
      (o) => o.dir === dir && from >= o.from * cell && to <= o.to * cell,
    )
    if (gap) {
      if (!horizontal || r.x <= 0 || r.x >= world.width) {
        this.leave(this.block(gap.id))
        return true
      }
    } else if (dir === 'S') {
      r.y = world.bottom
      this.clearSides()
      this.rope = null
      this.finishRoom('fall')
      return true
    } else if (dir === 'N') {
      r.y = height
      r.vy = Math.max(0, r.vy)
    } else {
      r.x = dir === 'W' ? radius : world.width - radius
      r.vx = 0
    }
    return false
  }

  // Swept collisions in tile coordinates transformed to the moving block's
  // frame. Tops, undersides and both edges all use the same physical bounds.
  private collide(dt: number, px: number, py: number) {
    const r = this.runner
    if (this.boundary()) return true
    let first = Infinity,
      hit: Platform | undefined
    for (const p of this.terrain) {
      const box = bounds(p)
      const x0 = px + p.vx * dt,
        y0 = py + p.vy * dt
      const down = r.y - y0
      if (down > 0 && y0 <= box.top + 1e-6 && r.y >= box.top) {
        const f = clamp((box.top - y0) / down, 0, 1)
        const x = x0 + (r.x - x0) * f
        if (x > box.left - radius && x < box.right + radius && f < first) {
          hit = p
          first = f
        }
      }
      const beforeBottom = py + (p.button === 'B' ? 0 : p.vy * dt)
      if (
        beforeBottom - height >= box.bottom - 1e-6 &&
        r.y - height < box.bottom &&
        r.x > box.left - radius &&
        r.x < box.right + radius
      ) {
        r.y = box.bottom + height
        r.vy = Math.max(0, r.vy)
      }
    }
    if (hit) {
      this.land(hit)
      return true
    }
    for (const p of this.terrain) {
      const { left, right, top, bottom } = bounds(p)
      if (r.y <= top || r.y - height >= bottom) continue
      const old = px + p.vx * dt
      const side =
        old <= left - radius + 1e-6 && r.x > left - radius
          ? 1
          : old >= right + radius - 1e-6 && r.x < right + radius
            ? -1
            : 0
      if (!side) continue
      r.x = side === 1 ? left - radius : right + radius
      // A closing bridge (or slide against a wall) can leave a gap
      // narrower than the runner. Release into the space below the seam.
      for (const q of this.terrain) {
        if (p === q) continue
        const b = bounds(q)
        if (
          r.y <= b.top ||
          r.y - height >= b.bottom ||
          r.x <= b.left - radius + 1e-6 ||
          r.x >= b.right + radius - 1e-6
        )
          continue
        // Stay beside the taller face when only one obstacle ends here.
        if (b.bottom > bottom) r.x = side === 1 ? b.right + radius : b.left - radius
        r.y = Math.min(bottom, b.bottom) + height
        this.beginFall()
        return true
      }
      if (!this.rope && r.action === 'jump' && p.h >= 2) {
        r.action = 'wall'
        r.timer = 0
        this.wallSide = side
        r.vy = 0
        this.cue('land')
      }
      r.vx = p.vx
      return r.action === 'wall'
    }
    return false
  }
  private beginFall() {
    this.resetJump()
    const r = this.runner
    r.action = 'fall'
    r.timer = 0
    r.under = null
    r.vy = Math.max(230, r.vy)
    r.vx = 0
    this.aim = r.x
    this.catchY = world.bottom
    let best = Infinity
    for (const p of this.terrain) {
      const dx = Math.abs(center(p) - r.x),
        dy = p.y * cell - r.y
      if (dy < 70 || dx > Math.min(355, dy * 0.92)) continue
      const cost = dy + dx * 0.5
      if (cost >= best) continue
      best = cost
      this.target = p
      this.aim = center(p)
      this.catchY = p.y * cell
    }
    if (this.target) r.facing = Math.sign(this.aim - r.x) || 1
  }
  private canLandBelow() {
    const r = this.runner
    return this.terrain.some((p) => {
      return (
        r.y <= (p.homeY + p.dy) * cell &&
        r.x >= Math.min(p.homeX, p.homeX + p.dx) * cell - radius &&
        r.x <= (Math.max(p.homeX, p.homeX + p.dx) + p.w) * cell + radius
      )
    })
  }
  private air(dt: number) {
    const r = this.runner
    const px = r.x,
      py = r.y
    if (r.action === 'fall') {
      this.fastFall = !this.target && !this.canLandBelow()
      r.vy = this.fastFall ? Math.max(1950, r.vy + dt * 6200) : Math.min(1390, r.vy + dt * gravity)
      r.vx = clamp((this.aim - r.x) / Math.max(0.09, (this.catchY - r.y) / r.vy), -395, 395)
      r.x += r.vx * dt
      r.y += r.vy * dt
    } else {
      if (r.action === 'jump') {
        this.tryDoubleJump()
        if (this.doubleJumped) {
          r.vx += clamp(this.airSpeed - r.vx, -airAcceleration * dt, airAcceleration * dt)
          if (Math.abs(r.vx) > 10) r.facing = Math.sign(r.vx)
        }
      }
      const a = r.action === 'jump' ? jumpGravity : gravity
      r.x += r.vx * dt
      r.y += r.vy * dt + (a * dt * dt) / 2
      r.vy += a * dt
    }
    if (this.collide(dt, px, py)) return
    if (r.action === 'fall') {
      if (this.target && r.y > this.catchY + 5) this.beginFall()
      return
    }
    if (r.action !== 'jump' || r.timer < this.flight + 0.04 || r.vy <= 0) return
    const p = this.target
    if (p?.button && !this.timers.whip && !this.doubleJumped) {
      const d = Math.hypot(center(p) - r.x, p.y * cell + hookDepth - r.y + gripHeight)
      if (d < 310) {
        const reach = clamp(d, 148, 242)
        this.rope = { anchor: p, reach, length: reach, tension: 0, strain: 0 }
        r.action = 'swing'
        r.timer = 0
        r.vx *= 0.68
        r.vy *= 0.55
        this.use('whip')
        this.cue('catch')
        return
      }
    }
    this.beginFall()
  }
  private swing(dt: number, rope: Rope) {
    const r = this.runner,
      p = rope.anchor
    // A rope pulls only under tension. Resolve the spring and damping along
    // the rope in the moving anchor's frame, preserving sideways momentum.
    const dx = r.x - center(p),
      dy = r.y - gripHeight - p.y * cell - hookDepth
    const distance = Math.hypot(dx, dy) || 1
    const nx = dx / distance,
      ny = dy / distance
    const reel = clamp((r.timer - 2.56 + 0.41) / 0.41, 0, 1)
    rope.length = rope.reach - (rope.reach - 76) * reel * reel
    const stretch = distance - rope.length
    const reelSpeed = (2 * (rope.reach - 76) * reel) / 0.41
    const outward = (r.vx - p.vx) * nx + (r.vy - p.vy) * ny + reelSpeed
    rope.tension = stretch > 0 ? clamp(670 * stretch + 38 * outward, 0, 34000) : 0
    const drag = Math.exp(-0.72 * dt)
    r.vx = (r.vx - nx * rope.tension * dt) * drag
    r.vy = (r.vy + (gravity - ny * rope.tension) * dt) * drag
    // Grip friction limits the energy an anchor reversal can impart.
    const loss = Math.max(1, Math.hypot(r.vx, r.vy) / 1080)
    r.vx /= loss
    r.vy /= loss
    const px = r.x,
      prev = r.y
    r.x += r.vx * dt
    r.y += r.vy * dt
    if (this.collide(dt, px, prev)) return
    // A sharp pull against the swing can overpower the runner's grip.
    // Allow the initial cast to settle before measuring sustained overload.
    rope.strain = clamp(rope.strain + dt * (r.timer > 0.25 && stretch > 35 ? 1 : -2), 0, 0.05)
    if (rope.strain >= 0.033) {
      this.cue('snap')
      this.release(true)
    } else if (r.timer >= 2.56) this.release(false)
  }

  private release(slipped: boolean) {
    const r = this.runner,
      p = this.rope!.anchor
    this.rope = null

    r.timer = 0
    if (slipped) {
      r.action = 'flung'
      return
    }
    // The runner can kick off once, with a limited horizontal correction.
    // Both the subsequent flight and the landing use ordinary collisions.
    r.action = 'rebound'
    const drop = r.y - p.y * cell
    const lift = Math.sqrt(2 * gravity * (Math.max(0, drop) + 68))
    const duration = (lift + Math.sqrt(2 * gravity * 68)) / gravity
    r.vx += clamp((center(p) - 12 - r.x) / duration - r.vx, -320, 320)
    r.vy += clamp(-lift - r.vy, -1150, 0)
    this.cue('jump')
  }
}
