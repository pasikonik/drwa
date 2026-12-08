# Strony zapisu (landing pages z zapisem do MailerLite)

Data: 2026-12-08

## Cel

Redaktor sam, w kilka minut i bez webmastera, stawia w Directusie stronę zapisu pod kampanię (webinar, darmowe materiały, promocja kursu). Pierwsze użycie: strona zapisu na webinar, na którą kieruje reklama.

## Zakres

- Kolekcja Directusa `landing_pages` („Strony zapisu”). Każda kampania to osobny wpis, więc linki ze starych reklam nie psują się przy nowej kampanii. Nową stronę robi się przez „Zapisz jako kopię”.
- Strona `app/pages/[slug].vue` pod adresem `drwa.pl/<slug>`. Istniejące podstrony mają pierwszeństwo (slug `sklep` nie zadziała).
- Formularz: istniejący `DrwaNewsletter` z tekstami z Directusa. Zapis przez istniejący `POST /api/newsletter`, rozszerzony o pole `page` (slug).
- Grupa MailerLite osobna dla każdej strony: pole z wartością domyślną = grupa „Strony zapisu”, odczytywane po stronie serwera.

## Poza zakresem

- Podgląd szkiców przed publikacją, osobne SEO / noindex, kreator bloków.
- Pomiar konwersji: GTM ma zgody domyślnie `denied`, a strona nie ma banera cookies.
- Blokada slugów kolidujących z podstronami (wystarczy notka przy polu).
- Ponowny zapis osób, które kiedyś się wypisały: MailerLite bez `resubscribe` odpowiada 422, więc dostaną błąd, tak jak dziś przy newsletterze.

## Directus — `landing_pages`

| Pole | Typ / interfejs | Uwagi |
|---|---|---|
| `id` | integer, auto | |
| `status` | string, dropdown `published` / `draft` / `archived` | domyślnie `draft` |
| `slug` | string, input ze slugifikacją, wymagane, unikalne | adres `drwa.pl/<slug>` |
| `title` | string, wymagane | nagłówek H1 i `<title>` |
| `subtitle` | text, multiline | podtytuł, także meta description |
| `image` | file-image → `directus_files` | pokazywane, gdy nie ma filmu; zawsze `og:image` |
| `video_url` | string | link do YouTube, ma pierwszeństwo przed zdjęciem |
| `body` | text, `input-rich-text-html` | opis (edytor jak w blogu) |
| `button_label` | string | domyślnie „Zapisz się” |
| `form_note` | text, multiline | tekst w boksie formularza (informacja o potwierdzeniu zapisu) |
| `success_message` | text, multiline | komunikat po zapisie |
| `mailerlite_group` | string, wymagane | domyślnie ID grupy „Strony zapisu”; tekst, bo ID MailerLite przekraczają zakres liczb w JS |

Uprawnienia: Public → read na `landing_pages`, wszystkie pola, filtr `status = published`. Polityki „Sklep” nie ruszamy, bo jej edycja potrafi skasować istniejące granty.

## Przepływ zapisu

1. Formularz wysyła `{ email, name, page: slug }` na `/api/newsletter`.
2. Bez `page` endpoint działa jak dziś: grupa z `MAILERLITE_GROUP_ID`.
3. Z `page` serwer czyta anonimowo (tak jak SSR) `mailerlite_group` opublikowanej strony o tym slugu. Gdy takiej strony nie ma, zwraca 404 i nie woła MailerLite. Przeglądarka nigdy nie podaje ID grupy, bo inaczej dałoby się dopisywać ludzi do dowolnej grupy.
4. Upsert w MailerLite jak dziś. Double opt-in wynika z ustawień konta.

## Strona

Układ jak wpis na blogu (`article-head`, `article-hero`, `prose`), wideo jak w kursach (`kvideo`, `youtubeId`), pod spodem ciemny boks `DrwaNewsletter`. Nieznany slug daje 404 (`failIfLoadError` + `createError`, jak w blogu). Imię jest na stronach zapisu wymagane, bo służy do personalizacji maili.

## Kolejność wdrożenia

Najpierw Directus (kolekcja, pola, uprawnienie Public, grupa MailerLite), dopiero potem deploy. W odwrotnej kolejności `[slug].vue` dostaje 403, więc każdy nieznany adres w korzeniu daje 503 zamiast 404.

## Testy

`tests/newsletter.test.ts`: bez `page` trafia do grupy domyślnej, z `page` do grupy ze strony, a nieznana strona daje 404 bez wywołania MailerLite.

## Decyzje wykonawcy

- Teksty domyślne `form_note` / `success_message` zależą od tego, czy konto ma double opt-in (sprawdzane przez API).
- Komunikat błędu endpointu jest neutralny („Nie udało się zapisać…”, bez „do newslettera”), bo endpoint obsługuje teraz także strony zapisu.
