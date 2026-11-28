
package randevumonline_api;

import org.springframework.web.bind.annotation.*;

import randevumonline_api.entity.BusinessTimeOff;
import randevumonline_api.service.BusinessTimeOffService;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/businesses/{businessId}/time-offs")
public class BusinessTimeOffController {

    private final BusinessTimeOffService timeOffService;

    public BusinessTimeOffController(
            BusinessTimeOffService timeOffService) {
        this.timeOffService = timeOffService;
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
    public List<TimeOffResponse> getTimeOffs(
            @PathVariable UUID businessId) {

        return timeOffService.getTimeOffs(businessId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // KAPALI ZAMAN EKLE
    @PostMapping
    public TimeOffResponse createTimeOff(
            @PathVariable UUID businessId,
            @RequestBody TimeOffRequest request) {

        BusinessTimeOff timeOff =
                timeOffService.createTimeOff(
                        businessId,
                        request.date(),
                        request.startTime(),
                        request.endTime(),
                        request.allDay(),
                        request.reason()
                );

        return toResponse(timeOff);
    }

    // KAPALI ZAMAN SİL
    @DeleteMapping("/{timeOffId}")
    public void deleteTimeOff(
            @PathVariable UUID businessId,
            @PathVariable UUID timeOffId) {

        timeOffService.deleteTimeOff(businessId, timeOffId);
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
