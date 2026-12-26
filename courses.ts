// Grid coordinates are in whole tiles. The simulator, map and canvas all use
// the same rectangles, including the two independently solid bridge leaves.
export const cell = 54
export const cols = 32,
  rows = 26
export const world = { width: cols * cell, viewWidth: 40 * cell, height: 22.5 * cell, bottom: rows * cell }
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const buttons = {
  A: { index: 0, key: 'KeyZ', color: '#9afa9a', name: 'Low slide' },
  B: { index: 1, key: 'KeyX', color: '#ff957f', name: 'Column' },
  X: { index: 2, key: 'KeyC', color: '#80cfff', name: 'Left slide' },
  Y: { index: 3, key: 'KeyV', color: '#ffe088', name: 'Bridge' },
} as const
export type Button = keyof typeof buttons
export const buttonNames = Object.keys(buttons) as Button[]
export function label(b: Button, pad: boolean) {
  return pad ? b : buttons[b].key.slice(3)
}

export const directions = ['N', 'E', 'S', 'W'] as const
export type Dir = (typeof directions)[number]
export const opposite: Record<Dir, Dir> = { N: 'S', S: 'N', W: 'E', E: 'W' }
export const delta: Record<Dir, number> = { N: -3, S: 3, E: 1, W: -1 }
export const bearing: Record<Dir, string> = { N: 'North', S: 'South', E: 'East', W: 'West' }
export function coord(i: number) {
  return 'ABC'[i % 3] + (1 + Math.floor(i / 3))
}
export const start = 0,
  finish = 8
export const links = [
  [0, 1],
  [1, 2],
  [0, 3],
  [2, 5],
  [3, 6],
  [4, 5],
  [4, 7],
  [6, 7],
  [5, 8],
] as const
export function neighbor(index: number, d: Dir): number | undefined {
  const other = index + delta[d]
  if (links.some(([a, b]) => (index === a && other === b) || (other === a && index === b))) return other
}
export function ports(index: number) {
  return directions.filter((d) => neighbor(index, d) !== undefined)
}

export type Gift = 'whip' | 'double' | 'burst'
type Spec = {
  id: string
  x: number
  y: number
  w: number
  h: number
  next: string
  button?: Button
  gate?: Dir
  gift?: Gift
}
const block = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  next: string,
  gift?: Gift,
): Spec => ({ id, x, y, w, h, next, gift })
const west = (next: string) => ({ ...block('W', 0, 12, 4, 4, next), gate: 'W' as const })
const east = (next = '') => ({ ...block('E', 28, 12, 4, 2, next), gate: 'E' as const })
const north = (next: string) => ({ ...block('N', 14, 3, 4, 1, next), gate: 'N' as const })
const south = (next = '') => ({ ...block('S', 11, 23, 3, 1, next), gate: 'S' as const })
const X = (y: number, next: string): Spec => ({ ...block('X', 8, y, 3, 1, next), button: 'X' })
const Y = (y: number, next: string): Spec[] => [
  { ...block('Y', 13, y, 3, 1, next), button: 'Y' },
  { ...block('Y2', 16, y, 3, 1, next), button: 'Y' },
]
const A = (y: number, next: string): Spec => ({ ...block('A', 14, y, 3, 1, next), button: 'A' })
const B = (y: number, next: string): Spec => ({ ...block('B', 22, y, 3, 6, next), button: 'B' })

