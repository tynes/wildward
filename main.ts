import { Game, cooldown, trapTime, slowCooldown, slowDuration } from './game'
import { coord, buttons, label, neighbor, cell } from './courses'
import type { Button, Gift } from './courses'
import { Controls } from './input'
import { Sound } from './audio'
import { scene, powerColor, powerPath } from './art'
import { atlas, liveMaps } from './atlas'

const el = (id: string) => document.getElementById(id)!
const dialog = document.querySelector('dialog')!
const g = new Game(),
  input = new Controls(),
  sound = new Sound()
const draw = scene(document.querySelector('canvas')!, g)
const updateMaps = liveMaps(el('localView'), el('worldView'))
const powers = Object.keys(cooldown) as Gift[]
const faces: Button[] = ['X', 'Y', 'A', 'B']
const names = { whip: 'Whip', double: 'Double jump', burst: 'Burst' }
g.cue = (cue) => sound.play(cue)
el('powers').innerHTML = powers
  .map(
    (k) =>
      `<div id="${k}" style="--color:${powerColor[k]}"><svg viewBox="-16 -16 32 32"><path d="${powerPath[k]}"/></svg><div>${names[k]}<b></b></div></div>`,
  )
  .join('')
el('terrain').innerHTML = faces
  .map(
    (b) =>
      `<button id="face${b}" style="--color:${buttons[b].color}" title="Xbox ${b} · Keyboard ${label(b, false)}"><strong></strong>${buttons[b].name}</button>`,
  )
  .join('')
for (const b of faces) el('face' + b).onclick = () => input.press(b)
type Panel = 'help' | 'map' | 'pause' | 'over'
let panel: Panel | null = null,
  inspect = 0,
  time = 0,
  last = performance.now(),
  accumulator = 0
const result = () =>
  ({
    fall: 'Runner fell',
    trap: 'Runner trapped',
    shrine: 'Shrine reached',
    passage: 'Gate reached',
    '': '',
  })[g.reason]
