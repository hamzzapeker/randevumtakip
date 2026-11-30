package randevumonline_api.notification;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Appointment;
import randevumonline_api.entity.Business;
import randevumonline_api.push.PushService;
import randevumonline_api.repository.AppointmentRepository;
import randevumonline_api.repository.StaffRepository;
import randevumonline_api.service.BusinessClock;
import randevumonline_api.sms.SmsService;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;

// Randevu SMS'lerinin metinleri ve kime gideceği burada belirlenir.
// Her işletmenin bildirim ayarlarına uyulur.
@Service
public class AppointmentNotificationService {

    private static final Locale TR = Locale.forLanguageTag("tr-TR");
    private static final DateTimeFormatter DAY =
            DateTimeFormatter.ofPattern("d MMMM EEEE", TR);
    private static final DateTimeFormatter TIME =
            DateTimeFormatter.ofPattern("HH:mm", TR);

    private final AppointmentRepository appointmentRepository;
    private final StaffRepository staffRepository;
    private final SmsService smsService;
    private final PushService pushService;
    private final BusinessClock businessClock;

    // Müşteri sayfası bağlantısı için (canlıda alan adı olacak)
    @Value("${app.public-base-url:http://localhost:5173}")
    private String publicBaseUrl;

    public AppointmentNotificationService(
            AppointmentRepository appointmentRepository,
            StaffRepository staffRepository,
            SmsService smsService,
            PushService pushService,
            BusinessClock businessClock) {

        this.appointmentRepository = appointmentRepository;
        this.staffRepository = staffRepository;
        this.smsService = smsService;
        this.pushService = pushService;
        this.businessClock = businessClock;
    }

    @Transactional(readOnly = true)
    public void handle(AppointmentEvent event) {
        Appointment appointment = appointmentRepository
                .findById(event.appointmentId())
                .orElse(null);

        if (appointment == null) {
            return;
        }

        Business business = appointment.getBusiness();

        switch (event.kind()) {
            case CREATED_BY_CUSTOMER -> {
                if (business.isSmsConfirmation()) {
                    sendToCustomer(appointment, "BOOKING_CONFIRMED",
                            confirmedText(appointment));
                }

                // Ücretsiz anlık bildirim: bildirimi açmış her cihaza
                pushToOwner(appointment, "Yeni online randevu",
                        appointment.getCustomerName() + ", "
                                + when(appointment.getStartTime()) + ", "
                                + appointment.getService().getName()
                                + staffSuffix(appointment));

                if (business.isNotifyOwner()) {
                    sendToOwner(appointment, "OWNER_NEW_BOOKING",
                            "Yeni online randevu: "
                                    + appointment.getCustomerName() + ", "
                                    + when(appointment.getStartTime()) + ", "
                                    + appointment.getService().getName()
                                    + staffSuffix(appointment) + ".");
                }
            }

            case CREATED_BY_BUSINESS -> {
                // Telefonla alınan randevu: müşteriye önce ücretsiz bildirim
                boolean pushed = pushToCustomer(appointment, "Randevun oluşturuldu",
                        when(appointment.getStartTime()) + ", "
                                + appointment.getService().getName()
                                + staffSuffix(appointment));

                if (!pushed && business.isSmsConfirmation()) {
                    sendToCustomer(appointment, "BOOKING_CONFIRMED",
                            confirmedText(appointment));
                }
            }

            case CANCELLED_BY_BUSINESS -> {
                boolean pushed = pushToCustomer(appointment, "Randevun iptal edildi",
                        business.getName() + ": " + when(appointment.getStartTime())
                                + " randevun iptal edildi. Yeni saat seçmek için dokun.");

                if (!pushed && business.isSmsChanges()) {
                    sendToCustomer(appointment, "BOOKING_CANCELLED",
                            business.getName() + ": "
                                    + when(appointment.getStartTime())
                                    + " randevunuz iptal edildi."
                                    + " Yeni randevu: " + link(business));
                }
            }

            case CANCELLED_BY_CUSTOMER -> {
                pushToOwner(appointment, "Randevu iptal edildi",
                        appointment.getCustomerName() + ", "
                                + when(appointment.getStartTime()) + ", "
                                + appointment.getService().getName()
                                + staffSuffix(appointment)
                                + ". Saat yeniden boş.");

                if (business.isNotifyOwner()) {
                    sendToOwner(appointment, "OWNER_CANCELLED",
                            "Randevu iptal edildi: "
                                    + appointment.getCustomerName() + ", "
                                    + when(appointment.getStartTime()) + ", "
                                    + appointment.getService().getName()
                                    + staffSuffix(appointment)
                                    + ". Saat yeniden bos.");
                }
            }

            case RESCHEDULED_BY_BUSINESS -> {
                boolean pushed = pushToCustomer(appointment, "Randevu saatin değişti",
                        business.getName() + ": Yeni saat "
                                + when(appointment.getStartTime()) + ", "
                                + appointment.getService().getName()
                                + staffSuffix(appointment));

                if (!pushed && business.isSmsChanges()) {
                    sendToCustomer(appointment, "BOOKING_RESCHEDULED",
                            business.getName() + ": Randevunuz "
                                    + when(appointment.getStartTime())
                                    + " olarak degistirildi. Detay: "
                                    + link(business));
                }
            }
        }
    }

