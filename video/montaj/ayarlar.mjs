// Montaj ayarları: ekran başlıkları, kapanış bilgisi, geçişler.

// Sahne başına ekranda kısa süre görünen başlık (1 ve 11 kendi kartlarıdır)
export const BASLIKLAR = {
  2: 'Müşteriniz randevuyu böyle alır',
  3: 'İşletme paneline giriş',
  4: 'Genel bakış',
  5: 'Randevular: görüntüle, ekle, ertele, iptal et',
  6: 'Müşteriler ve müşteri kartı',
  7: 'Hizmet ekleme ve düzenleme',
  8: 'Personel, program ve izinler',
  9: 'Çalışma saatleri ve tatil günleri',
  10: 'İşletme ayarları ve bildirimler',
};

// Açılış kartı
export const ACILIS = {
  marka: 'RandevumTakip',
  baslik: 'İşletmeler için kullanım rehberi',
  alt: 'Örnek işletme: Serenza Saç Atölyesi',
};

// Kapanış kartı: iletişim satırını buradan değiştirin
export const KAPANIS = {
  baslik: 'Bilgi ve kurulum için:',
  iletisim: 'randevumtakip.com',
};

export const GECIS = 0.5;        // sahneler arası yumuşak geçiş (sn)
export const SES_ONCE = 0.5;     // sahne başladıktan sonra sesin girdiği an (sn); geçişten (GECIS) kısa olmasın
export const SES_SONRA = 0.8;    // ses bittikten sonra görüntünün sürdüğü süre (sn)
export const EN_FAZLA_HIZ = 1.5; // ekran kaydı sese yetişmek için en fazla bu kadar hızlanır
export const EN_FAZLA_HIZ_PARCA = 1.8; // cümle işaretli sahnelerde tek bir cümlenin ekran parçası için sınır
export const KART_EN_AZ = 4;     // açılış/kapanış kartı en az süre (sn)
