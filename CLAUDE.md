# Metrical records transcription project

Scans of 19th–20th century civil/parish birth records (Polish in Latin-script
cursive, and Russian in pre-1918 Cyrillic cursive) from the Komarówka
Podlaska / Woroniec area. For each scan there is a word-by-word transcription
linked to word boxes on the image, plus a Polish translation for Russian records.
`index.html` is the viewer. It opens directly from disk with no server and no
build step.

Published as a GitHub Pages site from the GitHub repository
`radkon1301-transcripts` (the `main` branch, root folder). The folder is a git
repository. **Processing a new scan from `inbox/` always ends with a commit and a
push** (step 10 below), without asking. Other changes are committed and pushed only
when the user asks. Pull first: the
website commits edits made in the viewer directly to `main`. After a push, the site
updates within a minute or two. GitHub Pages sites are public.

## Layout

```
index.html                 viewer (open by double-click)
viewer/app.js, style.css   viewer code
viewer/i18n.js             interface strings, English and Polish
documents/
  images/<id>.jpeg         renamed scans:  <Firstname>_<Surname>_<birth year>.jpeg
  sources/<id>.txt         first-pass transcription in the source format (below)
  data/<id>.js             SOURCE OF TRUTH per document (JSON inside a .js wrapper)
  manifest.js              generated list of documents, used by the viewer
inbox/                     put NEW scans here (unprocessed)
tools/                     Python (Pillow only, no numpy) helpers
                           (zoom.py: enlarged word crops for reading letter by letter;
                            rebox.py: word boxes along sloping lines, word gallery check)
.claude/skills/reading-old-cursive/   reading method, letter traps, past misreadings
work/                      scratch output (overlays); safe to delete, may not exist
.claude/launch.json        static server, only for previewing in the Claude app
```

`<id>` is the person born (for a marriage record, the groom and the year of the wedding; for a death record, the deceased and the year of death), ASCII only, `Firstname_Surname_YYYY`. Use the
surname spelling from the record's margin or the Latin-script form if one is
given, e.g. `Antoni_Giej_1913`. If two people have the same id, add `_2`.

## Processing new files from inbox/

0. **Check for duplicates first.** Before transcribing, compare the new file with
   the records already in `documents/`: the same image (`md5sum` against
   `documents/images/*`, or the same scan at another size or crop: look at it next to
   the existing image), the same `@original` file name in a data file, or the same
   record (same act number, parish and year, same people). If it matches an
   existing record, **do not transcribe it again and do not add it to the site**:
   tell the user which record it matches and leave the file in `inbox/` for them to
   decide. A different record about the same person (e.g. a birth and a marriage)
   is not a duplicate.
1. **Read the scan carefully, word by word.** Load the `reading-old-cursive`
   skill first (`.claude/skills/reading-old-cursive/SKILL.md`). Earlier agents
   misread names and numbers here (`Józef` for `Jędrzey`, `Kortowski` for
   `Kozłowski`, `ośm` for `osim`). Make 2×–3× zoomed crops of horizontal bands, and zoom further on any
   doubtful word (see "Reading tips"). Don't fill in what the formula
   "should" say: transcribe what is written. Mark doubtful words `{?note}`.
   `python3 tools/zoom.py <id> <word> ...` stacks enlarged crops of words so you
   can compare letter shapes within one hand.
2. Move/rename the image to `documents/images/<id>.jpeg` (keep the original name
   in `@original`).
3. Find line centres for each column:
   `python3 tools/find_lines.py documents/images/<id>.jpeg <x0> <x1>`
4. Write `documents/sources/<id>.txt` (format below). One source line = one
   manuscript line, with words separated by spaces exactly as on the page.
5. `python3 tools/build_document.py documents/sources/<id>.txt`
   This detects word boxes and writes `documents/data/<id>.js` and the manifest.
6. **Verify the boxes**: `python3 tools/overlay.py <id> work/ov.jpg --crop 0,0,1750,700`
   (and the lower half). Look at every line. Fix wrong boxes with
   `{b=x,y,w,h}` on the word in the source and rebuild with `--force`. Only use
   `--force` if nobody has edited the data file in the viewer; otherwise fix the
   boxes in the viewer (Edit mode → Redraw box) or with `tools/doclib.py`.
   **Then check every word with the gallery**:
   `python3 tools/rebox.py <id> --gallery` writes `work/rebox/<id>_gallery_*.png`,
   one crop per word under its transcription, with the box edges in red. A wrong
   box is obvious there (the crop shows a different word), while a whole-page
   overlay hides errors of 50–100 px.
   **Sloping or tightly joined lines** (1829, 1842, 1844 hands): the automatic
   boxes fail there. Use `tools/rebox.py` line by line. It fits the line's slope
   from the ink and cuts the line into numbered tiles at the ink gaps (and at the
   faintest column of any wide tile):
   `python3 tools/rebox.py <id> body 3` prints a proposal such as
   `0-1 2-5 6-7 …` (one item per word) and writes `_tiles.png` and `_words.png`.
   Correct the proposal by looking at the numbered tiles, then save it with
   `--set "0-1 2-5 6-7 …"`. An item is a tile range `A-B`, one tile `A`, or uses
   `xN` for a pixel edge inside a tile (`7-x774 x774-9`). Leave out page edges,
   dashes and margin text that fall in the band. Don't read x positions off a wide
   picture: that put boxes 50–100 px out in 1842. Group the numbered tiles.
   `--set` changes only the boxes of that line, never the words, so it is safe on
   a data file edited in the viewer.
7. For Russian (or Latin/German…) records add an `@translation pl` section with
   numbered sentences, and mark each sentence start in the text with `|n|`.
   Hovering a word then highlights its sentence in the translation.
8. Add `@fact` lines (child, dates, parents, witnesses, godparents, priest) and
   `@note` lines for anything a reader should know: uncertain readings,
   corrections by the scribe, omitted words, later annotations.
