import { Algorithm, Frame, Network, neighbors, nameOf } from './types'

const ordered = (net: Network) =>
  neighbors(net).map((ns) => ns.slice().sort((a, b) => (net.scenario % 2 ? b - a : a - b)))
const edgesOf = (p: number[]) => p.flatMap((v, i): [number, number][] => (v >= 0 && v !== i ? [[v, i]] : []))

const poll: Algorithm = {
  lecture: 11,
  title: 'Последовательный опрос клики',
  slides: [6],
  shape: 'clique',
  intro: 'Инициатор по очереди передаёт маркер каждому соседу и ждёт его возвращения.',
  explanation: [
    'Для клики каждый процесс сосед инициатора. После каждого ответа посещён ещё один процесс; решение принимает инициатор.',
    'Всего 2(N−1) сообщений. Порядок соседей задаётся сценарием.',
  ],
  scenarios: ['По возрастанию', 'По убыванию'],
  python: `def обход(соседи):
    for q in соседи:
        send(q, "tok")
        receive(q, "tok")
    decide()`,
  run(net) {
    const ns = ordered(net)[0],
      seen = new Set([0]),
      frames: Frame[] = []
    const add = (title: string, text: string, line: number, arrow?: [number, number, string]) =>
      frames.push({
        title,
        text,
        line,
        arrow,
        labels: Array.from({ length: net.n }, (_, i) => (seen.has(i) ? 'посещён' : '—')),
        done: [...seen],
      })
    add('Начало', 'Инициатор A начинает последовательный опрос.', 1)
    for (const q of ns) {
      seen.add(q)
      add('Запрос', `A передаёт маркер процессу ${nameOf(q)}.`, 3, [0, q, 'tok'])
      add('Ответ', `${nameOf(q)} возвращает маркер инициатору.`, 4, [q, 0, 'tok'])
    }
    add('Решение', `Получено ответов: ${ns.length}.`, 5)
    return frames
  },
}

function cycle(kind: 'torus' | 'cube'): Algorithm {
  const torus = kind === 'torus'
  return {
    lecture: 11,
    title: torus ? 'Обход тора' : 'Обход гиперкуба',
    slides: [torus ? 7 : 9],
    shape: kind,
    intro: torus
      ? 'Маркер обходит тор по гамильтонову циклу.'
      : 'Маркер проходит по гамильтонову циклу гиперкуба.',
    explanation: [
      torus
        ? 'Для тора 3×3 направления определяются координатами: Up меняет столбец, Right — строку. После каждого третьего перехода выбирается Up.'
        : 'Канал определяется номером изменяемого бита. Первый переход меняет старший бит, затем выбирается степень двойки, делящая номер перехода.',
      'Ровно N передач возвращают маркер инициатору; до последнего перехода все посещённые вершины различны.',
    ],
    scenarios: ['Инициатор A', 'Другой инициатор'],
    python: torus
      ? `p = start
send(up(p), 1)
for k in range(1, 10):
    if k == 9: decide()
    else: send(up(p) if k % 3 == 0 else right(p), k + 1)`
      : `p = start
send(p ^ 4, 1)  # меняем старший бит
for k in range(1, 9):
    if k == 8: decide()
    else: send(p ^ (k & -k), k + 1)`,
    run(net) {
      const start = net.scenario % 2 ? Math.min(1, net.n - 1) : 0,
        seen = new Set([start]),
        frames: Frame[] = []
      let p = start
      const add = (title: string, text: string, line: number, arrow?: [number, number, string]) =>
        frames.push({
          title,
          text,
          line,
          arrow,
          active: [p],
          done: [...seen],
          labels: Array.from({ length: net.n }, (_, i) => (seen.has(i) ? 'посещён' : '—')),
        })
      add('Начало', `Инициатор ${nameOf(start)} запускает маркер.`, 1)
      for (let k = 0; k < net.n; k++) {
        const next = torus
          ? k % 3 === 0
            ? Math.floor(p / 3) * 3 + (((p % 3) + 1) % 3)
            : ((Math.floor(p / 3) + 1) % 3) * 3 + (p % 3)
          : p ^ (k === 0 ? 4 : k & -k)
        const from = p
        p = next
        seen.add(p)
        add('Передача', `${nameOf(from)} → ${nameOf(p)}; переход ${k + 1} из ${net.n}.`, k === 0 ? 2 : 5, [
          from,
          p,
          `k=${k + 1}`,
        ])
      }
      add('Решение', 'Маркер вернулся к инициатору, все вершины посещены.', 4)
      return frames
    },
  }
}

