import first from './protocols'
import routes from './routing'
import waves from './waves'
import walks from './traversals'
import elections from './elections'
import examples from './examples'

export const algorithms = [...first, ...routes, ...examples, ...waves, ...walks, ...elections]
export const forLecture = (number: number) => algorithms.filter((a) => a.lecture === number)
