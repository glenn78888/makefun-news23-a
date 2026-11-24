# The Daily Globe — one day of world news in one image

**Final entry (v2).** One image that sums up the world's news of Monday
23 November 2026, written to `/output/entry.png` by `main.ts`, for the
[make.fun](https://make.fun) competition `news-image-20261123`.

| | |
|---|---|
| Image | `entry.png`, 1024 × 1024, PNG, ~157 KB (limit 1 MiB) |
| Layout | `news.html` (template) + `data/day.json` (all content) + `tools/render.mjs` |
| Illustrations | MiniMax `image-01` flat icon sheets in `assets/`, cropped in code |
| Map | drawn in code by `tools/map.mjs` — hand-written outlines, equirectangular projection |
| Entrypoint | `main.ts` (Node 22, standard library only, offline, deterministic) |

The page carries **35 stories across 7 regions** in one dense front-page
infographic: three headline cards and twelve small cards, a UTC timeline, a
numbers band, a region count strip, a world map with a numbered pin per story,
a two-column list of the remaining briefs, and a "date check" panel that names
the events that were deliberately left out because they belong to another date.

## How it is built

```bash
node tools/gen-images.mjs      # draws the flat icon sheets into assets/ (needs MINIMAX_API_KEY)
node tools/render.mjs          # renders news.html from data/day.json -> entry.png
node tools/zoom.mjs 0 330 1024 200 2 out/zoom.png   # magnified crop, for checking the small print
node main.ts                   # copies entry.png to $MAKEFUN_OUTPUT_DIR (default /output)
```

`tools/render.mjs` renders the page in Chrome, then **measures it**: every
card's kicker line, headline, fact and source must each sit wholly inside the
card and must not overlap one another, the kicker line must not be truncated,
the headline and the fact must run to no more than two lines, and the page must
not be taller than 1024 px. If any of that fails, the script reports it and
writes **no image**. `tools/png.mjs` holds a small PNG reader and writer: the
screenshot is re-encoded as an indexed-colour PNG with median-cut
quantisation, so the file is deterministic and stays well under 1 MiB.

## The regions and their counts

| Region | Stories | Region | Stories |
|---|---|---|---|
| EUROPE | 5 | OCEANIA | 3 |
| MIDDLE EAST | 4 | WORLD | 4 |
| ASIA | 7 | | |
| AFRICA | 4 | | |
| AMERICAS | 8 | | |

Fields covered: diplomacy and politics, armed conflict, economy and markets,
technology and AI, cyber security, disasters and humanitarian aid, climate,
sport, culture, health and law.

## The stories

Every item happened, or was first reported, on **23 November 2026**; the date of
every source is given. `CONFIRMED` = two or more independent outlets,
`OFFICIAL` = an official record, `REPORTED` = one outlet, `CLAIM` = one side's
account, written as a claim.

### Headlines (cards 1–3)

1. **Nvidia reinstates Jensen Huang as CEO; the shares surge 33%** — the board
   put Huang back in the chair on Monday; the shares jumped about 33%, adding
   roughly $1 trillion. — *CNBC, CNN, NYT, ABC News, Reuters, 23 Nov* —
   CONFIRMED
   <br>https://www.cnbc.com/2026/11/23/nvidia-jensen-huang-ceo.html
2. **Iran vows to use "all available tools" against the US blockade** — Trump
   said US forces could sink vessels breaching the blockade; seven tankers have
   been hit since 16 November. — *Reuters, Gulf News, 23 Nov* — CONFIRMED
   <br>https://www.reuters.com/world/middle-east/iran-says-it-will-use-all-available-tools-confront-us-naval-blockade-2026-11-23/
3. **Ukraine hits two Russian oil refineries with a large drone attack** — fires
   broke out at the Perm and Novoshakhtinsk refineries; in Perm one person was
   killed and two injured. — *Kyiv Independent, Moscow Times, Reuters, 23 Nov* —
   CONFIRMED
   <br>https://www.themoscowtimes.com/2026/11/23/ukrainian-drones-kill-1-strike-oil-refinery-in-perm-region-a94347

### Cards 4–15

4. **China asks Bern for action on Taiwan and the EU rift** — Wang Yi told
   Ignazio Cassis to help resolve the China–EU rift. — *Reuters, SBS, Zaobao,
   23 Nov* — CONFIRMED
   <br>https://www.reuters.com/world/china/china-calls-switzerland-help-resolve-eu-trade-rift-oppose-taiwan-independence-2026-11-23/
5. **India pledges $1.62bn to rebuild flood-hit Nepal** — the August floods
   killed 1,500 people and cost $4.7bn. — *AP, Reuters, 23 Nov* — CONFIRMED
   <br>https://abcnews.com/International/wireStory/india-announces-16-billion-aid-package-nepals-flood-138369908
6. **Samsung Securities breach hits 8,241 clients** — names and account numbers
   leaked; trading systems were not hit. — *Yonhap, KBS, Korea JoongAng Daily,
   23 Nov* — CONFIRMED
   <br>https://en.yna.co.kr/view/AEN20261123002951320
7. **Best day since 2025: S&P 500 +4.73%** — the rally followed the week's AI
   rout; Nvidia added $1tn. — *CNBC, Reuters, NBC News, 23 Nov* — CONFIRMED
   <br>https://www.nbcnews.com/business/markets/stocks-rebound-ai-tech-selloff-nvidia-rcna610833
8. **Spain's top court grants amnesty to Puigdemont** — the 2023 amnesty law
   closed the 2017 independence case. — *CNN, Reuters, El Constitucional,
   23 Nov* — CONFIRMED
   <br>https://www.cnn.com/2026/11/23/europe/spanish-court-carles-puigdemont-exile-intl
9. **Russian attack on Dymer kills 11, officials say** — it came as Ukraine
   mounted a huge drone attack on Russia. — *Reuters, 23 Nov* — CONFIRMED
   <br>https://www.reuters.com/world/russian-attack-ukraines-dymer-kyiv-region-kills-11-official-says-2026-11-23/
10. **Car bomb in Villavicencio injures at least 21** — the blast in the oil city
    of Meta hurt at least 21 people. — *Anadolu, 23 Nov* — REPORTED
    <br>https://en.wikipedia.org/wiki/Portal:Current_events/2026_November_23
11. **Drone attack on a police station injures three** — 60 homes were damaged
    in the attack on the police station. — *Colombia Reports, 23 Nov* — REPORTED
    <br>https://en.wikipedia.org/wiki/Portal:Current_events/2026_November_23
12. **Libya files a UN complaint over the Benghazi attacks** — Benghazi asked
    the UN to probe drones that hit two ships. — *Anadolu, Reuters, DW, 23 Nov* —
    CONFIRMED
    <br>https://www.aa.com.tr/en/middle-east/libya-s-eastern-based-government-files-un-complaint-over-benghazi-ship-attacks/4133880
13. **Fiji urges Pacific unity as El Niño lifts cyclone risk** — leaders were told
    to prepare for an active cyclone season. — *Pacific Islands News Association,
    23 Nov* — REPORTED
    <br>https://pina.com.fj/2026/11/23/nawadra-urges-pacific-unity-as-el-nino-raises-threat-of-active-cyclone-season/
14. **RSF raid on the village of Abu Qalb** — an aid group said homes were
    looted in West Kordofan. — *Anadolu, 23 Nov* — REPORTED
    <br>https://aa.com.tr/en/world/morning-briefing-nov-23-2026/4133974
15. **UN and Barbados open an AI safety summit** — only six low-income countries
    have national cyber teams. — *UN, UN News, 23 Nov* — OFFICIAL
    <br>https://news.un.org/en/story/2026/11/1168854

### Briefs (16–35)

16. **Tajikistan begins withdrawing from the ICC** — the notification to the UN
    was filed on the day President Putin visited, the fourth exit after US
    pressure. — *Reuters, Le Monde, ICC, 23 Nov* — CONFIRMED
17. **PKK withdraws from 14 more bases in northern Iraq** — the group handed
    over the sites under a step-by-step disarmament process agreed with Baghdad.
    — *AFP via France 24, 23 Nov* — CONFIRMED
18. **Britain sanctions five Myanmar military leaders** — foreign secretary Ed
    Miliband announced the sanctions, which target the junta's commanders. —
    *BBC, Daily Sun, 23 Nov* — CONFIRMED
19. **Clashes leave at least 30 injured** — eight were seriously hurt and 12
    shops were vandalised, police said. — *Daily Star, Business Standard,
    23 Nov* — CONFIRMED
20. **Truck loaded with stones overturns, killing seven** — the truck fell onto
    a minitruck on a Punjab road, killing seven and injuring two. — *Xinhua,
    23 Nov* — REPORTED
21. **Court suspends the law making the royal oath optional** — Quebec's
    superior court suspended the 2022 law for provincial legislators pending a
    ruling. — *AFP via France 24, 23 Nov* — CONFIRMED
22. **Brazil's central bank chief warns on spending and inflation** — Gabriel
    Galípolo said growth in public spending and a rising minimum wage add to
    price pressure. — *Reuters, 23 Nov* — CONFIRMED
23. **Malaria emergency in the earthquake-hit Chocó** — children face a second
    emergency as floodwater and ruined homes spread the disease. — *Save the
    Children, 23 Nov* — REPORTED
24. **US ports report a surge of cyberattack attempts** — the port that handles
    2.3 million barrels of crude a day now faces hundreds or thousands of
    attempts daily. — *Anadolu, 23 Nov* — REPORTED
25. **Four nations named joint hosts of the 2031 Women's World Cup** — FIFA
    confirmed Costa Rica, Jamaica, Mexico and the United States will stage the
    tournament. — *AFP, 23 Nov* — CONFIRMED
26. **Singer sentenced to 74 lashes for singing without a hijab** — Iranian
    authorities handed Parastoo Ahmadi the sentence over a concert performance.
    — *BBC, 23 Nov* — REPORTED
27. **Hamas-linked factions fear a renewed ground offensive** — factions say
    contacts with mediators have intensified as fighting nears the Yellow Line.
    — *Israel Hayom, 23 Nov* — CLAIM
28. **450 German schools get bomb threats** — Danish schools were targeted too;
    police said the messages held no concrete danger. — *Reuters, DW, The
    Independent, 23 Nov* — CONFIRMED
29. **Simeone's 345th La Liga win passes Aragones** — Atlético beat Getafe 3-0
    and moved past the club legend in the record books. — *Reuters via Dubai Eye,
    Observer, 23 Nov* — CONFIRMED
30. **Kenya and DR Congo restore full diplomatic relations** — presidents Ruto
    and Tshisekedi agreed ambassadors, a joint commission and wider trade ties. —
    *AllAfrica, 23 Nov* — REPORTED
31. **Nigeria urges an end to penalties for attempted suicide** — President
    Tinubu asked parliament to fund treatment instead; about 7,000 people die
    each year. — *AllAfrica, 23 Nov* — REPORTED
32. **Magnitude 6.5 earthquake in the Vanuatu region** — the shock was recorded
    at 02:40 UTC, 598 km below the surface. — *USGS, 23 Nov* — OFFICIAL
33. **Fiji edges Italy for a first Nations Championship win** — the island side
    took the game in the new tournament for national sides. — *Pacific Islands
    News Association, 23 Nov* — REPORTED
34. **Asia tumbles, Wall Street rallies** — the KOSPI fell 3.31% to 4,708.54, its
    lowest since 13 January, while Wall Street closed 4.73% higher. — *UPI,
    CNBC, Reuters, 23 Nov* — CONFIRMED
35. **Tropical Depression Xavier forms** — the first advisory was issued at
    00:00 UTC on Monday, with winds near 30 knots. — *JTWC advisory via
    calamity.live, 23 Nov* — OFFICIAL

Items marked as single-sourced (REPORTED) are cited to the page that carries
them: Wikipedia's current-events portal for 23 November 2026 lists each with its
own citation.

## Deliberately excluded, and why

Every item on the page happened, or was first reported, on 23 November 2026
(UTC). These real stories of the surrounding days are **not** on the image:

* COP31 climate summit closed with no agreement — **22 Nov**
* Democrats clinch at least 258 US House seats — **22 Nov**
* Drone strikes killed four in Greater Khartoum — **22 Nov**
* Marc Márquez equals Agostini with an eighth MotoGP title — **22 Nov**
* Carlos Alcaraz wins his first ATP Finals title — **22 Nov**
* US executive order on disclosure to Congress — **22 Nov**
* China sets 2030 targets for elderly care and childcare — **22 Nov**
* Paolo Bulgari, jeweller to Princess Diana, dies — **21 Nov**
* Takaichi criticises export curbs during a brief China visit — **19 Nov**
* Israel's ground operation across Gaza's Yellow Line — **18 Nov**

Two space stories that a launch list had given for the day were **dropped**
rather than carried without a source: the Starship flight of Starlink Group 30-1
(the only records of it were Wikipedia's launch list and a schedule entry; no
outlet reported the flight on the day) and India's SSLV ride-share carrying
AayulSAT-1A (that launch has since slipped to 30–31 December 2026, so 23
November was only a planned date). The page therefore carries 35 stories.

## Layout spec

The page is one 1024 × 1024 sheet with a 20 px side margin and 12/10 px top
and bottom padding. Everything is laid out in a single flex column of fixed
heights, so the total is exactly 1024 px; `tools/render.mjs` measures the
rendered page and refuses to write an image if anything does not fit.

| Band | Height | What it holds |
|---|---|---|
| Top strip | 18 px | left: "THE WORLD IN ONE DAY"; right: "N STORIES · M REGIONS · ALL FROM MONDAY 23 NOVEMBER 2026 (UTC)" |
| Date | 67 px | "Monday 23 November 2026", 57 px Georgia bold, centred |
| Subtitle | 22 px | the three top headlines, each in its region colour, on one line |
| The day in UTC | 112 px | a 0–24 h rule with seven pins; each pin shows a UTC time, a short event and its source. Pins alternate above and below the rule, and the first and last are aligned to the page edge instead of centred |
| The day in numbers | 76 px | six boxes, each with a 25 px figure and a one-line explanation, topped with its region colour |
| Region strip | 25 px | one chip per region, in the region colour, with the story count |
| Cards | 427 px | three headline cards (166 px) and twelve small cards (120 px), six per row |
| Bottom row | 160 px | left: the world map (316 × 140); right: the briefs, two columns of ten |
| Date check | 74 px | one line of assurance, then the excluded events with their real dates |
| Legend | 24 px | what the four status badges mean, the illustration credit and the main sources |

(The heights include the margins between the bands; they add up to the 1024 px
frame, of which 12 px is the top padding and 9 px the bottom one.)

**Colours** — paper `#f3eddf`, panels `#fbf8f1`, ink `#16130f`, muted `#61584b`,
rules `#c8bda6`, and one colour per region: Europe `#1c6e8c`, Middle East
`#b5372a`, Asia `#b07d1a`, Africa `#6b3f8f`, Americas `#1f7a44`, Oceania
`#c2600f`, World `#16130f`. The same colour is used for a card's top rule, its
kicker, its figure and its map pin, so a story can be traced across the page.

**A card** — a coloured top rule; an illustration band 66 px tall on the
headline cards and 44 px on the small ones, holding a framed crop of a
generated icon sheet (76 × 58 px and 50 × 38 px), the place label and a big
figure beside it, and the status badge in the top right corner; a kicker line
"number · PLACE · FIELD"; a bold headline of at most two lines; a fact of at
most two lines; and the sources in small type at the bottom. Nothing in the
card may shrink: the children of the card body are set to `flex: none`, so a
long headline pushes the text down instead of squashing the kicker line.

**Type** — Georgia for headlines, facts and the date, Helvetica for labels,
kickers, figures and sources. Headline sizes: 15.5 px on the big cards, 10.6 px
on the small ones; facts 10 px and 7.6 px; labels 6.4 px; the big figure 22 px
and 13 px.

**The map** — `tools/map.mjs` holds hand-written coarse outlines for the
continents in longitude and latitude and projects them with a plain
equirectangular projection (longitude −180…180 across the width, latitude
80…−60 down the height). Every story has a latitude and a longitude in the data
file and gets a numbered pin in its region colour.

### The data file

`data/day.json` holds everything the page says; `news.html` only holds the
template and the CSS, and `tools/render.mjs` fills it in.

| Field | Meaning |
|---|---|
| `meta` | kicker, date, date strip, legend note, source note |
| `regions` | id, name and colour of each region; the counts are computed from the stories |
| `subtitle` | the three lines under the date, each with a region colour |
| `timeline` | one entry per pin: `time` (UTC, HH:MM), `label`, `note` (source), `region` |
| `numbers` | one entry per number box: `value`, `label`, `region` |
| `cards` | the fifteen card stories: `n`, `big`, `region`, `place`, `field`, `headline`, `fact`, `figure`, `source`, `url`, `status`, `icon` (sheet and cell), `lat`, `lon` |
| `briefs` | the twenty list entries, with the same fields minus the illustration |
| `excluded` | the events left off the page, each with the date it really belongs to |
| `statuses` | the four badges and what each one means |

Adding a story means adding one object to `cards` or `briefs`; nothing else in
the page has to change. Shortening a headline is also how a card is kept to two
lines — the renderer refuses the page if it is not.

## Illustrations

Three sheets were generated with MiniMax `image-01`: two grids of flat vector
scenes and one with a data centre, a bar chart, a refinery and a locked
cabinet. Each cell is cropped by the renderer at fixed coordinates and used as
a card's illustration. The prompts ask for flat geometric shapes, a limited
palette, no gradients and no lettering; no cell that carried text was used, and
a card whose cell is unusable falls back to a glyph drawn in code. The scenes
show places and objects only: no real people, no recognisable faces, no news
photographs, no logos. Every word and every map pin on the page is drawn by the
page.

## License

MIT — see [LICENSE](LICENSE).
