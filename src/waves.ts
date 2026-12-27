import type { Algorithm, Frame } from './types'
import { nameOf, neighbors } from './types'

type Msg = { from: number; to: number; kind: string; a?: number[]; b?: number[] }
const nm = nameOf
const order = (xs: number[], scenario: number) => (scenario % 2 ? [...xs].reverse() : [...xs])
const base = (
  title: string,
  slides: number[],
  intro: string,
  explanation: string[],
  python: string,
  shape: Algorithm['shape'],
  scenarios: string[],
  run: Algorithm['run'],
): Algorithm => ({ lecture: 10, title, slides, intro, explanation, python, shape, scenarios, run })

const ring = base(
  'Кольцевая волна',
  [4],
  'Один узел запускает обход кольца. Когда он сможет сказать, что все остальные уже участвовали?',
  [
    'Маркер движется по кольцу в одну сторону и вернётся к отправителю, только пройдя через все узлы.',
    'Узел A отправляет соседу короткое служебное сообщение — маркер tok. Каждый следующий узел сразу передаёт его дальше. Участникам достаточно знать, кому передавать маркер в выбранном направлении.',
    'Когда A получает свой маркер обратно, обход закончен. В кольце из N узлов каждый отправил по одному сообщению, всего N сообщений.',
  ],
  `def initiator(p):
    send(next[p], "tok")
    receive("tok")
    decide()

def other(p):
    receive("tok")
    send(next[p], "tok")`,
  'ring',
  ['По часовой стрелке', 'В обратную сторону'],
  ({ n, scenario }) => {
    const frames: Frame[] = [],
      seen = new Set<number>([0])
    const labels = () => Array.from({ length: n }, (_, i) => (seen.has(i) ? 'был' : 'ждёт'))
    frames.push({ title: 'Начало', text: 'A запускает маркер.', labels: labels(), active: [0], line: 2 })
    let p = 0
    for (let k = 0; k < n; k++) {
      const q = (p + (scenario % 2 ? -1 : 1) + n) % n
      seen.add(q)
      frames.push({
        title: q === 0 ? 'Маркер вернулся' : 'Передача маркера',
        text: `${nm(p)} → ${nm(q)}: tok${q === 0 ? '; инициатор принимает решение.' : '.'}`,
        labels: labels(),
        active: [q],
        done: q === 0 ? [0] : [],
        arrow: [p, q, 'tok'],
        line: q === 0 ? 4 : 7,
      })
      p = q
    }
    return frames
  },
)

const tree = base(
  'Древесная волна',
  [6],
  'Волну начинают листья дерева. Какие два узла первыми узнают, что в обмене участвовали все?',
  [
    'Когда остаётся один сосед, от которого ещё нет маркера, узел отправляет ему свой маркер.',
    'Первыми действуют листья — узлы с одним соседом. Им ждать некого. Дальше каждый маркер подтверждает участие всех узлов с той стороны дерева, откуда он пришёл.',
    'В конце два соседних узла отправляют маркеры друг другу. Получив встречный маркер, каждый из них знает, что участвовало всё дерево. На этом этапе только они принимают решение.',
    'В сценарии «Оповестить всех» эти два узла отправляют маркеры обратно в свои ветви. Каждый следующий узел тоже получает недостающий маркер и передаёт известие дальше.',
  ],
  `def process(p):
    while count_unreceived(p) > 1:
        q = receive("tok")
        received[p].add(q)
    q = only_unreceived(p)
    send(q, "tok")
    receive_from(q, "tok")
    decide()
    if announce:
        for r in neighbors[p] - {q}:
            send(r, "tok")`,
  'tree',
  ['Два решения', 'Оповестить всех'],
  ({ n, edges, ids, scenario }) => {
    const adj = neighbors({ n, edges, ids, scenario }),
      received = Array.from({ length: n }, () => new Set<number>()),
      sent = Array(n).fill(false),
      decided = Array(n).fill(false),
      target = Array(n).fill(-1),
      queue: Msg[] = [],
      frames: Frame[] = []
    const labels = () =>
      Array.from({ length: n }, (_, i) => (decided[i] ? 'решил' : `${received[i].size}/${adj[i].length}`))
    const push = (title: string, text: string, extra: Partial<Frame> = {}) =>
      frames.push({
        title,
        text,
        labels: labels(),
        done: decided.flatMap((x, i) => (x ? [i] : [])),
        ...extra,
      })
    push('Начало', 'Листья готовы отправить маркеры.', { line: 2 })
    const activate = (p: number) => {
      const missing = adj[p].filter((q) => !received[p].has(q))
      if (!sent[p] && missing.length === 1) {
        sent[p] = true
        target[p] = missing[0]
        queue.push({ from: p, to: missing[0], kind: 'tok' })
        push('Отправка', `${nm(p)} ждёт только ${nm(missing[0])} и отправляет ему tok.`, {
          active: [p],
          arrow: [p, missing[0], 'tok'],
          line: 6,
        })
      }
    }
    for (let p = 0; p < n; p++) activate(p)
    while (queue.length) {
      const m = queue.shift()!,
        p = m.to
      received[p].add(m.from)
      push('Получение', `${nm(p)} получает tok от ${nm(m.from)}.`, {
        active: [p],
        arrow: [m.from, p, 'tok'],
        line: 3,
      })
      if (sent[p] && m.from === target[p] && !decided[p]) {
        decided[p] = true
        push('Решение', `${nm(p)} получил маркер от каждого соседа.`, { active: [p], line: 8 })
        if (scenario % 2)
          for (const q of adj[p]) if (q !== target[p]) queue.push({ from: p, to: q, kind: 'tok' })
      } else activate(p)
    }
    push(
      'Конец',
      scenario % 2
        ? 'Все процессы оповещены и приняли решение.'
        : 'Два процесса приняли решение; остальные ожидают.',
      { line: 8 },
    )
    return frames
  },
)

