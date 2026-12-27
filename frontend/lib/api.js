export async function api(path, method = 'GET', body, signal) {
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, path === 'auth/login' ? 60000 : 20000)
  try {
    const res = await fetch('/api/' + path, {
      signal: controller.signal,
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: JSON.stringify(body),
    })
    if (res.status === 401 && path !== 'auth/login') location.replace('/login')
    const json = await res.json()
    if (!res.ok)
      throw Object.assign(Error(json.error || 'Please try again.'), {
        status: res.status,
        uncertain: res.status >= 502,
      })
    return json.data
  } catch (error) {
    if (signal?.aborted || error.status) throw error
    throw Object.assign(
      Error(
        controller.signal.aborted
          ? 'Request timed out. Check the saved state.'
          : 'Connection interrupted. Check the saved state.',
      ),
      { uncertain: true },
    )
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}
