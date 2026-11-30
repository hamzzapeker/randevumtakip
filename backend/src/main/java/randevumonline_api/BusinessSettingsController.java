package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.entity.Business;
import randevumonline_api.service.BusinessAdminService;
import randevumonline_api.service.BusinessSettingsService;

import java.util.Map;
import java.util.UUID;

@RestController
public class BusinessSettingsController {

    private final BusinessSettingsService settingsService;
    private final BusinessAdminService businessAdminService;

    public BusinessSettingsController(
            BusinessSettingsService settingsService,
            BusinessAdminService businessAdminService) {

        this.settingsService = settingsService;
        this.businessAdminService = businessAdminService;
    }

    // MÜŞTERİ SAYFASI İÇİN (herkese açık): yalnızca vitrin bilgileri
    @GetMapping("/api/businesses/{businessId}/profile")
    public ProfileResponse profile(@PathVariable UUID businessId) {
        Business business = settingsService.get(businessId);

        return new ProfileResponse(
                business.getName(),
                business.getDescription(),
                business.getPhone(),
                business.getAddress(),
                business.getMapUrl(),
                business.getInstagram(),
                business.getCustomerCancelMinHours(),
                business.getMaxBookingDaysAhead());
    }

    // İŞLETME PANELİ: ayarları getir
    @GetMapping("/api/businesses/{businessId}/settings")
    public ResponseEntity<?> getSettings(
            @PathVariable UUID businessId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                checkAdmin(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(toSettings(settingsService.get(businessId)));
    }

    // İŞLETME PANELİ: ayarları kaydet
    @PutMapping("/api/businesses/{businessId}/settings")
    public ResponseEntity<?> updateSettings(
            @PathVariable UUID businessId,
            @RequestBody BusinessSettingsService.SettingsInput request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                checkAdmin(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(
                toSettings(settingsService.update(businessId, request)));
    }

    // Yönetici girişi yoksa 401, başka işletmenin yöneticisiyse 403 döner
    private ResponseEntity<Map<String, String>> checkAdmin(
            HttpServletRequest httpRequest,
            UUID businessId) {

        HttpSession session = httpRequest.getSession(false);

        boolean loggedIn = session != null
                && Boolean.TRUE.equals(
                        session.getAttribute("adminLoggedIn"));

        if (!loggedIn) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "error", "Bu işlem için yönetici girişi gerekli."));
        }

        Object adminUserId = session.getAttribute("adminUserId");

        if (!(adminUserId instanceof UUID id)
                || businessAdminService.findActiveById(id).isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "error",
                            "Yönetici hesabı aktif değil. Lütfen tekrar giriş yapın."));
        }

        if (!businessId.equals(session.getAttribute("adminBusinessId"))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of(
                            "error", "Bu işletme için yetkin yok."));
        }

        return null;
    }

    private static SettingsResponse toSettings(Business business) {
        return new SettingsResponse(
                business.getName(),
                business.getSlug(),
                business.getDescription(),
                business.getPhone(),
                business.getAddress(),
                business.getMapUrl(),
                business.getInstagram(),
                business.getCustomerCancelMinHours(),
                business.getMaxBookingDaysAhead(),
                business.getMaxActiveAppointmentsPerCustomer());
    }

    public record ProfileResponse(
            String name,
            String description,
            String phone,
            String address,
            String mapUrl,
            String instagram,
            int customerCancelMinHours,
            // Müşteri sayfası tarih seçiminde bu kadar gün ileriyi göstermeli
            int maxBookingDaysAhead
    ) {}

    public record SettingsResponse(
            String name,
            String slug,
            String description,
            String phone,
            String address,
            String mapUrl,
            String instagram,
            int customerCancelMinHours,
            int maxBookingDaysAhead,
            int maxActiveAppointmentsPerCustomer
    ) {}
}
