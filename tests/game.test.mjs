import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Game,
  cooldown,
  height,
  radius,
  trapTime,
  slowDuration,
  slowCooldown,
  burstDuration,
} from '../game.ts'
import {
  advance,
  buttons,
  cell,
  center,
  cols,
  courses,
  finish,
  neighbor,
  opposite,
  ports,
  openings,
  peer,
  walls,
  world,
  rows,
} from '../courses.ts'
import { Controls } from '../input.ts'

const dt = 1 / 120
function until(g, condition, seconds = 15) {
  for (let f = 0; f < seconds / dt; f++) {
    if (condition()) return
    g.step(dt)
  }
  assert.fail(`Timeout in room ${g.level} (${g.phase}, ${g.runner.action}, ${g.reason})`)
}
function jump(g, b, delay) {
  until(g, () => g.runner.action === 'jump' && g.target?.button === b && g.runner.timer >= delay)
  g.press(b)
}

test('nine rooms have only reciprocal cardinal gates and one finish', () => {
  assert.equal(courses.length, 9)
  assert.deepEqual(ports(0), ['E', 'S'])
  assert.deepEqual(ports(8), ['N'])
  assert.equal(neighbor(2, 'E'), undefined)
  assert.equal(neighbor(3, 'W'), undefined)
  assert.equal(neighbor(1, 'S'), undefined)
  const goals = []
  for (const [i, c] of courses.entries()) {
    const gates = c.blocks.filter((b) => b.gate).map((b) => b.gate)
    assert.deepEqual([...new Set(gates)].sort(), ports(i).sort())
    for (const o of openings[i]) {
      const other = peer(i, o.id)
      assert.equal(other.dir, opposite[o.dir])
      assert.equal(other.from, o.from)
      assert.equal(other.to, o.to)
    }
    for (const d of gates) {
      const dest = neighbor(i, d)
      assert.equal(neighbor(dest, opposite[d]), i)
      assert.equal(Math.abs((i % 3) - (dest % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(dest / 3)), 1)
    }
    for (const p of c.blocks) {
      if (!p.next && !p.gate) goals.push([i, p.id])
      if (p.next) assert.ok(c.blocks.some((b) => b.id === p.next))
    }
  }
  assert.deepEqual(goals, [[finish, 'shrine']])
})

test('all 16 switch settings in every room have solid, disjoint, whole-tile blocks', () => {
  for (let i = 0; i < courses.length; i++)
    for (let mask = 0; mask < 16; mask++) {
      const g = new Game()
      g.start(true, i)
      for (const [name, b] of Object.entries(buttons)) if (mask & (1 << b.index)) g.press(name)
      assert.deepEqual([...new Set(g.terrain.flatMap((b) => b.button ?? []))].sort(), ['A', 'B', 'X', 'Y'])
      for (const p of g.terrain) {
        advance(p, 1)
        advance(p, dt)
      }
      for (const p of g.terrain) {
        const { x, y, w, h } = p
        assert.ok([x, y, w, h].every(Number.isInteger))
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= cols && y + h <= rows)
        for (const q of g.terrain)
          if (p !== q)
            assert.ok(
              x + w <= q.x || q.x + q.w <= x || y + h <= q.y || q.y + q.h <= y,
              `${i} ${p.id} overlaps ${q.id}`,
            )
        // Swept landings include the entry, both bridge halves, runes and gates.
        const r = g.runner
        r.under = null
        r.x = center(p)
        r.y = y * cell + 5
        r.vy = 900
        r.action = 'fall'
        assert.ok(g.collide(dt, r.x, y * cell - 3))
        assert.equal(r.under, p)
        assert.equal(r.y, y * cell)
      }
    }
})

