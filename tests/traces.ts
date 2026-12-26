import { readFileSync } from 'node:fs'
import { execution } from '../src/execution'
import { lectureBlocks } from '../src/lectureBlocks'
import { algorithms } from '../src/course'
import { generate, fixedSize, connected } from '../src/network'

const source = readFileSync(new URL('../sources/lectures.md', import.meta.url), 'utf8')
let total = 0
for (const a of algorithms) {
  const original = a.slides.flatMap((number) => {
    const slide = source.split(`### Лекция ${a.lecture} · Слайд ${number} —`)[1].split('###')[0]
    return lectureBlocks(a, slide).flatMap((code) => code.split('\n'))
  })
  const fixed = fixedSize[a.shape]
  for (const size of fixed ? [fixed] : [3, 4, 5, 6, 7, 8]) {
    const kinds =
      a.shape === 'graph' ? (['graph', 'clique', 'tree', 'line', 'star', 'ring'] as const) : [a.shape]
    for (const shape of kinds)
      for (const scenario of a.scenarios.keys()) {
        const net = generate(shape, size, scenario)
        const before = JSON.stringify(net)
        const frames = a.run(net)
        const check = (ok: boolean, why: string) => {
          if (!ok) throw Error([a.title, shape, size, scenario, why].join(' '))
        }
        check(connected(net) && JSON.stringify(net) === before, 'network')
        check(frames.length > 1, 'empty trace')
        let highlighted = 0
        for (const [step, f] of frames.entries()) {
          const { row, actors } = execution(a, frames, step, scenario)
          check(
            actors.every((i) => i >= 0 && i < size),
            'исполнитель вне сети',
          )
          if (row) {
            check(!!original[row - 1]?.trim(), 'нет строки на слайде ' + row)
            highlighted++
          }
          if (a.title === 'Алгоритм эха') {
            check(actors.length === 1 && actors[0] === f.active?.[0], 'исполнитель эха')
            if (f.line === 12) check(row === (actors[0] === 0 ? 7 : 15), 'приём токена')
            if (f.line === 16) check(original[row! - 1].includes('send'), 'отправка эха')
          }
          check(f.labels.length === size, 'labels')
          check(!f.line || f.line <= a.python.split('\n').length, 'code line ' + f.line)
          if (f.arrow)
            check(f.arrow[0] >= 0 && f.arrow[1] >= 0 && f.arrow[0] < size && f.arrow[1] < size, 'arrow')
        }
        check(!original.length || highlighted > 0, 'нет подсветки исходного кода')
        const last = frames.at(-1)!
        const transmissions = frames.filter((f) => f.arrow)
        if (a.title === 'Алгоритм эха') {
          check(last.done?.includes(0) === true && last.links?.length === size - 1, 'нет остовного дерева')
          check(
            frames.filter((f) => f.title === 'Первое сообщение').length === size - 1,
            'повторный выбор родителя',
          )
        }
        if (a.title === 'Обход Тарри' || a.title === 'Классический распределённый поиск в глубину') {
          const channels = new Set(transmissions.map((f) => f.arrow!.slice(0, 2).join()))
          check(
            channels.size === 2 * net.edges.length && channels.size === transmissions.length,
            'нарушен обход каналов',
          )
        }
        if (a.title === 'Чен–Робертс' || a.title === 'Ле-Ланн') {
          const ids = net.ids.filter((_, i) => !scenario || (scenario === 1 && i % 2 === 0) || i === 0)
          check(
            last.labels.filter((x) => x === 'лидер').length === 1 &&
              last.labels[net.ids.indexOf(Math.min(...ids))] === 'лидер',
            'неверный лидер',
          )
        }
        if (a.title === 'Суммирование по остовному дереву')
          check(last.labels[0] === 's=' + net.ids.reduce((x, y) => x + y), 'неверная сумма')
        if (a.title === 'Оповещение о завершении')
          check(
            last.done?.length === size && transmissions.length === 2 * net.edges.length,
            'не все уведомлены',
          )
        total++
      }
  }
}
console.log(algorithms.length, 'алгоритмов, проверено трасс:', total)

// Compare GHS on reproducible random networks with an independent Prim traversal.
let seed = 331
const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
const ghs = algorithms.find((a) => a.title.includes('(GHS)'))!
for (let trial = 0; trial < 500; trial++) {
  const n = 3 + (trial % 6)
  const net = generate('clique', n, trial % 2)
  net.edges = net.edges.filter(([i, j]) => j - i === 1 || random() < 0.42)
  for (let i = net.edges.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const a = net.edges[i],
      b = net.edges[j]
    ;[a[2], b[2]] = [b[2], a[2]]
  }
  const visited = new Set([0])
  const result = ghs.run(net).at(-1)!.links!
  if (result.length !== n - 1) throw Error('GHS: неверное число рёбер')
  while (visited.size < n) {
    const [u, v] = net.edges
      .filter(([i, j]) => visited.has(i) !== visited.has(j))
      .sort((a, b) => a[2] - b[2])[0]
    if (!result.some(([i, j]) => i === u && j === v)) throw Error('GHS: неверный остов')
    visited.add(u)
    visited.add(v)
  }
}
console.log('GHS: 500 остовов совпали с алгоритмом Прима')
