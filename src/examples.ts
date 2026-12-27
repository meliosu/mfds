import { nameOf, neighbors, type Algorithm, type Frame, type Network } from './types'

function packet({ n, scenario }: Network, fc: boolean) {
  const frames: Frame[] = []
  const labels = Array(n).fill('·')
  const k = n - 1
  const buffer = (i: number) => (fc ? 'ост. ' + (k - i) : 'b[' + i + ']')
  labels[0] = buffer(0)
  const dest = nameOf(k)
  frames.push({
    title: 'Отправка из A',
    text: `Пакету нужно пройти ${k} зв. до ${dest}. Каждый узел выделил ${n} буферов.`,
    labels: [...labels],
    active: [0],
    line: 1,
  })
  for (let i = 1; i < n; i++) {
    const u = nameOf(i),
      s = k - i
    if (i === 1 && scenario) {
      labels[i] = fc ? 'f=' + s : 'b[1] занят'
      frames.push({
        title: `Узел ${u} просит подождать`,
        text: fc
          ? `Здесь осталось бы пройти ${s} зв. Свободно столько же буферов. Строгое неравенство не выполнено, пакет остаётся в A.`
          : 'Другой пакет занял буфер с индексом 1. Даже если соседние буферы свободны, положить туда пакет нельзя.',
        labels: [...labels],
        active: [0, 1],
        line: 4,
      })
      labels[i] = fc ? 'f=' + (s + 1) : '·'
      frames.push({
        title: 'Освободился буфер',
        text: `В ${u} поглощён один из фоновых пакетов. Проверим условие ещё раз.`,
        labels: [...labels],
        active: [1],
        line: 4,
      })
    }
    labels[i - 1] = '·'
    labels[i] = buffer(i)
    frames.push({
      title: `Переход из ${nameOf(i - 1)} в ${u}`,
      text: fc
        ? `После перехода останется ${s} зв. Проверка пройдена, ${s} < ${scenario && i === 1 ? s + 1 : n}. Узел принимает пакет в любой свободный буфер.`
        : `Пакет сделал шаг № ${i} и занял буфер b[${i}] в ${u}. Буфер b[${i - 1}] в предыдущем узле теперь свободен.`,
      labels: [...labels],
      active: [i],
      arrow: [i - 1, i, 'p'],
      line: 5,
    })
  }
  frames.push({
    title: 'Пакет доставлен',
    text: `Узел ${dest} поглощает пакет и освобождает его буфер.`,
    labels: Array(n).fill('·'),
    done: [k],
    line: 6,
  })
  return frames
}

