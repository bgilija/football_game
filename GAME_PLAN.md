# GAME_PLAN.md: retro fudbalska karijera za telefon

Ovaj dokument je specifikacija za AI agenta (Claude Code) koji igru pravi od praznog foldera do instalacionog paketa. Tekst je na srpskom. Kod, komentari, imena fajlova i commit poruke pišu se na engleskom.

**Radni naslov:** `Pixel Karijera`. Naslov, bundle ID i ikonica čitaju se samo iz `app.config.ts`, da se promene na jednom mestu.

**Igra u jednoj rečenici:** vodiš jednog fudbalera od 16. godine do penzije, igraš ključne momente utakmica sa realnom fizikom lopte, a između utakmica živiš njegov život.

---

## 0. Pravila rada za agenta

Ovaj odeljak važi iznad svega ostalog.

1. **Radi samostalno.** Vlasnik ne testira i ne odgovara na pitanja tokom izrade. Kad nešto nije definisano, izaberi najjednostavnije rešenje u duhu plana, upiši ga u `docs/DECISIONS.md` (šta, zašto, alternativa) i nastavi.
2. **Radi redom po fazama M0–M14** (odeljak 13). Faza je gotova tek kada `npm run gate -- M<n>` ispiše `GATE M<n>: PASS`.
3. **Ne varaj kapije.** Pragovi su u `gates/thresholds.json` i prepisani su iz ovog plana. Zabranjeno je spuštati prag, preskakati test, brisati test ili podešavati bota samo da bi kapija prošla. Ako posle tri različita pristupa prag i dalje nije dostignut, upiši to u `docs/BLOCKED.md` sa izmerenom vrednošću, zadrži najbolje rešenje i nastavi. Ta kapija ispisuje `PASS_WITH_EXCEPTIONS` i izuzetak ide u završni izveštaj.
4. **Pamćenje je na disku.** Na početku svake sesije pročitaj `AGENTS.md`, `docs/PROGRESS.md` i odeljak plana za tekuću fazu. Na kraju svake celine ažuriraj `docs/PROGRESS.md` (urađeno, sledeći korak, poznati bagovi).
5. **Commituj često**, posle svake celine koja prolazi testove. Nikad ne ostavljaj `main` pokvaren. Ne koristi force push. Detalji su u odeljku 0.1.
6. **Gledaj ono što praviš.** Posle svake vizuelne promene napravi screenshot u telefonskom prikazu, otvori ga i oceni po rubrici iz odeljka 12.4. Kod koji se kompajlira nije dokaz da ekran izgleda dobro.
7. **Proveri verzije.** Pre instalacije svakog paketa proveri aktuelnu stabilnu verziju i njenu dokumentaciju. Ne oslanjaj se na pamćenje za Phaser 4 i Capacitor. Zaključaj tačne verzije u lockfile.
8. **Bez tajni u repou.** Keystore, lozinke i API ključevi idu u `.gitignore` i u CI secrets.
9. **Čovek je poslednja opcija.** Sve što zaista traži vlasnika upiši u `docs/OWNER_TODO.md` sa tačnim koracima, pa nastavi sa ostatkom. Očekivane stavke su u odeljku 15.

### 0.1 Git i GitHub

- **Bez oznaka AI alata u istoriji.** Commit poruke, opisi PR-ova, komentari u kodu i README ne sadrže `Co-Authored-By`, „Generated with“, linkove ka sesijama ni potpise alata. `.claude/settings.json` u repou to isključuje. Ne menjaj ga i ne briši.
- **Autor i commiter je vlasnik repoa.** Ime i email dolaze iz `GIT_AUTHOR_*` i `GIT_COMMITTER_*` promenljivih okruženja. Ako nedostaju, uzmi ih iz prvog commita u repou i postavi `git config user.name` i `user.email` pre prvog commita.
- **Provera pre svakog slanja:** `npm run check:commits` ispisuje autora, commitera i poruku svih novih commita i pada ako nađe `claude`, `anthropic`, `co-authored-by` ili `claude.ai` (bez obzira na velika slova). Izuzetak su putanje fajlova kao `.claude/`. Isti test je deo `verify`.
- **Grane.** Radi na grani sesije. Kada kapija faze prođe, pomeri `main` bez merge commita: `git push origin HEAD:main` (samo fast-forward). Vlasnik je ovo odobrio za ovaj repo. Ako push bude odbijen, uradi rebase na `origin/main`, ponovi `verify`, pa probaj ponovo.
- **Commit poruke** su na engleskom, po Conventional Commits (`feat(match): add slide tackle`), i objašnjavaju razlog kada nije očigledan.
- **GitHub iz oblaka:** `gh pr` i `gh issue` mogu da vrate 403 jer koriste GraphQL. Koristi `gh api repos/...` ili ugrađene GitHub alate.

**Dokumentacija za sledećeg programera** (engleski, u repou, ažurira se u istom commitu kao i kod):

| Fajl | Sadržaj |
|---|---|
| `README.md` | šta je igra, snimci, pokretanje u 5 koraka, komande |
| `AGENTS.md` | kratka pravila za AI alate i ljude: struktura, komande, zabrane. Najviše 150 redova. Ne pravi `CLAUDE.md`, jer se tada `AGENTS.md` ne čita |
| `docs/ARCHITECTURE.md` | moduli, tok podataka, dijagram, kako se dodaje novi moment, stavka, događaj |
| `docs/DECISIONS.md` | odluke sa razlogom i alternativom |
| `docs/CONTENT_GUIDE.md` | šeme sadržaja sa po jednim potpunim primerom |
| `docs/BALANCE.md`, `docs/LICENSES.md`, `docs/PROGRESS.md`, `CHANGELOG.md` | mere, licence, stanje, izmene |

**Ne ide u repo:** transkripti sesija, privremene beleške, `.claude/settings.local.json`, `artifacts/`, ključevi, `.env`.

### 0.2 Pravna pravila (tvrda ograničenja)

- Žanr sme da bude isti kao kod New Star Soccer. **Ne sme** da se kopira njegovo ime, tekst, grafika, zvuk, ikonice, raspored ekrana ni nazivi stavki. Ne pominji ga u aplikaciji ni u opisu za prodavnicu.
- **Bez pravih** imena klubova, grbova, imena igrača, trenera, sponzora, brendova opreme, naziva liga i takmičenja. Dozvoljeni su nazivi država i gradova.
- Boje klubova smeju da podsećaju na lokalnu tradiciju, ali grb, šara dresa i sponzor uvek su izmišljeni.
- Svaki spoljni resurs (font, zvuk, sprajt, skup podataka) mora da ima licencu koja dozvoljava komercijalnu upotrebu. Upiši izvor, licencu i link u `docs/LICENSES.md`. Bez jasne licence nema korišćenja.
- Igra ima editor i uvoz imena sa uređaja (odeljak 8.5). Igra ne isporučuje, ne preporučuje i ne linkuje pakete sa pravim imenima.

---

## 1. Zaključane odluke

| Tema | Odluka |
|---|---|
| Platforma | Android i iOS, uspravan ekran, igra jednom rukom, potpuno offline |
| Utakmica | Samo ključni momenti tvog igrača, ali u njima se i krećeš, dribluješ i otvaraš |
| Pozicije | Napadač, krilo, vezni, bek, štoper. Golman kao igriva pozicija nije u v1.0 |
| Izgled | Pogled odozgo pod blagim uglom, pixel art, oštri pikseli, jasna čitljivost |
| Monetizacija | v1.0 je bez reklama i kupovina. Napravi prazan `MonetizationService` interfejs za kasnije. **Dok kazino postoji, novac iz igre se nikad ne prodaje za pravi novac** |
| Energija | Nikad se ne prodaje i ne zaustavlja igru. Ona je taktički resurs koji se sam obnavlja |
| Kazino | Postoji u v1.0, samo sa novcem iz igre (odeljak 10.9). Zato je ciljna oznaka uzrasta **18+**. Prekidač `CASINO_ENABLED` pravi verziju bez kazina |
| Trajanje | Igra nema kraj: gradski život, imperija, dostignuća, izazovi i nasleđe kroz generacije (odeljci 10.8–10.12) |
| Jezici | Engleski i srpski (latinica) od početka, kroz i18n fajlove |
| Mreža | Nema servera, naloga, analitike ni praćenja. Politika privatnosti je zato jednostavna |

