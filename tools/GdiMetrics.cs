// Build-time Windows probe. Only the calibration process receives the measurements.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Text;
using System.Windows.Forms;

internal static class GdiMetrics
{
    const TextFormatFlags Flags = TextFormatFlags.NoPadding | TextFormatFlags.NoPrefix | TextFormatFlags.SingleLine;
    static void Measure(string[] letters, Font font, BinaryWriter writer)
    {
        using (var tile = new Bitmap(40, 40))
        using (var g = Graphics.FromImage(tile))
        {
            var background = Color.FromArgb(245, 245, 245);
            var ink = Color.FromArgb(32, 32, 32);
            var widths = new int[letters.Length];
            var pixels = new byte[40 * 40];
            for (int i = 0; i < letters.Length; i++)
            {
                string glyph = letters[i];
                g.Clear(background);
                TextRenderer.DrawText(g, glyph, font, new Point(4, 4), ink, background, Flags);
                widths[i] = TextRenderer.MeasureText(g, glyph, font, Size.Empty, Flags).Width;
                writer.Write(checked((byte)widths[i]));
                for (int y = 0; y < 40; y++)
                    for (int x = 0; x < 40; x++)
                        pixels[40 * y + x] = (byte)(245 - tile.GetPixel(x, y).G);
                writer.Write(pixels);
            }

            // TextRenderer can shape pairs not listed by GetKerningPairsW.
            // Probe actual pair advances, including spacing changes from ligatures.
            var changes = new List<Tuple<int, int, int>>();
            for (int a = 0; a < letters.Length; a++)
            for (int b = 0; b < letters.Length; b++)
            {
                if (letters[a].Length != 1 || letters[b].Length != 1) continue;
                string text = letters[a] + letters[b];
                int delta = TextRenderer.MeasureText(g, text, font, Size.Empty, Flags).Width - widths[a] - widths[b];
                if (delta != 0) changes.Add(Tuple.Create(a, b, delta));
            }
            writer.Write(checked((ushort)changes.Count));
            foreach (var item in changes)
            {
                writer.Write((ushort)item.Item1);
                writer.Write((ushort)item.Item2);
                writer.Write(checked((sbyte)item.Item3));
            }
        }
    }

    static void Main(string[] families)
    {
        string[] letters = new StreamReader(Console.OpenStandardInput(), Encoding.UTF8).ReadToEnd().Split('\n');
        using (var writer = new BinaryWriter(Console.OpenStandardOutput()))
        foreach (var name in families)
        for (int size = 18; size <= 24; size++)
        using (var font = new Font(name, size, FontStyle.Regular, GraphicsUnit.Pixel))
        {
            if (font.FontFamily.GetName(1033) != name) throw new InvalidOperationException("Missing " + name);
            Measure(letters, font, writer);
        }
    }
}
