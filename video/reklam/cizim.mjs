// Reklam videosu: düz renkli (flat) 2D çizimler. Karakterler ve sahneler SVG olarak üretilir.
// Her fonksiyon bir SVG parçası (string) döndürür; animasyonda zamanla değişen değerler parametredir.

export const RENK = {
  koyuYesil: '#0f3d38',
  yesil: '#0f766e',
  acikYesil: '#d6efe9',
  mercan: '#ef8a6f',
  hardal: '#f2b84b',
  krem: '#fbf3e6',
  murekkep: '#1f2a37',
  beyaz: '#ffffff',
};

// ---------- Yardımcılar ----------
const kol = (noktalar, renk, kalinlik) =>
  `<polyline points="${noktalar.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${renk}" stroke-width="${kalinlik}" stroke-linecap="round" stroke-linejoin="round"/>`;

// Ağız: acik 0 (kapalı) – 1 (tam açık); mutlu ise kapalıyken gülümser
function agiz(x, y, acik, mutlu = true, uzgun = false) {
  if (acik > 0.08 && mutlu && !uzgun) {
    // Gülümseyerek konuşma: üstü düz, altı yuvarlak açık ağız
    const h = 5 + 13 * acik;
    return `<path d="M${x - 15},${y - 2} L${x + 15},${y - 2} Q${x + 14},${y - 2 + h * 1.6} ${x},${y - 2 + h * 1.6} Q${x - 14},${y - 2 + h * 1.6} ${x - 15},${y - 2} Z" fill="#7a2e2e"/>
      <ellipse cx="${x}" cy="${y - 2 + h * 1.25}" rx="7" ry="${Math.max(1.5, h * 0.3)}" fill="#e2777a"/>
      <path d="M${x - 12},${y - 1} L${x + 12},${y - 1}" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>`;
  }
  if (acik > 0.08) {
    const ry = 3 + 11 * acik;
    return `<ellipse cx="${x}" cy="${y + ry * 0.35}" rx="${11 + 2 * acik}" ry="${ry}" fill="#7a2e2e"/>
      <ellipse cx="${x}" cy="${y + ry * 0.9}" rx="${7}" ry="${Math.max(1.5, ry * 0.35)}" fill="#e2777a"/>`;
  }
  if (uzgun) return `<path d="M${x - 12},${y + 6} Q${x},${y - 3} ${x + 12},${y + 6}" fill="none" stroke="#7a2e2e" stroke-width="4" stroke-linecap="round"/>`;
  if (mutlu) return `<path d="M${x - 14},${y} Q${x},${y + 13} ${x + 14},${y}" fill="none" stroke="#7a2e2e" stroke-width="4" stroke-linecap="round"/>`;
  return `<path d="M${x - 10},${y + 3} L${x + 10},${y + 3}" stroke="#7a2e2e" stroke-width="4" stroke-linecap="round"/>`;
}

// Gözler: goz 1 açık, 0 kapalı (göz kırpma), yorgun ise üst kapak yarı iner
function gozler(x1, x2, y, goz = 1, yorgun = false) {
  const tek = (x) => {
    if (goz < 0.15) return `<path d="M${x - 8},${y} Q${x},${y + 5} ${x + 8},${y}" fill="none" stroke="${RENK.murekkep}" stroke-width="3.5" stroke-linecap="round"/>`;
    const ry = 8 * goz;
    let s = `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="${ry}" fill="${RENK.murekkep}"/><circle cx="${x + 2}" cy="${y - 2.5}" r="2" fill="#fff"/>`;
    if (yorgun) s += `<path d="M${x - 10},${y - 1} L${x + 10},${y - 1} L${x + 10},${y - 12} L${x - 10},${y - 12} Z" fill="var(--ten)"/><path d="M${x - 10},${y - 1} L${x + 10},${y - 1}" stroke="${RENK.murekkep}" stroke-width="3" stroke-linecap="round"/>`;
    return s;
  };
  return tek(x1) + tek(x2);
}