---

## 2. Tehnologija

Glavni kriterijum je da agent može sve da pokrene, odigra, snimi i izmeri bez čoveka.

| Sloj | Izbor | Zašto |
|---|---|---|
| Jezik | TypeScript, `strict: true` | Tipovi hvataju greške koje niko neće ručno naći |
| Render utakmice | Phaser 4 (najnovija stabilna 4.x), WebGL | 2D endžin čiji zvanični GitHub repozitorijum sadrži `skills/` folder za AI agente. **Pročitaj ga pre prve scene.** |
| Meniji | Preact + CSS u DOM sloju iznad canvasa | Oštar tekst, lako testiranje, pristupačnost |
| Build | Vite | Brz i jednostavan |
| Mobilni omotač | Capacitor: poslednja stabilna glavna verzija koju podržavaju svi korišćeni zvanični plugini (8 ili 9) | Isti kod za Android i iOS |
| Testovi | Vitest (logika), Playwright + Chromium (ekrani i ulaz) | Rade bez ekrana |
| CI | GitHub Actions: Linux za testove i Android, macOS za iOS | Vlasniku ne treba Mac za build |
| Čuvanje | JSON preko `@capacitor/filesystem`, IndexedDB u pregledaču | Trajno i lako za migraciju |

Android mora da cilja najmanje **API 36**, jer Google Play to traži za nove aplikacije od 31. avgusta 2026. Proveri zahtev ponovo u M13.

### 2.1 Najvažnije arhitektonsko pravilo

`packages/core` je čist TypeScript. **Ne sme** da uvozi Phaser, Preact, DOM, `Date.now()` ni `Math.random()`. Sva slučajnost ide kroz RNG sa seed-om, a vreme kroz fiksni korak od 1/120 s. Isti seed i isti ulazi moraju dati bit po bit isti rezultat. Zato botovi mogu da odigraju hiljade utakmica u Node-u bez grafike.

```
/app.config.ts
/packages/core/      physics, ai, match, world, career, life, economy, save
/packages/content/   JSON sadržaj (stavke, događaji, sponzori, lige) + zod šeme
/packages/game/      Phaser scene, ulaz, kamera, efekti
/packages/ui/        Preact ekrani, i18n, pixel CSS
/packages/bots/      botovi i merenje balansa
/tools/              generatori: svet, sprajtovi, grbovi, zvuk, ikonice
/gates/              thresholds.json + jedna skripta po fazi
/tests/              vitest, playwright, zlatni snimci
/docs/               PROGRESS, DECISIONS, BLOCKED, LICENSES, OWNER_TODO, BALANCE
/android /ios
```

ESLint pravilo mora da obori build ako `core` uveze nešto zabranjeno.

### 2.2 Komande koje moraju da postoje

```
npm run dev            razvojni server
npm run verify         lint + typecheck + unit + e2e, izlazni kod 0 ili 1
npm run gate -- M3     sve provere faze, tabela izmereno/prag, završna linija GATE M3: PASS|FAIL
npm run shots          screenshotovi svih ekrana u 3 veličine telefona, u artifacts/shots/
npm run play -- --seed 7 --bot avg --matches 100     botovi bez grafike
npm run season -- --seed 7 --seasons 20              ceo svet bez grafike
npm run build:android  APK i AAB
```

---

## 3. Petlja igre

**Sekunde:** vidi priliku → kreni → nanišani → pogodi loptu → vidi rezultat.
**Minuti:** utakmica od 5–8 momenata, ukupno 2,5–4 minuta stvarnog vremena.
**Nedelja:** 2–3 akcije iz života i treninga → utakmica → ocena, novac, reakcije.
**Sezona:** cilj kluba, transferi, kup, nagrade.
**Karijera:** od 16. do 34–38. godine, pa penzija, ukupni skor i kuća slavnih.
**Generacije:** naslednik nastavlja u istom svetu, sa porodičnim imenom, delom imovine i nasleđem (odeljak 10.11).

Svaka nedelja mora da ponudi bar jednu odluku bez očigledno najboljeg odgovora. Od otvaranja aplikacije do prvog dodira lopte u novoj karijeri sme da prođe najviše 60 sekundi.

---

## 4. Utakmica: kontrole i tok momenta

### 4.1 Tok

1. **Najava (0,8 s).** Slika stoji. Vidi se minut, rezultat i kratak zadatak, na primer „Pobegni štoperu“.
2. **Kretanje uživo (najviše 8 s).**
   - Prst u donjoj polovini ekrana pravi plutajući džojstik. Igrač trči u tom smeru, a dalji pomeraj znači sprint.
   - Bez lopte: otvori se. Saigrač dodaje kada proceni da si slobodan. Dupli dodir traži loptu.
   - Sa loptom: vodiš je. Kratak trzaj u stranu je finta, uspeh zavisi od driblinga i razdaljine do protivnika.
3. **Nišanjenje.** Dodirni svog igrača i povuci unazad kao praćku. Smer je suprotan od povlačenja, dužina je snaga. Vreme se usporava na 12–30%, zavisno od smirenosti. Isprekidana linija pokazuje samo prvi deo putanje, a njena dužina zavisi od tehnike.
4. **Kontakt (najviše 1,5 s).** Pojavi se velika lopta. Mesto dodira određuje visinu i felš. Ako istekne vreme, udarac ide u sredinu.
5. **Ishod.** Puna brzina. Lopta, golman i igrači reaguju po fizici, bez unapred odlučenog rezultata.
6. **Reakcija (1–2 s).** Gol ima usporen snimak, publiku i podrhtavanje kamere. Sve se preskače dodirom.

Pogrešan početak povlačenja može da se otkaže vraćanjem prsta na igrača.

### 4.2 Tipovi momenata

| Grupa | Momenti |
|---|---|
| Napad | jedan na jedan sa golmanom, šut sa ivice, volej, glava posle centaršuta, odbijena lopta |
| Kreacija | završni pas, centaršut, promena strane, dupli pas, kontra |
| Prekidi | penal, slobodnjak sa živim zidom, korner |
| Odbrana | presecanje pasa, klizeći start, blok šuta, praćenje igrača, izbijanje |
| Kretanje | otvaranje za pas, bežanje iz ofsajda, probijanje po krilu |

Odbrambeni momenti su obavezni i učestalost zavisi od pozicije. Generator nikada ne sme da napravi nerešiv moment: pre prikaza bot pretražuje poteze i mora da nađe bar jedan sa šansom uspeha ≥ 15% za veštine tog igrača. Ako ga nema, menja se seed.

### 4.3 Od poteza do udarca

`p` je snaga 0–1, `(cx, cy)` mesto kontakta u opsegu −1 do 1, a `cy = −1` je dno lopte.

- **Tip:** ako smer seče gol ± 4 m i udaljenost je ≤ 35 m, računa se šut (koristi Šut), inače pas (koristi Dodavanje).
- **Brzina šuta:** `v = 6 + p^1.15 * (vmax − 6)`, `vmax = 20 + 0.14 * shooting` m/s. Za pas je `vmax = 24`.
- **Elevacija:** `cy = 1` → 0°, `cy = 0` → 6°, `cy = −1` → 38°, linearno između tačaka.
- **Bočna rotacija:** do 10 obrtaja/s · |cx| · (0,5 + technique/200). Pogodak desne strane lopte savija je ulevo.
- **Rotacija unazad:** do 5 obrtaja/s na dnu. **Rotacija unapred:** do 4 obrtaja/s na vrhu.
- **Loš kontakt:** ako je `hypot(cx, cy) > 0.85`, brzina pada 25%.
- **Greška smera** (standardna devijacija u stepenima):
  `σ = (6 * (1 − skill/100)^1.2 + 0.6) * (1 + 0.5*pressure) * (1 + 0.6*(1 − energy)) * (weakFoot ? 1.25 : 1)`
