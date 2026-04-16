# Tech Stack Decisions — Unit 3: UploadMenu

## All decisions inherited from Unit 1 — no new choices required

| Concern | Decision | Reason |
|---|---|---|
| Server runtime | Cloudflare Workers (TypeScript) | Project-wide constraint |
| HTTP framework | Hono | Already in use — Unit 3 adds routes to the existing app |
| Database | Cloudflare D1 | Project-wide constraint — `DB` binding already configured |
| Testing framework | Vitest | Already in use — Unit 3 adds test files to same suite |
| Linter / formatter | Biome | Already configured — no changes |
| CI/CD | GitHub Actions (`deploy.yml`) | Already configured — Unit 3 code included in same deploy |

## Client-Side OCR

| Concern | Decision | Reason |
|---|---|---|
| OCR library | Tesseract.js v5 | Established, handles Dutch text, well-maintained, browser-native WASM |
| Loading strategy | CDN `<script>` tag with SRI | No bundler; keeps Worker bundle size unchanged; SRI enforced (SECURITY-13) |
| CDN | jsDelivr (`cdn.jsdelivr.net`) | Widely used, reliable, supports SRI hash generation |
| Tesseract language | `eng` (English) | Dutch item names and prices are reliably recognised by the English model; a dedicated Dutch model adds complexity for negligible gain at this text size |

## No New Server-Side Dependencies

`parser.ts` uses only TypeScript built-ins (regex, string methods, `Date`). No additional npm packages are needed.