test('both routes finish in C3 without forced falls, traps, slowdowns or recovery powers', () => {
  for (const route of [
    [0, 1, 2, 5, 8],
    [0, 3, 6, 7, 4, 5, 8],
  ]) {
    const g = new Game()
    g.start()
    if (route[1] === 3) g.press('Y')
    until(
      g,
      () => {
        assert.equal(g.timers.whip, 0)
        assert.equal(g.timers.double, 0)
        assert.equal(g.slowTime, 0)
        assert.ok(g.runnerRate >= 1)
        return g.phase === 'over'
      },
      85,
    )
    assert.deepEqual(g.path, route)
    assert.equal(g.lives, 3)
    assert.equal(g.runner.under.id, 'shrine')
    assert.equal(g.reason, 'shrine')
    assert.equal(g.won, false)
  }
})
test('one-tile runner accelerates into takeoff and double-jumps back onto the entry ledge', () => {
  const g = new Game()
  g.start()
  assert.equal(height, cell)
  assert.equal(radius * 2, cell)
  until(g, () => g.runner.vx > 0)
  const first = g.runner.vx
  until(g, () => g.runner.timer > 0.42)
  assert.ok(g.runner.vx > first * 2 && g.runner.vx > 400)
  jump(g, 'X', 0.12)
  until(g, () => g.doubleJumped)
  assert.equal(g.timers.double, cooldown.double)
  assert.equal(g.slowTime, 0)
  assert.equal(g.runnerRate, 1)
  const { vx, vy, y } = g.runner
  assert.ok(vx > 0 && vy < 0)
  g.step(dt)
  assert.ok(g.runner.vx > 0 && g.runner.vx < vx)
  until(g, () => g.runner.vx < 0)
  assert.ok(g.runner.y < y)
  until(g, () => g.runner.under)
  assert.equal(g.runner.under, g.entry)
  until(g, () => g.runner.under === g.block('X'))
  until(g, () => g.level === 1)
  assert.ok(g.timers.double > 0)
  assert.equal(g.lives, 3)
})
test('unavailable double jump cannot fire or cause a time change', () => {
  const g = new Game()
  g.start()
  jump(g, 'X', 0.12)
  g.timers.double = 5
  for (let f = 0; f < 65; f++) {
    g.step(dt)
    assert.equal(g.doubleJumped, false)
    assert.equal(g.runnerRate, 1)
  }
})
test('only the player slows the runner, leaving terrain movement and cooldowns in real time', () => {
  const g = new Game()
  assert.equal(g.slow(), false)
  g.start()
  until(g, () => g.phase === 'race')
  assert.equal(g.slow(), true)
  assert.equal(g.slowWait, slowCooldown)
  const start = g.runner.timer
  g.press('B')
  for (let f = 0; f < 42; f++) g.step(dt)
  assert.equal(g.block('B').amount, 1)
  assert.ok(Math.abs(g.runner.timer - start - 0.4 * 42 * dt) < 1e-6)
  for (let f = 42; f < slowDuration / dt; f++) g.step(dt)
  assert.equal(g.slowTime, 0)
  assert.equal(g.runnerRate, 1)
  assert.equal(g.slow(), false)
  assert.ok(Math.abs(g.slowWait - (slowCooldown - slowDuration)) < 1e-6)
  until(g, () => g.slowWait === 0 && g.phase === 'race', 20)
  assert.equal(g.slow(), true)
})
test('burst is faster and expires independently of player slow', () => {
  const g = new Game()
  g.start()
  until(g, () => g.burstTime > 0)
  assert.equal(g.timers.burst, cooldown.burst)
  assert.ok(g.runnerRate > 1)
  assert.equal(g.slowWait, 0)
  const rate = g.runnerRate
  assert.ok(g.slow())
  assert.ok(Math.abs(g.runnerRate - rate * 0.4) < 1e-6)
  for (let f = 0; f < burstDuration / dt; f++) g.step(dt)
  assert.equal(g.burstTime, 0)
  assert.ok(g.timers.burst > 0)
  assert.equal(g.runnerRate, 0.4)
  until(g, () => g.slowTime === 0)
  assert.equal(g.runnerRate, 1)
})
test('late disruption engages the whip with its own cooldown', () => {
  const g = new Game()
  g.start()
  jump(g, 'X', 0.46)
  until(g, () => g.rope)
  assert.equal(g.timers.whip, cooldown.whip)
  assert.equal(g.slowWait, 0)
  until(g, () => g.reeling)
  assert.equal(g.runner.action, 'swing')
  until(g, () => !g.rope)
  assert.equal(g.runner.action, 'rebound')
})
test('runes shorten only their matching timer on the first landing', () => {
  const g = new Game()
  g.start()
  g.timers = { double: 8, whip: 9, burst: 10 }
  const p = g.block('step')
  g.land(p)
  g.land(p)
  assert.deepEqual(g.timers, { double: 4, whip: 9, burst: 10 })
})
test('the forest wins after three falls and the runner retries in place', () => {
  const g = new Game()
  g.start()
  const failures = []
  let pressed = false
  until(
    g,
    () => {
      if (!pressed && g.target?.button === 'Y' && g.runner.action === 'jump' && g.runner.timer > 0.45) {
        g.press('Y')
        pressed = true
      }
      if (g.phase === 'pan') pressed = false
      if (g.phase === 'point' && !g.clock) {
        assert.equal(g.reason, 'fall')
        failures.push(g.level)
        assert.equal(g.lives, 3 - failures.length)
        pressed = false
      }
      if (g.phase === 'prepare' && failures.length && g.level === failures.at(-1))
        assert.equal(g.runner.under, g.entry)
      return g.phase === 'over'
    },
    80,
  )
  assert.equal(failures.length, 3)
  assert.ok(g.won)
})
test('the final well can be sealed by two independent switches', () => {
  const g = new Game()
  g.start(true, 8)
  jump(g, 'A', 0.4)
  until(g, () => g.inPit)
  g.press('X')
  g.press('B')
  until(g, () => g.seal > 0.4)
  g.press('B')
  until(g, () => g.seal === 0)
  g.press('B')
  until(g, () => g.phase === 'point')
  assert.ok(g.seal >= trapTime)
  assert.equal(g.reason, 'trap')
  until(g, () => g.phase === 'prepare')
  assert.equal(g.level, 8)
})
test('solid undersides, wall rebounds and rising tops share moving block bounds', () => {
  const g = new Game()
  g.start()
  const r = g.runner,
    p = g.block('B')
  r.under = null
  r.action = 'jump'
  r.x = center(p)
  r.y = (p.y + p.h) * cell + height - 5
  r.vy = -600
  g.collide(dt, r.x, r.y + 7)
  assert.equal(r.y, (p.y + p.h) * cell + height)
  assert.equal(r.vy, 0)
  r.y = p.y * cell + 67
  r.x = p.x * cell - radius + 1
  g.collide(dt, r.x - 3, r.y)
  assert.equal(r.action, 'wall')
  assert.equal(r.x, p.x * cell - radius)
  p.goal = 1
  advance(p, 1)
  p.goal = 0
  advance(p, 0.15)
  r.x = center(p)
  r.y = p.y * cell + 7
  g.collide(0.15, r.x, r.y)
  assert.equal(r.under, p)
})
test('direct controls support simultaneous taps without switching or repeating held buttons', () => {
  const c = new Controls(),
    out = []
  c.press = (b) => out.push(b)
  const pad = {
    mapping: 'standard',
    connected: true,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i < 8 })),
  }
  c.poll([pad])
  c.poll([pad])
  assert.deepEqual(out, ['A', 'B', 'X', 'Y'])
  for (const key of ['KeyZ', 'KeyX', 'KeyC', 'KeyV']) c.key(key)
  assert.deepEqual(out.slice(4), out.slice(0, 4))
})

