import { type Network, type Algorithm, type Frame, nameOf } from './types'
import { type Point } from './network'
import { esc } from './source'

function server(state: number) {
  const [top, left, right] = [
    ['#d3defb', '#aabee9', '#879fd2'],
    ['#ffda9d', '#ffb96a', '#ef9558'],
    ['#d6edac', '#a8d58d', '#81b679'],
  ][state]
  return `<g stroke="#292629" stroke-linejoin="round" stroke-width="2.2">
    <path d="M-50 13L0 -11 50 13 0 39Z" fill="#472b2326" stroke="none" transform="translate(0 5)"/>
    ${state === 1 ? '<path d="M-60 12L0 -18 60 12 0 43Z" stroke="#ec9a48" fill="#ffc16e42" stroke-width="2.6"/>' : ''}
    ${[12, -2, -16]
      .map(
        (y) => `<g transform="translate(0 ${y})">
    <path d="M-43 -6V5Q-43 8 -40 9.5L-4 28Q0 30 4 28L40 9.5Q43 8 43 5V-6" fill="${left}"/>
    <path d="M0 29L40 9.5Q43 8 43 5V-6L0 15Z" fill="${right}" stroke="none"/>
    <path d="M0 29L40 9.5Q43 8 43 5V-6M0 16V28" fill="none"/>
    <path d="M-41 -3Q-46 -6 -40 -9L-4 -27Q0 -29 4 -27L40 -9Q46 -6 41 -3L4 15Q0 17 -4 15Z" fill="${top}"/>
    <path d="M-34 5l14 7" stroke-width="3" stroke-linecap="round"/>
    <circle cx="33" cy="6" r="2" fill="#e1ffab" stroke-width="1.3"/><circle cx="26" cy="9.5" r="2" fill="#fffbed" stroke-width="1.3"/>
    </g>`,
      )
      .join('')}
    </g>`
}

