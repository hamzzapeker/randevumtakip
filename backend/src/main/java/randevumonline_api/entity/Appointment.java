
package randevumonline_api.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.UUID;

@Entity
@Table(name = "appointment")
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "business_id", nullable = false)
    private Business business;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "service_id", nullable = false)
    private ServiceOffering service;

    @Column(name = "customer_name", nullable = false, length = 150)
    private String customerName;

    @Column(name = "customer_phone", nullable = false, length = 30)
    private String customerPhone;

    // Randevuyu alan, telefonu doğrulanmış müşteri.
    // Eski randevularda boştur. "Aynı işletme" kuralı veritabanında
    // (fk_appointment_customer_same_business) tanımlı olduğu için
    // Hibernate'in ayrıca bir kısıt oluşturmasını istemiyoruz.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(
            name = "customer_id",
            foreignKey = @ForeignKey(ConstraintMode.NO_CONSTRAINT))
    private Customer customer;

    // Randevuyu yapacak çalışan. "Aynı işletme" ve çakışma kuralları
    // veritabanında tanımlı (V9), bu yüzden Hibernate kısıt oluşturmuyor.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "staff_id",
            nullable = false,
            foreignKey = @ForeignKey(ConstraintMode.NO_CONSTRAINT))
    private Staff staff;

    // Randevunun zaman anı (veritabanında timestamptz, V20).
    // İşletmenin duvar saatiyle görmek/vermek için getStartTime/setStartTime.
    @Column(name = "start_time", nullable = false)
    private Instant startAt;

    @Column(name = "end_time", nullable = false)
    private Instant endAt;

    @Column(nullable = false, length = 20)
    private String status = "BOOKED";

    @Column(columnDefinition = "TEXT")
    private String notes;

    public Appointment() {
    }

    public UUID getId() {
        return id;
    }

    public Business getBusiness() {
        return business;
    }

    public void setBusiness(Business business) {
        this.business = business;
    }

    public ServiceOffering getService() {
        return service;
    }

    public void setService(ServiceOffering service) {
        this.service = service;
    }

    public String getCustomerName() {
        return customerName;
    }

    public void setCustomerName(String customerName) {
        this.customerName = customerName;
    }

    public String getCustomerPhone() {
        return customerPhone;
    }

    public void setCustomerPhone(String customerPhone) {
        this.customerPhone = customerPhone;
    }

    public Instant getStartAt() {
        return startAt;
    }

    public void setStartAt(Instant startAt) {
        this.startAt = startAt;
    }

    public Instant getEndAt() {
        return endAt;
    }

    public void setEndAt(Instant endAt) {
        this.endAt = endAt;
    }

    // --- İşletmenin duvar saatiyle (business.timezone) ---
    // API, SMS metinleri ve iş kuralları bu saatle çalışır. İşletme
    // atanmadan saat verilemez, çünkü hangi saat dilimi olduğu bilinmez.

    public LocalDateTime getStartTime() {
        return startAt == null ? null : LocalDateTime.ofInstant(startAt, zone());
    }

    public void setStartTime(LocalDateTime startTime) {
        this.startAt = startTime == null ? null : startTime.atZone(zone()).toInstant();
    }

    public LocalDateTime getEndTime() {
        return endAt == null ? null : LocalDateTime.ofInstant(endAt, zone());
    }

    public void setEndTime(LocalDateTime endTime) {
        this.endAt = endTime == null ? null : endTime.atZone(zone()).toInstant();
    }

    private ZoneId zone() {
        if (business == null) {
            throw new IllegalStateException(
                    "Randevunun işletmesi belirlenmeden saat çevrilemez.");
        }

        return business.getZoneId();
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Staff getStaff() {
        return staff;
    }

    public void setStaff(Staff staff) {
        this.staff = staff;
    }

    public Customer getCustomer() {
        return customer;
    }

    public void setCustomer(Customer customer) {
        this.customer = customer;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }
}
