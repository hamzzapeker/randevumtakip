package randevumonline_api;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.service.AdminAccessService;
import randevumonline_api.service.StaffScheduleService;

import java.util.List;
import java.util.Map;
import java.util.UUID;

// İşletme paneli: çalışanın haftalık programı ve izinleri
@RestController
@RequestMapping("/api/businesses/{businessId}/staff/{staffId}")
public class StaffScheduleController {

    private final StaffScheduleService scheduleService;
    private final AdminAccessService adminAccess;

    public StaffScheduleController(
            StaffScheduleService scheduleService,
            AdminAccessService adminAccess) {

        this.scheduleService = scheduleService;
        this.adminAccess = adminAccess;
    }

    @GetMapping("/schedule")
    public ResponseEntity<?> get(
            @PathVariable UUID businessId,
            @PathVariable UUID staffId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(scheduleService.get(businessId, staffId));
    }

    @PutMapping("/hours")
    public ResponseEntity<?> saveHours(
            @PathVariable UUID businessId,
            @PathVariable UUID staffId,
            @RequestBody List<StaffScheduleService.DayInput> request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.ok(
                scheduleService.saveHours(businessId, staffId, request));
    }

    @PostMapping("/time-offs")
    public ResponseEntity<?> addTimeOff(
            @PathVariable UUID businessId,
            @PathVariable UUID staffId,
            @RequestBody StaffScheduleService.TimeOffInput request,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(scheduleService.addTimeOff(businessId, staffId, request));
    }

    @DeleteMapping("/time-offs/{timeOffId}")
    public ResponseEntity<?> deleteTimeOff(
            @PathVariable UUID businessId,
            @PathVariable UUID staffId,
            @PathVariable UUID timeOffId,
            HttpServletRequest httpRequest) {

        ResponseEntity<Map<String, String>> denied =
                adminAccess.check(httpRequest, businessId);

        if (denied != null) {
            return denied;
        }

        scheduleService.deleteTimeOff(businessId, staffId, timeOffId);

        return ResponseEntity.ok(Map.of("message", "İzin silindi."));
    }
}