const equal = (u: number, v: number, a: number, b: number) => (u === a && v === b) || (u === b && v === a)
export function diagram(
  net: Network,
  a: Algorithm,
  frame: Frame,
  points: Point[],
  initial: boolean,
  vertical = false,
) {
  // Transpose the network in portrait without rotating the servers or their text.
  const pts = vertical ? points.map(([x, y]): Point => [y, x]) : points
  const viewBox = vertical ? '-45 0 420 760' : '0 -15 740 390'
  const column = vertical && pts.every(([x]) => x === pts[0][0])
  const firstEcho = initial && a.title === 'Алгоритм эха'
  const packets: [number, number, string][] = frame.arrow ? [frame.arrow] : []
  if (firstEcho) for (const [u, v] of net.edges) if (u === 0 || v === 0) packets.push([0, u || v, ''])
  const compact = net.n > 6
  const factor = compact ? 0.72 : net.n === 2 ? 1.18 : 0.93
  function channel(u: number, v: number) {
    const [x, y] = pts[u],
      [xx, yy] = pts[v],
      midX = (x + xx) / 2,
      midY = (y + yy) / 2
    let dx = 0,
      dy = 0
    if (a.shape === 'torus') {
      if (Math.abs(u - v) === 6) dx = -75
      if (Math.abs(u - v) === 2) dy = -47
      if (vertical) [dx, dy] = [dy, dx]
    }
    const control = dx || dy ? `Q${midX + 2 * dx} ${midY + 2 * dy} ` : 'L'
    return { path: `M${x} ${y} ${control}${xx} ${yy}`, mx: midX + dx, my: midY + dy }
  }
  let edges = '',
    tags = '',
    messages = ''
  for (const [u, v, w] of net.edges) {
    const [x, y] = pts[u],
      [xx, yy] = pts[v]
    if (frame.failure && equal(u, v, ...frame.failure)) {
      tags += `<text x="${(x + xx) / 2}" y="${(y + yy) / 2 + 7}" font-size="26" fill="#c55737">×</text>`
      continue
    }
    const lit = frame.links?.some(([i, j]) => equal(i, j, u, v))
    const color = lit ? '#689d57' : 'var(--wire)'
    const { path, mx, my } = channel(u, v)
    edges += `<path d="${path}" fill="none" stroke="${color}" stroke-width="${lit ? 4 : 2.6}" stroke-linecap="round" ${lit ? '' : 'stroke-dasharray="6 6"'}/>`
    if (a.weighted) {
      // On vertical links keep the weight clear of both the node label and the packet.
      const sending = frame.arrow && equal(u, v, frame.arrow[0], frame.arrow[1])
      const offset = sending ? (mx < 165 ? -34 : 34) : 0
      const tx = vertical ? mx + offset : x * 0.57 + xx * 0.43
      const ty = vertical ? my + 6 : y * 0.57 + yy * 0.43
      tags += `<g transform="translate(${tx} ${ty})"><circle r="12" fill="var(--paper)" stroke="var(--border)"/><text y="5" font-size="14" fill="var(--ink)">${w}</text></g>`
    }
  }
  for (const [u, v, label] of packets) {
    const [x, y] = pts[u],
      [xx, yy] = pts[v],
      angle = (Math.atan2(yy - y, xx - x) * 180) / Math.PI
    const { path, mx, my } = channel(u, v)
    edges += `<path d="${path}" fill="none" stroke="#e28a39" stroke-width="3.5" stroke-dasharray="7 5" class="flow"/>`
    const width = label.length * 8.6 + 16
    // Keep the central channel of a vertical chain clear for messages.
    const labelX = column ? 20 + width / 2 : 0
    const labelY = column ? -10 : my < 26 || (vertical && Math.abs(yy - y) >= 130) ? 15 : -35
    messages += `<g transform="translate(${mx} ${my})">
    <path d="M22 -6L31 0 22 6Z" fill="#da7829" stroke="#a9581b" transform="rotate(${angle})"/>
    <g class="letter"><rect x="-15" y="-10" width="30" height="21" rx="3" stroke="#302820" stroke-width="2" fill="#ffc579"/><path d="M-14 -8L0 2 14 -8" stroke="#302820" fill="#ffe1b1" stroke-width="2"/>
    ${label ? `<rect x="${labelX - width / 2}" y="${labelY}" width="${width}" height="21" rx="6" fill="#ffe5bf" stroke="#b57b3e"/><text x="${labelX}" y="${labelY + 15}" font-size="14">${esc(label)}</text>` : ''}</g></g>`
  }
  const nodes = pts
    .map(([x, y], i) => {
      const state = frame.active?.includes(i) ? 1 : frame.done?.includes(i) ? 2 : 0
      const label =
        (a.showIds ? net.ids[i] + ' · ' : '') + (firstEcho && i === 0 ? 'инициатор' : (frame.labels[i] ?? ''))
      const width = Math.max(42, label.length * 9.3 + 18)
      const position = column ? `${-60 - width / 2} -12` : `0 ${factor * 42 + 6}`
      return `<g transform="translate(${x} ${y})" class="node" data-node="${i}">
    <title>${nameOf(i)} · ${esc(frame.details?.[i] ?? label)}</title>
    <g transform="scale(${factor})">${server(state)}
    <text y="-14" font-size="24" font-weight="850" fill="#27242a">${nameOf(i)}</text></g>
    <g transform="translate(${position}) scale(${compact ? 0.85 : 1})">
    <g class="${width <= 105 ? 'shortLabel' : ''}"><rect x="${-width / 2}" width="${width}" height="24" rx="8" fill="${['#fffdf7', '#ffdbad', '#d5edbb'][state]}" stroke="#3b3631" stroke-width="1.7"/><text y="17" font-size="15" font-weight="600">${esc(label)}</text></g></g></g>`
    })
    .join('')
  return `<svg viewBox="${viewBox}" text-anchor="middle" role="img" aria-label="Сеть из ${net.n} узлов" class="graph">${edges}${tags}${nodes}${messages}</svg>`
}
