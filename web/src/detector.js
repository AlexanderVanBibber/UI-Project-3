export const CLICKBAIT_THRESHOLD = 0.7
const possibleThreshold = 0.5
const batchSize = 32

/** @param {number | undefined} score @returns {'likely' | 'possible' | null} */
function scoreLevel(score) {
  if (score === undefined || score < possibleThreshold) return null
  return score >= CLICKBAIT_THRESHOLD ? 'likely' : 'possible'
}

/** @param {Element} element */
function headlineOf(element) {
  return element.textContent.trim().replace(/\s+/g, ' ')
}

/** @typedef {{ title: string, score?: number, badge?: HTMLSpanElement }} HeadlineEntry */

/** @param {Element} element @param {HeadlineEntry} entry */
function clearMark(element, entry) {
  element.classList.remove('clickbait-title-highlight')
  element.removeAttribute('data-clickbait-level')
  entry.badge?.remove()
  entry.badge = undefined
}

/** @param {Element} element @param {HeadlineEntry} entry */
function applyMark(element, entry) {
  const { score } = entry
  if (score === undefined) return
  const level = scoreLevel(score)
  if (!level) return

  element.classList.add('clickbait-title-highlight')
  element.setAttribute('data-clickbait-level', level)
  const badge = document.createElement('span')
  badge.dataset.cbBadge = level

  const label = document.createElement('span')
  label.textContent = level === 'likely' ? 'Likely clickbait' : 'Possible clickbait'
  const percent = document.createElement('strong')
  const roundedScore = Math.round(score * 100)
  const displayedScore = level === 'possible'
    ? Math.min(roundedScore, CLICKBAIT_THRESHOLD * 100 - 1)
    : roundedScore
  percent.textContent = `${displayedScore}%`
  badge.append(label, percent)

  element.after(badge)
  entry.badge = badge
}

/**
 * @param {{
 *   root: HTMLElement,
 *   selector: string,
 *   classify: (texts: string[], signal?: AbortSignal) => Promise<unknown>
 * }} options
 */
export function createDetector({ root, selector, classify }) {
  /** @type {Map<Element, HeadlineEntry>} */
  const entries = new Map()
  let visible = true

  /** @param {boolean} next */
  function setVisible(next) {
    if (visible === next) return
    visible = next
    for (const [element, entry] of entries) {
      if (visible) applyMark(element, entry)
      else clearMark(element, entry)
    }
  }

  function clear() {
    for (const [element, entry] of entries) clearMark(element, entry)
    entries.clear()
  }

  /** @param {AbortSignal} [signal] */
  async function scan(signal) {
    for (const [element, entry] of entries) {
      if (root.contains(element) && element.matches(selector) && headlineOf(element) === entry.title) continue
      clearMark(element, entry)
      entries.delete(element)
    }

    /** @type {[Element, HeadlineEntry][]} */
    const pending = []
    for (const element of root.querySelectorAll(selector)) {
      const title = headlineOf(element)
      if (!title) continue
      const entry = entries.get(element) ?? { title }
      entries.set(element, entry)
      if (entry.score === undefined) pending.push([element, entry])
    }

    for (let offset = 0; offset < pending.length; offset += batchSize) {
      signal?.throwIfAborted()
      const batch = pending.slice(offset, offset + batchSize)
      const scores = await classify(batch.map(([, entry]) => entry.title.slice(0, 500)), signal)
      signal?.throwIfAborted()
      if (
        !Array.isArray(scores) ||
        scores.length !== batch.length ||
        scores.some((row) => !Number.isFinite(row?.clickbait) || row.clickbait < 0 || row.clickbait > 1)
      ) {
        throw new Error('The classifier returned unexpected scores.')
      }

      for (const [index, [element, entry]] of batch.entries()) {
        if (!root.contains(element) || entries.get(element) !== entry || headlineOf(element) !== entry.title) continue
        entry.score = scores[index].clickbait
        if (visible) applyMark(element, entry)
      }
    }

    const counts = { likely: 0, possible: 0 }
    for (const { score } of entries.values()) {
      const level = scoreLevel(score)
      if (level) counts[level]++
    }
    return counts
  }

  return { scan, setVisible, clear }
}
