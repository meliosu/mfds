import { nameOf as name, neighbors, type Frame, type Algorithm } from './types'

const python = `def wake():
    q = lightest(neighbors)
    branch.add(q)
    level, state = 0, "found"
    send(q, "connect", level)

def connect(q, L):
    if L < level:  # поглощаем меньший фрагмент
        branch.add(q)
        send(q, "initiate", level, group, state)
    elif q in basic:
        defer()  # дождаться встречного выбора
    else:
        send(q, "initiate", level+1, weight[q], "find")

def initiate(q, L, F, S):
    parent, level, group, state = q, L, F, S
    best, via = infinity, None
    relay_to_children(L, F, S)
    if S == "find":
        replies = 0
        test_next()

def test_next():
    if basic:
        probe = lightest(basic)
        send(probe, "test", level, group)
    else:
        probe = None
        report_if_ready()

def test(q, L, F):
    if L > level: defer()
    elif F != group: send(q, "accept")
    else:  # внутреннее ребро
        basic.discard(q)
        if q == probe: test_next()
        else: send(q, "reject")

def reject(q):
    basic.discard(q)
    test_next()

def accept(q):
    probe = None
    if weight[q] < best:
        best, via = weight[q], q
    report_if_ready()

def report_if_ready():
    if replies == len(children) and probe is None:
        state = "found"
        send(parent, "report", best)

def report(q, value):
    if q != parent:
        if value < best:
            best, via = value, q
        replies += 1
        report_if_ready()
    elif state == "find": defer()
    elif value > best: change_root()
    elif value == best == infinity: stop()

def change_root():
    if via in branch:
        send(via, "changeroot")
    else:
        branch.add(via)
        send(via, "connect", level)`
