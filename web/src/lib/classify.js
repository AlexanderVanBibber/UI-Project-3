/**
 * @param {string[]} texts
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ clickbait: number }[]>}
 */
export async function classifyHeadlines(texts, signal) {
  const timeout = AbortSignal.timeout(70_000)
  const response = await fetch('/api/classify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texts }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!response.ok) throw new Error(`Classifier returned HTTP ${response.status}.`)
  return response.json()
}
