export interface Notes {
  lecture: number
  terms: [string, string][] // term, definition
  sections: {
    heading: string
    text: string
    slides: string
    questions: number[] // One-based numbers in the matching Practice test.
  }[]
  example: { heading: string; text: string }
}
