package randevumonline_api.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.ServiceOffering;
import randevumonline_api.entity.Staff;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.ServiceOfferingRepository;
import randevumonline_api.repository.StaffRepository;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

// İşletme panelindeki "Personel" sekmesi.
// Her işlem işletme ile sınırlıdır; başka işletmenin çalışanına dokunulamaz.
@Service
public class StaffManagementService {

    private final StaffRepository staffRepository;
    private final BusinessRepository businessRepository;
    private final ServiceOfferingRepository serviceRepository;
    private final JdbcTemplate jdbc;

    public StaffManagementService(
            StaffRepository staffRepository,
            BusinessRepository businessRepository,
            ServiceOfferingRepository serviceRepository,
            JdbcTemplate jdbc) {

        this.staffRepository = staffRepository;
        this.businessRepository = businessRepository;
        this.serviceRepository = serviceRepository;
        this.jdbc = jdbc;
    }

    public record StaffInput(
            String name,
            String title,
            Boolean allServices,
            List<UUID> serviceIds
    ) {}

    public record StaffView(
            UUID id,
            String name,
            String title,
            boolean active,
            boolean allServices,
            List<UUID> serviceIds,
            int sortOrder
    ) {}

    @Transactional(readOnly = true)
    public List<StaffView> list(UUID businessId) {
        Map<UUID, List<UUID>> links = serviceLinks(businessId);

        return staffRepository
                .findByBusiness_IdOrderBySortOrderAscCreatedAtAsc(businessId)
                .stream()
                .map(staff -> toView(
                        staff,
                        links.getOrDefault(staff.getId(), List.of())))
                .toList();
    }

    @Transactional
    public StaffView create(UUID businessId, StaffInput input) {
        Business business = businessRepository.findById(businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İşletme bulunamadı."));

        List<Staff> existing = staffRepository
                .findByBusiness_IdOrderBySortOrderAscCreatedAtAsc(businessId);

        if (existing.size() >= 50) {
            throw new IllegalArgumentException(
                    "Bir işletmeye en fazla 50 çalışan eklenebilir.");
        }

        Staff staff = new Staff();
        staff.setBusiness(business);
        staff.setSortOrder(existing.stream()
                .mapToInt(Staff::getSortOrder)
                .max()
                .orElse(-1) + 1);

        return applyAndSave(businessId, staff, input);
    }

    @Transactional
    public StaffView update(UUID businessId, UUID staffId, StaffInput input) {
        return applyAndSave(businessId, requireStaff(businessId, staffId), input);
    }

    @Transactional
    public StaffView setActive(UUID businessId, UUID staffId, boolean active) {
        Staff staff = requireStaff(businessId, staffId);

        if (!active && staff.isActive()) {
            long activeCount = staffRepository
                    .findByBusiness_IdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(
                            businessId)
                    .size();

            if (activeCount <= 1) {
                throw new IllegalArgumentException(
                        "En az bir aktif çalışan kalmalı. "
                                + "Aksi halde müşterilerin randevu alamaz.");
            }
        }

        staff.setActive(active);
        Staff saved = staffRepository.save(staff);

        return toView(saved, serviceLinks(businessId)
                .getOrDefault(saved.getId(), List.of()));
    }

    // -----------------------------------------------------------------

    private StaffView applyAndSave(
            UUID businessId,
            Staff staff,
            StaffInput input) {

        if (input == null) {
            throw new IllegalArgumentException("Çalışan bilgisi boş olamaz.");
        }

        String name = input.name() == null
                ? ""
                : input.name().trim().replaceAll("\\s+", " ");

        if (name.isEmpty() || name.length() > 100) {
            throw new IllegalArgumentException(
                    "Çalışanın adını yaz (en fazla 100 karakter).");
        }

        String title = input.title() == null ? "" : input.title().trim();

        if (title.length() > 100) {
            throw new IllegalArgumentException(
                    "Unvan en fazla 100 karakter olabilir.");
        }

        boolean allServices = input.allServices() == null
                || input.allServices();

        // Seçilen hizmetler bu işletmeye ait olmak zorunda
        Set<UUID> serviceIds = new LinkedHashSet<>();

        if (!allServices) {
            if (input.serviceIds() == null || input.serviceIds().isEmpty()) {
                throw new IllegalArgumentException(
                        "Çalışanın yapabileceği en az bir hizmet seç.");
            }

            for (UUID serviceId : input.serviceIds()) {
                ServiceOffering service = serviceRepository
                        .findByIdAndBusiness_Id(serviceId, businessId)
                        .orElseThrow(() -> new IllegalArgumentException(
                                "Seçilen hizmet bu işletmede bulunamadı."));

                serviceIds.add(service.getId());
            }
        }

        staff.setName(name);
        staff.setTitle(title.isEmpty() ? null : title);
        staff.setAllServices(allServices);

        Staff saved = staffRepository.saveAndFlush(staff);

        // Hizmet eşlemesini baştan yaz
        jdbc.update(
                "DELETE FROM staff_service WHERE business_id = ? AND staff_id = ?",
                businessId, saved.getId());

        for (UUID serviceId : serviceIds) {
            jdbc.update(
                    "INSERT INTO staff_service (business_id, staff_id, service_id) "
                            + "VALUES (?, ?, ?)",
                    businessId, saved.getId(), serviceId);
        }

        return toView(saved, new ArrayList<>(serviceIds));
    }

    private Staff requireStaff(UUID businessId, UUID staffId) {
        return staffRepository.findByIdAndBusiness_Id(staffId, businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Çalışan bulunamadı."));
    }

    private Map<UUID, List<UUID>> serviceLinks(UUID businessId) {
        Map<UUID, List<UUID>> links = new HashMap<>();

        jdbc.query(
                "SELECT staff_id, service_id FROM staff_service WHERE business_id = ?",
                (RowCallbackHandler) rs -> {
                    links.computeIfAbsent(
                                    rs.getObject("staff_id", UUID.class),
                                    key -> new ArrayList<>())
                            .add(rs.getObject("service_id", UUID.class));
                },
                businessId);

        return links;
    }

    private static StaffView toView(Staff staff, List<UUID> serviceIds) {
        return new StaffView(
                staff.getId(),
                staff.getName(),
                staff.getTitle(),
                staff.isActive(),
                staff.isAllServices(),
                staff.isAllServices() ? List.of() : serviceIds,
                staff.getSortOrder());
    }
}
