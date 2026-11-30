// Demo işletmenin verisini ilk haline döndürür (yalnızca yerel geliştirme veritabanı).
// Veritabanı şifresi DB_PASSWORD ortam değişkeninden okunur.
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.DB_PASSWORD) {
  console.error('DB_PASSWORD ortam değişkeni tanımlı değil.');
  process.exit(1);
}
// psql yolu: PSQL ortam değişkeni, yoksa PostgreSQL 18'in varsayılan kurulum yeri, yoksa PATH
const varsayilan = 'C:/Program Files/PostgreSQL/18/bin/psql.exe';
const psql = process.env.PSQL || (existsSync(varsayilan) ? varsayilan : 'psql');
const r = spawnSync(psql, ['-h', 'localhost', '-U', 'postgres', '-d', 'randevumonline', '-v', 'ON_ERROR_STOP=1', '-q', '-f', join(kok, 'demo-veri.sql')], {
  env: { ...process.env, PGPASSWORD: process.env.DB_PASSWORD, PGCLIENTENCODING: 'UTF8' },
  encoding: 'utf8',
});
if (r.error) console.error(r.error.message);
process.stdout.write(r.stdout || '');
process.stderr.write(r.stderr || '');
process.exit(r.status ?? 1);