9. Open `index.html` and hover over the words to check them.
10. Add a row to the Status table below (and a "Reading tips" entry for a new
    hand), then `git pull`, commit the image, source, data file, manifest and
    `CLAUDE.md` changes (e.g. "Add <Firstname> <Surname> <year> <kind of> record"),
    and `git push`. The scan must no longer be in `inbox/` (it was moved in step 2).

Once the data file exists, **edit the data file, not the source**: the user
may have corrected words in the viewer, and those edits live only in the data file.

## Source format (`documents/sources/<id>.txt`)

```
@id Antoni_Giej_1913
@title Antoni Giej — akt urodzenia nr 8 (1913)
@image documents/images/Antoni_Giej_1913.jpeg
@original new_file_2.jpeg
@language ru                    # pl | ru | la | de | uk
@script Russian cursive, pre-1918 orthography (ѣ, і, ъ)
@script_pl rosyjskie pismo odręczne, pisownia sprzed 1918 r.   # shown when the UI is Polish
@fact Dziecko = Antoni Giej     # key = value, shown in "Summary & notes"
@note Free-text note.

@region body | Treść aktu | x=385-1722      # id | label | x-range of the column
@line y=119                                  # approximate line centre (pixels)
|1| Состоялось въ посадѣ Комарувка ... ты-   # |1| = sentence 1 starts here
@line y=190
сяча девятьсотъ тринадцатаго года ...

@translation pl
[1] Działo się w osadzie Komarówka ...
```

Word modifiers (no spaces between the word and the braces):
- `word{?why uncertain}` marks an uncertain reading with a note
- `word{b=x,y,w,h}` sets the box by hand (image pixels)
- `word{b=x,y,w,h|?note}` does both
- `Ks.~J.~Rudnicki` keeps one token with spaces (`~` becomes a space), e.g. signatures

A word ending in `-` at the end of a line is linked to the first word of the
next line (hyphenation). Hovering either one highlights both.

Common region ids: `header` (page heading, e.g. the year), `margin` (number, village, name), `body`, `annotation`
(later notes, e.g. blue-ink civil-registry entries), `prev` (fragments of
the neighbouring record).

## Data file format (`documents/data/<id>.js`)

```js
window.TRANSCRIPTS = window.TRANSCRIPTS || {};
window.TRANSCRIPTS["<id>"] = { ...JSON... };
```

The JSON has the keys `id, title, image, original, language, script, script_pl, size, facts[{k,v}], notes[],
regions[{id,label,x,lines[{y,words[{t,b,u,n,s,g}]}]}], translation{language,
sentences[{id,text}]}, status`, and optionally `hidden: true`, which keeps the record
in the repo but leaves it out of the manifest, so the site does not list it.
Word keys: `t` text, `b` box `[x,y,w,h]` in image pixels, `u` uncertain,
`n` note, `s` translation sentence id, `g` hyphenation group.
Read and write it with `tools/doclib.py` (`load_doc`, `save_doc`), then run
`python3 tools/build_manifest.py` if you added or removed a file.

## Viewer behaviour (for the user)

