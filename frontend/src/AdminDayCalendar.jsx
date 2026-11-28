// İşletme paneli > Randevular > Takvim görünümü.
// Seçili günü saat saat, her çalışan ayrı sütunda gösterir.
// Bir randevuya dokununca altında ayrıntısı ve Ertele / İptal düğmeleri açılır.

const PX_PER_MIN = 1.5; // 30 dakika = 45 piksel
const TONES = ['green', 'sun', 'blue', 'plum', 'ink'];

function minutesOf(value) {
  const text = String(value);
  const time = text.includes('T') ? text.slice(11, 16) : text.slice(0, 5);
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function label(minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function AdminDayCalendar({
  dateKey,
  appointments,
  staff,
  dayHours,
  timeOffs,
  serviceNameById,
  selectedId,
  onSelect,
}) {
  const visible = appointments.filter((item) => item.status !== 'CANCELLED');

  // Görünen saat aralığı: çalışma saati + dışında kalan randevular
  let start = 9 * 60;
  let end = 19 * 60;

  if (dayHours && !dayHours.closed) {
    start = minutesOf(dayHours.openTime);
    end = minutesOf(dayHours.closeTime);
  }

  visible.forEach((item) => {
    start = Math.min(start, minutesOf(item.startTime));
    end = Math.max(end, minutesOf(item.endTime));
  });

  start = Math.floor(start / 60) * 60;
  end = Math.ceil(end / 60) * 60;

  const height = (end - start) * PX_PER_MIN;
  const hours = [];

  for (let m = start; m <= end; m += 60) {
    hours.push(m);
  }

  // Sütunlar: çalışanlar (yoksa tek sütun)
  const columns =
    staff.length > 0
      ? staff.map((item, index) => ({
          id: item.id,
          name: item.name,
          tone: TONES[index % TONES.length],
        }))
      : [{ id: null, name: 'Randevular', tone: TONES[0] }];

  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNow = dateKey === todayKey && nowMinutes >= start && nowMinutes <= end;

  // İşletmenin kapalı zamanları (bütün sütunlarda gölgeli)
  const closedBands = timeOffs.map((item) => {
    const from = item.allDay ? start : Math.max(start, minutesOf(item.startTime));
    const to = item.allDay ? end : Math.min(end, minutesOf(item.endTime));
    return { id: item.id, from, to, reason: item.reason };
  });

  return (
    <div className="ap-cal" role="region" aria-label="Günlük takvim">
      <div
        className="ap-cal__grid"
        style={{ gridTemplateColumns: `52px repeat(${columns.length}, minmax(130px, 1fr))` }}
      >
        <div className="ap-cal__corner" />
        {columns.map((column) => (
          <div key={column.id || 'all'} className={`ap-cal__head ap-cal__head--${column.tone}`}>
            {column.name}
          </div>
        ))}

        <div className="ap-cal__hours" style={{ height }}>
          {hours.map((m) => (
            <span key={m} style={{ top: (m - start) * PX_PER_MIN }}>
              {label(m)}
            </span>
          ))}
        </div>

        {columns.map((column) => {
          const items = visible.filter((item) => !column.id || item.staffId === column.id);

          return (
            <div key={column.id || 'all'} className="ap-cal__lane" style={{ height }}>
              {hours.map((m) => (
                <div key={m} className="ap-cal__line" style={{ top: (m - start) * PX_PER_MIN }} />
              ))}

              {closedBands.map((band) => (
                <div
                  key={band.id}
                  className="ap-cal__closed"
                  style={{
                    top: (band.from - start) * PX_PER_MIN,
                    height: Math.max(0, (band.to - band.from) * PX_PER_MIN),
                  }}
                  title={band.reason || 'Kapalı'}
                />
              ))}

              {items.map((item) => {
                const from = minutesOf(item.startTime);
                const to = minutesOf(item.endTime);
                const past = new Date(item.startTime) < now;
                const short = (to - from) * PX_PER_MIN < 40;

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`ap-cal__block ap-cal__block--${column.tone}${
                      past ? ' is-past' : ''
                    }${selectedId === item.id ? ' is-selected' : ''}${short ? ' is-short' : ''}`}
                    style={{
                      top: (from - start) * PX_PER_MIN + 1,
                      height: Math.max(24, (to - from) * PX_PER_MIN - 3),
                    }}
                    onClick={() => onSelect(selectedId === item.id ? null : item.id)}
                    aria-pressed={selectedId === item.id}
                  >
                    <strong>
                      {label(from)} {item.customerName}
                    </strong>
                    {!short && <span>{serviceNameById[item.serviceId] || 'Hizmet'}</span>}
                  </button>
                );
              })}

              {showNow && (
                <div className="ap-cal__now" style={{ top: (nowMinutes - start) * PX_PER_MIN }} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default AdminDayCalendar;