type Room = { name: string; region: number; entry: string; hint: string; blocks: Spec[]; pit?: string }
export const courses: Room[] = [
  {
    name: 'Crownfall',
    region: 0,
    entry: 'start',
    hint: 'Open the bridge for the southern shaft. Lower the column for the lower east tunnel.',
    blocks: [
      block('start', 0, 12, 4, 4, 'X'),
      X(10, 'Y'),
      ...Y(7, 'crown'),
      B(10, 'E'),
      east(),
      { ...block('E-low', 28, 21, 4, 2, ''), gate: 'E' },
      block('shelf', 3, 18, 4, 2, 'A'),
      A(16, 'step'),
      block('step', 8, 21, 3, 1, 'S', 'double'),
      south(),
      block('crown', 26, 5, 3, 2, 'B'),
      block('bough', 0, 5, 3, 1, 'X'),
      block('root', 12, 11, 2, 1, 'A'),
      block('pier', 21, 20, 3, 6, 'E-low'),
      block('moss', 4, 23, 2, 3, 'step'),
    ],
  },
  {
    name: 'Wind Terrace',
    region: 0,
    entry: 'W',
    hint: 'Watch the upper bridge. The lower slide gives a second chance.',
    blocks: [
      west('X'),
      { ...block('W-low', 0, 21, 4, 2, 'step'), gate: 'W' },
      X(8, 'Y'),
      ...Y(5, 'high'),
      block('high', 27, 7, 2, 1, 'B', 'whip'),
      B(13, 'E'),
      east(),
      block('step', 7, 18, 3, 4, 'A'),
      A(16, 'B'),
      block('wall', 27, 19, 5, 7, 'B'),
      block('bough', 0, 5, 3, 3, 'X'),
      block('root', 12, 10, 2, 2, 'A'),
      block('pier', 19, 22, 3, 4, 'B'),
      block('sill', 18, 9, 2, 1, 'B'),
      block('fern', 4, 13, 2, 2, 'step'),
    ],
  },
  {
    name: 'Sunken Arch',
    region: 1,
    entry: 'W',
    hint: 'Follow the long descent to the cavern gate.',
    blocks: [
      west('X'),
      X(8, 'arch'),
      ...Y(6, 'B'),
      B(12, 'A'),
      A(17, 'low'),
      block('low', 7, 20, 3, 2, 'S', 'burst'),
      south(),
      block('ledge', 27, 17, 5, 2, 'A'),
      block('arch', 1, 5, 3, 2, 'Y'),
      block('perch', 27, 6, 3, 3, 'B'),
      block('trunk', 0, 18, 4, 6, 'low'),
      block('pier', 21, 20, 3, 6, 'A'),
      block('sill', 11, 11, 2, 2, 'A'),
    ],
  },
  {
    name: 'Fern Hollow',
    region: 1,
    entry: 'N',
    hint: 'The runner can switch sides in the shaft.',
    blocks: [
      north('X'),
      X(8, 'Y'),
      ...Y(11, 'bough'),
      B(15, 'A'),
      A(18, 'step'),
      block('step', 6, 21, 4, 2, 'S'),
      south(),
      block('ledge', 0, 13, 4, 2, 'X', 'double'),
      block('bough', 28, 8, 4, 4, 'B'),
      block('fern', 0, 5, 3, 3, 'X'),
      block('trunk', 30, 1, 2, 2, 'Y'),
      block('root', 11, 13, 2, 1, 'step'),
      block('pier', 1, 21, 3, 5, 'step'),
    ],
  },
  {
    name: 'Sky Ladder',
    region: 3,
    entry: 'S',
    hint: 'A backward jump sets up the last climb.',
    blocks: [
      south('foot'),
      block('foot', 6, 20, 4, 3, 'A'),
      A(19, 'X'),
      X(14, 'high'),
      block('high', 1, 10, 2, 5, 'Y', 'whip'),
      ...Y(7, 'arch'),
      B(10, 'E'),
      east(),
      block('ledge', 25, 20, 4, 2, 'B'),
      block('arch', 26, 5, 3, 2, 'B'),
      block('pier', 20, 22, 3, 4, 'A'),
      block('trunk', 0, 18, 3, 5, 'foot'),
      block('spur', 14, 11, 2, 2, 'X'),
      block('shelf', 29, 17, 3, 2, 'B'),
    ],
  },
  {
    name: 'Twin Locks',
    region: 2,
    entry: 'N',
    hint: 'Both routes meet here. Cut off the descent.',
    blocks: [
      north('X'),
      west('X'),
      X(11, 'Y'),
      ...Y(9, 'arch'),
      B(13, 'A'),
      A(17, 'step'),
      block('step', 7, 21, 3, 2, 'S', 'double'),
      south(),
      block('wall', 28, 16, 4, 10, 'B'),
      block('arch', 26, 6, 3, 3, 'B'),
      block('fern', 0, 5, 3, 3, 'X'),
      block('trunk', 1, 19, 3, 5, 'step'),
      block('pier', 19, 22, 3, 4, 'A'),
      block('root', 12, 12, 2, 1, 'A'),
    ],
  },
  {
    name: 'Crystal Well',
    region: 3,
    entry: 'N',
    hint: 'Move the left slide out and sink the column to seal the well.',
    pit: 'pit',
    blocks: [
      north('rim'),
      block('rim', 6, 6, 3, 2, 'Y'),
      ...Y(7, 'lip'),
      block('lip', 24, 10, 2, 1, 'A'),
      A(15, 'B'),
      B(18, 'E'),
      east(),
      X(18, 'A'),
      block('pit', 11, 23, 10, 3, 'X'),
      block('west', 0, 13, 3, 6, 'X', 'burst'),
      block('crag', 0, 4, 3, 4, 'rim'),
      block('shard', 20, 2, 2, 2, 'Y'),
      block('rib', 4, 21, 2, 5, 'X'),
      block('spire', 28, 19, 4, 7, 'B'),
      block('hook', 7, 10, 2, 1, 'A'),
    ],
  },
  {
    name: 'Root Spire',
    region: 2,
    entry: 'W',
    hint: 'The way out is above the upper bridge.',
    blocks: [
      west('X'),
      X(16, 'A'),
      A(19, 'B'),
      B(14, 'high'),
      block('high', 27, 10, 4, 3, 'Y2', 'whip'),
      ...Y(8, 'spire'),
      block('spire', 6, 6, 4, 3, 'N'),
      north(''),
      block('step', 7, 22, 4, 4, 'A'),
      block('rim', 0, 4, 3, 3, 'spire'),
      block('ledge', 3, 8, 2, 1, 'X'),
      block('root', 14, 11, 2, 1, 'A'),
      block('pier', 22, 22, 3, 4, 'B'),
      block('crag', 28, 17, 4, 5, 'B'),
    ],
  },
  {
    name: 'The Elder Shrine',
    region: 4,
    entry: 'N',
    hint: 'Defend the only shrine. Seal the well or force a fall.',
    pit: 'pit',
    blocks: [
      north('west'),
      block('west', 6, 7, 3, 2, 'crown', 'double'),
      ...Y(8, 'perch'),
      block('perch', 24, 11, 3, 1, 'A'),
      A(15, 'B'),
      B(18, 'shrine'),
      block('shrine', 28, 15, 4, 6, ''),
      block('pit', 11, 23, 10, 3, 'B'),
      X(18, 'A'),
      block('crown', 1, 4, 3, 2, 'Y'),
      block('fern', 0, 9, 3, 4, 'west'),
      block('sill', 7, 13, 3, 2, 'A'),
      block('pier', 2, 20, 3, 6, 'X'),
      block('root', 19, 2, 2, 1, 'Y'),
    ],
  },
]

