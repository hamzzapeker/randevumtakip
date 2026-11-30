package randevumonline_api.security;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.security.autoconfigure.SecurityAutoConfiguration;
import org.springframework.boot.security.autoconfigure.web.servlet.SecurityFilterAutoConfiguration;
import org.springframework.boot.security.autoconfigure.web.servlet.ServletWebSecurityAutoConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import randevumonline_api.CustomerAuthController;
import randevumonline_api.billing.PlatformBillingService;
import randevumonline_api.config.SecurityConfig;
import randevumonline_api.customer.CustomerRememberService;
import randevumonline_api.entity.BusinessAdmin;
import randevumonline_api.firebase.FirebaseAuthService;
import randevumonline_api.lead.BusinessApplicationService;
import randevumonline_api.push.PushService;
import randevumonline_api.repository.BusinessRepository;
import randevumonline_api.repository.SmsMessageRepository;
import randevumonline_api.repository.StaffRepository;
import randevumonline_api.service.AdminAccessService;
import randevumonline_api.service.AppointmentService;
import randevumonline_api.service.BusinessAdminService;
import randevumonline_api.service.BusinessService;
import randevumonline_api.service.BusinessSettingsService;
import randevumonline_api.service.BusinessTimeOffService;
import randevumonline_api.service.BusinessWorkingHoursService;
import randevumonline_api.service.CustomerAppointmentService;
import randevumonline_api.service.CustomerAuthService;
import randevumonline_api.service.CustomerDirectoryService;
import randevumonline_api.service.ManualAppointmentService;
import randevumonline_api.service.PlatformAdminService;
import randevumonline_api.service.ServiceOfferingService;
import randevumonline_api.service.StaffManagementService;
import randevumonline_api.service.StaffScheduleService;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

// K2: SecurityConfig'teki bütün yetki kuralları.
//
// Bütün controller'lar gerçek adresleriyle yüklenir; servisler sahte (mock).
// "Reddedildi" = güvenlik katmanı reddetti (yanıtta code=UNAUTHENTICATED/FORBIDDEN).
// "Geçti"      = istek güvenlik katmanını geçip controller'a ulaştı
//                (controller'ın kendi cevabı ne olursa olsun).
@WebMvcTest
@ImportAutoConfiguration({
        SecurityAutoConfiguration.class,
        ServletWebSecurityAutoConfiguration.class,
        SecurityFilterAutoConfiguration.class
})
@Import({SecurityConfig.class, AdminAccessService.class})
class SecurityRulesTest {

    // İşletme A: oturumların bağlı olduğu işletme. İşletme B: başka bir işletme.
    static final UUID A = UUID.fromString("aaaaaaaa-0000-0000-0000-000000000001");
    static final UUID B = UUID.fromString("bbbbbbbb-0000-0000-0000-000000000002");

    static final UUID ADMIN_ID = UUID.randomUUID();
    static final UUID PLATFORM_ID = UUID.randomUUID();
    static final UUID CUSTOMER_ID = UUID.randomUUID();
    static final UUID ANY_ID = UUID.randomUUID();

    static final String CSRF = "test-csrf-token";
    static final String REMEMBER_TOKEN = "hatirla-anahtari";

    // ---------------------------------------------------------------
    // Uç listeleri ("METOT adres"). {B} yerine işletme kimliği konur.
    // ---------------------------------------------------------------

    static final List<String> PUBLIC = List.of(
            "GET /api/health",
            "GET /api/admin/csrf",
            "POST /api/admin/login",
            "POST /api/admin/logout",
            "POST /api/platform-admin/login",
            "POST /api/platform-admin/logout",
            "POST /api/applications",
            "GET /api/public/app/deneme-berber/manifest",
            "GET /api/public/app/deneme-berber/icon/192",
            "GET /api/businesses/slug/deneme-berber",
            "GET {B}/profile",
            "GET {B}/services/active",
            "GET {B}/staff-options",
            "GET {B}/appointments/available-slots?serviceId=" + ANY_ID + "&date=2030-01-07",
            "GET {B}/appointments/day-schedule?serviceId=" + ANY_ID + "&date=2030-01-07",
            "GET {B}/customer-push/public-key",
            "GET {B}/customer-auth/csrf",
            "GET {B}/customer-auth/me",
            "POST {B}/customer-auth/request-code",
            "POST {B}/customer-auth/verify-code",
            "POST {B}/customer-auth/firebase-login",
            "POST {B}/customer-auth/logout");