const examples: Algorithm[] = [
  {
    lecture: 7,
    title: 'Схема пройденных шагов',
    slides: [],
    shape: 'line',
    intro: 'Как распределить места для пакетов, чтобы они не ждали друг друга по кругу?',
    explanation: [
      'Пакет начинает в буфере 0. С каждым переходом номер нужного буфера растёт на единицу.',
      'Буфер — место для одного пакета в памяти узла. В начале пакет занимает в A буфер 0. Для первого перехода ему нужен буфер 1 в B. Если этот буфер занят, пакет ждёт в A, даже когда в B есть другие свободные места.',
      'В цепочке ожидания номера буферов строго растут. Вернуться к исходному номеру и замкнуть круг невозможно. Если самый длинный маршрут содержит k переходов, каждому узлу достаточно k + 1 буферов с номерами от 0 до k.',
    ],
    python: `put(packet, route[0], 0)
for i, node in enumerate(route[1:], start=1):
    # Нельзя подменить нужный буфер любым свободным
    wait_until(free(node, i))
    move(packet, node, i)
consume(packet)`,
    scenarios: ['Свободный путь', 'Занятый буфер'],
    run: (net) => packet(net, false),
  },
  {
    lecture: 8,
    title: 'Прямой отсчёт',
    slides: [],
    shape: 'line',
    intro: 'Когда узлу стоит принять пакет, а когда лучше оставить место для других?',
    explanation: [
      'Узел принимает пакет, если свободных буферов больше, чем шагов от этого узла до цели.',
      'Каждый буфер вмещает один пакет. До приёма узел считает свободные буферы. Допустим, их два. Если после перехода до цели останется один шаг, пакет можно принять. Если останется два шага, придётся ждать ещё одного свободного места.',
      'Так пакеты, которым осталось недалеко, могут двигаться даже при высокой загрузке. Подойдёт любой свободный буфер. Это правило исключает тупики, если у каждого узла больше буферов, чем переходов в самом длинном разрешённом маршруте.',
    ],
    python: `admit_if_allowed(packet, route[0])
for i, node in enumerate(route[1:], start=1):
    remaining = len(route) - 1 - i
    wait_until(remaining < free_count(node))
    move_to_any_free_buffer(packet, node)
consume(packet)`,
    scenarios: ['Свободный путь', 'Нехватка буферов'],
    run: (net) => packet(net, true),
  },
  {
    lecture: 9,
    title: 'Распространение с обратной связью',
    slides: [],
    shape: 'tree',
    intro: 'Как отправителю узнать, что его сообщение дошло до всех узлов дерева?',
    explanation: [
      'Узел ждёт ответов от всех, кому переслал сообщение. Его ответ подтверждает доставку всей ветви.',
      'Отправитель рассылает сообщение M соседям. Каждый получатель передаёт его дальше всем соседям, кроме того, от кого пришло M. Если пересылать некому, узел сразу отправляет подтверждение (ACK) обратно.',
      'Поэтому одного ответа от соседа достаточно, чтобы узнать о доставке во всей его ветви. Когда ответят все соседи отправителя, сообщение уже получит вся сеть. По каждому ребру проходят два сообщения — данные и подтверждение.',
    ],
    python: `def receive(message, parent=None):
    accept(message)
    children = neighbors - {parent}
    for child in children:
        send(child, message)
    wait_for_all(children, ACK)
    if parent is None:
        notify()
    else:
        send(parent, ACK)`,
    scenarios: ['Источник A', 'Источник в конце списка'],
    run(net) {
      const root = net.scenario ? net.n - 1 : 0,
        adj = neighbors(net),
        labels = adj.map(() => '·')
      const queue = [root],
        parent: number[] = [],
        done: number[] = [],
        frames: Frame[] = []
      labels[root] = 'M'
      frames.push({
        title: 'Начало рассылки',
        text: `Источник ${nameOf(root)} принимает M и начинает волну.`,
        active: [root],
        labels: [...labels],
        line: 2,
      })
      for (const u of queue)
        for (const v of adj[u])
          if (v !== parent[u]) {
            parent[v] = u
            queue.push(v)
            labels[v] = 'M'
            frames.push({
              title: `${nameOf(v)} получает M`,
              text: `Запоминаем отправителя ${nameOf(u)}. Именно ему нужно будет вернуть подтверждение.`,
              active: [v],
              labels: [...labels],
              arrow: [u, v, 'M'],
              line: 5,
            })
          }
      for (const u of queue.reverse()) {
        done.push(u)
        const p = parent[u]
        labels[u] = u === root ? 'notify' : 'ACK'
        frames.push({
          title: u === root ? 'Рассылка подтверждена' : `${nameOf(u)} отвечает ${nameOf(p)}`,
          text:
            u === root
              ? 'Подтверждения получены от всех ветвей. Источник знает, что сообщение доставлено каждому.'
              : adj[u].length === 1
                ? 'Лист получил сообщение. Ему не нужно ждать ответов.'
                : 'Все дочерние ветви уже ответили. Подтверждаем получение за всё поддерево.',
          labels: [...labels],
          active: [u],
          done: [...done],
          arrow: u === root ? undefined : [u, p, 'ACK'],
          line: u === root ? 8 : 10,
        })
      }
      return frames
    },
  },
]
export default examples
