import { begins, csv, slidesCsv } from '../../../../lib/rules.mjs';
import { member, show } from '../../../../lib/session.js';

export async function GET(request, { params }) {
  const user = await member('shepherd'), { id } = await params;
  const { r, reports } = await show(async s => { const r = await s.round(user, id); return { r, reports: await s.reportsIn(r.id, true) }; }), ids = new Set(r.places.map(o => o.id));
  const near = reports.filter(x => ids.has(x.org_id));
  return new Response(new URL(request.url).searchParams.has('slides') ? slidesCsv(r.orgs, r.form, near) : csv(r.orgs, r.form, r.period, near), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="SLPUM-${begins(r.period)}-${r.id}.csv"` } });
}