test('closing a bridge on a hanging runner releases them below the seam', () => {
  const g = new Game()
  g.start()
  const r = g.runner,
    left = g.block('Y'),
    right = g.block('Y2')
  for (const p of [left, right]) {
    p.goal = 1
    advance(p, 1)
    p.goal = 0
    advance(p, 0.22)
  }
  r.x = 16 * cell
  r.y = (left.y + 0.8) * cell
  r.under = null
  r.action = 'swing'
  g.rope = { anchor: left }
  for (let i = 0; i < 8; i++) {
    for (const p of [left, right]) advance(p, dt)
    if (g.collide(dt, r.x, r.y)) break
  }
  assert.equal(r.action, 'fall')
  assert.equal(g.rope, null)
  assert.ok(r.y - height >= (left.y + left.h) * cell)
})

test('the entire perimeter of each room is covered by physical walls or matching openings', () => {
  for (let i = 0; i < courses.length; i++)
    for (const dir of ['W', 'E', 'N', 'S']) {
      const side = dir === 'W' || dir === 'E'
      for (let n = 0; n < (side ? rows : cols); n++) {
        const here = (o) => o.dir === dir && n >= o.from && n < o.to
        const gap = openings[i].find(here)
        assert.equal(openings[i].filter(here).length + walls[i].filter(here).length, 1)
        const g = new Game()
        g.start(true, i)
        const r = g.runner
        r.under = null
        r.x = side ? (dir === 'W' ? -1 : world.width + 1) : (n + 0.5) * cell
        r.y = side ? (n + 0.5) * cell + height / 2 : dir === 'S' ? world.bottom + 1 : height - 1
        r.vx = dir === 'W' ? -500 : 500
        r.vy = dir === 'N' ? -500 : 500
        g.boundary()
        if (gap) {
          assert.equal(g.reason, 'passage')
          assert.equal(g.nextLevel, neighbor(i, dir))
          assert.equal(g.nextEntry, peer(i, gap.id).id)
        } else if (dir === 'S') {
          assert.equal(g.reason, 'fall')
          assert.equal(r.y, world.bottom)
        } else {
          assert.equal(g.reason, '')
          assert.ok(r.x >= radius && r.x <= world.width - radius && r.y >= height)
          assert.equal(side ? r.vx : r.vy, 0)
        }
      }
    }
})
test('two east tunnels lead to different landings and jumps in B1', () => {
  for (const lower of [false, true]) {
    const g = new Game()
    g.start()
    if (lower) g.press('B')
    until(g, () => g.level === 1 && g.phase === 'race')
    assert.equal(g.entryId, lower ? 'W-low' : 'W')
    assert.equal(g.runner.y, (lower ? 21 : 12) * cell)
    assert.equal(g.target.id, lower ? 'step' : 'X')
    assert.ok(g.passages.has(lower ? '0/E-low' : '0/E'))
    assert.equal(g.passages.size, 2)
    until(g, () => g.phase === 'over', 65)
    assert.equal(g.reason, 'shrine')
    assert.equal(g.lives, 3)
  }
})