// ---------- Eşyalar ----------
export function makas(x, y, aci = 0, acik = 0.5) {
  const a = 8 + acik * 16;
  return `<g transform="translate(${x},${y}) rotate(${aci})">
    <g transform="rotate(${-a})"><path d="M0,0 L58,-4 L58,2 Z" fill="#9aa5b1"/></g>
    <g transform="rotate(${a})"><path d="M0,0 L58,4 L58,-2 Z" fill="#b8c2cc"/></g>
    <circle cx="-14" cy="-9" r="9" fill="none" stroke="${RENK.mercan}" stroke-width="5"/>
    <circle cx="-14" cy="9" r="9" fill="none" stroke="${RENK.mercan}" stroke-width="5"/>
    <circle cx="0" cy="0" r="3.5" fill="#5b6672"/></g>`;
}

export function cepTelefonu(x, y, aci = 0, { olcek = 1, ekran = '#2b3a4a', parlak = false } = {}) {
  return `<g transform="translate(${x},${y}) rotate(${aci}) scale(${olcek})">
    ${parlak ? '<ellipse cx="0" cy="-60" rx="120" ry="110" fill="url(#ekranIsik)"/>' : ''}
    <rect x="-17" y="-32" width="34" height="64" rx="7" fill="${RENK.murekkep}"/>
    <rect x="-13" y="-27" width="26" height="52" rx="4" fill="${ekran}"/></g>`;
}

export function defter(x, y, aci = 0) {
  return `<g transform="translate(${x},${y}) rotate(${aci})">
    <rect x="-44" y="-32" width="88" height="64" rx="5" fill="${RENK.krem}" stroke="#c9b48f" stroke-width="3"/>
    <line x1="0" y1="-32" x2="0" y2="32" stroke="#c9b48f" stroke-width="3"/>
    ${[-16, -4, 8, 20].map((yy) => `<line x1="-36" y1="${yy}" x2="-8" y2="${yy}" stroke="#b9c3cf" stroke-width="3"/><line x1="8" y1="${yy}" x2="36" y2="${yy}" stroke="#b9c3cf" stroke-width="3"/>`).join('')}
    <path d="M-30,-20 L-14,-6 M-14,-20 L-30,-6" stroke="${RENK.mercan}" stroke-width="3"/></g>`;
}

// Çalan telefon: titreşim çizgileri ve bildirim rozeti
export function calanTelefon(x, y, t = 0, { calar = true, rozet = 0 } = {}) {
  const sall = calar ? Math.sin(t * 40) * 6 : 0;
  const halka = (r, g) => `<path d="M${-r},${-r * 0.7} A${r},${r} 0 0,1 ${-r},${r * 0.7}" fill="none" stroke="${RENK.mercan}" stroke-width="5" stroke-linecap="round" opacity="${g}"/>
    <path d="M${r},${-r * 0.7} A${r},${r} 0 0,0 ${r},${r * 0.7}" fill="none" stroke="${RENK.mercan}" stroke-width="5" stroke-linecap="round" opacity="${g}"/>`;
  return `<g transform="translate(${x},${y})">
    ${calar ? halka(52, 0.5 + 0.5 * Math.sin(t * 12)) + halka(72, 0.5 + 0.5 * Math.sin(t * 12 + 1.5)) : ''}
    <g transform="rotate(${sall})"><rect x="-24" y="-42" width="48" height="84" rx="9" fill="${RENK.murekkep}"/>
    <rect x="-19" y="-36" width="38" height="68" rx="5" fill="${calar ? '#3ccf91' : '#2b3a4a'}"/>
    ${calar ? '<path d="M-8,-4 q8,-10 16,0 M-4,4 q4,-5 8,0" stroke="#fff" stroke-width="3" fill="none"/>' : ''}</g>
    ${rozet ? `<circle cx="24" cy="-40" r="16" fill="${RENK.mercan}"/><text x="24" y="-33" font-size="19" font-weight="800" fill="#fff" text-anchor="middle" font-family="Segoe UI, sans-serif">${rozet}</text>` : ''}</g>`;
}

