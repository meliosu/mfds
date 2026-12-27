import { Algorithm, Frame, Network, neighbors, nameOf } from './types'

const inf = (x: number) => (Number.isFinite(x) ? String(x) : '∞')
const destination = (g: Network) => (g.scenario % 2 ? Math.floor(g.n / 2) : g.n - 1)
const source = (g: Network, d: number) => (d === 0 ? g.n - 1 : 0)
const weights = (g: Network) => {
  const w = Array.from({ length: g.n }, (_, i) =>
    Array.from({ length: g.n }, (_, j) => (i === j ? 0 : Infinity)),
  )
  for (const [a, b, c] of g.edges) w[a][b] = w[b][a] = c
  return w
}
const matrix = (g: Network) => weights(g).map((r) => r.slice())
const labels = (d: number[]) => d.map((x) => `d=${inf(x)}`)
const rows = (d: number[][]) => d.map((row, i) => `${nameOf(i)}: ${row.map(inf).join(' ')}`)
const frame = (
  title: string,
  text: string,
  ls: string[],
  line: number,
  extra: Partial<Frame> = {},
): Frame => ({ title, text, labels: ls.slice(), line, ...extra })

const forward: Algorithm = {
  lecture: 4,
  title: 'Продвижение пакета по таблице назначения',
  slides: [11],
  shape: 'graph',
  weighted: true,
  intro: 'Таблицы уже готовы. Проследим, как пакет добирается до адресата от узла к узлу.',
  explanation: [
    'По адресу получателя узел находит в таблице следующего соседа. Тот повторяет поиск.',
    'Например, для адресата C в таблице A может стоять B, а в таблице B — C. Пакет пройдёт A → B → C. Когда адрес совпадает с адресом самого узла, пересылка заканчивается.',
    'Здесь таблицы заранее построены по путям с наименьшей суммой весов. Подпись d показывает, какой вес пути остался до цели. Все веса положительны, поэтому на каждом шаге d уменьшается и пакет не может пойти по кругу.',
  ],
  python: `def forward(u, d, next_hop):
    if u == d:
        return "доставлен"
    return next_hop[u][d]  # только первый шаг`,
  scenarios: ['Адресат последний', 'Адресат в середине'],
  run(g) {
    const w = weights(g),
      d = destination(g),
      dist = Array(g.n).fill(Infinity),
      used = Array(g.n).fill(false),
      next = Array(g.n).fill(-1)
    dist[d] = 0
    for (let k = 0; k < g.n; k++) {
      let u = -1
      for (let i = 0; i < g.n; i++) if (!used[i] && (u < 0 || dist[i] < dist[u])) u = i
      if (u < 0 || !Number.isFinite(dist[u])) break
      used[u] = true
      for (let v = 0; v < g.n; v++)
        if (!used[v] && dist[u] + w[u][v] < dist[v]) {
          dist[v] = dist[u] + w[u][v]
          next[v] = u
        }
    }
    let u = source(g, d)
    const out = [
      frame('Пакет создан', `Адресат ${nameOf(d)}; таблицы уже построены.`, labels(dist), 1, {
        active: [u],
        details: next.map((x, i) => `${nameOf(i)} → ${x < 0 ? 'локально' : nameOf(x)}`),
      }),
    ]
    while (u !== d && next[u] >= 0) {
      const v = next[u]
      out.push(
        frame('Пересылка', `${nameOf(u)} выбирает ${nameOf(v)} для ${nameOf(d)}.`, labels(dist), 4, {
          active: [u, v],
          arrow: [u, v, nameOf(d)],
        }),
      )
      u = v
    }
    out.push(frame('Доставка', `Пакет доставлен в ${nameOf(d)}.`, labels(dist), 3, { done: [d] }))
    return out
  },
}