- Greška brzine (standardna devijacija) je `1.5 * σ` procenata, na primer 4,5% za σ = 3°.

Igrač mora da vidi zašto je promašio: posle neuspelog udarca prikaži kratku oznaku, na primer „Umor“, „Pod pritiskom“ ili „Slabija noga“, samo kada je taj faktor bio presudan.

---

## 5. Fizika lopte

Sopstvena 3D fizika u metrima i sekundama. Ne koristi ugrađene 2D fizike endžina za loptu.

**Konstante:** masa 0,43 kg, poluprečnik 0,11 m, vazduh 1,2 kg/m³, g = 9,81, korak 1/120 s, semi-implicitni Euler.
**Ose:** x napred, y ulevo, z uvis. `K = 0.5 * ρ * A / m ≈ 0.0530`.

- **Otpor:** `a = −K * Cd * |v| * v`, `Cd = 0.25`.
- **Magnus:** `a = K * Cl * |v|² * normalize(ω × v)`, `Cl = min(0.30, r*|ω|/|v|)`.
- **Gašenje rotacije u vazduhu:** 12% u sekundi.
- **Odskok:** `vz' = −0.62 * vz`, horizontalna brzina × 0,8, rotacija × 0,6. Ispod 0,3 m/s vertikalno lopta prelazi u kotrljanje.
- **Kotrljanje:** lopta prvo klizi sa usporenjem 0,45·g dok ne padne na 5/7 početne brzine, zatim usporava 1,1 m/s² uz otpor vazduha.
- **Stative i prečka:** cilindar poluprečnika 0,06 m, elastičan odboj 0,70. Gol je 7,32 × 2,44 m.
- **Mreža:** prigušena opruga sa vidljivim talasom.
- **Tela igrača:** kapsula 0,35 m × 1,8 m, odboj 0,35.
- **Tuneliranje:** kontinualna provera sudara za brzine preko 15 m/s.

**Podloga i vreme:**

| Uslov | Usporenje kotrljanja | Odskok | Klizanje |
|---|---|---|---|
| Suvo | 1,1 m/s² | 0,62 | 0,45 |
| Kiša | 0,85 | 0,55 | 0,30 |
| Blato | 2,2 | 0,42 | 0,60 |
| Sneg | 1,9 | 0,45 | 0,40 |

Vetar dodaje brzinu vazduha 0–8 m/s i mora biti prikazan strelicom.

### 5.1 Referentni rezultati (obavezni testovi, suvo, bez vetra)

Vrednosti su dobijene prototipom sa gornjim formulama. Tolerancija je ±5%, a za visine ±0,10 m.

| Udarac | Očekivano |
|---|---|
| Pas po zemlji 10 m/s | stane posle 22,5 m, na 15 m stiže za 2,40 s |
| Pas po zemlji 15 m/s | stane posle 40,9 m, na 15 m stiže za 1,33 s |
| Dugi pas 23 m/s, 35°, 4 obrtaja/s unazad | prvi odskok na 38,9 m posle 2,92 s, vrh 8,96 m |
| Slobodnjak 25 m: 26 m/s, 18°, 8 obrtaja/s bočno | na 9,15 m visina 2,35 m; na golu 1,23 s, visina 1,66 m, skretanje 4,23 m |
| Isti slobodnjak bez rotacije | na golu visina 1,78 m, skretanje 0 |
| Pad sa 2 m | odskok 0,77 m |

Ako igračima felš bude preslab ili prejak, menja se samo `CURL_GAIN` (1,0 podrazumevano, dozvoljeno 0,9–1,3). Referentni testovi uvek rade sa 1,0.

---

## 6. Pametni NPC igrači

### 6.1 Struktura

Svaki NPC ima ulogu, atribute, memoriju poslednje viđene pozicije lopte i odlučuje na svakih 0,15–0,35 s, zavisno od kvaliteta. Između odluka izvršava plan. Tako slabiji igrači deluju sporije, a ne nasumično gluplje.

Za svaku odluku računaju se ocene opcija (utility), bira se najbolja, a slabiji igrači ponekad drugu najbolju.

**Sa loptom:** `score = P(uspeh) * vrednost(cilj) − (1 − P) * kazna(gubitak)`
- `P` pasa: za svakog protivnika uporedi vreme dolaska lopte i igrača do najbliže tačke putanje.
- `vrednost(tačka)`: mapa očekivane pretnje 12 × 8, isti izvor koristi i simulacija utakmice.

**Saigrači bez lopte:** drže oblik formacije pomeren prema lopti, a zatim traže prostor: ulazak iza linije, povratni pas, širina, treći čovek. Ne beže u ofsajd i ne trče dvojica u isti prostor. Kada nišaniš, bar jedan saigrač mora aktivno da ponudi opciju.

**Odbrana:** najbliži napada loptu, drugi zatvara liniju pasa, ostali drže liniju i ofsajd. Markiranje je zonsko, uz preuzimanje igrača u šesnaestercu. Klize samo kada procena uspeha pređe prag njihove agresivnosti, a faul donosi prekid i kartone.

**Golman:**
- Stoji na simetrali ugla, izlazi kada smanjenje ugla vredi više od rizika loba.
- Reakcija 0,18–0,30 s. Brzina bacanja 3,2–4,8 m/s. Doseg pre bacanja 0,85 m.
- `reach = 0.85 + dive * max(0, t_ball − reaction)`
- Odbrana je verovatna kada je lopta unutar dosega: `P = 0.92 / (1 + exp((d − reach) / 0.18))`. Hvata spore lopte, brze odbija u prostor po fizici.
- Na penalu bira stranu ili sredinu i kreće 0,08 s posle udarca. Pamti gde si pucao ranije u karijeri.

### 6.2 Obavezni scenariji za AI (automatski testovi)

Svaki scenario se pokreće sa 200 seed-ova i ima minimalni procenat uspeha u `thresholds.json`:

- napadač sam pred golmanom puca ili dribluje, ne vraća loptu unazad (≥ 95%)
- igrač pod pritiskom sa slobodnim saigračem na 10 m dodaje (≥ 80%)
- krilni napadač nije u ofsajdu u trenutku pasa (≥ 90%)
- štoper stoji između lopte i gola pri kontri (≥ 90%)
- dva saigrača nisu bliže od 3 m duže od 1 s van šesnaesterca (≥ 95%)
- niko ne stoji mirno duže od 2 s dok je lopta u igri na 25 m od njega (≥ 98%)
- golman ne napušta gol bez razloga (≥ 97%)

### 6.3 Mete za realizam šuta

Merenje kroz stvarni moment, bez blokova, šut prema uglu. Botovi: `weak` (veština 35, neprecizan unos), `avg` (60), `top` (90, precizan unos).

| Situacija | weak | avg | top |
|---|---|---|---|
| Penal | 45–62% | 68–82% | 86–97% |
| Šut sa 12 m | 30–50% | 60–78% | 82–94% |
| Šut sa 16 m | 8–20% | 28–45% | 60–78% |
| Šut sa 25 m | 2–8% | 4–10% | 6–15% |

---

## 7. Simulacija utakmice i lige

### 7.1 Golovi

`d` je razlika snage timova na skali 1–100.

```
λ_home = 1.32 * 1.13 * exp( 0.03 * d)
λ_away = 1.32 * 0.90 * exp(−0.03 * d)
```

U prototipu lige sa 20 klubova (300 sezona po postavci, standardna devijacija snage 5–9) ovo daje 2,7–2,9 golova po meču, 22–24% nerešenih, 44–45% domaćih pobeda i šampiona sa 77–89 bodova. To su i mete za test.

