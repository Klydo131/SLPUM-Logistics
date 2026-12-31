// Runs before every page: only our own scripts may run, and only our own pages may send a form.
import { NextResponse } from 'next/server';

export function proxy(request) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    const origin = request.headers.get('origin'), host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return new NextResponse('This form came from another place, so it was not used.', { status: 403 });
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64'), dev = process.env.NODE_ENV === 'development';
  const policy = `default-src 'none'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}; style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`;
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
// studio.html is Open Knots and brings its own, stricter policy.
// Each file is named exactly, so no page address can slip past.
export const config = { matcher: ['/((?!_next/static/|(?:studio\\.html|powerpoint\\.js|icon\\.svg|land\\.svg|bricolage-grotesque\\.woff2|instrument-sans\\.woff2)$).*)'] };