// Full travel measured from the home position. The column's base is fixed.
function travel(p: Spec) {
  switch (p.button) {
    case 'A':
      return { dx: 4, dy: 0 }
    case 'X':
      return { dx: -4, dy: 0 }
    case 'Y':
      return { dx: p.id === 'Y' ? -3 : 3, dy: 0 }
    case 'B':
      return { dx: 0, dy: 5 }
    default:
      return { dx: 0, dy: 0 }
  }
}
export type Platform = Spec & {
  dx: number
  dy: number
  homeX: number
  homeY: number
  homeH: number
  vx: number
  vy: number
  amount: number
  goal: number
  claimed: boolean
}
export function platforms(level: number): Platform[] {
  return courses[level].blocks.map((p) => ({
    ...p,
    ...travel(p),
    homeX: p.x,
    homeY: p.y,
    homeH: p.h,
    vx: 0,
    vy: 0,
    amount: 0,
    goal: 0,
    claimed: false,
  }))
}
export function bounds(p: Platform) {
  return { left: p.x * cell, right: (p.x + p.w) * cell, top: p.y * cell, bottom: (p.y + p.h) * cell }
}
export const center = (p: Platform) => (p.x + p.w / 2) * cell
export function advance(p: Platform, dt: number) {
  const x = p.x,
    y = p.y
  p.amount += clamp(p.goal - p.amount, -dt / 0.32, dt / 0.32)
  const t = p.amount * p.amount * (3 - 2 * p.amount)
  p.x = p.homeX + p.dx * t
  p.y = p.homeY + p.dy * t
  p.h = p.homeH - p.dy * t
  p.vx = ((p.x - x) * cell) / dt
  p.vy = ((p.y - y) * cell) / dt
}

// A passage is the gap in the room boundary, measured along that edge.
// A side passage sits directly above its sill. Shafts share a central opening.
export type Opening = { dir: Dir; from: number; to: number; id: string }
export const openings: Opening[][] = courses.map((room) =>
  room.blocks.flatMap((p) => {
    if (!p.gate) return []
    const side = p.gate === 'E' || p.gate === 'W'
    return [{ id: p.id, dir: p.gate, from: side ? p.y - 4 : 14, to: side ? p.y : 18 }]
  }),
)

export function peer(level: number, id: string) {
  const gap = openings[level].find((o) => o.id === id)!
  const dest = neighbor(level, gap.dir)!
  return openings[dest].find((o) => o.dir === opposite[gap.dir] && o.from === gap.from && o.to === gap.to)!
}

// Closed spans are shared by the forest frame, minimaps and collision rules.
export const walls = openings.map((gaps) =>
  directions.flatMap((dir) => {
    const length = dir === 'E' || dir === 'W' ? rows : cols
    const pieces: { dir: Dir; from: number; to: number }[] = []
    let from = 0
    for (const gap of gaps.filter((o) => o.dir === dir).sort((a, b) => a.from - b.from)) {
      if (from < gap.from) pieces.push({ dir, from, to: gap.from })
      from = gap.to
    }
    if (from < length) pieces.push({ dir, from, to: length })
    return pieces
  }),
)