Utakmica teče po minutima. Događaji koriste mapu pretnje, taktiku, kartone, povrede i umor.

### 7.2 Tvoj uticaj

Da se tvoji golovi ne bi samo dodali na ligaški prosek, od očekivanih golova tvog tima oduzima se tvoj udeo: napadač i krilo 35%, vezni 25%, bek i štoper 12%. Taj udeo vraćaju momenti koje igraš. Prosečan igrač na svom nivou ostaje na istom proseku, a odličan ga podiže. Odbrambeni moment isto tako vraća ili sprečava deo očekivanih golova protivnika.

Broj momenata: `round(4 + 2.5*form + 1.5*coachTrust + N(0, 0.8))`, ograničeno na 3–9. `form` i `coachTrust` su 0–1. Sa klupe dobijaš srazmerno minutima, najmanje 1.

**Ocena 1–10** polazi od 6,0 i menja se po doprinosu očekivanim golovima, a ne samo po golovima. Dobar pas koji saigrač promaši i dalje nosi pozitivan poen.

---

## 8. Svet: lige, klubovi, igrači

### 8.1 Obim

| Nivo | Države | Struktura |
|---|---|---|
| A | 12 najjačih fudbalskih zemalja | 4 ranga, 18–24 kluba |
| B | 28 zemalja | 2 ranga, 12–18 klubova |
| C | najmanje 80 zemalja | 1 rang, 10–14 klubova |

**Minimum:** 120 država, 180 liga, 2.500 klubova, svih šest kontinentalnih konfederacija. Srbija je u nivou B.

Svaka država ima ligu i kup, realan broj klubova, ispadanje, plej-of gde je uobičajen i kalendar (jesen–proleće ili kalendarska godina). Postoje kontinentalna klupska takmičenja u dva ranga i reprezentativna takmičenja sa kvalifikacijama. Svi nazivi takmičenja su izmišljeni i opisni, na primer „Srbija, Prva divizija“ ili „Kontinentalni kup Evrope“.

### 8.2 Kako nastaju klubovi

Skripta `tools/world` pravi podatke jednom, a rezultat se commituje kao JSON.

1. Gradovi i populacija iz izvora sa slobodnom licencom: Natural Earth ili Wikidata. Repozitorijumi `openfootball` su javno vlasništvo i služe da se vidi koji gradovi imaju klubove i kakva je struktura liga.
2. Naziv je grad ili četvrt + izmišljen dodatak iz rečnika tog jezika (najmanje 25 dodataka po jezičkoj grupi).
3. Boje, šara dresa, stadion, kapacitet, budžet, reputacija i rivali izvedeni su iz grada i seed-a.
4. Grb se generiše iz slojeva: oblik, podela, simbol (najmanje 80 simbola), boje, godina.

**Provera imena:** test poredi svaki naziv sa listom pravih klubova iz `openfootball`, posle uklanjanja akcenata, razmaka i skraćenica kao FC i FK. Poklapanje ili Levenshtein ≤ 2 obara build. Ista provera važi za nazive takmičenja i listu brendova.

### 8.3 Igrači

Imena se sastavljaju iz lista imena i prezimena po državi. Kombinacija koja je poznat pravi fudbaler se odbacuje pomoću liste blokiranih imena. Sastavi se generišu iz seed-a tek kada zatrebaju, pa čuvanje ostaje malo.

### 8.4 Nivoi simulacije

- **Pun:** tvoja liga, kup i tvoja kontinentalna grupa.
- **Lak:** ostale lige tvoje države i nivo A, samo rezultati i tabele.
- **Sažet:** ostatak sveta, konačna tabela jednom po sezoni.

Jedna nedelja mora da se obradi za ≤ 150 ms, a kraj sezone za ≤ 2 s na referentnom sporom uređaju (4× CPU throttling u Chromiumu).

### 8.5 Editor

Igrač može da promeni ime, boje i grb svakog kluba, lige i igrača, i da uveze ili izveze JSON paket sa uređaja. Uvoz se proverava šemom i nikad ne sme da pokvari sačuvanu igru.

---

## 9. Karijera

### 9.1 Atributi (1–100) i njihov stvarni efekat

| Atribut | Efekat u igri |
|---|---|
| Brzina | maksimalna brzina 6,8–9,4 m/s i ubrzanje |
| Izdržljivost | potrošnja energije u utakmici |
| Snaga | dueli, zaštita lopte, skok |
| Tehnika | dužina prikazane putanje, jačina felša, prvi dodir |
| Dribling | uspeh finte, blizina lopte u trku |
| Dodavanje | greška i brzina pasa |
| Šut | greška i maksimalna brzina šuta |
| Pregled igre | koliko opcija kamera otkrije, kvalitet momenata |
| Smirenost | usporenje vremena, otpornost na pritisak |
| Odbrana | domet starta, čitanje pasa |

Svaki atribut mora merljivo da menja ishod. Test: bot sa atributom +30 ima statistički značajno bolji rezultat u povezanim momentima.

### 9.2 Razvoj

Nedeljni prirast ukupnog nivoa:

```
Δ = 0.22 * age * (0.5*training + 0.5*matchQuality) * max(0, 1 − (ovr/potential)^3)
age = 1 do 20. godine, zatim −0.11 po godini do 29, posle 29 je 0
od 31. godine: ovr −= 0.018 * (godine − 30) nedeljno, prvo fizički atributi
```

Kontrolne vrednosti za start 38, `training = 1` i 46 aktivnih nedelja godišnje. `matchQuality` je 0,25 za slabu, 0,6 za prosečnu i 1,0 za odličnu igru. Vrednost je na kraju navedene godine života.

| Igra | 19 god. | 21 | 24 | 27 | 33 | 36 |
|---|---|---|---|---|---|---|
| Slabo (potencijal 80) | 58 | 64 | 69 | 71 | 67 | 54 |
| Prosečno (86) | 63 | 71 | 77 | 79 | 74 | 62 |
| Odlično (92) | 69 | 78 | 84 | 86 | 82 | 69 |

Potencijal je skriven i blago se menja sa minutima i kvalitetom igre.

### 9.3 Trening

Pet kratkih mini igara (15–25 s) koje koriste istu fiziku: gađanje meta, slalom, živi zid, pas kroz kapije, presecanje. Rezultat daje množilac 0,6–1,3. Već savladane vežbe mogu da se preskoče uz 0,9.

### 9.4 Klub, transferi, reprezentacija

- Status u timu: omladinac, rezerva, rotacija, starter, zvezda. Zavisi od poverenja trenera i konkurencije na poziciji.
- Klubovi šalju ponude prema potrebi, budžetu, reputaciji i tvojoj formi. Pregovaraš o plati, bonusu za gol, trajanju, statusu i otkupnoj klauzuli, najviše tri kruga.
- Pozajmice, istek ugovora, zahtev za transfer i posledice kod navijača i trenera.
- Selektor zove po formi u poslednjih 10 utakmica. Reprezentacija ima svoje kvalifikacije i turnire.
- Nagrade: igrač meseca, tim sezone, strelac, najbolji mladi, svetski igrač godine.
- Povrede imaju tip, trajanje i odluku: miran oporavak ili rizičan raniji povratak.

---

## 10. Život i ekonomija

### 10.1 Nedelja

Imaš 3 akcije u običnoj i 2 u nedelji sa dve utakmice. Akcije su trening, odmor, druženje, porodica, partner, sponzorska obaveza, mediji, kupovina i posao. **Energija (0–100)** utiče na trk i preciznost. Obnavlja se snom, ishranom, kvalitetom stana i fizioterapeutom. Bez akcija se vraća oko 45 poena nedeljno, da igra nikad ne stane.

### 10.2 Odnosi (0–100)

Trener, saigrači, navijači, partner, porodica, agent, sponzori, mediji. Svaki opada ako se zanemari i ima stvaran efekat:

