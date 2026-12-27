import { Algorithm, Frame, Network, neighbors, nameOf } from './types'

const ordered = (net: Network) =>
  neighbors(net).map((ns) => ns.slice().sort((a, b) => (net.scenario % 2 ? b - a : a - b)))
const edgesOf = (p: number[]) => p.flatMap((v, i): [number, number][] => (v >= 0 && v !== i ? [[v, i]] : []))

const poll: Algorithm = {
  lecture: 11,
  title: 'Последовательный опрос клики',
  slides: [6],
  shape: 'clique',
  intro: 'Узел A опрашивает соседей по очереди. В клике у него есть прямая связь с каждым участником.',
  explanation: [
    'Инициатор ждёт, пока сосед вернёт маркер, и только потом обращается к следующему.',
    'Если A опрашивает B и C, маркер идёт по пути A → B → A → C → A. Соседи просто возвращают его отправителю.',
    'На каждого из N − 1 соседей приходится две передачи. Когда маркер вернётся от последнего соседа, A будет знать, что в обмене участвовали все.',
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
      ? 'Девять узлов образуют сетку, замкнутую в двух направлениях. Для обхода достаточно считать шаги.'
      : 'Как пройти через все вершины куба, каждый раз меняя только один бит адреса?',
    explanation: torus
      ? [
          'Маркер делает один шаг по одной оси сетки и два по другой. Три таких серии дают полный обход.',
          'Тор 3 × 3 можно представить как сетку, в которой за последним столбцом снова идёт первый, а за последней строкой — первая. В коде два направления движения по сетке обозначены up и right.',
          'На шагах 1, 4 и 7 выбираем up, на остальных — right. При старте из A получается путь A → B → E → H → I → C → F → D → G → A. До возвращения в A ни один узел не повторяется.',
        ]
      : [
          'У соседних вершин адреса отличаются одним битом. Номер шага подсказывает, какой бит поменять.',
          'Сначала меняем левый бит. После k переходов записываем k в двоичном виде и находим крайнюю справа единицу. В адресе текущего узла меняем бит на той же позиции. Например, после двух переходов k = 010 в двоичной записи, поэтому меняем средний бит.',
          'Из A с адресом 000 маркер идёт через 100, 101, 111, 110, 010, 011 и 001. Восьмой шаг возвращает его в 000.',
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
      ? 'Как пройти одну ветвь сети до конца, прежде чем начинать следующую?'
      : 'Как одним маркером посетить все узлы связной сети и вернуться к началу?',
    explanation: dfs
      ? [
          'Если новое ребро ведёт в уже посещённую ветвь, маркер сразу возвращается по этому ребру.',
          'Когда узел впервые получает маркер, он запоминает отправителя как родителя. Отправить маркер каждому соседу можно только один раз. Возврат родителю откладывают до тех пор, пока остаются другие варианты.',
          'Среди разрешённых направлений первым выбирают обратное, если оно ещё свободно. Например, A отправил маркер в B, B — в C, а C — обратно в A по третьему ребру. Если A ещё не отправлял маркер в C, он сразу возвращает его туда. Теперь C может закончить свою ветвь.',
          'Когда маркер вернётся к A и у A не останется неиспользованных направлений, обход закончен. По каждому ребру маркер пройдёт один раз в каждую сторону.',
        ]
      : [
          'Узел отправляет маркер каждому соседу по разу. Первому отправителю он отвечает последним.',
          'Например, B впервые получил маркер от A. Теперь A — родитель B. Пока есть другой сосед, которому B ещё не отправлял маркер, B выбирает его. В конце B отправляет маркер родителю.',
          'У инициатора родителя нет. Когда маркер вернётся к нему и все направления окажутся использованы, обход закончится. Каждое ребро маркер пройдёт дважды — по разу в каждую сторону.',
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
      ? 'Как избежать лишних переходов маркера в уже посещённые узлы?'
      : si
        ? 'Как продолжить поиск в глубину, не дожидаясь подтверждений от соседей?'
        : 'Вместе с маркером передаётся история обхода. Отдельно оповещать соседей о каждом посещении не нужно.',
    explanation: av
      ? [
          'Узел сообщает соседям, что маркер уже побывал у него, и ждёт подтверждений, прежде чем идти дальше.',
          'Сосед, от которого впервые пришёл маркер, становится родителем. Остальным соседям узел отправляет уведомление vis. Получатель отмечает, что к отправителю больше не нужно идти для первого посещения, и отвечает подтверждением ack.',
          'Когда все подтверждения собраны, узел передаёт маркер одному из ещё не посещённых соседей. Если таких нет, он возвращает маркер родителю. В итоге маркер проходит только по рёбрам дерева обхода, но на каждом новом узле приходится ждать ответов.',
        ]
      : si
        ? [
            'Узел сообщает соседям о первом посещении и сразу передаёт маркер дальше, не ожидая ответов.',
            'В этих сценариях уведомления vis приходят вовремя. Узел выбирает непосещённого соседа, а когда таких нет, возвращает маркер тому, от кого впервые его получил.',
            'Если vis задержится, узлу пригодится запись о том, кому он отправил маркер (mrs). Например, B ждёт возврата от C, но получает маркер от D. Узел D ещё не видел уведомления от B. Узел B игнорирует маркер, а D, получив запоздалое vis от B, продолжает поиск так, словно маркер вернулся.',
          ]
        : [
            'Узел добавляет себя в список на маркере и выбирает соседа, которого в списке ещё нет.',
            'Каждый узел знает уникальные номера своих соседей. Если в списке уже есть номера 2 и 5, а соседи имеют номера 2, 5 и 8, маркер отправится к соседу 8.',
            'Если все соседи в списке, узел возвращает маркер тому, от кого впервые его получил. Когда в таком положении оказывается инициатор, обход закончен. В сети из N узлов достаточно 2(N − 1) передач, но список в сообщении может вырасти до N номеров.',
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
  intro: 'Как сложить значения всех узлов, не посчитав ни одно из них дважды?',
  explanation: [
    'Каждый узел прибавляет к своему числу суммы из дочерних ветвей и передаёт итог ближе к корню.',
    'Корень дерева — узел A. В этом примере складываем числа, которыми обозначены узлы. Начинают листья. У них нет дочерних ветвей, поэтому каждый лист отправляет только своё число.',
    'Например, узел со значением 4 получил от двух ветвей суммы 7 и 9. Он отправит родителю 4 + 7 + 9 = 20. У каждой ветви один путь к корню, поэтому каждое число попадёт в итоговую сумму ровно один раз.',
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
