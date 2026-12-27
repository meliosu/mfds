const narrow = matchMedia('(max-width: 1050px)')
const body = document.body
body.classList.toggle('collapsed', localStorage.hideLectures === 'true')
document.querySelector<HTMLButtonElement>('#dismissMenu')!.onclick = () => {
  body.classList.remove('menu')
  menuState()
}

export function menuState() {
  const toggle = document.querySelector<HTMLButtonElement>('#menu')!
  const visible = narrow.matches ? body.classList.contains('menu') : !body.classList.contains('collapsed')
  document.querySelector('main')!.inert = narrow.matches && visible
  toggle.title = visible ? 'Скрыть список лекций' : 'Показать список лекций'
  toggle.setAttribute('aria-label', toggle.title)
  toggle.setAttribute('aria-expanded', String(visible))
  toggle.onclick = () => {
    if (narrow.matches) body.classList.toggle('menu')
    else localStorage.hideLectures = String(body.classList.toggle('collapsed'))
    menuState()
    if (!visible) document.querySelector('nav .selected')?.scrollIntoView({ block: 'nearest' })
  }
}
narrow.onchange = () => {
  body.classList.remove('menu')
  menuState()
}

let observer: ResizeObserver | undefined
export function resizePanel(reveal: () => void) {
  observer?.disconnect()
  const splitter = document.querySelector<HTMLElement>('#splitter')
  if (!splitter) return
  const grid = splitter.parentElement!
  const guide = grid.querySelector<HTMLElement>('.guide')!
  const min = 300
  let max = 0,
    width = 0,
    preference = Number(localStorage.guideWidth)
  function apply() {
    if (!splitter || !splitter.offsetWidth) return
    const style = getComputedStyle(grid)
    const available =
      grid.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - splitter.offsetWidth
    max = Math.max(min, available - 450)
    const initial = Math.max(315, Math.min(innerWidth * 0.26, 435))
    width = Math.round(Math.min(max, Math.max(min, preference || initial)))
    grid.style.setProperty('--guide-width', width + 'px')
    splitter.setAttribute('aria-valuemin', String(min))
    splitter.setAttribute('aria-valuemax', String(max))
    splitter.setAttribute('aria-valuenow', String(width))
    splitter.setAttribute('aria-valuetext', width + ' пикс.')
  }
  function save() {
    if (preference) localStorage.guideWidth = String(preference)
    else localStorage.removeItem('guideWidth')
  }
  const set = (value: number) => {
    preference = Math.min(max, Math.max(min, value))
    apply()
  }
  let start = 0
  splitter.onpointerdown = (e) => {
    if (e.button !== 0) return
    start = e.clientX + width
    splitter.setPointerCapture(e.pointerId)
    splitter.classList.add('dragging')
  }
  splitter.onpointermove = (e) => {
    if (splitter.hasPointerCapture(e.pointerId)) set(start - e.clientX)
  }
  splitter.onlostpointercapture = () => {
    splitter.classList.remove('dragging')
    save()
  }
  splitter.ondblclick = () => {
    preference = 0
    apply()
    save()
  }
  splitter.onkeydown = (e) => {
    const values: Record<string, number> = {
      ArrowLeft: width + 24,
      ArrowRight: width - 24,
      Home: min,
      End: max,
    }
    if (!Object.hasOwn(values, e.key)) return
    e.preventDefault()
    e.stopPropagation()
    set(values[e.key])
    save()
  }
  apply()
  observer = new ResizeObserver(() => {
    apply()
    reveal()
  })
  observer.observe(grid)
  observer.observe(guide)
}
