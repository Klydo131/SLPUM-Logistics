// The way to PostgreSQL. With DATABASE_URL it is a real server, on Supabase or anywhere else.
// Without it, only the practice copy opens: the same PostgreSQL inside this program, in memory.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const home = /* turbopackIgnore: true */ process.cwd(), steps = join(home, 'supabase', 'migrations');
export const migrations = () => readdirSync(steps).filter(f => f.endsWith('.sql')).sort().map(f => readFileSync(join(steps, f), 'utf8'));
// Times come back as text such as 2026-10-08T00:00:00.000Z, days as 2026-10-08, and counts as numbers.
const READ = { 1184: v => new Date(v).toISOString(), 1082: v => v, 20: Number };

export async function connect(address) {
  const { default: pg } = await import('pg');
  const url = new URL(address), near = ['localhost', '127.0.0.1', '[::1]', ''].includes(url.hostname);
  // Encrypted, and only to the server that it claims to be. Supabase signs with its own certificate, which is kept in certs/.
  const ssl = near ? false : { rejectUnauthorized: true, ...(/\.supabase\.(co|com)$/.test(url.hostname) && { ca: readFileSync(join(home, 'certs', 'supabase-ca-2021.crt'), 'utf8') }) };
  url.search = '';
  const pool = new pg.Pool({ connectionString: url.href, ssl, max: Number(process.env.DATABASE_CONNECTIONS ?? 1), idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000,
    types: { getTypeParser: (type, format) => READ[type] ?? pg.types.getTypeParser(type, format) } });
  pool.on('error', error => console.error('A database connection was lost.', error.message));
  return {
    query: async (sql, values) => (await pool.query(sql, values)).rows,
    exec: sql => pool.query(sql),
    async together(work) {
      const client = await pool.connect();
      let broken;
      try {
        await client.query('begin');
        const result = await work(async (sql, values) => (await client.query(sql, values)).rows);
        await client.query('commit');
        return result;
      } catch (error) { await client.query('rollback').catch(e => { broken = e; }); throw error; } finally { client.release(broken); }
    },
    close: () => pool.end(),
  };
}

export async function inMemory() {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = await PGlite.create({ parsers: READ });
  return {
    query: async (sql, values) => (await db.query(sql, values)).rows,
    exec: sql => db.exec(sql),
    together: work => db.transaction(tx => work(async (sql, values) => (await tx.query(sql, values)).rows)),
    close: () => db.close(),
  };
}
