import { partCsv } from '../../../../lib/share.mjs';
import { member, show } from '../../../../lib/session.js';

export async function GET(request, { params }) {
  const user = await member(), { id } = await params, x = await show(s => s.readShare(user, id)), n = Number(new URL(request.url).searchParams.get('part')), p = x.parts[n];
  if (p?.kind !== 'figures') return new Response('Not found', { status: 404 });
  return new Response(partCsv(p), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="SLPUM-shared-${x.id}-${n + 1}.csv"` } });
}
