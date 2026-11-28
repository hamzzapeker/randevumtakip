package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.service.AdminAccessService;
import randevumonline_api.service.StaffManagementService;

import java.util.Map;
import java.util.UUID;

// İşletme paneli: Personel sekmesi (yalnızca o işletmenin yöneticisi)
@RestController
@RequestMapping("/api/businesses/{businessId}/staff")
public class StaffController {

    private final StaffManagementService staffService;
    private final AdminAccessService adminAccess;

    public StaffController(
            StaffManagementService staffService,
            AdminAccessService adminAccess) {

        this.staffService = staffService;
        this.adminAccess = adminAccess;
    }

    @GetMapping
    public ResponseEntity<?> list(
            @PathVariable UUID businessId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(staffService.list(businessId));
    }

    @PostMapping
    public ResponseEntity<?> create(
            @PathVariable UUID businessId,
            @RequestBody StaffManagementService.StaffInput request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(staffService.create(businessId, request));
    }

    @PutMapping("/{staffId}")
    public ResponseEntity<?> update(
            @PathVariable UUID businessId,
            @PathVariable UUID staffId,
            @RequestBody StaffManagementService.StaffInput request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(
                staffService.update(businessId, staffId, request));
    }

    @PatchMapping("/{staffId}/active")
    public ResponseEntity<?> setActive(
            @PathVariable UUID businessId,
            @PathVariable UUID staffId,
            @RequestBody ActiveRequest request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        if (request == null || request.active() == null) {
            throw new IllegalArgumentException("Durum bilgisi eksik.");
        }

        return ResponseEntity.ok(staffService.setActive(
                businessId, staffId, request.active()));
    }

    public record ActiveRequest(Boolean active) {}
}