function traversal(dfs: boolean): Algorithm {
  return {
    lecture: 11,
    title: dfs ? 'Классический распределённый поиск в глубину' : 'Обход Тарри',
    slides: [dfs ? 19 : 11],
    shape: 'graph',
    intro: dfs
      ? 'Маркер строит дерево DFS и немедленно возвращается по стягивающему ребру.'
      : 'Маркер проходит каждый канал в обоих направлениях, оставляя родительский канал напоследок.',
    explanation: [
      dfs
        ? 'Правило R3 предпочитает возврат по каналу получения, если это разрешено правилами R1 и R2. Так каждое нетревесное ребро соединяет предка и потомка.'
        : 'Каждый исходящий канал используется один раз, а возврат родителю откладывается до исчерпания других каналов.',
      'В связной сети инициатор принимает решение после 2|E| передач. Порядок выбора соседей задаётся сценарием.',
    ],
    scenarios: ['Соседи по возрастанию', 'Соседи по убыванию'],
    python: `father[start] = start
while True:
    if father[p] is None: father[p] = sender
    candidates = [q for q in neighbors[p] if q != father[p] and not used[p][q]]
    if candidates:
        q = sender if DFS and sender in candidates else candidates[0]
    elif p == start:
        decide(); break
    else: q = father[p]
    used[p][q] = True
    send(q, "tok")`,
    run(net) {
      const adj = ordered(net),
        father = Array(net.n).fill(-1),
        used = Array.from({ length: net.n }, () => new Set<number>()),
        seen = new Set([0]),
        frames: Frame[] = []
      father[0] = 0
      let p = 0,
        from = -1
      const add = (title: string, text: string, line: number, arrow?: [number, number, string]) =>
        frames.push({
          title,
          text,
          line,
          arrow,
          active: [p],
          done: [...seen],
          links: edgesOf(father),
          labels: father.map((v, i) => (v < 0 ? '—' : i === 0 ? 'корень' : `p=${nameOf(v)}`)),
        })
      add('Начало', 'Маркер находится у инициатора A.', 1)
      while (true) {
        if (father[p] < 0) {
          father[p] = from
          seen.add(p)
          add('Первый визит', `${nameOf(p)} выбирает родителя ${nameOf(from)}.`, 3)
        }
        const candidates = adj[p].filter((q) => q !== father[p] && !used[p].has(q))
        let q: number
        if (candidates.length) q = dfs && candidates.includes(from) ? from : candidates[0]
        else if (p === 0) {
          add(
            'Решение',
            `Все направленные каналы использованы; передач: ${used.reduce((s, x) => s + x.size, 0)}.`,
            8,
          )
          break
        } else q = father[p]
        used[p].add(q)
        const old = p
        p = q
        from = old
        add(
          'Маркер',
          `${nameOf(old)} передаёт маркер ${nameOf(q)}${q === father[old] ? ' по родительскому каналу' : ''}.`,
          11,
          [old, q, 'tok'],
        )
      }
      return frames
    },
  }
}

