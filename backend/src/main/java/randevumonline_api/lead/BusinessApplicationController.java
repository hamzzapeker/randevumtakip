package randevumonline_api.lead;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

@RestController
public class BusinessApplicationController {

    private final BusinessApplicationService applicationService;

    public BusinessApplicationController(
            BusinessApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    // TANITIM SİTESİ (herkese açık): başvuru gönder
    @PostMapping("/api/applications")
    public ResponseEntity<?> submit(
            @RequestBody BusinessApplicationService.ApplicationInput input,
            HttpServletRequest request) {

        applicationService.submit(input, request.getRemoteAddr());

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("message", "Başvurun alındı."));
    }

    // PLATFORM YÖNETİCİSİ: başvuruları listele
    @GetMapping("/api/platform-admin/applications")
    public ResponseEntity<?> list(HttpServletRequest request) {
        if (!isPlatformAdmin(request)) {
            return forbidden();
        }

        return ResponseEntity.ok(applicationService.list());
    }

    // PLATFORM YÖNETİCİSİ: durum / not güncelle
    @PatchMapping("/api/platform-admin/applications/{id}")
    public ResponseEntity<?> update(
            @PathVariable UUID id,
            @RequestBody UpdateRequest body,
            HttpServletRequest request) {

        if (!isPlatformAdmin(request)) {
            return forbidden();
        }

        if (body == null) {
            throw new IllegalArgumentException("Güncelleme bilgisi gerekli.");
        }

        applicationService.update(id, body.status(), body.adminNote());

        return ResponseEntity.ok(Map.of("message", "Başvuru güncellendi."));
    }

    // PLATFORM YÖNETİCİSİ: başvuruyu onayla, işletme ve yönetici hesabını aç
    @PostMapping("/api/platform-admin/applications/{id}/approve")
    public ResponseEntity<?> approve(
            @PathVariable UUID id,
            @RequestBody ApproveRequest body,
            HttpServletRequest request) {

        if (!isPlatformAdmin(request)) {
            return forbidden();
        }

        if (body == null) {
            throw new IllegalArgumentException("Hesap bilgileri gerekli.");
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(
                applicationService.approve(
                        id,
                        body.businessName(),
                        body.slug(),
                        body.username(),
                        body.monthlyFee()));
    }

    private static boolean isPlatformAdmin(HttpServletRequest request) {
        HttpSession session = request.getSession(false);

        return session != null
                && Boolean.TRUE.equals(
                        session.getAttribute("platformAdminLoggedIn"));
    }

    private static ResponseEntity<?> forbidden() {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of(
                        "error",
                        "Bu işlem için platform yöneticisi yetkisi gerekli."));
    }

    public record UpdateRequest(String status, String adminNote) {}

    public record ApproveRequest(
            String businessName,
            String slug,
            String username,
            java.math.BigDecimal monthlyFee
    ) {}
}
