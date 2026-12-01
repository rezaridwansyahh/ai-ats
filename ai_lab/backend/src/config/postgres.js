import pg from 'pg';
import './env.js';

pg.types.setTypeParser(1082, (v) => v);

let pool;

export default function getDb() {
  if (!pool) {
    if (!process.env.AI_LAB_DATABASE_URL) throw new Error('AI_LAB_DATABASE_URL is not set');
    pool = new pg.Pool({ connectionString: process.env.AI_LAB_DATABASE_URL });
    pool.on('error', (err) => console.error('Unexpected PG pool error:', err.message));
  }
  return pool;
}