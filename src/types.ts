export type Shape = 'graph' | 'ring' | 'tree' | 'line' | 'clique' | 'pair' | 'cube' | 'torus' | 'star'
export type Edge = [number, number, number] // zero-based endpoints, weight
export interface Network {
  n: number
  edges: Edge[]
  ids: number[]
  scenario: number
}
export interface Frame {
  title: string
  text: string // concise event and explanation
  labels: string[] // short per-node values e.g. 'd=3', max ~10 chars, node names A,B,... shown separately
  active?: number[] // highlighted nodes
  done?: number[] // completed/visited nodes
  links?: [number, number][] // highlighted persistent edges
  arrow?: [number, number, string] // directed message and short label
  failure?: [number, number]
  line?: number // 1-based highlighted Python line
  details?: string[] // longer state per node, if useful
}
export interface Algorithm {
  lecture: number
  title: string
  slides: number[] // all fenced code on these slides rendered automatically
  intro: string // short plain language one or two sentence description, ~145 chars
  explanation: string[] // paragraphs, include correctness, limitations, cost where appropriate
  python: string // multiline
  shape: Shape
  weighted?: boolean
  showIds?: boolean
  scenarios: string[] // titles, scenario=0 default
  run: (network: Network) => Frame[] // include initial and final. no mutations of input. no shared mutable state
}
export const nameOf = (i: number) => String.fromCharCode(65 + i)
export const neighbors = ({ n, edges }: Network) =>
  Array.from({ length: n }, (_, i) => edges.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])))
