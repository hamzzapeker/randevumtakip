
package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import randevumonline_api.entity.BusinessTimeOff;
import randevumonline_api.service.AdminAccessService;
import randevumonline_api.service.BusinessTimeOffService;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Map;
import java.util.UUID;

// İşletme paneli: kapalı zamanlar (yalnızca o işletmenin yöneticisi).
// Yetki burada da kontrol edilir; yalnızca adres filtresine güvenilmez.
@RestController
@RequestMapping("/api/businesses/{businessId}/time-offs")
public class BusinessTimeOffController {

    private final BusinessTimeOffService timeOffService;
    private final AdminAccessService adminAccess;

    public BusinessTimeOffController(
            BusinessTimeOffService timeOffService,
            AdminAccessService adminAccess) {
        this.timeOffService = timeOffService;
        this.adminAccess = adminAccess;
    }

    public record TimeOffRequest(
            LocalDate date,
            LocalTime startTime,
            LocalTime endTime,
            boolean allDay,
            String reason
    ) {}

    public record TimeOffResponse(
            UUID id,
            LocalDate date,
            LocalTime startTime,
            LocalTime endTime,
            boolean allDay,
            String reason
    ) {}

    // KAPALI ZAMANLARI LİSTELE
    @GetMapping
    public ResponseEntity<?> getTimeOffs(
            @PathVariable UUID businessId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(timeOffService.getTimeOffs(businessId)
                .stream()
                .map(this::toResponse)
                .toList());
    }

    // KAPALI ZAMAN EKLE
    @PostMapping
    public ResponseEntity<?> createTimeOff(
            @PathVariable UUID businessId,
            @RequestBody TimeOffRequest request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        BusinessTimeOff timeOff =
                timeOffService.createTimeOff(
                        businessId,
                        request.date(),
                        request.startTime(),
                        request.endTime(),
                        request.allDay(),
                        request.reason()
                );

        return ResponseEntity.ok(toResponse(timeOff));
    }

    // KAPALI ZAMAN SİL
    @DeleteMapping("/{timeOffId}")
    public ResponseEntity<?> deleteTimeOff(
            @PathVariable UUID businessId,
            @PathVariable UUID timeOffId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        timeOffService.deleteTimeOff(businessId, timeOffId);

        return ResponseEntity.ok().build();
    }

    private TimeOffResponse toResponse(
            BusinessTimeOff timeOff) {

        return new TimeOffResponse(
                timeOff.getId(),
                timeOff.getDate(),
                timeOff.getStartTime(),
                timeOff.getEndTime(),
                timeOff.isAllDay(),
                timeOff.getReason()
        );
    }
}
