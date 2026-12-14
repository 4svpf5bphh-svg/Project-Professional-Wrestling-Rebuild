# MPR10 Actionable Portrait Replacement List

Owner supplies all replacement assets. No automated scraping, image generation, or unapproved substitution has been performed.

## Summary Coverage
- **Total canonical deduplicated identities audited**: **786** (643 active/market Genesis talent + 143 Legend identities)
- **Active/market Genesis talent (643)**: **344** mapped to Wikimedia Commons (`src/ui/wrestler-portrait.ts`), **299** missing (initials fallback).
  - Note: Wikimedia Commons remote images (`344`) could not be fetched/visually inspected in the offline remote sandbox; metadata/licence integrity is verified by `.github/workflows/portrait-audit.yml`.
- **Local Legend portraits on disk (143)**: **143/143** present (`480x624` WebP), **0** broken/corrupt files, **143/143** visually inspected via `contact-sheets/legends-local-sheet-01..04.jpg`.
  - **6** P1 poor crop / baked checkerboard assets requiring replacement.
  - **12** P2 minor crop / unmasked white-box background assets recommended for cleanup.
  - **125** clean, approved local Legend portraits retained untouched.

## Priority 1A — Local Legend Portraits with Severe Crop or Checkerboard Defects (6)
| Name | Stable ID | Status | Current Path | Dims | Reason | Proposed Filename |
|---|---|---|---|---|---|---|
| Dusty Rhodes | `legend:dusty-rhodes:0` | LEGEND_VAULT (LEGEND) | `/assets/legends/dusty-rhodes-0-portrait.webp` | 480x624 | Visual inspection (sheet 1): eyes and top half of head cropped off | `dusty-rhodes-0-portrait.webp` |
| Chyna | `legend:chyna:0` | LEGEND_VAULT (ICON) | `/assets/legends/chyna-0-portrait.webp` | 480x624 | Visual inspection (sheet 1): two-person candid shot with Chyna in side profile on right edge | `chyna-0-portrait.webp` |
| Vader | `legend:vader:0` | LEGEND_VAULT (ICON) | `/assets/legends/vader-0-portrait.webp` | 480x624 | Visual inspection (sheet 2): head completely cropped out; only chest/torso visible | `vader-0-portrait.webp` |
| Doink the Clown | `legend:doink-the-clown:0` | LEGEND_VAULT (CULT) | `/assets/legends/doink-the-clown-portrait.webp` | 480x624 | Visual inspection (sheet 2): baked-in PNG transparency checkerboard background | `doink-the-clown-0-portrait.webp` |
| Brian Pillman | `legend:brian-pillman:0` | LEGEND_VAULT (LEGEND) | `/assets/legends/brian-pillman-portrait.webp` | 480x624 | Visual inspection (sheet 2): baked-in PNG transparency checkerboard background | `brian-pillman-0-portrait.webp` |
| Kane | `legend:kane:0` | LEGEND_VAULT (ICON) | `/assets/legends/kane-portrait.webp` | 480x624 | Visual inspection (sheet 3): baked-in PNG transparency checkerboard background | `kane-0-portrait.webp` |

## Priority 1B — Missing Portraits for Major-Promotion Active Talent (139)
Active roster talent in WWE, AEW, NJPW, TNA, ROH, CMLL, AAA, STARDOM, NOAH, or MLW currently resolving to initials fallback:

