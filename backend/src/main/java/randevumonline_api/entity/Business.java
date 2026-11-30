
package randevumonline_api.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;

import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;

@Entity
@Table(name = "business")
public class Business {

    @Id
    @UuidGenerator
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "slug", nullable = false, unique = true, length = 100)
    private String slug;

    @Column(name = "timezone", nullable = false, length = 100)
    private String timezone = "Europe/Istanbul";

    @Column(name = "status", nullable = false, length = 20)
    private String status = "ACTIVE";

    // Neden askıda? null = elle, "UNPAID" = ödeme yapılmadığı için (V14)
    @Column(name = "suspended_reason", length = 20)
    private String suspendedReason;

    // Müşteri sayfasında görünen bilgiler (hepsi isteğe bağlı)
    @Column(name = "description", length = 500)
    private String description;

    @Column(name = "phone", length = 20)
    private String phone;

    @Column(name = "address", length = 300)
    private String address;

    @Column(name = "map_url", length = 500)
    private String mapUrl;

    @Column(name = "instagram", length = 30)
    private String instagram;

    // Randevuya bu kadar saatten az kaldıysa müşteri online iptal edemez
    @Column(name = "customer_cancel_min_hours", nullable = false)
    private int customerCancelMinHours = 2;

    // Müşteri en fazla kaç gün sonrasına online randevu alabilir (V21, O3)
    @Column(name = "max_booking_days_ahead", nullable = false)
    private int maxBookingDaysAhead = 30;

    // Bir müşterinin aynı anda en fazla kaç aktif (gelecekteki) randevusu olabilir (V21, O3)
    @Column(name = "max_active_appointments_per_customer", nullable = false)
    private int maxActiveAppointmentsPerCustomer = 3;

    // SMS bildirim ayarları (V11)
    @Column(name = "sms_confirmation", nullable = false)
    private boolean smsConfirmation = false;

    @Column(name = "sms_changes", nullable = false)
    private boolean smsChanges = false;

    @Column(name = "sms_reminder", nullable = false)
    private boolean smsReminder = false;

    @Column(name = "reminder_hours_before", nullable = false)
    private int reminderHoursBefore = 3;

    // İşletme sahibine yeni randevu / müşteri iptali bildirimi
    @Column(name = "notify_owner", nullable = false)
    private boolean notifyOwner = false;

    @Column(name = "notify_phone", length = 20)
    private String notifyPhone;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public Business() {
}

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getSlug() {
        return slug;
    }

    public void setSlug(String slug) {
        this.slug = slug;
    }

    public String getTimezone() {
        return timezone;
    }

    public void setTimezone(String timezone) {
        this.timezone = timezone;
    }

    // Randevu saatleri bu saat dilimine göre yorumlanır (K3).
    // Değer boş ya da geçersizse varsayılan: Europe/Istanbul.
    public ZoneId getZoneId() {
        if (timezone == null || timezone.isBlank()) {
            return DEFAULT_ZONE;
        }

        try {
            return ZoneId.of(timezone.trim());
        } catch (java.time.DateTimeException invalid) {
            return DEFAULT_ZONE;
        }
    }

    public static final ZoneId DEFAULT_ZONE = ZoneId.of("Europe/Istanbul");

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getSuspendedReason() {
        return suspendedReason;
    }

    public void setSuspendedReason(String suspendedReason) {
        this.suspendedReason = suspendedReason;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public String getMapUrl() {
        return mapUrl;
    }

    public void setMapUrl(String mapUrl) {
        this.mapUrl = mapUrl;
    }

    public String getInstagram() {
        return instagram;
    }

    public void setInstagram(String instagram) {
        this.instagram = instagram;
    }

    public int getCustomerCancelMinHours() {
        return customerCancelMinHours;
    }

    public void setCustomerCancelMinHours(int customerCancelMinHours) {
        this.customerCancelMinHours = customerCancelMinHours;
    }

    public int getMaxBookingDaysAhead() {
        return maxBookingDaysAhead;
    }

    public void setMaxBookingDaysAhead(int maxBookingDaysAhead) {
        this.maxBookingDaysAhead = maxBookingDaysAhead;
    }

    public int getMaxActiveAppointmentsPerCustomer() {
        return maxActiveAppointmentsPerCustomer;
    }

    public void setMaxActiveAppointmentsPerCustomer(int maxActiveAppointmentsPerCustomer) {
        this.maxActiveAppointmentsPerCustomer = maxActiveAppointmentsPerCustomer;
    }

    public boolean isSmsConfirmation() {
        return smsConfirmation;
    }

    public void setSmsConfirmation(boolean smsConfirmation) {
        this.smsConfirmation = smsConfirmation;
    }

    public boolean isSmsChanges() {
        return smsChanges;
    }

    public void setSmsChanges(boolean smsChanges) {
        this.smsChanges = smsChanges;
    }

    public boolean isSmsReminder() {
        return smsReminder;
    }

    public void setSmsReminder(boolean smsReminder) {
        this.smsReminder = smsReminder;
    }

    public int getReminderHoursBefore() {
        return reminderHoursBefore;
    }

    public void setReminderHoursBefore(int reminderHoursBefore) {
        this.reminderHoursBefore = reminderHoursBefore;
    }

    public boolean isNotifyOwner() {
        return notifyOwner;
    }

    public void setNotifyOwner(boolean notifyOwner) {
        this.notifyOwner = notifyOwner;
    }

    public String getNotifyPhone() {
        return notifyPhone;
    }

    public void setNotifyPhone(String notifyPhone) {
        this.notifyPhone = notifyPhone;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }


    @PrePersist
protected void onCreate() {
    Instant now = Instant.now();
    createdAt = now;
    updatedAt = now;
}

@PreUpdate
protected void onUpdate() {
    updatedAt = Instant.now();
}
}
