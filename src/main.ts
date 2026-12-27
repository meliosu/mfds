import { execution } from './execution'
import { menuState, resizePanel } from './panels'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import './style.css'
import { algorithms, forLecture } from './course'
import theory from './theory'
import { quiz, choices, tests, totalQuestions, answerCount, clearTests } from './quiz'
import { esc, snippet } from './source'
import { icon as I, type Icon } from './icons'
import { diagram } from './diagram'
import { generate, fixedSize, shapes, layout, connected, type Point } from './network'
import { type Shape, nameOf, type Network, type Frame } from './types'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const pad = (n: number) => String(n).padStart(2, '0')
function dropdown(id: string, label: string, items: string[], selected: number, values?: number[]) {
  const options = items
    .map(
      (text, i) =>
        `<option value="${values?.[i] ?? i}" ${i === selected ? 'selected' : ''}>${esc(text)}</option>`,
    )
    .join('')
  return `<span class="dropdown ${id === 'scenario' ? 'picker' : ''}">
    ${id === 'scenario' ? I('Route') : ''}
    <select id="${id}" aria-label="${esc(label)}" ${items.length === 1 ? 'disabled' : ''}>${options}</select>
    ${I('ChevronDown', 14)}
  </span>`
}
const speeds = [0.5, 1, 1.5, 2, 4]
const button = (id: string, icon: Icon, label: string, show = false) =>
  `<button id="${id}" title="${label}" aria-label="${label}">${I(icon)}${show ? label : ''}</button>`
const dialog = $<HTMLDialogElement>('dialog')
const done = new Set<number>(JSON.parse(localStorage.completed || '[]'))
const answers: Record<number, number> = JSON.parse(localStorage.answers || '{}')
const echo = algorithms.findIndex((a) => a.title === 'Алгоритм эха')
const names = [
  'Введение',
  'Модель и часы',
  'Протоколы связи',
  'Кратчайшие пути',
  'Netchange и иерархии',
  'Компактные таблицы',
  'Буферные графы',
  'Контроллеры буферов',
  'Волновые алгоритмы',
  'Семейство волн',
  'Обходы сетей',
  'Выборы лидера',
  'Выборы и GHS',
  'Алгоритм ККМ',
  'Поиск завершения',
]
const colors = [
  '#dda964',
  '#76b2de',
  '#a691d5',
  '#78ba86',
  '#eb995e',
  '#d98096',
  '#84c4c0',
  '#a2b95e',
  '#86a6df',
  '#aa8be1',
  '#e7b156',
  '#76b08e',
  '#ea9479',
  '#d782ac',
  '#79acae',
]
type Mode = 'lab' | 'theory' | 'quiz'
let mode: Mode = 'lab',
  lecture = 10,
  index = -1,
  a = algorithms[echo],
  net: Network,
  shape: Shape,
  points: Point[]
let frames: Frame[] = [],
  step = 0,
  python = true,
  speed = 1,
  timer: number | undefined
let processIndex = -1
let openFolders = new Set([10])
let theme = localStorage.theme || 'light'
const current = () => theory[lecture - 1]
const url = (m: Mode, l = lecture) =>
  '#' + m + '/' + (m === 'lab' ? (a.lecture === l ? index : algorithms.indexOf(forLecture(l)[0])) : l)
