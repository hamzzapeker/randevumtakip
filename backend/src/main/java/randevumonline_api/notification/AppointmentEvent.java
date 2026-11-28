package randevumonline_api.notification;

import java.util.UUID;

// Randevuyla ilgili bildirim gerektiren olaylar.
// İşlem (transaction) başarıyla kaydedildikten sonra işlenir.
public record AppointmentEvent(UUID appointmentId, Kind kind) {

    public enum Kind {
        CREATED_BY_CUSTOMER,
        CREATED_BY_BUSINESS,
        CANCELLED_BY_BUSINESS,
        CANCELLED_BY_CUSTOMER,
        RESCHEDULED_BY_BUSINESS
    }
}