| Odnos | Efekat |
|---|---|
| Trener | status, broj momenata |
| Saigrači | koliko često i koliko brzo ti dodaju |
| Navijači | domaći teren, prodaja dresova, sponzori |
| Partner i porodica | smirenost, oporavak energije |
| Agent | kvalitet ponuda i sponzora |
| Mediji | brzina rasta slave, ton vesti |

Trener, partner, agent i tri ključna saigrača imaju ličnost (3 od 12 osobina) i pamte najmanje 10 važnih događaja sa tobom. Reaguju na prošlost, na primer trener pominje kada si odbio da uđeš sa klupe. Partner može biti bilo kog pola, po izboru igrača.

### 10.3 Događaji

Najmanje **200 događaja** sa 2–4 izbora, kao JSON sa uslovima, težinom, pauzom ponavljanja i posledicama. Bar 40 su lanci od 2–5 koraka. Efekat izbora se nagoveštava rečima, ne tačnim brojem. Isti događaj ne sme da se ponovi u 30 nedelja. Teme: svlačionica, porodica, mediji, novac, prijatelji, humanitarni rad, sujeverje, selidba u drugu zemlju, jezik, društvene mreže, transfer glasine, povrede.

Ton je topao i duhovit. Bez alkohola, droge, seksualnog sadržaja, političkih i verskih tema i podsmevanja nacijama.

### 10.4 Novac

**Bazna nedeljna plata** prema reputaciji kluba R: `150 * exp(0.073 * R)`, zatim množioci za status (0,5–2,0) i razliku tvog nivoa i nivoa tima (0,7–1,6).

| Reputacija | 5 | 20 | 35 | 50 | 65 | 80 | 95 |
|---|---|---|---|---|---|---|---|
| Plata nedeljno (€) | 216 | 646 | 1.931 | 5.771 | 17.251 | 51.567 | 154.143 |

**Prihodi:** plata, bonusi, sponzori, prodaja dresova, nagrade, biznis.

**Troškovi, vidljivi u nedeljnom obračunu:** porez (15%, 30%, 42% po razredima), agent 5–10%, stan, vozila, osoblje, održavanje, rate, pomoć porodici, kazne kluba.

**Mete:** igrač koji troši umereno štedi 15–35% neto prihoda. Onaj koji kupuje sve što može upada u minus za 4–10 nedelja. Minus ima izlaz: prodaja stvari, plan otplate, pomoć agenta. Bankrot nikada ne završava karijeru.

### 10.5 Prodavnica

Najmanje **500 ručno definisanih stavki**, sve izmišljeni brendovi, plus generisane ograničene serije iz odeljka 10.11:

| Kategorija | Minimum | Efekat |
|---|---|---|
| Kopačke | 50 | +1 do +6 na dva atributa, troše se 8–20 utakmica, tip za suvo ili blato |
| Oprema (štitnici, rukavice, traka) | 35 | sitni bonusi, sprečavanje povreda |
| Odeća, frizure, naočare, tetovaže, satovi | 150 | vidi se na liku, stil i slava, zahtevi sponzora i događaja |
| Vozila (automobili, motori, čamci, avion) | 45 | stil, trošak održavanja, manje umora od puta, otključava aktivnosti |
| Nekretnine (stan, vila, vikendica, ostrvo) | 35 | oporavak energije, nedeljni trošak, izdavanje, prostor za stvari |
| Nameštaj, uređaji i uređenje doma | 75 | vidi se u stanu, mali bonusi |
| Kolekcije (umetnost, retki dresovi, sličice, trkački konji) | 60 | vrednost raste i pada, izlažu se, prodaju se na aukciji |
| Ljubimci | 10 | porodica i smirenost, sitni događaji |
| Osoblje (fizio, kuvar, trener, finansije, vozač) | 15 | nedeljna plata, jasan bonus |
| Biznisi i ulaganja | 25 | prihod uz rizik, traže pažnju |

Ukupan bonus od opreme ograničen je na +8 po atributu, da veština ostane važnija od novca. Zbir cena svih jednokratnih stavki mora da bude **≥ 400 miliona €**. Po proračunu, vrhunska karijera donese oko 96 miliona € neto, pa ni četiri takve karijere ne mogu da kupe sve.

### 10.6 Sponzori

Najmanje 40 izmišljenih sponzora u 8 kategorija i 5 rangova. Ugovor ima trajanje, nedeljni iznos, bonus, obaveze i uslove, na primer da nosiš njihove kopačke, daš 5 golova u 8 utakmica ili ne dobiješ crveni karton. Konkurenti u istoj kategoriji se isključuju. Prekršaj nosi opomenu, kaznu, pa raskid. Logo se pojavljuje na bilbordima i u vestima.

### 10.7 Slava i vesti

Nedeljni izvod vesti i komentara navijača koristi stvarne događaje iz tvoje karijere, sa najmanje 150 šablona. Slava otključava sponzore i događaje, ali povećava pritisak medija.

### 10.8 Grad i zabava

Slobodno vreme se bira na **mapi grada**. Svaka država ima svoj stil grada (najmanje 12 vizuelnih tema), a selidba menja ponudu, cene i ljude.

**Lokacije (najmanje 18):** teretana, spa, restoran, bioskop, arkadna sala, tržni centar, plaža ili jezero, karting staza, golf teren, kuglana, bilijar klub, muzej, koncertna dvorana, stadion drugih sportova, aukcijska kuća, humanitarni centar, aerodrom za putovanja i kazino. Nove lokacije se otključavaju slavom, novcem, poznanstvima ili selidbom.

**Aktivnosti (najmanje 90)** u četiri grupe:

| Grupa | Primeri | Šta donosi |
|---|---|---|
| Mini igre (najmanje 16) | karting, kuglanje, bilijar, pecanje, golf, košarka na jedan koš, arkadne igre, kuvanje, bubnjevi, šah zagonetke, futsal 1 na 1, tehniciranje, trka čamcima, fotografisanje, vožnja drona, kviz | najbolji rezultat, medalje, novac, odnosi |
| Druženje | večera sa ličnošću, žurka kod saigrača, porodični izlet, sastanak, slavlje titule | odnosi, događaji, nove osobe |
| Hobiji (najmanje 10) | gitara, kuvanje, slikanje, jezici, joga, programiranje igara, baštovanstvo, astronomija | nivo 1–50, pogodnosti, posebni događaji |
| Putovanja (najmanje 25 mesta) | odmor u pauzi sezone | razglednice u albumu, oporavak, retki susreti |

Pravila:
- Mini igra traje 20–60 s, ima tri nivoa medalja i može da se igra slobodno iz menija „Arkada“ kad je jednom otključana, bez trošenja akcije i bez nagrade.
- Pauza između sezona daje 6 nedelja sa po 5 akcija, da ima vremena za život.
- Zabava nikad nije obavezna. Dugme „Predloži nedelju“ popuni akcije za igrače koje zanima samo fudbal.
- Igra pamti šta voliš i češće nudi srodne događaje, ali najmanje 30% predloga je nešto novo.

### 10.9 Kazino

Potpuno opciona lokacija. Koristi isključivo novac zarađen u igri.

**Igre:** blekdžek, evropski rulet, slot aparat, teksas holdem protiv NPC igrača, konjske trke (i sa tvojim konjem).

**Poštena matematika**, prikazana u pravilima svake igre:

| Igra | Prednost kuće | Test |
|---|---|---|
| Evropski rulet | 2,70% | 10 miliona okretaja, ±0,15 poena |
| Blekdžek (6 špilova, 3:2, diler staje na 17) | 0,2–1,0% uz osnovnu strategiju | 10 miliona ruku |
| Slot | 6% | 10 miliona okretaja, ±0,3 poena |
| Holdem | provizija 5% po partiji | NPC igraju prema ličnosti, ne vide tvoje karte |
| Konjske trke | 10% | 1 milion trka |