type State = 'find' | 'found'
type Msg = {
  u: number
  v: number
  kind: 'connect' | 'initiate' | 'test' | 'accept' | 'reject' | 'report' | 'changeroot'
  value?: number
  group?: number
  state?: State
}
const valueText = (v: number) => (v === Infinity ? '∞' : String(v))
const ghs: Algorithm = {
  lecture: 13,
  title: 'Галладжер–Хамблет–Спира (GHS)',
  slides: [39, 40, 41],
  shape: 'graph',
  weighted: true,
  showIds: true,
  intro: 'Как соединить все узлы без циклов так, чтобы сумма весов выбранных рёбер была наименьшей?',
  explanation: [
    'Каждая группа узлов ищет самое лёгкое ребро, которое соединяет её с другой группой.',
    'Уже построенную часть дерева называют фрагментом. Сначала в каждом фрагменте один узел. Каждый выбирает самое лёгкое ребро к соседу. Веса всех рёбер различны, поэтому выбор однозначен.',
    'Как отличить выход из фрагмента от внутреннего ребра? Узел проверяет рёбра от лёгких к тяжёлым запросами test. Ответ accept означает, что сосед снаружи, а reject — что он внутри. Узлы передают найденные веса в сообщениях report. По самому лёгкому выходу отправляют запрос на соединение (connect).',
    'У каждого фрагмента есть уровень, вначале 0. Если два фрагмента одного уровня выбрали общее ребро, они сливаются и уровень увеличивается на один. Это ребро называют стержнем нового фрагмента. Если к нему присоединяется фрагмент меньшего уровня, стержень и уровень сохраняются.',
    'Когда оба конца стержня получают отчёты со значением ∞, выхода наружу больше нет. В связной сети это означает, что дерево охватывает все узлы. Затем два конца стержня сравнивают свои номера. Лидером становится узел с меньшим из этих двух номеров.',
  ],
  python,
  scenarios: ['От A к последнему', 'Обратный запуск'],
  run(net) {
    const adj = neighbors(net),
      nodes = adj.map((_, i) => i),
      queue: Msg[] = [],
      frames: Frame[] = []
    const w = adj.map(() => Array(net.n).fill(Infinity) as number[])
    for (const [u, v, c] of net.edges) w[u][v] = w[v][u] = c
    const s = adj.map((ns, i) => ({
      level: 0,
      group: -i - 1,
      state: 'found' as State,
      branch: new Set<number>(),
      basic: new Set([...ns].sort((a, b) => w[i][a] - w[i][b])),
      parent: -1,
      probe: -1,
      via: -1,
      best: Infinity,
      replies: 0,
    }))
    function branch(u: number, v: number) {
      s[u].basic.delete(v)
      s[u].branch.add(v)
    }
    function record(title: string, text: string, line: number, active: number[], arrow?: Frame['arrow']) {
      const links = net.edges
        .filter(([i, j]) => s[i].branch.has(j) || s[j].branch.has(i))
        .map(([i, j]): [number, number] => [i, j])
      frames.push({
        title,
        text,
        line,
        active,
        arrow,
        links,
        labels: s.map((p, i) => (p.group < 0 ? name(i) : 'F' + p.group + '·' + p.level)),
        details: s.map(
          (p) =>
            `Уровень ${p.level}, ${p.state}. Лучший вес ${valueText(p.best)}. Проверка: ${p.probe < 0 ? '—' : name(p.probe)}. Ответов: ${p.replies}.`,
        ),
      })
    }
    record('Пробуждение', 'Каждый узел образует отдельный фрагмент уровня 0.', 1, [])
    for (const u of net.scenario ? nodes.reverse() : nodes) {
      const v = [...s[u].basic][0]
      branch(u, v)
      queue.push({ u, v, kind: 'connect', value: 0 })
      record(
        'Первый выбор',
        `${name(u)} выбирает самое лёгкое ребро к ${name(v)} весом ${w[u][v]}.`,
        5,
        [u],
        [u, v, 'connect'],
      )
    }
    function ready({ u, v, kind, value }: Msg) {
      const p = s[v]
      if (kind === 'connect') return value! < p.level || !p.basic.has(u)
      if (kind === 'test') return value! <= p.level
      if (kind === 'report') return u !== p.parent || p.state !== 'find'
      return true
    }
    const line = (code: string) => python.split('\n').findIndex((l) => l.includes(code)) + 1
    while (queue.length) {
      const idx = queue.findIndex(ready)
      if (idx < 0) throw Error('GHS: нет доступных сообщений')
      const { u, v, kind, value: L = 0, group: F, state: S } = queue.splice(idx, 1)[0]
      const p = s[v],
        send = (to: number, kind: Msg['kind'], value?: number, group?: number, state?: State) =>
          queue.push({ u: v, v: to, kind, value, group, state })
      const children = () => [...p.branch].filter((q) => q !== p.parent)
      let text = '',
        code = 'def ' + kind
      const report = () => {
        if (p.probe < 0 && p.replies === children().length) {
          p.state = 'found'
          send(p.parent, 'report', p.best)
          text += ' Все ответы собраны. Отчёт наверх — ' + valueText(p.best) + '.'
        }
      }
      const test = () => {
        p.probe = [...p.basic][0] ?? -1
        if (p.probe >= 0) {
          send(p.probe, 'test', p.level, p.group)
          text += ' Проверим ребро к ' + name(p.probe) + '.'
        } else report()
      }
      switch (kind) {
        case 'connect':
          if (L < p.level) {
            branch(v, u)
            send(u, 'initiate', p.level, p.group, p.state)
            code = 'if L < level'
            text = 'Присоединяем фрагмент меньшего уровня.'
          } else {
            send(u, 'initiate', p.level + 1, w[u][v], 'find')
            code = 'level+1'
            text = 'Встречный выбор. Образуем стержень нового фрагмента уровня ' + (p.level + 1) + '.'
          }
          break
        case 'initiate':
          p.level = L
          p.group = F!
          p.state = S!
          p.parent = u
          p.best = Infinity
          p.via = -1
          for (const q of children()) send(q, 'initiate', L, F, S)
          text = `Узел входит во фрагмент F${F} уровня ${L} и передаёт параметры детям.`
          if (S === 'find') {
            p.replies = 0
            test()
          }
          break
        case 'test':
          if (p.group !== F) {
            send(u, 'accept')
            code = 'F != group'
            text = 'Имена фрагментов различаются. Ребро ведёт наружу.'
          } else {
            p.basic.delete(u)
            text = 'Оба конца уже в одном фрагменте. Исключаем внутреннее ребро.'
            code = 'внутреннее ребро'
            if (u === p.probe) test()
            else send(u, 'reject')
          }
          break
        case 'reject':
          p.basic.delete(u)
          text = 'Сосед отклонил ребро.'
          test()
          break
        case 'accept':
          p.probe = -1
          if (w[u][v] < p.best) {
            p.via = u
            p.best = w[u][v]
          }
          text = 'Выход найден. Лучшая оценка — ' + p.best + '.'
          report()
          break
        case 'report':
          if (u !== p.parent) {
            if (L < p.best) {
              p.best = L
              p.via = u
            }
            p.replies++
            text = 'Ответ от дочерней ветви. Лучший вес — ' + valueText(p.best) + '.'
            report()
            break
          }
          if (L === Infinity && p.best === Infinity) {
            record(
              'Остов построен',
              'На обоих концах стержня лучший вес равен ∞. Все узлы вошли в один фрагмент.',
              line('stop()'),
              [u, v],
              [u, v, 'report ∞'],
            )
            const leader = net.ids[u] < net.ids[v] ? u : v
            record(
              'Выборы после GHS',
              `Стержневые узлы сравнивают ID ${net.ids[u]} и ${net.ids[v]}. Лидер — ${name(leader)}.`,
              line('stop()'),
              [leader],
            )
            return frames
          }
          if (L <= p.best) {
            text = 'Лучший выход находится на другой стороне стержня.'
            break
          }
        // Only the endpoint with a better outgoing edge initiates change_root.
        case 'changeroot':
          code = 'def change_root'
          if (p.branch.has(p.via)) {
            send(p.via, 'changeroot')
            text = 'Направляем команду по дереву к лучшему выходу.'
          } else {
            branch(v, p.via)
            send(p.via, 'connect', p.level)
            text = 'Выход найден. Запрашиваем соединение с ' + name(p.via) + '.'
          }
          break
      }
      record(
        kind,
        `${name(u)} → ${name(v)}. ${text}`,
        line(code),
        [v],
        [u, v, kind === 'report' ? 'report ' + valueText(L) : kind],
      )
    }
    throw Error('GHS: стержень не найден')
  },
}
export default ghs
