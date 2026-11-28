package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.entity.Appointment;
import randevumonline_api.service.BusinessAdminService;
import randevumonline_api.service.ManualAppointmentService;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

// İşletme panelinden randevu ekleme.
// Yalnızca bu işletmenin giriş yapmış ve aktif yöneticisi kullanabilir.
@RestController
@RequestMapping("/api/businesses/{businessId}/appointments/manual")
public class AdminAppointmentController {

    private final ManualAppointmentService manualAppointmentService;
    private final BusinessAdminService businessAdminService;

    public AdminAppointmentController(
            ManualAppointmentService manualAppointmentService,
            BusinessAdminService businessAdminService) {

        this.manualAppointmentService = manualAppointmentService;
        this.businessAdminService = businessAdminService;
    }

    @PostMapping
    public ResponseEntity<?> create(
            @PathVariable UUID businessId,
            @RequestBody ManualAppointmentRequest request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                checkAdmin(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        if (request == null
                || request.serviceId() == null
                || request.startTime() == null) {
            throw new IllegalArgumentException(
                    "Hizmet, tarih ve saat zorunludur.");
        }

        Appointment appointment = manualAppointmentService.createForAdmin(
                businessId,
                request.serviceId(),
                request.customerName(),
                request.customerPhone(),
                request.startTime(),
                request.notes(),
                request.staffId());

        return ResponseEntity.status(HttpStatus.CREATED).body(
                AppointmentController.toResponse(appointment));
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

    public record ManualAppointmentRequest(
            UUID serviceId,
            String customerName,
            String customerPhone,
            LocalDateTime startTime,
            String notes,
            // İsteğe bağlı: boşsa uygun ilk boş çalışan
            UUID staffId
    ) {}
}
