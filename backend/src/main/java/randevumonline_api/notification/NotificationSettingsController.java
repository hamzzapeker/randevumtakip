package randevumonline_api.notification;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.SmsMessage;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.SmsMessageRepository;
import randevumonline_api.service.AdminAccessService;
import randevumonline_api.service.CustomerAuthService;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

// İşletme paneli: bildirim (SMS) ayarları ve gönderilen mesajların geçmişi.
// Yalnızca o işletmenin yöneticisi erişebilir.
@RestController
public class NotificationSettingsController {

    private final BusinessRepository businessRepository;
    private final SmsMessageRepository smsMessageRepository;
    private final AdminAccessService adminAccessService;

    // "console" = test modu: SMS gerçekten gönderilmez, yalnızca kaydedilir
    @Value("${app.sms.provider:console}")
    private String smsProvider;

    public NotificationSettingsController(
            BusinessRepository businessRepository,
            SmsMessageRepository smsMessageRepository,
            AdminAccessService adminAccessService) {

        this.businessRepository = businessRepository;
        this.smsMessageRepository = smsMessageRepository;
        this.adminAccessService = adminAccessService;
    }

    // -----------------------------------------------------------------
    // 1) Ayarları getir
    // -----------------------------------------------------------------
    @GetMapping("/api/businesses/{businessId}/notification-settings")
    public ResponseEntity<?> get(
            @PathVariable UUID businessId,
            HttpServletRequest request) {

        ResponseEntity<Map<String, String>> denied =
                adminAccessService.check(request, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(toResponse(requireBusiness(businessId)));
    }

    // -----------------------------------------------------------------
    // 2) Ayarları kaydet
    // -----------------------------------------------------------------
    @PutMapping("/api/businesses/{businessId}/notification-settings")
    @Transactional
    public ResponseEntity<?> update(
            @PathVariable UUID businessId,
            @RequestBody SettingsInput input,
            HttpServletRequest request) {

        ResponseEntity<Map<String, String>> denied =
                adminAccessService.check(request, businessId);

        if (denied != null) {
            return denied;
        }

        if (input == null) {
            throw new IllegalArgumentException("Ayarlar boş olamaz.");
        }

        Integer hours = input.reminderHoursBefore();

        if (hours == null || hours < 1 || hours > 48) {
            throw new IllegalArgumentException(
                    "Hatırlatma süresi 1 ile 48 saat arasında olmalı.");
        }

        boolean notifyOwner = Boolean.TRUE.equals(input.notifyOwner());

        String notifyPhone = null;

        if (input.notifyPhone() != null && !input.notifyPhone().isBlank()) {
            // Yalnızca cep telefonu (SMS gidebilsin): +905xxxxxxxxx
            notifyPhone = CustomerAuthService.normalizePhone(input.notifyPhone());
        }

        if (notifyOwner && notifyPhone == null) {
            throw new IllegalArgumentException(
                    "Yeni randevu bildirimi için cep telefonu numaranı yaz.");
        }

        Business business = requireBusiness(businessId);

        business.setSmsConfirmation(Boolean.TRUE.equals(input.smsConfirmation()));
        business.setSmsChanges(Boolean.TRUE.equals(input.smsChanges()));
        business.setSmsReminder(Boolean.TRUE.equals(input.smsReminder()));
        business.setReminderHoursBefore(hours);
        business.setNotifyOwner(notifyOwner);
        business.setNotifyPhone(notifyPhone);

        return ResponseEntity.ok(toResponse(businessRepository.save(business)));
    }

    // -----------------------------------------------------------------
    // 3) Gönderilen son 100 mesaj
    // -----------------------------------------------------------------
    @GetMapping("/api/businesses/{businessId}/sms-messages")
    public ResponseEntity<?> messages(
            @PathVariable UUID businessId,
            HttpServletRequest request) {

        ResponseEntity<Map<String, String>> denied =
                adminAccessService.check(request, businessId);

        if (denied != null) {
            return denied;
        }

        List<MessageRow> rows = smsMessageRepository
                .findTop100ByBusinessIdOrderByCreatedAtDesc(businessId)
                .stream()
                .map(NotificationSettingsController::toRow)
                .toList();

        return ResponseEntity.ok(rows);
    }

    // -----------------------------------------------------------------

    private Business requireBusiness(UUID businessId) {
        return businessRepository.findById(businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İşletme bulunamadı."));
    }

    private SettingsResponse toResponse(Business business) {
        return new SettingsResponse(
                business.isSmsConfirmation(),
                business.isSmsChanges(),
                business.isSmsReminder(),
                business.getReminderHoursBefore(),
                business.isNotifyOwner(),
                business.getNotifyPhone(),
                !"console".equalsIgnoreCase(smsProvider));
    }

    private static MessageRow toRow(SmsMessage message) {
        return new MessageRow(
                message.getId(),
                message.getType(),
                message.getPhone(),
                // Doğrulama kodları kayıtta zaten gizli (******)
                message.getBody(),
                message.getStatus(),
                message.getError(),
                message.getCreatedAt());
    }

    public record SettingsInput(
            Boolean smsConfirmation,
            Boolean smsChanges,
            Boolean smsReminder,
            Integer reminderHoursBefore,
            Boolean notifyOwner,
            String notifyPhone
    ) {}

    public record SettingsResponse(
            boolean smsConfirmation,
            boolean smsChanges,
            boolean smsReminder,
            int reminderHoursBefore,
            boolean notifyOwner,
            String notifyPhone,
            // false = test modu (SMS gerçekten gitmiyor)
            boolean smsLive
    ) {}

    public record MessageRow(
            UUID id,
            String type,
            String phone,
            String body,
            String status,
            String error,
            Instant createdAt
    ) {}
}