const echo = base(
  'Алгоритм эха',
  [11],
  'Как одному узлу узнать, что его сообщение дошло до всей сети?',
  [
    'Узел запоминает, кто первым прислал маркер. Ему он ответит, получив сообщения от остальных соседей.',
    'Узел A отправляет служебное сообщение, или маркер tok, всем соседям. Каждый новый участник называет первого отправителя родителем и пересылает маркер всем соседям, кроме родителя. Зелёные линии показывают, кто кого выбрал.',
    'Если других соседей нет, узел сразу отвечает родителю. Этот ответ называют эхом. Если два соседа уже выбрали других родителей, они просто обмениваются встречными маркерами. Каждый такой маркер тоже засчитывается.',
    'Подпись 1/3 означает, что узел получил сообщение от одного из трёх соседей. Когда A получит сообщение от каждого своего соседа, все узлы связной сети уже поучаствуют в обмене. По каждому ребру пройдёт ровно один маркер в каждую сторону.',
  ],
  `def start(p):
    visited[p] = True
    for q in neighbors[p]:
        send(q, "tok")

def receive_token(p, q):
    if not visited[p]:
        visited[p] = True
        father[p] = q  # первый сосед
        for r in neighbors[p] - {q}:
            send(r, "tok")
    received[p].add(q)
    # Все соседи уже ответили?
    if received[p] == neighbors[p]:
        if p == root: decide()
        else: send(father[p], "tok")`,
  'graph',
  ['Обычный порядок', 'Обратный порядок'],
  (net) => {
    const { n, scenario } = net,
      adj = neighbors(net),
      root = 0,
      father = Array(n).fill(-1),
      visited = Array(n).fill(false),
      rec = Array.from({ length: n }, () => new Set<number>()),
      queue: Msg[] = [],
      frames: Frame[] = []
    visited[root] = true
    const labels = () =>
      Array.from({ length: n }, (_, i) => (!visited[i] ? 'ждёт' : `${rec[i].size}/${adj[i].length}`))
    const links = () => father.flatMap((p, i): [number, number][] => (p < 0 ? [] : [[p, i]]))
    const push = (title: string, text: string, extra: Partial<Frame> = {}) =>
      frames.push({
        title,
        text,
        labels: labels(),
        links: links(),
        done: rec.flatMap((r, i) => (r.size === adj[i].length ? [i] : [])),
        details: adj.map(
          (ns, i) =>
            `Родитель: ${father[i] < 0 ? '—' : nm(father[i])}. Осталось дождаться: ${
              ns
                .filter((v) => !rec[i].has(v))
                .map(nm)
                .join(', ') || 'никого'
            }.`,
        ),
        ...extra,
      })
    push(
      'Начало волны',
      `Узел A начинает рассылку. Он отправляет маркер tok всем соседям — ${adj[root].map(nm).join(', ')}.`,
      { active: [root], line: 4 },
    )
    for (const q of order(adj[root], scenario)) queue.push({ from: root, to: q, kind: 'tok' })
    while (queue.length) {
      const { from, to: p } = queue.shift()!
      let first = !visited[p]
      if (first) {
        visited[p] = true
        father[p] = from
        for (const q of order(
          adj[p].filter((q) => q !== from),
          scenario,
        ))
          queue.push({ from: p, to: q, kind: 'tok' })
      }
      rec[p].add(from)
      push(
        first ? 'Первое сообщение' : father[from] === p ? 'Получено эхо' : 'Встречный маркер',
        `${nm(p)} получает tok от ${nm(from)}${first ? ` и выбирает его родителем, рассылая tok остальным соседям` : ''}.`,
        { active: [p], arrow: [from, p, 'tok'], line: first ? 9 : 12 },
      )
      if (rec[p].size === adj[p].length) {
        if (p === root)
          push('Решение', 'A получил сообщения от всех соседей; волна завершена.', {
            active: [p],
            done: [p],
            line: 15,
          })
        else {
          queue.push({ from: p, to: father[p], kind: 'эхо' })
          push('Эхо', `${nm(p)} отправляет tok родителю ${nm(father[p])}.`, {
            active: [p],
            arrow: [p, father[p], 'эхо'],
            line: 16,
          })
        }
      }
    }
    return frames
  },
)

