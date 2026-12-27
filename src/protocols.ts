import { Algorithm, Frame, Network, nameOf, neighbors } from './types'

const pairLabels = (a: string, b: string) => [a, b]

const dialogs: Algorithm = {
  lecture: 1,
  title: 'Ненадёжный канал: диалоги и их ошибки',
  slides: [35, 36, 37, 38, 39, 40, 41, 42],
  intro: 'Как понять, дошли ли данные, если ответ получателя тоже может потеряться?',
  explanation: [
    'Если A не получил ответа, он не знает, что пропало — данные по пути к B или ответ от B.',
    'Если A не ждёт ответа, потеря останется незамеченной. Если B отправляет подтверждение (ack), A может повторить отправку, когда ответ задержится. Тогда B рискует выдать данные дважды, а A — принять поздний ответ за подтверждение следующей отправки.',
    'В диалоге из трёх сообщений B ждёт команды закрытия (close), прежде чем передать данные приложению. Если команда пропала, B повторяет ack и по ответу nocon узнаёт, что A уже закрыл сеанс.',
    'В варианте с четырьмя сообщениями A и B сначала согласуют номера сеанса. Если последнее подтверждение потеряется, A всё равно не узнает, успел ли B передать данные приложению.',
  ],
  python: `def send(message):
    network.send(message)
def receive_data(m):
    deliver(m)
    send("ack")
def timeout(m):
    send(("data", m))
def receive_ack():
    notify_sender()
def handshake(m, x, y):
    send(("data", m, x))
    send(("open", x, y))
    send(("agree", x, y))
    deliver(m)
    send(("ack", x, y))

def three_messages(m, x):
    send(("data", m, x))
    y = new_session()
    send(("ack", x, y))
    notify_sender()
    send(("close", x, y))
    if repeated_ack(x, y):
        send(("nocon", x, y))
    if received_close_or_nocon(x, y):
        deliver(m)  # отложенная доставка`,
  shape: 'pair',
  scenarios: [
    'Одно сообщение: потеря',
    'Два сообщения: дубликат',
    'Два сообщения: старое подтверждение',
    'Три сообщения: потеря close',
    'Три сообщения: задержанный data',
    'Четыре сообщения: потерянный ack',
  ],
  run: ({ scenario }: Network): Frame[] => {
    const frames: Frame[] = []
    let delivered = 0,
      notified = 0
    const add = (title: string, text: string, line: number, arrow?: [number, number, string]) =>
      frames.push({
        title,
        text,
        line,
        arrow,
        labels: pairLabels(`увед=${notified}`, `дост=${delivered}`),
        active: arrow ? [arrow[0], arrow[1]] : [],
        details: [`Уведомлений отправителя: ${notified}`, `Доставок получателю: ${delivered}`],
      })
    add('Начало', 'A хочет передать слово m процессу B.', 1)
    if (scenario === 0) {
      add('Потеря data', 'A отправляет data и закрывает диалог; пакет потерян.', 2, [0, 1, 'data ×'])
      add('Конец', 'B не получил слово; у A нет подтверждения.', 2)
    } else if (scenario === 1) {
      delivered++
      add('Доставка', 'B доставляет m и посылает ack, затем закрывает сеанс.', 4, [0, 1, 'data'])
      add('Потеря ack', 'Подтверждение потеряно.', 5, [1, 0, 'ack ×'])
      add('Таймаут', 'A повторяет data: он не знает, что m уже доставлено.', 7, [0, 1, 'data'])
      delivered++
      add('Дубликат', 'B открыл новый сеанс и доставил m повторно.', 4)
      notified++
      add('Подтверждение', 'A получил ack и уведомил приложение.', 9, [1, 0, 'ack'])
    } else if (scenario === 2) {
      delivered++
      add('Первая доставка', 'B доставил m₁ и отправил ack, который задержался.', 4, [0, 1, 'm₁'])
      add('Повтор', 'После таймаута A повторяет m₁.', 7, [0, 1, 'm₁'])
      delivered++
      add('Дубликат', 'B снова доставил m₁ и отправил второе ack.', 4)
      notified++
      add('Новое ack', 'Второе подтверждение завершает первый сеанс.', 9, [1, 0, 'ack'])
      add('Потеря m₂', 'A отправляет m₂, но data потеряно.', 2, [0, 1, 'm₂ ×'])
      notified++
      add('Устаревший ack', 'Задержавшееся первое ack ошибочно подтверждает m₂.', 9, [1, 0, 'старый ack'])
    } else if (scenario === 3) {
      add('Приём и ack', 'B сохраняет m до закрытия сеанса и посылает ack.', 20, [0, 1, 'data'])
      notified++
      add('Подтверждение', 'A получил ack, уведомил приложение и отправил close.', 21, [1, 0, 'ack'])
      add('Потеря close', 'Сообщение close потеряно; B повторяет ack.', 22, [0, 1, 'close ×'])
      add('Повтор ack', 'A уже закрыл сеанс и отвечает nocon.', 24, [1, 0, 'ack'])
      delivered++
      add('Закрытие B', 'Получив nocon, B доставляет m и закрывает сеанс.', 26, [0, 1, 'nocon'])
    } else if (scenario === 4) {
      add('Повтор data', 'Первая копия задержана; A посылает вторую с тем же x.', 18, [0, 1, 'data x'])
      add('Открыт сеанс y₁', 'B принимает вторую копию, сохраняя m до закрытия.', 20, [0, 1, 'data x'])
      notified++
      add('Ack и close', 'A принимает ack(x,y₁), уведомляет приложение и закрывается.', 22, [1, 0, 'ack y₁'])
      delivered++
      add('Первая доставка', 'B получает close(x,y₁), доставляет m и закрывается.', 26, [0, 1, 'close y₁'])
      add('Старая копия', 'Задержанная data открывает у B новый сеанс y₂.', 20, [0, 1, 'data x'])
      add('Новый ack', 'B отвечает ack(x,y₂); A отвечает nocon.', 24, [1, 0, 'ack y₂'])
      delivered++
      add('Вторая доставка', 'B получает nocon(x,y₂) и повторно доставляет m.', 26, [0, 1, 'nocon'])
    } else {
      add('Открытие', 'A отправляет data с идентификатором x.', 11, [0, 1, 'data x'])
      add('Предложение', 'B отвечает open с идентификатором y.', 12, [1, 0, 'open'])
      add('Согласие', 'A подтверждает пару идентификаторов.', 13, [0, 1, 'agree'])
      delivered++
      add('Доставка', 'B доставляет m и отправляет ack; ack потерян.', 14, [1, 0, 'ack ×'])
      add('Неопределённость', 'На повтор agree закрытый B отвечает nocon: A не знает, доставлено ли m.', 13, [
        0,
        1,
        'agree',
      ])
      add(
        'Выбор',
        'Новый сеанс может продублировать m; уведомление без повтора может скрыть потерю при другом исполнении.',
        9,
        [1, 0, 'nocon'],
      )
    }
    return frames
  },
}

