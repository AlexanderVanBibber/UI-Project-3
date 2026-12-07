<script>
  import { onMount, tick } from 'svelte'
  import { CLICKBAIT_THRESHOLD, createDetector } from './detector.js'
  import './annotation.css'
  import { classifyHeadlines } from './lib/classify.js'

  const sourceURL = 'https://webis.de/data/webis-clickbait-17.htm'
  const perClass = 4
  const thresholdPercent = Math.round(CLICKBAIT_THRESHOLD * 100)

  /** @type {{ clickbait: string[], nonClickbait: string[] } | undefined} */
  let archive
  /** @type {HTMLElement | undefined} */
  let feed = $state()
  /** @type {string[]} */
  let headlines = $state([])
  let detector
  /** @type {AbortController | undefined} */
  let request
  let annotations = $state(true)
  let archiveSize = $state(0)
  let archiveError = $state(false)
  let scoring = $state(false)
  let scoreError = $state(false)
  /** @type {number | null} */
  let flagged = $state(null)

  /** @template T @param {T[]} values @param {number} count */
  function sample(values, count) {
    const remaining = values.slice()
    for (let index = 0; index < count; index++) {
      const next = index + Math.floor(Math.random() * (remaining.length - index))
      const picked = remaining[next]
      remaining[next] = remaining[index]
      remaining[index] = picked
    }
    return remaining.slice(0, count)
  }

  async function scoreFeed() {
    if (!detector) return
    request?.abort()
    const current = new AbortController()
    request = current
    scoring = true
    scoreError = false
    flagged = null
    await tick()

    try {
      current.signal.throwIfAborted()
      const count = await detector.scan(current.signal)
      if (request === current) flagged = count
    } catch {
      if (request === current && !current.signal.aborted) scoreError = true
    } finally {
      if (request === current) scoring = false
    }
  }

  async function shuffle() {
    if (!archive) return
    request?.abort()
    detector?.clear()
    const previous = new Set(headlines)
    const clickbait = sample(archive.clickbait.filter((title) => !previous.has(title)), perClass)
    const nonClickbait = sample(archive.nonClickbait.filter((title) => !previous.has(title)), perClass)
    headlines = sample([...clickbait, ...nonClickbait], clickbait.length + nonClickbait.length)
    await scoreFeed()
  }

  async function loadArchive() {
    archiveError = false
    try {
      const response = await fetch('/headlines.json')
      if (!response.ok) throw new Error('Could not load the headline archive.')
      const data = await response.json()
      if (
        !Array.isArray(data.clickbait) || data.clickbait.length < 2 * perClass ||
        !Array.isArray(data.nonClickbait) || data.nonClickbait.length < 2 * perClass
      ) throw new Error('Invalid headline archive.')
      archive = data
      archiveSize = data.clickbait.length + data.nonClickbait.length
      void shuffle()
    } catch {
      archiveError = true
    }
  }

  /** @param {boolean} visible */
  function showAnnotations(visible) {
    annotations = visible
    detector?.setVisible(visible)
  }

  onMount(() => {
    if (feed) {
      detector = createDetector({
        root: feed,
        selector: '[data-clickbait-headline]',
        classify: classifyHeadlines,
      })
    }
    void loadArchive()
    return () => {
      request?.abort()
      detector?.clear()
    }
  })
</script>

<main class="shell">
  <header class="masthead">
    <div>
      <h3>Clickbait News</h3>
      <p>A clickbait detection proof of concept using archived headlines.</p>
    </div>
    <div class="detector-control">
      <div class="detector-brand">
        <img src="/clickbait-icon.png" width="26" height="26" alt="" />
        <strong>Clickbait Detector</strong>
      </div>
      <label class="visibility-control">
        <span>Annotations</span>
        <input
          type="checkbox"
          checked={annotations}
          onchange={(event) => showAnnotations(event.currentTarget.checked)}
        />
      </label>
    </div>
  </header>

  <section class="edition" aria-labelledby="edition-title">
    <div class="edition-heading">
      <div>
        <h2 id="edition-title">Headlines</h2>
        <div class="edition-status" role="status">
          {#if archiveError}
            <span>The headline archive couldn’t load.</span>
            <button type="button" class="text-button" onclick={loadArchive}>Retry</button>
          {:else if !headlines.length}
            <span>Loading the headline archive…</span>
          {:else if scoring}
            <span>Scoring {headlines.length} headlines…</span>
          {:else if scoreError}
            <span>The classifier couldn’t return scores.</span>
            <button type="button" class="text-button" onclick={scoreFeed}>Retry</button>
          {:else if flagged !== null}
            <span>{flagged} of {headlines.length} flagged at {thresholdPercent}% or higher</span>
          {/if}
        </div>
      </div>
      <button type="button" class="shuffle" disabled={!headlines.length} onclick={shuffle}>
        <span aria-hidden="true">↻</span> Shuffle headlines
      </button>
    </div>

    <div class="feed" bind:this={feed}>
      {#if headlines.length}
        <section class="more-stories" aria-label="Top headlines">
          <h1 class="section-label">Top headlines</h1>
          {#each headlines.slice(0, 3) as headline, index (headline)}
            <article class:lead={index === 0}>
              <h3 data-clickbait-headline>{headline}</h3>
            </article>
          {/each}
        </section>
        <section class="more-stories" aria-label="More headlines">
          <h1 class="section-label">More headlines</h1>
          {#each headlines.slice(3) as headline (headline)}
            <article>
              <h4 data-clickbait-headline>{headline}</h4>
            </article>
          {/each}
        </section>
      {/if}
    </div>
  </section>

  <footer>
    <a href={sourceURL}>Headline dataset</a>
    {#if archiveSize}
      <span>{archiveSize.toLocaleString('en-US')} archived headlines</span>
    {/if}
  </footer>
</main>
