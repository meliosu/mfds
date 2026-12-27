import { Algorithm, Frame, neighbors, nameOf } from './types'

const all = (n: number) => Array.from({ length: n }, (_, i) => i)
const minimum = (xs: number[]) => Math.min(...xs)

const treeElection: Algorithm = {
  lecture: 12,
  title: 'Выборы на дереве',
  slides: [28],
  shape: 'tree',
  showIds: true,
  intro: 'Каждый узел знает свой номер. Вместе узлам нужно найти наименьший номер в дереве.',
  explanation: [
    'От листьев к середине дерева идут наименьшие номера из каждой ветви. Побеждает узел с наименьшим номером.',
    'Инициатор рассылает приглашение wakeup. Каждый узел передаёт его соседям. Так о выборах узнают все листья — узлы с одним соседом.',
    'Лист отправляет свой номер соседу. Узел с несколькими соседями ждёт чисел от всех, кроме одного. Он сравнивает их со своим номером и отправляет наименьший оставшемуся соседу.',
    'В конце два соседа обмениваются результатами, выбирают меньшее число и передают его обратно по ветвям. Узел с этим номером становится лидером.',
  ],
  python: `def election_tree(p):
    broadcast('wakeup')
    wait_wakeup_from_all_neighbors()
    value = id[p]
    while count_unreceived_tokens() > 1:
        q, x = receive_token()
        value = min(value, x)
    q = remaining_neighbor()
    send(q, ('tok', value))
    value = min(value, receive_token_from(q))
    for r in neighbors_except(q): send(r, ('tok', value))
    decide(value)`,
  scenarios: ['Инициатор A', 'Инициатор в конце'],
  run: (net) => {
    const { n, ids } = net,
      adj = neighbors(net),
      frames: Frame[] = [],
      root = net.scenario ? n - 1 : 0
    const values = ids.slice(),
      seen = Array(n).fill(false),
      received = Array.from({ length: n }, () => new Set<number>())
    const labels = () => values.map((v, i) => (seen[i] ? `min=${v}` : 'сон'))
    const push = (
      title: string,
      text: string,
      line: number,
      arrow?: [number, number, string],
      done?: number[],
    ) => frames.push({ title, text, labels: labels(), line, arrow, done })
    push('Начало', `Пробуждение начинает ${nameOf(root)}.`, 1)
    const queue = [root]
    seen[root] = true
    for (let k = 0; k < queue.length; k++)
      for (const v of adj[queue[k]])
        if (!seen[v]) {
          seen[v] = true
          queue.push(v)
          push('Пробуждение', `${nameOf(queue[k])} будит ${nameOf(v)}; оба отправляют wakeup соседям.`, 2, [
            queue[k],
            v,
            'wakeup',
          ])
        }
    const sent = Array(n).fill(false),
      pending: [number, number, number][] = []
    const ready = () => {
      for (let u = 0; u < n; u++)
        if (!sent[u] && received[u].size === adj[u].length - 1) {
          const v = adj[u].find((x) => !received[u].has(x))!
          sent[u] = true
          pending.push([u, v, values[u]])
        }
    }
    ready()
    while (pending.length) {
      const [u, v, x] = pending.shift()!
      received[v].add(u)
      values[v] = Math.min(values[v], x)
      push('Токен', `${nameOf(u)} передаёт минимум ${x} узлу ${nameOf(v)}.`, sent[v] ? 10 : 6, [
        u,
        v,
        `tok ${x}`,
      ])
      if (sent[v]) {
        for (const w of adj[v]) if (w !== u) pending.push([v, w, values[v]])
      } else ready()
    }
    push('Лидер', `Минимальный идентификатор ${minimum(ids)} известен всем узлам.`, 12, undefined, all(n))
    return frames
  },
}