    static final List<String> CUSTOMER = List.of(
            "POST {B}/appointments",
            "PUT {B}/customer-auth/me",
            "GET {B}/my-appointments",
            "PATCH {B}/my-appointments/" + ANY_ID + "/cancel",
            "POST {B}/customer-push/subscribe",
            "POST {B}/customer-push/unsubscribe");

    static final List<String> BUSINESS_ADMIN = List.of(
            // Randevular
            "GET {B}/appointments",
            "GET {B}/appointments?status=BOOKED",
            "GET {B}/appointments/by-date?date=2030-01-07",
            "PATCH {B}/appointments/" + ANY_ID + "/reschedule",
            "PATCH {B}/appointments/" + ANY_ID + "/cancel",
            "POST {B}/appointments/manual",
            // Hizmetler
            "GET {B}/services",
            "POST {B}/services",
            "PUT {B}/services/" + ANY_ID,
            "PATCH {B}/services/" + ANY_ID + "/deactivate",
            "PATCH {B}/services/" + ANY_ID + "/reactivate",
            // Çalışma saatleri (K1'deki "01" ve "+1" dahil)
            "GET {B}/working-hours",
            "PUT {B}/working-hours/1",
            "PUT {B}/working-hours/01",
            "PUT {B}/working-hours/+1",
            // Kapalı zamanlar
            "GET {B}/time-offs",
            "POST {B}/time-offs",
            "DELETE {B}/time-offs/" + ANY_ID,
            // Personel
            "GET {B}/staff",
            "POST {B}/staff",
            "PUT {B}/staff/" + ANY_ID,
            "PATCH {B}/staff/" + ANY_ID + "/active",
            "GET {B}/staff/" + ANY_ID + "/schedule",
            "PUT {B}/staff/" + ANY_ID + "/hours",
            "POST {B}/staff/" + ANY_ID + "/time-offs",
            "DELETE {B}/staff/" + ANY_ID + "/time-offs/" + ANY_ID,
            // Müşteriler
            "GET {B}/customers",
            "GET {B}/customers/" + ANY_ID,
            "PUT {B}/customers/" + ANY_ID + "/note",
            // Ayarlar ve bildirimler
            "GET {B}/settings",
            "PUT {B}/settings",
            "GET {B}/notification-settings",
            "PUT {B}/notification-settings",
            "GET {B}/sms-messages",
            "GET {B}/push/public-key",
            "POST {B}/push/subscribe",
            "POST {B}/push/unsubscribe",
            "POST {B}/push/test");

    // İşletmeye bağlı olmayan, yalnızca rol isteyen yönetici uçları
    static final List<String> BUSINESS_ADMIN_ACCOUNT = List.of(
            "GET /api/admin/me",
            "POST /api/admin/change-password");

    static final List<String> PLATFORM_ADMIN = List.of(
            "GET /api/database-check",
            "GET /api/businesses",
            "POST /api/businesses",
            "PUT /api/businesses/" + ANY_ID,
            "PATCH /api/businesses/" + ANY_ID + "/status",
            "GET /api/platform-admin/business-admins/business/" + ANY_ID,
            "POST /api/platform-admin/business-admins",
            "POST /api/platform-admin/business-admins/" + ANY_ID + "/reset-password",
            "PATCH /api/platform-admin/business-admins/" + ANY_ID + "/status",
            "GET /api/platform-admin/billing",
            "GET /api/platform-admin/billing/" + ANY_ID + "/payments",
            "PUT /api/platform-admin/billing/" + ANY_ID + "/fee",
            "POST /api/platform-admin/billing/" + ANY_ID + "/payments",
            "DELETE /api/platform-admin/billing/" + ANY_ID + "/payments/latest",
            "GET /api/platform-admin/applications",
            "PATCH /api/platform-admin/applications/" + ANY_ID,
            "POST /api/platform-admin/applications/" + ANY_ID + "/approve");

