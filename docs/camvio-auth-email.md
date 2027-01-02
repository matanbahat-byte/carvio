# Dev auth email template: CAMVIO / CARVIO branch

Status as of 2027-01-02 15:15:46Z, applied on the **dev** Supabase project `pzykndfxenwqnpvrbkby` only.
Production is untouched; the production template change is a separate approval from Matan.

## Shape

```
{{ if index .Data "camvio" }}<CAMVIO English body>{{ else }}<original CARVIO body, byte-identical>{{ end }}
```

- Branch condition: `{{ if index .Data "camvio" }}`. Proven working on dev (marker test 15:12:17Z rendered the CAMVIO branch).
- Subject: neutral, brand-free, bilingual: `הקישור שלכם לכניסה · Your sign-in link` (46 chars in the original, this one 39).
  The subject does **not** accept the conditional (a `{{ if }}` placed in the subject was rendered literally / ignored),
  so per-product branding in the subject is not available without a Send Email Hook.
- CAMVIO link: fixed staging confirm page + token hash, no reliance on `.RedirectTo` or `.SiteURL`:
  `https://camvio-p0-foundation--carvio-camvio.netlify.app/camvio/welcome?th={{ .TokenHash }}`
  (`.RedirectTo` was empty on dev and `.SiteURL` was `http://localhost:3000`, which is why an earlier test rendered a localhost link.)
- CARVIO branch: the original body, byte-for-byte (`docs/camvio-auth-email-carrio-branch.html`, 4479 chars).
- Sender display name is project-wide, so both products mail as "CARVIO". Options and cost are with Matan.

## Files

- `camvio-auth-email-carrio-branch.html` — original CARVIO body (restore target, 4479 chars).
- `camvio-auth-email-final.html` — full template applied on dev (6280 chars).
