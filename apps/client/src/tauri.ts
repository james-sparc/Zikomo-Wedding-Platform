import type { Router } from 'expo-router'

export function isTauri() {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

export async function openTauriAuth(url: string) {
  const { openUrl } = await import('@tauri-apps/plugin-opener')
  await openUrl(url)
}

export async function listenForTauriLinks(router: Router) {
  if (!isTauri()) return () => {}
  const { getCurrent, onOpenUrl } = await import('@tauri-apps/plugin-deep-link')
  const handled = new Set<string>()
  async function handle(raw: string) {
    if (handled.has(raw)) return
    const url = new URL(raw)
    if (url.protocol !== 'zikomo:') return
    handled.add(raw)
    if (url.hostname === 'auth' && url.pathname === '/callback') {
      const { handleAuthUrl } = await import('./auth')
      await handleAuthUrl(raw)
      const recovery = new URLSearchParams(url.hash.slice(1)).get('type') === 'recovery'
      router.replace(recovery ? '/auth/callback?recovery=1' : '/')
    } else if (url.hostname === 'room' && /^\/[a-f0-9]{32}$/i.test(url.pathname)) {
      router.push('/room' + url.pathname)
    } else if (url.hostname === 'join' && /^\/[a-f0-9]{16}$/i.test(url.pathname)) {
      router.push('/join' + url.pathname)
    }
  }
  const receive = (urls: string[]) => { for (const url of urls) void handle(url).catch(() => {}) }
  const unlisten = await onOpenUrl(receive)
  receive((await getCurrent()) ?? [])
  return unlisten
}
