
package randevumonline_api;

import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import randevumonline_api.entity.BusinessAdmin;
import randevumonline_api.service.BusinessAdminService;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/platform-admin/business-admins")
@CrossOrigin(
        origins = {"http://localhost:5173", "http://localhost:5174"},
        allowCredentials = "true"
)
public class PlatformBusinessAdminController {

    private final BusinessAdminService businessAdminService;

    public PlatformBusinessAdminController(
            BusinessAdminService businessAdminService) {
        this.businessAdminService = businessAdminService;
    }

    @GetMapping("/business/{businessId}")
public ResponseEntity<?> getBusinessAdmins(
        @PathVariable UUID businessId,
        HttpSession session) {

    boolean isPlatformAdmin =
            Boolean.TRUE.equals(
                    session.getAttribute("platformAdminLoggedIn")
            );

    if (!isPlatformAdmin) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of(
                        "message",
                        "Bu işlem için platform yöneticisi yetkisi gerekli."
                ));
    }

    var admins = businessAdminService
            .findByBusinessId(businessId);

    return ResponseEntity.ok(
            admins.stream()
                    .map(admin -> Map.of(
                            "id", admin.getId(),
                            "businessId", admin.getBusiness().getId(),
                            "username", admin.getUsername(),
                            "active", admin.isActive()
                    ))
                    .toList()
    );
}

    @PostMapping
    public ResponseEntity<?> createBusinessAdmin(
            @RequestBody CreateBusinessAdminRequest request,
            HttpSession session) {

        boolean isPlatformAdmin =
                Boolean.TRUE.equals(
                        session.getAttribute("platformAdminLoggedIn")
                );

        if (!isPlatformAdmin) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of(
                            "message",
                            "Bu işlem için platform yöneticisi yetkisi gerekli."
                    ));
        }

        if (request == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "İstek bilgileri gerekli."));
        }

        try {
            BusinessAdmin admin =
                    businessAdminService.createForBusiness(
                            request.businessId(),
                            request.username(),
                            request.password()
                    );

            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(Map.of(
                            "id", admin.getId(),
                            "businessId", admin.getBusiness().getId(),
                            "username", admin.getUsername(),
                            "active", admin.isActive()
                    ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", e.getMessage()));

        } catch (java.util.NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    // Şifresini unutan işletme yöneticisi için yeni geçici şifre üretir
    @PostMapping("/{adminId}/reset-password")
    public ResponseEntity<?> resetPassword(
            @PathVariable UUID adminId,
            HttpSession session) {

        if (!Boolean.TRUE.equals(session.getAttribute("platformAdminLoggedIn"))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of(
                            "message",
                            "Bu işlem için platform yöneticisi yetkisi gerekli."));
        }

        try {
            String password = businessAdminService.resetPassword(adminId);

            return ResponseEntity.ok(Map.of(
                    "temporaryPassword", password,
                    "message", "Yeni geçici şifre oluşturuldu."));

        } catch (java.util.NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PatchMapping("/{adminId}/status")
public ResponseEntity<?> updateBusinessAdminStatus(
        @PathVariable UUID adminId,
        @RequestBody UpdateBusinessAdminStatusRequest request,
        HttpSession session) {

    boolean isPlatformAdmin =
            Boolean.TRUE.equals(
                    session.getAttribute("platformAdminLoggedIn")
            );

    if (!isPlatformAdmin) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of(
                        "message",
                        "Bu işlem için platform yöneticisi yetkisi gerekli."
                ));
    }

    if (request == null) {
        return ResponseEntity.badRequest()
                .body(Map.of(
                        "message",
                        "Hesap durumu belirtilmelidir."
                ));
    }

    try {
        BusinessAdmin admin =
                businessAdminService.setActiveStatus(
                        adminId,
                        request.active()
                );

        return ResponseEntity.ok(Map.of(
                "id", admin.getId(),
                "username", admin.getUsername(),
                "active", admin.isActive(),
                "message", request.active()
                        ? "Yönetici hesabı aktif edildi."
                        : "Yönetici hesabı devre dışı bırakıldı."
        ));

    } catch (java.util.NoSuchElementException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", e.getMessage()));
    }
}

public record UpdateBusinessAdminStatusRequest(
        Boolean active
) {}

    public record CreateBusinessAdminRequest(
            UUID businessId,
            String username,
            String password
    ) {}
}
