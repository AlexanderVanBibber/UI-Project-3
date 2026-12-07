import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import deployment from './vercel.json' with { type: 'json' }

const classifierRoute = deployment.rewrites.find(({ source }) => source === '/api/classify')

export default defineConfig(() => {
  const endpoint = new URL(process.env.CLASSIFIER_URL || classifierRoute.destination)
  const proxy = {
    [classifierRoute.source]: {
      target: endpoint.origin,
      changeOrigin: true,
      rewrite: () => endpoint.pathname + endpoint.search,
    },
  }

  return {
    plugins: [svelte()],
    server: { proxy },
    preview: { proxy },
  }
})