**Ograničenja i posledice:**
- Poseta troši akciju, najviše jednom nedeljno. Ulog po posetama je ograničen na 25% nedeljnog neto prihoda ili 2% ušteđevine, šta je veće. Ne može da se igra na dug.
- Kazino nikad nije isplativ način zarade: bot `gambler` u proseku gubi u ≥ 95% karijera dužih od 5 sezona.
- Učestale posete utiču na trenera, partnera, medije i smirenost. Posle praga kreće priča o problemu sa kockanjem, sa podrškom i izlazom, bez ismevanja.
- Klađenje na fudbal ne postoji. Ponuda za nameštanje utakmice je događaj: prijava donosi poverenje, prihvatanje vodi ka istrazi i suspenziji.
- Nema lažnih „umalo“ rezultata, odbrojavanja, vraćanja na silu ni poruka koje podstiču da se gubitak vrati.
- U podešavanjima postoji „Sakrij kazino“. Nijedno dostignuće potrebno za 100% ne zavisi od kazina.
- Kad je `CASINO_ENABLED = false`, lokacija, događaji, tekstovi, snimci za prodavnicu i dostignuća nestaju, a sve kapije i dalje prolaze. CI gradi obe varijante.

### 10.10 Dodatna zarada

Pored plate i sponzora postoji najmanje 14 načina: izdavanje nekretnina, restoran, teretana, sopstvena linija odeće, autobiografija, strim kanal, gostovanja u emisiji, letnji kamp, e-sport tim, prodaja kolekcija na aukciji, trkački konji, ulaganje u mlade igrače, izmišljena berza sa 20 firmi, suvlasništvo malog kluba.

Svaki način ima početni trošak, rizik, nivo 1–20, menadžera koga možeš da zaposliš i najmanje 5 svojih događaja. Zarada od posla iz mete za balans čini 10–40% ukupnih prihoda karijere, da fudbal ostane u centru.

### 10.11 Igra bez kraja

Cilj je da posle svake završene celine postoji nova, a da se svet ne ponavlja doslovno.

1. **Nasleđe kroz generacije.** Posle penzije dobijaš „Život posle karijere“: kratke godišnje odluke kao komentator, trener mladih ili vlasnik kluba. Zatim nastavljaš kao svoje dete ili štićenik iz akademije, u istom svetu, sa istom istorijom. Naslednik dobija najviše 20% imovine, porodičnu kuću, deo poznanstava i najviše +4 na dva atributa, da početak i dalje bude izazov.
2. **Drvo nasleđa.** Poeni iz dostignuća otključavaju stilove, početne scenarije, teme stadiona i male pogodnosti. Nema stavke koja preskače igru.
3. **Živi svet.** Klubovi rastu i propadaju, menjaju stadione i vlasnike, rađaju se rivalstva, rekordi se obaraju. Bivši saigrači postaju treneri i komentatori i sećaju te se. Pravila takmičenja se povremeno menjaju.
4. **Generisane priče.** Generator slaže događaje iz uloge, povoda, prepreke i raspleta sa stvarnim osobama iz tvoje karijere, najmanje 60 okvira. Ručno pisanih 200 događaja ostaje kičma.
5. **Ograničene serije.** Svake sezone 12 generisanih stavki (kopačke, dresovi, umetnine) sa imenom, izgledom i pričom. Ulaze u kolekciju i na aukciju, a kasnije se ponovo pojave, pa ništa nije zauvek propušteno.
6. **Rupe za novac bez dna.** Fondacija, akademija, stadion, muzej i ostrvo imaju neograničene nivoe. Cena raste 1,35× po nivou, a korist je ograničena i uglavnom vizuelna.
7. **Početni scenariji (najmanje 20):** povratak posle teške povrede, talenat iz male lige, kasni početak sa 23 godine, zlatna generacija male države, klub pred bankrotom, porodični rival.

**Mera beskonačnosti** (bot, 10 generacija, najmanje 180 sezona): svaka sezona donosi najmanje 5 događaja ili varijanti koje igrač nije video u prethodnih 5 sezona, uvek postoje bar 3 nezavršena cilja, novac nikad ne gubi svrhu i čuvanje ostaje ≤ 6 MB jer se stare sezone sažimaju.

### 10.12 Dostignuća, izazovi i kolekcije

**Dostignuća: najmanje 320**, u 12 kategorija: golovi, dodavanja, odbrana, prekidi, trofeji, reprezentacija, karijera, odnosi, imovina, hobiji i mini igre, istraživanje sveta, neobično i skriveno.

- Nivoi su bronza, srebro, zlato i platina. Oko 10% je skriveno i otkriva se nagoveštajem.
- Nagrade su poeni nasleđa, titule uz ime, slavlja, predmeti za izgled i ukrasi za dom. Nikad bonus na atribut.
- **Majstorstva** nemaju kraj: 20 staza (šut, slobodnjaci, karting, kuvanje…) sa nivoima bez gornje granice i sve ređim nagradama.
- **Izazovi:** 3 nedeljna, 3 sezonska i 1 karijerni, birani prema tvojoj poziciji i nivou. Vezani su za vreme u igri, ne za kalendar, pa niko ne gubi ništa ako ne igra danima.
- **Albumi:** sličice protivnika, razglednice, dresovi, stadioni, golovi. Pun album menja izgled sobe sa trofejima.
- **Lični rekordi i snimci:** najboljih 20 golova se čuva kao ulaz i seed, pa mogu ponovo da se gledaju.
- **Porodično stablo i muzej** prikazuju sve generacije, trofeje i rekorde.
- Interfejs uvek pokazuje tri najbliža cilja sa napretkom. Obaveštenja o dostignuću ne prekidaju utakmicu.
- Pripremi `PlatformAchievements` interfejs za Google Play Games i Game Center. U v1.0 je isključen, jer traži podešavanje na nalozima vlasnika.

**Mete za ritam:** prvo dostignuće u prvih 5 minuta, 8–15 u prvoj sezoni, bot `avg` skupi 25–40% u jednoj karijeri, nijedna pojedinačna karijera ne prelazi 70%, i između svake dve utakmice bar jedan cilj vidljivo napreduje.

---

## 11. Izgled i zvuk

### 11.1 Pravila jasnih piksela

- Logička širina je 270–360 px. Razmera je `max(1, floor(fizička širina / 270))`, uvek ceo broj. Višak ekrana pokazuje više terena, ne rasteže sliku.
- `pixelArt: true`, celobrojne pozicije kamere, bez zamućenja i rotacije sprajtova van 90°. Lopta se glatko kreće interpolacijom između koraka simulacije.
- Teren: 1 m = 8 px. Igrač je 16 × 24 px, lopta 5 px, gol širok 59 px.
- Visina lopte mora uvek da se čita: senka na zemlji, razmak lopte i senke, veća lopta i tanka vertikalna oznaka iznad 1 m.
- Tvoj igrač ima prsten ispod nogu i strelicu kada je van kadra. Tamna ivica od 1 px odvaja sve igrače od trave.
- Ako su boje dresova preblizu (ΔE < 25), gosti automatski oblače rezervni.
- Jedna originalna paleta od 48 boja u `tools/art/palette.json`. Nijedan sprajt ne koristi boju van nje, osim boja klubova.

### 11.2 Kako agent pravi grafiku

Grafika nastaje kodom, da može da se ponovi i izmeni:

1. Sprajtovi se opisuju kao tekstualne matrice sa indeksima palete i slojevima: telo, kosa, lice, dres, šorts, čarape, kopačke, dodaci.
2. `tools/art` ih slaže u PNG atlase, menja boje i pravi animacije.
3. Svaki atlas se izveze i kao uvećan pregled 8× koji agent otvara i ocenjuje.

**Animacije igrača** u 5 crtanih smerova, ostala 3 ogledalom: stajanje, trk (6 frejmova), sprint, vođenje, udarac, volej, glava, klizanje, pad, slavlje (6 vrsta). Golman: stav, korak, bacanje nisko i visoko, hvatanje, ispucavanje.

