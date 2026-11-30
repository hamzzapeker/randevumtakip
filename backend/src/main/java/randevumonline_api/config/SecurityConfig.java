
package randevumonline_api.config;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import randevumonline_api.customer.CustomerRememberFilter;
import randevumonline_api.service.BusinessAdminService;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.function.BiPredicate;
import java.util.function.Predicate;
import java.util.function.Supplier;

import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.OPTIONS;
import static org.springframework.http.HttpMethod.PATCH;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;

// Bütün yetki kuralları burada, tek yerde.
//
// Varsayılan: REDDET. Bir adres aşağıda açıkça izin verilmediyse
// girişsiz istekte 401, giriş yapılmışsa 403 döner. Yeni bir endpoint
// eklendiğinde buraya kural yazılmadıkça kimse kullanamaz.
//
// Kimlik SessionAuthenticationFilter tarafından oturumdan okunur.
// İşletmeye bağlı kurallarda rol YETMEZ: adresteki {businessId} ile
// oturumdaki işletme kimliği de eşleşmelidir (adminOf / customerOf).
// Controller'lardaki kontroller ikinci savunma katmanı olarak kalır.
@Configuration
public class SecurityConfig {

    // Müşteri ve yönetici uçlarının ortak başlangıcı
    private static final String B = "/api/businesses/{businessId}";

    // Güvenlik katmanının hata mesajları (controller mesajlarından ayrı)
    public static final String MSG_UNAUTHORIZED = "Bu işlem için giriş yapmalısın.";
    public static final String MSG_FORBIDDEN = "Bu işlem için yetkin yok.";

    public static final String CODE_UNAUTHENTICATED = "UNAUTHENTICATED";
    public static final String CODE_FORBIDDEN = "FORBIDDEN";

    // CSRF tokenı eksik ya da eşleşmiyor: genelde sayfa uzun süre açık kalmış
    // ya da oturum yenilenmiştir. Yetkisizlikten ayrı tutulur ki kullanıcıya
    // "yetkin yok" yerine "sayfayı yenile" denebilsin.
    public static final String CODE_CSRF_INVALID = "CSRF_INVALID";
    public static final String MSG_CSRF_INVALID = "Sayfanın süresi doldu, lütfen sayfayı yenile.";

