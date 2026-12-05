---
name: reading-old-cursive
description: Method and pitfalls for reading 18th–20th century handwritten parish and civil registers (Polish, Latin, Russian, German cursive) letter by letter. Use before transcribing a new scan, when checking or correcting a reading in an existing transcript, and whenever a name, number or date in a manuscript is hard to read.
---

# Reading old cursive registers

Earlier agents on this project made mistakes that look plausible but are wrong.
Each one came from reading what the record *should* say, not what is written:

| record | wrong (first pass) | written | why it went wrong |
|---|---|---|---|
| 1818 | `ośmset`, `ośm`, `ośmdziesiątym` | `osimset`, `osim`, `osimdziesiątym` | modern spelling was assumed; the dot of the `i` sits over the `m`, so the `i` was not counted |
| 1829 | `Józef` (father) | `Jędrzey` | a common name was guessed from the capital `J` and the word length |
| 1842 | `Wandal…` (mother's maiden name) | `Kowalczyków` | a flourish from the line above ran into the word and looked like the loop of a `d`; the capital `K` was taken for `W`. Compare capitals with ones in known words (`Ka-tarzyny`) |
| 1829 | `Kortowskiego`, `Kortowski` | `Kozłowskiego`, `Kozłowski` | `z` read as `r` (this hand writes them alike); the `ł` bar was taken for a `t` cross |
| 1842 | `Wolski`, `Wolskiego` (witness, godfather) | `Ukalski`, `Ukalskiego` | corrected by the user on review; a familiar surname may have been read into the strokes |
| 1844 | `Gnewiek`, `Gnewieka` (witness, godfather) | `Grzesiuk`, `Grzesiuka` | corrected by the user on review; a `u` was explained away as an open `e` |
| 1852 | `Grut`, `Broszewska` (godparents) | `Grot`, `Brzoskoska` | corrected by the user on review; the `sz` rule from `Tuszeskich` was applied to a word where the pair is `sk` |
| 1866 | `Krzychowów` (mother's maiden name) | `Krzychowców` (= née Krzychowiec) | corrected by the user on review; the unclear middle was guessed |
| 1818 | `pędziesiąt` | `piędziesiąt` | corrected by the user on review; the `i` was missed |
| 1833 | `Ytembukowski`, `z Ytembukowskich` | `Kłembukowski`, `z Kłembukowskich` | corrected by the user on review; this hand's capital `K` looks like `Y` and `ł` like a crossed `t`. The same couple's 1822 banns, in another hand, settle it |
| 1833 | `Recińska` (godmother) | `Rucińska` | corrected by the user on review; three small letters after `R` were taken for `ece` |
| 1844 | `Jędrzyczka` (godmother) | `Jazdżyczka` | corrected by the user on review; the shape after `J` was explained as `ę`. The surname Jazdżyk appears in 1839 |
| 1847 | `Gmucha` (witness) | `Żmurka` | corrected by the user on review; the loop above the line is the `Ż`, and `-rka` was read as `-cha` |
| 1816 | `Maryanny` | `Marjanny` | corrected by the user on review; the `r` merges with the `j` |
| 1881 (ru) | `Ломы` (witness, "Łoma") | `Хомы` (= Chomy, Jan Choma) | corrected by the user on review; the capital `Х` has a loop on the left and was taken for `Л`. Russian has no `ch`: Polish `Ch-` surnames are written with `Х` |
| 1912 (ru) | `живущій` | `жительствующій` | the formula word was guessed from the first letters `жи-`; count the letters (the run-on hand hides the length) |
| 1913 (ru) | `Уздровекъ` (posad) | `Юзефовъ` (Józefów) | the capital `Ю` (a big `І` joined to `о`) was taken for `У`, and the looped `ф` for `д` + `р` |

Names, numbers and archaic spellings are where errors cluster. The formula
helps with the rest of the text, but it can't tell you a name.

## Method

1. **Learn the hand first.** Before reading any name, read the formula words
   you can be sure of (`roku`, `lat`, `dnia`, `Miesiąca`, `Dziecię`, `Małżonki`,
   month names, `Skarbowy`...). From them, build a letter key for *this* scribe:
   how they write `t` versus `ł` versus `l`, `z` versus `r`, `e` versus `u`/`c`,
   `s`/`ſ`, `n`/`u`/`m` minims, capitals `J`/`I`/`T`/`F`, and where they put dots
   and accents. Do this for every new hand. Don't carry assumptions over from
   another record.
2. **Zoom.** Use `python3 tools/zoom.py <id> <word|region:line:word> ...` (4×,
   contrast-stretched). It stacks crops so you can put the doubtful word next to
   words that contain the same letters, e.g.
   `python3 tools/zoom.py <id> body:6:5 lat tym Małżonki`.
   Before word boxes exist, use `--box x,y,w,h`.
3. **Read letter by letter, then count strokes.** Write the letters down one by
   one before deciding on a word. Count minims (`m` = 3, `n`/`u` = 2, `i` = 1
   plus its dot, which may drift onto the next letter). Every stroke must belong
   to some letter. If your reading leaves a stroke unused or needs one that isn't
   there, it's wrong.
4. **Only then compare with expectations.** A reading that matches a common name
   or the modern spelling is *not* evidence. Ask whether the letters you
   actually saw match it. If the record spells something an unexpected way, keep
   it (and add a `@note`).
5. **Cross-check inside the record, and on the same page.** Clippings of
   neighbouring acts on the scan are usually in the same hand. You don't
   transcribe them, but they give more examples of a letter (in 1842 the `K` of `Kwietnia` in the next act
   confirmed the `K` of `Kowalczyków`). The same person is often named more than
   once (father, then "Ociec"; a witness who is also a godparent; a name in the
   margin; Latin-script brackets in Russian records). Ages, dates and days of
   the week must agree. A surname that appears twice must be read the same way
   both times, or you must explain why not.
6. **Be honest about doubt.** Mark it with `{?...}` and give the alternatives in
   the note ("3rd letter `ę` or `z`"). Prefer an uncertain true reading to a
   confident invented one. List the doubtful names for the user: they often know
   the family.
7. **Record corrections.** When you fix a reading, add a Polish `@note` saying
   what it was misread as and what letter evidence settled it. Add the case
   to the table above.

## Letter traps (Polish cursive, 1800s)

- `z` ≈ `r` (so `rz`/`sz` look like `rr`); `c` ≈ `e`; open `e` ≈ `u`.
- A long horizontal bar through a tall looped letter is the `ł` stroke.
  A `t` is usually short, with its own short cross. Check against `lat`.
- Long `ſ` (looks like `f` without the bar, or a tall loop) = `s`. Transcribe as `s`.
- The dot of an `i` drifts to the right, often over the following `m`/`n`.
- `J` and `I` are the same letter: `Imie`/`Jmię`, `Jan`/`Ian`. Read by context.
- Accents and dots are often missing (`Jozef`, `ktore`) or are a separate stroke
  far from their letter (`ń`, `ś`, `ż`). Transcribe what is there.
- `ę`/`ą` tails can be tiny or merged into the join with the next letter.
- Capitals are flourished and look like other letters: `T`/`F`/`J`, `K`/`R`,
  `L`/`S`, `P`/`R`. Compare with other capitals in the same hand.

## Old Polish spelling to expect (keep it, don't modernise)

`-ey`/`-iey` for `-ej` (`Drugiey`, `maiącey`), `i` for `j` (`iego`, `Woiewodztwie`),
`y` for `i` and "and" written `y`, `osim`/`ośm` for `osiem`, `Jędrzey` = Jędrzej
(= Andrzej), `Ociec` = Ojciec, `Pazdziernika`, `wieczur`, `Męzkiey`, `piędziesiąt`,
place names with period variants (`Puhaczów` for Puchaczów). Maiden names are often in the
plural genitive: `z Kwaśniowskich`, `z Krzychowców` (= née Krzychowiec).

## Common names of the period (to *check* a reading, not to guess one)

Men: Jędrzej/Andrzej, Wojciech, Jan, Józef, Jakub, Maciej, Mateusz, Marcin,
Bartłomiej, Szymon, Grzegorz, Walenty, Wawrzyniec, Kazimierz, Stanisław, Tomasz,
Paweł, Piotr, Antoni, Franciszek, Michał, Błażej, Sebastian, Ignacy, Tadeusz, Teodor.
Women: Marianna/Maryanna, Katarzyna, Agnieszka, Jadwiga, Zofia, Regina, Tekla,
Petronela, Rozalia, Franciszka, Józefa, Małgorzata, Magdalena, Barbara, Anna, Ewa,
Salomea, Konstancja, Wiktoria, Apolonia.
Surnames from this area seen so far: Skorniewski/Skorniowski, Tuszewski/Tuszeski,
Giej, Abramowicz, Cichocki, Kozłowski, Bartnicki, Kwaśniowski, Brzozowski,
Ukalski, Madecki, Mazurkiewicz(owa), Kowalczyk, Dutkowski (priest, 1842 and 1844),
Krzychowiec, Niewęgłowski, Grzesiuk, Cyranczyk, Jazdżyczka (1844),
Zakaszewski ("Zakaszeski", 1852), Dworak, Mieśtal/Mistal (uncertain), Grot,
Brzoskoska, Jasczuk and Trzaskowski (1822; "Trzaskowskiego" first misread "Traszkowskiego"),
Skurniewski (1897, Russian "Скурневскій", Latin "Skurniowski"), Trzaskowski (1897, "Тржасковскій"), Grabowska, Zakaszewska (1897, "Закашевская"), Kwaśniewska (1901, "Квасьневская"; 1829 "z Kwaśniowskich"), Łukasz Skurniewski (1901, "Лукашъ").
Radko, Skoczylas ("z Skoczylasów"), Ratka ("Tomasza Ratki"), Dziurówna, Jazdżyk — 1839, Nadrybie.
Trzaskowski ("Trzaskoski", 1847), Krzychowcowa (1847, wife of a Krzychowiec), Majeski (= Majewski?), Żmurek ("Kaspra Żmurka", first misread "Gmucha") and Tokarski (1847).
Grabowski (Walenty, weaver, 1833), Kłembukowski ("z Kłembukowskich", 1833; capital `K` written like `Y`, first misread "Ytembukowski"), Rudnicki (uncertain) and Rucińska (1833).
Skorniowski (Andrzej, son of Wojciech and Marianna ("Marjanny"), 1816 banns), Kwaśniowski (Franciszka, daughter of Kasper and Tekla, 1816).
Kłembukowski ("Kłembukowska", 1822 banns; capital = `K` of `Katarzyny`; the same family as 1833), Żmurek ("z Żmurków"), and, uncertain: Rychterowicz ("z Rychterowiczów"), Kaniuka and Jędruszak (1822).
Skórnieski/Kwaśnieski/Graboska (1851 marriage, `w` dropped), Ignacy Krzychowiec ("Krzychowca", 1851), Dudziński ("Dudzinskie-go", 1851, uncertain), "Kłębukowskich" (1851, = Kłembukowski).
Maciej Tuszewski and Jadwiga "z Skorniowskich" (1822, 1824), Michał "Siudlekiego" (uncertain; Siudlecki?) and Franciszek "Mistala" (1824), Woyciech Kwaśniowski (own signature, 1824, Akt 64).
Ignacy Krzychowiec (father, 1817; = the witness of 1851), "z Ukalskich" (1817), Szczepan Klimkiewicz and Mikołaj Lisowski (uncertain) (1817).
Trzaskowski (Łukasz, father of Kajetan, 1813), "z Radomskich" (1813), Szczepan Klimkiewicz ("Maystr Konsztu Młynarskiego", 1813), Andrzej Wróblewski ("Wroblewskiego", 1813).
Skoczylas (Józef, Turowola, 1842), "z Stępków" (uncertain), Marcinek ("Marcinka"), Lipiec ("Jakóba Lipca"), and, uncertain: Trzaskoski (Kajetan) and Kurkowa (Agnieszka) (1842, Akt 50).
Trzaskowski ("Тржес-коскій", 1878, uncertain), Paluch ("Палюха"), Marciszewski ("Мар-цишевскаго", uncertain), Grot ("Андрей Гротъ"), Darmochwałowa ("Дармохваловая"), Cyryl Koralski ("Кириломъ Кораль-скимъ", vicar, uncertain) (1878, Akt 70).
Łukasz Krzychowiec (father, 1816), "z Trzaskowskich" (Ewa, 1816), Gorajewski (Andrzej, master shoemaker, 1816), Jan Tuszewski (witness, 1816).
Tuszewski (Jan, Puchaczów, 1916), "z Borysów" (Borys), Świdorowski (Jan), Trzaskowski (Franciszek), and, uncertain: Harhol (Anna; "Hashol"?) (1916, Akt 8).
Kościuk (Paweł, Prokop), Chwalczuk ("z Chwalczuków") and Hodun (uncertain) — 1921, Swory.
Borys (Tomasz, Nadrybie, 1881, Russian "Борисъ"; godmother "Маріянна Борисова"), "урожденной Ратковъ" (= z Ratków) and Adam Ratka ("Ратки"), Jan Choma ("Яна Хомы", first misread "Ломы": Russian writes Polish `Ch` as `Х`) and Józef Skoreń ("Іосифъ Ско-ренъ") (1881, Akt 142); vicar Henryk Kowalski ("Генрихомъ Ковальскимъ", 1881).
Walenty ("Walety") Kowalczyk, Maryanna "z Ukalskich", Antoni Bartnicki (cooper) and Franciszek Tuszewski (1821, Akt 68).
Wrębiak (Antoni, Oseredek near Józefów, 1913, "Врембякъ"), "z Wójtowiczów" ("Вуйтовичъ"), and, uncertain: Krzyszka ("Кржи-шка"), Makoso(n) ("Макосона"), "Кржишиховъ", Bołtruk ("Болтрукъ") (1913, Akt 285, Józefów).
Piotr Skurniewski and Franciszka "Тржасковской" (1912), Stanisław Trzaskowski, Kacper Majcher ("Маихра", uncertain), Bolesław Skurniewski, Kazimiera "Ма-звска" (uncertain) (1912, Akt 203).
Priests: Tomasz Urbankiewicz (1813, 1816, 1817, 1818, 1821, 1822), Jakub Dutkowski (1842, 1844), Piotr Dutkowski (1847, 1851, 1852, 1878 as proboszcz, and still parish priest in 1881, "Ксендзъ Петръ Дутковскій"),
Antoni Ostrowski (1897, 1901, administrator of Puchaczów parish).
Józef "Васькевичъ" (Waśkiewicz?, 1912, administrator of Puchaczów parish, uncertain); Stanisław "Болтурскій" (1913, vicar at Józefów, uncertain).
Konstanty Harasim (1916, administrator of Puchaczów parish and civil-registry officer).
M. Wrześniewski (1839, administrator of Puchaczów parish; signs "X: MWrzesniewski").
F. Brzozowski (1833, administrator of Puchaczów parish; signs "X. F. Brzozowski"; = Franciszek Brzozowski of 1829).

## Older records (1700s and earlier): Latin parish books

Before 1808 the registers are usually in **Latin**, written as short entries, not
as the civil-act formula. Typical baptism entry:
`Ego [N.] baptizavi infantem nomine [Adalbertum], filium legitimum [Joannis] et
[Agnetis] coniugum [laboriosorum] de [Komarówka]. Patrini: [Laboriosus] [N.] cum
[Catharina] [N.]`. Read the formula words first to learn the hand, as above.

- **Month abbreviations:** `7bris` = Septembris, `8bris` = Octobris,
  `9bris` = Novembris, `10bris`/`Xbris` = Decembris. (*Not* July–October! This is a
  classic error.) Also `Jan.`, `Feb.`, `Mart.`, `Apr.`.
- **Common abbreviations:** `eiusd.` = eiusdem (the same), `ut supra` = as above,
  `Lab.`/`Laboriosus` = peasant, `Nob.`/`Nobilis` = noble, `Gen.`/`Generosus`,
  `Famatus` = townsman, `Hon.` = Honestus, `Pat.` = patrini (godparents),
  `R.D.`/`A.R.D.` = (Admodum) Reverendus Dominus, `p.` = parochus,
  `fil.`/`filia` = son/daughter, `legit.` = legitimus, `illeg.` = illegitimus,
  `cum` = with, `uxor` = wife. Suspension marks (a bar or loop over a word)
  mean letters are left out. Expand them in a `@note`, not in the text.
- **Latin names → Polish:** Adalbertus = Wojciech, Andreas = Jędrzej/Andrzej,
  Joannes = Jan, Jacobus = Jakub, Matthias = Maciej, Matthaeus = Mateusz,
  Laurentius = Wawrzyniec, Valentinus = Walenty, Casimirus = Kazimierz,
  Stanislaus = Stanisław, Gregorius = Grzegorz, Simon = Szymon,
  Bartholomaeus = Bartłomiej, Blasius = Błażej; Hedvigis = Jadwiga,
  Agnes = Agnieszka, Catharina = Katarzyna, Sophia = Zofia, Thecla = Tekla,
  Salomea, Regina, Rosalia = Rozalia, Marianna. Names are declined (`Joannis`,
  `Agnetis`, `Adalbertum`): transcribe the case form that is written and give the
  nominative in the facts.
- Use `@language la`, and add an `@translation pl` section as for Russian.
- Numbers may be Roman numerals or ordinals (`die 5ta`, `Anno 1789`).
- The **long `ſ`**, `ij` for `ii`, `æ`/`ę` for `ae`, and the Kurrent-like German
  hand (in German records) all appear. In German Kurrent, `e` looks like `n`,
  `h` has a long loop below the line, and `s` has several forms. Build the
  letter key before reading.

## Russian cursive (1868–1918 civil acts)

See also the reading tips in `CLAUDE.md`. `д` comes in a `g`-like form and a
looped `ф`-like form, `т` is written like `m`, `и` looks like `u`, `л`/`м` start
with a small hook. Dates may be double (`ст.с.`/`н.с.`, 12 days apart in the
19th c., 13 after 1900). Check the bracketed Latin-script names.

## Online resources (checked 2026-11)

- Dawne pismo (Archiwum Narodowe w Krakowie), reading tips:
  https://dawnepismo.ank.gov.pl/pl/cwiczenia-praktyczne/wskazowki-pomocne-w-odczycie
  It covers method: compare the same letter elsewhere, count minims, read backwards,
  don't modernise. It is mostly about medieval and early-modern Latin hands, and has no
  19th-century Polish letter charts.
- FamilySearch Polish handwriting helps:
  https://www.familysearch.org/en/help/helpcenter/article/polish-language-resources-and-handwriting-helps
- No chart replaces the scribe's own hand. A letter key built from known words
  on the same page (see Method) settled more than any chart did.