**Lik u meniju** je portret 64 × 64 i cela figura 48 × 80 sa vidljivom kupljenom odećom. Najmanje 8 tonova kože, 30 frizura i 12 lica.

**Okruženje:** 6 veličina stadiona prema reputaciji, dan, veče i reflektori, sunce, kiša, sneg i magla, publika koja reaguje, 8 enterijera stana, 18 lokacija u gradu, 12 gradskih tema i 10 pozadina za događaje.

Ako kvalitet nekog dela posle tri kruga ostane ispod ocene iz 12.4, dozvoljen je CC0 paket (na primer Kenney), prilagođen istoj paleti i upisan u licence.

### 11.3 Interfejs

- Pixel font sa otvorenom licencom koji ima `š đ č ć ž`. Test proverava sve znakove oba jezika. Za duže tekstove koristi čitljiviji pixel font, najmanje 14 CSS px.
- Dodirna polja najmanje 44 × 44 CSS px. Kontrast teksta najmanje 4,5:1. Poštuj bezbedne zone ekrana.
- Ništa važno se ne prenosi samo bojom. Podešavanja: smanjeno kretanje, veći tekst, leva ruka, jačina vibracije, sporije nišanjenje.
- Najviše 3 dodira od početnog ekrana do bilo koje funkcije.

**Ekrani:** naslov, novi lik, početni ekran nedelje, utakmica (najava, uživo, izveštaj), trening, tim i tabela, kalendar, transferi i ugovor, odnosi, događaj, prodavnica, garderoba, stan, finansije, sponzori, vesti, mapa grada, mini igre, kazino, hobiji, biznisi, aukcija, kolekcije i albumi, dostignuća i izazovi, statistika i trofeji, reprezentacija, porodično stablo i muzej, editor, podešavanja, penzija i kuća slavnih.

### 11.4 Zvuk

Zvukove generiši kodom (WebAudio ili skripta u WAV/OGG): udarac po jačini, odskok, stativa, mreža, pištaljka, klik, novac. Publika je filtrirani šum u slojevima koji prati napetost. Muzika je najmanje 8 originalnih petlji u chiptune stilu, uključujući grad, mini igre i kazino. Sve ima odvojenu jačinu i radi sa isključenim zvukom telefona. Vibracija na udarac, stativu i gol.

---

## 12. Testiranje bez čoveka

### 12.1 Slojevi

1. **Unit:** fizika, ekonomija, ugovori, kalendar, migracije.
2. **Svojstva** (fast-check): novac se nikad ne pojavi ili nestane bez stavke u knjizi, tabela uvek zbraja tačno, svaki klub igra tačan broj utakmica, energija ostaje 0–100.
3. **Determinizam:** isti seed i ulaz daju isti heš stanja u Node-u i Chromiumu.
4. **Botovi bez grafike:** `weak`, `avg`, `top`, `spender`, `saver`, `neglect`, `gambler`, `collector`, `random`. Mere se balans i zastoji.
5. **E2E:** Playwright u veličini telefona igra **isključivo pravim dodirima po ekranu**, bez pozivanja unutrašnjih funkcija. Prolazi novu karijeru, celu sezonu, transfer, prodavnicu, čuvanje i povratak.
6. **Majmun test:** 30 minuta nasumičnih dodira bez greške u konzoli i bez zaglavljenog ekrana.
7. **Snimci:** svi ekrani na 360×640, 390×844 i 430×932, na oba jezika.

### 12.2 Dugoročna stabilnost

200 karijera od početka do penzije bez grafike: nula izuzetaka, nula nemogućih stanja, čuvanje ≤ 3 MB po karijeri (≤ 6 MB posle 10 generacija), učitavanje ≤ 1 s. Svaka karijera se na pola sačuva, učita i nastavi sa istim hešom kao bez prekida.

### 12.3 Čuvanje

Tri mesta i automatsko čuvanje posle svake nedelje i pre utakmice. Zapis ide u privremeni fajl, proverava se, pa zamenjuje stari, uz jednu rezervnu kopiju. `saveVersion` i migracije su obavezni. Ako se aplikacija ugasi u toku utakmice, nastavlja se od poslednjeg završenog momenta.

### 12.4 Nezavisna ocena

Na kraju faza M2, M4, M7, M8, M10 i M14 pokreni podagenta sa praznim kontekstom. On dobija samo snimke, kratak video ili niz frejmova i ovu rubriku, ne i objašnjenje šta je urađeno. Ocena je 1–5:

- Da li se za jednu sekundu vidi gde su lopta, tvoj igrač i gol?
- Da li je visina lopte jasna?
- Da li je tekst čitljiv i bez preklapanja?
- Da li je stil isti na svim ekranima?
- Da li ekran izgleda kao gotova igra, a ne prototip?
- Da li je jasno šta je sledeći potez?

Prolaz: prosek ≥ 4,0 i nijedna ocena ispod 3. Podagent mora da navede konkretan snimak i mesto za svaku ocenu ispod 5.

### 12.5 Zamena za zabavu

Osećaj zabave ne može potpuno da se izmeri, pa se prate posredne mete:

- bot `top` ima bar 1,8× veći doprinos golovima od bota `avg` sa istim atributima, dakle veština igranja se isplati
- bot `avg` u prve 3 utakmice da gol ili asistenciju u ≥ 70% karijera
- isti tip momenta se ne pojavljuje više od dva puta zaredom
- između dve utakmice u proseku ima ≤ 60 s obaveznih ekrana
- najbolja strategija trošenja nije ista u bar 3 od 5 početnih situacija

---

## 13. Faze i kapije

Svaka kapija uključuje i sve prethodne, plus `npm run verify` sa izlaznim kodom 0.

| Faza | Šta se pravi | Kapija (pored opštih testova) |
|---|---|---|
| **M0 Temelj** | Repo, struktura, CI, RNG, fiksni korak, `gate`, `shots`, `check:commits`, `AGENTS.md`, početna dokumentacija | CI zelen, čista istorija commita, determinizam Node/Chromium, zabranjen uvoz u `core` obara lint |
| **M1 Fizika** | Lopta, podloga, gol, mreža, test scena sa putanjom | Svi redovi tabele 5.1, 10.000 nasumičnih udaraca bez NaN i prolaska kroz stativu |
| **M2 Prvi moment** | Kretanje, nišanjenje, kontakt, golman, jedan na jedan i slobodnjak, privremena grafika | Mete 6.3 za penal, 12 m i 16 m; Playwright postiže gol pravim dodirima; ≥ 55 fps uz 4× throttling; ocena 12.4 za jasnoću |
| **M3 AI** | Saigrači, odbrana, golman, svi tipovi momenata, provera rešivosti | Svi scenariji 6.2; sve mete 6.3; nula nerešivih na 5.000 generisanih momenata |
| **M4 Utakmica** | Simulacija, generator momenata, ocena, tok cele utakmice, zamene, kartoni | Mete 7.1; utakmica traje 2,5–4 min; ocena 12.4 |
| **M5 Svet** | Podaci, lige, kupovi, kalendar, ispadanje, konfederacije, čuvanje, editor | Minimum 8.1; provera imena bez pogodaka; 20 sezona bez greške; brzina iz 8.4 |
| **M6 Karijera** | Atributi, trening, ugovori, transferi, reprezentacija, povrede, penzija | Tabela 9.2 u granicama ±4; svaki atribut ima merljiv efekat; 200 karijera (12.2) |
| **M7 Život** | Odnosi, događaji, novac, prodavnica, stan, sponzori, vesti | Količine iz 10.3, 10.5, 10.6; mete 10.4; bez ponavljanja u 30 nedelja; ocena 12.4 |
| **M8 Grad i zabava** | Mapa grada, lokacije, mini igre, hobiji, putovanja, kazino, dodatna zarada | Količine iz 10.8 i 10.10; matematika iz 10.9; bot `gambler` u meti; igra prolazi sve kapije i sa `CASINO_ENABLED = false`; svaka mini igra završena pravim dodirima; ocena 12.4 |
| **M9 Dugovečnost** | Nasleđe, drvo nasleđa, generator priča, ograničene serije, dostignuća, izazovi, albumi, muzej, scenariji | Količine i ritam iz 10.12; mera beskonačnosti iz 10.11; svako dostignuće je dostižno (bot ili usmeren test) |
| **M10 Grafika** | Konačni sprajtovi, likovi, stadioni, vreme, svi ekrani | Nijedan privremeni resurs; nijedna boja van palete; ocena 12.4 na svim ekranima |
| **M11 Zvuk i uvod** | Zvuk, muzika, vibracija, uputstvo kroz igru, srpski i engleski, pristupačnost | Prvi dodir lopte ≤ 60 s; nijedan nedostajući prevod; bez prelivanja teksta |
| **M12 Balans** | Veliki pokreti botova, podešavanje, izveštaj `docs/BALANCE.md` | Mete 6.3, 7.1, 9.2, 10.4, 10.9–10.12 i 12.5 istovremeno, na 3 nova seed-a koja nisu korišćena za podešavanje |
| **M13 Telefon** | Android i iOS projekat, ikonice, početni ekran, dugme nazad, pauza, performanse | APK i AAB iz CI-ja; pokretanje u Android emulatoru sa odigranim momentom; iOS simulator build; hladan start ≤ 3 s; paket ≤ 80 MB |
| **M14 Izdanje** | Opisi i snimci za prodavnice, politika privatnosti, upitnici za uzrast, licence, uputstvo vlasniku | Sve kapije iz čistog kloniranja; majmun test; nula poznatih kritičnih bagova; `OWNER_TODO.md` potpun |

