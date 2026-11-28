
package randevumonline_api;

import org.springframework.web.bind.annotation.*;
import randevumonline_api.entity.BusinessWorkingHours;
import randevumonline_api.service.BusinessWorkingHoursService;

import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/businesses/{businessId}/working-hours")
public class BusinessWorkingHoursController {

    private final BusinessWorkingHoursService workingHoursService;

    public BusinessWorkingHoursController(
            BusinessWorkingHoursService workingHoursService) {
        this.workingHoursService = workingHoursService;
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
    public List<WorkingHoursResponse> getWorkingHours(
            @PathVariable UUID businessId) {

        return workingHoursService.getWorkingHours(businessId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @PutMapping("/{dayOfWeek}")
    public WorkingHoursResponse saveWorkingHours(
            @PathVariable UUID businessId,
            @PathVariable Integer dayOfWeek,
            @RequestBody WorkingHoursRequest request) {

        BusinessWorkingHours hours =
                workingHoursService.saveWorkingHours(
                        businessId,
                        dayOfWeek,
                        request.openTime(),
                        request.closeTime(),
                        request.closed()
                );

        return toResponse(hours);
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
