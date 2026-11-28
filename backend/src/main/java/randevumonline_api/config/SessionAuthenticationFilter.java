package randevumonline_api.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import randevumonline_api.CustomerAuthController;
import randevumonline_api.service.BusinessAdminService;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

// Oturumdaki giriş bilgilerini (adminLoggedIn, customerId, ...) her istekte
// Spring Security kimliğine çevirir. Yetki kuralları SecurityConfig'te
// bu kimliğe göre uygulanır.
//
// Kimlik oturuma yazılmaz; her istekte oturumdan yeniden okunur.
// Böylece giriş/çıkış kodu değişmeden çalışmaya devam eder.
//
// Bilerek @Component DEĞİL: Spring Boot onu güvenlik zincirinin dışında
// ikinci kez çalıştırmasın diye SecurityConfig içinde elle oluşturulur.
public class SessionAuthenticationFilter extends OncePerRequestFilter {

    // İşletme yöneticisi oturumu
    static final String ADMIN_LOGGED_IN = "adminLoggedIn";
    static final String ADMIN_USER_ID = "adminUserId";
    static final String ADMIN_BUSINESS_ID = "adminBusinessId";

    // Platform yöneticisi oturumu
    static final String PLATFORM_LOGGED_IN = "platformAdminLoggedIn";
    static final String PLATFORM_USER_ID = "platformAdminUserId";

    private final BusinessAdminService businessAdminService;

    public SessionAuthenticationFilter(BusinessAdminService businessAdminService) {
        this.businessAdminService = businessAdminService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {

        HttpSession session = request.getSession(false);

        if (session != null) {
            SessionPrincipal principal = readPrincipal(session);

            if (principal != null) {
                SecurityContext context =
                        SecurityContextHolder.createEmptyContext();

                context.setAuthentication(
                        UsernamePasswordAuthenticationToken.authenticated(
                                principal, null, authorities(principal)));

                SecurityContextHolder.setContext(context);
            }
        }

        try {
            chain.doFilter(request, response);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private SessionPrincipal readPrincipal(HttpSession session) {
        UUID platformUserId = null;
        UUID adminUserId = null;
        UUID adminBusinessId = null;

        // Platform yöneticisi
        if (Boolean.TRUE.equals(session.getAttribute(PLATFORM_LOGGED_IN))
                && session.getAttribute(PLATFORM_USER_ID) instanceof UUID id) {
            platformUserId = id;
        }

        // İşletme yöneticisi: hesabı hâlâ aktif olmalı
        if (Boolean.TRUE.equals(session.getAttribute(ADMIN_LOGGED_IN))
                && session.getAttribute(ADMIN_USER_ID) instanceof UUID id
                && session.getAttribute(ADMIN_BUSINESS_ID) instanceof UUID businessId) {

            if (businessAdminService.findActiveById(id).isPresent()) {
                adminUserId = id;
                adminBusinessId = businessId;
            } else {
                // Hesap pasife alınmış: yönetici bilgisini oturumdan sil
                session.removeAttribute(ADMIN_LOGGED_IN);
                session.removeAttribute(ADMIN_USER_ID);
                session.removeAttribute(ADMIN_BUSINESS_ID);
            }
        }

        // Müşteri
        UUID customerId = null;
        UUID customerBusinessId = null;

        if (session.getAttribute(CustomerAuthController.SESSION_CUSTOMER_ID)
                    instanceof UUID id
                && session.getAttribute(
                        CustomerAuthController.SESSION_CUSTOMER_BUSINESS_ID)
                    instanceof UUID businessId) {
            customerId = id;
            customerBusinessId = businessId;
        }

        if (platformUserId == null && adminUserId == null && customerId == null) {
            return null;
        }

        return new SessionPrincipal(
                platformUserId,
                adminUserId,
                adminBusinessId,
                customerId,
                customerBusinessId);
    }

    private static List<GrantedAuthority> authorities(SessionPrincipal principal) {
        List<GrantedAuthority> authorities = new ArrayList<>();

        if (principal.platformAdminUserId() != null) {
            authorities.add(role(SessionPrincipal.ROLE_PLATFORM_ADMIN));
        }

        if (principal.businessAdminUserId() != null) {
            authorities.add(role(SessionPrincipal.ROLE_BUSINESS_ADMIN));
        }

        if (principal.customerId() != null) {
            authorities.add(role(SessionPrincipal.ROLE_CUSTOMER));
        }

        return authorities;
    }

    private static GrantedAuthority role(String name) {
        return new SimpleGrantedAuthority("ROLE_" + name);
    }
}