function ringElection(filtered: boolean): Algorithm {
  return {
    lecture: 12,
    title: filtered ? 'Чен–Робертс' : 'Ле-Ланн',
    slides: [filtered ? 30 : 29],
    shape: 'ring',
    showIds: true,
    intro: filtered
      ? 'Как выбрать лидера в кольце и не пересылать заведомо проигравшие номера?'
      : 'Как каждому кандидату в кольце узнать номера всех соперников?',
    explanation: filtered
      ? [
          'Кандидат пропускает только номера меньше своего. Полный круг пройдёт самый маленький номер.',
          'Каждый инициатор отправляет свой уникальный номер по кольцу. Все сообщения идут в одном направлении. Узлы, которые не начинали выборы, просто передают их дальше.',
          'Например, кандидат 5 отбрасывает номер 8, а номер 2 пересылает и признаёт своё поражение. Когда к кандидату возвращается его собственный номер, он знает, что ни у одного соперника нет меньшего номера. Этот кандидат становится лидером.',
        ]
      : [
          'Кандидат запоминает чужие номера, пока его собственный номер проходит полный круг.',
          'Кандидаты — узлы, которые начали выборы. Их номера различны. Все сообщения идут в одном направлении. Остальные узлы только пересылают сообщения, даже если собственный номер у них меньше.',
          'Каждый кандидат отправляет свой номер до пересылки чужих. В канале сообщения не обгоняют друг друга. Поэтому к возвращению своего номера кандидат уже видел все остальные. Побеждает кандидат с наименьшим номером.',
        ],
    python: filtered
      ? `def receive(p, token):
    if not initiator[p]: forward(token)
    elif token == id[p]: state[p] = 'leader'
    elif token < id[p]:
        state[p] = 'lost'
        forward(token)`
      : `def receive(p, token):
    if not initiator[p]: forward(token)
    elif token == id[p]:
        state[p] = 'leader' if id[p] == min(seen[p]) else 'lost'
    else:
        seen[p].add(token)
        forward(token)`,
    scenarios: ['Все инициаторы', 'Чередующиеся инициаторы', 'Один инициатор'],
    run: ({ n, ids, scenario }) => {
      const initiators = all(n).filter((i) =>
          scenario === 2 ? i === 0 : scenario === 1 ? i % 2 === 0 : true,
        ),
        state: string[] = all(n).map((i) => (initiators.includes(i) ? 'канд' : 'сон')),
        seen = all(n).map((i) => [ids[i]]),
        frames: Frame[] = []
      const labels = () => state.slice()
      frames.push({
        title: 'Начало',
        text: `Инициаторов: ${initiators.map(nameOf).join(', ')}.`,
        labels: labels(),
        line: 1,
      })
      const q = initiators.map((i) => ({ from: i, token: ids[i] }))
      while (q.length) {
        const { from, token } = q.shift()!,
          p = (from + 1) % n
        let action = 'пересылает',
          line = 2
        if (!initiators.includes(p)) {
          state[p] = 'транзит'
        } else if (token === ids[p]) {
          state[p] = filtered || ids[p] === minimum(seen[p]) ? 'лидер' : 'проиграл'
          action = 'завершает выборы'
          line = 3
          frames.push({
            title: 'Возврат токена',
            text: `${nameOf(p)} получает свой ${token} и ${action}.`,
            labels: labels(),
            arrow: [from, p, `${token}`],
            line,
          })
          continue
        } else if (filtered && token > ids[p]) {
          action = 'отбрасывает'
          line = 4
          frames.push({
            title: 'Подавление',
            text: `${nameOf(p)} ${action} ${token}: его собственный id меньше.`,
            labels: labels(),
            arrow: [from, p, `${token}`],
            line,
          })
          continue
        } else {
          seen[p].push(token)
          if (filtered) state[p] = 'проиграл'
          line = filtered ? 5 : 5
        }
        frames.push({
          title: 'Передача',
          text: `${nameOf(p)} ${action} токен ${token}.`,
          labels: labels(),
          arrow: [from, p, `${token}`],
          line,
        })
        q.push({ from: p, token })
      }
      frames.push({
        title: 'Результат',
        text: `Лидер среди инициаторов: ${minimum(initiators.map((i) => ids[i]))}.`,
        labels: labels(),
        done: initiators,
        line: 3,
      })
      return frames
    },
  }
}