function header() {
  document.documentElement.dataset.theme = theme
  $('header').innerHTML =
    `${button('menu', 'PanelLeft', 'Меню курса')}<a class="brand" href="#lab/${echo}"><img width="34" src="${import.meta.env.BASE_URL}mark.svg" alt=""/>Алго<span>Сеть</span></a>
  <div class="modes">${(
    [
      ['lab', 'Network', 'Симулятор'],
      ['theory', 'BookOpen', 'Теория'],
      ['quiz', 'GraduationCap', 'Практика'],
    ] as [Mode, Icon, string][]
  )
    .map(([m, i, t]) => `<a href="${url(m)}" class="${mode === m ? 'selected' : ''}">${I(i)}${t}</a>`)
    .join('')}</div>
  <button id="search" aria-label="Поиск по курсу">${I('Search')}<span>Поиск по курсу</span><kbd>Ctrl K</kbd></button>
  ${button('theme', theme === 'light' ? 'Moon' : 'Sun', 'Сменить тему')}`
  menuState()
  $('#search').onclick = search
  $('#theme').onclick = () => {
    localStorage.theme = theme = theme === 'light' ? 'dark' : 'light'
    header()
  }
}
function progress() {
  const n = mode === 'quiz' ? answerCount() : done.size,
    total = mode === 'quiz' ? totalQuestions : algorithms.length
  $('#progress').innerHTML =
    `<div>${mode === 'quiz' ? 'Верные ответы' : 'Прогресс курса'} <b>${n} / ${total}</b></div><div class="bar"><span style="width:${(100 * n) / total}%"></span></div>
    <button id="progressReset">${I('RotateCcw', 14)} ${mode === 'quiz' ? 'Сбросить ответы' : 'Сбросить прогресс'}</button>`
  const reset = $<HTMLButtonElement>('#progressReset')
  reset.disabled =
    mode === 'quiz' ? !answerCount(undefined, true) : !done.size && !Object.keys(answers).length
  reset.onclick = () => (mode === 'quiz' ? resetTests() : resetCourse())
}
function sidebar() {
  $('#toc').innerHTML = I('Layers', 19) + 'Лекции <small>15</small>'
  $('nav').innerHTML = theory
    .map(({ lecture: l }) => {
      const open = mode === 'lab' && openFolders.has(l)
      const row = `${mode === 'lab' ? I(open ? 'ChevronDown' : 'ChevronRight', 14) : ''}${I(open ? 'FolderOpen' : 'Folder', 17)}<span>${pad(l)}. ${names[l - 1]}</span>${mode === 'quiz' && answerCount(l) === tests[l - 1].length ? I('Check') : ''}`
      return (
        `<section style="--folder:${colors[l - 1]}">` +
        (mode !== 'lab'
          ? `<a class="folder ${l === lecture ? 'selected' : ''}" href="${url(mode, l)}">${row}</a>`
          : `<button class="folder" data-lecture="${l}">${row}</button>${
              open
                ? `<div class="branch">${forLecture(l)
                    .map((item) => {
                      const id = algorithms.indexOf(item)
                      return `<a href="#lab/${id}" class="${id === index ? 'selected' : ''}">${I(done.has(id) ? 'Check' : 'File', 13)}${item.title}</a>`
                    })
                    .join('')}</div>`
                : ''
            }`) +
        '</section>'
      )
    })
    .join('')
  $('nav').onclick = (e) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-lecture]')
    if (t) {
      const l = Number(t.dataset.lecture)
      if (openFolders.has(l)) openFolders.delete(l)
      else openFolders.add(l)
      sidebar()
    } else if ((e.target as Element).closest('a') && innerWidth <= 1050) {
      document.body.classList.remove('menu')
      menuState()
    }
  }
  progress()
}
function modal(title: string, html: string, wide = false) {
  stop()
  dialog.classList.toggle('wide', wide)
  dialog.innerHTML = `<div class="modalTitle"><h2>${esc(title)}</h2>${button('close', 'X', 'Закрыть')}</div><div class="inside">${html}</div>`
  $('#close').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
    else if ((e.target as Element).closest('a')) dialog.close()
  }
  dialog.showModal()
}
function confirmReset(title: string, settings: string, action: () => void) {
  modal(
    title,
    `${settings}<p class="resetNote">Отменить это действие нельзя.</p>
    <footer><button id="cancelReset">Отмена</button><button id="confirmReset">${I('RotateCcw', 15)} Сбросить</button></footer>`,
  )
  $('#cancelReset').onclick = () => dialog.close()
  $('#cancelReset').focus()
  $('#confirmReset').onclick = () => {
    dialog.close()
    action()
  }
}
function resetCourse() {
  const hasChecks = Object.keys(answers).length > 0
  confirmReset(
    'Сбросить прогресс курса?',
    `<p>Будут удалены отметки о прохождении симуляций (${done.size} из ${algorithms.length}). Ответы в разделе «Практика» сохранятся.</p>
    ${hasChecks ? `<label class="resetCheck"><input id="clearChecks" type="checkbox" ${done.size ? '' : 'checked'}> Также удалить ответы самопроверки в разделе «Теория»</label>` : ''}`,
    () => {
      done.clear()
      localStorage.removeItem('completed')
      if (hasChecks && $<HTMLInputElement>('#clearChecks').checked) {
        for (const id of Object.keys(answers)) delete answers[Number(id)]
        localStorage.removeItem('answers')
        if (mode === 'theory') reading()
      }
      // A completed frame must not immediately re-register when the lab reopens.
      if (step === frames.length - 1) {
        step = 0
        if (mode === 'lab') seek(0)
      }
      sidebar()
    },
  )
  if (!done.size && hasChecks) {
    $('#clearChecks').onchange = () => {
      $<HTMLButtonElement>('#confirmReset').disabled = !$<HTMLInputElement>('#clearChecks').checked
    }
  }
}
function resetTests(repeat = false) {
  const currentLecture = lecture
  confirmReset(
    'Сбросить ответы в тестах?',
    `<div class="setting">Тесты${dropdown('scope', 'Тесты', ['Все тесты', 'Тест ' + currentLecture], repeat ? 1 : 0)}</div>
  <div class="setting">Ответы${dropdown('whichAnswers', 'Ответы', ['Только верные', 'Все ответы'], repeat || !answerCount() ? 1 : 0)}</div>
  <p id="affected" aria-live="polite"></p><p>В выбранных тестах изменится порядок вопросов. Прогресс симуляций и самопроверка в теории сохранятся.</p>`,
    () => {
      clearTests(scope(), includeWrong())
      history.replaceState(null, '', repeat ? '#quiz/' + currentLecture + '/1' : '#quiz/' + currentLecture)
      route()
    },
  )
  const scope = () => ($<HTMLSelectElement>('#scope').value === '1' ? currentLecture : undefined)
  const includeWrong = () => $<HTMLSelectElement>('#whichAnswers').value === '1'
  const refresh = () => {
    const count = answerCount(scope(), includeWrong())
    $('#affected').textContent = count ? 'Ответов для сброса — ' + count + '.' : 'Нет ответов для сброса.'
    $<HTMLButtonElement>('#confirmReset').disabled = !count
  }
  $('#scope').onchange = $('#whichAnswers').onchange = refresh
  refresh()
}
function search() {
  modal(
    'Поиск по курсу',
    '<input type="search" placeholder="Название, термин или номер лекции" aria-label="Запрос"><div class="results"></div>',
  )
  const field = $<HTMLInputElement>('dialog input')
  function run() {
    const clean = (s: string) => s.toLowerCase().replaceAll('ё', 'е')
    const q = clean(field.value.trim())
    $('.results').innerHTML =
      theory
        .map((l) => {
          const all = [String(l.lecture), pad(l.lecture)].includes(q) || clean(l.title).includes(q)
          const row = (href: string, title: string) =>
            `<a href="${href}"><small>${pad(l.lecture)}</small>${title}${I('ArrowRight', 15)}</a>`
          return (
            (all || clean([l.intro, l.notes.example.heading, l.notes.example.text].join(' ')).includes(q)
              ? row(url('theory', l.lecture), 'Теория · ' + l.title)
              : '') +
            (q && !all
              ? l.notes.sections
                  .map((s, i) =>
                    clean(s.heading + ' ' + s.text).includes(q)
                      ? row(url('theory', l.lecture) + '/section-' + i, 'Конспект · ' + esc(s.heading))
                      : '',
                  )
                  .join('')
              : '') +
            (q
              ? l.notes.terms
                  .map(([term, definition], i) =>
                    clean(term + ' ' + definition).includes(q)
                      ? row(url('theory', l.lecture) + '/term-' + i, 'Понятие · ' + esc(term))
                      : '',
                  )
                  .join('')
              : '') +
            forLecture(l.lecture)
              .filter(
                (item) => all || clean([item.title, item.intro, ...item.explanation].join(' ')).includes(q),
              )
              .map((item) => row('#lab/' + algorithms.indexOf(item), item.title))
              .join('') +
            (q
              ? tests[l.lecture - 1]
                  .map((item, i) =>
                    clean(item.question).includes(q)
                      ? row('#quiz/' + l.lecture + '/' + (i + 1), 'Тест · ' + esc(item.question))
                      : '',
                  )
                  .join('')
              : '')
          )
        })
        .join('') || '<p>Ничего не найдено</p>'
  }
  run()
  field.focus()
  field.oninput = run
  field.onkeydown = (e) => {
    if (e.key === 'Enter') document.querySelector<HTMLAnchorElement>('.results a')?.click()
  }
}