const clocks: Algorithm = {
  lecture: 2,
  title: 'Логические часы Лампорта',
  slides: [28],
  shape: 'graph',
  showIds: true,
  intro: 'У процессов нет общих часов. Как сохранить порядок событий, связанных передачей сообщений?',
  explanation: [
    'Каждое событие получает номер. Номер приёма всегда больше номера отправки.',
    'Счётчик начинается с нуля. Перед локальным действием или отправкой процесс прибавляет единицу. При отправке он вкладывает новое значение в сообщение.',
    'Если у получателя на счётчике 5, а в сообщении стоит 8, приём получит номер 9. Если пришло 2, получится 6. В обоих случаях берём большее из двух чисел и прибавляем единицу.',
    'Счётчики могут различаться даже у процессов, которые никогда не общались. Поэтому по одним номерам нельзя заключить, что одно событие повлияло на другое.',
  ],
  python: `def internal(p):
    clock[p] += 1

def send(p, q):
    clock[p] += 1
    channel.append((p, q, clock[p]))

def receive(p, q, timestamp):
    clock[q] = max(clock[q], timestamp) + 1  # приём позже отправки`,
  scenarios: ['Распространение по сети', 'Независимые события'],
  run: (net: Network): Frame[] => {
    const { n, scenario } = net,
      adj = neighbors(net),
      c = Array(n).fill(0),
      seen = Array(n).fill(false),
      frames: Frame[] = []
    const add = (
      title: string,
      text: string,
      line: number,
      active: number[],
      arrow?: [number, number, string],
    ) =>
      frames.push({
        title,
        text,
        line,
        active,
        arrow,
        labels: c.map((x) => `θ=${x}`),
        done: seen.flatMap((v, i) => (v ? [i] : [])),
      })
    add('Начало', 'Все часы равны нулю.', 1, [])
    if (scenario === 1 && n > 1) {
      c[0]++
      add('Внутреннее событие', `${nameOf(0)} увеличивает свои часы.`, 2, [0])
      c[1]++
      add('Независимое событие', `${nameOf(1)} тоже получает метку 1: события не связаны сообщением.`, 2, [1])
    }
    seen[0] = true
    const queue = [0]
    while (queue.length) {
      const p = queue.shift()!
      for (const q of adj[p])
        if (!seen[q]) {
          seen[q] = true
          queue.push(q)
          c[p]++
          const stamp = c[p]
          add(
            'Отправка',
            `${nameOf(p)} отправляет ${nameOf(q)} сообщение с меткой ${stamp}.`,
            6,
            [p],
            [p, q, `${stamp}`],
          )
          c[q] = Math.max(c[q], stamp) + 1
          add(
            'Приём',
            `${nameOf(q)} вычисляет max(локальные часы, ${stamp}) + 1 = ${c[q]}.`,
            9,
            [q],
            [p, q, `${stamp}`],
          )
        }
    }
    add('Завершено', 'Каждая отправка имеет меньшую метку, чем соответствующий приём.', 9, [])
    return frames
  },
}

