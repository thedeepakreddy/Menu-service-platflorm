# Fonts

| File                        | Font                                                   | Licence                                         |
| --------------------------- | ------------------------------------------------------ | ----------------------------------------------- |
| `InterVariable-latin.woff2` | Inter 4.1 (variable: `wght` 100 – 900, `opsz` 14 – 32) | SIL Open Font License 1.1 (`Inter-LICENSE.txt`) |

- **Source:** the official release `Inter-4.1.zip` from <https://github.com/rsms/inter/releases/tag/v4.1>,
  file `web/InterVariable.woff2` (SHA-256
  `693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3`).
- **Subset** (permitted by the OFL; the licence declares no Reserved Font Name) to Latin,
  Latin-1, Latin Extended-A (Hungarian ő, ű), general punctuation, the euro and minus signs, with
  every OpenType layout feature and both variation axes kept:

  ```
  pyftsubset InterVariable.woff2 --flavor=woff2 --layout-features='*' \
    --unicodes='U+0000-00FF,U+0100-017F,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+2215,U+FEFF,U+FFFD'
  ```

  Result: 109,924 bytes (SHA-256 `afcc1cc36823446ab98b3936c8c22561d08c96a5e59cb3fb3ef2bc68b27d23bb`).

- **Served** from the app's own origin by `next/font/local` (part of Next.js; no new package), under
  the existing CSP `font-src 'self'`. No third-party font host is contacted at build or run time
  (owner decision recorded in D-052).
