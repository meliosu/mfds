import type { Algorithm } from './types'

export function lectureBlocks(a: Algorithm, slide: string) {
  const blocks = [...slide.matchAll(/\x60{3}(?:text)?\s*\n([\s\S]*?)\x60{3}/g)]
  // Slide 40 shows both interval and prefix routing.
  return blocks
    .filter((_, i) => a.lecture !== 6 || i === Number(a.title.startsWith('Префикс')))
    .map((match) => match[1].trimEnd())
}