const windowProtocol: Algorithm = {
  lecture: 3,
  title: 'Симметричный протокол раздвижного окна',
  slides: [8],
  shape: 'pair',
  intro: 'Два узла одновременно передают данные друг другу. Можно ли обойтись без отдельных подтверждений?',
  explanation: [
    'По номеру встречного пакета видно, какие данные сосед уже получил.',
    'Обе стороны нумеруют порции данных (слова) с нуля. На схеме s — первый пропущенный или ещё не полученный номер, a — первый номер своего слова без подтверждения.',
    'В этом примере разрешено отправлять слова с номерами от a до s + 1 включительно. Это окно передачи. Сначала a = s = 0, поэтому можно послать только слова 0 и 1.',
    'Если B прислал пакет 3, у него уже было s ≥ 2. Значит, он получил от A слова 0 и 1. Теперь A может сдвинуть a как минимум до 2. Если пакет потерялся, его можно отправить снова. Получатель узнает повтор по номеру и не запишет слово дважды.',
  ],
  python: `def send(p, i):
    assert a[p] <= i < s[p] + window[p]
    channel.append((p, 1-p, i, input_word(p, i)))

def receive(p, i, word):
    if i not in output[p]:
        output[p][i] = word
        a[p] = max(a[p], i - window[1-p] + 1)
        while s[p] in output[p]:
            s[p] += 1
    # иначе повторный пакет игнорируется

def loss(packet):
    channel.remove(packet)`,
  scenarios: ['Без потерь', 'Потеря и повтор'],
  run: ({ scenario }: Network): Frame[] => {
    const s = [0, 0],
      a = [0, 0],
      out = [new Set<number>(), new Set<number>()],
      frames: Frame[] = []
    const add = (title: string, text: string, line: number, arrow?: [number, number, string]) =>
      frames.push({
        title,
        text,
        line,
        arrow,
        active: arrow ? [arrow[0], arrow[1]] : [],
        labels: [0, 1].map((p) => `s${s[p]} a${a[p]}`),
        details: [0, 1].map(
          (p) =>
            `Получены: ${[...out[p]].sort((x, y) => x - y).join(', ') || 'нет'}; окно отправки [${a[p]}, ${s[p] + 2})`,
        ),
      })
    add('Начало', 'Оба процесса готовы к передаче; ширина опережения равна 2.', 1)
    const send = (p: number, i: number, lose = false) => {
      const q = 1 - p
      if (!(a[p] <= i && i < s[p] + 2)) throw new Error('Недопустимый пакет')
      add('Отправка', `${nameOf(p)} отправляет слово ${i}; ${a[p]} ≤ ${i} < ${s[p] + 2}.`, 3, [
        p,
        q,
        `pack ${i}`,
      ])
      if (lose) {
        add('Потеря', 'Пакет удалён каналом до приёма.', 14, [p, q, `pack ${i} ×`])
        return
      }
      if (!out[q].has(i)) {
        out[q].add(i)
        a[q] = Math.max(a[q], i - 2 + 1)
        while (out[q].has(s[q])) s[q]++
        add('Приём', `${nameOf(q)} сохраняет слово ${i} и обновляет s и a.`, 9, [p, q, `pack ${i}`])
      } else
        add('Повтор', `${nameOf(q)} уже сохранил слово ${i}, поэтому игнорирует повтор.`, 11, [
          p,
          q,
          `pack ${i}`,
        ])
    }
    if (scenario === 1) {
      send(0, 0, true)
      send(0, 0)
      send(0, 0)
    } else send(0, 0)
    send(1, 0)
    send(0, 1)
    send(1, 1)
    send(0, 2)
    send(1, 2)
    send(0, 3)
    send(1, 3)
    send(0, 4)
    send(1, 4)
    send(0, 5)
    send(1, 5)
    add(
      'Конец фрагмента',
      'Первые четыре слова каждого направления подтверждены; источники и протокол могут продолжаться.',
      11,
    )
    return frames
  },
}

