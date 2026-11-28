package randevumonline_api;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import randevumonline_api.entity.Staff;
import randevumonline_api.repository.StaffRepository;

import java.util.List;
import java.util.UUID;

// Müşteri sayfası için (herkese açık): bir hizmeti verebilen aktif çalışanlar.
// Yalnızca ad ve unvan döner; başka hiçbir çalışan bilgisi paylaşılmaz.
@RestController
public class PublicStaffController {

    private final StaffRepository staffRepository;

    public PublicStaffController(StaffRepository staffRepository) {
        this.staffRepository = staffRepository;
    }

    @GetMapping("/api/businesses/{businessId}/staff-options")
    public List<StaffOption> options(
            @PathVariable UUID businessId,
            @RequestParam(required = false) UUID serviceId) {

        List<Staff> staff = serviceId == null
                ? staffRepository
                        .findByBusiness_IdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(
                                businessId)
                : staffRepository.findEligibleForService(businessId, serviceId);

        return staff.stream()
                .map(item -> new StaffOption(
                        item.getId(),
                        item.getName(),
                        item.getTitle()))
                .toList();
    }

    public record StaffOption(UUID id, String name, String title) {}
}
