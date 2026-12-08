# Strony zapisu — plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redaktor stawia w Directusie stronę zapisu `drwa.pl/<slug>` z formularzem, który zapisuje do grupy MailerLite przypisanej do tej strony.

**Architecture:** Nowa kolekcja `landing_pages` w produkcyjnym Directusie (admin.drwa.pl). Strona `app/pages/[slug].vue` czyta ją anonimowo jak blog. `POST /api/newsletter` dostaje opcjonalny `page` (slug) i sam, po stronie serwera, czyta `mailerlite_group` opublikowanej strony.

**Tech Stack:** Nuxt 4, Directus SDK (odczyt), Nitro `$fetch` (serwer), Vitest, MCP Directusa (schemat).

**Spec:** `docs/superpowers/specs/2026-12-08-strony-zapisu-design.md`

## Global Constraints

- ID grupy MailerLite nigdy nie przychodzi z przeglądarki. Serwer bierze je z Directusa po slugu, tylko dla `status = published`.
- `mailerlite_group` jest stringiem w Directusie, w typach i w kodzie (ID przekraczają `Number.MAX_SAFE_INTEGER`).
- Public: read na `landing_pages` z filtrem `status = published`. Polityki „Sklep” nie dotykamy.
- Najpierw Directus (kolekcja, uprawnienie, grupa), potem deploy. Push na `main` = deploy, więc bez pushowania.
- Bez nowych zależności i bez nowego CSS ponad konieczność: `DrwaNewsletter`, `DrwaImg`, `youtubeId`, klasy `article-head`, `article-hero`, `prose`, `kvideo`.
- Commit tylko na prośbę użytkownika.

## Review Focus

- Nieznany slug albo szkic: ma być 404, nie 503. Wymaga istniejącej kolekcji i uprawnienia Public (Task 1, weryfikacja curl).
- Strona z filmem i zdjęciem: na stronie widać film, zdjęcie trafia tylko do `og:image` (Task 3, ręczny podgląd).
- Strona bez opisu, zdjęcia i filmu: nie mogą zostać puste ramki (Task 3, ręczny podgląd).
- Śmieciowy `page` w body (liczba, obiekt, 500 znaków): ma dać 404, bez wywołania MailerLite (Task 2, test).
- Osoba wcześniej wypisana: MailerLite zwraca 422, endpoint 502 z neutralnym komunikatem. To znane ograniczenie (Task 2, test komunikatu).

---

### Task 1: Directus — kolekcja, grupa, uprawnienie

**Files:** brak (produkcyjny Directus przez MCP i API MailerLite)

**Interfaces:**
- Produces: kolekcja `landing_pages` z polami ze specu (`id` integer auto, `status`, `slug`, `title`, `subtitle`, `image` → `directus_files`, `video_url`, `body`, `button_label`, `form_note`, `success_message`, `mailerlite_group`). Anonimowy odczyt opublikowanych wpisów.

- [ ] **Step 1:** `collections create` dla `landing_pages`: pola i notki po polsku jak w tabeli specu, `status` z domyślnym `draft`, `slug` wymagany + unikalny + `options.slug: true`, `button_label` z domyślnym „Zapisz się”, `meta.display_template` `{{title}} ({{slug}})`, archiwizacja przez `status`. Potem `relations create` dla `image` → `directus_files` (`SET NULL`).
- [ ] **Step 2:** Sprawdzenie: `schema(keys: ["landing_pages"])` pokazuje wszystkie 12 pól, a `image` ma relację m2o.
- [ ] **Step 3:** Gdy użytkownik założy grupę: `GET https://connect.mailerlite.com/api/groups?filter[name]=Strony zapisu` daje ID. Zapisać je jako `schema.default_value` pola `mailerlite_group`.
- [ ] **Step 4:** Double opt-in: `GET /api/subscribers?filter[status]=unconfirmed&limit=5`, wypisać tylko `status`, `source` i `created_at` (bez e-maili). Świeże wpisy `source=api` oznaczają, że DOI jest włączony. Według tego ustawić domyślne `form_note` i `success_message`.
- [ ] **Step 5:** Uprawnienie Public (read, wszystkie pola, filtr `status = published`): użytkownik klika sam albo robię to w Chrome po jego zalogowaniu. Weryfikacja: `curl -s -o /dev/null -w '%{http_code}' 'https://admin.drwa.pl/items/landing_pages?fields=id&limit=1'` zwraca `200`.
- [ ] **Step 6:** Wpis `webinar-sketchup` (`draft`) z tekstami zastępczymi, do lokalnego podglądu tymczasowo `published`, na koniec z powrotem `draft`.

### Task 2: `/api/newsletter` — grupa ze strony zapisu

**Files:**
- Modify: `server/api/newsletter.post.ts`
- Test: `tests/newsletter.test.ts` (Create)

**Interfaces:**
- Produces: body `{ email: string, name?: string, page?: string }`. Z `page` zapis idzie do `mailerlite_group` strony, bez `page` do `mailerLiteGroupId`. Nieznana strona: 404 `Nie znaleziono strony zapisu.`

