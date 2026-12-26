import type { Algorithm, Frame } from './types'

// Rows are 1-based within the displayed source, counting blank lines across blocks
// in slide order. Printed statement numbers can restart within a single slide.
// Keys identify the lecture and first slide, independent of catalogue order.
const rows: Record<string, Record<number, number>> = {
  '2.28': { 1: 2, 2: 5, 6: 8, 9: 11 },
  '3.8': { 1: 1, 3: 5, 9: 12, 11: 14, 14: 18 },
  '3.25': { 3: 27, 7: 32, 9: 52, 11: 55, 13: 59, 16: 64, 19: 37, 22: 42, 25: 73, 27: 48 },
  '4.11': { 1: 2, 4: 4, 3: 3 },
  '4.17': { 1: 3, 2: 11, 5: 16, 6: 18 },
  '4.20': { 1: 4, 2: 12, 4: 15, 7: 19, 8: 21 },
  '4.24': { 1: 2, 2: 9, 3: 11, 4: 18, 7: 21, 8: 23 },
  '4.34': { 1: 5, 2: 11, 4: 13 },
  '5.10': { 1: 8, 7: 24, 3: 15, 10: 29, 13: 34 },
  '6.40': { 5: 5, 3: 3 },
  '10.4': { 2: 2, 4: 2, 7: 4 },
  '10.6': { 2: 4, 6: 7, 3: 5, 8: 9 },
  '10.11': { 4: 5, 9: 12, 12: 15, 16: 16, 15: 8 },
  '10.16': { 2: 4, 8: 10, 4: 7 },
  '10.17': { 1: 1, 8: 16, 6: 14, 11: 20 },
  '10.23': { 1: 1, 8: 14, 6: 12, 11: 18 },
  '10.24': { 1: 1, 11: 15, 8: 11, 12: 17 },
  '11.6': { 1: 1, 3: 5, 4: 6, 5: 8 },
  '11.7': { 2: 2, 5: 6, 4: 4 },
  '11.9': { 2: 2, 5: 6, 4: 4 },
  '11.11': { 1: 5, 3: 9, 11: 14, 8: 10 },
  '11.19': { 1: 5, 3: 9, 11: 14, 8: 10 },
  '11.23': { 1: 12, 2: 13, 6: 26, 9: 21, 11: 23, 10: 17 },
  '11.26': { 1: 21, 2: 22, 12: 32, 14: 35, 13: 25 },
  '11.29': { 1: 7, 6: 10, 8: 14, 7: 13 },
  '12.28': { 1: 6, 2: 11, 6: 20, 12: 25 },
  '12.29': { 1: 5, 2: 14, 3: 10, 5: 7 },
  '12.30': { 1: 3, 2: 14, 3: 6, 4: 7, 5: 9 },
  '12.31': { 1: 5, 2: 8, 5: 14, 7: 15, 4: 10, 9: 27 },
  '13.38': { 1: 8, 2: 17, 6: 22, 9: 26, 8: 25, 11: 14, 12: 30 },
  '13.39': { 1: 9, 5: 12, 14: 22, 16: 26, 8: 18, 34: 48, 35: 43, 44: 52, 40: 59, 50: 69, 65: 82, 63: 78 },
  '14.25': { 1: 6, 3: 11, 6: 16, 9: 20, 10: 22, 14: 28, 16: 29, 12: 24 },
  '15.20': { 1: 1, 3: 3, 6: 5, 8: 7 },
  '15.21': { 1: 6, 6: 10, 8: 12 },
}

