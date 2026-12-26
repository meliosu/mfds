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
    intro:
      'Как исключить циклическое ожидание пакетов? Перенумеруем буферы и разрешим переходы только в сторону больших номеров.',
    explanation: [
      'В каждом узле есть буферы с номерами от 0 до k, где k — наибольшая длина разрешённого маршрута. Новый пакет занимает буфер 0. Пройдя i звеньев, он может ждать только буфер i + 1 у следующего соседа.',
      'В цикле ожидания пришлось бы вернуться к исходному номеру, а он строго растёт. Поэтому тупик невозможен. При маршрутизации по кратчайшим по числу звеньев путям достаточно D + 1 буферов на узел, где D — диаметр сети. Это контроллер hsf из определения 5.10, слайды 19–20.',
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
    intro:
      'Контроллер FC сравнивает два числа — сколько шагов останется пакету и сколько буферов свободно в принимающем узле.',
    explanation: [
      'Чем дальше пакету идти, тем больше свободного места требуется для его приёма. Ближние к цели пакеты проходят даже при высокой загрузке. Конкретный номер буфера роли не играет.',
      'Условие проверяют до приёма, а расстояние измеряют от принимающего узла. При B > k, где B — число буферов на узел, k — максимальная длина пути, контроллер исключает тупики (теорема 5.17, слайды 6–7). В опыте B = k + 1.',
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
    intro:
      'Как узнать, что сообщение получили все узлы? Проследите за рассылкой и обратным ходом подтверждений по дереву.',
    explanation: [
      'PIF требует доставить M каждому процессу и лишь затем уведомить инициатора. Это задача из слайдов 15–17. Здесь показано её решение для дерева с одним источником. Локальный обработчик принимает M один раз.',
      'Каждый лист подтверждает получение сразу. Внутренний узел собирает подтверждения от всех потомков через своих детей. Поэтому уведомление корня причинно зависит от получения сообщения каждым узлом. Каждое ребро передаёт два сообщения, итого 2(n − 1).',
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