**Najveći rizik je M2.** Ako nišanjenje i šut nisu dobri, ostatak nema smisla. Uradi najmanje tri kruga poboljšanja osećaja (odziv, usporenje, kamera, vibracija, zvuk) pre prelaska na M3, čak i ako kapija prođe iz prve.

**Najveći rizik posle toga je obim sadržaja (M7–M9).** Prvo napravi sistem i šemu sa 10% sadržaja, proveri kvalitet, pa tek onda popuni količine u serijama od po 25. Posle svake serije podagent proverava nasumičnih 10%: nema ponavljanja iste ideje, tekst je duhovit i prirodan na oba jezika, posledice imaju smisla.

Ako Android emulator nije dostupan na mašini, pokreni ga u CI-ju. macOS poslove u CI-ju pokreći samo ručno i u fazama M13 i M14, jer brzo troše besplatne minute. Ako nije dostupan ni tamo, upiši u `BLOCKED.md` i testiraj isti build u mobilnom Chromiumu.

---

## 14. Definicija gotovog

Igra je gotova kada važi sve sledeće:

- [ ] `npm ci && npm run verify && npm run gate -- M14` prolazi iz čistog kloniranja
- [ ] instalacioni APK radi bez interneta
- [ ] potpisan ili za potpis spreman AAB postoji
- [ ] iOS projekat se kompajlira u CI-ju
- [ ] cela karijera i prelaz na naslednika mogu da se odigraju na oba jezika
- [ ] nema pravih imena, grbova ni resursa bez licence
- [ ] istorija commita ne sadrži oznake AI alata, a novi programer može da pokrene projekat samo pomoću `README.md`
- [ ] `docs/FINAL_REPORT.md` navodi izmerene vrednosti svih kapija, izuzetke i preostale korake vlasnika

**Van obima v1.0:** igriva golmanska pozicija, mreža i rang liste, reklame i kupovine, klađenje na fudbal, puna utakmica od 90 minuta uživo, uređivač stadiona.

---

## 15. Šta agent ne može umesto vlasnika

Sve ovo priprema agent u `docs/OWNER_TODO.md`, a vlasnik samo izvršava.

1. **Nalozi:** Google Play Console i Apple Developer. Traže identitet i plaćanje.
2. **Google Play zatvoreno testiranje:** lični nalozi napravljeni posle 13. novembra 2023. moraju da imaju najmanje 12 testera prijavljenih 14 dana neprekidno pre zahteva za javno objavljivanje.
3. **Ključ za potpisivanje:** agent daje komandu, vlasnik čuva ključ i lozinku.
4. **Upitnici i saglasnosti** u prodavnicama, dugme za objavu. Simulirano kockanje se prijavljuje iskreno. Očekivane oznake sa kazinom: PEGI 18 u Evropi, R18+ u Australiji, a na App Store-u 13+ ako Apple oceni da je retko ili 18+ ako je često. Za Koreju je u drugom slučaju potreban broj klasifikacije. Agent ponovo proverava pravila u M14 i priprema odgovore.
5. **Jedno igranje na pravom telefonu, oko 20 minuta.** Nije uslov za završetak plana, ali je jedini pravi test osećaja pod prstom. Agent priprema formular sa 10 pitanja, a odgovori ulaze u verziju 1.0.1.

---

## 16. Pokretanje (za vlasnika)

Preporuka je **Code** kartica u Claude desktop aplikaciji sa okruženjem **Cloud**: radi direktno sa GitHub repoom i nastavlja kad ugasiš računar.

**Priprema, jednom:**

1. Na GitHub-u napravi privatan repo i u njega dodaj ovaj fajl kao `GAME_PLAN.md` i fajl `.claude/settings.json`:
```json
{
  "attribution": { "commit": "", "pr": "", "sessionUrl": false }
}
```
2. U podešavanjima cloud okruženja dodaj promenljive (email uzmi sa GitHub-a, Settings → Emails, adresa na `noreply.github.com`):
```
GIT_AUTHOR_NAME=Tvoje Ime
GIT_AUTHOR_EMAIL=12345678+korisnik@users.noreply.github.com
GIT_COMMITTER_NAME=Tvoje Ime
GIT_COMMITTER_EMAIL=12345678+korisnik@users.noreply.github.com
```
3. U istom prozoru ostavi mrežu na **Limited** sa uključenim **Allow package managers** i u **Allowed domains** dodaj:
```
dl.google.com
cdn.playwright.dev
docs.phaser.io
phaser.io
capacitorjs.com
www.wikidata.org
query.wikidata.org
www.naturalearthdata.com
kenney.nl
```

**Cilj 1: igrivo jezgro.** Nova sesija, tvoj repo, režim **Auto**, pa pošalji:
```
/goal Follow GAME_PLAN.md strictly, starting with section 0. Complete milestones M0 through M3 in order. Done only when the output of `npm run gate -- M3` has been printed in this conversation after the last code change and its final line is "GATE M3: PASS" or "GATE M3: PASS_WITH_EXCEPTIONS" with every exception listed in docs/BLOCKED.md, `npm run check:commits` passes, `git status` is clean, main on origin contains the final commit, and gates/thresholds.json has no lowered threshold compared with its first commit. I own this repository and authorize fast-forward pushes to main after each passed gate, as section 0.1 describes. Do not ask me questions; log decisions in docs/DECISIONS.md.
```

Za sledeće ciljeve otvori **novu sesiju** i pošalji isti tekst sa zamenjenim fazama i kapijom:

| Cilj | Faze | Kapija |
|---|---|---|
| 2: utakmica, svet, karijera | `M4 through M6` | `GATE M6` |
| 3: život, grad, dugovečnost | `M7 through M9` | `GATE M9` |
| 4: grafika i zvuk | `M10 through M11` | `GATE M11` |
| 5: balans, telefon, izdanje | `M12 through M14` | `GATE M14`, uz dodatak `and docs/FINAL_REPORT.md has been printed` |

Ako se rad prekine zbog limita ili greške, u istoj sesiji pošalji `continue`. Ako cilj više nije aktivan, pošalji ponovo isti `/goal`. Stanje je u `docs/PROGRESS.md`, pa agent nastavlja gde je stao.
