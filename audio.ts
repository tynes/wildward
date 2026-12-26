import type { Cue } from './game'

export class Sound {
  muted = false
  forest = new Audio(import.meta.env.BASE_URL + 'forest.mp3')
  leaves = new Audio(import.meta.env.BASE_URL + 'leaves.mp3')
  context?: AudioContext
  lastMove = 0
  unlock() {
    if (!window.AudioContext) return
    this.context ??= new AudioContext()
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
  }
  ambience(on: boolean) {
    this.forest.loop = true
    this.forest.volume = 0.42
    if (this.muted || !on) this.forest.pause()
    else void this.forest.play().catch(() => {})
  }
  play(cue: Cue) {
    const c = this.context
    if (!c || this.muted) return
    const t = c.currentTime
    const ping = (from: number, to: number, length: number, gain: number, offset = 0) => {
      const osc = c.createOscillator(),
        level = c.createGain(),
        start = t + offset
      osc.type = 'sine'
      osc.frequency.setValueAtTime(from, start)
      osc.frequency.exponentialRampToValueAtTime(to, start + length)
      level.gain.setValueAtTime(0, start)
      level.gain.linearRampToValueAtTime(gain, start + 0.009)
      level.gain.exponentialRampToValueAtTime(0.0001, start + length)
      osc.connect(level).connect(c.destination)
      osc.start(start)
      osc.stop(start + length)
    }
    switch (cue) {
      case 'move':
      case 'pan':
        if (t - this.lastMove > 0.24 || cue === 'pan') {
          this.lastMove = t
          this.leaves.playbackRate = cue === 'pan' ? 0.65 : 1.55
          this.leaves.volume = cue === 'pan' ? 0.52 : 0.28
          this.leaves.currentTime = 0
          void this.leaves.play().catch(() => {})
        }
        break
      case 'snap':
        ping(1010, 370, 0.16, 0.09)
        ping(1430, 800, 0.21, 0.048, 0.045)
        break
      case 'catch':
        ping(330, 1200, 0.34, 0.055)
        break
      case 'grab':
        ping(700, 1070, 0.18, 0.065)
        break
      case 'jump':
        ping(270, 685, 0.27, 0.09)
        break
      case 'land':
        ping(154, 58, 0.14, 0.12)
        break
      case 'cross':
        ping(422, 168, 0.62, 0.085)
        break
      case 'start':
      case 'block':
        ping(523, 523, 0.7, 0.07)
        ping(784, 784, 0.88, 0.06, 0.12)
        if (cue === 'block') ping(1046, 1046, 1.15, 0.095, 0.24)
    }
  }
}
