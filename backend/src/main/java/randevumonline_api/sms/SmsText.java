package randevumonline_api.sms;

// SMS metinleri için yardımcılar.
// Türkçe karakterli SMS'te bir mesaj 70 karaktere düşer ve bazı OTP
// paketleri Türkçe karakter kabul etmez; bu yüzden varsayılan olarak
// ç, ğ, ı, ö, ş, ü harfleri Latin karşılıklarına çevrilir.
public final class SmsText {

    private SmsText() {
    }

    public static String toAscii(String text) {
        if (text == null) {
            return "";
        }

        StringBuilder out = new StringBuilder(text.length());

        for (char c : text.toCharArray()) {
            switch (c) {
                case 'ç' -> out.append('c');
                case 'Ç' -> out.append('C');
                case 'ğ' -> out.append('g');
                case 'Ğ' -> out.append('G');
                case 'ı' -> out.append('i');
                case 'İ' -> out.append('I');
                case 'ö' -> out.append('o');
                case 'Ö' -> out.append('O');
                case 'ş' -> out.append('s');
                case 'Ş' -> out.append('S');
                case 'ü' -> out.append('u');
                case 'Ü' -> out.append('U');
                case 'â' -> out.append('a');
                case 'î' -> out.append('i');
                case 'û' -> out.append('u');
                default -> out.append(c);
            }
        }

        return out.toString();
    }
}