    // Hiçbir kuralda olmayan, uydurma adresler
    static final List<String> UNKNOWN = List.of(
            "GET /api/uydurma-yol",
            "POST /api/uydurma/yol",
            "DELETE /api/health",
            "GET /api/platform-admin-gizli",
            "GET /hepsi-acik-mi",
            "GET /");

    static Stream<String> publicEndpoints() { return PUBLIC.stream(); }
    static Stream<String> customerEndpoints() { return CUSTOMER.stream(); }
    static Stream<String> businessAdminEndpoints() { return BUSINESS_ADMIN.stream(); }
    static Stream<String> businessAdminAccountEndpoints() { return BUSINESS_ADMIN_ACCOUNT.stream(); }
    static Stream<String> platformAdminEndpoints() { return PLATFORM_ADMIN.stream(); }
    static Stream<String> unknownEndpoints() { return UNKNOWN.stream(); }

    static Stream<String> allProtectedEndpoints() {
        return Stream.of(CUSTOMER, BUSINESS_ADMIN, BUSINESS_ADMIN_ACCOUNT, PLATFORM_ADMIN, UNKNOWN)
                .flatMap(List::stream);
    }

    // ---------------------------------------------------------------

    @Autowired
    MockMvc mockMvc;

    // Controller bağımlılıkları (hepsi sahte)
    @MockitoBean BusinessAdminService businessAdminService;
    @MockitoBean CustomerRememberService customerRememberService;
    @MockitoBean ManualAppointmentService manualAppointmentService;
    @MockitoBean BusinessRepository businessRepository;
    @MockitoBean PlatformBillingService platformBillingService;
    @MockitoBean LoginAttemptService loginAttemptService;
    @MockitoBean AppointmentService appointmentService;
    @MockitoBean BusinessService businessService;
    @MockitoBean BusinessSettingsService businessSettingsService;
    @MockitoBean BusinessTimeOffService businessTimeOffService;
    @MockitoBean BusinessWorkingHoursService businessWorkingHoursService;
    @MockitoBean CustomerAppointmentService customerAppointmentService;
    @MockitoBean CustomerAuthService customerAuthService;
    @MockitoBean FirebaseAuthService firebaseAuthService;
    @MockitoBean CustomerDirectoryService customerDirectoryService;
    @MockitoBean JdbcTemplate jdbcTemplate;
    @MockitoBean PlatformAdminService platformAdminService;
    @MockitoBean StaffRepository staffRepository;
    @MockitoBean ServiceOfferingService serviceOfferingService;
    @MockitoBean StaffManagementService staffManagementService;
    @MockitoBean StaffScheduleService staffScheduleService;
    @MockitoBean BusinessApplicationService businessApplicationService;
    @MockitoBean SmsMessageRepository smsMessageRepository;
    @MockitoBean PushService pushService;

    @BeforeEach
    void setUp() {
        when(businessAdminService.findActiveById(ADMIN_ID))
                .thenReturn(Optional.of(new BusinessAdmin()));
    }

    // ===============================================================
    // 1) Herkese açık uçlar
    // ===============================================================

    @ParameterizedTest(name = "[girişsiz] {0} -> geçer")
    @MethodSource("publicEndpoints")
    void herkeseAcikUclar_girisYokkenGecer(String endpoint) throws Exception {
        assertPassesSecurity(send(endpoint, A, null));
    }

    // ===============================================================
    // 2) Girişsiz istek: korumalı ve uydurma her uç 401
    // ===============================================================

    @ParameterizedTest(name = "[girişsiz] {0} -> 401")
    @MethodSource("allProtectedEndpoints")
    void korumaliVeUydurmaUclar_girisYokken401(String endpoint) throws Exception {
        assertDenied(send(endpoint, A, null), 401, SecurityConfig.CODE_UNAUTHENTICATED);
    }

    // ===============================================================
    // 3) İşletme yöneticisi: rol + {businessId} eşleşmesi
    // ===============================================================

    @ParameterizedTest(name = "[A yöneticisi, A adresi] {0} -> geçer")
    @MethodSource("businessAdminEndpoints")
    void isletmeYoneticisi_kendiIsletmesindeGecer(String endpoint) throws Exception {
        assertPassesSecurity(send(endpoint, A, session().admin(A)));
    }

