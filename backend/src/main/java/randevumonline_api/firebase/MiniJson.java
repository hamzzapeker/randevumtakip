package randevumonline_api.firebase;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// Küçük bir JSON okuyucu: Google'ın anahtar listesi ve kimlik belgesinin
// içeriğini okumak için yeterli (nesne, dizi, metin, sayı, true/false/null).
final class MiniJson {

    private final String text;
    private int pos;

    private MiniJson(String text) {
        this.text = text;
    }

    static Object parse(String text) {
        MiniJson parser = new MiniJson(text);
        parser.skipSpaces();
        Object value = parser.readValue();
        parser.skipSpaces();

        if (parser.pos != text.length()) {
            throw new IllegalArgumentException("Geçersiz JSON");
        }

        return value;
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> parseObject(String text) {
        Object value = parse(text);

        if (!(value instanceof Map)) {
            throw new IllegalArgumentException("JSON nesnesi bekleniyordu");
        }

        return (Map<String, Object>) value;
    }

    private Object readValue() {
        if (pos >= text.length()) {
            throw new IllegalArgumentException("Beklenmeyen son");
        }

        char ch = text.charAt(pos);

        return switch (ch) {
            case '{' -> readObject();
            case '[' -> readArray();
            case '"' -> readString();
            case 't' -> readWord("true", Boolean.TRUE);
            case 'f' -> readWord("false", Boolean.FALSE);
            case 'n' -> readWord("null", null);
            default -> readNumber();
        };
    }

    private Map<String, Object> readObject() {
        Map<String, Object> map = new LinkedHashMap<>();
        pos++;
        skipSpaces();

        if (peek() == '}') {
            pos++;
            return map;
        }

        while (true) {
            skipSpaces();
            String key = readString();
            skipSpaces();
            expect(':');
            skipSpaces();
            map.put(key, readValue());
            skipSpaces();

            char ch = next();

            if (ch == '}') {
                return map;
            }

            if (ch != ',') {
                throw new IllegalArgumentException("Geçersiz JSON nesnesi");
            }
        }
    }

    private List<Object> readArray() {
        List<Object> list = new ArrayList<>();
        pos++;
        skipSpaces();

        if (peek() == ']') {
            pos++;
            return list;
        }

        while (true) {
            skipSpaces();
            list.add(readValue());
            skipSpaces();

            char ch = next();

            if (ch == ']') {
                return list;
            }

            if (ch != ',') {
                throw new IllegalArgumentException("Geçersiz JSON dizisi");
            }
        }
    }

    private String readString() {
        expect('"');
        StringBuilder out = new StringBuilder();

        while (true) {
            char ch = next();

            if (ch == '"') {
                return out.toString();
            }

            if (ch != '\\') {
                out.append(ch);
                continue;
            }

            char esc = next();

            switch (esc) {
                case '"' -> out.append('"');
                case '\\' -> out.append('\\');
                case '/' -> out.append('/');
                case 'b' -> out.append('\b');
                case 'f' -> out.append('\f');
                case 'n' -> out.append('\n');
                case 'r' -> out.append('\r');
                case 't' -> out.append('\t');
                case 'u' -> {
                    if (pos + 4 > text.length()) {
                        throw new IllegalArgumentException("Geçersiz kaçış");
                    }
                    out.append((char) Integer.parseInt(text.substring(pos, pos + 4), 16));
                    pos += 4;
                }
                default -> throw new IllegalArgumentException("Geçersiz kaçış");
            }
        }
    }

    private Object readNumber() {
        int start = pos;

        while (pos < text.length() && "+-0123456789.eE".indexOf(text.charAt(pos)) >= 0) {
            pos++;
        }

        String number = text.substring(start, pos);

        if (number.isEmpty()) {
            throw new IllegalArgumentException("Geçersiz JSON değeri");
        }

        if (number.contains(".") || number.contains("e") || number.contains("E")) {
            return Double.parseDouble(number);
        }

        return Long.parseLong(number);
    }

    private Object readWord(String word, Object value) {
        if (!text.startsWith(word, pos)) {
            throw new IllegalArgumentException("Geçersiz JSON değeri");
        }

        pos += word.length();
        return value;
    }

    private void skipSpaces() {
        while (pos < text.length() && Character.isWhitespace(text.charAt(pos))) {
            pos++;
        }
    }

    private char peek() {
        if (pos >= text.length()) {
            throw new IllegalArgumentException("Beklenmeyen son");
        }

        return text.charAt(pos);
    }

    private char next() {
        char ch = peek();
        pos++;
        return ch;
    }

    private void expect(char ch) {
        if (next() != ch) {
            throw new IllegalArgumentException("'" + ch + "' bekleniyordu");
        }
    }
}
