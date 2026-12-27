import { algorithms } from './course'
import markdown from '../sources/tests.md?raw'
import { parseTests, restoreOrder, shuffleTests, type Question } from './questions'
import { esc } from './source'
import { icon } from './icons'
import { nameOf } from './types'

export const tests = restoreOrder(parseTests(markdown), JSON.parse(localStorage.testOrder || '[]'))
export const totalQuestions = tests.flat().length
const selections: Record<string, number> = JSON.parse(localStorage.testSelections || '{}')
const key = (lecture: number, i: number) => lecture + '.' + tests[lecture - 1][i].sourceNumber
// Only remove answers in the chosen scope. Wrong attempts can be kept for review.
function selectedKeys(lecture?: number, includeWrong = false) {
  return tests.flatMap((group, index) => {
    if (lecture !== undefined && lecture !== index + 1) return []
    return group.flatMap((question, i) => {
      const id = key(index + 1, i)
      const value = selections[id]
      return value !== undefined && (includeWrong || value === question.answer) ? [id] : []
    })
  })
}
export function answerCount(lecture?: number, includeWrong = false) {
  return selectedKeys(lecture, includeWrong).length
}
export function clearTests(lecture?: number, includeWrong = false) {
  for (const id of selectedKeys(lecture, includeWrong)) delete selections[id]
  localStorage.testSelections = JSON.stringify(selections)
  shuffleTests(tests, lecture)
  localStorage.testOrder = JSON.stringify(tests.map((group) => group.map((q) => q.sourceNumber)))
}
export function choices(q: Question, selected?: number) {
  return q.choices
    .map((text, i) => {
      const checked = i === selected
      return `<button class="choice ${checked ? (i === q.answer ? 'right' : 'wrong') : ''}" aria-pressed="${checked}" data-choice="${i}"><strong>${nameOf(i)}.</strong><span>${esc(text)}</span>${checked ? icon(i === q.answer ? 'Check' : 'X') : ''}</button>`
    })
    .join('')
}

export function quiz(
  main: HTMLElement,
  lecture: number,
  title: string,
  update: () => void,
  reset: (repeat: boolean) => void,
) {
  const group = tests[lecture - 1]
  const current = Number(location.hash.split('/')[2]) - 1
  const unanswered = group.findIndex((_, i) => selections[key(lecture, i)] === undefined)
  const i = group[current] ? current : Math.max(0, unanswered)
  const q = group[i]
  const selected = selections[key(lecture, i)]
  const correct = selected === q.answer
  const href = (index: number) => '#quiz/' + lecture + '/' + (index + 1)
  const nav = group
    .map((item, j) => {
      const value = selections[key(lecture, j)]
      const state = value === undefined ? '' : value === item.answer ? 'right' : 'wrong'
      const label = state === 'right' ? 'верно' : state === 'wrong' ? 'ошибка' : 'нет ответа'
      return `<a href="${href(j)}" aria-label="Вопрос ${j + 1}, ${label}" ${j === i ? 'aria-current="step"' : ''} class="${state}">${j + 1}</a>`
    })
    .join('')
  const retry = group.findIndex((item, j) => selections[key(lecture, j)] !== item.answer)
  const firstAlgorithm = algorithms.findIndex((a) => a.lecture === lecture)
  const next =
    i + 1 < group.length
      ? href(i + 1)
      : unanswered >= 0
        ? href(unanswered)
        : retry >= 0
          ? href(retry)
          : lecture < tests.length
            ? '#quiz/' + (lecture + 1)
            : '#lab/' + firstAlgorithm
  const label =
    i + 1 < group.length
      ? 'Далее'
      : unanswered >= 0
        ? 'К пропущенным'
        : retry >= 0
          ? 'К ошибкам'
          : lecture < tests.length
            ? 'Следующий тест'
            : 'В симулятор'
  main.innerHTML = `<article class="reading panel test">
    <div class="eyebrow">Тест ${lecture} · Вопрос ${i + 1} из ${group.length}<span>Верно ${answerCount(lecture)} / ${group.length}</span></div>
    <h1>${esc(title)}</h1>
    <div class="numbers">${nav}</div>
    <h2>${esc(q.question)}</h2>
    ${choices(q, selected)}
    <div role="status" class="feedback">${selected === undefined ? 'Выберите один вариант ответа.' : correct ? 'Верно!' : 'Неверно. Попробуйте ещё раз.'}
    ${unanswered < 0 ? `<strong>Результат теста — ${answerCount(lecture)} из ${group.length}.</strong>` : ''}</div>
    <footer>
    ${i > 0 ? `<a href="${href(i - 1)}">${icon('ArrowLeft')} Назад</a>` : ''}
    <a href="#theory/${lecture}/question-${i + 1}">${icon('BookOpen')} Теория</a>
    <a class="selected" href="${next}">${label} ${icon('ArrowRight')}</a></footer>
    <div class="testActions">
      ${unanswered < 0 ? '<button id="again">Пройти тест заново</button>' : ''}
      ${answerCount(undefined, true) ? `<button id="testReset">${icon('RotateCcw', 14)} Сбросить ответы</button>` : ''}
    </div>
    </article>`
  main.querySelectorAll<HTMLButtonElement>('.choice').forEach(
    (el, j) =>
      (el.onclick = () => {
        // Keep the current question stable even when the route initially omitted its number.
        history.replaceState(null, '', href(i))
        selections[key(lecture, i)] = j
        localStorage.testSelections = JSON.stringify(selections)
        update()
        quiz(main, lecture, title, update, reset)
        main.querySelector<HTMLButtonElement>('[data-choice="' + j + '"]')?.focus({ preventScroll: true })
      }),
  )
  const again = main.querySelector<HTMLButtonElement>('#again')
  if (again) again.onclick = () => reset(true)
  const resetButton = main.querySelector<HTMLButtonElement>('#testReset')
  if (resetButton) resetButton.onclick = () => reset(false)
}
