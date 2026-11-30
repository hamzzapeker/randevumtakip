package randevumonline_api.notification;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

// Her dakika: hatırlatma zamanı gelen randevulara SMS gönderir.
//
// Kurallar:
//  * İşletmede hatırlatma açık ve işletme aktif olmalı.
//  * Randevu saati, işletmenin seçtiği süre (örn. 3 saat) içinde olmalı.
//  * Aynı randevu saati için yalnızca bir kez gönderilir
//    (randevu ertelenirse yeni saat için yeniden gönderilir).
//  * Randevu zaten bu süre içinde alındıysa hatırlatma gönderilmez
//    (müşteri onay SMS'ini yeni aldı).
@Component
public class ReminderJob {

    private static final Logger log = LoggerFactory.getLogger(ReminderJob.class);

    private final JdbcTemplate jdbc;
    private final AppointmentNotificationService notificationService;
    private final Clock clock;

    public ReminderJob(
            JdbcTemplate jdbc,
            AppointmentNotificationService notificationService,
            Clock clock) {

        this.jdbc = jdbc;
        this.notificationService = notificationService;
        this.clock = clock;
    }

    private record Due(UUID id, boolean bookedInsideWindow) {}

    @Scheduled(initialDelay = 30_000, fixedDelay = 60_000)
    public void run() {
        // Zaman anı (timestamptz ile karşılaştırılır; sunucunun saat dilimi önemsiz)
        OffsetDateTime now = OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);

        List<Due> due = jdbc.query(
                "SELECT a.id, "
                        + "  (a.created_at > a.start_time "
                        + "     - make_interval(hours => b.reminder_hours_before)) "
                        + "     AS booked_inside_window "
                        + "FROM appointment a "
                        + "JOIN business b ON b.id = a.business_id "
                        + "WHERE a.status = 'BOOKED' "
                        + "  AND b.status = 'ACTIVE' "
                        // SMS hatırlatması açık ya da müşteri bildirime izin vermiş
                        + "  AND (b.sms_reminder = TRUE "
                        + "       OR EXISTS (SELECT 1 FROM customer_push_subscription s "
                        + "                  WHERE s.business_id = a.business_id "
                        + "                    AND s.customer_id = a.customer_id)) "
                        + "  AND a.start_time > ? "
                        + "  AND a.start_time <= CAST(? AS timestamptz) "
                        + "      + make_interval(hours => b.reminder_hours_before) "
                        + "  AND (a.reminder_sent_for IS NULL "
                        + "       OR a.reminder_sent_for <> a.start_time) "
                        + "LIMIT 200",
                (rs, rowNum) -> new Due(
                        rs.getObject("id", UUID.class),
                        rs.getBoolean("booked_inside_window")),
                now,
                now);

        for (Due item : due) {
            // Önce "bu saat için hatırlatıldı" diye işaretle; başka bir
            // sunucu ya da tekrar çalışma aynı randevuyu ikinci kez göndermesin.
            int claimed = jdbc.update(
                    "UPDATE appointment SET reminder_sent_for = start_time "
                            + "WHERE id = ? AND status = 'BOOKED' "
                            + "AND (reminder_sent_for IS NULL "
                            + "     OR reminder_sent_for <> start_time)",
                    item.id());

            if (claimed != 1 || item.bookedInsideWindow()) {
                continue;
            }

            try {
                notificationService.sendReminder(item.id());
            } catch (RuntimeException exception) {
                log.error("Hatırlatma gönderilemedi ({}): {}",
                        item.id(), exception.getMessage());
            }
        }
    }
}