    @ParameterizedTest(name = "[A yöneticisi, B adresi] {0} -> 403")
    @MethodSource("businessAdminEndpoints")
    void isletmeYoneticisi_baskaIsletmede403(String endpoint) throws Exception {
        // Rol doğru (BUSINESS_ADMIN) ama adresteki {businessId} = B, oturumdaki = A
        assertDenied(send(endpoint, B, session().admin(A)), 403, SecurityConfig.CODE_FORBIDDEN);
    }

    // Gerekli rol (BUSINESS_ADMIN) hiç yok: 401. Frontend bunu "oturum sona erdi"
    // olarak gösterir ve kullanıcıyı yeniden girişe yönlendirir.
    @ParameterizedTest(name = "[A müşterisi, A adresi] {0} -> 401")
    @MethodSource("businessAdminEndpoints")
    void ayniIsletmeninMusterisi_yoneticiUclarinda401(String endpoint) throws Exception {
        assertDenied(send(endpoint, A, session().customer(A)), 401, SecurityConfig.CODE_UNAUTHENTICATED);
    }

    // Tarayıcıda yalnızca platform oturumu kaldığında işletme paneli bunu görür
    // (iki panelin oturum çakışması): 401 -> "oturum sona erdi".
    @ParameterizedTest(name = "[platform yöneticisi] {0} -> 401")
    @MethodSource("businessAdminEndpoints")
    void platformYoneticisi_isletmeUclarinda401(String endpoint) throws Exception {
        assertDenied(send(endpoint, A, session().platform()), 401, SecurityConfig.CODE_UNAUTHENTICATED);
    }

    @Test
    void isletmeKimligiUUIDDegilse_403() throws Exception {
        assertDenied(send("GET /api/businesses/not-a-uuid/settings", A, session().admin(A)),
                403, SecurityConfig.CODE_FORBIDDEN);
    }

    @Test
    void pasifeAlinmisYonetici_401() throws Exception {
        when(businessAdminService.findActiveById(ADMIN_ID)).thenReturn(Optional.empty());

        assertDenied(send("GET {B}/settings", A, session().admin(A)),
                401, SecurityConfig.CODE_UNAUTHENTICATED);
    }

    @ParameterizedTest(name = "[A yöneticisi] {0} -> geçer")
    @MethodSource("businessAdminAccountEndpoints")
    void yoneticiHesapUclari_yoneticiyeAcik(String endpoint) throws Exception {
        assertPassesSecurity(send(endpoint, A, session().admin(A)));
    }

    @ParameterizedTest(name = "[A müşterisi] {0} -> 401")
    @MethodSource("businessAdminAccountEndpoints")
    void yoneticiHesapUclari_musteriye401(String endpoint) throws Exception {
        assertDenied(send(endpoint, A, session().customer(A)), 401, SecurityConfig.CODE_UNAUTHENTICATED);
    }

    @ParameterizedTest(name = "[platform yöneticisi] {0} -> 401")
    @MethodSource("businessAdminAccountEndpoints")
    void yoneticiHesapUclari_platformYoneticisine401(String endpoint) throws Exception {
        assertDenied(send(endpoint, A, session().platform()), 401, SecurityConfig.CODE_UNAUTHENTICATED);
    }

    // ===============================================================
    // 4) Müşteri: rol + {businessId} eşleşmesi
    // ===============================================================

    @ParameterizedTest(name = "[A müşterisi, A adresi] {0} -> geçer")
    @MethodSource("customerEndpoints")
    void musteri_kendiIsletmesindeGecer(String endpoint) throws Exception {
        assertPassesSecurity(send(endpoint, A, session().customer(A)));
    }

    @ParameterizedTest(name = "[A müşterisi, B adresi] {0} -> 403")
    @MethodSource("customerEndpoints")
    void musteri_baskaIsletmede403(String endpoint) throws Exception {
        // Rol doğru (CUSTOMER) ama adresteki {businessId} = B, oturumdaki = A
        assertDenied(send(endpoint, B, session().customer(A)), 403, SecurityConfig.CODE_FORBIDDEN);
    }

    @ParameterizedTest(name = "[A yöneticisi, A adresi] {0} -> 401")
    @MethodSource("customerEndpoints")
    void ayniIsletmeninYoneticisi_musteriUclarinda401(String endpoint) throws Exception {
        // İşletme eşleşiyor ama gerekli rol (CUSTOMER) hiç yok
        assertDenied(send(endpoint, A, session().admin(A)), 401, SecurityConfig.CODE_UNAUTHENTICATED);
    }