| Name | Stable ID | Division | Promotion(s) | Current | Proposed Filename |
|---|---|---|---|---|---|
| Matthew Jackson | `genesis:matthew-jackson` | MEN | AEW | `FALLBACK_INITIALS` | `matthew-jackson-portrait.webp` |
| Nicholas Jackson | `genesis:nicholas-jackson` | MEN | AEW | `FALLBACK_INITIALS` | `nicholas-jackson-portrait.webp` |
| Averno | `genesis:averno` | MEN | CMLL | `FALLBACK_INITIALS` | `averno-portrait.webp` |
| Flammer | `genesis:flammer` | WOMEN | CMLL | `FALLBACK_INITIALS` | `flammer-portrait.webp` |
| Gran Guerrero | `genesis:gran-guerrero` | MEN | CMLL | `FALLBACK_INITIALS` | `gran-guerrero-portrait.webp` |
| La Catalina | `genesis:la-catalina` | WOMEN | CMLL | `FALLBACK_INITIALS` | `la-catalina-portrait.webp` |
| Neón | `genesis:neon` | MEN | CMLL | `FALLBACK_INITIALS` | `neon-portrait.webp` |
| Olympia | `genesis:olympia` | WOMEN | CMLL | `FALLBACK_INITIALS` | `olympia-portrait.webp` |
| Soberano Jr. | `genesis:soberano-jr` | MEN | CMLL | `FALLBACK_INITIALS` | `soberano-jr-portrait.webp` |
| Stuka Jr. | `genesis:stuka-jr` | MEN | CMLL | `FALLBACK_INITIALS` | `stuka-jr-portrait.webp` |
| Templario | `genesis:templario` | MEN | CMLL | `FALLBACK_INITIALS` | `templario-portrait.webp` |
| Volador Jr. | `genesis:volador-jr` | MEN | CMLL | `FALLBACK_INITIALS` | `volador-jr-portrait.webp` |
| Zeuxis | `genesis:zeuxis` | WOMEN | CMLL | `FALLBACK_INITIALS` | `zeuxis-portrait.webp` |
| Aaron Wolf | `genesis:aaron-wolf` | MEN | NJPW | `FALLBACK_INITIALS` | `aaron-wolf-portrait.webp` |
| Boltin Oleg | `genesis:boltin-oleg` | MEN | NJPW | `FALLBACK_INITIALS` | `boltin-oleg-portrait.webp` |
| Callum Newman | `genesis:callum-newman` | MEN | NJPW | `FALLBACK_INITIALS` | `callum-newman-portrait.webp` |
| Clark Connors | `genesis:clark-connors` | MEN | NJPW | `FALLBACK_INITIALS` | `clark-connors-portrait.webp` |
| DOUKI | `genesis:douki` | MEN | NJPW | `FALLBACK_INITIALS` | `douki-portrait.webp` |
| Daiki Nagai | `genesis:daiki-nagai` | MEN | NJPW | `FALLBACK_INITIALS` | `daiki-nagai-portrait.webp` |
| David Finlay | `genesis:david-finlay` | MEN | NJPW | `FALLBACK_INITIALS` | `david-finlay-portrait.webp` |
| Drilla Moloney | `genesis:drilla-moloney` | MEN | NJPW | `FALLBACK_INITIALS` | `drilla-moloney-portrait.webp` |
| El Desperado | `genesis:el-desperado` | MEN | NJPW | `FALLBACK_INITIALS` | `el-desperado-portrait.webp` |
| Francesco Akira | `genesis:francesco-akira` | MEN | NJPW | `FALLBACK_INITIALS` | `francesco-akira-portrait.webp` |
| Gabe Kidd | `genesis:gabe-kidd` | MEN | NJPW | `FALLBACK_INITIALS` | `gabe-kidd-portrait.webp` |
| Gedo | `genesis:gedo` | MEN | NJPW | `FALLBACK_INITIALS` | `gedo-portrait.webp` |
| HENARE | `genesis:henare` | MEN | NJPW | `FALLBACK_INITIALS` | `henare-portrait.webp` |
| Hartley Jackson | `genesis:hartley-jackson` | MEN | NJPW | `FALLBACK_INITIALS` | `hartley-jackson-portrait.webp` |
| Jado | `genesis:jado` | MEN | NJPW | `FALLBACK_INITIALS` | `jado-portrait.webp` |
| Jake Lee | `genesis:jake-lee` | MEN | NJPW | `FALLBACK_INITIALS` | `jake-lee-portrait.webp` |
| Katsuya Murashima | `genesis:katsuya-murashima` | MEN | NJPW | `FALLBACK_INITIALS` | `katsuya-murashima-portrait.webp` |
| Kosei Fujita | `genesis:kosei-fujita` | MEN | NJPW | `FALLBACK_INITIALS` | `kosei-fujita-portrait.webp` |
| Masatora Yasuda | `genesis:masatora-yasuda` | MEN | NJPW | `FALLBACK_INITIALS` | `masatora-yasuda-portrait.webp` |
| Mikey Nicholls | `genesis:mikey-nicholls` | MEN | NJPW | `FALLBACK_INITIALS` | `mikey-nicholls-portrait.webp` |
| OSKAR | `genesis:oskar` | MEN | NJPW | `FALLBACK_INITIALS` | `oskar-portrait.webp` |
| Ren Narita | `genesis:ren-narita` | MEN | NJPW | `FALLBACK_INITIALS` | `ren-narita-portrait.webp` |
| Robbie Eagles | `genesis:robbie-eagles` | MEN | NJPW | `FALLBACK_INITIALS` | `robbie-eagles-portrait.webp` |
| Robbie X | `genesis:robbie-x` | MEN | NJPW | `FALLBACK_INITIALS` | `robbie-x-portrait.webp` |
| Ryohei Oiwa | `genesis:ryohei-oiwa` | MEN | NJPW | `FALLBACK_INITIALS` | `ryohei-oiwa-portrait.webp` |
| SANADA | `genesis:sanada` | MEN | NJPW | `FALLBACK_INITIALS` | `sanada-portrait.webp` |
| SHO | `genesis:sho` | MEN | NJPW | `FALLBACK_INITIALS` | `sho-portrait.webp` |
| Shingo Takagi | `genesis:shingo-takagi` | MEN | NJPW | `FALLBACK_INITIALS` | `shingo-takagi-portrait.webp` |
| Shoma Kato | `genesis:shoma-kato` | MEN | NJPW | `FALLBACK_INITIALS` | `shoma-kato-portrait.webp` |
| Shota Umino | `genesis:shota-umino` | MEN | NJPW | `FALLBACK_INITIALS` | `shota-umino-portrait.webp` |
| Taichi | `genesis:taichi` | MEN | NJPW | `FALLBACK_INITIALS` | `taichi-portrait.webp` |
| Taisei Nakahara | `genesis:taisei-nakahara` | MEN | NJPW | `FALLBACK_INITIALS` | `taisei-nakahara-portrait.webp` |
| Tatsuya Matsumoto | `genesis:tatsuya-matsumoto` | MEN | NJPW | `FALLBACK_INITIALS` | `tatsuya-matsumoto-portrait.webp` |
| Toru Yano | `genesis:toru-yano` | MEN | NJPW | `FALLBACK_INITIALS` | `toru-yano-portrait.webp` |
| YOH | `genesis:yoh` | MEN | NJPW | `FALLBACK_INITIALS` | `yoh-portrait.webp` |
| Yoshinobu Kanemaru | `genesis:yoshinobu-kanemaru` | MEN | NJPW | `FALLBACK_INITIALS` | `yoshinobu-kanemaru-portrait.webp` |
| Yota Tsuji | `genesis:yota-tsuji` | MEN | NJPW | `FALLBACK_INITIALS` | `yota-tsuji-portrait.webp` |
| Yujiro Takahashi | `genesis:yujiro-takahashi` | MEN | NJPW | `FALLBACK_INITIALS` | `yujiro-takahashi-portrait.webp` |
| Yushin Hatazawa | `genesis:yushin-hatazawa` | MEN | NJPW | `FALLBACK_INITIALS` | `yushin-hatazawa-portrait.webp` |
| Yuto-Ice | `genesis:yuto-ice` | MEN | NJPW | `FALLBACK_INITIALS` | `yuto-ice-portrait.webp` |
| Yuya Uemura | `genesis:yuya-uemura` | MEN | NJPW | `FALLBACK_INITIALS` | `yuya-uemura-portrait.webp` |
| Zane Jay | `genesis:zane-jay` | MEN | NJPW | `FALLBACK_INITIALS` | `zane-jay-portrait.webp` |
| Diamante | `genesis:diamante` | WOMEN | ROH | `FALLBACK_INITIALS` | `diamante-portrait.webp` |
| Steph De Lander | `genesis:steph-de-lander` | WOMEN | ROH | `FALLBACK_INITIALS` | `steph-de-lander-portrait.webp` |
| The Beast Mortos | `genesis:the-beast-mortos` | MEN | ROH | `FALLBACK_INITIALS` | `the-beast-mortos-portrait.webp` |
| Ami Sohrei | `genesis:ami-sohrei` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `ami-sohrei-portrait.webp` |
| Anne Kanaya | `genesis:anne-kanaya` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `anne-kanaya-portrait.webp` |
| Aya Sakura | `genesis:aya-sakura` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `aya-sakura-portrait.webp` |
| Azusa Inaba | `genesis:azusa-inaba` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `azusa-inaba-portrait.webp` |
| Bozilla | `genesis:bozilla` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `bozilla-portrait.webp` |
| Ema Maishima | `genesis:ema-maishima` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `ema-maishima-portrait.webp` |
| Fukigen Death | `genesis:fukigen-death` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `fukigen-death-portrait.webp` |
| Fuwa-chan | `genesis:fuwa-chan` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `fuwa-chan-portrait.webp` |
| Hanan | `genesis:hanan` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `hanan-portrait.webp` |
| Hazuki | `genesis:hazuki` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `hazuki-portrait.webp` |
| Hina | `genesis:hina` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `hina-portrait.webp` |
| Itsuki Aoki | `genesis:itsuki-aoki` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `itsuki-aoki-portrait.webp` |
| Kikyo Furusawa | `genesis:kikyo-furusawa` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `kikyo-furusawa-portrait.webp` |
| Kiyoka Kotatsu | `genesis:kiyoka-kotatsu` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `kiyoka-kotatsu-portrait.webp` |
| Koguma | `genesis:koguma` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `koguma-portrait.webp` |
| Lady C | `genesis:lady-c` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `lady-c-portrait.webp` |
| Matoi Hamabe | `genesis:matoi-hamabe` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `matoi-hamabe-portrait.webp` |
| Miyu Amasaki | `genesis:miyu-amasaki` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `miyu-amasaki-portrait.webp` |
| Natsupoi | `genesis:natsupoi` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `natsupoi-portrait.webp` |
| Ranna Yagami | `genesis:ranna-yagami` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `ranna-yagami-portrait.webp` |
| Rian | `genesis:rian` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `rian-portrait.webp` |
| Rina | `genesis:rina` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `rina-portrait.webp` |
| Ruaka | `genesis:ruaka` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `ruaka-portrait.webp` |
| Saya Kamitani | `genesis:saya-kamitani` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `saya-kamitani-portrait.webp` |
| Sayaka Kurei | `genesis:sayaka-kurei` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `sayaka-kurei-portrait.webp` |
| Starlight Kid | `genesis:starlight-kid` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `starlight-kid-portrait.webp` |
| Tetsu Akira | `genesis:tetsu-akira` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `tetsu-akira-portrait.webp` |
| Tomoka Inaba | `genesis:tomoka-inaba` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `tomoka-inaba-portrait.webp` |
| Utami Hayashishita | `genesis:utami-hayashishita` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `utami-hayashishita-portrait.webp` |
| Waka Tsukiyama | `genesis:waka-tsukiyama` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `waka-tsukiyama-portrait.webp` |
| Yuna Mizumori | `genesis:yuna-mizumori` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `yuna-mizumori-portrait.webp` |
| Yuria Hime | `genesis:yuria-hime` | WOMEN | STARDOM | `FALLBACK_INITIALS` | `yuria-hime-portrait.webp` |
| AJ Francis | `genesis:aj-francis` | MEN | TNA | `FALLBACK_INITIALS` | `aj-francis-portrait.webp` |
| Allie | `genesis:allie` | WOMEN | TNA | `FALLBACK_INITIALS` | `allie-portrait.webp` |
| Ash By Elegance | `genesis:ash-by-elegance` | WOMEN | TNA | `FALLBACK_INITIALS` | `ash-by-elegance-portrait.webp` |
| BDE | `genesis:bde` | MEN | TNA | `FALLBACK_INITIALS` | `bde-portrait.webp` |
| Brian Myers | `genesis:brian-myers` | MEN | TNA | `FALLBACK_INITIALS` | `brian-myers-portrait.webp` |
| Dutch | `genesis:dutch` | MEN | TNA | `FALLBACK_INITIALS` | `dutch-portrait.webp` |
| Elayna Black | `genesis:elayna-black` | WOMEN | TNA | `FALLBACK_INITIALS` | `elayna-black-portrait.webp` |
| Elijah | `genesis:elijah` | MEN | TNA | `FALLBACK_INITIALS` | `elijah-portrait.webp` |
| Fabian Aichner | `genesis:fabian-aichner` | MEN | TNA | `FALLBACK_INITIALS` | `fabian-aichner-portrait.webp` |
| Heather By Elegance | `genesis:heather-by-elegance` | WOMEN | TNA | `FALLBACK_INITIALS` | `heather-by-elegance-portrait.webp` |
| Jada Stone | `genesis:jada-stone` | WOMEN | TNA | `FALLBACK_INITIALS` | `jada-stone-portrait.webp` |
| Jason Hotch | `genesis:jason-hotch` | MEN | TNA | `FALLBACK_INITIALS` | `jason-hotch-portrait.webp` |
| Joseph Sawyer | `genesis:joseph-sawyer` | MEN | TNA | `FALLBACK_INITIALS` | `joseph-sawyer-portrait.webp` |
| KC Navarro | `genesis:kc-navarro` | MEN | TNA | `FALLBACK_INITIALS` | `kc-navarro-portrait.webp` |
| Léi Yǐng Lee | `genesis:lei-ying-lee` | WOMEN | TNA | `FALLBACK_INITIALS` | `lei-ying-lee-portrait.webp` |
| M By Elegance | `genesis:m-by-elegance` | WOMEN | TNA | `FALLBACK_INITIALS` | `m-by-elegance-portrait.webp` |
| Moose | `genesis:moose` | MEN | TNA | `FALLBACK_INITIALS` | `moose-portrait.webp` |
| Mr. Elegance | `genesis:mr-elegance` | MEN | TNA | `FALLBACK_INITIALS` | `mr-elegance-portrait.webp` |
| Rosemary | `genesis:rosemary` | WOMEN | TNA | `FALLBACK_INITIALS` | `rosemary-portrait.webp` |
| Ryan Nemeth | `genesis:ryan-nemeth` | MEN | TNA | `FALLBACK_INITIALS` | `ryan-nemeth-portrait.webp` |
| The Home Town Man | `genesis:the-home-town-man` | MEN | TNA | `FALLBACK_INITIALS` | `the-home-town-man-portrait.webp` |
| Zoey Serrano | `genesis:zoey-serrano` | WOMEN | TNA | `FALLBACK_INITIALS` | `zoey-serrano-portrait.webp` |
| Angel | `genesis:angel` | MEN | WWE | `FALLBACK_INITIALS` | `angel-portrait.webp` |
| Axiom | `genesis:axiom` | MEN | WWE | `FALLBACK_INITIALS` | `axiom-portrait.webp` |
| Berto | `genesis:berto` | MEN | WWE | `FALLBACK_INITIALS` | `berto-portrait.webp` |
| Bravo Americano | `genesis:bravo-americano` | MEN | WWE | `FALLBACK_INITIALS` | `bravo-americano-portrait.webp` |
| Bronson Reed | `genesis:bronson-reed` | MEN | WWE | `FALLBACK_INITIALS` | `bronson-reed-portrait.webp` |
| Brutus Creed | `genesis:brutus-creed` | MEN | WWE | `FALLBACK_INITIALS` | `brutus-creed-portrait.webp` |
| Cruz Del Toro | `genesis:cruz-del-toro` | MEN | WWE | `FALLBACK_INITIALS` | `cruz-del-toro-portrait.webp` |
| El Grande Americano | `genesis:el-grande-americano` | MEN | WWE | `FALLBACK_INITIALS` | `el-grande-americano-portrait.webp` |
| Elio LeFleur | `genesis:elio-lefleur` | MEN | WWE | `FALLBACK_INITIALS` | `elio-lefleur-portrait.webp` |
| Elton Prince | `genesis:elton-prince` | MEN | WWE | `FALLBACK_INITIALS` | `elton-prince-portrait.webp` |
| Erik | `genesis:erik` | MEN | WWE | `FALLBACK_INITIALS` | `erik-portrait.webp` |
| Fallon Henley | `genesis:fallon-henley` | WOMEN | WWE | `FALLBACK_INITIALS` | `fallon-henley-portrait.webp` |
| Ivar | `genesis:ivar` | MEN | WWE | `FALLBACK_INITIALS` | `ivar-portrait.webp` |
| JD McDonagh | `genesis:jd-mcdonagh` | MEN | WWE | `FALLBACK_INITIALS` | `jd-mcdonagh-portrait.webp` |
| Jacy Jayne | `genesis:jacy-jayne` | WOMEN | WWE | `FALLBACK_INITIALS` | `jacy-jayne-portrait.webp` |
| Joaquin Wilde | `genesis:joaquin-wilde` | MEN | WWE | `FALLBACK_INITIALS` | `joaquin-wilde-portrait.webp` |
| Julius Creed | `genesis:julius-creed` | MEN | WWE | `FALLBACK_INITIALS` | `julius-creed-portrait.webp` |
| Kiana James | `genesis:kiana-james` | WOMEN | WWE | `FALLBACK_INITIALS` | `kiana-james-portrait.webp` |
| Kit Wilson | `genesis:kit-wilson` | MEN | WWE | `FALLBACK_INITIALS` | `kit-wilson-portrait.webp` |
| Lash Legend | `genesis:lash-legend` | WOMEN | WWE | `FALLBACK_INITIALS` | `lash-legend-portrait.webp` |
| Nathan Frazer | `genesis:nathan-frazer` | MEN | WWE | `FALLBACK_INITIALS` | `nathan-frazer-portrait.webp` |
| Oba Femi | `genesis:oba-femi` | MEN | WWE | `FALLBACK_INITIALS` | `oba-femi-portrait.webp` |
| Omos | `genesis:omos` | MEN | WWE | `FALLBACK_INITIALS` | `omos-portrait.webp` |
| Rayo Americano | `genesis:rayo-americano` | MEN | WWE | `FALLBACK_INITIALS` | `rayo-americano-portrait.webp` |
| Ricky Saints | `genesis:ricky-saints` | MEN | WWE | `FALLBACK_INITIALS` | `ricky-saints-portrait.webp` |
| Royce Keys | `genesis:royce-keys` | MEN | WWE | `FALLBACK_INITIALS` | `royce-keys-portrait.webp` |
| Talla Tonga | `genesis:talla-tonga` | MEN | WWE | `FALLBACK_INITIALS` | `talla-tonga-portrait.webp` |