const peterson: Algorithm = {
  lecture: 12,
  title: 'Петерсон / Долев–Клейв–Роде',
  slides: [31],
  shape: 'ring',
  showIds: true,
  intro: 'Кандидаты соревнуются по турам. Пока их несколько, после каждого тура остаётся не больше половины.',
  explanation: [
    'В следующий тур проходят только те номера, которые меньше обоих соседних номеров.',
    'Инициаторы начинают тур с собственными номерами (ci). В сообщении one узел получает номер предыдущего активного узла, в two — номер его предшественника. Пассивные узлы только пересылают сообщения.',
    'Например, в кольце 7 → 2 → 5 узел 5 получает сначала 2, затем 7. Число 2 меньше и 7, и 5. Поэтому в следующем туре узел 5 представляет кандидата 2. Если хотя бы одно сравнение не выполняется, узел становится пассивным.',
    'Два соседних номера не могут быть меньше друг друга. Поэтому за тур выбывает хотя бы половина кандидатов, а наименьший номер всегда сохраняется. Когда остаётся один номер, его рассылают в сообщении small. Лидером становится исходный владелец номера.',
  ],
  python: `while not winner:
    send_one(ci)
    a = receive_one_through_passive_nodes()
    if a == ci: announce(a); break
    send_two(a)
    b = receive_two_through_passive_nodes()
    if a < ci and a < b: ci = a
    else: state = 'passive'
decide_by_original_id(winner)`,
  scenarios: ['Все инициаторы', 'Чередующиеся инициаторы'],
  run: ({ n, ids, scenario }) => {
    let active = all(n).filter((i) => !scenario || i % 2 === 0),
      ci = ids.slice(),
      frames: Frame[] = []
    const labels = () => all(n).map((i) => (active.includes(i) ? `ci=${ci[i]}` : 'пассив'))
    frames.push({
      title: 'Начало',
      text: 'Инициаторы активны; остальные служат ретрансляторами.',
      labels: labels(),
      line: 1,
    })
    let round = 0
    while (active.length > 1) {
      round++
      const next: number[] = [],
        newCi = ci.slice()
      for (let j = 0; j < active.length; j++) {
        const p = active[j],
          prev = active[(j + active.length - 1) % active.length],
          prev2 = active[(j + active.length - 2) % active.length],
          a = ci[prev],
          b = ci[prev2]
        let u = prev
        while (u !== p) {
          const v = (u + 1) % n
          frames.push({
            title: `Тур ${round}: one`,
            text: `Признак ${a} движется к следующему активному процессу.`,
            labels: labels(),
            arrow: [u, v, `one ${a}`],
            line: 2,
          })
          u = v
        }
        u = prev
        while (u !== p) {
          const v = (u + 1) % n
          frames.push({
            title: `Тур ${round}: two`,
            text: `Признак ${b} передаётся через пассивные узлы.`,
            labels: labels(),
            arrow: [u, v, `two ${b}`],
            line: 5,
          })
          u = v
        }
        if (a < ci[p] && a < b) {
          next.push(p)
          newCi[p] = a
        }
        frames.push({
          title: 'Сравнение',
          text: `${nameOf(p)} сравнивает ${ci[p]}, ${a}, ${b}: ${a < ci[p] && a < b ? 'сохраняет ' + a : 'становится пассивным'}.`,
          labels: labels(),
          active: [p],
          line: 7,
        })
      }
      active = next
      ci = newCi
    }
    const winner = ci[active[0]],
      leader = ids.indexOf(winner)
    for (let k = 0; k < n; k++) {
      const u = (active[0] + k) % n,
        v = (u + 1) % n
      frames.push({
        title: 'Оповещение',
        text: `small(${winner}) проходит по кольцу.`,
        labels: labels(),
        arrow: [u, v, `small ${winner}`],
        line: 4,
      })
    }
    frames.push({
      title: 'Лидер',
      text: `Владелец признака ${winner} — ${nameOf(leader)}.`,
      labels: all(n).map((i) => (i === leader ? 'лидер' : 'проиграл')),
      done: all(n),
      line: 9,
    })
    return frames
  },
}

