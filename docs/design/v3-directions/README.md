# v3 landing: three direction drafts

Kaustav's brief of Fri 20 Nov 2026 (ADR-0037): light mode by default, a geometric sans, a 2–3 line headline with a solid deep-blue button, a white header, a notice strip, one unified elevated category bar, a professional photo and avatar set, own brand. Drafts follow the huashu-design three-direction gate and are reviewed against apple-design's lenses. **Open `compare.html`** to see all three; each draft opens full size.

These are static design drafts, not app code. They load fonts from Google Fonts. The build will self-host the chosen family (plus a Devanagari face for Hindi) so it works offline. All text comes from the real Guntur pack on the demo clock (23 Nov 2026); nothing is invented.

## Sources and licences

| File | Source | Licence |
|---|---|---|
| `assets/hero-tall.webp`, `assets/hero-wide.webp` | "Portrait of a smiling young Indian student reading a book in a library", Sanket Mishra, Pexels: https://www.pexels.com/photo/portrait-of-a-smiling-young-indian-student-reading-a-book-in-a-library-16461275/ (cropped and converted to WebP). An adult student, so FEATURES_V3 §0.6 (no real children's photos) holds | Pexels License: free to use, attribution not required; identifiable people may not be shown in a bad light or as endorsing a product |
| `assets/avatar-*.svg` | DiceBear 9.x "Notionists" style (https://api.dicebear.com), a remix of "Notionists" by Zoish (https://heyzoish.gumroad.com/l/notionists) | CC0 1.0 |
| `assets/icons.js` | Paths after Lucide (https://lucide.dev) | ISC |

When a direction is chosen, the app teammate copies the assets into `app/public/img/` and records each in `docs/ASSETS.md`.
