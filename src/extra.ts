export interface Notes {
  lecture: number
  terms: [string, string][] // term, definition
  sections: { heading: string; text: string; slides: string }[]
  example: { heading: string; text: string }
}
