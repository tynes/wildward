import {
  cell,
  cols,
  rows,
  coord,
  courses,
  walls,
  openings,
  finish,
  clamp,
  neighbor,
  ports,
  bearing,
  buttons,
} from './courses'
import type { Game } from './game'
import { powerColor, powerPath } from './art'

// All coordinates inside a diagram are expressed directly in world tiles.
// The thin cutouts in each room outline align with the physical mouths.
function border(i: number, thickness: number) {
  return walls[i]
    .map(({ dir, from, to }) => {
      const side = dir === 'E' || dir === 'W'
      const pos = dir === 'E' ? cols : dir === 'S' ? rows : 0
      return `<path d="M${side ? pos : from} ${side ? from : pos}${side ? 'V' : 'H'}${to}" stroke="#96cbb9" stroke-width="${thickness}"/>`
    })
    .join('')
}

function connectors(g: Game, mini = false) {
  return openings
    .flatMap((list, i) =>
      list
        .filter((o) => o.dir === 'E' || o.dir === 'S')
        .map((o) => {
          const used = g.passages.has(i + '/' + o.id)
          const x = (i % 3) * 36,
            y = Math.floor(i / 3) * 30,
            mid = (o.from + o.to) / 2
          const d =
            o.dir === 'E'
              ? `M${x + cols - (mini ? 2 : 0)} ${y + mid}h${mini ? 8 : 4}`
              : `M${x + mid} ${y + rows - (mini ? 2 : 0)}v${mini ? 8 : 4}`
          return `<path d="${d}" stroke="${used ? '#ffe9a6' : '#91bfb4'}" stroke-width="${mini ? 3 : 1.15}"/>`
        }),
    )
    .join('')
}

function diagram(g: Game, i: number, detail = false) {
  const current = i === g.level
  const paper = detail
    ? `<defs><pattern id="grid" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#90d5bb40" stroke-width=".08"/></pattern></defs>
 <rect width="${cols}" height="${rows}" fill="url(#grid)"/>`
    : ''
  const blocks = g.rooms[i]
    .map((p) => {
      const color = p.button
        ? buttons[p.button].color
        : p.id === 'shrine'
          ? '#ffcd56'
          : p.gate
            ? '#c3efdb'
            : '#81a89d'
      let mark = ''
      if (p.id === 'shrine')
        mark = `<path d="M${p.x + p.w / 2} ${p.y - 5}l1.6 2.2-1.6 2.2-1.6-2.2Z" fill="#ffda71"/>`
      if (detail && p.gift && !p.claimed)
        mark = `<path transform="translate(${p.x + p.w / 2} ${p.y - 1.4}) scale(.068)" d="${powerPath[p.gift]}" stroke-width="3" stroke="${powerColor[p.gift]}" fill="none"/>`
      return `<rect data-block="${p.id}" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="${color}" stroke="#06272e" stroke-width=".065"/>${mark}`
    })
    .join('')
  const runner = current
    ? `<circle cx="${g.runner.x / cell}" cy="${g.runner.y / cell - 0.5}" r="${detail ? 0.61 : 1.1}" fill="white" stroke="#ed6841" stroke-width=".42"/>`
    : ''
  return `<svg viewBox="0 0 ${cols} ${rows}" aria-hidden="true">${paper}${current && detail ? `<rect y="${g.scrollY / cell}" width="${cols}" height="${g.cameraHeight / cell}" fill="#b5ffee0d" stroke="#cafde059" stroke-width=".12" stroke-dasharray=".5 .5"/>` : ''}${blocks}${border(i, detail ? 0.38 : 1.4)}${runner}</svg>`
}
export function atlas(g: Game, index: number) {
  const rooms = courses
    .map(
      (
        c,
        i,
      ) => `<button data-room="${i}" aria-label="${coord(i)} ${c.name}" aria-pressed="${index === i}" class="${g.path.includes(i) ? 'visited' : ''}">
 <span>${coord(i)} ${i === 0 ? '· Start' : ''}</span>${diagram(g, i)}</button>`,
    )
    .join('')
  const lines = connectors(g)
  const exits = ports(index)
    .map((d) => `<button data-dir="${d}">${bearing[d]} · ${coord(neighbor(index, d)!)}</button>`)
    .join('')
  return `<section><div id="gridrooms"><svg viewBox="0 0 104 86">${lines}</svg>${rooms}</div>
 <div class="legend"><span class="dot">Runner</span><strong class="diamond">Shrine</strong><span class="line">Passage</span></div></section>
 <section><h3>${coord(index)} · ${courses[index].name}</h3>
 <div id="detail">${diagram(g, index, true)}</div>
 <div class="legend">${cols} × ${rows} tiles · ${g.level === index ? 'Live position' : 'Room layout'}</div>
 <p>${courses[index].hint}</p><div id="exits">${exits}</div></section>`
}

// Keep the SVGs mounted between room changes. Only the runner and moving
// rectangles need per-frame coordinate updates.
export function liveMaps(local: HTMLElement, world: HTMLElement) {
  let level = -1
  let marker: SVGCircleElement
  let moving: SVGRectElement[] = []
  return (g: Game) => {
    if (level !== g.level) {
      level = g.level
      local.innerHTML = diagram(g, level)
      marker = local.querySelector('circle')!
      marker.setAttribute('r', '1.28')
      marker.setAttribute('stroke-width', '.65')
      moving = Array.from(local.querySelectorAll<SVGRectElement>('rect[data-block]')).filter(
        (r) => g.block(r.dataset.block!).button,
      )
      world.innerHTML = `<svg viewBox="-1 -1 106 88" aria-hidden="true">${connectors(g, true)}
    ${courses
      .map((_, i) => {
        const active = i === level
        const visited = g.path.includes(i)
        return `<g transform="translate(${(i % 3) * 36} ${Math.floor(i / 3) * 30})">
      <rect x="2.4" y="2.4" width="27.2" height="21.2" rx="3" stroke-width="2" stroke="${active ? '#ffe296' : '#8cb8ad'}" fill="${active ? '#326e5f' : visited ? '#285951' : '#13353a'}"/>
      ${i === finish ? '<path d="M16 5l6 8-6 8-6-8Z" fill="#ffdb7b"/>' : active ? '<circle cx="16" cy="13" r="4.3" fill="#fff3c9"/>' : ''}
      </g>`
      })
      .join('')}</svg>`
    }
    marker.setAttribute('cx', String(clamp(g.runner.x / cell, 1.3, cols - 1.3)))
    marker.setAttribute('cy', String(clamp(g.runner.y / cell - 0.5, 1.3, rows - 1.3)))
    for (const node of moving) {
      const b = g.block(node.dataset.block!)
      node.setAttribute('x', String(b.x))
      node.setAttribute('y', String(b.y))
      node.setAttribute('height', String(b.h))
    }
  }
}