const floyd: Algorithm = {
  lecture: 4,
  title: 'Флойд–Уоршалл',
  slides: [17],
  shape: 'graph',
  weighted: true,
  intro: 'Алгоритм находит кратчайшие расстояния между всеми парами узлов в одной таблице.',
  explanation: [
    'По очереди разрешаем проход через каждый узел и проверяем, какие пути стали короче.',
    'В таблице расстояний строка задаёт отправителя, а столбец — адресата. Сначала известны только веса прямых каналов. Расстояние до себя равно нулю, а знак ∞ означает, что путь пока неизвестен.',
    'Пусть вес канала A–C равен 9, A–B — 2, а B–C — 3. Когда разрешаем проход через B, заменяем 9 на 2 + 3 = 5. Так же проверяем все остальные пары.',
    'После последнего этапа можно использовать любые промежуточные узлы. Порядок этапов влияет на то, какие записи изменятся раньше, но итоговые расстояния совпадут.',
  ],
  python: `def floyd(D):
    for k in range(len(D)):
        for u in range(len(D)):
            for v in range(len(D)):
                D[u][v] = min(D[u][v], D[u][k] + D[k][v])
    return D`,
  scenarios: ['Порядок вершин', 'Обратный порядок'],
  run(g) {
    const D = matrix(g),
      out: Frame[] = [
        frame('Начало', 'Нули на диагонали, веса рёбер и бесконечности.', labels(D[0]), 1, {
          details: rows(D),
        }),
      ]
    const order = Array.from({ length: g.n }, (_, i) => i)
    if (g.scenario % 2) order.reverse()
    const done: number[] = []
    for (const k of order) {
      out.push(
        frame('Опорная вершина', `Разрешаем промежуточную вершину ${nameOf(k)}.`, labels(D[0]), 2, {
          active: [k],
          done: done.slice(),
          details: rows(D),
        }),
      )
      for (let u = 0; u < g.n; u++)
        for (let v = 0; v < g.n; v++)
          if (D[u][k] + D[k][v] < D[u][v]) {
            const old = D[u][v]
            D[u][v] = D[u][k] + D[k][v]
            out.push(
              frame(
                'Улучшение',
                `${nameOf(u)} → ${nameOf(v)} через ${nameOf(k)}: ${inf(old)} → ${inf(D[u][v])}.`,
                labels(D[u]),
                5,
                { active: [u, k, v], done: done.slice(), details: rows(D) },
              ),
            )
          }
      done.push(k)
    }
    out.push(
      frame('Готово', 'Матрица кратчайших расстояний построена.', labels(D[0]), 6, {
        done: done.slice(),
        details: rows(D),
      }),
    )
    return out
  },
}

function tuegRun(g: Network, full: boolean): Frame[] {
  const D = matrix(g),
    adj = neighbors(g),
    next = Array.from({ length: g.n }, (_, u) =>
      Array.from({ length: g.n }, (_, v) => (u !== v && Number.isFinite(D[u][v]) ? v : -1)),
    ),
    out: Frame[] = []
  const info = () =>
    D.map(
      (r, u) =>
        `${nameOf(u)}: ${r.map((v, i) => `${inf(v)}${next[u][i] >= 0 ? '/' + nameOf(next[u][i]) : ''}`).join(' ')}`,
    )
  out.push(
    frame('Инициализация', 'Каждый узел знает только собственные каналы.', labels(D[0]), 1, {
      details: info(),
    }),
  )
  const order = Array.from({ length: g.n }, (_, i) => i)
  if (g.scenario % 2) order.reverse()
  for (const k of order) {
    const row = D[k].slice(),
      parent = next.map((r) => r[k])
    out.push(
      frame('Этап', `Все узлы выбрали опорную вершину ${nameOf(k)}.`, labels(D.map((r) => r[k])), 2, {
        active: [k],
        details: info(),
      }),
    )
    if (full) {
      for (let u = 0; u < g.n; u++)
        for (const v of adj[u])
          out.push(
            frame(
              'Построение дерева',
              `${nameOf(u)} сообщает ${nameOf(v)}: ${parent[u] === v ? 'ys' : 'nys'} для ${nameOf(k)}.`,
              labels(D.map((r) => r[k])),
              3,
              { arrow: [u, v, parent[u] === v ? 'ys' : 'nys'] },
            ),
          )
      const queue = [k]
      for (let i = 0; i < queue.length; i++) {
        const u = queue[i]
        for (let v = 0; v < g.n; v++)
          if (v !== k && parent[v] === u) {
            queue.push(v)
            out.push(
              frame(
                'Рассылка таблицы',
                `${nameOf(u)} передаёт D_${nameOf(k)} дочернему ${nameOf(v)}.`,
                labels(D.map((r) => r[k])),
                4,
                { arrow: [u, v, 'dtab'] },
              ),
            )
          }
      }
    } else
      out.push(
        frame(
          'Рассылка таблицы',
          `Абстрактное широковещание строки ${nameOf(k)} всем узлам.`,
          labels(D.map((r) => r[k])),
          4,
          { active: [k] },
        ),
      )
    for (let u = 0; u < g.n; u++)
      for (let v = 0; v < g.n; v++)
        if (D[u][k] + row[v] < D[u][v]) {
          D[u][v] = D[u][k] + row[v]
          next[u][v] = next[u][k]
          out.push(
            frame(
              'Обновление',
              `${nameOf(u)} улучшает путь к ${nameOf(v)} через ${nameOf(k)}; следующий узел ${nameOf(next[u][v])}.`,
              labels(D[u]),
              7,
              { active: [u, k, v], details: info() },
            ),
          )
        }
  }
  out.push(
    frame('Завершено', 'Все таблицы расстояний и следующих узлов вычислены.', labels(D[0]), 8, {
      done: Array.from({ length: g.n }, (_, i) => i),
      details: info(),
    }),
  )
  return out
}
const tuegPython = `def stage(u, k, D, next_hop):
    # все выбирают k в одном порядке
    exchange_parent_flags(k, next_hop[u][k])
    row = broadcast_on_parent_tree(k, D[k])
    for v in vertices:
        if D[u][k] + row[v] < D[u][v]:
            D[u][v], next_hop[u][v] = D[u][k] + row[v], next_hop[u][k]
    return D, next_hop`
