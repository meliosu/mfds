import { lectureBlocks } from './lectureBlocks'
import markdown from '../sources/lectures.md?raw'
import type { Algorithm } from './types'

export const esc = (text: string) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const slides: Record<string, string> = JSON.parse(markdown)
function paint(line: string) {
  return line
    .split(
      /(#[^\n]*|"[^"]*"|'[^']*'|\b(?:if|elif|in|else|and|or|not|None|True|False|for|while|def|from|return|break|continue|repeat|until|do|end|then|fi|od|var|begin|upon|send|receive|decide)\b|\b\d+\b)/gi,
    )
    .map((token, i) =>
      i % 2
        ? `<span class="${token.startsWith('#') ? 'comment' : /^["']|^\d/.test(token) ? 'literal' : 'keyword'}">${esc(token)}</span>`
        : esc(token),
    )
    .join('')
}
function block(code: string, offset = 0) {
  return (
    '<pre tabindex="0">' +
    code
      .trimEnd()
      .split('\n')
      .map((s, i) => `<code data-line="${offset + i + 1}"><b>${i + 1}</b>${paint(s)}</code>`)
      .join('') +
    '</pre>'
  )
}
export function snippet(a: Algorithm, python: boolean) {
  if (python) return block(a.python)
  let offset = 0
  return a.slides
    .map((s) => {
      const slide = slides[a.lecture + '.' + s]
      const code = lectureBlocks(a, slide)
      return (
        `<h4>Лекция ${a.lecture} · Слайд ${s}</h4>` +
        (code.length
          ? code
              .map((text) => {
                const html = block(text, offset)
                offset += text.split('\n').length
                return html
              })
              .join('')
          : '<p class="source">' + esc(slide).replace(/\*\*|`/g, '') + '</p>')
      )
    })
    .join('')
}
