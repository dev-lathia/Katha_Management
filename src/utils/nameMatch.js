/**
 * Name matching helpers for spotting already-registered guests.
 *
 * Gujarati names are often typed with different matras / letters for the same
 * sound (e.g. ધીરુ vs ધિરૂ, ભાઈ vs ભાઇ, ગાબાણી vs ગાબાની). `foldName` maps those
 * variants onto one form so they compare equal.
 */

// Character → replacement ('' removes it)
const GUJARATI_FOLD = {
  // Vowel signs (matras): short/long pairs treated as the same sound
  'ી': 'િ',
  'ૂ': 'ુ',
  'ૈ': 'ે',
  'ૌ': 'ો',
  'ૃ': 'ુ',
  // Independent vowels
  'ઈ': 'ઇ',
  'ઊ': 'ઉ',
  'ઐ': 'એ',
  'ઔ': 'ઓ',
  // Nasal marks and nukta are often skipped or added
  'ં': '',
  'ઁ': '',
  '઼': '',
  // Commonly interchanged consonants
  'ણ': 'ન',
  'શ': 'સ',
  'ષ': 'સ',
  'ળ': 'લ',
}

/** Same Unicode form, lower-case, punctuation → space, single spaces. */
export function normName(s) {
  return (s || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.,\-_/()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** normName + no spaces: exact same name ignoring spacing, case and punctuation. */
export function compactName(s) {
  return normName(s).replace(/ /g, '')
}

/** Spelling-tolerant key: folds Gujarati matra / letter variants (keeps spaces). */
export function foldName(s) {
  return Array.from(normName(s))
    .map((ch) => (ch in GUJARATI_FOLD ? GUJARATI_FOLD[ch] : ch))
    .join('')
}

/**
 * Find registered guests whose names match what is being typed.
 * @returns {{ exact: object[], spelling: object[], similar: object[] }}
 *   exact    – identical name (ignoring spaces / case / punctuation)
 *   spelling – same name with a different Gujarati spelling (ધીરુ / ધિરૂ)
 *   similar  – contains the typed text or all its words (for suggestions)
 */
export function findNameMatches(typed, mehmans = [], { limit = 6, minLength = 2 } = {}) {
  const q = normName(typed)
  if (q.length < minLength) return { exact: [], spelling: [], similar: [] }

  const qCompact = q.replace(/ /g, '')
  const qFold = foldName(typed)
  const qFoldCompact = qFold.replace(/ /g, '')
  const qWords = qFold.split(' ')

  const exact = []
  const spelling = []
  const similar = []
  mehmans.forEach((m) => {
    const n = normName(m.name)
    if (!n) return
    if (n.replace(/ /g, '') === qCompact) {
      exact.push(m)
      return
    }
    const f = foldName(m.name)
    if (f.replace(/ /g, '') === qFoldCompact) spelling.push(m)
    else if (f.includes(qFold) || qWords.every((w) => f.includes(w))) similar.push(m)
  })
  return { exact, spelling, similar: similar.slice(0, limit) }
}