const tueg = (full: boolean): Algorithm => ({
  lecture: 4,
  title: full ? 'Туэг: дерево и рассылка таблицы' : 'Туэг: упрощённая рассылка',
  slides: full ? [24] : [20],
  shape: 'graph',
  weighted: true,
  intro: full
    ? 'Как передать таблицу расстояний другим узлам, если отправлять сообщения можно только соседям?'
    : 'В начале каждый узел знает только веса своих каналов. В конце у каждого есть таблица маршрутов ко всем адресатам.',
  explanation: full
    ? [
        'Узлы строят дерево путей к отправителю. Его таблица идёт по тем же связям в обратную сторону.',
        'На каждом этапе узлы выбирают общую опорную вершину k. Соседу, через которого лежит путь к k, узел посылает ys, а остальным — nys. Если путь пока неизвестен, все соседи получат nys.',
        'Так складывается дерево с корнем в k. Узел k рассылает свои расстояния сообщением dtab. Каждый получатель пересылает таблицу тем соседям, от которых получил ys.',
        'Узел складывает своё расстояние до k и расстояние от k до адресата. Если путь короче, узел обновляет расстояние и выбирает того же первого соседа, что и на пути к k. Так по очереди используют каждую вершину.',
      ]
    : [
        'Узлы по очереди рассылают свои расстояния. Каждый проверяет, короче ли путь через отправителя.',
        'На каждом этапе все выбирают один и тот же узел k. Его называют опорным. Здесь рассылка таблицы k всем остальным показана одним шагом.',
        'Допустим, A знает путь до B стоимостью 2, а B сообщает, что до C осталось 3. Теперь A знает путь до C стоимостью 5. Если прежний путь дороже, A обновляет расстояние и выбирает того же первого соседа, что и на пути к B.',
        'После того как каждый узел побывает опорным, все узлы будут знать кратчайшие расстояния.',
      ],
  python: full
    ? tuegPython
    : tuegPython
        .replace('exchange_parent_flags(k, next_hop[u][k])', '# одна общая рассылка')
        .replace('broadcast_on_parent_tree', 'broadcast'),
  scenarios: ['Прямой порядок', 'Обратный порядок'],
  run: (g) => tuegRun(g, full),
})