const polling = base(
  'Алгоритм опроса',
  [16],
  'Инициатор напрямую связан с каждым участником. Для опроса всей сети ему не нужны посредники.',
  [
    'Узел A сначала рассылает запросы всем соседям, затем ждёт ответа от каждого.',
    'Каждый сосед отвечает прямо узлу A. Например, если у A четыре соседа и ответили трое, на схеме будет 3/4. Для решения нужен ещё один ответ.',
    'Так можно опросить всю сеть, если каждый узел связан с каждым (клика) или если A находится в центре звезды. В обоих случаях на каждого участника, кроме A, приходится один запрос и один ответ.',
  ],
  `def initiator(p):
    for q in neighbors[p]: send(q, "запрос")
    for q in neighbors[p]: receive_from(q, "ответ")
    decide()

def other(p):
    q = receive("запрос")
    send(q, "ответ")`,
  'clique',
  ['Прямой порядок', 'Обратный порядок'],
  (net) => {
    const { n, scenario } = net,
      adj = neighbors(net),
      frames: Frame[] = [],
      answered = new Set<number>(),
      asked = new Set<number>()
    const labels = () =>
      Array.from({ length: n }, (_, i) =>
        i === 0
          ? `${answered.size}/${n - 1}`
          : answered.has(i)
            ? 'ответил'
            : asked.has(i)
              ? 'запрос'
              : 'ждёт',
      )
    frames.push({ title: 'Начало', text: 'A начинает опрос.', labels: labels(), active: [0], line: 2 })
    for (const q of order(adj[0], scenario)) {
      asked.add(q)
      frames.push({
        title: 'Запрос',
        text: `A отправляет запрос ${nm(q)}.`,
        labels: labels(),
        active: [q],
        arrow: [0, q, 'запрос'],
        line: 2,
      })
    }
    for (const q of order(adj[0], scenario)) {
      answered.add(q)
      frames.push({
        title: 'Ответ',
        text: `${nm(q)} отвечает инициатору.`,
        labels: labels(),
        active: [q, 0],
        arrow: [q, 0, 'ответ'],
        line: 8,
      })
    }
    frames.push({
      title: 'Решение',
      text: 'Получены ответы всех соседей.',
      labels: labels(),
      active: [0],
      done: [0],
      line: 4,
    })
    return frames
  },
)

