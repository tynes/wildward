import { buttons, buttonNames } from './courses.ts'
import type { Button, Dir } from './courses.ts'
export type Action =
  'slow' | 'play' | 'pause' | 'menu' | 'map' | 'help' | 'mute' | 'practice' | 'disconnect'
const actions: Record<string, Action> = {
  Space: 'slow',
  Enter: 'play',
  Escape: 'pause',
  KeyP: 'pause',
  KeyG: 'map',
  KeyH: 'help',
  KeyM: 'mute',
  KeyR: 'practice',
}
const arrows: Record<string, Dir> = { ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E' }
export class Controls {
  pad = false
  private previous: boolean[] = []
  action: (a: Action) => void = () => {}
  press: (b: Button) => void = () => {}
  navigate: (d: Dir) => void = () => {}
  key(code: string) {
    const b = buttonNames.find((b) => buttons[b].key === code)
    if (!b && !actions[code] && !arrows[code]) return false
    this.pad = false
    if (b) this.press(b)
    else if (arrows[code]) this.navigate(arrows[code])
    else this.action(actions[code])
    return true
  }
  poll(pads: (Gamepad | null)[]) {
    const p = pads.find((p) => p?.connected && p.mapping === 'standard')
    if (!p) {
      if (this.pad) {
        this.pad = false
        this.action('disconnect')
      }
      this.previous = []
      return
    }
    const b = p.buttons.map((b) => b.pressed)
    const tap = (i: number) => b[i] && !this.previous[i]
    if (b.some((_, i) => tap(i))) this.pad = true
    if (tap(9)) this.action('menu')
    else if (tap(8)) this.action('map')
    else {
      if (tap(4)) this.action('slow')
      for (const name of buttonNames) if (tap(buttons[name].index)) this.press(name)
      const dirs: Dir[] = ['N', 'S', 'W', 'E']
      dirs.forEach((dir, i) => {
        if (tap(i + 12)) this.navigate(dir)
      })
    }
    this.previous = b
  }
}