// ---------- Karakterler ----------
// Selin: salon sahibi. Bağlanmış topuz saç, yeşil önlük. Yerel koordinat: (0,0) ayak hizası ortası.
// kollar: { sol: [[omuz],[dirsek],[el]], sag: [...] } – omuzlar sabit (±62,-232)
export function selin({ agizAcik = 0, goz = 1, ifade = 'normal', sol, sag, solEl = '', sagEl = '', bas = 0, govde = 0, bacak = true } = {}) {
  const ten = '#f1c3a1';
  const sac = '#3b2724';
  const yorgun = ifade === 'yorgun';
  const mutlu = ifade === 'mutlu';
  const solKol = sol || [[-62, -228], [-92, -140], [-78, -70]];
  const sagKol = sag || [[62, -228], [92, -140], [78, -70]];
  const kolCiz = (k) => kol(k.slice(0, 2), '#ffffff', 30) + kol(k.slice(1), ten, 24) + `<circle cx="${k[2][0]}" cy="${k[2][1]}" r="14" fill="${ten}"/>`;
  return `<g style="--ten:${ten}" transform="rotate(${govde})">
    ${bacak ? `<rect x="-46" y="-40" width="40" height="190" rx="14" fill="#2f3b4c"/><rect x="6" y="-40" width="40" height="190" rx="14" fill="#2f3b4c"/>
    <ellipse cx="-30" cy="152" rx="30" ry="13" fill="${RENK.murekkep}"/><ellipse cx="30" cy="152" rx="30" ry="13" fill="${RENK.murekkep}"/>` : ''}
    ${kolCiz(solKol)}
    <path d="M-70,-226 Q0,-250 70,-226 L58,-30 Q0,-14 -58,-30 Z" fill="#ffffff"/>
    <path d="M-48,-196 L48,-196 L58,-20 Q0,-6 -58,-20 Z" fill="${RENK.yesil}"/>
    <path d="M-48,-196 L-34,-232 M48,-196 L34,-232" stroke="${RENK.yesil}" stroke-width="7"/>
    <rect x="-30" y="-140" width="60" height="34" rx="6" fill="#0c5f58"/>
    ${makas(-8, -128, 70, 0.2)}
    <rect x="-14" y="-258" width="28" height="34" rx="10" fill="${ten}"/>
    <g transform="rotate(${bas}, 0, -250)">
      <circle cx="0" cy="-392" r="34" fill="${sac}"/>
      <ellipse cx="0" cy="-318" rx="64" ry="72" fill="${sac}"/>
      <ellipse cx="-58" cy="-312" rx="11" ry="15" fill="${ten}"/><ellipse cx="58" cy="-312" rx="11" ry="15" fill="${ten}"/>
      <ellipse cx="0" cy="-306" rx="56" ry="64" fill="${ten}"/>
      <path d="M-60,-318 Q-50,-382 0,-378 Q52,-380 60,-322 Q34,-350 6,-344 Q-30,-356 -60,-318 Z" fill="${sac}"/>
      <circle cx="-34" cy="-286" r="11" fill="#ee9f8f" opacity=".55"/><circle cx="34" cy="-286" r="11" fill="#ee9f8f" opacity=".55"/>
      <path d="M-34,${yorgun ? -334 : -338} L-14,${yorgun ? -330 : -340} M14,${yorgun ? -330 : -340} L34,${yorgun ? -334 : -338}" stroke="${sac}" stroke-width="5" stroke-linecap="round"/>
      ${gozler(-24, 24, -314, goz, yorgun)}
      <path d="M0,-306 Q-5,-292 2,-290" fill="none" stroke="#d89a7c" stroke-width="3" stroke-linecap="round"/>
      ${agiz(0, -272, agizAcik, mutlu || ifade === 'normal', yorgun)}
      ${yorgun ? '<path d="M50,-350 q8,14 0,20 q-8,-6 0,-20 Z" fill="#8fd3ff"/>' : ''}
    </g>
    ${kolCiz(sagKol)}
    ${solEl}${sagEl}
  </g>`;
}

