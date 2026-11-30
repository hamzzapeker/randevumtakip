package randevumonline_api.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;
import randevumonline_api.entity.Appointment;
import randevumonline_api.entity.Business;
import randevumonline_api.entity.BusinessWorkingHours;
import randevumonline_api.entity.Customer;
import randevumonline_api.entity.ServiceOffering;
import randevumonline_api.entity.Staff;
import randevumonline_api.repository.AppointmentRepository;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.BusinessTimeOffRepository;
import randevumonline_api.repository.BusinessWorkingHoursRepository;
import randevumonline_api.repository.CustomerRepository;
import randevumonline_api.repository.ServiceOfferingRepository;
import randevumonline_api.repository.StaffRepository;
import randevumonline_api.repository.StaffTimeOffRepository;
import randevumonline_api.repository.StaffWorkingHoursRepository;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

// O3: Müşterinin online randevu kuralları.
//  * En fazla 30 gün ileriye (işletme ayarı, varsayılan 30)
//  * Aynı anda en fazla 3 aktif (gelecekteki) randevu (işletme ayarı, varsayılan 3)
//  * Aynı müşteri, çalışan farklı olsa bile çakışan saatlere iki randevu alamaz
//  * Gönderilen saat gerçekten boş bir slot olmalı
//
// Saat sabit: 1 Aralık 2026 Salı 10:00 (İstanbul) = 07:00 UTC.
// İşletme her gün 09:00 - 18:00 açık, hizmet 30 dakika.
class AppointmentBookingRulesTest {

    static final Instant NOW = Instant.parse("2026-12-01T07:00:00Z");
    static final LocalDate TODAY = LocalDate.of(2026, 12, 1);

    final UUID businessId = UUID.randomUUID();
    final UUID serviceId = UUID.randomUUID();
    final UUID customerId = UUID.randomUUID();