    // Hatırlatma (zamanlayıcıdan çağrılır)
    @Transactional(readOnly = true)
    public void sendReminder(UUID appointmentId) {
        Appointment appointment = appointmentRepository
                .findById(appointmentId)
                .orElse(null);

        if (appointment == null || !"BOOKED".equals(appointment.getStatus())) {
            return;
        }

        Business business = appointment.getBusiness();

        String address = business.getAddress() == null
                ? ""
                : " Adres: " + shorten(business.getAddress(), 60) + ".";

        // Önce ücretsiz bildirim; ulaşmazsa ve işletme SMS'i açtıysa SMS
        boolean pushed = pushToCustomer(appointment, "Randevunu unutma",
                business.getName() + ": " + relativeWhen(appointment) + " "
                        + appointment.getService().getName()
                        + staffSuffix(appointment) + "." + address);

        if (pushed || !business.isSmsReminder()) {
            return;
        }

        sendToCustomer(appointment, "REMINDER",
                business.getName() + " hatirlatma: "
                        + relativeWhen(appointment) + " "
                        + appointment.getService().getName()
                        + staffSuffix(appointment)
                        + " randevunuz var." + address
                        + " Iptal: " + link(business));
    }

    // -----------------------------------------------------------------

    private String confirmedText(Appointment appointment) {
        Business business = appointment.getBusiness();

        return business.getName() + ": Randevunuz olusturuldu. "
                + when(appointment.getStartTime()) + ", "
                + appointment.getService().getName()
                + staffSuffix(appointment) + "."
                + " Randevularim: " + link(business);
    }

    private void sendToCustomer(Appointment appointment, String type, String text) {
        smsService.send(
                appointment.getBusiness().getId(),
                appointment.getId(),
                type,
                appointment.getCustomerPhone(),
                text,
                null);
    }

    private void sendToOwner(Appointment appointment, String type, String text) {
        String phone = appointment.getBusiness().getNotifyPhone();

        if (phone == null || phone.isBlank()) {
            return;
        }

        smsService.send(
                appointment.getBusiness().getId(),
                appointment.getId(),
                type,
                phone,
                text,
                null);
    }

    // Müşteriye ücretsiz bildirim. En az bir cihazına ulaştıysa true.
    private boolean pushToCustomer(Appointment appointment, String title, String body) {
        try {
            if (appointment.getCustomer() == null) {
                return false;
            }

            return pushService.sendToCustomer(
                    appointment.getBusiness().getId(),
                    appointment.getCustomer().getId(),
                    title,
                    body,
                    "/" + appointment.getBusiness().getSlug(),
                    "appointment-" + appointment.getId()) > 0;
        } catch (RuntimeException exception) {
            org.slf4j.LoggerFactory.getLogger(AppointmentNotificationService.class)
                    .warn("Müşteriye anlık bildirim gönderilemedi: {}", exception.getMessage());
            return false;
        }
    }

    // Anlık bildirim hata verse bile SMS'ler ve diğer işler etkilenmez
    private void pushToOwner(Appointment appointment, String title, String body) {
        try {
            pushService.sendToBusiness(
                    appointment.getBusiness().getId(),
                    title,
                    body,
                    "/admin",
                    "appointment-" + appointment.getId());
        } catch (RuntimeException exception) {
            org.slf4j.LoggerFactory.getLogger(AppointmentNotificationService.class)
                    .warn("Anlık bildirim gönderilemedi: {}", exception.getMessage());
        }
    }

    // Birden fazla aktif çalışan varsa " (Javad Usta)" ekler
    private String staffSuffix(Appointment appointment) {
        long activeStaff = staffRepository
                .findByBusiness_IdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(
                        appointment.getBusiness().getId())
                .size();

        return activeStaff > 1
                ? " (" + appointment.getStaff().getName() + ")"
                : "";
    }

    // "20 Kasım Perşembe 14:00"
    private static String when(LocalDateTime time) {
        return DAY.format(time) + " " + TIME.format(time);
    }

    // "bugun 14:00", "yarin 14:00" ya da "20 Kasım Perşembe 14:00"
    // "Bugün" işletmenin saatiyle hesaplanır.
    private String relativeWhen(Appointment appointment) {
        LocalDateTime time = appointment.getStartTime();
        LocalDate today = businessClock.today(appointment.getBusiness().getZoneId());

        if (time.toLocalDate().equals(today)) {
            return "bugun " + TIME.format(time);
        }

        if (time.toLocalDate().equals(today.plusDays(1))) {
            return "yarin " + TIME.format(time);
        }

        return when(time);
    }

    private String link(Business business) {
        String base = publicBaseUrl.endsWith("/")
                ? publicBaseUrl.substring(0, publicBaseUrl.length() - 1)
                : publicBaseUrl;

        return base.replaceFirst("^https?://", "") + "/" + business.getSlug();
    }

    private static String shorten(String text, int max) {
        String clean = text.replaceAll("\\s+", " ").trim();
        return clean.length() <= max ? clean : clean.substring(0, max - 3) + "...";
    }
}