## Priority 2A — Local Legend Portraits with White-Box Backdrop or Secondary Crop Issues (12)
| Name | Stable ID | Status | Current Path | Dims | Reason | Proposed Filename |
|---|---|---|---|---|---|---|
| The Undertaker | `legend:undertaker:0` | LEGEND_VAULT (IMMORTAL) | `/assets/legends/undertaker-0-portrait.webp` | 480x624 | Visual inspection (sheet 1): ring ropes cut across dark shadowed face | `undertaker-0-portrait.webp` |
| Lita | `legend:lita:0` | LEGEND_VAULT (LEGEND) | `/assets/legends/lita-0-portrait.webp` | 480x624 | Visual inspection (sheet 1): tight side-profile looking off-frame | `lita-0-portrait.webp` |
| Aja Kong | `legend:aja-kong:0` | LEGEND_VAULT (LEGEND) | `/assets/legends/aja-kong-0-portrait.webp` | 480x624 | Visual inspection (sheet 1): top of head/eyes clipped at upper edge | `aja-kong-0-portrait.webp` |
| Jushin Thunder Liger | `legend:jushin-liger:0` | LEGEND_VAULT (ICON) | `/assets/legends/jushin-liger-0-portrait.webp` | 480x624 | Visual inspection (sheet 2): top of mask clipped at upper edge | `jushin-liger-0-portrait.webp` |
| The Rock | `legend:the-rock:0` | LEGEND_VAULT (IMMORTAL) | `/assets/legends/the-rock-0-portrait.webp` | 480x624 | Visual inspection (sheet 2): distant side/back shot in blue lighting; face barely visible | `the-rock-0-portrait.webp` |
| Tully Blanchard | `legend:tully-blanchard:0` | LEGEND_VAULT (LEGEND) | `/assets/legends/tully-blanchard-portrait.webp` | 480x624 | Visual inspection (sheet 3): unmasked bright white rectangular background | `tully-blanchard-0-portrait.webp` |
| Ken Shamrock | `legend:ken-shamrock:0` | LEGEND_VAULT (LEGEND) | `/assets/legends/ken-shamrock-portrait.webp` | 480x624 | Visual inspection (sheet 3): unmasked bright white rectangular background | `ken-shamrock-0-portrait.webp` |
| Roddy Piper | `legend:roddy-piper:0` | LEGEND_VAULT (ICON) | `/assets/legends/roddy-piper-portrait.webp` | 480x624 | Visual inspection (sheet 3): unmasked white cutout box inside dark card border | `roddy-piper-0-portrait.webp` |
| Bruiser Brody | `legend:bruiser-brody:0` | LEGEND_VAULT (ICON) | `/assets/legends/bruiser-brody-portrait.webp` | 480x624 | Visual inspection (sheet 3): white box background with heavy dark top/bottom bars | `bruiser-brody-0-portrait.webp` |
| Verne Gagne | `legend:verne-gagne:0` | LEGEND_VAULT (IMMORTAL) | `/assets/legends/verne-gagne-portrait.webp` | 480x624 | Visual inspection (sheet 3): unmasked bright white rectangular background | `verne-gagne-0-portrait.webp` |