const echo: Algorithm = {
  lecture: 13,
  title: 'Угасание и эхо',
  slides: [38],
  shape: 'graph',
  showIds: true,
  intro: 'Несколько узлов одновременно начинают рассылку. До конца дойдёт только одна волна.',
  explanation: [
    'Как только узел видит волну с меньшим номером, он прекращает прежний обмен и поддерживает новую волну.',
    'Каждый инициатор отправляет соседям свой уникальный номер. Так начинается его волна. Получив первый номер или номер меньше текущего, узел запоминает отправителя как родителя и пересылает номер остальным соседям. Ответы по прежней волне он забывает.',
    'Большие номера узел игнорирует. Сообщение с тем же номером засчитывает как ответ. Когда ответят все соседи, кроме родителя, узел отправляет родителю эхо с этим номером. Если других соседей нет, он отвечает сразу.',
    'Волна с наименьшим номером среди инициаторов дойдёт до всех узлов связной сети. Когда её инициатор получит сообщения от всех соседей, он объявит себя лидером и разошлёт свой номер в сообщении ldr.',
  ],
  python: `def receive_tok(p, q, r):
    if r < caw[p]:
        caw[p], count[p], father[p] = r, 0, q
        send_to_neighbors_except(q, ('tok', r))
    if r == caw[p]:
        count[p] += 1
        if count[p] == degree(p):
            if r == id[p]: broadcast(('ldr', r))
            else: send(father[p], ('tok', r))
def receive_ldr(p, r):
    if first_ldr(p): broadcast(('ldr', r))
    decide(r)`,
  scenarios: ['Все инициаторы', 'Инициаторы A и последний', 'Только A'],
  run: (net) => {
    const { n, ids, scenario } = net,
      adj = neighbors(net),
      init = all(n).filter((i) => scenario === 0 || i === 0 || (scenario === 1 && i === n - 1)),
      caw = Array(n).fill(Infinity),
      count = Array(n).fill(0),
      father = Array(n).fill(-1),
      lrec = Array(n).fill(0),
      winner: (number | null)[] = Array(n).fill(null),
      frames: Frame[] = [],
      q: { u: number; v: number; t: string; r: number }[] = []
    const send = (u: number, v: number, t: string, r: number) => q.push({ u, v, t, r }),
      labels = () =>
        all(n).map((i) =>
          winner[i] !== null ? `win=${winner[i]}` : caw[i] === Infinity ? 'сон' : `волна=${caw[i]}`,
        )
    for (const i of init) {
      caw[i] = ids[i]
      for (const v of adj[i]) send(i, v, 'tok', ids[i])
    }
    frames.push({
      title: 'Старт волн',
      text: `Инициаторы: ${init.map(nameOf).join(', ')}.`,
      labels: labels(),
      line: 1,
    })
    while (q.length) {
      const { u, v, t, r } = q.shift()!
      let text = '',
        line = 1
      if (t === 'ldr') {
        if (lrec[v]++ === 0) {
          winner[v] = r
          for (const w of adj[v]) send(v, w, 'ldr', r)
        }
        text = `${nameOf(v)} получает объявление ${r} (${lrec[v]}/${adj[v].length}).`
        line = 11
      } else if (r < caw[v]) {
        caw[v] = r
        count[v] = 1
        father[v] = u
        for (const w of adj[v]) if (w !== u) send(v, w, 'tok', r)
        text = `${nameOf(v)} переключается на волну ${r}, отец ${nameOf(u)}.`
        line = 2
        if (count[v] === adj[v].length) send(v, u, 'tok', r)
      } else if (r === caw[v]) {
        count[v]++
        text = `${nameOf(v)} учитывает tok(${r}): ${count[v]}/${adj[v].length}.`
        line = 6
        if (count[v] === adj[v].length) {
          if (r === ids[v] && init.includes(v)) {
            for (const w of adj[v]) send(v, w, 'ldr', r)
            text += ' Эхо собрано, начинается объявление.'
            line = 8
          } else {
            send(v, father[v], 'tok', r)
            line = 9
          }
        }
      } else {
        text = `Устаревшая волна ${r} подавлена в ${nameOf(v)}.`
        line = 2
      }
      frames.push({
        title: t === 'tok' ? 'Токен' : 'Объявление',
        text,
        labels: labels(),
        arrow: [u, v, `${t} ${r}`],
        line,
      })
    }
    frames.push({
      title: 'Лидер',
      text: `Завершено: избран ${minimum(init.map((i) => ids[i]))}.`,
      labels: labels(),
      done: all(n),
      line: 12,
    })
    return frames
  },
}