// Ayşe: müşteri. Uzun dalgalı saç, hardal kazak. Oturur pozda (kanepe). (0,0) kalça hizası ortası.
export function ayse({ agizAcik = 0, goz = 1, ifade = 'mutlu', bas = 0, telefonParlak = true, ekran = '#2b3a4a', parmak = 0 } = {}) {
  const ten = '#c98f6b';
  const sac = '#7a3b2e';
  return `<g style="--ten:${ten}">
    <path d="M-60,-8 L120,-8 L120,36 L-60,36 Z" fill="#3a4a63"/>
    <rect x="92" y="-8" width="40" height="150" rx="16" fill="#3a4a63"/>
    <ellipse cx="120" cy="146" rx="32" ry="13" fill="#e8e2d6"/>
    <path d="M-66,-230 Q0,-252 66,-230 L60,6 Q0,18 -60,6 Z" fill="${RENK.hardal}"/>
    <path d="M-30,-232 Q0,-214 30,-232" fill="none" stroke="#d99a2b" stroke-width="6"/>
    ${kol([[-58, -220], [-80, -130], [-6, -120]], RENK.hardal, 30)}
    ${kol([[58, -220], [80, -130], [14, -122]], RENK.hardal, 30)}
    <rect x="-14" y="-262" width="28" height="36" rx="10" fill="${ten}"/>
    <g transform="rotate(${bas}, 0, -250)">
      <path d="M-70,-320 Q-82,-220 -60,-180 Q-40,-170 -30,-200 L30,-200 Q40,-170 60,-180 Q82,-220 70,-320 Z" fill="${sac}"/>
      <ellipse cx="0" cy="-310" rx="55" ry="63" fill="${ten}"/>
      <path d="M-64,-306 Q-60,-388 2,-384 Q62,-386 66,-302 Q40,-350 -8,-348 Q-42,-344 -64,-306 Z" fill="${sac}"/>
      <circle cx="-32" cy="-284" r="10" fill="#e07f6a" opacity=".45"/><circle cx="32" cy="-284" r="10" fill="#e07f6a" opacity=".45"/>
      <path d="M-34,-338 Q-24,-344 -14,-338 M14,-338 Q24,-344 34,-338" fill="none" stroke="${sac}" stroke-width="5" stroke-linecap="round"/>
      ${gozler(-22, 22, -314, goz)}
      <path d="M0,-306 Q-5,-292 2,-290" fill="none" stroke="#a86d50" stroke-width="3" stroke-linecap="round"/>
      ${agiz(0, -272, agizAcik, ifade === 'mutlu')}
    </g>
    ${cepTelefonu(4, -138, -8, { parlak: telefonParlak, ekran })}
    <circle cx="-6" cy="-122" r="14" fill="${ten}"/><circle cx="14" cy="${-124 - 7 * parmak}" r="14" fill="${ten}"/>
  </g>`;
}

// Salondaki müşteri (arkadan): koltuk, pelerin, baş
export function koltuktakiMusteri(x, y) {
  return `<g transform="translate(${x},${y})">
    <rect x="-20" y="40" width="40" height="120" fill="#5b6672"/>
    <rect x="-90" y="150" width="180" height="18" rx="9" fill="#5b6672"/>
    <rect x="-95" y="-120" width="190" height="170" rx="40" fill="#22303f"/>
    <path d="M-110,40 Q-100,-150 0,-160 Q100,-150 110,40 Z" fill="#b9d7e8"/>
    <path d="M-30,-152 Q0,-140 30,-152" fill="none" stroke="#8fb4c8" stroke-width="6"/>
    <ellipse cx="0" cy="-205" rx="52" ry="58" fill="#5a3a2c"/>
    <path d="M-50,-200 Q-56,-150 -30,-140 L30,-140 Q56,-150 50,-200" fill="#5a3a2c"/></g>`;
}

