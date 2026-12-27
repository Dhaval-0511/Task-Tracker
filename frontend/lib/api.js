export async function api(path, method = 'GET', body) {
  const res = await fetch('/api/' + path, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: JSON.stringify(body),
  })
  if (res.status === 401 && path !== 'auth/login') location.replace('/login')
  const json = await res.json()
  if (!res.ok) throw Error(json.error || 'Please try again.')
  return json.data
}