import ghs from './ghs'

const kkm: Algorithm = {
  lecture: 14,
  title: 'Корач–Каттен–Моран (KKM)',
  slides: [25],
  shape: 'graph',
  showIds: true,
  intro: 'Несколько узлов начинают обход сети. Лидером станет тот, чей маркер сумеет завершить обход.',
  explanation: [
    'Когда два маркера одного уровня встречаются, узел встречи начинает новый обход уровнем выше.',
    'Маркер — сообщение с номером инициатора и уровнем обхода. Сначала все обходы имеют уровень 0. Узел запоминает, какой маркер прошёл через него и куда он его отправил. Эта запись — след маркера.',
    'Если новый маркер встречает след другого маркера своего уровня, он сравнивает номера. Например, маркер 8 пойдёт по следу маркера 3, а маркер 3 на следе 8 остановится и будет ждать. Так один маркер может догнать другой. Если по следу уже прошёл преследователь, следующий маркер тоже ждёт.',
    'Если через узел уже прошёл маркер более высокого уровня, узел отбрасывает младший маркер. Для каждого нового обхода нужны два прежних. Соперников становится всё меньше. Побеждает узел, чей маркер обошёл всю сеть и вернулся к нему.',
  ],
  python: `def receive(p, token):
    q, level, mode = token
    if level > lev[p]:
        lev[p], cat[p], wait[p] = level, q, None
        last[p] = trav(p, q, level); send_annex(last[p])
    elif level == lev[p] and wait[p] is not None:
        wait[p] = None; lev[p] += 1; cat[p] = p
        last[p] = trav(p, p, lev[p]); send_annex(last[p])
    elif level == lev[p] and last[p] is None: wait[p] = q
    elif level == lev[p] and mode == 'annex' and q == cat[p]:
        last[p] = trav(p, q, level)
        if last[p] == 'decide': announce(p)
        else: send_annex(last[p])
    elif level == lev[p] and (mode == 'chase' or q > cat[p]):
        send_chase(last[p]); last[p] = None
    elif level == lev[p]: wait[p] = q`,
  scenarios: ['Все инициаторы', 'Инициаторы A и последний', 'Только A'],
  run: (net) => {
    const { n, ids, scenario } = net,
      adj = neighbors(net),
      lev = Array(n).fill(-1),
      cat = Array(n).fill(-1),
      wait = Array(n).fill(-1),
      last = Array(n).fill(-1),
      frames: Frame[] = [],
      q: { u: number; v: number; owner: number; l: number; mode: 'annex' | 'chase' }[] = [],
      routes = new Map<string, number[]>(),
      positions = new Map<string, number>(),
      init = all(n).filter((i) => scenario === 0 || i === 0 || (scenario === 1 && i === n - 1))
    let elected = -1
    const key = (owner: number, l: number) => `${owner}:${l}`
    const makeRoute = (root: number, l: number) => {
      const route = [root],
        seen = new Set([root])
      const dfs = (u: number) => {
        for (const v of adj[u])
          if (!seen.has(v)) {
            seen.add(v)
            route.push(v)
            dfs(v)
            route.push(u)
          }
      }
      dfs(root)
      routes.set(key(root, l), route)
      positions.set(key(root, l), 0)
    }
    const trav = (p: number, owner: number, l: number) => {
      const k = key(owner, l),
        route = routes.get(k)!
      let pos = positions.get(k)!
      if (route[pos] !== p) return -2
      pos++
      positions.set(k, pos)
      return pos >= route.length ? -2 : route[pos]
    }
    const labels = () => all(n).map((i) => (lev[i] < 0 ? 'сон' : `L${lev[i]}${wait[i] >= 0 ? ' жд' : ''}`))
    const send = (u: number, v: number, owner: number, l: number, mode: 'annex' | 'chase') => {
      if (v >= 0) q.push({ u, v, owner, l, mode })
    }
    for (const i of init) {
      lev[i] = 0
      cat[i] = i
      makeRoute(i, 0)
      last[i] = trav(i, i, 0)
      send(i, last[i], i, 0, 'annex')
    }
    frames.push({
      title: 'Начало обходов',
      text: `Инициаторы: ${init.map(nameOf).join(', ')}.`,
      labels: labels(),
      line: 1,
    })
    while (q.length && elected < 0) {
      const { u, v, owner, l, mode } = q.shift()!
      let text = '',
        line = 1
      if (l > lev[v]) {
        lev[v] = l
        cat[v] = owner
        wait[v] = -1
        last[v] = trav(v, owner, l)
        send(v, last[v], owner, l, 'annex')
        text = 'Более высокий уровень захватывает узел.'
        line = 3
      } else if (l < lev[v]) {
        text = 'Устаревший маркер подавлен.'
        line = 3
      } else if (wait[v] >= 0) {
        wait[v] = -1
        lev[v]++
        cat[v] = v
        makeRoute(v, lev[v])
        last[v] = trav(v, v, lev[v])
        send(v, last[v], v, lev[v], 'annex')
        text = `Встреча двух маркеров: новый обход уровня ${lev[v]}.`
        line = 6
      } else if (last[v] === -1) {
        wait[v] = owner
        text = 'Маркер ожидает встречи.'
        line = 9
      } else if (mode === 'annex' && owner === cat[v]) {
        last[v] = trav(v, owner, l)
        if (last[v] === -2) {
          elected = v
          text = 'Обход завершён в инициаторе.'
        } else {
          send(v, last[v], owner, l, 'annex')
          text = 'Захват продолжает обход.'
        }
        line = 10
      } else if (mode === 'chase' || ids[owner] > ids[cat[v]]) {
        send(v, last[v], owner, l, 'chase')
        last[v] = -1
        text = 'Маркер преследует предыдущий обход.'
        line = 14
      } else {
        wait[v] = owner
        text = 'Маркер ожидает преследователя.'
        line = 16
      }
      frames.push({
        title: `Уровень ${l}`,
        text: `${nameOf(u)} → ${nameOf(v)}: ${text}`,
        labels: labels(),
        arrow: [u, v, `${mode === 'annex' ? 'A' : 'C'} ${ids[owner]}/${l}`],
        line,
      })
    }
    if (elected >= 0)
      frames.push({
        title: 'Лидер',
        text: `${nameOf(elected)} завершил обход и объявлен лидером.`,
        labels: labels(),
        done: all(n),
        line: 12,
      })
    else
      frames.push({
        title: 'Остановка расписания',
        text: 'Все маркеры обработаны без решения; данное расписание не завершило обход.',
        labels: labels(),
        line: 1,
      })
    return frames
  },
}