// The first lecture describes individual message histories instead of handlers.
const dialogs = [
  [0, 1, 0],
  [0, 7, 8, 9, 10, 11],
  [0, 13, 14, 15, 16, 18, 19],
  [0, 45, 46, 47, 49, 50],
  [0, 52, 53, 54, 55, 56, 57, 58],
  [0, 59, 60, 61, 62, 0, 0],
]
export function execution(a: Algorithm, frames: Frame[], step: number, scenario: number) {
  const f = frames[step],
    line = f.line ?? 0
  const key = a.lecture + '.' + a.slides[0]
  const from = f.arrow?.[0],
    to = f.arrow?.[1]
  const final = step === frames.length - 1
  let row: number | undefined = rows[key]?.[line]
  let actor: number | undefined = f.active?.[0] ?? to
  let actors: number[] | undefined
  switch (key) {
    case '1.35':
      row = dialogs[scenario][step]
      actor = [7, 10, 13, 15, 45, 50, 53, 55, 56, 58, 60, 62].includes(row) ? 1 : row ? 0 : undefined
      if ([8, 18, 47].includes(row)) actor = undefined
      break
    case '2.28':
    case '3.8':
      if (final) row = undefined
      if (key === '3.8') actor = line === 3 ? from : line === 14 ? undefined : to
      break
    case '3.25':
      if (final) row = undefined
      if (f.arrow?.[2].includes('×')) {
        row = 68
        actor = undefined
      } else actor = [3, 7, 19, 22, 27].includes(line) ? 0 : [9, 11, 13, 16].includes(line) ? 1 : undefined
      break
    case '4.11':
    case '6.40':
      actor = from ?? f.active?.[0] ?? f.done?.[0]
      break
    case '4.17':
      actor = undefined
      break
    case '4.20':
    case '4.24':
      if (f.arrow) actor = from
      if (line === 2) actor = undefined // every process chooses the same pivot
      break
    case '5.10':
      if (line === 10 || line === 13) actors = f.active
      break
    case '10.6':
      if (final) row = undefined
      if (line === 3 && frames[step + 1]?.line === 8) row = 8
      break
    case '10.11':
      if (line === 12 && to === 0) row = 7
      break
    case '10.16':
      actor = from ?? 0
      break
    case '10.17':
    case '10.23':
    case '10.24':
      if (final) row = undefined
      else if (step > 0 && step <= scenario + 1) row = key === '10.17' ? 8 : 7
      break
    case '11.6':
      actor = 0
      break
    case '11.7':
    case '11.9':
      if (f.arrow) actor = from
      if (key === '11.7' && line === 5 && (step - 1) % 3 === 0) row = 5
      break
    case '11.11':
    case '11.19':
      if (f.arrow) {
        actor = from
        if (step === 1) row = 6
        else if (f.links?.some(([child, parent]) => child === from && parent === to)) row = 17
      }
      break
    case '11.23':
    case '11.26':
    case '11.29': {
      if (f.arrow) actor = from
      const first = key === '11.23' ? 5 : key === '11.26' ? 6 : 3
      if (step === 0) row = first
      if (line === 2 && from === 0) row = first + 1
      if ((line === 9 || line === 12 || (line === 6 && key === '11.29')) && f.links?.length === 1)
        row = key === '11.29' ? 4 : 8
      break
    }
    case '11.36':
      actor = to ?? (final ? 0 : undefined)
      break
    case '12.28':
      if (!step) actor = scenario ? f.labels.length - 1 : 0
      if (line === 10) row = 24
      break
    case '12.29':
    case '12.30':
      if (step === 0)
        actors = f.labels.flatMap((_, i) =>
          scenario === 0 || (scenario === 1 ? i % 2 === 0 : i === 0) ? [i] : [],
        )
      if (final) row = undefined
      else if (line === 3 && key === '12.29' && to !== undefined && f.labels[to] === 'проиграл') row = 11
      break
    case '12.31':
      if (from !== undefined) {
        actor = from
        if (f.labels[from] === 'пассив') row = line === 2 ? 21 : 23
      }
      break
    case '13.38':
    case '14.25':
      if (!step)
        actors = f.labels.flatMap((_, i) =>
          scenario === 0 || i === 0 || (scenario === 1 && i === f.labels.length - 1) ? [i] : [],
        )
      if (final && key === '14.25') {
        actor = frames[step - 1]?.arrow?.[1]
        if (line !== 12) row = undefined
      }
      break
    case '13.39':
      if (final) row = undefined
      if (line === 63) actor = to
      break
    case '15.20':
      if (final) row = undefined
      else if (line === 3 || (!f.arrow && !f.active)) actor = 0
      break
    case '15.21':
      if (!step) actors = scenario ? [0, f.labels.length - 1] : [0]
      if (final) row = undefined
      break
  }
  return { row, actors: actors ?? (actor === undefined ? [] : [actor]) }
}