    // Siteye izin verilen adresler (virgülle ayrılır).
    // Canlıda: APP_CORS_ORIGINS=https://randevumtakip.com
    @Value("${app.cors.allowed-origins:http://localhost:5173,http://localhost:5174}")
    private String allowedOrigins;

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            BusinessAdminService businessAdminService,
            CustomerRememberFilter customerRememberFilter)
            throws Exception {

        SessionAuthenticationFilter sessionAuthenticationFilter =
                new SessionAuthenticationFilter(businessAdminService);

        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf
                .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
            )
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
            )
            // Spring'in kendi giriş ekranları kullanılmıyor
            .httpBasic(basic -> basic.disable())
            .formLogin(form -> form.disable())
            .logout(logout -> logout.disable())
            .requestCache(cache -> cache.disable())

            // 1) "Beni hatırla" çerezi varsa müşteri oturumunu geri yükle,
            // 2) sonra oturumu Spring Security kimliğine çevir.
            // İkisi de yetki kontrolünden ÖNCE çalışmalı.
            .addFilterBefore(customerRememberFilter, AnonymousAuthenticationFilter.class)
            .addFilterAfter(sessionAuthenticationFilter, CustomerRememberFilter.class)

            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((request, response, exception) ->
                    writeError(response, HttpServletResponse.SC_UNAUTHORIZED,
                            CODE_UNAUTHENTICATED, MSG_UNAUTHORIZED))
                .accessDeniedHandler((request, response, exception) -> {
                    if (exception instanceof CsrfException) {
                        writeError(response, HttpServletResponse.SC_FORBIDDEN,
                                CODE_CSRF_INVALID, MSG_CSRF_INVALID);
                    } else {
                        writeError(response, HttpServletResponse.SC_FORBIDDEN,
                                CODE_FORBIDDEN, MSG_FORBIDDEN);
                    }
                })
            )

            .authorizeHttpRequests(auth -> auth

                // --- Altyapı ---
                .requestMatchers(OPTIONS, "/**").permitAll()
                .requestMatchers("/error").permitAll()
                .requestMatchers(GET, "/api/health").permitAll()

                // --- Giriş / çıkış (herkese açık) ---
                .requestMatchers(GET, "/api/admin/csrf").permitAll()
                .requestMatchers(POST, "/api/admin/login", "/api/admin/logout").permitAll()
                .requestMatchers(POST,
                        "/api/platform-admin/login",
                        "/api/platform-admin/logout").permitAll()

                // --- Tanıtım sitesi ve PWA (herkese açık) ---
                .requestMatchers(POST, "/api/applications").permitAll()
                .requestMatchers(GET, "/api/public/app/**").permitAll()

                // --- Müşteri sayfası (herkese açık, müşteri bilgisi içermez) ---
                .requestMatchers(GET, "/api/businesses/slug/{slug}").permitAll()
                .requestMatchers(GET,
                        B + "/profile",
                        B + "/services/active",
                        B + "/staff-options",
                        B + "/appointments/available-slots",
                        B + "/appointments/day-schedule",
                        B + "/customer-push/public-key").permitAll()

                // --- Müşteri girişi (herkese açık) ---
                // TODO.md: request-code için istek sınırı (rate limit)
                .requestMatchers(GET,
                        B + "/customer-auth/csrf",
                        // Girişsizken controller kendi 401'ini döner
                        B + "/customer-auth/me").permitAll()
                .requestMatchers(POST,
                        B + "/customer-auth/request-code",
                        B + "/customer-auth/verify-code",
                        B + "/customer-auth/firebase-login",
                        B + "/customer-auth/logout").permitAll()

                // --- O işletmenin müşterisi ---
                .requestMatchers(POST, B + "/appointments").access(customerOf())
                .requestMatchers(PUT, B + "/customer-auth/me").access(customerOf())
                .requestMatchers(GET, B + "/my-appointments").access(customerOf())
                .requestMatchers(PATCH, B + "/my-appointments/{appointmentId}/cancel")
                        .access(customerOf())
                .requestMatchers(POST,
                        B + "/customer-push/subscribe",
                        B + "/customer-push/unsubscribe").access(customerOf())

                // --- Platform yöneticisi ---
                .requestMatchers("/api/platform-admin/**").access(platformAdmin())
                .requestMatchers(GET, "/api/database-check").access(platformAdmin())
                .requestMatchers(GET, "/api/businesses").access(platformAdmin())
                .requestMatchers(POST, "/api/businesses").access(platformAdmin())
                .requestMatchers(PUT, "/api/businesses/{id}").access(platformAdmin())
                .requestMatchers(PATCH, "/api/businesses/{id}/status").access(platformAdmin())

                // --- İşletme yöneticisinin kendi hesabı ---
                .requestMatchers(GET, "/api/admin/me").access(businessAdmin())
                .requestMatchers(POST, "/api/admin/change-password").access(businessAdmin())

                // --- O işletmenin yöneticisi: işletme altındaki diğer her şey ---
                // randevular, hizmetler, çalışma saatleri, kapalı zamanlar,
                // personel, müşteriler, ayarlar, bildirimler, push
                .requestMatchers(GET, B + "/**").access(adminOf())
                .requestMatchers(POST, B + "/**").access(adminOf())
                .requestMatchers(PUT, B + "/**").access(adminOf())
                .requestMatchers(PATCH, B + "/**").access(adminOf())
                .requestMatchers(DELETE, B + "/**").access(adminOf())

                // --- Listede olmayan her şey ---
                .anyRequest().denyAll()
            );

        return http.build();
    }

    // -----------------------------------------------------------------
    // Yetki kuralları
    //
    // 401 ile 403 ayrımı:
    //  * Gerekli rol HİÇ yoksa (girişsiz, ya da başka türde bir oturum,
    //    ör. işletme panelinde yalnızca platform oturumu kalmışsa) 401.
    //    Frontend bunu "oturum sona erdi, yeniden giriş yap" diye gösterir.
    //  * Rol var ama adresteki {businessId} oturumdaki işletme değilse 403.
    //
    // Rol eksikliği InsufficientAuthenticationException ile bildirilir;
    // Spring Security bunu authenticationEntryPoint'e (401) yönlendirir.
    // -----------------------------------------------------------------

    static AuthorizationManager<RequestAuthorizationContext> platformAdmin() {
        return requireRole(SessionPrincipal::isPlatformAdmin);
    }

    static AuthorizationManager<RequestAuthorizationContext> businessAdmin() {
        return requireRole(SessionPrincipal::isBusinessAdmin);
    }

    // Rol + adresteki {businessId} oturumdaki yöneticinin işletmesi mi?
    static AuthorizationManager<RequestAuthorizationContext> adminOf() {
        return businessMatch(SessionPrincipal::isBusinessAdmin, SessionPrincipal::isAdminOf);
    }

    // Rol + adresteki {businessId} müşterinin giriş yaptığı işletme mi?
    static AuthorizationManager<RequestAuthorizationContext> customerOf() {
        return businessMatch(SessionPrincipal::isCustomer, SessionPrincipal::isCustomerOf);
    }

    private static AuthorizationManager<RequestAuthorizationContext> requireRole(
            Predicate<SessionPrincipal> hasRole) {

        return (Supplier<? extends Authentication> authentication,
                RequestAuthorizationContext context) -> {

            principalWithRole(authentication.get(), hasRole);
            return new AuthorizationDecision(true);
        };
    }

    private static AuthorizationManager<RequestAuthorizationContext> businessMatch(
            Predicate<SessionPrincipal> hasRole,
            BiPredicate<SessionPrincipal, UUID> rule) {

        return (Supplier<? extends Authentication> authentication,
                RequestAuthorizationContext context) -> {

            // Rol yoksa burada 401 fırlatılır
            SessionPrincipal principal = principalWithRole(authentication.get(), hasRole);

            UUID businessId;

            try {
                businessId = UUID.fromString(context.getVariables().get("businessId"));
            } catch (RuntimeException invalidOrMissing) {
                return new AuthorizationDecision(false);
            }

            // Rol var; işletme eşleşmiyorsa 403
            return new AuthorizationDecision(rule.test(principal, businessId));
        };
    }

    private static SessionPrincipal principalWithRole(
            Authentication authentication,
            Predicate<SessionPrincipal> hasRole) {

        if (authentication != null
                && authentication.getPrincipal() instanceof SessionPrincipal principal
                && hasRole.test(principal)) {
            return principal;
        }

        throw new InsufficientAuthenticationException(MSG_UNAUTHORIZED);
    }

    private static void writeError(
            HttpServletResponse response,
            int status,
            String code,
            String message) throws IOException {

        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        // Frontend bazı yerlerde "error", bazı yerlerde "message" okuyor.
        // "code" makine içindir: isteği güvenlik katmanının reddettiğini gösterir.
        response.getWriter().write(
                "{\"code\":\"" + code + "\",\"error\":\"" + message
                        + "\",\"message\":\"" + message + "\"}");
    }

    // CustomerRememberFilter yalnızca güvenlik zincirinin içinde çalışsın;
    // Spring Boot onu ayrıca (zincirden sonra) bir kez daha eklemesin.
    @Bean
    public FilterRegistrationBean<CustomerRememberFilter>
            disableAutomaticRememberFilterRegistration(
                    CustomerRememberFilter customerRememberFilter) {

        FilterRegistrationBean<CustomerRememberFilter> registration =
                new FilterRegistrationBean<>(customerRememberFilter);

        registration.setEnabled(false);

        return registration;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOrigins(
            Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toList()
        );

        configuration.setAllowedMethods(List.of(
            "GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"
        ));

        configuration.setAllowedHeaders(List.of(
            "Content-Type",
            "X-CSRF-TOKEN",
            "X-XSRF-TOKEN"
        ));

        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/**", configuration);

        return source;
    }

    @Bean
    public org.springframework.security.crypto.password.PasswordEncoder passwordEncoder() {
        return new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder();
    }
}
