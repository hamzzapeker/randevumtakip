package randevumonline_api.notification;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

// Randevu kaydedildikten SONRA, arka planda SMS gönderir.
// Böylece SMS firması yavaş ya da hatalı olsa bile müşteri beklemez
// ve randevu kaydı etkilenmez.
@Component
public class AppointmentNotificationListener {

    private static final Logger log =
            LoggerFactory.getLogger(AppointmentNotificationListener.class);

    private final AppointmentNotificationService notificationService;

    public AppointmentNotificationListener(
            AppointmentNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @Async
    @TransactionalEventListener(fallbackExecution = true)
    public void on(AppointmentEvent event) {
        try {
            notificationService.handle(event);
        } catch (RuntimeException exception) {
            log.error("Randevu bildirimi işlenemedi ({}): {}",
                    event.kind(), exception.getMessage());
        }
    }
}