- [ ] **Step 1: Test (failing).** Stuby globali jak w `tests/create-intent.test.ts`: `defineEventHandler`, `readBody`, `useRuntimeConfig` (`mailerLiteApiKey`, `mailerLiteGroupId: 'default-group'`, `directusUrl: 'http://directus.test'`), `createError`, `$fetch` (vi.fn). Testy:
  - `bez page zapisuje do grupy domyślnej`: body MailerLite `groups` to `['default-group']`, Directus nie jest wołany.
  - `z page zapisuje do grupy tej strony`: mock Directusa zwraca `{ data: [{ mailerlite_group: '190449406700422395' }] }`. Oczekiwane `groups` to `['190449406700422395']`. Zapytanie do `http://directus.test/items/landing_pages` ma w `query.filter` (JSON) `slug._eq === 'webinar-sketchup'` oraz `status._eq === 'published'`.
  - `nieznana lub nieopublikowana strona → 404 bez MailerLite`: Directus zwraca `{ data: [] }`, a `rejects` ma `statusCode: 404`. Żadne wywołanie `$fetch` nie idzie na `connect.mailerlite.com`.
  - `page innego typu niż krótki string → 404 bez zapytań`: dla `page: 123`, `page: {}` i `page: 'x'.repeat(201)` `$fetch` w ogóle nie jest wołany.
  - `błąd MailerLite → 502 z neutralnym komunikatem`: komunikat to `Nie udało się zapisać. Spróbuj ponownie później.`
- [ ] **Step 2:** `pnpm test tests/newsletter.test.ts` → FAIL (handler nie zna `page`).
- [ ] **Step 3:** W `server/api/newsletter.post.ts`: odczyt `page` z body. Gdy jest, przed blokiem MailerLite: walidacja (string, 1–200 znaków, inaczej 404), potem anonimowy `$fetch(`${directusUrl}/items/landing_pages`, { query: { filter: JSON.stringify({ slug: { _eq: page }, status: { _eq: 'published' } }), fields: 'mailerlite_group', limit: 1 } })`. Brak wyniku → 404. `groups: [group]`. Komunikat 502 neutralny.
- [ ] **Step 4:** `pnpm test` → wszystkie zielone.

### Task 3: Strona `/[slug]` + formularz

**Files:**
- Modify: `app/types/directus.ts` (interfejs `LandingPage`, `landing_pages: LandingPage[]` w `Schema`)
- Create: `app/composables/useLandingPage.ts`
- Modify: `app/components/DrwaNewsletter.vue`
- Create: `app/pages/[slug].vue`
- Modify: `CLAUDE.md` (krótka sekcja „Strony zapisu”)

**Interfaces:**
- Consumes: Task 2 (`page` w body `/api/newsletter`), Task 1 (kolekcja).
- Produces:
  - `LandingPage { id: number; status: 'draft'|'published'|'archived'; slug: string; title: string; subtitle, video_url, body, button_label, form_note, success_message: string | null; image: string | DirectusFile | null; mailerlite_group: string }`
  - `useLandingPage(slug: string)`: wzór `useBlogPost`, klucz `landing-${slug}`, filtr published + slug, pola bez `mailerlite_group`.
  - `DrwaNewsletter` props: `page?: string`, `button?: string` (domyślnie „Zapisz się”), `success?: string` (domyślnie obecny tekst). Domyślny slot zastępuje nagłówek boksu, a dzisiejszy eyebrow/h2/p zostaje jako fallback. Imię jest `required`, gdy `page` jest ustawione. Body: `{ email, name, page }`.

- [ ] **Step 1:** Typy i composable. Potem `pnpm typecheck` → bez błędów.
- [ ] **Step 2:** `DrwaNewsletter`: props i slot. Strona główna, `/blog` i `/kontakt` renderują się bez zmian (dev server, wizualnie).
- [ ] **Step 3:** `app/pages/[slug].vue`: `article-head` (h1 + podtytuł), `kvideo` z iframe `youtube-nocookie` gdy `youtubeId(video_url)`, inaczej `article-hero` z `DrwaImg preset="hero" priority`, `prose` z `v-html` body, `DrwaNewsletter` (slot: `form_note`), `DrwaFooter`. `failIfLoadError` i 404 jak w `blog/[slug].vue`. `useHead` title `${title} — DRWA`, `useSeoMeta` description = subtitle, `ogImage` = `assetUrl(image, { format: 'jpg', width: 1200 })`. Puste pola nie renderują pustych bloków.
- [ ] **Step 4:** Weryfikacja: `pnpm typecheck`, `pnpm test`, `pnpm build` → zielone. Dev server: `/webinar-sketchup` (tymczasowo `published`) z filmem, potem bez filmu ze zdjęciem. `/nie-ma-takiej` → 404. `/sklep` działa jak dawniej. Zrzuty z DevTools MCP.
- [ ] **Step 5:** `CLAUDE.md`: 3–4 linie o `landing_pages`, `[slug].vue` i grupie per strona. Prawdziwy zapis testowy (realny e-mail do MailerLite) tylko za zgodą użytkownika, jego adresem.