function route() {
  const [m, k] = location.hash.slice(1).split('/')
  mode = m === 'theory' || m === 'quiz' ? m : 'lab'
  stop()
  if (mode === 'lab') {
    const next = algorithms[+k] ? +k : echo
    if (index !== next) {
      index = next
      a = algorithms[index]
      shape = a.shape
      net = generate(shape)
      points = layout(shape, net.n)
      processIndex = -1
      python = true
      step = 0
      frames = a.run(net)
    }
    lecture = a.lecture
    openFolders = new Set([lecture])
  } else lecture = theory[+k - 1] ? +k : 1
  document.title = (mode === 'lab' ? a.title : current().title) + ' · АлгоСеть'
  if (innerWidth <= 1050) document.body.classList.remove('menu')
  document.body.classList.remove('focus')
  header()
  sidebar()
  $('nav .selected')?.scrollIntoView({ block: 'nearest' })
  if (mode === 'lab') lab()
  else if (mode === 'quiz') quiz($('main'), lecture, current().title, sidebar, resetTests)
  else reading()
  if (mode !== 'lab') resizePanel(highlight)
  $('main').scrollTop = 0
  window.scrollTo(0, 0)
  const target = location.hash.split('/')[2]
  if (mode === 'theory' && /^(term|section|question)-\d+$/.test(target)) {
    const item = document.getElementById(target)
    item?.scrollIntoView({ block: target.startsWith('term-') ? 'center' : 'start' })
    item?.focus({ preventScroll: true })
  }
}
function paragraphs(text: string) {
  return text.split('\n').map((p) => `<p>${esc(p)}</p>`).join('')
}
function reading() {
  const l = current(),
    notes = l.notes,
    choice = answers[lecture] === undefined ? undefined : l.choiceIds.indexOf(answers[lecture])
  const question = Number(location.hash.split('/')[2]?.match(/^question-(\d+)$/)?.[1])
  const sourceNumber = tests[lecture - 1][question - 1]?.sourceNumber
  const parts = [
    ['terms', 'Понятия'],
    ['summary', 'Конспект'],
    ['example', 'Пример'],
    ['labs', 'Симуляции'],
    ['check', 'Самопроверка'],
  ]
  $('main').innerHTML =
    `<article class="reading panel theory"><div class="eyebrow">Лекция ${pad(lecture)} · Теория</div><h1>${l.title}</h1>
    <p class="lead">${esc(l.intro)}</p>
    <div class="contents" role="navigation" aria-label="Разделы лекции">${parts.map(([id, text]) => `<button data-jump="${id}">${text}</button>`).join('')}</div>
    <section id="terms"><h2>${I('BookOpen', 19)} Основные понятия</h2>
      <dl>${notes.terms.map(([term, definition], i) => `<div tabindex="-1" id="term-${i}"><dt>${esc(term)}</dt><dd>${esc(definition)}</dd></div>`).join('')}</dl>
    </section>
    <section id="summary">
    ${notes.sections.map((s, i) => {
      const review = sourceNumber !== undefined && s.questions.includes(sourceNumber)
      const id = review ? 'question-' + question : 'section-' + i
      return `<h2 id="${id}" tabindex="-1">${esc(s.heading)}<small>Сл. ${esc(s.slides)}</small></h2>
        ${paragraphs(s.text)}
        ${review ? `<a class="review" href="${url('quiz')}/${question}">${I('ArrowLeft', 15)} Вернуться к вопросу ${question}</a>` : ''}`
    }).join('')}
    </section>
    <section id="example" class="idea"><strong>${I('Lightbulb')} Пример</strong><h2>${esc(notes.example.heading)}</h2>${paragraphs(notes.example.text)}</section>
    <h2 id="labs">Симуляции</h2>${forLecture(lecture)
      .map(
        (item) => `<a class="jump" href="#lab/${algorithms.indexOf(item)}">${I('Play', 15)}${item.title}</a>`,
      )
      .join('')}
    <h2 id="check">Самопроверка</h2><p>${esc(l.question)}</p>${choices(l, choice)}
    ${choice !== undefined ? `<div class="idea"><b>${choice === l.answer ? 'Верно!' : 'Попробуйте ещё раз'}</b><p>${esc(l.reason)}</p></div>` : ''}
    <footer>${lecture > 1 ? `<a href="${url('theory', lecture - 1)}">${I('ArrowLeft')} Назад</a>` : ''}
    <a href="${url('quiz')}" class="selected">Пройти тест</a>
    ${lecture < 15 ? `<a href="${url('theory', lecture + 1)}">Далее ${I('ArrowRight')}</a>` : `<a href="${url('lab')}">В симулятор</a>`}</footer></article>`
  document.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((button) => {
    button.onclick = () => {
      const target = document.getElementById(button.dataset.jump!)!
      target.tabIndex = -1
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'start' })
    }
  })
  document.querySelectorAll<HTMLButtonElement>('.choice').forEach(
    (el, i) =>
      (el.onclick = () => {
        answers[lecture] = l.choiceIds[i]
        localStorage.answers = JSON.stringify(answers)
        reading()
        progress()
      }),
  )
}
function stop() {
  window.clearInterval(timer)
  timer = undefined
  if ($('#play')) playIcon()
}
function playIcon() {
  const paused = timer === undefined
  const name = paused ? (step === frames.length - 1 ? 'Повторить' : 'Запустить') : 'Пауза'
  $('#play').innerHTML = I(paused ? 'Play' : 'Pause', 18)
  $('#play').title = name
  $('#play').setAttribute('aria-label', name)
}
function play() {
  if (timer !== undefined) {
    stop()
    return
  }
  if (step === frames.length - 1) seek(0)
  timer = window.setInterval(() => seek(step + 1), 1900 / speed)
  playIcon()
}
function manual(n: number) {
  stop()
  seek(n)
}
const portrait = matchMedia('(max-width: 680px) and (orientation: portrait)')
const verticalGraph = () => portrait.matches && document.body.classList.contains('focus')
function drawGraph() {
  $('#canvas').innerHTML = diagram(net, a, frames[step], points, !step, verticalGraph())
}
portrait.onchange = () => {
  if (document.body.classList.contains('focus')) drawGraph()
}
function focusIcon() {
  const full = document.body.classList.contains('focus')
  const toggle = $('#focus')
  toggle.innerHTML = I(full ? 'Minimize2' : 'Maximize2')
  toggle.title = full ? 'Свернуть' : 'Развернуть схему'
  toggle.setAttribute('aria-label', toggle.title)
}
function seek(n: number) {
  step = Math.min(frames.length - 1, Math.max(0, n))
  const f = frames[step],
    last = step === frames.length - 1
  if (last) {
    stop()
    if (!done.has(index)) {
      done.add(index)
      localStorage.completed = JSON.stringify([...done])
      sidebar()
    }
  }
  const range = $<HTMLInputElement>('#range')
  range.value = String(step)
  range.style.setProperty('--pos', (100 * step) / (frames.length - 1) + '%')
  $('#counter').textContent = `${step + 1} / ${frames.length}`
  $<HTMLButtonElement>('#back').disabled = !step
  $<HTMLButtonElement>('#next').disabled = last
  playIcon()
  drawGraph()
  $('#event').innerHTML =
    `<div class="eyebrow"><span class="badge">Шаг ${pad(step + 1)}</span> из ${frames.length}${last ? I('CheckCheck') : ''}</div><h2>${esc(f.title)}</h2><p>${esc(f.text)}</p>`
  highlight()
}
function highlight() {
  if (mode !== 'lab' || !$('#code')) return
  const { row: original, actors } = execution(a, frames, step, net.scenario)
  const idle = processIndex >= 0 && !actors.includes(processIndex)
  const line = python ? frames[step].line : original
  const row = idle || !line ? null : $<HTMLElement>('#code [data-line="' + line + '"]')
  $('#executing').textContent = idle
    ? 'Нет шага'
    : !row
      ? 'Нет строки'
      : processIndex >= 0
        ? 'Выполняет'
        : actors.length === 1
          ? 'Узел ' + nameOf(actors[0])
          : actors.length
            ? 'Узлов: ' + actors.length
            : 'Общий шаг'
  $('#executing').title = idle
    ? 'Выбранный процесс не выполняет действие на этом шаге'
    : !row
      ? 'Для этого события нет отдельной строки в лекции'
      : actors.length
        ? 'Исполнители — ' + actors.map(nameOf).join(', ')
        : 'Общий шаг'

  $('#code .lit')?.classList.remove('lit')
  if (row) {
    row.classList.add('lit')
    const box = $('#code')
    if (row.offsetTop < box.scrollTop || row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = row.offsetTop - box.clientHeight / 2
  }
}
function codeTabs() {
  $('#tabs').innerHTML = a.slides.length
    ? `<button class="${python ? 'on' : ''}">Python</button><button class="${!python ? 'on' : ''}">Из лекции</button>`
    : 'Пример на Python'
  document.querySelectorAll<HTMLButtonElement>('#tabs button').forEach(
    (el, i) =>
      (el.onclick = () => {
        python = !i
        codeTabs()
      }),
  )
  $('#tabs').insertAdjacentHTML('beforeend', '<small id="executing"></small>')
  $('#code').innerHTML = snippet(a, python)
  $('#code').scrollTop = 0
  highlight()
}
function lab() {
  const localSteps = frames.some((_, i) => execution(a, frames, i, net.scenario).actors.length > 0)
  if (!localSteps || processIndex >= net.n) processIndex = -1
  $('main').innerHTML = `<div class="workspace">
  <div class="center">
    <div class="heading"><div class="crumb"><a href="${url('theory')}">Лекция ${pad(lecture)}</a>${I('ChevronRight', 13)}${names[lecture - 1]}</div>
    <h1>${a.title}</h1><p>${esc(a.intro)}</p></div>
    <div class="panel stage">
    <div class="tools">
      ${dropdown('scenario', 'Сценарий', a.scenarios, net.scenario)}
      ${button('edit', 'SlidersHorizontal', 'Настроить сеть', true)}
      ${button('focus', 'Maximize2', 'Развернуть схему')}
    </div>
    <div id="canvas"></div>
    <div class="legend"><span>Ожидание</span><span>Активный узел</span><span>Готово</span><button id="state">${I('ChartNoAxesColumn', 15)} Состояние</button></div>
    <div class="controls">
    ${button('reset', 'RotateCcw', 'Сначала')}${button('back', 'SkipBack', 'Шаг назад')}${button('play', 'Play', 'Запустить')}${button('next', 'SkipForward', 'Шаг вперёд')}
    <input id="range" type="range" aria-label="Шаг" min="0" max="${frames.length - 1}"><b id="counter"></b>
    ${dropdown(
      'speed',
      'Скорость',
      speeds.map((v) => v + '×'),
      speeds.indexOf(speed),
      speeds,
    )}
    </div></div>
    <div class="shortcuts">${I('Keyboard', 16)} <kbd>←</kbd><kbd>→</kbd> шаги <kbd>Пробел</kbd> пуск / пауза <kbd>R</kbd> сначала</div>
  </div>
  <div id="splitter" tabindex="0" role="separator" aria-controls="guide" aria-label="Ширина правой панели" aria-orientation="vertical" title="Перетащите для изменения ширины. Двойной щелчок вернёт исходную ширину"></div>
  <div class="guide" id="guide">
    <section class="panel step"><button id="log" title="Журнал шагов">${I('ScrollText', 15)} Журнал</button><div id="event" aria-live="polite"></div>
    <button class="idea" id="about"><strong>${I('Lightbulb')} Главная идея ${I('ArrowRight', 16)}</strong><span>${esc(a.explanation[0])}</span></button></section>
    <section class="panel listing"><div class="codeHead"><h3>${I('CodeXml', 19)} Псевдокод</h3>${dropdown('process', 'Отслеживаемый процесс', ['Авто', ...net.ids.map((_, i) => 'Узел ' + nameOf(i))], processIndex + 1)}${button('expand', 'Expand', 'Развернуть код')}</div><div id="tabs"></div><div id="code"></div></section>
  </div></div>`
  const process = $<HTMLSelectElement>('#process')
  process.disabled = !localSteps
  if (!localSteps) process.title = 'В этом алгоритме шаги относятся ко всей сети'
  process.onchange = () => {
    processIndex = +process.value - 1
    highlight()
  }
  $('#reset').onclick = () => manual(0)
  $('#back').onclick = () => manual(step - 1)
  $('#next').onclick = () => manual(step + 1)
  $('#play').onclick = play
  const range = $<HTMLInputElement>('#range')
  range.oninput = () => manual(+range.value)
  const rate = $<HTMLSelectElement>('#speed')
  rate.onchange = () => {
    speed = +rate.value
    if (timer) {
      stop()
      play()
    }
  }
  const scenario = $<HTMLSelectElement>('#scenario')
  scenario.onchange = () => {
    net.scenario = +scenario.value
    restart()
  }
  $('#focus').onclick = () => {
    const full = document.body.classList.toggle('focus')
    focusIcon()
    if (portrait.matches) drawGraph()
    if (full) window.scrollTo(0, 0)
    else $('.stage').scrollIntoView({ block: 'nearest' })
  }
  if (document.body.classList.contains('focus')) focusIcon()
  $('#about').onclick = () =>
    modal(
      a.title,
      a.explanation.map((p) => '<p>' + esc(p) + '</p>').join('') +
        `<a class="jump" href="${url('theory')}">${I('BookOpen')} Теория лекции ${lecture}</a>`,
    )
  $('#expand').onclick = () => {
    modal(python ? 'Псевдокод · Python' : 'Псевдокод из лекции', $('#code').innerHTML, true)
    dialog.querySelector('.lit')?.scrollIntoView({ block: 'center', inline: 'nearest' })
  }
  $('#edit').onclick = edit
  $('#state').onclick = () => state()
  $('#log').onclick = () => {
    modal(
      'Журнал шагов',
      '<input type="search" aria-label="Найти шаг" placeholder="Найти событие"><div id="events">' +
        frames
          .map(
            (f, i) =>
              `<button data-step="${i}" class="${step === i ? 'on' : ''}"><b>${pad(i + 1)} · ${esc(f.title)}</b>${esc(f.text)}</button>`,
          )
          .join('') +
        '</div>',
    )
    $('#events .on').scrollIntoView({ block: 'center' })
    $('#events').onclick = (e) => {
      const row = (e.target as Element).closest<HTMLElement>('[data-step]')
      if (row) {
        dialog.close()
        manual(+row.dataset.step!)
      }
    }
    const input = $<HTMLInputElement>('dialog input')
    input.oninput = () =>
      document
        .querySelectorAll<HTMLElement>('[data-step]')
        .forEach(
          (row) => (row.hidden = !row.textContent?.toLowerCase().includes(input.value.toLowerCase().trim())),
        )
  }
  codeTabs()
  seek(step)
  resizePanel(highlight)
  const canvas = $('#canvas')
  let drag: number | undefined, origin: Point
  canvas.onpointerdown = (e) => {
    const target = (e.target as Element).closest<SVGGElement>('[data-node]')
    if (!target) return
    drag = Number(target.dataset.node)
    origin = [e.clientX, e.clientY]
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (drag === undefined || Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) < 4) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      canvas.querySelector('svg')!.getScreenCTM()!.inverse(),
    )
    const [x, y] = verticalGraph() ? [p.y, p.x] : [p.x, p.y]
    points[drag] = [Math.min(680, Math.max(60, x)), Math.min(294, Math.max(35, y))]
    drawGraph()
  }
  canvas.onpointerup = (e) => {
    if (drag !== undefined && Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) < 4) state(drag)
    drag = undefined
  }
  canvas.onpointercancel = () => {
    drag = undefined
  }
}
function state(selected?: number) {
  const canTrack = !$<HTMLSelectElement>('#process').disabled
  const f = frames[step]
  modal(
    'Состояние сети',
    `<p>${shapes[shape]} · узлов ${net.n} · связей ${net.edges.length - (f.failure ? 1 : 0)}</p>` +
      f.labels
        .map(
          (v, i) =>
            `<p class="stat ${selected === i ? 'on' : ''}"><b>${nameOf(i)}${a.showIds ? ' · ' + net.ids[i] : ''}</b> ${esc(v)}<br>${esc(f.details?.[i] ?? '')}</p>`,
        )
        .join('') +
      (selected === undefined || !canTrack
        ? ''
        : `<button id="track" class="jump">${I('CodeXml')} Следить за кодом узла ${nameOf(selected)}</button>`) +
      '<small>Перетащите узел на схеме, чтобы изменить его положение.</small>',
  )
  if (selected !== undefined && canTrack)
    $('#track').onclick = () => {
      processIndex = selected
      $<HTMLSelectElement>('#process').selectedIndex = selected + 1
      dialog.close()
      highlight()
      $('#code').scrollIntoView({ block: 'nearest' })
    }
}
function restart() {
  stop()
  step = 0
  frames = a.run(net)
  lab()
}
function edit() {
  let kind = shape,
    draft = structuredClone(net)
  const kinds: Shape[] =
    a.shape === 'graph'
      ? ['graph', 'ring', 'line', 'star', 'tree', 'clique']
      : a.shape === 'tree'
        ? ['tree', 'line', 'star']
        : [a.shape]
  const flexible = a.shape === 'graph'
  modal('Настроить сеть', '')
  function render(error = '') {
    const { edges, n } = draft,
      fixed = fixedSize[kind]
    const nodes = draft.ids.map((_, i) => nameOf(i))
    $('.inside').innerHTML = `<div class="setting">Топология${dropdown(
      'kind',
      'Топология',
      kinds.map((k) => shapes[k]),
      kinds.indexOf(kind),
    )}</div>
    <div class="setting">Число узлов<div>${button('less', 'Minus', 'Удалить узел')} ${n} ${button('more', 'Plus', 'Добавить узел')}</div></div>
    ${a.showIds ? `<div class="setting">Идентификаторы${button('shuffle', 'Shuffle', 'Перемешать', true)}</div><p>${draft.ids.map((id, i) => nodes[i] + ' · ' + id).join('　')}</p>` : ''}
    ${flexible ? `<div class="setting">Связи<div>${dropdown('u', 'Начало', nodes, 0)}—${dropdown('v', 'Конец', nodes, n - 1)}${button('add', 'Plus', 'Связать')}</div></div>` : ''}
    ${flexible || a.weighted ? `<div class="edges">${edges.map(([u, v, w], i) => `<label>${nodes[u]}–${nodes[v]}${a.weighted ? `<input type="number" min="1" max="99" aria-label="Вес ${u}–${v}" value="${w}">` : ''}${flexible ? `<button data-remove="${i}" aria-label="Удалить связь ${nodes[u]}–${nodes[v]}">${I('X', 13)}</button>` : ''}</label>`).join('')}</div>` : ''}
    <p id="error">${error}</p><small>${fixed ? 'Размер фиксирован для этой модели. ' : ''}${!flexible ? 'Форма сети задана алгоритмом. ' : ''}Применение настроек вернёт сценарий к первому шагу.</small>
    <footer><button id="default">По умолчанию</button><button id="apply" class="selected">Применить ${I('Check')}</button></footer>`
    function preset(k: Shape, size: number) {
      kind = k
      draft = generate(k, size, net.scenario)
      render()
    }
    $<HTMLSelectElement>('#kind').onchange = () => preset(kinds[+$<HTMLSelectElement>('#kind').value], n)
    $<HTMLButtonElement>('#less').disabled = !!fixed || n <= 3
    $<HTMLButtonElement>('#more').disabled = !!fixed || n >= 8
    function resize(delta: number) {
      if (kind !== 'graph') return preset(kind, n + delta)
      if (delta > 0) {
        let w = 1
        while (edges.some((e) => e[2] === w)) w++
        edges.push([n - 1, n, w])
        draft.ids.push(generate(kind, n + 1).ids[n])
      } else {
        draft.edges = edges.filter(([u, v]) => u < n - 1 && v < n - 1)
        draft.ids.pop()
      }
      draft.n += delta
      render()
    }
    $('#less').onclick = () => resize(-1)
    $('#more').onclick = () => resize(1)
    if (a.showIds)
      $('#shuffle').onclick = () => {
        for (let i = n - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[draft.ids[i], draft.ids[j]] = [draft.ids[j], draft.ids[i]]
        }
        render()
      }
    if (flexible) {
      $('#add').onclick = () => {
        const u = +$<HTMLSelectElement>('#u').value,
          v = +$<HTMLSelectElement>('#v').value
        if (u === v || edges.some(([i, j]) => (i === u && j === v) || (i === v && j === u)))
          return render('Выберите два разных узла без общей связи.')
        let w = 1
        while (edges.some((e) => e[2] === w)) w++
        edges.push([u, v, w])
        kind = 'graph'
        render()
      }
      document.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(
        (el, i) =>
          (el.onclick = () => {
            edges.splice(i, 1)
            kind = 'graph'
            render()
          }),
      )
    }
    document
      .querySelectorAll<HTMLInputElement>('.edges input')
      .forEach((el, i) => (el.oninput = () => (edges[i][2] = +el.value)))
    $('#default').onclick = () => preset(a.shape, 6)
    $('#apply').onclick = () => {
      if (!connected(draft)) return render('Свяжите все компоненты сети.')
      if (
        a.weighted &&
        (edges.some((e) => !Number.isInteger(e[2]) || e[2] < 1 || e[2] > 99) ||
          new Set(edges.map((e) => e[2])).size !== edges.length)
      )
        return render('Используйте разные целые веса от 1 до 99.')
      net = draft
      shape = kind
      points = layout(shape, n)
      dialog.close()
      restart()
    }
  }
  render()
}
window.onhashchange = route
window.onkeydown = (e) => {
  if (dialog.open) return
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
    e.preventDefault()
    search()
    return
  }
  if (e.target instanceof HTMLSelectElement) return
  if (e.code === 'Escape') {
    if (document.body.classList.contains('focus')) $('#focus').click()
    if (document.body.classList.contains('menu')) $('#menu').click()
  }
  if (mode !== 'lab' || e.altKey || e.metaKey || e.ctrlKey || (e.target as Element).matches('input')) return
  if (['Space', 'ArrowLeft', 'ArrowRight', 'KeyR'].includes(e.code)) {
    e.preventDefault()
    if (e.code === 'Space') play()
    else manual(e.code === 'KeyR' ? 0 : step + (e.code === 'ArrowRight' ? 1 : -1))
  }
}
route()
