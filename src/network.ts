import { neighbors, type Edge, type Shape, type Network } from './types'

export const shapes: Record<Shape, string> = {
  graph: 'Произвольная сеть',
  tree: 'Дерево',
  line: 'Цепочка',
  ring: 'Кольцо',
  clique: 'Клика',
  pair: 'Пара узлов',
  star: 'Звезда',
  cube: 'Гиперкуб',
  torus: 'Тор',
}
export const fixedSize: Partial<Record<Shape, number>> = { pair: 2, cube: 8, torus: 9 }
export function generate(shape: Shape, size = 6, scenario = 0): Network {
  const n = fixedSize[shape] ?? size
  const edges: Edge[] = []
  const ids = [23, 51, 14, 39, 62, 18, 44, 32, 28].slice(0, n)
  function add(a: number, b: number) {
    const i = edges.length
    edges.push([a, b, [4, 2, 7, 1, 6, 3, 8, 5][i] ?? i + 1])
  }
  for (let i = 0; i < n; i++) {
    switch (shape) {
      case 'tree':
        if (i) add(Math.floor((i - 1) / 2), i)
        break
      case 'star':
        if (i) add(0, i)
        break
      case 'clique':
        for (let j = 0; j < i; j++) add(j, i)
        break
      case 'cube':
        for (const mask of [1, 2, 4]) if (i < (i ^ mask)) add(i, i ^ mask)
        break
      case 'torus':
        add(i, (i + 3) % 9)
        add(i, i % 3 === 2 ? i - 2 : i + 1)
        break
      case 'graph':
        if (n === 6) {
          if (!i)
            for (const [a, b] of [
              [0, 1],
              [0, 2],
              [1, 4],
              [1, 3],
              [2, 4],
              [3, 5],
              [4, 5],
            ])
              add(a, b)
          break
        }
        if (!i && n > 3) add(i, Math.floor(n / 2))
      // Other sizes start with a cycle and a chord.
      case 'ring':
        add(i, (i + 1) % n)
        break
      default:
        if (i) add(i - 1, i)
    }
  }
  return { n, edges, ids, scenario }
}

export function connected(net: Network) {
  const adj = neighbors(net),
    seen = new Set([0])
  for (const u of seen) for (const v of adj[u]) seen.add(v)
  return seen.size === net.n
}

export type Point = [number, number]
export function layout(shape: Shape, n: number): Point[] {
  if (shape === 'graph' && n === 6)
    return [
      [87, 160],
      [255, 65],
      [255, 255],
      [485, 65],
      [485, 255],
      [653, 160],
    ]
  if (shape === 'cube')
    return [
      [94, 110],
      [462, 110],
      [94, 270],
      [462, 270],
      [272, 46],
      [640, 46],
      [272, 206],
      [640, 206],
    ]
  return Array.from({ length: n }, (_, i): Point => {
    if (shape === 'torus') return [130 + 240 * (i % 3), 50 + 110 * Math.floor(i / 3)]
    if (shape === 'tree') {
      const depth = Math.floor(Math.log2(i + 1)),
        slots = 2 ** depth
      return [
        370 + Math.min(650 / slots, 245) * (i + 1 - slots - (slots - 1) / 2),
        42 + (230 * depth) / Math.floor(Math.log2(n)),
      ]
    }
    if (shape === 'line' || shape === 'pair') {
      const width = Math.min(620, 320 * (n - 1))
      return [370 + width * (i / (n - 1) - 0.5), 160]
    }
    if (shape === 'star' && i === 0) return [370, 160]
    const theta = (shape === 'star' ? (i - 1) / (n - 1) : i / n) * Math.PI * 2 - Math.PI
    return [370 + 265 * Math.cos(theta), 160 + 115 * Math.sin(theta)]
  })
}
