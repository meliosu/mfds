import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { parseTests, restoreOrder, shuffleTests } from '../src/questions'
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

const shuffled = tests.map((group) => group.slice())
shuffleTests(shuffled, 2)
assert.notEqual(shuffled[1][0], tests[1][0])
assert.deepEqual(shuffled[0], tests[0])
assert.deepEqual(shuffled.slice(2), tests.slice(2))
const firstQuestions = shuffled.map((group) => group[0])
shuffleTests(shuffled)
for (const [index, group] of shuffled.entries()) {
  assert.notEqual(group[0], firstQuestions[index])
  assert.deepEqual(group.slice().sort((a, b) => a.sourceNumber - b.sourceNumber), tests[index])
}
const orders = shuffled.map((group) => group.map((q) => q.sourceNumber))
assert.deepEqual(restoreOrder(parseTests(markdown), orders), shuffled)
assert.deepEqual(restoreOrder(tests, [orders[0].map(() => 1)]), tests)

const positions = [0, 0, 0, 0]
for (const { lecture, answer, choiceIds } of theory) {
  assert.deepEqual(choiceIds.slice().sort(), [0, 1, 2, 3])
  // Saved indices from before the choices were rearranged must still grade correctly.
  assert.equal(choiceIds[answer], lecture === 2 ? 2 : 0)
  positions[answer]++
}
assert.ok(Math.max(...positions) - Math.min(...positions) <= 1)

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