    @ParameterizedTest(name = "[A yöneticisi + B müşterisi, A adresi] {0} -> 403")
    @MethodSource("customerEndpoints")
    void baskaIsletmeninMusterisiOlanYonetici_musteriUclarinda403(String endpoint) throws Exception {
        // CUSTOMER rolü var ama B için; adres A. Rol var, işletme yanlış: 403
        assertDenied(send(endpoint, A, session().admin(A).customer(B)), 403, SecurityConfig.CODE_FORBIDDEN);
    }

    // ===============================================================
    // 5) Platform yöneticisi
    // ===============================================================

    @ParameterizedTest(name = "[platform yöneticisi] {0} -> geçer")
    @MethodSource("platformAdminEndpoints")
    void platformUclari_platformYoneticisineAcik(String endpoint) throws Exception {
        assertPassesSecurity(send(endpoint, A, session().platform()));
    }

    // Tarayıcıda yalnızca işletme oturumu kaldığında platform paneli bunu görür: 401
    @ParameterizedTest(name = "[A yöneticisi] {0} -> 401")
    @MethodSource("platformAdminEndpoints")
    void platformUclari_isletmeYoneticisine401(String endpoint) throws Exception {
        assertDenied(send(endpoint, A, session().admin(A)), 401, SecurityConfig.CODE_UNAUTHENTICATED);
    }

    @ParameterizedTest(name = "[A müşterisi] {0} -> 401")
    @MethodSource("platformAdminEndpoints")
    void platformUclari_musteriye401(String endpoint) throws Exception {
        assertDenied(send(endpoint, A, session().customer(A)), 401, SecurityConfig.CODE_UNAUTHENTICATED);
    }

    // ===============================================================
    // 6) Uydurma adresler: girişli bile olsa reddedilir (denyAll)
    // ===============================================================

    @ParameterizedTest(name = "[bütün roller birden] {0} -> 403")
    @MethodSource("unknownEndpoints")
    void uydurmaUclar_herRolleBirden403(String endpoint) throws Exception {
        assertDenied(send(endpoint, A, session().platform().admin(A).customer(A)),
                403, SecurityConfig.CODE_FORBIDDEN);
    }

    // ===============================================================
    // 7) "Beni hatırla" çerezi güvenlik kontrolünden önce çalışmalı
    // ===============================================================

    @Test
    void hatirlaCerezi_oturumsuzMusteriyiIceriAlir() throws Exception {
        when(customerRememberService.resolve(eq(A), eq(REMEMBER_TOKEN)))
                .thenReturn(Optional.of(CUSTOMER_ID));

        assertPassesSecurity(send("GET {B}/my-appointments", A, null, rememberCookie()));
    }

    @Test
    void hatirlaCerezi_baskaIsletmedeIseYaramaz() throws Exception {
        // Anahtar yalnızca A için geçerli; B için resolve boş döner
        when(customerRememberService.resolve(eq(A), eq(REMEMBER_TOKEN)))
                .thenReturn(Optional.of(CUSTOMER_ID));
        when(customerRememberService.resolve(eq(B), any()))
                .thenReturn(Optional.empty());

        assertDenied(send("GET {B}/my-appointments", B, null, rememberCookie()),
                401, SecurityConfig.CODE_UNAUTHENTICATED);
    }

    // ===============================================================
    // 8) CSRF reddi yetkisizlikten ayrı bir kodla döner
    //    (panel "Sayfanın süresi doldu, lütfen sayfayı yenile" gösterir)
    // ===============================================================

    @Test
    void csrfTokeniYoksa_403CsrfInvalid() throws Exception {
        MockHttpServletResponse response = mockMvc.perform(
                        request(HttpMethod.PUT, "/api/businesses/" + A + "/settings")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}")
                                .session(session().admin(A)))
                .andReturn().getResponse();