const timedProtocol: Algorithm = {
  lecture: 3,
  title: 'Протокол с таймерами Флетчера — Ватсона',
  slides: [25, 26, 27, 28],
  shape: 'pair',
  intro: 'Получателю нужно выдать данные по порядку, даже если пакеты пришли дважды или поменялись местами.',
  explanation: [
    'Получатель принимает данные по порядку и каждый раз сообщает, какой номер ждёт дальше.',
    'Пакет с отметкой начала открывает сеанс. В открытом сеансе получатель ждёт номер Exp. Если Exp = 4, пакет 3 уже устарел, а 5 пришёл рано. Получатель пропускает оба. Приняв 4, он отправляет подтверждение ack с номером 5.',
    'У отправителя Low — первый номер, который ещё нужно подтвердить, High — следующий свободный номер. Пока таймер не истёк, данные можно отправить повторно.',
    'У каждого пакета ограничен срок жизни. Когда время и на доставку, и на ответ вышло, отправитель отмечает возможную потерю. Ведь пропасть могло и само подтверждение.',
  ],
  python: `def arrival():
    if not sender_open: open_sender(S)
    Ut[High] = U; High += 1

def send_data(i):
    assert Low <= i < High and Ut[i] > 0
    send(("data", i == Low, i, word[i], mu)); St = S

def receive_data(start, i, word):
    if receiver_open and i == Exp:
        Exp = i + 1; Rt = R; deliver(word)
    elif not receiver_open and start:
        open_receiver(); Exp = i + 1; Rt = R; deliver(word)

def send_ack():
    if receiver_open: send(("ack", Exp, mu))

def receive_ack(i):
    if sender_open: Low = max(Low, i)

def report_error():
    if Ut[Low] <= -2*mu-R: error[Low] = True; Low += 1

def tick(dt):
    decrease_all_timers_and_packet_lifetimes(dt)
    if Rt <= 0: close_receiver()
    if St < 0 and Low == High: close_sender()`,
  scenarios: [
    'Успешная передача',
    'Потеря data: зарегистрированная ошибка',
    'Потеря ack: вероятная потеря',
    'Дубликат data',
    'Перестановка пакетов',
  ],
  run: ({ scenario }: Network): Frame[] => {
    const U = 3,
      R = 5,
      S = 9,
      mu = 2
    let time = 0,
      low = 0,
      high = 0,
      exp = 0,
      st = 0,
      rt = 0,
      sender = false,
      receiver = false,
      delivered: number[] = [],
      errors: number[] = [],
      ut: number[] = []
    const frames: Frame[] = []
    const add = (title: string, text: string, line: number, arrow?: [number, number, string]) =>
      frames.push({
        title,
        text: `t=${time}: ${text}`,
        line,
        arrow,
        active: arrow ? [arrow[0], arrow[1]] : [],
        labels: [sender ? `L${low} H${high}` : 'закрыт', receiver ? `Exp=${exp}` : 'закрыт'],
        details: [
          `Отправитель: ${sender ? 'открыт' : 'закрыт'}; St=${st}; Ut=[${ut.join(', ')}]; ошибки: ${errors.join(', ') || 'нет'}`,
          `Получатель: ${receiver ? 'открыт' : 'закрыт'}; Rt=${rt}; вручены: ${delivered.join(', ') || 'нет'}`,
        ],
      })
    const arrival = () => {
      if (!sender) {
        sender = true
        st = S
        low = high = 0
      }
      ut[high] = U
      high++
      add('Поступило слово', `Слово ${high - 1} доступно отправителю; Ut=${U}.`, 3)
    }
    const tick = (dt: number) => {
      time += dt
      ut = ut.map((x) => x - dt)
      if (sender) st -= dt
      if (receiver) {
        rt -= dt
        if (rt <= 0) receiver = false
      }
      add(
        'Течение времени',
        `Прошло ${dt}; таймеры уменьшены${receiver ? '' : ', сеанс получателя закрыт, если он был открыт'}.`,
        25,
      )
    }
    const send = (i: number, lose = false, copies = 1) => {
      if (!(sender && low <= i && i < high && ut[i] > 0)) throw new Error('Недопустимая отправка')
      const start = i === low
      st = S
      add('Отправка data', `Слово ${i}, признак начала ${start}; срок жизни пакета μ=${mu}.`, 7, [
        0,
        1,
        `data ${i}`,
      ])
      if (lose) {
        add('Потеря пакета', 'Канал удалил data.', 7, [0, 1, `data ${i} ×`])
        return
      }
      // Each copy arrives strictly after sending and before its lifetime expires.
      tick(0.5)
      for (let j = 0; j < copies; j++) {
        if (receiver && i === exp) {
          exp = i + 1
          rt = R
          delivered.push(i)
          add('Вручение', `Получен ожидаемый номер ${i}; Rt сброшен.`, 11, [0, 1, `data ${i}`])
        } else if (!receiver && start) {
          receiver = true
          exp = i + 1
          rt = R
          delivered.push(i)
          add('Открытие и вручение', `Признак начала открывает сеанс; вручено слово ${i}.`, 13, [
            0,
            1,
            `data ${i}`,
          ])
        } else
          add(
            'Пакет отброшен',
            `Номер ${i} не является ожидаемым или нет признака начала закрытого сеанса.`,
            9,
            [0, 1, `data ${i}`],
          )
      }
    }
    const ack = (lose = false) => {
      if (!receiver) return
      const i = exp
      add('Отправка ack', `Подтверждается следующий ожидаемый номер ${i}.`, 16, [1, 0, `ack ${i}`])
      if (lose) {
        add('Потеря ack', 'Подтверждение удалено каналом.', 16, [1, 0, `ack ${i} ×`])
        return
      }
      tick(0.5)
      if (sender) {
        low = Math.max(low, i)
        add('Приём ack', `Low увеличен до ${low}.`, 19, [1, 0, `ack ${i}`])
      }
    }
    add('Начало', 'Соединение закрыто, слов ещё нет.', 1)
    arrival()
    if (scenario === 4) {
      arrival()
      send(1)
      send(0)
      ack()
      send(1)
      ack()
    } else if (scenario === 1) {
      send(0, true)
    } else {
      send(0, false, scenario === 3 ? 2 : 1)
      ack(scenario === 2)
    }
    if (low < high) {
      const dt = Math.max(0, ut[low] + 2 * mu + R)
      if (dt > 0) tick(dt)
      while (low < high && ut[low] <= -2 * mu - R) {
        errors.push(low)
        add('Вероятная потеря', `Для слова ${low} истёк срок ожидания подтверждения.`, 22)
        low++
      }
    }
    if (receiver || sender) {
      const dt = Math.max(receiver ? rt : 0, sender ? st + 1 : 0, 0)
      if (dt > 0) tick(dt)
      if (sender && st < 0 && low === high) {
        sender = false
        add(
          'Закрытие отправителя',
          'Все слова подтверждены или зарегистрированы как вероятно потерянные; St < 0.',
          27,
        )
      }
    }
    add(
      'Конец',
      `Вручено: ${delivered.join(', ') || 'ничего'}; вероятные потери: ${errors.join(', ') || 'нет'}.`,
      27,
    )
    return frames
  },
}

const algorithms: Algorithm[] = [dialogs, clocks, windowProtocol, timedProtocol]
export default algorithms
