package randevumonline_api.pwa;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Locale;

// İşletme adının baş harflerinden uygulama simgesi çizer ("Kuzey Saç" -> "KS").
final class InitialsIcon {

    private static final Locale TR = Locale.forLanguageTag("tr-TR");

    private InitialsIcon() {
    }

    // "Kuzey Saç Tasarım" -> "KS", "esmia" -> "E"
    static String initials(String name) {
        StringBuilder out = new StringBuilder();

        for (String word : name.trim().split("\\s+")) {
            String letters = word.replaceAll("[^\\p{L}\\p{N}]", "");

            if (!letters.isEmpty()) {
                out.appendCodePoint(letters.codePointAt(0));
            }

            if (out.length() >= 2) {
                break;
            }
        }

        String result = out.toString().toUpperCase(TR);
        return result.isEmpty() ? "R" : result;
    }

    static byte[] draw(String initials, Color color, int size, boolean maskable)
            throws IOException {

        int scale = 2; // önce büyük çizip küçültmek kenarları yumuşatır
        int s = size * scale;

        BufferedImage image = new BufferedImage(s, s, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = image.createGraphics();

        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);

            g.setColor(color);

            if (maskable) {
                g.fillRect(0, 0, s, s);
            } else {
                double r = s * 0.46;
                g.fill(new RoundRectangle2D.Double(0, 0, s, s, r, r));
            }

            // Maskelenebilir simgede yazı güvenli alanda kalsın
            double textScale = maskable ? 0.34 : 0.42;

            if (initials.length() == 1) {
                textScale *= 1.25;
            }

            Font font = new Font(Font.SANS_SERIF, Font.BOLD, (int) (s * textScale));
            g.setFont(font);
            g.setColor(Color.WHITE);

            // Harfleri gerçek çizim sınırlarına göre tam ortala
            java.awt.font.GlyphVector glyphs = font.createGlyphVector(g.getFontRenderContext(), initials);
            java.awt.geom.Rectangle2D bounds = glyphs.getVisualBounds();
            float x = (float) ((s - bounds.getWidth()) / 2 - bounds.getX());
            float y = (float) ((s - bounds.getHeight()) / 2 - bounds.getY());

            g.drawGlyphVector(glyphs, x, y);
        } finally {
            g.dispose();
        }

        BufferedImage result = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
        Graphics2D small = result.createGraphics();

        try {
            small.setRenderingHint(RenderingHints.KEY_INTERPOLATION,
                    RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            small.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            small.drawImage(image, 0, 0, size, size, null);
        } finally {
            small.dispose();
        }

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(result, "png", out);
        return out.toByteArray();
    }
}