const chandy: Algorithm = {
  lecture: 4,
  title: 'Чанди–Мисра: диффузные кратчайшие пути',
  slides: [34],
  shape: 'graph',
  weighted: true,
  intro: 'У всей сети один адресат. Как каждому узлу найти самый дешёвый путь к нему?',
  explanation: [
    'Адресат начинает с расстояния 0. Узлы передают соседям новые оценки, когда находят путь короче.',
    'Адресат сообщает соседям расстояние 0. Получив оценку, узел прибавляет вес канала до отправителя. Например, если соседу до цели осталось 4, а канал до него весит 2, путь через него стоит 6.',
    'Если раньше путь стоил 9, узел заменит 9 на 6 и сообщит об этом соседям. Если путь стоил 5, узел ничего не меняет.',
    'После доставки всех сообщений каждый узел знает кратчайшее расстояние. По одной паузе в обмене судить об этом рано. В пути ещё может быть сообщение о более коротком маршруте.',
  ],
  python: `def receive(u, w, d):
    candidate = d + weight[u][w]  # путь через соседа w
    if candidate < distance[u]:
        distance[u], next_hop[u] = candidate, w
        for x in neighbors[u]:
            send(u, x, distance[u])`,
  scenarios: ['Последний адресат', 'Адресат в середине'],
  run(g) {
    const dest = destination(g),
      adj = neighbors(g),
      w = weights(g),
      dist = Array(g.n).fill(Infinity),
      next = Array(g.n).fill(-1),
      q: { u: number; v: number; d: number }[] = [],
      out: Frame[] = []
    dist[dest] = 0
    out.push(
      frame('Инициализация', `${nameOf(dest)} объявляет расстояние 0.`, labels(dist), 1, { active: [dest] }),
    )
    for (const v of adj[dest]) q.push({ u: dest, v, d: 0 })
    let head = 0
    while (head < q.length) {
      const { u, v, d } = q[head++]
      const c = d + w[u][v]
      out.push(
        frame(
          'Получено mydist',
          `${nameOf(v)} получает оценку ${d} от ${nameOf(u)}; кандидат ${c}.`,
          labels(dist),
          2,
          { arrow: [u, v, `d=${d}`] },
        ),
      )
      if (c < dist[v]) {
        dist[v] = c
        next[v] = u
        out.push(
          frame('Улучшение', `${nameOf(v)} выбирает ${nameOf(u)}, расстояние ${c}.`, labels(dist), 4, {
            active: [v],
            details: next.map((x, i) => `${nameOf(i)}: ${x < 0 ? '—' : nameOf(x)}`),
          }),
        )
        for (const x of adj[v]) q.push({ u: v, v: x, d: c })
      }
    }
    out.push(
      frame(
        'Очередь пуста',
        'Все отправленные оценки доставлены; расстояния установились.',
        labels(dist),
        6,
        { done: Array.from({ length: g.n }, (_, i) => i) },
      ),
    )
    return out
  },
}

