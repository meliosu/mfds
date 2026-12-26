export interface Question {
  question: string
  choices: string[]
  answer: number
}

export function parseTests(markdown: string): Question[][] {
  const tests: Question[][] = []
  for (const section of markdown.split(/^## Тест /m).slice(1)) {
    const [heading, ...blocks] = section.trim().split(/^(?=\d+\.\s)/m)
    const number = tests.length + 1
    if (+heading.trim() !== number || !blocks.length) throw Error('Неверный номер теста: ' + heading)
    tests.push(
      blocks.map((block, i) => {
        const [title, ...lines] = block
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean)
        const error = new Error(`Проверьте тест ${number}, вопрос ${i + 1}`)
        if (!title.startsWith(i + 1 + '.')) throw error
        const answer = lines.findIndex((s) => s.startsWith('+'))
        if (answer < 0 || lines.filter((s) => s.startsWith('+')).length !== 1) throw error
        // Test 2 repeats the marked choice below question 7.
        const duplicate = lines.indexOf('Правильный ответ')
        if (duplicate >= 0) {
          if (duplicate !== lines.length - 2 || lines[duplicate + 1] !== lines[answer].slice(1).trim())
            throw error
          lines.splice(duplicate)
        }
        const choices = lines.map((s) => s.replace(/^\+\s*/, ''))
        if (choices.length !== 4 || choices.some((s) => !s)) throw error
        return { question: title.replace(/^\d+\.\s*/, ''), choices, answer }
      }),
    )
  }
  if (!tests.length) throw Error('Не найдены тесты')
  return tests
}
