package randevumonline_api.config;

import java.util.UUID;

// Bir isteği yapan kişinin oturumdan okunan kimliği.
// Aynı tarayıcıda hem işletme yöneticisi hem müşteri oturumu olabilir;
// bu yüzden iki işletme kimliği ayrı tutulur. Olmayan alan null'dır.
public record SessionPrincipal(
        UUID platformAdminUserId,
        UUID businessAdminUserId,
        // İşletme yöneticisinin bağlı olduğu işletme
        UUID adminBusinessId,
        UUID customerId,
        // Müşterinin giriş yaptığı işletme
        UUID customerBusinessId
) {

    public static final String ROLE_PLATFORM_ADMIN = "PLATFORM_ADMIN";
    public static final String ROLE_BUSINESS_ADMIN = "BUSINESS_ADMIN";
    public static final String ROLE_CUSTOMER = "CUSTOMER";

    public boolean isPlatformAdmin() {
        return platformAdminUserId != null;
    }

    public boolean isBusinessAdmin() {
        return businessAdminUserId != null && adminBusinessId != null;
    }

    public boolean isCustomer() {
        return customerId != null && customerBusinessId != null;
    }

    public boolean isAdminOf(UUID businessId) {
        return businessAdminUserId != null
                && adminBusinessId != null
                && adminBusinessId.equals(businessId);
    }

    public boolean isCustomerOf(UUID businessId) {
        return customerId != null
                && customerBusinessId != null
                && customerBusinessId.equals(businessId);
    }
}
