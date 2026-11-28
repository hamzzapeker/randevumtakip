
package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import randevumonline_api.entity.BusinessWorkingHours;
import randevumonline_api.service.AdminAccessService;
import randevumonline_api.service.BusinessWorkingHoursService;

import java.time.LocalTime;
import java.util.Map;
import java.util.UUID;

// İşletme paneli: çalışma saatleri (yalnızca o işletmenin yöneticisi).
// Yetki burada da kontrol edilir; yalnızca adres filtresine güvenilmez.
@RestController
@RequestMapping("/api/businesses/{businessId}/working-hours")
public class BusinessWorkingHoursController {

    private final BusinessWorkingHoursService workingHoursService;
    private final AdminAccessService adminAccess;

    public BusinessWorkingHoursController(
            BusinessWorkingHoursService workingHoursService,
            AdminAccessService adminAccess) {
        this.workingHoursService = workingHoursService;
        this.adminAccess = adminAccess;
    }

    public record WorkingHoursRequest(
            LocalTime openTime,
            LocalTime closeTime,
            boolean closed
    ) {}

    public record WorkingHoursResponse(
            UUID id,
            Integer dayOfWeek,
            LocalTime openTime,
            LocalTime closeTime,
            boolean closed
    ) {}

    @GetMapping
    public ResponseEntity<?> getWorkingHours(
            @PathVariable UUID businessId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(workingHoursService.getWorkingHours(businessId)
                .stream()
                .map(this::toResponse)
                .toList());
    }

    @PutMapping("/{dayOfWeek}")
    public ResponseEntity<?> saveWorkingHours(
            @PathVariable UUID businessId,
            @PathVariable Integer dayOfWeek,
            @RequestBody WorkingHoursRequest request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        BusinessWorkingHours hours =
                workingHoursService.saveWorkingHours(
                        businessId,
                        dayOfWeek,
                        request.openTime(),
                        request.closeTime(),
                        request.closed()
                );

        return ResponseEntity.ok(toResponse(hours));
    }

    private WorkingHoursResponse toResponse(
            BusinessWorkingHours hours) {

        return new WorkingHoursResponse(
                hours.getId(),
                hours.getDayOfWeek(),
                hours.getOpenTime(),
                hours.getCloseTime(),
                hours.isClosed()
        );
    }
}
