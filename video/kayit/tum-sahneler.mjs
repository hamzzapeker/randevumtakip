// Tüm sahneleri sırayla kaydeder. Önce demo verisini sıfırlar, sonunda yine sıfırlar.
// Gerekenler: DEMO_ADMIN_PASSWORD ve DB_PASSWORD ortam değişkenleri, çalışan arka uç ve ön yüz.
// Tek sahne: node kayit/tum-sahneler.mjs 5
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { VIDEO_KOK, oturumHazirla, oturumuSil } from './ortak.mjs';

const calistir = (dosya) => {
  const r = spawnSync(process.execPath, [join(VIDEO_KOK, dosya)], { stdio: 'inherit', env: process.env });
  if (r.status !== 0) throw new Error(`${dosya} başarısız oldu`);
};

const istenen = process.argv.slice(2).map(Number);
const sahneler = istenen.length ? istenen : [2, 3, 4, 5, 6, 7, 8, 9, 10];

try {
  calistir('araclar/demo-sifirla.mjs');
  await oturumHazirla();
  for (const no of sahneler) {
    calistir(`kayit/sahne-${String(no).padStart(2, '0')}.mjs`);
  }
} finally {
  oturumuSil();
  calistir('araclar/demo-sifirla.mjs');
}
