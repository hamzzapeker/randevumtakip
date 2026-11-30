package randevumonline_api;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(
            IllegalArgumentException exception) {

        System.out.println(
                "YAKALANAN HATA: " + exception.getMessage()
        );

        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(Map.of(
                        "error", exception.getMessage()
                ));
    }

    // Veritabanı bir kaydı kuralına uymadığı için reddettiğinde.
    // Örneğin aynı anda gelen iki istek aynı saate randevu almaya çalışırsa.
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> handleDataIntegrity(
            DataIntegrityViolationException exception) {

        Throwable cause = exception.getMostSpecificCause();

        String detail = cause.getMessage() == null
                ? ""
                : cause.getMessage();

        System.out.println(
                "VERITABANI KURALI IHLALI: " + detail
        );

        // Aynı müşterinin çakışan randevusu (V21): aynı anda gelen iki istek
        if (detail.contains("ex_appointment_customer_no_overlap")) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "error",
                            "Bu saatte zaten bir randevun var. "
                                    + "Lütfen başka bir saat seç."
                    ));
        }

        if (detail.contains("ex_appointment_no_overlap")) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "error",
                            "Bu saat az önce başka bir randevu ile doldu. "
                                    + "Lütfen başka bir saat seçin."
                    ));
        }

        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(Map.of(
                        "error",
                        "İşlem veritabanı kurallarına uymadığı için kaydedilemedi."
                ));
    }
}