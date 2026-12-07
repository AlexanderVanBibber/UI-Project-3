<script>
  const maxTextLength = 30
  /**
   * Faint headlines that drift up the page behind the main content.
   * Purely decorative: hidden from screen readers and ignores the mouse.
   * @type {{ pool: string[], count?: number }}
   */
  let { pool, count = 14 } = $props()

  /** @typedef {{ id: number, text: string, left: number, y: number, size: number, alpha: number, drift: number, duration: number, delay: number }} Floater */

  /** @type {Floater[]} */
  let floaters = $state([])
  let nextId = 0

  /** @param {boolean} midFlight Start part-way through the animation so the page isn't empty on load. */
  function make(midFlight) {
    const duration = 45 + Math.random() * 45 // seconds to cross the screen
    const originalText = pool[Math.floor(Math.random() * pool.length)]
    let displayText = originalText.substring(0, Math.min(originalText.length, maxTextLength))
    if (originalText.length > displayText.length) {
      displayText += "..."
    }
    return {
      id: nextId++,
      text: displayText,
      left: Math.random() * 85, // vw
      y: Math.random() * 100, // vh, only used when motion is reduced
      size: 14 + Math.random() * 18, // px
      alpha: 0.05 + Math.random() * 0.06,
      drift: (Math.random() - 0.5) * 120, // px of sideways sway
      duration,
      delay: midFlight ? -Math.random() * duration : Math.random() * 6,
    }
  }

  $effect(() => {
    floaters = pool.length ? Array.from({ length: count }, () => make(true)) : []
  })

  /** Swap a finished headline for a fresh one (new id = new element, so the animation restarts). @param {number} id */
  function recycle(id) {
    const index = floaters.findIndex((floater) => floater.id === id)
    if (index !== -1) floaters[index] = make(false)
  }
</script>

<div class="backdrop" aria-hidden="true">
  {#each floaters as floater (floater.id)}
    <span
      class="floater"
      style:left="{floater.left}vw"
      style:font-size="{floater.size}px"
      style:--alpha={floater.alpha}
      style:--drift="{floater.drift}px"
      style:--y="{floater.y}vh"
      style:animation-duration="{floater.duration}s"
      style:animation-delay="{floater.delay}s"
      onanimationend={() => recycle(floater.id)}
    >{floater.text}</span>
  {/each}
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: -1; /* above the page background, below all content */
    overflow: hidden;
    pointer-events: none;
    user-select: none;
  }

  .floater {
    position: absolute;
    top: 0;
    max-width: 60vw;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--ink);
    font: italic 700 1em/1.2 var(--serif);
    letter-spacing: -.02em;
    opacity: 0;
    will-change: transform, opacity;
    animation-name: float;
    animation-timing-function: linear;
    animation-fill-mode: both;
  }

  @keyframes float {
    0% { transform: translate3d(0, 105vh, 0); opacity: 0; }
    12% { opacity: var(--alpha); }
    88% { opacity: var(--alpha); }
    100% { transform: translate3d(var(--drift), -10vh, 0); opacity: 0; }
  }

  @media (prefers-reduced-motion: reduce) {
    .floater {
      animation: none;
      opacity: var(--alpha);
      transform: translateY(var(--y));
    }
  }
</style>
