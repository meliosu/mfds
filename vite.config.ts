import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { algorithms } from './src/course'

// Bake only referenced slides into the site. No Markdown parser or fetch at runtime.
export default defineConfig({
  plugins: [
    {
      name: 'lecture-excerpts',
      enforce: 'pre',
      load(id) {
        if (!id.endsWith('/sources/lectures.md?raw')) return
        const path = id.split('?')[0]
        this.addWatchFile(path)
        const wanted = new Set(algorithms.flatMap((a) => a.slides.map((s) => a.lecture + '.' + s)))
        const slides: Record<string, string> = {}
        for (const chunk of readFileSync(path, 'utf8')
          .split(/^### Лекция /m)
          .slice(1)) {
          const match = chunk.match(/^(\d+) · Слайд (\d+)/)
          if (!match) continue
          const key = match[1] + '.' + match[2]
          if (wanted.has(key)) slides[key] = chunk.slice(chunk.indexOf('\n')).split('\n## ')[0].trim()
        }
        for (const key of wanted) if (!slides[key]) this.error('Нет слайда ' + key)
        return 'export default ' + JSON.stringify(JSON.stringify(slides))
      },
    },
  ],
})