    AppointmentRepository appointmentRepository = mock(AppointmentRepository.class);
    BusinessRepository businessRepository = mock(BusinessRepository.class);
    ServiceOfferingRepository serviceOfferingRepository = mock(ServiceOfferingRepository.class);
    BusinessWorkingHoursRepository workingHoursRepository = mock(BusinessWorkingHoursRepository.class);
    BusinessTimeOffRepository timeOffRepository = mock(BusinessTimeOffRepository.class);
    CustomerRepository customerRepository = mock(CustomerRepository.class);
    StaffRepository staffRepository = mock(StaffRepository.class);
    StaffWorkingHoursRepository staffHoursRepository = mock(StaffWorkingHoursRepository.class);
    StaffTimeOffRepository staffTimeOffRepository = mock(StaffTimeOffRepository.class);
    ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);

    Business business;
    Customer customer;
    Customer otherCustomer;
    ServiceOffering offering;
    Staff staffA;
    Staff staffB;

    // Müşterinin mevcut randevuları ve günlerin randevuları (testler doldurur)
    List<Appointment> customerAppointments = new ArrayList<>();
    List<Appointment> dayAppointments = new ArrayList<>();

    AppointmentService service;

    @BeforeEach
    void setUp() {
        business = new Business();
        ReflectionTestUtils.setField(business, "id", businessId);
        business.setStatus("ACTIVE");
        business.setTimezone("Europe/Istanbul");

        customer = customer(customerId, "Test Müşteri");
        otherCustomer = customer(UUID.randomUUID(), "Başka Müşteri");

        offering = new ServiceOffering();
        ReflectionTestUtils.setField(offering, "id", serviceId);
        offering.setStatus("ACTIVE");
        offering.setDurationMinutes(30);

        staffA = staff("A");
        staffB = staff("B");

        BusinessWorkingHours hours = new BusinessWorkingHours();
        hours.setOpenTime(LocalTime.of(9, 0));
        hours.setCloseTime(LocalTime.of(18, 0));
        hours.setClosed(false);

        when(businessRepository.findById(businessId)).thenReturn(Optional.of(business));
        when(businessRepository.existsById(businessId)).thenReturn(true);
        when(customerRepository.findByIdAndBusiness_Id(customerId, businessId))
                .thenReturn(Optional.of(customer));
        when(serviceOfferingRepository.findByIdAndBusiness_Id(serviceId, businessId))
                .thenReturn(Optional.of(offering));
        when(workingHoursRepository.findByBusiness_IdAndDayOfWeek(eq(businessId), anyInt()))
                .thenReturn(Optional.of(hours));
        when(staffRepository.findEligibleForService(businessId, serviceId))
                .thenReturn(List.of(staffA, staffB));
        when(appointmentRepository.findByBusiness_IdAndCustomer_IdOrderByStartAtDesc(
                businessId, customerId))
                .thenAnswer(invocation -> customerAppointments);
        when(appointmentRepository.findForDay(eq(businessId), any(), any()))
                .thenAnswer(invocation -> {
                    LocalDate day = invocation.getArgument(1);
                    return dayAppointments.stream()
                            .filter(a -> a.getStartTime().toLocalDate().equals(day))
                            .toList();
                });
        when(appointmentRepository.save(any(Appointment.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service = new AppointmentService(
                appointmentRepository,
                businessRepository,
                serviceOfferingRepository,
                workingHoursRepository,
                timeOffRepository,
                customerRepository,
                staffRepository,
                staffHoursRepository,
                staffTimeOffRepository,
                events,
                new BusinessClock(Clock.fixed(NOW, ZoneOffset.UTC), businessRepository));
    }

    // -----------------------------------------------------------------
    // 1) En fazla 30 gün ileri
    // -----------------------------------------------------------------

    @Test
    void otuzuncuGuneRandevuAlinabilir() {
        Appointment created = book(TODAY.plusDays(30).atTime(10, 0), null);

        assertThat(created.getStartTime()).isEqualTo(TODAY.plusDays(30).atTime(10, 0));
    }

    @Test
    void otuzBirinciGuneRandevuReddedilir() {
        assertThatThrownBy(() -> book(TODAY.plusDays(31).atTime(10, 0), null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("30 gün");
    }

    // -----------------------------------------------------------------
    // 2) Aynı anda en fazla 3 aktif (gelecekteki) randevu
    // -----------------------------------------------------------------

    @Test
    void ucAktifRandevusuVarken_dorduncusuReddedilir() {
        customerAppointments.add(appointment(customer, staffA, TODAY.plusDays(1).atTime(10, 0), "BOOKED"));
        customerAppointments.add(appointment(customer, staffA, TODAY.plusDays(2).atTime(10, 0), "BOOKED"));
        customerAppointments.add(appointment(customer, staffA, TODAY.plusDays(3).atTime(10, 0), "BOOKED"));

        assertThatThrownBy(() -> book(TODAY.plusDays(4).atTime(10, 0), null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("en fazla 3");
    }

    @Test
    void gecmisVeIptalEdilenRandevularSayilmaz() {
        customerAppointments.add(appointment(customer, staffA, TODAY.plusDays(1).atTime(10, 0), "BOOKED"));
        customerAppointments.add(appointment(customer, staffA, TODAY.plusDays(2).atTime(10, 0), "BOOKED"));
        customerAppointments.add(appointment(customer, staffA, TODAY.minusDays(1).atTime(10, 0), "BOOKED"));
        customerAppointments.add(appointment(customer, staffA, TODAY.plusDays(3).atTime(10, 0), "CANCELLED"));

        Appointment created = book(TODAY.plusDays(4).atTime(10, 0), null);

        assertThat(created).isNotNull();
    }

    // -----------------------------------------------------------------
    // 3) Aynı müşteri, farklı çalışanda bile çakışan saate randevu alamaz
    // -----------------------------------------------------------------

    @Test
    void ayniMusteri_farkliCalisandaAyniSaateReddedilir() {
        LocalDateTime slot = TODAY.plusDays(1).atTime(11, 0);

        Appointment existing = appointment(customer, staffA, slot, "BOOKED");
        customerAppointments.add(existing);
        dayAppointments.add(existing);

        // Çalışan B o saatte boş
        assertThatThrownBy(() -> book(slot, staffB.getId()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("zaten bir randevun var");
    }

    @Test
    void ayniMusteri_kismenCakisanSaateDeReddedilir() {
        // 11:00 - 11:30 dururken 11:00 başlayan değil ama içine düşen bir slot yok;
        // 60 dakikalık mevcut randevu (11:00-12:00) ile 11:30 çakışır
        Appointment existing = appointment(customer, staffA, TODAY.plusDays(1).atTime(11, 0), "BOOKED");
        existing.setEndTime(TODAY.plusDays(1).atTime(12, 0));
        customerAppointments.add(existing);
        dayAppointments.add(existing);

        assertThatThrownBy(() -> book(TODAY.plusDays(1).atTime(11, 30), staffB.getId()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("zaten bir randevun var");
    }

    // -----------------------------------------------------------------
    // 4) Gönderilen saat gerçekten boş bir slot olmalı
    // -----------------------------------------------------------------

    @Test
    void slotaDenkGelmeyenSaatReddedilir() {
        assertThatThrownBy(() -> book(TODAY.plusDays(1).atTime(10, 7), null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("uygun bir başlangıç saati değil");
    }

    @Test
    void doluSlotReddedilir() {
        LocalDateTime slot = TODAY.plusDays(1).atTime(14, 0);

        // İki çalışan da o saatte başka müşteriyle dolu
        dayAppointments.add(appointment(otherCustomer, staffA, slot, "BOOKED"));
        dayAppointments.add(appointment(otherCustomer, staffB, slot, "BOOKED"));

        assertThatThrownBy(() -> book(slot, null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("dolu");
    }

    @Test
    void bosVeSlotaDenkGelenSaatKabulEdilir() {
        Appointment created = book(TODAY.plusDays(1).atTime(14, 30), null);

        assertThat(created.getStartTime()).isEqualTo(TODAY.plusDays(1).atTime(14, 30));
        assertThat(created.getCustomer()).isSameAs(customer);
    }

    // -----------------------------------------------------------------
    // 5) Sınırlar işletme ayarından gelir
    // -----------------------------------------------------------------

    @Test
    void isletmeIleriTarihSiniriniDegistirirse_yeniSinirUygulanir() {
        business.setMaxBookingDaysAhead(7);

        assertThat(book(TODAY.plusDays(7).atTime(10, 0), null)).isNotNull();

        assertThatThrownBy(() -> book(TODAY.plusDays(8).atTime(10, 0), null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("7 gün");
    }

    @Test
    void isletmeAktifRandevuSiniriniDegistirirse_yeniSinirUygulanir() {
        business.setMaxActiveAppointmentsPerCustomer(1);
        customerAppointments.add(appointment(customer, staffA, TODAY.plusDays(1).atTime(10, 0), "BOOKED"));

        assertThatThrownBy(() -> book(TODAY.plusDays(2).atTime(10, 0), null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("en fazla 1");
    }

    @Test
    void musteriSayfasiCizelgesi_ileriTarihSinirininOtesindeBos() {
        assertThat(service.getDaySchedule(businessId, serviceId, TODAY.plusDays(30), null))
                .isNotEmpty();
        assertThat(service.getDaySchedule(businessId, serviceId, TODAY.plusDays(31), null))
                .isEmpty();
    }

    // -----------------------------------------------------------------
    // 6) İşletme panelinden elle randevu
    // -----------------------------------------------------------------

    @Test
    void yoneticiElleRandevu_ileriTarihVeAktifSinirinaTakilmaz() {
        customerAppointments.add(appointment(customer, staffA, TODAY.plusDays(1).atTime(10, 0), "BOOKED"));
        customerAppointments.add(appointment(customer, staffA, TODAY.plusDays(2).atTime(10, 0), "BOOKED"));
        customerAppointments.add(appointment(customer, staffA, TODAY.plusDays(3).atTime(10, 0), "BOOKED"));

        // 45. gün, slota denk gelmeyen 10:15, müşterinin zaten 3 aktif randevusu var
        Appointment created = service.createAppointmentByBusiness(
                businessId, serviceId, customerId,
                TODAY.plusDays(45).atTime(10, 15), null, null);

        assertThat(created.getStartTime()).isEqualTo(TODAY.plusDays(45).atTime(10, 15));
    }

    @Test
    void yoneticiElleRandevu_ayniMusteriyeCakisanSaatYazamaz() {
        LocalDateTime slot = TODAY.plusDays(1).atTime(11, 0);
        Appointment existing = appointment(customer, staffA, slot, "BOOKED");
        customerAppointments.add(existing);
        dayAppointments.add(existing);

        assertThatThrownBy(() -> service.createAppointmentByBusiness(
                        businessId, serviceId, customerId, slot, null, staffB.getId()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Bu müşterinin bu saatte zaten bir randevusu var");
    }

    // -----------------------------------------------------------------

    private Appointment book(LocalDateTime start, UUID staffId) {
        return service.createAppointment(
                businessId, serviceId, customerId, start, null, staffId);
    }

    private Customer customer(UUID id, String name) {
        Customer c = new Customer();
        ReflectionTestUtils.setField(c, "id", id);
        c.setFullName(name);
        c.setPhone("+90555" + Math.abs(id.hashCode() % 10_000_000));
        c.setBusiness(business);
        return c;
    }

    private static Staff staff(String name) {
        Staff s = new Staff();
        ReflectionTestUtils.setField(s, "id", UUID.randomUUID());
        s.setName(name);
        return s;
    }

    private Appointment appointment(
            Customer owner,
            Staff staff,
            LocalDateTime start,
            String status) {

        Appointment a = new Appointment();
        ReflectionTestUtils.setField(a, "id", UUID.randomUUID());
        a.setBusiness(business);
        a.setService(offering);
        a.setCustomer(owner);
        a.setStaff(staff);
        a.setStartTime(start);
        a.setEndTime(start.plusMinutes(30));
        a.setStatus(status);
        return a;
    }
}