// ---------- Arka planlar ----------
export function salonArka({ gece = false } = {}) {
  return `<rect width="1920" height="1080" fill="#f6e3dc"/>
    <rect y="760" width="1920" height="320" fill="#e7c9b9"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<line x1="${i * 260 - 40}" y1="760" x2="${i * 260 - 200}" y2="1080" stroke="#d9b8a6" stroke-width="4"/>`).join('')}
    <rect y="752" width="1920" height="14" fill="#d9b8a6"/>
    <rect x="1040" y="150" width="380" height="520" rx="190" fill="#d9b38c"/>
    <rect x="1062" y="172" width="336" height="476" rx="168" fill="#cfe6ee"/>
    <path d="M1140,240 L1300,560 M1190,230 L1330,500" stroke="#ffffff" stroke-width="18" opacity=".55" stroke-linecap="round"/>
    <rect x="980" y="640" width="500" height="34" rx="8" fill="#c99a73"/>
    <rect x="1000" y="674" width="460" height="90" fill="#b9875f"/>
    <rect x="1540" y="250" width="240" height="14" rx="7" fill="#c99a73"/>
    <rect x="1560" y="190" width="34" height="60" rx="8" fill="${RENK.mercan}"/><rect x="1606" y="206" width="30" height="44" rx="8" fill="${RENK.yesil}"/><rect x="1648" y="180" width="26" height="70" rx="8" fill="${RENK.hardal}"/>
    <path d="M1720,250 q-30,-70 0,-110 q30,40 0,110 Z M1720,250 q-60,-40 -50,-90 q40,20 50,90 Z" fill="#5fa58e"/>
    <circle cx="330" cy="230" r="70" fill="#ffffff" stroke="#c99a73" stroke-width="10"/>
    <line x1="330" y1="230" x2="330" y2="185" stroke="${RENK.murekkep}" stroke-width="7" stroke-linecap="round"/>
    <line x1="330" y1="230" x2="362" y2="242" stroke="${RENK.murekkep}" stroke-width="6" stroke-linecap="round"/>
    <rect x="120" y="560" width="300" height="200" rx="14" fill="#c99a73"/>
    <rect x="100" y="540" width="340" height="30" rx="10" fill="#b9875f"/>
    <text x="270" y="680" font-family="Segoe UI, sans-serif" font-size="40" font-weight="800" fill="#f6e3dc" text-anchor="middle">SERENZA</text>
    ${gece ? '<rect width="1920" height="1080" fill="#0b1630" opacity=".55"/>' : ''}`;
}

export function geceOdasi() {
  return `<rect width="1920" height="1080" fill="#1d2742"/>
    <rect y="790" width="1920" height="290" fill="#18203a"/>
    <rect x="1300" y="140" width="420" height="400" rx="16" fill="#0e1630" stroke="#2c3a60" stroke-width="16"/>
    <line x1="1510" y1="140" x2="1510" y2="540" stroke="#2c3a60" stroke-width="12"/>
    <circle cx="1620" cy="250" r="54" fill="#f6efc6"/><circle cx="1645" cy="232" r="50" fill="#0e1630"/>
    ${[[1360, 220], [1420, 330], [1560, 420], [1680, 380], [1450, 470], [1380, 400]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#f6efc6"/>`).join('')}
    <defs><radialGradient id="lambaIsik"><stop offset="0" stop-color="#ffd27a" stop-opacity=".38"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient><radialGradient id="ekranIsik"><stop offset="0" stop-color="#bfe8ff" stop-opacity=".35"/><stop offset="1" stop-color="#bfe8ff" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="380" cy="420" rx="340" ry="360" fill="url(#lambaIsik)"/>
    <rect x="370" y="380" width="20" height="420" fill="#4a5677"/>
    <path d="M300,380 L460,380 L420,260 L340,260 Z" fill="#f2b84b"/>
    <rect x="600" y="560" width="820" height="230" rx="60" fill="#2d6b66"/>
    <rect x="560" y="620" width="120" height="230" rx="50" fill="#26605b"/>
    <rect x="1340" y="620" width="120" height="230" rx="50" fill="#26605b"/>
    <rect x="640" y="690" width="740" height="120" rx="30" fill="#327a74"/>
    <rect x="1150" y="600" width="150" height="110" rx="26" fill="${RENK.mercan}" transform="rotate(-10 1225 655)"/>`;
}

export function sabahResepsiyon() {
  return `<rect width="1920" height="1080" fill="#fff1dc"/>
    <rect x="120" y="120" width="460" height="500" rx="20" fill="#cdeaf2" stroke="#e7cfa8" stroke-width="18"/>
    <circle cx="440" cy="260" r="70" fill="#ffd86b"/>
    <path d="M140,520 q120,-80 220,0 q100,-70 200,0 L560,600 L140,600 Z" fill="#a9d8b8"/>
    <line x1="350" y1="120" x2="350" y2="620" stroke="#e7cfa8" stroke-width="12"/>
    <rect y="770" width="1920" height="310" fill="#f0d9b5"/>
    <rect x="560" y="700" width="1100" height="40" rx="10" fill="#b9875f"/>
    <rect x="600" y="740" width="1020" height="340" fill="#c99a73"/>
    <path d="M1700,700 q-40,-90 0,-150 q40,60 0,150 Z M1700,700 q-80,-50 -70,-120 q55,25 70,120 Z M1700,700 q80,-50 70,-120 q-55,25 -70,120 Z" fill="#5fa58e"/>
    <rect x="1660" y="690" width="80" height="80" rx="10" fill="${RENK.mercan}"/>`;
}

// Dizüstü bilgisayar: ekranına gerçek panel görüntüsü (görüntü yolu ya da data URI) yerleşir
export function dizustu(x, y, olcek, goruntu) {
  return `<g transform="translate(${x},${y}) scale(${olcek})">
    <rect x="-330" y="-410" width="660" height="410" rx="18" fill="#2b3442"/>
    <rect x="-314" y="-394" width="628" height="354" fill="#fff"/>
    ${goruntu ? (goruntu.startsWith('#') ? `<use href="${goruntu}" x="-314" y="-394" width="628" height="354"/>` : `<image href="${goruntu}" x="-314" y="-394" width="628" height="354" preserveAspectRatio="xMidYMid slice"/>`) : ''}
    <path d="M-390,0 L390,0 L360,26 L-360,26 Z" fill="#9aa5b1"/>
    <rect x="-60" y="0" width="120" height="8" rx="4" fill="#7b8794"/></g>`;
}

// Kahve kupası ve buharı
export function kupa(x, y, t = 0) {
  const b = (dx, f) => `<path d="M${dx},-50 q-12,-20 0,-40 q12,-20 0,-40" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="${0.5 + 0.4 * Math.sin(t * 3 + f)}"/>`;
  return `<g transform="translate(${x},${y})">${b(-10, 0)}${b(14, 2)}
    <rect x="-34" y="-50" width="68" height="70" rx="12" fill="${RENK.yesil}"/>
    <path d="M34,-34 q28,0 28,20 q0,20 -28,20" fill="none" stroke="${RENK.yesil}" stroke-width="10"/></g>`;
}

// Logo ve adres kartı
export function logoKarti(x, y, gorunurluk = 1) {
  return `<g transform="translate(${x},${y})" opacity="${gorunurluk}">
    <rect x="-380" y="-110" width="760" height="220" rx="36" fill="${RENK.koyuYesil}" opacity=".94"/>
    <rect x="-330" y="-62" width="124" height="124" rx="30" fill="#e9f5f2"/>
    <text x="-268" y="22" font-family="Segoe UI, sans-serif" font-size="56" font-weight="800" fill="#0f5f56" text-anchor="middle">RT</text>
    <text x="-170" y="-6" font-family="Segoe UI, sans-serif" font-size="64" font-weight="700" fill="#fff">RandevumTakip</text>
    <text x="-168" y="56" font-family="Segoe UI, sans-serif" font-size="40" font-weight="600" fill="#bfe3dc">randevumtakip.com</text></g>`;
}

// Dijital duvar saati (gece/sabah vurgusu)
export function dijitalSaat(x, y, metin, { gece = false } = {}) {
  return `<g transform="translate(${x},${y})">
    <rect x="-110" y="-46" width="220" height="92" rx="18" fill="${gece ? '#0e1630' : '#ffffff'}" stroke="${gece ? '#2c3a60' : '#e7cfa8'}" stroke-width="8"/>
    <text x="0" y="22" font-family="Segoe UI, sans-serif" font-size="58" font-weight="700" fill="${gece ? '#ffd27a' : RENK.yesil}" text-anchor="middle">${metin}</text></g>`;
}

// Ek pencere (dikey kadrajda gece göğü görünsün diye)
export function geceCamı(x, y) {
  return `<g transform="translate(${x},${y})">
    <rect x="0" y="0" width="240" height="230" rx="14" fill="#0e1630" stroke="#2c3a60" stroke-width="14"/>
    <circle cx="160" cy="80" r="40" fill="#f6efc6"/><circle cx="180" cy="66" r="37" fill="#0e1630"/>
    <circle cx="50" cy="60" r="4" fill="#f6efc6"/><circle cx="90" cy="170" r="4" fill="#f6efc6"/><circle cx="190" cy="180" r="3" fill="#f6efc6"/></g>`;
}

// Güneş (dikey kadrajda sabah vurgusu)
export function gunes(x, y, t = 0) {
  const isin = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + t * 0.4;
    return `<line x1="${Math.cos(a) * 62}" y1="${Math.sin(a) * 62}" x2="${Math.cos(a) * 84}" y2="${Math.sin(a) * 84}" stroke="#ffc94d" stroke-width="8" stroke-linecap="round"/>`;
  }).join('');
  return `<g transform="translate(${x},${y})">${isin}<circle r="50" fill="#ffd86b"/></g>`;
}