- **Simple mode** is on by default, because the site has to work for older
  users. It hides the title and metadata line, line numbers, hints, the info bar,
  "All boxes" and Edit mode, and it uses larger buttons. Turn it off ("Tryb
  prosty" / "Simple mode") to reach the editing tools. Keep new advanced
  controls out of simple mode by giving them `class="advanced"`.
- A **guided tour** opens the first time a record is opened in simple mode, and
  again from the **Help / Pomoc** button. The steps are `TOUR` in `viewer/app.js`;
  the texts are `tour` in `viewer/i18n.js`, in both languages. Write tour texts in
  plain, friendly language for seniors.
- **Text size** (A A A) scales the transcript, translation and summary. If the
  text no longer fits, manuscript lines wrap, with the continuation indented.
- Clicking or tapping a word *pins* its highlight, so it stays after the mouse
  moves away. Esc or clicking an empty part of the scan removes it.
- For translated records a **Pokaż: Polski | Rosyjski | Oba** switch sits above
  the text. The default is the translation only (`ui.textView` = "translation"),
  shown one sentence per paragraph. The other choices are the original only, or
  both (half the height each). Clicking a translation sentence zooms the scan to it.
  The tour adapts: the scan step text depends on the view, and there is an extra
  "view" step for translated records.

- Pick a record in the top dropdown (or on the home page). Alt+←/→ moves between records.
  The home page has a **Sortuj: Alfabetycznie | Według roku** switch (`ui.sort`); the
  year is the one at the end of the record's id. The dropdown and Alt+←/→ follow the same order.
- Hovering a word on the scan shows a box and highlights the word in the
  transcript, and also the sentence in the translation. It works the same in reverse.
- Mouse wheel zooms, drag pans, `0` fits the page. Clicking a transcript word centres it on the scan.
- The EN | PL switch in the top bar changes the interface language (Polish is the default). The strings
  are in `viewer/i18n.js`; any new UI text must go into both tables. Never
  translate transcripts, translations, facts, notes or region labels: they are
  document content. Region labels in the data are Polish; their English forms
  are under `regions` in `viewer/i18n.js`, keyed by region id.
- "All boxes" shows every box. "Enhance" raises contrast.
- **Edit mode** (`E`): click a word to change its text, mark it uncertain, add a
  note, redraw its box (`B`), insert a word after it, or delete it. Tab moves to the next word.
  The selected word's box shows corner handles: drag inside it to move it, drag a
  corner or edge to resize it (each drag is one undo step). In edit mode, hovering
  the transcript does not pan the scan; clicking a transcript word centres it.
  Translation sentences, facts and notes become editable in place.
  Edits are kept in the browser's localStorage until **Save file** writes
  `documents/data/<id>.js`. Chrome/Edge show a save dialog: pick that file to
  overwrite it. Firefox downloads the file instead, and the user must move it into
  `documents/data/`. After a save, check the data file is valid with
  `python3 -c "import sys; sys.path.insert(0,'tools'); import doclib; doclib.load_doc('<id>')"`.
- On the hosted (GitHub Pages) site (`*.github.io`), the button is **Save / Zapisz**
  and it commits `documents/data/<id>.js` straight to `main` through the GitHub API
  (commit message "Edit <id> in the viewer"). It asks for a save password every
  time; only its SHA-256 hash (of `"mr-save:" + password`) is in `viewer/app.js`
  (`GH_PASS_HASH`). Never write the password itself into any file in this repo, a
  commit message or a note: the repo is public. The first save in a browser also
  asks for a fine-grained GitHub token (this repo only, Contents: read and write);
  it is kept only in that browser's localStorage (`mr-gh-token`), never in the repo.
  If the record changed on GitHub since the page loaded it, the user is asked
  before it is overwritten. Locally (opened from disk or localhost) Save file works
  as before. To test the GitHub path locally, set localStorage `mr-gh-test` to `"1"`
  and stub `fetch` for api.github.com.
- Because edits can now be committed from the website, **run `git pull` before
  working on a data file here**, and before committing.

## Reading tips (these hands)

The general method, letter traps, Latin abbreviations and name lists for older
records are in the `reading-old-cursive` skill. Add each new misreading you
find to its table.

- **Polish cursive (Janina 1916):** `z` looks like `r`, so `sz`/`rz` look like `rr`
  (`szesnastego` reads like "rresnastego"). `c` looks like `e`. `ń`/`ś` take a
  separate acute stroke. Month names: **Stycznia** (January) looks a lot like
  "Sierpnia" (August). Check the letter shapes and the dates against each other.
- **Russian cursive (Antoni 1913):** `д` has two forms, a `g`-like one and a looped
  one that looks like `ф` (Рудницкимъ, Теодоры, предъявилъ). `т` is written like `m`.
  `и` looks like `u`. `н.с.` = новаго стиля (Gregorian date). Names are often
  repeated in Latin script in brackets: use these to check spellings.
- **Polish cursive (Franciszek 1829):** `z` looks like `r`; a long bar through a
  tall looped letter is the `ł` stroke, not a `t` (this scribe's `t` is short).
  The father is `Jędrzey`, written with a large looped `J` and a looped `d`.
- **Polish cursive (Józef 1818):** the numeral is spelled `osim` (`osimset`,
  `osimnastego`); the dot of the `i` sits over the `m`.
- **Polish cursive (Andrzej 1842):** a narrow, steeply slanted hand with tiny
  lower-case letters and big flourishes that reach into the lines above and
  below. The lines slope down to the right by about 25 px. `z` usually has a long
  tail below the line, but not always (`Tuszeski`, `-lczyków`). Capital `K` looks like a `V` with a curled arm
  (`Ka-tarzyny`). The witness/godfather is `Ukalski`, first misread as "Wolski". `M` starts with a small loop, so `Marca` reads like "ellarca".
  `d` is a round body with a loop going up and to the left. Words are often written
  together (`wMieście`, `ogodzinie`). The scribe draws arches that come down onto a
  round letter and look like the loop of a `d` where there is no `d` (over
  "-tego" in `dwudziestego`, and over "-wa-" in `Kowalczyków`). Check capitals and
  doubtful words against the neighbouring acts on the same scan (Akt 26 above,
  Akt 28 below): they are in the same hand (`Kwietnia` in Akt 28 for `K`, and
  `gdyż` in Akt 26).
- **Polish cursive (Franciszka 1844):** probably the same scribe as 1842 (Akt 59, same
  priest), with lines sloping up to the right by about 25 px. The witness/godfather
  `Grzesiuk`/`Grzesiuka` was first misread as "Gnewiek"/"Gnewieka". The father signed in his own hand at the end. Boxes: `tools/rebox.py` (above).
- **Polish cursive (Marianna 1852):** a hand like 1842/1844 (Akt 8, priest Piotr
  Dutkowski), with lines rising to the right by about 50 px across the page; the
  automatic slope fit of `tools/rebox.py` was off by ~20 px, so pass `--ends yL,yR`.
  The acute accent is a small hook (`ᵓ`) above the letter (`Mieście`, `Ośmset`).
  `ſ` followed by a letter with a loop on top looks like `ſk`; in `Tuszeskich` it is
  `sz`. The godparents are `Grot` and `Brzoskoska` (first misread as "Grut", "Broszewska"). `C` of `Chrzcie`/`Chrzestnymi` looks like a long `ſ`.
  The scribe draws an arch over a final `o` that looks like a `d` (`ziego`).
- **Polish cursive (Antonina 1822):** a small scan (974 px wide) of a page whose top is torn off:
  the act number, the date of the act and the father's surname are missing; torn text is `[…]`.
  Same priest as 1818 (Tomasz Urbankiewicz); his signature here is clear.
  `rz` after `T` looks like an `n` (`Trzydzieści`). The scribe writes `Puhaczowie`. The dark
  background of the tear counts as ink for `tools/rebox.py`, so its tiles are useless near the
  tear; boxes were set by hand from narrow crops (about 300 px of the scan at 3×) with a 10 px grid.
- **Russian cursive (Piotr 1897, marriage):** a small scan (918 px tall, two pages; only the
  right page, Akt 1, is transcribed). Lines are ~27 px apart and almost level (+4 px across);
  the ink is faint, so the automatic boxes and `tools/rebox.py` tiles fail. Boxes were set with
  `rebox.py --set "x902-x944 …"` (pixel edges read off line crops with a 10 px ruler, `--ends`
  from the line y, `--up 17 --down 9`) and checked in the gallery. `х` is small and looks like
  `г` in `Пухачевъ`. Descenders from the line above fall into words below (the `р` of
  `родителями` sits in `было` and looks like a `д`). Words are often joined (`незаключили`,
  `было словесно`).
- **Russian cursive (Franciszek 1901, death):** Akt 80, Puchaczów, the same priest and a
  similar small scan (918 px tall) as 1897, but a clearer hand; lines ~45 px apart and level.
  The scribe writes brackets as slashes (`пятнадцатаго/двадцать восьмаго/ Мая`,
  `/Franciszek Skórniewski/`) and spells `Пухачовъ`, `однаго`, `одинадцать`, `Маріянны`.
  `ж` looks like `ок` (`жительствующіе`, `Андржея`). Words run together at `ь`+`ч`
  (`шесть часовъ`, `одинадцать часовъ`) and `только подписанъ`: the `tools/rebox.py` tiles
  were misgrouped there, so those boxes were set by pixel from crops with a 10 px ruler.
  The deceased is most likely the Franciszek born in 1829 (same parents, age 71) and the
  father of Piotr (1897).
- **Polish cursive (Marianna Radko 1839):** Akt 36, Puchaczów, a clear, upright-ish hand with
  lines rising ~22 px to the right; priest signs `X: MWrzesniewski Administr.` (the `M` of the
  first name is joined to the `W`). `z` looks like `x` (`trxydzieści`, `pxzeczyta-`). The
  witness/godfather's surname is `Jazdżyk` (confirmed by the user): it starts with a long
  slanting stroke, the `J`. The scan is a PNG with an archive watermark; it was saved as JPEG.
  Boxes were set by pixel from ruler crops, with each line's slope from `tools/rebox.py`.
- **Polish cursive (Paweł 1847):** Akt 90, Puchaczów, the hand of 1842/1844/1852 (priest Piotr
  Dutkowski); lines ~47 px apart, falling ~15–20 px to the right. `tools/rebox.py` tiles worked,
  with a few word edges set by pixel from ruler crops. `r` looks like `w` (`roku` reads like
  "wlu"); the scribe drops the `w` of -owski (`Trzaskoski`, `Majeskiego`). The `K` of
  `Krzychowców`/`Krzychowcowa` is the V-like `K` of 1842. The red rectangle on the scan is a
  marker on the digital copy, not part of the record. The scan is a PNG; it was saved as JPEG.
- **Polish cursive (Marianna Grabowska 1833):** Akt 5, Puchaczów, signed "X. F. Brzozowski
  Administrator" (surname uncertain); a clear, round hand with lines ~55 px apart, rising
  ~40–55 px across the page. The automatic slope fit of `tools/rebox.py` was off on several
  lines, so pass `--ends yL,yR` (from `tools/find_lines.py` run on the left and right thirds).
  `ł` is a `t` with a long bar (`Działo`, `Małżonki`); `z` looks like `r` (`Brzarowski`);
  `ą` looks like `g` (`Tysiąc`, `Dziewiątey`). The scribe writes `j` with a clear descender in
  `mającey`, `nieumieją`. The surname of the mother and of Antoni (witness, godfather) begins
  with a `Y`-like capital: it is `Kłembukowski` (confirmed by the user; first misread
  "Ytembukowski"), so this hand's `K` looks like `Y` and `ł` like `t`. The godmother is
  `Rucińska` (first misread "Recińska"). One-letter words (`y`, `z`, `w`)
  sit low and need boxes set by pixel from ruled crops.
- **Polish cursive (Walenty Grabowski 1822, banns):** the second banns (`Zap. 2ga. do. 13go.`)
  for Walenty Grabowski and Agnieszka `Kłembukowska`, 3 February 1822 (a Sunday), the same priest
  and hand as Antonina 1822 (Tomasz Urbankiewicz). The inbox file name said 1841; the year is
  written out as 1822. Lines rise ~25–40 px to the right. `rz` after `T` looks like `n`
  (`Trzeciego` reads "Tneciego"). Capital `K` has a hook and a loop below (`Katarzyny`); the same
  capital starts the bride's surname; the user confirmed `Kłembukowska` here and in the 1833
  record (same couple), where it was first misread "Ytembukowski". The torn top of the
  page counts as ink for `tools/rebox.py`, so the `prev` region and the heading were boxed by
  pixel from ruler crops. `rebox.py` re-fits the line from the current boxes on every run, so the
  tile numbers change after a `--set`: re-run the proposal before a second `--set`.
- **Polish cursive (Andrzej Skorniewski 1816, banns):** the second banns (`Zapowiedź 2ga do 4go
  Aktu.`, margin number 8) for Andrzej Skorniowski and Franciszka Kwaśniowska, 4 February 1816 (a
  Sunday), the same priest and hand as 1822 (Tomasz Urbankiewicz); the parents of Franciszek 1829.
  Lines are ~67 px apart; the top lines rise ~25 px to the right and the lower ones fall ~15–30 px,
  so pass `--ends` (from `tools/find_lines.py` on the left and right thirds) to `tools/rebox.py`.
  `rz` looks like `n` (`Andrzejem`); the `ą` ogonek is a large z-like hook, sometimes after the
  word (`Sprawujący`, `przybitą`). The groom's mother is `Marjanny` (the `r` merges with the `j`). Pixel edges read off 1.4× crops of a whole line were 20–40 px
  out: use the numbered tiles, or 3× crops of short stretches.
- **Polish cursive (Franciszek Skorniewski 1851, marriage):** Akt 16, Puchaczów, the hand of
  1847/1852 (priest Piotr Dutkowski); lines ~60 px apart, rising ~25–45 px to the right. The
  automatic slope fit of `tools/rebox.py` was off on lines 7, 8, 14–16, so pass `--ends` (from
  `tools/find_lines.py` on the left and right thirds). The scribe drops the `w` of -owski/-ewski
  (`Skórnieskim`, `Kwaśnieskich`, `Graboską`); `rz` after `t` looks like `n` (`Trzeciego`, `trzy`);
  the `K` is the V-like `K` of 1842 (`Krzychowca`, `Kwaśnieskich`, `Kłębukowskich`). The groom
  signed in his own, unpractised hand. The archive watermark and a red marker on the left are on
  the digital copy.
- **Polish cursive (Agnieszka 1817):** Akt 72, Puchaczów, a small scan (974 px wide) in the hand of
  Tomasz Urbankiewicz's scribe; lines ~32 px apart and almost level. `ow` looks like `ocw`/`auw`
  (`Krzychowiec`, `Lisowskiego`, `Puchaczowskim`); `z` looks like `r` (`życzeniem`). The scribe
  writes `oswiaczaiąc`/`oswiaczenia` without `d`, and `siudmego`/`siudmym`. `tools/rebox.py` tiles
  worked; group them by the tile labels' positions in `_tiles.png`.
- **Polish cursive (Marianna Skoczylas 1842):** Akt 50 (Wieś Turowola), the same hand and priest
  as Andrzej 1842 (Jakub Dutkowski); lines ~54 px apart, falling ~20 px to the right.
  `tools/rebox.py` tiles worked, with a few edges set by pixel (`xN`). The scribe kept the boy's
  formula "rodzicami iego Chrzestnymi" for a girl. The godparents' surnames are hard: the capital
  of `Trzaskoski` has the shape of the `T` of `Turowoli`, but the middle reads like "-wal·-" with no
  long `ſ`; `Kurkowa` starts with the 1842 `K` (a `V` with a big loop on the left).
- **Russian cursive (Franciszka 1878):** Akt 70, Puchaczów, a small scan (918 px tall) like 1897/1901;
  lines ~53 px apart and level. `т` has two forms: `m`-like, and a tall stroke with a blob on top that
  looks like `f`/`ж` (`двадцати`, `пяти`, `Актъ`, `Гротъ`). `е` and `а` are hard to tell in `Тржес-`
  (the father's surname, split over two lines: `Тржес-коскій` = Trzaskowski). The descender of `у`
  from the line above runs through `пяти` in line 8. Words run together (`апоихъ`,
  `неграмотностинами`, `сего числа`). The automatic boxes and the `tools/rebox.py` slope fit failed on
  lines 9 and 12: those were set with `--ends` and pixel edges (`xA-xB`). The record is signed by
  Piotr Dutkowski as proboszcz (the 1847–1852 priest).
- **Polish cursive (Antoni Krzychowiec 1816):** Akt 21, Puchaczów, 9 June 1816, the hand of the
  1816 banns and 1817 (priest Tomasz Urbankiewicz); a two-page scan (1870 px wide, PNG saved as
  JPEG), only the right page is transcribed. Lines ~32 px apart and almost level; the automatic
  slope fit of `tools/rebox.py` was off, so pass `--ends`, and the default band sits ~10 px too
  high (boxes were shifted down afterwards with `tools/doclib.py`). `rz` looks like `n`
  (`Krzychowiec` reads "Knychowiec", `Trzydzieści` "Tnydzieści"); `Czerwca` starts with a big
  looped `C` and its `z` looks like `r`. The hour of birth is `w Pułnocy` (midnight). The trade
  `Konsztu Szewskiego` was settled by the long `ſ` that drops below the line, as in `Szesnastego`.
- **Russian cursive (Franciszka 1881):** Akt 142, Puchaczów (Nadrybie), signed "Ксендзъ Петръ
  Дутковскій" (Piotr Dutkowski, still parish priest); a regular, slanting hand with lines ~62 px
  apart, falling ~20–30 px to the right. Words run together a lot (`воспріемникамиего`,
  `поихъ`, `Актъсей`), so `tools/rebox.py` tiles were grouped by hand and a few edges set with `xN`.
  The scribe writes slashes for brackets around the new-style date (`двадцатого Декабря … года/
  первого Января … года`), `-ого` for `-аго` in most numerals, `въ деревни`, `четыри`, and
  `двохъ` (the vowel has no descender, so it is not `у`). The capital `Р` of `Ратки`/`Ратковъ` is a
  looped letter like a `Д`; the witness is `Хомы` (= Chomy, Jan Choma; Russian has no `ch`), first misread `Ломы`: this
  hand's `Х` has a loop on the left like `Л`; the godfather `Ско-ренъ` (Skoreń) is confirmed by the user. The
  scan is a PNG; it was saved as JPEG.
- **Polish cursive (Helena 1916):** Akt 8, Puchaczów, a clear, regular hand of the civil-registry
  clerk (Ks. Konstanty Harasim, administrator); lines ~46 px apart and level, so the `tools/rebox.py`
  tiles worked almost everywhere. The scribe writes `Puhaczów`/`Puhaczowie`; in line 1 the `h` has a
  knot and looks like `k`. `t` is tall with a loop and looks like `d` (`trzeciego`, `Konstantego`); `z`
  looks like `r`. Before `y` the `z` of `rz` is not written: `trydzieści`, `gospodary` (but
  `gospodarz`). Acts 4–7 and 9 on the same scan are in the same hand.
- **Polish cursive (Kajetan 1813):** Akt 33, Puchaczów, priest Tomasz Urbankiewicz (signs
  `Xiądz Tomasz Urbankiewicz`); a large, clear hand with lines ~60 px apart, rising ~25–45 px to
  the right on the lower half, so pass `--ends` (from `tools/find_lines.py` on the left and right
  thirds) to `tools/rebox.py` there. `rz` after `T` looks like `n` (`Trzynastego`, `Trzaskowski`);
  `Ł` has only a small tick for its bar (`Łukasz`); `ł` is a long bar through a tall loop
  (`Młynarskiego`). Words are joined (`ogodzinie`, `nadniu`, `wpułnocy`, `poprzeczytaniu`).
  The witness's village (`Stareywsi`?) and `Pędziesiątym` (no `i`?) are uncertain.
- **Polish cursive (Katarzyna 1821):** Akt 68, Puchaczów, a small scan (974 px wide) in the hand of
  Tomasz Urbankiewicz's scribe (as 1817/1822); lines ~31 px apart and level. `ć` looks like `e`
  (`nadać mu` reads like "nadaemu"). In `Ośmsetnego`/`Ośmnaście` a short stroke stands over the `m`:
  an acute or the dot of an `i` ("Osim-", as in 1818); the minims can't be counted at this size.
  The father's name is written `Walety`. `tools/rebox.py` tiles worked with `--ends y,y --up 20
  --down 9`; the tile lists printed for several lines in one run are easy to mix up.
- **Polish cursive (Marianna Kościuk 1921):** Akt 13, village Swory, a clear, calligraphic
  20th-century hand with lines ~70 px apart and almost level (falling ~7–15 px to the right);
  the margin (number, village, name) is on the right. `Sw` of `Sworach` starts with a long loop,
  `H` of `Hodun` has an extra small stroke at the start, `z` is like `r` (`trzydziestego`). The
  automatic boxes drifted on lines 1, 4, 7–10, 12, 15–17; they were reset with `tools/rebox.py`.
  The priest's signature (`Ks. A. Turek`?) is unread.
- **Polish cursive (Marianna Tuszewska 1824):** Akt 65, Puchaczów, signed "Xiądz Franciszek
  Brzozowski Administrator" (the priest of 1833); a fluent, slanted hand with lines ~52 px apart,
  rising ~20–45 px to the right, so pass `--ends` (from `tools/find_lines.py` on the left and right
  thirds) to `tools/rebox.py`. The scribe writes `osmsetnego` (no `i`), `Puhaczowie`, `Parafij`;
  `o` before `godzinie` is a filled dot. He repeats word starts (`ok. okazał`, `dzinie dzinie`).
  `Oyciec` looks like "Bycie". The inbox file was named "Antonina 1824", but the child is
  `Maryanna`; Antonina (1822) is her elder sister (same parents, same house nr 65). The first witness's
  surname (`Siudlekiego`) is uncertain.
- **Russian cursive (Andrzej Wrębiak 1913):** Akt 285 of the posad **Józefów** (Biłgoraj deanery, not
  Puchaczów), village Oseredek (`Осередекъ`); a large, regular hand, lines ~61 px apart and level, so the
  automatic boxes worked except at run-together words. The capital `Ю` of `Юзефовъ` looks like a big `І`
  joined to `о`, and `ф` is a tall loop with a descender (first read as "Уздровекъ"). The scribe underlines
  `ш` and overlines `т`, which helps count minims. Latin-script forms are in slashes (`/Antoni Wrębiak/`,
  `/Katarzyny z Wójtowiczów/`). The witnesses', godparents' and priest's surnames are uncertain.
- **Russian cursive (Franciszek 1912):** Akt 203, Puchaczów, a two-page scan (3500 px wide), only Akt 203
  (bottom right) is transcribed. A faint, fast hand with lines ~47 px apart; `т` is a tall `f`-like stroke
  (as in 1878), `д` is `g`-like, and words run together (`неграмотныеАдминистраторъ`), so the automatic
  boxes failed on most lines; all body lines were reset with `tools/rebox.py --set`, and the Polish
  annotation in the margin was boxed by pixel. `жительствующій` was first misread as "живущій": count the
  letters. A Polish margin note records the child's marriage to Helena Tuszewska (16 May 1937).
- **Puchaczów / Puhaczów:** the town was also spelled "Puhaczów" (the 1829
  record writes "Puhaczowie", "z Puhaczowa"). This is a period variant, not a
  scribal error: transcribe whichever form is written.
- These records follow a fixed formula: where the act was drawn up, the date and
  hour, who appeared (age, occupation, residence), the witnesses, the child's sex,
  place and date of birth, the mother (née…, age), the baptism and the priest,
  the name given, the godparents, and "read to the illiterate, signed only by us".
  Use the formula to *check* a reading, never to *replace* what is written.
  For example, the 1916 act omits the word "imię", and the transcription keeps
  that omission.

## Status

| id | language | status |
|----|----------|--------|
| Janina_Abramowicz_1916 | pl | checked word by word; boxes checked; mother's age "szesnaście" (looks like "szesnoście") |
| Antoni_Giej_1913 | ru | checked word by word; boxes checked; Polish translation done |
| Jozef_Tuszewski_1818 | pl | checked word by word; boxes checked; mother's maiden name "Osękiewiczow", priest Tomasz Urbankiewicz; numeral spelled "piędziesiąt" |
| Franciszek_Skorniewski_1829 | pl | checked word by word; boxes set by hand along each sloping line; record spells "Skorniowski"; father "Jędrzey" and witness "Kozłowski" corrected; godmother "Kydicewska" and "Grześkie-wicz" uncertain |
| Andrzej_Tuszewski_1842 | pl | checked word by word; boxes re-set with tools/rebox.py and checked in the word gallery; record spells "Tuszeski"; mother's maiden name "Kowalczyków" (K checked against "Kwietnia" in Akt 28); witness/godfather "Ukalski" (not "Wolski"); "pierwszey" written twice by the scribe |
| Jan_Tuszewski_1866 | pl | checked word by word; boxes checked; record spells "Tuszeski"; mother's maiden name "z Krzychowców" (= née Krzychowiec); priest's signature unread |
| Marianna_Zakaszewska_1852 | pl | checked word by word; boxes set along each sloping line with tools/rebox.py and checked in the word gallery; father spelled "Zakaszeski"; mother "z Tuszeskich"; witness "Dworak"; godparents "Grot" and "Brzoskoska" (first misread "Grut", "Broszewska"); witness "Mieśtal" uncertain; priest Piotr (not Jakub) Dutkowski |
| Franciszka_Krzychowiec_1844 | pl | checked word by word; boxes set along each sloping line and checked in the word gallery; same hand and priest as 1842; witness/godfather "Grzesiuk" (first misread "Gnewiek"); mother's maiden name "Niewęgło-skich"; witness "Cyranczyk" and godmother "Jazdżyczka" (first misread "Jędrzyczka") confirmed by the user |
| Antonina_Tuszewska_1822 | pl | checked word by word and reviewed by the user; boxes fine-tuned by the user in the viewer; top of the page torn (act number, act date, father's surname "Tu[…]" missing); father Maciej, mother Jadwiga "z Skorniowskich"; witnesses "Jasczuka" and "Trzaskowskiego" (first misread "Traszkowskiego") |
| Piotr_Skorniewski_1897 | ru | marriage record (Akt 1, Puchaczów), checked word by word; boxes set with tools/rebox.py and checked in the word gallery; Polish translation done; record spells "Скурневскій" / "Skurniowskim" (Latin form uncertain); bride Franciszka Trzaskowska, her mother "z Zakaszewskich"; "заключено" (for заключенъ) uncertain; priest Antoni Ostrowski; not yet reviewed by the user |
| Franciszek_Skorniewski_1901 | ru | death record (Akt 80, Puchaczów), checked word by word; boxes checked in the word gallery; Polish translation done; record spells "Скурневскій" / "Skórniewski"; wife "Маріянны" née Grabowska, parents "Андржей" and Franciszka née "Квасьневская"; declarants Piotr (27) and Łukasz (33) Skurniewski; priest Antoni Ostrowski; not yet reviewed by the user |
| Marianna_Radko_1839 | pl | checked word by word; boxes set along each sloping line and checked in the word gallery; Akt 36, Puchaczów; born in Nadrybie; father Stanisław Radko, mother Małgorzata "z Skoczylasów"; witness Tomasz "Ratki" (Ratka); witness/godfather "Jazdżyk" (confirmed by the user); godmother Maryanna "Dziurówna"; priest M. Wrześniewski (initial uncertain); "pietnastego" written without ogonek (confirmed); reviewed by the user |
| Pawel_Trzaskowski_1847 | pl | checked word by word; boxes set along each sloping line with tools/rebox.py and checked in the word gallery; Akt 90, Puchaczów; father Kajetan "Trzaskoski", mother Agnieszka "z Krzychowców"; witnesses Szymon "Majeskiego" and "Kaspra Żmurka" (first misread "Gmucha"); godparents "Jakob Tokarski" and Maryanna "Krzychowcowa"; priest Piotr Dutkowski; readings confirmed by the user |
| Marianna_Grabowska_1833 | pl | checked word by word; boxes set along each sloping line with tools/rebox.py and checked in the word gallery; Akt 5, Puchaczów; father Walenty Grabowski, weaver; mother Agnieszka "z Kłembukowskich" (first misread "Ytembukowskich"); witnesses Antoni "Kłembukowski" and Franciszek "Rudnicki" (still uncertain); godmother Elżbieta "Rucińska" (first misread "Recińska"); priest "X. F. Brzozowski", administrator; reviewed by the user |
| Walenty_Grabowski_1822 | pl | banns record (second banns, 3 Feb 1822, Puchaczów), checked word by word; boxes set along each sloping line with tools/rebox.py and checked in the word gallery; groom Walenty Grabowski, journeyman weaver, 21, parents Mikołaj and Katarzyna "z Żmurków"; bride Agnieszka "Kłembukowska" (both occurrences confirmed by the user; = "z Kłembukowskich" in 1833), 19, parents Łukasz and Jadwiga "z Rychterowiczów" (uncertain); priest Tomasz Urbankiewicz; top fragment of the previous banns (bride from Nadrybie) transcribed as `prev`; reviewed by the user |
| Franciszek_Skorniewski_1851 | pl | marriage record (Akt 16, 23 Feb 1851, Puchaczów), checked word by word; boxes set along each sloping line with tools/rebox.py and checked in the word gallery; groom Franciszek "Skórnieski", 22, widower since 19 July 1850, son of "Jędrzej" and Franciszka "z Kwaśnieskich"; bride "Maryanna Graboska", 18, daughter of Walenty and Agnieszka "z Kłębukowskich" (uncertain; "Kłembukowska" in 1822/1833); witnesses Ignacy "Krzychowiec" (63) and Mateusz "Dudzinski" (uncertain, 37); banns 9, 16 and 23 Feb; groom's own signature; priest Piotr Dutkowski; not yet reviewed by the user |
| Andrzej_Skorniewski_1816 | pl | banns record (second banns, 4 Feb 1816, Puchaczów, nr 8), checked word by word; boxes set along each line with tools/rebox.py and checked in the word gallery; groom Andrzej "Skorniowski", farmer, 24, parents Wojciech and "Marjanny" Skorniowski; bride Franciszka "Kwaśniowska" (letters "wa" corrected by the scribe), 17, parents Kasper and Tekla Kwaśniowski; "cztyry" written for cztery; "Sprawujący", "przybitą"; priest Tomasz Urbankiewicz; readings confirmed by the user |
| Agnieszka_Krzychowiec_1817 | pl | checked word by word; boxes set with tools/rebox.py and checked in the word gallery; Akt 72, 27 Dec 1817, Puchaczów; father Ignacy Krzychowiec, farmer and townsman, 32; mother Franciszka "z Ukalskich", 25; witnesses Szczepan Klimkiewicz ("Mieszczana") and Mikołaj "Lisowskiego" (uncertain); "oswiaczaiąc", "siudmego" as written; priest Tomasz Urbankiewicz; not yet reviewed by the user |
| Marianna_Skoczylas_1842 | pl | checked word by word; boxes set along each line with tools/rebox.py and checked in the word gallery; Akt 50, 3 July 1842, Puchaczów, born 1 July in Turowola; father Józef Skoczylas, farmer, 28; mother Maryanna "z Stępków" (uncertain); witnesses Franciszek "Marcinka" (40) and "Jakóba Lipca" (60); godparents Kajetan "Trzaskoski" and Agnieszka "Kurkowa" (both uncertain); "rodzicami iego" kept as written; priest Jakub Dutkowski; not yet reviewed by the user; **hidden from the site** (`hidden: true`, not relevant for the family tree) |
| Franciszka_Trzaskowska_1878 | ru | checked word by word; boxes set with tools/rebox.py and by pixel, checked in the word gallery; Polish translation done; Akt 70, 30 Jul (11 Aug) 1878, Puchaczów; father Paweł "Тржес-коскій" (= Trzaskowski, uncertain), 30; mother Marianna "урожденной Закашевской", 25; witnesses Stanisław "Палюха" (Paluch) and Stanisław "Мар-цишевскаго" (uncertain); baptised by vicar "Кириломъ Кораль-скимъ" (uncertain); godparents Andrzej "Гротъ" and Marianna "Дармохваловая"; priest Piotr Dutkowski; = the bride of Piotr 1897; not yet reviewed by the user |
| Antoni_Krzychowiec_1816 | pl | checked word by word; boxes set with tools/rebox.py and checked in the word gallery; Akt 21, 9 June 1816, Puchaczów, born 7 June at midnight in house nr 77; father Łukasz Krzychowiec, farmer, 35; mother Ewa "z Trzaskowskich", 26; witnesses Andrzej "Gorajewski", master shoemaker ("Maystra Konsztu Szewskiego"), 32, and Jan "Tuszewski", farmer, 37; "na dniu" written twice; first witness's name reads like "Andreja" (uncertain); priest Tomasz Urbankiewicz; not yet reviewed by the user |
| Franciszka_Borys_1881 | ru | checked word by word; boxes set with tools/rebox.py and checked in the word gallery; Polish translation done; Akt 142, 20 Dec 1881 (1 Jan 1882 n.s.), Puchaczów, born 18 (30) Dec 1881 in Nadrybie; father Tomasz "Борисъ" (Borys), 42; mother Marianna "урожденной Ратковъ" (z Ratków), 42; witnesses Adam "Ратки" (Ratka, 40) and Jan "Хомы" (Choma, 41; first misread "Ломы", corrected by the user); baptised by vicar Henryk Kowalski; godparents Józef "Скоренъ" (Skoreń, confirmed by the user) and Marianna "Борисова"; priest Piotr Dutkowski; not yet reviewed by the user |
| Helena_Tuszewska_1916 | pl | checked word by word; boxes set with tools/rebox.py and checked in the word gallery; Akt 8, 23 Jan 1916, Puchaczów (written "Puhaczów"), born 17 Jan; father Jan Tuszewski, farmer, 49; mother Franciszka "z Borysów", 30; witnesses Jan "Świdorowski" (49) and Franciszek Trzaskowski (34); godparents Jan Świdorowski and Anna "Harhol" (uncertain: "Hashol"?); "trydzieści", "gospodary" as written; priest Konstanty Harasim; not yet reviewed by the user |
| Kajetan_Trzaskowski_1813 | pl | checked word by word; boxes set along each line with tools/rebox.py and checked in the word gallery; Akt 33, 7 Aug 1813, Puchaczów, born 6 Aug at midnight in house no. 55; father Łukasz Trzaskowski, farmer, 45; mother Zuzanna "z Radomskich", 37; witnesses Szczepan Klimkiewicz, master miller (41), and Andrzej "Wroblewski", peasant (40), of "Stareywsi" (uncertain); house number "Pędziesiątym" and "oneyż" uncertain; priest Tomasz Urbankiewicz; not yet reviewed by the user |
| Katarzyna_Kowalczyk_1821 | pl | checked word by word; boxes set with tools/rebox.py and checked in the word gallery; Akt 68, 30 Oct 1821, Puchaczów, born 29 Oct; father "Walety" (= Walenty) Kowalczyk, farmer, 22; mother Maryanna "z Ukalskich", 18; witnesses Antoni Bartnicki (cooper, 24) and Franciszek Tuszewski (farmer, 40); "Ośmsetnego"/"Ośmnaście" (or "Osim-") uncertain; priest Tomasz Urbankiewicz; not yet reviewed by the user |
| Marianna_Kosciuk_1921 | pl | checked word by word; boxes set with tools/rebox.py and checked in the word gallery; Akt 13, 30 Jan 1921, Swory, born 22 Jan; father Paweł Kościuk, 27, farmer; mother Antonina "z Chwalczuków", 20; witnesses Franciszek Chwalczuk (26) and Prokop Kościuk (50); godparents Franciszek Chwalczuk and Anna "Hodun" (uncertain); child "Maryanna" (margin "Marjanna"); signature "Ks. A. Turek" uncertain; not yet reviewed by the user |
| Marianna_Tuszewska_1824 | pl | checked word by word; boxes set along each sloping line with tools/rebox.py and checked in the word gallery; Akt 65, 5 Dec 1824, Puchaczów, house nr 65; inbox file named "Antonina", but the child is "Maryanna" (sister of Antonina 1822); father Maciej Tuszewski, farmer, 30; mother Jadwiga "z Skorniowskich", "dziewiętnaście" (20 in 1822); witnesses Michał "Siudlekiego" (uncertain) and Franciszek "Mistala", townsmen; "Oyciec" uncertain; signature "Woyciech Kwaśniowski" from Akt 64 at the top; priest Franciszek Brzozowski; not yet reviewed by the user |
| Andrzej_Wrebiak_1913 | ru | checked word by word; boxes checked in the word gallery (line 8 reset with tools/rebox.py); Polish translation done; Akt 285, 17 (30) Nov 1913, posad Józefów (Biłgoraj deanery), born 11 (24) Nov in Oseredek; father Antoni Wrębiak ("Врембякъ"), 42, peasant; mother Katarzyna "z Wójtowiczów", 28; witnesses Antoni "Кржи-шка" and Kazimierz "Макосона" (both uncertain); baptised by vicar Stanisław "Болтурскимъ" (uncertain); godparents Antoni "Кржишиховъ" and Marianna "Болтрукъ" (both uncertain); dean's signature unread; not yet reviewed by the user |
| Franciszek_Skorniewski_1912 | ru | checked word by word; boxes set with tools/rebox.py and by pixel, checked in the word gallery; Polish translation done; Akt 203, 13 (26) Dec 1912, Puchaczów, born 15 (28) Nov 1912; father Piotr Skurniewski, 35; mother Franciszka "урожденной Тржасковской", 35 (= the couple of 1897); witnesses Stanisław Trzaskowski (35) and Kasper "Маихра" (Majcher?, 30); godparents Bolesław Skurniewski and Kazimiera "Ма-звска" (uncertain); late registration "по причинѣ неявки отца"; signed by the father and priest Józef "Васькевичъ" (uncertain); margin note: married Helena Tuszewska 16 May 1937; not yet reviewed by the user |
