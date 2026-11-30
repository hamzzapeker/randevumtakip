package randevumonline_api.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Appointment;
import randevumonline_api.entity.Customer;
import randevumonline_api.repository.AppointmentRepository;
import randevumonline_api.repository.CustomerRepository;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

// İşletme panelindeki "Müşteriler" sekmesi: müşteri listesi ve müşteri kartı.
// Her sorgu işletme ile sınırlıdır; başka işletmenin müşterisi görünmez.
@Service
public class CustomerDirectoryService {

    private static final Locale TR = Locale.forLanguageTag("tr-TR");

    private final CustomerRepository customerRepository;
    private final AppointmentRepository appointmentRepository;
    private final BusinessClock businessClock;

    public CustomerDirectoryService(
            CustomerRepository customerRepository,
            AppointmentRepository appointmentRepository,
            BusinessClock businessClock) {

        this.customerRepository = customerRepository;
        this.appointmentRepository = appointmentRepository;
        this.businessClock = businessClock;
    }

    public record CustomerSummary(
            UUID id,
            String fullName,
            String phone,
            boolean phoneVerified,
            Instant createdAt,
            int visitCount,
            int cancelledCount,
            LocalDateTime lastVisit,
            LocalDateTime nextAppointment,
            boolean hasNote
    ) {}

    public record CustomerAppointmentRow(
            UUID id,
            String serviceName,
            String staffName,
            BigDecimal price,
            LocalDateTime startTime,
            LocalDateTime endTime,
            String status,
            String notes
    ) {}

    public record CustomerDetail(
            CustomerSummary summary,
            String adminNote,
            BigDecimal totalSpent,
            List<CustomerAppointmentRow> appointments
    ) {}

    // Müşteri listesi; q varsa ada veya telefona göre süzer
    @Transactional(readOnly = true)
    public List<CustomerSummary> list(UUID businessId, String q) {
        LocalDateTime now = businessClock.now(businessClock.zoneOf(businessId));

        // Randevuları müşteriye göre grupla (tek sorgu)
        Map<UUID, List<Appointment>> byCustomer = new HashMap<>();

        for (Appointment appointment : appointmentRepository
                .findByBusiness_IdOrderByStartAtAsc(businessId)) {

            if (appointment.getCustomer() != null) {
                byCustomer
                        .computeIfAbsent(
                                appointment.getCustomer().getId(),
                                key -> new java.util.ArrayList<>())
                        .add(appointment);
            }
        }

        String query = q == null ? "" : q.trim().toLowerCase(TR);
        String queryDigits = query.replaceAll("\\D", "");

        return customerRepository
                .findByBusiness_IdOrderByCreatedAtDesc(businessId)
                .stream()
                .filter(customer -> matches(customer, query, queryDigits))
                .map(customer -> summarize(
                        customer,
                        byCustomer.getOrDefault(customer.getId(), List.of()),
                        now))
                .toList();
    }

    @Transactional(readOnly = true)
    public CustomerDetail detail(UUID businessId, UUID customerId) {
        Customer customer = requireCustomer(businessId, customerId);
        LocalDateTime now = businessClock.now(businessClock.zoneOf(businessId));

        List<Appointment> appointments = appointmentRepository
                .findByBusiness_IdAndCustomer_IdOrderByStartAtDesc(
                        businessId, customerId);

        BigDecimal totalSpent = appointments.stream()
                .filter(a -> !"CANCELLED".equals(a.getStatus()))
                .filter(a -> a.getStartTime().isBefore(now))
                .map(a -> a.getService().getPrice())
                .filter(price -> price != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<CustomerAppointmentRow> rows = appointments.stream()
                .map(a -> new CustomerAppointmentRow(
                        a.getId(),
                        a.getService().getName(),
                        a.getStaff().getName(),
                        a.getService().getPrice(),
                        a.getStartTime(),
                        a.getEndTime(),
                        a.getStatus(),
                        a.getNotes()))
                .toList();

        return new CustomerDetail(
                summarize(customer, appointments, now),
                customer.getAdminNote(),
                totalSpent,
                rows);
    }

    @Transactional
    public CustomerDetail updateNote(
            UUID businessId,
            UUID customerId,
            String note) {

        Customer customer = requireCustomer(businessId, customerId);

        String text = note == null ? "" : note.trim();

        if (text.length() > 1000) {
            throw new IllegalArgumentException(
                    "Not en fazla 1000 karakter olabilir.");
        }

        customer.setAdminNote(text.isEmpty() ? null : text);
        customerRepository.save(customer);

        return detail(businessId, customerId);
    }

    // -----------------------------------------------------------------

    private Customer requireCustomer(UUID businessId, UUID customerId) {
        return customerRepository
                .findByIdAndBusiness_Id(customerId, businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Müşteri bulunamadı."));
    }

    private static boolean matches(
            Customer customer,
            String query,
            String queryDigits) {

        if (query.isEmpty()) {
            return true;
        }

        String name = customer.getFullName() == null
                ? ""
                : customer.getFullName().toLowerCase(TR);

        if (name.contains(query)) {
            return true;
        }

        // "0532 123" yazıldıysa baştaki 0'ı yok sayarak telefonda ara
        String digits = queryDigits.startsWith("0")
                ? queryDigits.substring(1)
                : queryDigits;

        return digits.length() >= 3 && customer.getPhone().contains(digits);
    }

    private static CustomerSummary summarize(
            Customer customer,
            List<Appointment> appointments,
            LocalDateTime now) {

        int visits = 0;
        int cancelled = 0;
        LocalDateTime lastVisit = null;
        LocalDateTime next = null;

        for (Appointment a : appointments) {
            if ("CANCELLED".equals(a.getStatus())) {
                cancelled++;
                continue;
            }

            if (a.getStartTime().isBefore(now)) {
                visits++;

                if (lastVisit == null || a.getStartTime().isAfter(lastVisit)) {
                    lastVisit = a.getStartTime();
                }
            } else if ("BOOKED".equals(a.getStatus())
                    && (next == null || a.getStartTime().isBefore(next))) {
                next = a.getStartTime();
            }
        }

        return new CustomerSummary(
                customer.getId(),
                customer.getFullName(),
                customer.getPhone(),
                customer.getPhoneVerifiedAt() != null,
                customer.getCreatedAt(),
                visits,
                cancelled,
                lastVisit,
                next,
                customer.getAdminNote() != null
                        && !customer.getAdminNote().isBlank());
    }
}
