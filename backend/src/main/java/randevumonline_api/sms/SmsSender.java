package randevumonline_api.sms;

// SMS gönderme sözleşmesi.
// Hangi firmanın kullanılacağı app.sms.provider ayarıyla seçilir
// (varsayılan: console = gerçekte göndermez, terminale yazar).
// Gerçek bir firma eklenirken bu arayüzü uygulayan yeni bir sınıf yazılır;
// API bilgileri ortam değişkenlerinden okunur, koda yazılmaz.
public interface SmsSender {

    // Başarısız olursa istisna (exception) fırlatır.
    SmsSendResult send(String phone, String message);
}
