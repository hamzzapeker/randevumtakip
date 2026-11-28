package randevumonline_api.security;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.security.autoconfigure.SecurityAutoConfiguration;
import org.springframework.boot.security.autoconfigure.web.servlet.SecurityFilterAutoConfiguration;
import org.springframework.boot.security.autoconfigure.web.servlet.ServletWebSecurityAutoConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import randevumonline_api.BusinessWorkingHoursController;
import randevumonline_api.config.SecurityConfig;
import randevumonline_api.customer.CustomerRememberService;
import randevumonline_api.entity.BusinessAdmin;
import randevumonline_api.entity.BusinessWorkingHours;
import randevumonline_api.service.AdminAccessService;
import randevumonline_api.service.BusinessAdminService;
import randevumonline_api.service.BusinessWorkingHoursService;

import java.util.Optional;
import java.util.UUID;

import static org.hamcrest.Matchers.anyOf;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// K1: Çalışma saatleri giriş yapmadan değiştirilememeli.
//
// Gerçek güvenlik zinciri (SecurityConfig + AdminSessionFilter) yüklenir;
// veritabanına bağlanılmaz, servisler sahte (mock) nesnedir.
@WebMvcTest(controllers = BusinessWorkingHoursController.class)
@ImportAutoConfiguration({
        SecurityAutoConfiguration.class,
        ServletWebSecurityAutoConfiguration.class,
        SecurityFilterAutoConfiguration.class
})
@Import({SecurityConfig.class, AdminAccessService.class})
class WorkingHoursAuthorizationTest {

    private static final UUID BUSINESS_ID = UUID.randomUUID();
    private static final UUID OTHER_BUSINESS_ID = UUID.randomUUID();
    private static final UUID ADMIN_ID = UUID.randomUUID();

    private static final String CSRF = "test-csrf-token";

    private static final String BODY =
            "{\"openTime\":\"09:00\",\"closeTime\":\"18:00\",\"closed\":false}";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private BusinessWorkingHoursService workingHoursService;

    @MockitoBean
    private BusinessAdminService businessAdminService;

    // CustomerRememberFilter için gerekli; bu testte kullanılmıyor
    @MockitoBean
    private CustomerRememberService customerRememberService;

    @BeforeEach
    void setUp() {
        when(businessAdminService.findActiveById(ADMIN_ID))
                .thenReturn(Optional.of(new BusinessAdmin()));

        BusinessWorkingHours saved = new BusinessWorkingHours();
        saved.setDayOfWeek(1);
        when(workingHoursService.saveWorkingHours(
                any(), anyInt(), any(), any(), anyBoolean()))
                .thenReturn(saved);
    }

    // --- Açığın kendisi: gün "01" veya "+1" yazılınca filtre atlanıyordu ---

    @Test
    void girisYokken_gun01_reddedilmeli() throws Exception {
        putHours("01", null)
                .andExpect(status().is(anyOf(is(401), is(403))));

        verify(workingHoursService, never())
                .saveWorkingHours(any(), anyInt(), any(), any(), anyBoolean());
    }

    @Test
    void girisYokken_gunArti1_reddedilmeli() throws Exception {
        putHours("+1", null)
                .andExpect(status().is(anyOf(is(401), is(403))));

        verify(workingHoursService, never())
                .saveWorkingHours(any(), anyInt(), any(), any(), anyBoolean());
    }

    @Test
    void baskaIsletmeninYoneticisi_gun01_icin403Almali() throws Exception {
        putHours("01", adminSession(OTHER_BUSINESS_ID))
                .andExpect(status().isForbidden());

        verify(workingHoursService, never())
                .saveWorkingHours(any(), anyInt(), any(), any(), anyBoolean());
    }

    // --- Kontrol: normal yazımla zaten korunuyordu ---

    @Test
    void girisYokken_gun1_reddedilmeli() throws Exception {
        putHours("1", null)
                .andExpect(status().is(anyOf(is(401), is(403))));
    }

    // --- Düzeltme meşru kullanımı bozmamalı ---

    @Test
    void kendiIsletmesininYoneticisi_kaydedebilmeli() throws Exception {
        putHours("1", adminSession(BUSINESS_ID))
                .andExpect(status().isOk());

        verify(workingHoursService).saveWorkingHours(
                eq(BUSINESS_ID), eq(1), any(), any(), eq(false));
    }

    // -----------------------------------------------------------------

    private ResultActions putHours(String day, MockHttpSession session)
            throws Exception {

        var request = put("/api/businesses/" + BUSINESS_ID
                        + "/working-hours/" + day)
                .contentType(MediaType.APPLICATION_JSON)
                .content(BODY)
                // Geçerli CSRF tokenı: saldırgan da /api/admin/csrf ile
                // kendi tokenını alabildiği için CSRF bu açığı kapatmaz
                .cookie(new Cookie("XSRF-TOKEN", CSRF))
                .header("X-XSRF-TOKEN", CSRF);

        if (session != null) {
            request.session(session);
        }

        return mockMvc.perform(request);
    }

    private static MockHttpSession adminSession(UUID businessId) {
        MockHttpSession session = new MockHttpSession();
        session.setAttribute("adminLoggedIn", true);
        session.setAttribute("adminUserId", ADMIN_ID);
        session.setAttribute("adminBusinessId", businessId);
        return session;
    }
}