function fast(mode: 'averbach' | 'sidon' | 'list'): Algorithm {
  const av = mode === 'averbach',
    si = mode === 'sidon'
  return {
    lecture: 11,
    title: av
      ? 'Поиск в глубину Авербаха'
      : si
        ? 'Поиск в глубину Сидона'
        : 'Поиск в глубину со списком посещённых',
    slides: av ? [23] : si ? [26] : [29],
    shape: 'graph',
    showIds: mode === 'list',
    intro: av
      ? 'Уведомления и подтверждения предотвращают передачу маркера посещённым соседям.'
      : si
        ? 'Уведомления без ожидания подтверждений позволяют ускорить поиск в глубину.'
        : 'Маркер несёт список идентификаторов посещённых процессов.',
    explanation: [
      av
        ? 'При первом визите процесс рассылает vis соседям, кроме родителя, и ждёт все ack. Затем маркер передаётся только непосещённому соседу.'
        : si
          ? 'Здесь показано допустимое расписание: все vis доставляются до следующей передачи tok. В общем случае запоздавшие vis и переменная mrs позволяют исправлять передачи по стягивающим рёбрам; подтверждений нет.'
          : 'Уникальные идентификаторы позволяют не передавать маркер уже посещённым соседям; список может занимать O(N) идентификаторов.',
      av
        ? 'По слайду обмен требует 4|E| сообщений и не более 4N−2 единиц времени при ограниченной задержке.'
        : si
          ? 'В общем случае не более 4|E| сообщений и 2N−2 единиц времени при ограниченной задержке; показанный порядок является одним из возможных.'
          : 'Маркер проходит только по рёбрам дерева: 2N−2 сообщений.',
    ],
    scenarios: ['Соседи по возрастанию', 'Соседи по убыванию'],
    python: av
      ? `on_first_visit(p, parent):
    for q in neighbors[p] - {parent}: send(q, "vis")
    for q in neighbors[p] - {parent}: receive(q, "ack")
    forward_token(p)
on_vis(p, q):
    used[p].add(q); send(q, "ack")
forward_token(p):
    q = first_unused_nonparent(p)
    if q is not None: used[p].add(q); send(q, "tok")
    elif p == root: decide()
    else: send(parent[p], "tok")`
      : si
        ? `on_first_visit(p, parent):
    for q in neighbors[p] - {parent}: send(q, "vis")
    forward_token(p)
on_vis(p, q):
    used[p].add(q)
    if q == mrs[p]: forward_token(p)
on_tok(p, q):
    if mrs[p] is not None and mrs[p] != q: used[p].add(q)
    else: visit_if_new(p, q); forward_token(p)
forward_token(p):
    q = first_unused_nonparent(p)
    if q is not None: used[p].add(q); mrs[p] = q; send(q, "tok")
    elif p == root: decide()
    else: send(parent[p], "tok")`
        : `L = {id[root]}
while True:
    if parent[p] is None: parent[p] = sender
    L.add(id[p])  # передаём историю вместе с маркером
    q = first_neighbor_whose_id_is_not_in(L)
    if q is not None: send(q, ("tlist", L))
    elif p == root: decide(); break
    else: send(parent[p], ("tlist", L))`,
    run(net) {
      const adj = ordered(net),
        parent = Array(net.n).fill(-1),
        used = Array.from({ length: net.n }, () => new Set<number>()),
        seen = new Set<number>(),
        frames: Frame[] = []
      let p = 0
      parent[0] = 0
      const add = (title: string, text: string, line: number, arrow?: [number, number, string]) =>
        frames.push({
          title,
          text,
          line,
          arrow,
          active: [p],
          done: [...seen],
          links: edgesOf(parent),
          labels: parent.map((v, i) => (v < 0 ? '—' : i === 0 ? 'корень' : `p=${nameOf(v)}`)),
          details: parent.map(
            (v, i) => `ID ${net.ids[i]}: ${v < 0 ? 'не посещён' : `родитель ${nameOf(v)}`}`,
          ),
        })
      const visit = (v: number) => {
        seen.add(v)
        add('Первый визит', `${nameOf(v)} входит в дерево.`, 1)
        if (mode !== 'list')
          for (const q of adj[v])
            if (q !== parent[v]) {
              used[q].add(v)
              add('Уведомление', `${nameOf(v)} сообщает ${nameOf(q)} о посещении.`, 2, [v, q, 'vis'])
              if (av) add('Подтверждение', `${nameOf(q)} подтверждает уведомление.`, 6, [q, v, 'ack'])
            }
      }
      visit(0)
      while (true) {
        const q = adj[p].find((x) => x !== parent[p] && (mode === 'list' ? !seen.has(x) : !used[p].has(x)))
        if (q !== undefined) {
          const old = p
          used[p].add(q)
          p = q
          parent[q] = old
          add('Маркер', `${nameOf(old)} передаёт маркер ${nameOf(q)}.`, mode === 'list' ? 6 : av ? 9 : 12, [
            old,
            q,
            mode === 'list' ? 'tlist' : 'tok',
          ])
          visit(q)
        } else if (p === 0) {
          add('Решение', `Все ${net.n} процессов включены в дерево.`, mode === 'list' ? 7 : av ? 10 : 13)
          break
        } else {
          const old = p
          p = parent[p]
          add(
            'Возврат',
            `${nameOf(old)} возвращает маркер родителю ${nameOf(p)}.`,
            mode === 'list' ? 8 : av ? 11 : 14,
            [old, p, mode === 'list' ? 'tlist' : 'tok'],
          )
        }
      }
      return frames
    },
  }
}