function phase(clique: boolean): Algorithm {
  return base(
    clique ? 'Фазовый алгоритм для клики' : 'Фазовый алгоритм',
    clique ? [23] : [17, 21],
    clique
      ? 'Все узлы могут убедиться в участии друг друга за один раунд обмена.'
      : 'Сколько раундов обмена нужно, чтобы каждый узел мог учесть участие всей сети?',
    clique
      ? [
          'В клике все узлы связаны напрямую. Каждый отправляет по одному маркеру всем остальным.',
          'Инициаторы начинают рассылку сразу. Остальные рассылают свои маркеры, когда впервые получают чужой. Повторно рассылку никто не запускает.',
          'Узлу достаточно считать полученные сообщения. Если в сети N узлов, после N − 1 сообщений он точно получил по одному от каждого соседа и может принять решение.',
        ]
      : [
          'За один раунд узел узнаёт об участии соседей, за два — и об участии узлов в двух шагах от него.',
          'Раунд называют фазой. Инициаторы сразу отправляют каждому соседу по маркеру. Остальные запускают первую рассылку при получении первого маркера.',
          'Чтобы закончить фазу с номером i, узел должен получить от каждого соседа в сумме хотя бы i маркеров. Подпись 2 / 1 означает, что узел отправил каждому по два маркера, но от кого-то получил пока один.',
          'Диаметр D — наибольшее число шагов на кратчайшем пути между двумя узлами. За D фаз сообщение успевает повлиять даже на самый далёкий узел. Поэтому после D фаз можно принять решение. Вместо точного диаметра все узлы могут взять одну и ту же верхнюю оценку.',
        ],
    clique
      ? `def initiate(p):
    broadcast(p, "tok")
    sent[p] = True

def receive_token(p, q):
    count[p] += 1
    if not sent[p]:
        broadcast(p, "tok")
        sent[p] = True
    if count[p] == N - 1:
        decide()`
      : `def initiate(p):
    broadcast(p, "tok")
    sent[p] = 1

def receive_token(p, q):
    received[p][q] += 1
    if min(received[p].values()) >= sent[p] and sent[p] < D:
        broadcast(p, "tok")
        sent[p] += 1
    if min(received[p].values()) == D:
        decide()`,
    clique ? 'clique' : 'graph',
    ['Один инициатор', 'Два инициатора'],
    (net) => {
      const { n, scenario } = net,
        adj = neighbors(net),
        rec = Array.from({ length: n }, () => Array(n).fill(0)),
        sent = Array(n).fill(0),
        done = Array(n).fill(false),
        queue: Msg[] = [],
        frames: Frame[] = []
      let D = 1
      if (!clique) {
        D = 0
        for (let s = 0; s < n; s++) {
          const dist = Array(n).fill(-1),
            bfs = [s]
          dist[s] = 0
          for (let k = 0; k < bfs.length; k++)
            for (const q of adj[bfs[k]])
              if (dist[q] < 0) {
                dist[q] = dist[bfs[k]] + 1
                bfs.push(q)
              }
          D = Math.max(D, ...dist)
        }
      }
      const min = (p: number) => Math.min(...adj[p].map((q) => rec[p][q]))
      const count = (p: number) => rec[p].reduce((a, b) => a + b, 0)
      const labels = () =>
        Array.from({ length: n }, (_, i) =>
          done[i] ? 'решил' : clique ? `${count(i)}/${n - 1}` : `${sent[i]} / ${min(i)}`,
        )
      const details = () =>
        Array.from(
          { length: n },
          (_, p) =>
            `${nm(p)}: отправлено каждому ${sent[p]}, получено ${adj[p].map((q) => `${nm(q)}=${rec[p][q]}`).join(', ')}`,
        )
      const push = (title: string, text: string, extra: Partial<Frame> = {}) =>
        frames.push({
          title,
          text,
          labels: labels(),
          details: details(),
          done: done.flatMap((x, i) => (x ? [i] : [])),
          ...extra,
        })
      const broadcast = (p: number) => {
        sent[p]++
        for (const q of adj[p]) queue.push({ from: p, to: q, kind: `${sent[p]}` })
        push('Рассылка', `${nm(p)} отправляет фазу ${sent[p]} каждому соседу.`, { active: [p], line: 8 })
      }
      push(
        'Начало',
        clique
          ? 'Считаем, сколько соседей уже прислали маркер.'
          : `Диаметр D=${D}; подпись: отправленные фазы / минимум полученных.`,
        { line: 1 },
      )
      broadcast(0)
      if (scenario % 2 && n > 1) broadcast(n - 1)
      while (queue.length) {
        const m = queue.shift()!,
          p = m.to
        rec[p][m.from]++
        push('Получение', `${nm(p)} получает маркер от ${nm(m.from)}.`, {
          active: [p],
          arrow: [m.from, p, `ф${m.kind}`],
          line: 6,
        })
        if ((clique || min(p) >= sent[p]) && sent[p] < D) broadcast(p)
        if (!done[p] && (clique ? count(p) === n - 1 : min(p) === D)) {
          done[p] = true
          push('Решение', `${nm(p)} получил ${D} сообщений от каждого соседа.`, { active: [p], line: 11 })
        }
      }
      push('Конец', 'Все процессы приняли решение.', { line: 11 })
      return frames
    },
  )
}