const netchange: Algorithm = {
  lecture: 5,
  title: 'Netchange: изменение сети',
  slides: [10, 11, 25],
  shape: 'graph',
  intro: 'Как узлы пересчитывают маршруты после обрыва или восстановления канала?',
  explanation: [
    'После обрыва узел сравнивает последние оценки соседей и выбирает лучший из оставшихся путей.',
    'Узел выбирает наименьшее расстояние из тех, что сообщили соседи, и прибавляет один переход до соседа. Если оценка изменилась, узел рассылает её в сообщении mydist.',
    'После обрыва у соседа могут остаться устаревшие данные. Иногда узлы даже указывают друг на друга. В сети из N узлов кратчайший путь занимает не более N − 1 переходов. Значение N на схеме заменяют знаком ∞ — путь неизвестен.',
    'После восстановления канала соседи заново обмениваются оценками. Если сеть больше не меняется и сообщения приходят в порядке отправки, в итоге узлы найдут кратчайшие пути.',
  ],
  python: `def recalculate(u, target):
    old = distance[u][target]
    distance[u][target] = 0 if u == target else min(N, 1 + min_neighbor_estimate(u, target))
    if distance[u][target] != old:
        broadcast(u, target, distance[u][target])
def receive(u, w, target, value):
    neighbor_distance[u][w][target] = value
    recalculate(u, target)
def fail(u, w):
    remove_edge_and_queued_messages(u, w)
    recalculate_all(u, w)
def repair(u, w):
    add_edge_with_unknown_estimates(u, w)
    exchange_all_distances(u, w)`,
  scenarios: ['Отказ канала', 'Отказ и восстановление'],
  run(g) {
    const n = g.n,
      adj = neighbors(g).map((a) => a.slice()),
      D = Array.from({ length: n }, (_, u) => Array.from({ length: n }, (_, v) => (u === v ? 0 : n))),
      nd = Array.from({ length: n }, () => Array.from({ length: n }, () => Array(n).fill(n))),
      next = Array.from({ length: n }, () => Array(n).fill(-1)),
      queue: { u: number; v: number; t: number; d: number }[] = [],
      out: Frame[] = []
    const target = n - 1
    const ls = () => D.map((r) => `d=${r[target] === n ? '∞' : r[target]}`),
      details = () =>
        D.map(
          (r, u) =>
            `${nameOf(u)}: ${r.map((v, t) => `${v === n ? '∞' : v}${next[u][t] < 0 ? '' : '/' + nameOf(next[u][t])}`).join(' ')}`,
        )
    const send = (u: number, v: number, t: number, d: number) => queue.push({ u, v, t, d })
    const recalc = (u: number, t: number) => {
      const old = D[u][t]
      let best = n,
        hop = -1
      if (u === t) best = 0
      else
        for (const v of adj[u])
          if (1 + nd[u][v][t] < best) {
            best = 1 + nd[u][v][t]
            hop = v
          }
      D[u][t] = best
      next[u][t] = hop
      if (old !== best) {
        out.push(
          frame(
            'Перевычисление',
            `${nameOf(u)}: расстояние до ${nameOf(t)} ${old === n ? '∞' : old} → ${best === n ? '∞' : best}.`,
            ls(),
            3,
            { active: [u], details: details() },
          ),
        )
        for (const v of adj[u]) send(u, v, t, best)
      }
    }
    const drain = () => {
      while (queue.length) {
        const m = queue.shift()!
        if (!adj[m.u].includes(m.v)) continue
        nd[m.v][m.u][m.t] = m.d
        out.push(
          frame(
            'Получено mydist',
            `${nameOf(m.v)} получает от ${nameOf(m.u)} оценку до ${nameOf(m.t)}: ${m.d === n ? '∞' : m.d}.`,
            ls(),
            7,
            { arrow: [m.u, m.v, `${nameOf(m.t)}:${m.d === n ? '∞' : m.d}`] },
          ),
        )
        recalc(m.v, m.t)
      }
    }
    out.push(
      frame('Инициализация', 'Каждый узел знает только расстояние 0 до себя.', ls(), 1, {
        details: details(),
      }),
    )
    for (let u = 0; u < n; u++) for (const v of adj[u]) send(u, v, u, 0)
    drain()
    const [a, b] = g.edges[0]
    const failure = out.length
    adj[a] = adj[a].filter((x) => x !== b)
    adj[b] = adj[b].filter((x) => x !== a)
    out.push(
      frame('Отказ канала', `Канал ${nameOf(a)}–${nameOf(b)} удалён у обоих концов.`, ls(), 10, {
        active: [a, b],
      }),
    )
    for (let t = 0; t < n; t++) {
      recalc(a, t)
      recalc(b, t)
    }
    drain()
    const repair = out.length
    if (g.scenario % 2) {
      adj[a].push(b)
      adj[b].push(a)
      out.push(
        frame(
          'Восстановление',
          `Канал ${nameOf(a)}–${nameOf(b)} восстановлен; оценки нового соседа неизвестны.`,
          ls(),
          13,
          { active: [a, b] },
        ),
      )
      for (let t = 0; t < n; t++) {
        nd[a][b][t] = nd[b][a][t] = n
        send(a, b, t, D[a][t])
        send(b, a, t, D[b][t])
      }
      drain()
    }
    out.push(
      frame('Сходимость', 'Очереди пусты; показаны установившиеся таблицы.', ls(), 4, {
        done: Array.from({ length: n }, (_, i) => i),
        details: details(),
      }),
    )
    for (let i = failure; i < (g.scenario ? repair : out.length); i++) out[i].failure = [a, b]
    return out
  },
}