const sum: Algorithm = {
  lecture: 11,
  title: 'Суммирование по остовному дереву',
  slides: [36],
  shape: 'tree',
  showIds: true,
  intro: 'Каждый процесс передаёт родителю сумму значений своего поддерева.',
  explanation: [
    'На готовом дереве листья отправляют значения родителям; каждый внутренний узел прибавляет все полученные суммы к собственному значению. Корень получает общую сумму без повторного счёта.',
    'Для примера входом служит числовой идентификатор процесса; это учебный выбор. Дерево ориентируется от A, доставка сообщений показана последовательно. Требуется N−1 сообщений.',
  ],
  scenarios: ['Соседи по возрастанию', 'Соседи по убыванию'],
  python: `def collect(p, parent):
    total = value[p]
    for q in neighbors[p]:
        if q != parent:
            total += receive(q, "sum")  # сумма всей ветви
    if p == root: decide(total)
    else: send(parent, ("sum", total))`,
  run(net) {
    const adj = ordered(net),
      parent = Array(net.n).fill(-1),
      values = net.ids.slice(),
      done: number[] = [],
      frames: Frame[] = []
    parent[0] = 0
    const orient = (p: number) => {
      for (const q of adj[p])
        if (q !== parent[p]) {
          parent[q] = p
          orient(q)
        }
    }
    orient(0)
    const add = (title: string, text: string, line: number, arrow?: [number, number, string]) =>
      frames.push({
        title,
        text,
        line,
        arrow,
        links: edgesOf(parent),
        done: done.slice(),
        labels: values.map((v) => `s=${v}`),
      })
    add('Начало', 'Каждый процесс начинает со своего входного значения — ID.', 2)
    const visit = (p: number) => {
      for (const q of adj[p])
        if (parent[q] === p) {
          visit(q)
          values[p] += values[q]
          done.push(q)
          add('Частичная сумма', `${nameOf(q)} передаёт ${values[q]} процессу ${nameOf(p)}.`, 5, [
            q,
            p,
            `${values[q]}`,
          ])
        }
    }
    visit(0)
    done.push(0)
    add('Результат', `Сумма всех входов: ${values[0]}.`, 6)
    return frames
  },
}

export default [
  poll,
  cycle('torus'),
  cycle('cube'),
  traversal(false),
  traversal(true),
  fast('averbach'),
  fast('sidon'),
  fast('list'),
  sum,
] as Algorithm[]