        assertDenied(response, 403, SecurityConfig.CODE_CSRF_INVALID);
        assertThat(response.getContentAsString(StandardCharsets.UTF_8))
                .contains(SecurityConfig.MSG_CSRF_INVALID);
    }

    @Test
    void csrfTokeniEslesmezse_403CsrfInvalid() throws Exception {
        MockHttpServletResponse response = mockMvc.perform(
                        request(HttpMethod.POST, "/api/businesses/" + A + "/time-offs")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}")
                                .cookie(new Cookie("XSRF-TOKEN", CSRF))
                                .header("X-XSRF-TOKEN", "eski-sayfadan-kalan-token")
                                .session(session().admin(A)))
                .andReturn().getResponse();

        assertDenied(response, 403, SecurityConfig.CODE_CSRF_INVALID);
    }

    @Test
    void girissizKullanici_eskiTokenlaGirisDenerse_403CsrfInvalid() throws Exception {
        // Giriş ekranı herkese açık; CSRF yine de kontrol edilir
        MockHttpServletResponse response = mockMvc.perform(
                        request(HttpMethod.POST, "/api/admin/login")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                .andReturn().getResponse();

        assertDenied(response, 403, SecurityConfig.CODE_CSRF_INVALID);
    }

    // ===============================================================
    // Yardımcılar
    // ===============================================================

    // null = istek controller'da hata fırlattı, yani güvenlik katmanını geçti
    private MockHttpServletResponse send(
            String endpoint,
            UUID businessId,
            MockHttpSession session,
            Cookie... extraCookies) {

        String[] parts = endpoint.split(" ", 2);
        String path = parts[1].replace("{B}", "/api/businesses/" + businessId);

        MockHttpServletRequestBuilder builder = request(HttpMethod.valueOf(parts[0]), path)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}");

        Cookie[] cookies = Stream.concat(
                        Stream.of(new Cookie("XSRF-TOKEN", CSRF)),
                        Stream.of(extraCookies))
                .toArray(Cookie[]::new);

        builder.cookie(cookies).header("X-XSRF-TOKEN", CSRF);

        if (session != null) {
            builder.session(session);
        }

        try {
            return mockMvc.perform(builder).andReturn().getResponse();
        } catch (Exception controllerFailure) {
            // Sahte servisler boş değer döndüğü için bazı controller'lar
            // hata fırlatır; bu, isteğin controller'a ulaştığını gösterir.
            return null;
        }
    }

    private static void assertDenied(
            MockHttpServletResponse response,
            int status,
            String code) throws Exception {

        assertThat(response)
                .as("istek güvenlik katmanında durmalıydı, controller'a ulaştı")
                .isNotNull();
        assertThat(response.getStatus()).isEqualTo(status);
        assertThat(response.getContentAsString(StandardCharsets.UTF_8))
                .as("reddi güvenlik katmanı yapmalı")
                .contains("\"code\":\"" + code + "\"");
    }

    private static void assertPassesSecurity(MockHttpServletResponse response)
            throws Exception {

        if (response == null) {
            return;
        }

        assertThat(response.getContentAsString(StandardCharsets.UTF_8))
                .as("güvenlik katmanı bu isteği reddetmemeliydi (durum %d)",
                        response.getStatus())
                .doesNotContain("\"code\":\"" + SecurityConfig.CODE_UNAUTHENTICATED + "\"")
                .doesNotContain("\"code\":\"" + SecurityConfig.CODE_FORBIDDEN + "\"");
    }

    private static Cookie rememberCookie() {
        return new Cookie(CustomerRememberService.COOKIE_NAME, REMEMBER_TOKEN);
    }

    private static SessionBuilder session() {
        return new SessionBuilder();
    }

    // Oturuma, gerçek giriş kodunun yazdığı değerlerin aynısını koyar
    static final class SessionBuilder extends MockHttpSession {

        SessionBuilder admin(UUID businessId) {
            setAttribute("adminLoggedIn", true);
            setAttribute("adminUserId", ADMIN_ID);
            setAttribute("adminBusinessId", businessId);
            return this;
        }

        SessionBuilder customer(UUID businessId) {
            setAttribute(CustomerAuthController.SESSION_CUSTOMER_ID, CUSTOMER_ID);
            setAttribute(CustomerAuthController.SESSION_CUSTOMER_BUSINESS_ID, businessId);
            return this;
        }

        SessionBuilder platform() {
            setAttribute("platformAdminLoggedIn", true);
            setAttribute("platformAdminUserId", PLATFORM_ID);
            return this;
        }
    }
}
