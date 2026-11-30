package randevumonline_api.service;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import randevumonline_api.entity.Appointment;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.Customer;
import randevumonline_api.notification.AppointmentEvent;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.CustomerRepository;

import java.time.LocalDateTime;
import java.util.UUID;

// İşletme yöneticisinin panelden randevu yazması
// (telefonla arayan veya dükkâna gelen müşteri için).
@Service
public class ManualAppointmentService {

    private final AppointmentService appointmentService;
    private final BusinessRepository businessRepository;
    private final CustomerRepository customerRepository;
    private final ApplicationEventPublisher events;

    public ManualAppointmentService(
            AppointmentService appointmentService,
            BusinessRepository businessRepository,
            CustomerRepository customerRepository,
            ApplicationEventPublisher events) {

        this.appointmentService = appointmentService;
        this.businessRepository = businessRepository;
        this.customerRepository = customerRepository;
        this.events = events;
    }

    // Müşteri bu işletmede telefonuyla zaten kayıtlıysa onu kullanır,
    // değilse yeni müşteri kaydı açar. Böylece müşteri daha sonra
    // telefonuyla giriş yaptığında bu randevuyu "Randevularım"da görür.
    // Randevu oluşturulamazsa (dolu saat vb.) yeni müşteri kaydı da
    // geri alınır, çünkü hepsi tek bir işlem içinde yapılır.
    @Transactional
    public Appointment createForAdmin(
            UUID businessId,
            UUID serviceId,
            String rawName,
            String rawPhone,
            LocalDateTime startTime,
            String notes,
            UUID staffId) {

        String name = rawName == null
                ? ""
                : rawName.trim().replaceAll("\\s+", " ");

        if (name.length() < 2 || name.length() > 150) {
            throw new IllegalArgumentException(
                    "Müşterinin adını ve soyadını yaz.");
        }

        String phone = CustomerAuthService.normalizePhone(rawPhone);

        Business business = businessRepository.findById(businessId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "İşletme bulunamadı."));

        Customer customer = customerRepository
                .findByBusiness_IdAndPhone(businessId, phone)
                .orElseGet(() -> {
                    Customer created = new Customer();
                    created.setBusiness(business);
                    created.setPhone(phone);
                    return created;
                });

        // Kayıtlı bir adı varsa değiştirmiyoruz; yoksa yöneticinin yazdığını kullan
        if (customer.getFullName() == null
                || customer.getFullName().isBlank()) {
            customer.setFullName(name);
        }

        customer = customerRepository.save(customer);

        // Yönetici: ileri tarih / aktif randevu / slot sınırları uygulanmaz,
        // aynı müşterinin çakışan randevusu yine engellenir
        Appointment appointment = appointmentService.createAppointmentByBusiness(
                businessId,
                serviceId,
                customer.getId(),
                startTime,
                notes,
                staffId);

        // Müşteriye onay SMS'i (işlem kaydedildikten sonra gider)
        events.publishEvent(new AppointmentEvent(
                appointment.getId(),
                AppointmentEvent.Kind.CREATED_BY_BUSINESS));

        return appointment;
    }
}