const finn = base(
  'Алгоритм Финна',
  [24],
  'Как понять, что в обмене участвовала вся сеть, если её размер заранее неизвестен?',
  [
    'Узел проверяет, все ли известные ему участники уже получили сообщения от каждого из своих соседей.',
    'Каждый узел ведёт два списка. В Inc входят номера известных участников, в NInc — номера тех, кто уже получил сообщения от всех соседей. Сначала в Inc только собственный номер узла, а NInc пуст. Инициаторы рассылают оба списка.',
    'Узел добавляет полученные номера в свои списки. Когда он получит сообщение от каждого соседа, он внесёт себя в NInc. После любого изменения узел рассылает оба списка.',
    'Если списки совпали, обмен охватил всю связную сеть. Иначе у кого-то из известных участников был бы неизвестный сосед. Но тогда этот участник ещё не мог бы подтвердить, что получил сообщения от всех соседей.',
  ],
  `def initiate(p):
    broadcast(p, Inc[p], NInc[p])

def receive_sets(p, q, inc, ninc):
    old = (Inc[p].copy(), NInc[p].copy())
    Inc[p] |= inc
    NInc[p] |= ninc
    received[p].add(q)
    if received[p] == neighbors[p]: NInc[p].add(p)
    if old != (Inc[p], NInc[p]):
        broadcast(p, Inc[p], NInc[p])
    if Inc[p] == NInc[p]: decide()`,
  'graph',
  ['Один инициатор', 'Два инициатора'],
  (net) => {
    const { n, ids, scenario } = net,
      adj = neighbors(net),
      inc = Array.from({ length: n }, (_, i) => new Set([i])),
      ni = Array.from({ length: n }, () => new Set<number>()),
      rec = Array.from({ length: n }, () => new Set<number>()),
      done = Array(n).fill(false),
      queue: Msg[] = [],
      frames: Frame[] = []
    const show = (s: Set<number>) =>
      `{${[...s]
        .sort((a, b) => a - b)
        .map((i) => ids[i])
        .join(',')}}`
    const labels = () =>
      Array.from({ length: n }, (_, i) => (done[i] ? 'решил' : `${inc[i].size}/${ni[i].size}`))
    const details = () =>
      Array.from(
        { length: n },
        (_, i) =>
          `${nm(i)}: Inc=${show(inc[i])}; NInc=${show(ni[i])}; получено от ${[...rec[i]].map(nm).join(', ') || '—'}`,
      )
    const push = (title: string, text: string, extra: Partial<Frame> = {}) =>
      frames.push({
        title,
        text,
        labels: labels(),
        details: details(),
        done: done.flatMap((x, i) => (x ? [i] : [])),
        ...extra,
      })
    const send = (p: number) => {
      for (const q of adj[p]) queue.push({ from: p, to: q, kind: 'sets', a: [...inc[p]], b: [...ni[p]] })
      push('Рассылка', `${nm(p)} отправляет соседям снимок Inc=${show(inc[p])}, NInc=${show(ni[p])}.`, {
        active: [p],
        line: 11,
      })
    }
    push('Начало', 'Подпись показывает размеры Inc / NInc.', { line: 1 })
    send(0)
    if (scenario % 2 && n > 1) send(n - 1)
    while (queue.length) {
      const m = queue.shift()!,
        p = m.to
      if (done[p]) continue
      const before = inc[p].size + ni[p].size
      for (const x of m.a!) inc[p].add(x)
      for (const x of m.b!) ni[p].add(x)
      rec[p].add(m.from)
      if (rec[p].size === adj[p].length) ni[p].add(p)
      push('Получение', `${nm(p)} объединяет множества из сообщения ${nm(m.from)}.`, {
        active: [p],
        arrow: [m.from, p, 'sets'],
        line: 8,
      })
      if (before !== inc[p].size + ni[p].size) send(p)
      if (inc[p].size === ni[p].size && [...inc[p]].every((x) => ni[p].has(x))) {
        done[p] = true
        push('Решение', `${nm(p)}: Inc = NInc = ${show(inc[p])}.`, { active: [p], line: 12 })
      }
    }
    push('Конец', 'Множества сравнялись; процессы приняли решение.', { line: 12 })
    return frames
  },
)
finn.showIds = true

const algorithms: Algorithm[] = [ring, tree, echo, polling, phase(false), phase(true), finn]
export default algorithms