const base: Algorithm = {
  lecture: 15,
  title: 'Базовое распределённое вычисление',
  slides: [20],
  shape: 'graph',
  intro: 'Все узлы перестали работать. Значит ли это, что вычисление закончено?',
  explanation: [
    'Работа закончена, когда все узлы пассивны и в пути нет сообщений, способных их активировать.',
    'Активный узел может выполнять работу и посылать сообщения. Когда его работа закончилась, он становится пассивным и ждёт. Получив новое сообщение с заданием, он снова становится активным.',
    'Узел A отправляет задание и становится пассивным. Пока сообщение в пути, все ждут, но получателю ещё предстоит работа. Мы видим сообщение на схеме, а сам A не может узнать о завершении по своему состоянию.',
  ],
  python: `def send_base(p, q):
    assert state[p] == 'active'
    channel[p, q].append('mes')
def receive_base(p, q):
    channel[q, p].pop(0)
    state[p] = 'active'
def internal(p):
    state[p] = 'passive'`,
  scenarios: ['Сообщение в пути', 'Два сообщения'],
  run: (net) => {
    const { n, scenario } = net,
      adj = neighbors(net),
      active = Array(n).fill(false),
      frames: Frame[] = [],
      q: [number, number][] = []
    active[0] = true
    const labels = () => active.map((x) => (x ? 'активен' : 'пассив'))
    frames.push({ title: 'Начало', text: 'Только A активен; каналы пусты.', labels: labels(), line: 1 })
    const v = adj[0][0]
    q.push([0, v])
    frames.push({
      title: 'Отправка',
      text: `A отправляет базовое сообщение ${nameOf(v)}.`,
      labels: labels(),
      arrow: [0, v, 'mes'],
      line: 3,
    })
    if (scenario) {
      q.push([0, v])
      frames.push({
        title: 'Отправка',
        text: 'В том же канале находится второе сообщение.',
        labels: labels(),
        arrow: [0, v, 'mes'],
        line: 3,
      })
    }
    active[0] = false
    frames.push({
      title: 'Пассивность',
      text: `Все процессы пассивны, но в канале ещё ${q.length} сообщений: завершения нет.`,
      labels: labels(),
      line: 8,
    })
    while (q.length) {
      const [u, w] = q.shift()!
      active[w] = true
      frames.push({
        title: 'Получение',
        text: `${nameOf(w)} активируется; сообщений в пути: ${q.length}.`,
        labels: labels(),
        arrow: [u, w, 'mes'],
        line: 6,
      })
      active[w] = false
      frames.push({
        title: 'Внутреннее событие',
        text: `${nameOf(w)} становится пассивным.`,
        labels: labels(),
        active: [w],
        line: 8,
      })
    }
    frames.push({
      title: 'Завершение',
      text: 'Все пассивны и базовых сообщений в пути нет.',
      labels: labels(),
      done: all(n),
      line: 8,
    })
    return frames
  },
}

