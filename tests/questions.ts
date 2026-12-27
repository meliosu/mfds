import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { parseTests } from '../src/questions'
import theory from '../src/theory'

const markdown = readFileSync(new URL('../sources/tests.md', import.meta.url), 'utf8')
const tests = parseTests(markdown)
assert.equal(tests.length, theory.length)
const questions = tests.flat()
assert.equal(questions.length, 145)
assert.deepEqual(
  questions.map((q) => q.question),
  Array.from(markdown.matchAll(/^\d+\. (.*)$/gm), (m) => m[1].trim()),
)
assert.deepEqual(
  questions.map((q) => q.choices[q.answer]),
  Array.from(markdown.matchAll(/^\+(.*)$/gm), (m) => m[1].trim()),
)
assert.throws(() => parseTests(markdown.replace(/^\+ /m, '')))
assert.throws(() => parseTests(markdown.replace('Взаимосвязанность', '+ Взаимосвязанность')))
console.log('Проверено вопросов и ключей:', questions.length)

const slides = readFileSync(new URL('../sources/lectures.md', import.meta.url), 'utf8')
for (const { lecture, notes } of theory) {
  assert.equal(notes.lecture, lecture)
  assert.deepEqual(
    notes.sections.flatMap((s) => s.questions).sort((a, b) => a - b),
    tests[lecture - 1].map((_, i) => i + 1),
    `Каждый вопрос теста ${lecture} должен вести ровно в один раздел конспекта`,
  )
  assert.ok(notes.terms.length >= 5 && notes.terms.every(([term, definition]) => term && definition))
  assert.ok(notes.sections.length >= 2 && notes.example.heading && notes.example.text)
  for (const section of notes.sections) {
    assert.ok(section.heading && section.text && section.slides)
    for (const n of section.slides.match(/\d+/g) ?? []) {
      assert.ok(slides.includes(`### Лекция ${lecture} · Слайд ${n} —`), section.heading)
    }
  }
}
console.log('Проверено конспектов:', theory.length)
