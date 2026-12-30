import { begins, csv } from '../../../../lib/rules.mjs';
import { member, show } from '../../../../lib/session.js';

export async function GET(_, { params }) {
  const user = await member(), { id } = await params, r = await show(s => s.round(user, id));
  return new Response(csv(r.orgs, r.form, r.period, r.places.map(o => ({ org_id: o.id, at: '', values: {} })), ''), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="SLPUM-${begins(r.period)}-${r.id}-empty.csv"` } });
}
