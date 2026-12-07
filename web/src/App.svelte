<script>
  import { onMount, tick } from 'svelte'
  import { createDetector } from './detector.js'
  import './annotation.css'
  import { classifyHeadlines } from './lib/classify.js'
  import FloatingHeadlines from './lib/FloatingHeadlines.svelte'

  const sourceURL = 'https://webis.de/data/webis-clickbait-17.html'
  // Edit this to increase the number of headlines per section. (The total number of headlines will be double this value.)
  const perClass = 8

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
  let darkMode = $state(document.documentElement.dataset.theme === 'dark')
  let archiveSize = $state(0)
  /** Every archived headline, used for the faint floating background. */
  let backgroundPool = $state.raw(/** @type {string[]} */ ([]))
  let archiveError = $state(false)
  let scoring = $state(false)
  let scoreError = $state(false)
  /** @type {{ likely: number, possible: number } | null} */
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
      const counts = await detector.scan(current.signal)
      if (request === current) flagged = counts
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
      backgroundPool = [...data.clickbait, ...data.nonClickbait]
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

  /** @param {boolean} enabled */
  function setDarkMode(enabled) {
    darkMode = enabled
    const theme = enabled ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('clickbait-theme', theme)
    } catch {
      // The current page can still switch themes without storage.
    }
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

<FloatingHeadlines pool={backgroundPool} />

<main class="shell">
  <header class="masthead">
    <div>
      <h1>Clickbait News</h1>
      <p>A clickbait detection proof of concept using archived headlines.</p>
    </div>
    <div class="detector-control">
      <div class="detector-brand">
        <img src="/clickbait-icon.png" width="26" height="26" alt="" />
        <strong>Clickbait Detector</strong>
      </div>
      <div class="detector-settings">
        <label class="switch-control">
          <span>Annotations</span>
          <input
            type="checkbox"
            checked={annotations}
            onchange={(event) => showAnnotations(event.currentTarget.checked)}
          />
        </label>
        <label class="switch-control">
          <span>Dark mode</span>
          <input
            type="checkbox"
            checked={darkMode}
            onchange={(event) => setDarkMode(event.currentTarget.checked)}
          />
        </label>
      </div>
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
          {:else if flagged}
            <span>{flagged.likely} likely · {flagged.possible} possible</span>
          {/if}
        </div>
      </div>
      <button type="button" class="shuffle" disabled={!headlines.length} onclick={shuffle}>
        <span aria-hidden="true">↻</span> Shuffle headlines
      </button>
    </div>

    <div class="feed" bind:this={feed}>
      {#if headlines.length}
        <section class="story-list top-stories" aria-labelledby="top-headlines">
          <h3 class="section-label" id="top-headlines">Top headlines</h3>
          {#each headlines.slice(0, perClass) as headline (headline)}
            <article>
              <h4 data-clickbait-headline>{headline}</h4>
            </article>
          {/each}
        </section>
        <section class="story-list" aria-labelledby="more-headlines">
          <h3 class="section-label" id="more-headlines">More headlines</h3>
          {#each headlines.slice(perClass, perClass*2) as headline (headline)}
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