## Priority 2B — Missing Portraits for Active Independent / Regional Talent (42)
| Name | Stable ID | Division | Promotion(s) | Proposed Filename |
|---|---|---|---|---|
| Arianna Grace | `genesis:arianna-grace` | WOMEN | NXT | `arianna-grace-portrait.webp` |
| Braxton Cole | `genesis:braxton-cole` | MEN | NXT | `braxton-cole-portrait.webp` |
| Bronco Nima | `genesis:bronco-nima` | MEN | NXT | `bronco-nima-portrait.webp` |
| CJ Valor | `genesis:cj-valor` | MEN | NXT | `cj-valor-portrait.webp` |
| Cappuccino Jones | `genesis:cappuccino-jones` | MEN | NXT | `cappuccino-jones-portrait.webp` |
| Channing "Stacks" Lorenzo | `genesis:channing-stacks-lorenzo` | MEN | NXT | `channing-stacks-lorenzo-portrait.webp` |
| Chazz "Starboy" Hall | `genesis:chazz-starboy-hall` | MEN | NXT | `chazz-starboy-hall-portrait.webp` |
| Cruz Montana | `genesis:cruz-montana` | MEN | NXT | `cruz-montana-portrait.webp` |
| Cutler James | `genesis:cutler-james` | MEN | NXT | `cutler-james-portrait.webp` |
| Dion Lennox | `genesis:dion-lennox` | MEN | NXT | `dion-lennox-portrait.webp` |
| Dorian Van Dux | `genesis:dorian-van-dux` | MEN | NXT | `dorian-van-dux-portrait.webp` |
| EK Prosper | `genesis:ek-prosper` | MEN | NXT | `ek-prosper-portrait.webp` |
| Elijah Holyfield | `genesis:elijah-holyfield` | MEN | NXT | `elijah-holyfield-portrait.webp` |
| Hank Walker | `genesis:hank-walker` | MEN | NXT | `hank-walker-portrait.webp` |
| Harlem Lewis | `genesis:harlem-lewis` | MEN | NXT | `harlem-lewis-portrait.webp` |
| Harley Riggins | `genesis:harley-riggins` | MEN | NXT | `harley-riggins-portrait.webp` |
| Jackson Drake | `genesis:jackson-drake` | MEN | NXT | `jackson-drake-portrait.webp` |
| Jasper Troy | `genesis:jasper-troy` | MEN | NXT | `jasper-troy-portrait.webp` |
| Jax Presley | `genesis:jax-presley` | MEN | NXT | `jax-presley-portrait.webp` |
| Kam Hendrix | `genesis:kam-hendrix` | MEN | NXT | `kam-hendrix-portrait.webp` |
| Keanu Carver | `genesis:keanu-carver` | MEN | NXT | `keanu-carver-portrait.webp` |
| Kelani Jordan | `genesis:kelani-jordan` | WOMEN | NXT | `kelani-jordan-portrait.webp` |
| Kendal Grey | `genesis:kendal-grey` | WOMEN | NXT | `kendal-grey-portrait.webp` |
| Lexis King | `genesis:lexis-king` | MEN | NXT | `lexis-king-portrait.webp` |
| Lucien Price | `genesis:lucien-price` | MEN | NXT | `lucien-price-portrait.webp` |
| Mason Rook | `genesis:mason-rook` | MEN | NXT | `mason-rook-portrait.webp` |
| Myles Borne | `genesis:myles-borne` | MEN | NXT | `myles-borne-portrait.webp` |
| Niko Vance | `genesis:niko-vance` | MEN | NXT | `niko-vance-portrait.webp` |
| Osiris Griffin | `genesis:osiris-griffin` | MEN | NXT | `osiris-griffin-portrait.webp` |
| Ricky Smokes | `genesis:ricky-smokes` | MEN | NXT | `ricky-smokes-portrait.webp` |
| Saquon Shugars | `genesis:saquon-shugars` | MEN | NXT | `saquon-shugars-portrait.webp` |
| Sean Legacy | `genesis:sean-legacy` | MEN | NXT | `sean-legacy-portrait.webp` |
| Shido Ash | `genesis:shido-ash` | MEN | NXT | `shido-ash-portrait.webp` |
| Shiloh Hill | `genesis:shiloh-hill` | MEN | NXT | `shiloh-hill-portrait.webp` |
| Tank Ledger | `genesis:tank-ledger` | MEN | NXT | `tank-ledger-portrait.webp` |
| Tate Wilder | `genesis:tate-wilder` | MEN | NXT | `tate-wilder-portrait.webp` |
| Tavion Heights | `genesis:tavion-heights` | MEN | NXT | `tavion-heights-portrait.webp` |
| Thea Hail | `genesis:thea-hail` | WOMEN | NXT | `thea-hail-portrait.webp` |
| Tristan Angels | `genesis:tristan-angels` | MEN | NXT | `tristan-angels-portrait.webp` |
| Uriah Connors | `genesis:uriah-connors` | MEN | NXT | `uriah-connors-portrait.webp` |
| Wren Sinclair | `genesis:wren-sinclair` | WOMEN | NXT | `wren-sinclair-portrait.webp` |
| Zaria | `genesis:zaria` | WOMEN | NXT | `zaria-portrait.webp` |

## Priority 3 — Missing Portraits for Unassigned / Free-Agent Market Talent (118)
Full list of all 118 unassigned/free-agent missing identities is recorded with exact proposed filenames in `docs/development/mpr10/portraits/portrait-inventory.csv` (filter `priority=P3_INDIE_MISSING`).

## Extra Commons Catalogue Entries Beyond the 643 Genesis Roster (24)
Note: `src/ui/wrestler-portrait.ts` contains 368 catalogue entries; 344 match the 643 Genesis roster directly, while 24 cover additional aliases/historical identities (retained untouched).