const announce: Algorithm = {
  lecture: 15,
  title: 'Оповещение о завершении',
  slides: [21],
  shape: 'graph',
  intro: 'Вычисление уже завершилось. Как сообщить об этом всем узлам и остановить их?',
  explanation: [
    'Узел один раз отправляет stop всем соседям и останавливается, когда получит stop от каждого.',
    'Рассылку запускают узлы, которым уже известно о завершении работы. В коде это вызов announce. Остальные при первом получении stop отправляют команду всем соседям, включая отправителя.',
    'Например, у узла три соседа. После первой команды он сразу оповещает всех троих, но ждёт ещё две команды, прежде чем остановиться. Даже если рассылку начали несколько узлов, по каждому ребру пройдёт ровно одна команда в каждую сторону.',
  ],
  python: `def announce(p):
    if not sent[p]:
        sent[p] = True
        for q in neighbors[p]: send(q, 'stop')
def receive_stop(p):
    received[p] += 1
    announce(p)
    if received[p] == degree[p]: halt(p)`,
  scenarios: ['Инициатор A', 'Инициаторы A и последний'],
  run: (net) => {
    const { n, scenario } = net,
      adj = neighbors(net),
      sent = Array(n).fill(false),
      count = Array(n).fill(0),
      halted = Array(n).fill(false),
      q: [number, number][] = [],
      frames: Frame[] = []
    const labels = () => all(n).map((i) => (halted[i] ? 'halt' : `${count[i]}/${adj[i].length}`)),
      start = (u: number) => {
        if (!sent[u]) {
          sent[u] = true
          for (const v of adj[u]) q.push([u, v])
        }
      }
    start(0)
    if (scenario) start(n - 1)
    frames.push({
      title: 'Вызов Announce',
      text: 'Завершение уже обнаружено; инициаторы рассылают stop.',
      labels: labels(),
      line: 1,
    })
    while (q.length) {
      const [u, v] = q.shift()!
      count[v]++
      start(v)
      if (count[v] === adj[v].length) halted[v] = true
      frames.push({
        title: 'stop',
        text: `${nameOf(v)} получил stop от ${nameOf(u)} (${count[v]}/${adj[v].length})${halted[v] ? ' и остановился' : ''}.`,
        labels: labels(),
        arrow: [u, v, 'stop'],
        done: all(n).filter((i) => halted[i]),
        line: halted[v] ? 8 : 6,
      })
    }
    frames.push({
      title: 'Все остановлены',
      text: 'Каждый процесс получил stop от всех соседей.',
      labels: labels(),
      done: all(n),
      line: 8,
    })
    return frames
  },
}

const algorithms: Algorithm[] = [
  treeElection,
  ringElection(false),
  ringElection(true),
  peterson,
  echo,
  ghs,
  kkm,
  base,
  announce,
]
export default algorithms