function treeData(g: Network) {
  const adj = neighbors(g),
    parent = Array(g.n).fill(-1),
    children: number[][] = Array.from({ length: g.n }, () => []),
    order: number[] = []
  parent[0] = 0
  const walk = (u: number) => {
    order.push(u)
    for (const v of adj[u])
      if (parent[v] < 0) {
        parent[v] = u
        children[u].push(v)
        walk(v)
      }
  }
  walk(0)
  const pos = Array(g.n).fill(0),
    end = Array(g.n).fill(0),
    words = Array(g.n).fill('')
  let counter = 0
  const dfs = (u: number) => {
    pos[u] = counter++
    children[u].forEach((v, i) => {
      words[v] = words[u] + String.fromCharCode(97 + i)
      dfs(v)
    })
    end[u] = counter
  }
  dfs(0)
  return { adj, parent, children, pos, end, words }
}
const compact = (prefix: boolean): Algorithm => ({
  lecture: 6,
  title: prefix ? 'Префиксная маршрутизация' : 'Древесная интервальная маршрутизация',
  slides: [40],
  shape: 'tree',
  intro: prefix
    ? 'Вместо номера у каждого узла есть адрес из букв. По нему можно понять, в какой ветви дерева искать получателя.'
    : 'Как одной записью в таблице указать путь сразу к нескольким адресатам?',
  explanation: prefix
    ? [
        'Узел сравнивает метки каналов с началом адреса и выбирает самое длинное совпадение.',
        'Начальную часть адреса называют префиксом. У корня адрес пустой, его обозначают ε. Каждый дочерний узел добавляет к адресу родителя одну букву. Этим новым адресом помечают канал от родителя к ребёнку.',
        'Например, для адреса abc метка ab подходит, а ac — нет. Если ни одна ветвь не подходит, пакет идёт к родителю по каналу с пустой меткой ε. Когда адрес пакета совпадает с адресом узла, пакет доставлен.',
      ]
    : [
        'Номера узлов в каждой ветви идут подряд. Чтобы выбрать ветвь, достаточно знать границы её номеров.',
        'Сначала даём номер корню. Затем целиком нумеруем одну ветвь, прежде чем перейти к следующей. Например, если ветвь получила номера 3, 4 и 5, на ведущем в неё канале пишем [3,6). Правая граница 6 в интервал не входит.',
        'Узел сначала проверяет, не ему ли адресован пакет. Если номер получателя попадает в интервал одной из дочерних ветвей, пакет идёт туда. Если нет, путь лежит через родителя. В дереве между двумя узлами есть только один простой путь.',
      ],
  python: prefix
    ? `def forward(u, address):
    if address == label[u]:
        return "доставлен"
    channel = max((c for c in channels[u] if address.startswith(c.label)), key=lambda c: len(c.label))
    return channel.neighbor`
    : `def forward(u, address):
    if address == label[u]:
        return "доставлен"
    channel = next(c for c in channels[u] if address in c.interval)
    return channel.neighbor`,
  scenarios: ['Последний адресат', 'Адресат в середине'],
  run(g) {
    const { parent, children, pos, end, words } = treeData(g),
      d = destination(g),
      start = source(g, d),
      addr = pos[d],
      out: Frame[] = []
    const lab = prefix ? words.map((x) => x || 'ε') : pos.map((x) => `№${x}`)
    const detail = Array.from({ length: g.n }, (_, u) => {
      const parts = children[u].map((v) =>
        prefix ? `${nameOf(v)}:${words[v]}` : `${nameOf(v)}:[${pos[v]},${end[v]})`,
      )
      if (u !== 0)
        parts.push(prefix ? `${nameOf(parent[u])}:ε` : `${nameOf(parent[u])}:[${end[u] % g.n},${pos[u]})`)
      return `${nameOf(u)}: ${parts.join(', ')}`
    })
    out.push(
      frame(
        'Разметка дерева',
        `Источник ${nameOf(start)}, адресат ${nameOf(d)} (${prefix ? words[d] || 'ε' : addr}).`,
        lab,
        1,
        { active: [start], details: detail },
      ),
    )
    let u = start
    while (u !== d) {
      let v: number
      if (prefix) {
        const candidates = children[u].filter((x) => words[d].startsWith(words[x]))
        v = candidates.length ? candidates.sort((a, b) => words[b].length - words[a].length)[0] : parent[u]
      } else {
        const child = children[u].find((x) => pos[x] <= addr && addr < end[x])
        v = child === undefined ? parent[u] : child
      }
      out.push(
        frame(
          'Выбор канала',
          `${nameOf(u)} отправляет пакет к ${nameOf(v)}: ${prefix ? 'совпадает наиболее длинный префикс' : 'адрес входит в интервал канала'}.`,
          lab,
          5,
          { active: [u, v], arrow: [u, v, prefix ? words[d] || 'ε' : String(addr)], details: detail },
        ),
      )
      u = v
    }
    out.push(frame('Доставка', `Пакет доставлен в ${nameOf(d)}.`, lab, 3, { done: [d], details: detail }))
    return out
  },
})

const algorithms: Algorithm[] = [
  forward,
  floyd,
  tueg(false),
  tueg(true),
  chandy,
  netchange,
  compact(false),
  compact(true),
]
export default algorithms
