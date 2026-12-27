import { NextResponse } from 'next/server'

// In local combined mode Express handles both the session and the CSP.
export async function proxy(request) {
  const api = process.env.RENDER_API_ORIGIN
  if (!api) return NextResponse.next()
  if (request.nextUrl.pathname !== '/login') {
    const token = request.cookies.get('session')?.value
    const login = () => NextResponse.redirect(new URL('/login', request.url))
    if (!token) return login()
    const check = await fetch(api + '/api/auth/me', {
      headers: { cookie: 'session=' + encodeURIComponent(token) },
      cache: 'no-store',
      redirect: 'error',
    })
    if (!check.ok) return login()
  }
  const nonce = crypto.randomUUID().replaceAll('-', '')
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "'",
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
  const headers = new Headers(request.headers)
  headers.set('Content-Security-Policy', policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('Content-Security-Policy', policy)
  response.headers.set('Cache-Control', 'private, no-store')
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  return response
}

export const config = {
  matcher: [
    '/',
    '/daily/:path*',
    '/monthly/:path*',
    '/reminders/:path*',
    '/login',
  ],
}