function ambience() {
  sound.ambience(!panel && g.phase !== 'ready' && g.phase !== 'over')
}
function mapView() {
  el('atlas').innerHTML = atlas(g, inspect)
  el('train').innerText = `Practice ${coord(inspect)} · ${input.pad ? 'X' : 'R'}`
}
function open(which: Panel) {
  panel = which
  const map = panel === 'map',
    end = panel === 'over',
    help = panel === 'help'
  el('heading').innerText = map
    ? 'World Map'
    : help
      ? 'How to Play'
      : end
        ? g.won
          ? 'Forest defended'
          : 'Shrine reached'
        : 'Game paused'
  el('description').innerHTML = map
    ? `Inspect a room or follow a passage with the ${input.pad ? 'D-pad' : 'arrow keys'}. The game is paused.`
    : help
      ? `<p>You control the forest. Force three falls or trap the runner before they reach the gold shrine in C3.</p>
 <div class="bindings">${faces.map((b) => `<div style="color:${buttons[b].color}">Xbox ${b} / ${label(b, false)} · ${buttons[b].name}</div>`).join('')}</div>
 <p>Tap to move a block to its outline. Tap again to bring it back. The leaf marks the runner’s target. Move it after takeoff.</p>
 <p>Glowing gaps in trees and stone lead to neighboring rooms. Watch the dot on the area map. Thorns at the bottom cost the runner a life.</p>
 <p>Press <strong>Space / Xbox LB</strong> to slow the runner for ${slowDuration} seconds. Your blocks stay at full speed. Slow recharges in ${slowCooldown} seconds.</p>
 <p>The runner can burst forward, double-jump or use a whip. Landing on a matching rune cuts four seconds off that power’s wait.</p>
 <p>Force three landings on one block, or close both escapes in a well for ${trapTime} seconds to trap the runner.</p>`
      : end
        ? `${result()} in ${coord(g.level)} · ${Math.round(g.elapsed)}s<br>${g.path.map(coord).join(' → ')}`
        : `${coord(g.level)} · ${g.course.name} · ${Math.round(g.elapsed)}s`
  el('atlas').hidden = !map
  if (map) {
    inspect = g.level
    mapView()
  }
  el('train').hidden = !map
  el('browse').hidden = map
  el('close').hidden = end
  el('continue').innerText =
    (end ? 'Play again' : g.phase === 'ready' ? 'Start game' : 'Resume') +
    ' · ' +
    (input.pad ? 'A' : 'Enter')
  el('restart').hidden = end || map || g.phase === 'ready'
  el('restart').innerText = (g.practice ? 'Start game' : 'Restart game') + (input.pad ? ' · Y' : '')
  if (!dialog.open) dialog.showModal()
  el('heading').focus()
  ambience()
}
function close() {
  if (g.phase === 'over') {
    open('over')
    return
  }
  panel = null
  dialog.close()
  ambience()
}
function start(practice = false, area = 0) {
  g.start(practice, area)
  close()
}
function play() {
  if (g.phase === 'ready' || g.phase === 'over' || (g.practice && !panel)) start()
  else if (panel) close()
  else open('pause')
}
function toggle(p: Panel) {
  if (panel === p) close()
  else open(p)
}
input.navigate = (d) => {
  if (panel !== 'map') return
  const to = neighbor(inspect, d)
  if (to !== undefined) {
    inspect = to
    mapView()
  }
}
el('atlas').onclick = (e) => {
  const b = (e.target as Element).closest('button')
  if (b?.dataset.room) {
    inspect = Number(b.dataset.room)
    mapView()
  }
  if (b?.dataset.dir) input.navigate(b.dataset.dir as Parameters<typeof input.navigate>[0])
}
input.press = (b) => {
  if (panel) {
    if (!input.pad) return
    if (b === 'B') close()
    else if (b === 'A') play()
    else if (b === 'X' && panel === 'map') start(true, inspect)
    else if (b === 'Y' && !el('restart').hidden) start()
  } else g.press(b)
}
input.action = (a) => {
  switch (a) {
    case 'slow':
      if (!panel) g.slow()
      break
    case 'menu':
      if (g.practice && !panel) open('pause')
      else play()
      break
    case 'play':
      play()
      break
    case 'pause':
      if (panel) close()
      else open('pause')
      break
    case 'map':
    case 'help':
      toggle(a)
      break
    case 'practice':
      start(true, panel === 'map' ? inspect : g.level)
      break
    case 'disconnect':
      pause()
      break
    case 'mute':
      sound.muted = !sound.muted
      el('waves').style.visibility = sound.muted ? 'hidden' : 'visible'
      el('mute').title = sound.muted ? 'Unmute (M)' : 'Mute (M)'
      el('mute').setAttribute('aria-label', sound.muted ? 'Unmute' : 'Mute')
      ambience()
  }
}
for (const id of ['map', 'mute', 'pause', 'help'] as const) el(id).onclick = () => input.action(id)
el('slow').onclick = () => input.action('slow')
el('browse').onclick = () => open('map')
el('close').onclick = close
el('train').onclick = () => start(true, inspect)
el('continue').onclick = play
el('start').onclick = el('restart').onclick = () => start()
el('fullscreen').onclick = () => {
  void (document.fullscreenElement ? document.exitFullscreen() : el('stage').requestFullscreen())
}
el('fullscreen').hidden = !document.fullscreenEnabled
dialog.oncancel = (e) => {
  e.preventDefault()
  close()
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return
  if (e.repeat) {
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') e.preventDefault()
    return
  }
  if (
    e.code === 'Enter' &&
    document.activeElement instanceof HTMLButtonElement &&
    document.activeElement.matches(':focus-visible')
  )
    return
  if (input.key(e.code)) {
    sound.unlock()
    e.preventDefault()
  }
})
window.addEventListener('pointerdown', () => sound.unlock())
function pause() {
  if (!panel && g.phase !== 'ready' && g.phase !== 'over') open('pause')
}
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
function write(e: Element, s: string) {
  if (e.textContent !== s) e.textContent = s
}
function tip() {
  if (g.sealed) return `Keep the well sealed · ${Math.max(0, trapTime - g.seal).toFixed(1)}s`
  if (g.inPit) return 'Close both escapes'
  if (g.slowTime > 0) return 'Runner slowed'
  if (g.doubleJumped && g.runner.action === 'jump') return 'Double jump'
  if (g.burstTime > 0) return 'Speed burst'
  if (g.rope) return g.reeling ? 'Reeling in' : 'Move the whip anchor'
  if (g.giftTime > 0 && g.lastGift) return names[g.lastGift] + ' rune · 4s boost'
  if (g.phase === 'pan') return 'Entering ' + coord(g.nextLevel)
  if (g.phase === 'prepare') return g.level === 0 ? 'Split bridge for south route' : 'Get ready'
  if (g.runner.action === 'fall') return 'Cut off the landing'
  if (g.target?.button)
    return `${buttons[g.target.button].name} · ${g.runner.under ? 'Watch for takeoff' : 'In flight'}`
  return g.level === 8 ? 'Protect the shrine' : 'Watch the next jump'
}
function hud() {
  updateMaps(g)
  write(el('areaLabel'), 'Area ' + coord(g.level))
  const ready = g.phase === 'ready'
  // Clear the central shafts while the runner crosses the HUD.
  const center = Math.abs(g.runner.x / cell - 16) < 3
  const verticalPan = g.phase === 'pan' && (g.travel === 'N' || g.travel === 'S')
  el('level').classList.toggle('crossing', verticalPan || (center && g.runner.y < 2 * cell))
  el('status').classList.toggle('crossing', verticalPan || (center && g.runner.y > 24 * cell))
  write(
    el('number'),
    coord(g.level) +
      ' · ' +
      (g.practice ? 'Practice' : ['Canopy', 'Hollows', 'Depths'][Math.floor(g.level / 3)]),
  )
  write(el('name'), g.course.name)
  write(el('mapKey'), input.pad ? 'View' : 'G')
  write(el('startKey'), input.pad ? 'Menu' : 'Enter')
  el('action').hidden = !ready
  el('status').hidden = ready
  el('point').hidden = g.phase !== 'point'
  write(el('point'), result())
  write(el('tip'), tip())
  write(
    el('score'),
    g.practice
      ? 'Practice · ' + (input.pad ? 'Menu' : 'Esc') + ' to leave'
      : `${g.lives} ${g.lives === 1 ? 'fall' : 'falls'} left  ·  ${Math.floor(g.elapsed)}s`,
  )
  const slow = el('slow')
  slow.classList.toggle('active', g.slowTime > 0)
  slow.classList.toggle('cooling', g.slowWait > 0 && !g.slowTime)
  slow.style.setProperty(
    '--charge',
    100 * (g.slowTime ? g.slowTime / slowDuration : 1 - g.slowWait / slowCooldown) + '%',
  )
  write(slow.querySelector('kbd')!, input.pad ? 'LB' : 'Space')
  const available = g.phase === 'race' && !g.slowWait
  slow.toggleAttribute('disabled', !available)
  write(
    slow.querySelector('b')!,
    g.slowTime
      ? 'Active · ' + (Math.ceil(g.slowTime * 10) / 10).toFixed(1) + 's'
      : g.slowWait
        ? Math.ceil(g.slowWait) + 's'
        : available
          ? 'Ready'
          : 'On standby',
  )
  for (const k of powers) {
    const item = el(k),
      t = g.timers[k]
    const active =
      k === 'burst'
        ? g.burstTime > 0
        : k === 'whip'
          ? !!g.rope
          : g.doubleJumped && g.runner.action === 'jump'
    item.classList.toggle('cooling', t > 0 && !active)
    item.classList.toggle('active', active)
    write(item.querySelector('b')!, active ? 'Active' : t ? Math.ceil(t) + 's' : 'Ready')
    item.style.setProperty('--charge', 100 * (1 - t / cooldown[k]) + '%')
  }
  for (const b of faces) {
    const item = el('face' + b)
    write(item.firstElementChild!, label(b, input.pad))
    item.classList.toggle('target', g.phase === 'race' && g.target?.button === b)
    item.classList.toggle('moved', !!g.block(b).goal)
  }
}
function frame(now: number) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  if (navigator.getGamepads) {
    let pads: (Gamepad | null)[] = []
    // Embedded browsers can hide gamepads through their permissions policy.
    try {
      pads = Array.from(navigator.getGamepads())
    } catch {}
    input.poll(pads)
  }
  if (!panel) {
    accumulator += dt
    time += dt
    while (accumulator >= 1 / 120) {
      g.step(1 / 120)
      accumulator -= 1 / 120
    }
    if (g.phase === 'over') open('over')
  }
  hud()
  draw(time, input.pad)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
