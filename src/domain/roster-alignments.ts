/** Owner-directed starting alignments for the real Genesis roster (MPR15).
 *
 * Every wrestler begins where wrestling fans know them, as of December 2026.
 * Sources, uncertain calls and the full reading list are in
 * docs/development/multiplayer-start/MPR15-ROSTER-ALIGNMENTS.md.
 * A saved alignment (dossier change, turn angle) always takes precedence.
 */
import type {WrestlerAlignment} from "./original-alignment.js";

const people:Readonly<Record<string,"F"|"H"|"T">>={
 "0001":"H", // Aaron Rourke
 "0002":"F", // Akira Tozawa
 "0004":"F", // Angelo Dawkins
 "0005":"H", // Austin Theory
 "0006":"F", // Axiom
 "0007":"H", // Baron Corbin
 "0008":"H", // Berto
 "0009":"H", // Big Cass
 "0011":"H", // Brad Baylor
 "0013":"H", // Bron Breakker
 "0014":"H", // Bronco Nima
 "0015":"H", // Bronson Reed
 "0016":"H", // Brutus Creed
 "0017":"H", // Carmelo Hayes
 "0018":"F", // Chad Gable
 "0019":"H", // Channing "Stacks" Lorenzo
 "0020":"H", // Charlie Dempsey
 "0021":"F", // CM Punk
 "0022":"F", // Cody Rhodes
 "0023":"F", // Cruz Del Toro
 "0024":"H", // Cruz Montana
 "0025":"H", // Cutler James
 "0026":"H", // Damian Priest
 "0027":"F", // Danhausen
 "0028":"H", // Dion Lennox
 "0029":"H", // Dominik Mysterio
 "0030":"F", // Dorian Van Dux
 "0031":"F", // Dragon Lee
 "0032":"H", // Drew McIntyre
 "0034":"F", // El Grande Americano
 "0035":"F", // Elio LeFleur
 "0036":"T", // Elton Prince
 "0037":"H", // Erik
 "0038":"H", // Ethan Page
 "0039":"F", // Finn Bálor
 "0040":"H", // Grayson Waller
 "0041":"H", // Gunther
 "0042":"F", // Hank Walker
 "0043":"F", // Ilja Dragunov
 "0044":"H", // Ivar
 "0045":"H", // Jackson Drake
 "0046":"F", // Jacob Fatu
 "0048":"H", // JD McDonagh
 "0049":"F", // Je'Von Evans
 "0050":"F", // Jey Uso
 "0051":"F", // Jimmy Uso
 "0052":"F", // Joaquin Wilde
 "0053":"F", // Joe Hendry
 "0054":"H", // Johnny Gargano
 "0055":"H", // Josh Briggs
 "0056":"H", // Julius Creed
 "0059":"F", // Kevin Owens
 "0060":"H", // Kit Wilson
 "0061":"F", // LA Knight
 "0062":"H", // Lexis King
 "0063":"H", // Logan Paul
 "0064":"H", // Lucien Price
 "0066":"F", // Mason Rook
 "0067":"F", // Matt Cardona
 "0068":"H", // The Miz
 "0069":"F", // Montez Ford
 "0070":"H", // Myles Borne
 "0071":"F", // Nathan Frazer
 "0073":"F", // Noam Dar
 "0074":"F", // Oba Femi
 "0075":"H", // Omos
 "0076":"H", // Osiris Griffin
 "0077":"F", // Otis
 "0078":"F", // Penta
 "0079":"F", // R-Truth
 "0080":"H", // Randy Orton
 "0082":"F", // Rey Fenix
 "0083":"F", // Rey Mysterio
 "0084":"H", // Ricky Saints
 "0085":"H", // Ricky Smokes
 "0086":"F", // Roman Reigns
 "0087":"F", // Romeo Moreno
 "0088":"H", // Royce Keys
 "0089":"H", // Rusev
 "0090":"H", // Sami Zayn
 "0091":"F", // Saquon Shugars
 "0093":"F", // Seth Rollins
 "0094":"F", // Shawn Spears
 "0096":"F", // Shinsuke Nakamura
 "0097":"F", // Solo Sikoa
 "0098":"H", // Talla Tonga
 "0099":"H", // Tama Tonga
 "0100":"F", // Tank Ledger
 "0102":"F", // Tavion Heights
 "0103":"F", // Tony D'Angelo
 "0104":"F", // Trick Williams
 "0106":"F", // Aaron Solo
 "0107":"H", // Ace Austin
 "0108":"H", // Action Andretti
 "0109":"F", // Adam Cole
 "0110":"F", // Adam Copeland
 "0111":"F", // Adam Priest
 "0112":"F", // Alec Price
 "0113":"F", // Alex Reynolds
 "0114":"F", // Alex Shelley
 "0115":"F", // Andrade El Ídolo
 "0116":"F", // Angelo Parker
 "0117":"F", // Angélico
 "0118":"H", // Anthony Bowens
 "0119":"H", // Anthony Henry
 "0120":"H", // Anthony Ogogo
 "0121":"F", // AR Fox
 "0122":"H", // Ariya Daivari
 "0123":"H", // Austin Gunn
 "0124":"F", // Bandido
 "0125":"H", // The Beast Mortos
 "0127":"F", // Billy Gunn
 "0128":"H", // Bishop Kaun
 "0129":"H", // Blake Christian
 "0130":"F", // Bobby Lashley
 "0131":"H", // Brandon Cutler
 "0132":"H", // Brian Cage
 "0133":"F", // Brody King
 "0134":"H", // Bryan Keith
 "0135":"F", // Buddy Matthews
 "0136":"H", // Carlie Bravo
 "0137":"H", // Cash Wheeler
 "0138":"F", // Chris Sabin
 "0139":"T", // Christian Cage
 "0140":"H", // Clark Connors
 "0141":"F", // Claudio Castagnoli
 "0142":"H", // Cole Karter
 "0143":"F", // Colt Cabana
 "0144":"H", // Colten Gunn
 "0145":"F", // Dalton Castle
 "0146":"F", // Daniel Garcia
 "0147":"F", // Dante Martin
 "0148":"F", // Darby Allin
 "0149":"F", // Darius Martin
 "0150":"H", // David Finlay
 "0151":"H", // Dax Harwood
 "0152":"F", // Dezmond Xavier
 "0153":"H", // Dralístico
 "0154":"F", // Dustin Rhodes
 "0155":"F", // Eddie Kingston
 "0156":"H", // El Clon
 "0157":"F", // Evil Uno
 "0158":"F", // Gabe Kidd
 "0159":"H", // Griff Garrison
 "0160":"F", // "Hangman" Adam Page
 "0161":"H", // Hechicero
 "0162":"F", // Hologram
 "0163":"H", // Hook
 "0164":"F", // Isiah Kassidy
 "0166":"H", // Jake Doyle
 "0167":"H", // James Drake
 "0168":"H", // Jay Lethal
 "0169":"H", // Jay White
 "0170":"H", // JD Drake
 "0171":"F", // Jeff Jarrett
 "0172":"F", // Chris Jericho
 "0173":"F", // John Silver
 "0174":"H", // Johnny TV
 "0175":"F", // Jon Moxley
 "0176":"F", // Jordan Oliver
 "0177":"H", // Josh Alexander
 "0178":"H", // Josh Woods
 "0179":"H", // Juice Robinson
 "0180":"F", // Jack Perry
 "0181":"H", // Katsuyori Shibata
 "0182":"H", // Kazuchika Okada
 "0183":"F", // Kenny Omega
 "0184":"H", // Kevin Knight
 "0185":"H", // Kip Sabian
 "0186":"F", // Komander
 "0187":"F", // Konosuke Takeshita
 "0188":"F", // Kota Ibushi
 "0189":"F", // Kyle Fletcher
 "0190":"F", // Kyle O'Reilly
 "0191":"H", // Lance Archer
 "0192":"H", // Lee Johnson
 "0193":"H", // Lee Moriarty
 "0194":"F", // Lio Rush
 "0195":"F", // Luchasaurus
 "0196":"H", // Mansoor
 "0197":"F", // Mark Briscoe
 "0198":"H", // Mark Davis
 "0199":"F", // Marq Quen
 "0200":"F", // Matthew Jackson
 "0201":"H", // Mason Madden
 "0202":"F", // Matt Menard
 "0203":"F", // Matt Sydal
 "0204":"F", // Max Caster
 "0205":"F", // Mike Bennett
 "0206":"H", // MJF
 "0207":"F", // MVP
 "0208":"F", // Myron Reed
 "0209":"F", // Máscara Dorada
 "0210":"F", // Místico
 "0212":"F", // Alex Zayne
 "0213":"F", // Atlantis Jr.
 "0214":"H", // Bad Dude Tito
 "0215":"F", // Boltin Oleg
 "0216":"H", // Callum Newman
 "0217":"H", // Chase Owens
 "0219":"H", // Dick Togo
 "0220":"T", // The DKC
 "0221":"H", // Don Fale
 "0222":"H", // DOUKI
 "0223":"H", // Drilla Moloney
 "0224":"F", // El Desperado
 "0225":"F", // El Phantasmo
 "0226":"F", // Francesco Akira
 "0227":"F", // Fred Rosser
 "0228":"H", // Gedo
 "0229":"H", // Great-O-Khan
 "0230":"H", // Hartley Jackson
 "0231":"F", // HENARE
 "0232":"F", // Hirooki Goto
 "0233":"F", // Hiroyoshi Tenzan
 "0234":"F", // Jado
 "0235":"T", // Jake Lee
 "0239":"H", // Kosei Fujita
 "0240":"F", // Kushida
 "0242":"F", // Master Wato
 "0243":"H", // Matt Vandagriff
 "0244":"F", // Mikey Nicholls
 "0246":"H", // Ren Narita
 "0247":"H", // Robbie Eagles
 "0248":"H", // Robbie X
 "0249":"H", // Rocky Romero
 "0250":"H", // Royce Isaacs
 "0251":"T", // Ryohei Oiwa
 "0252":"F", // Ryusuke Taguchi
 "0253":"H", // SANADA
 "0254":"F", // Satoshi Kojima
 "0255":"H", // Shane Haste
 "0256":"F", // Shingo Takagi
 "0257":"H", // SHO
 "0259":"F", // Shota Umino
 "0260":"F", // Taichi
 "0261":"H", // Taiji Ishimori
 "0263":"F", // TAKA Michinoku
 "0265":"F", // Templario
 "0267":"F", // BDE
 "0268":"H", // Bear Bronson
 "0269":"H", // Brian Myers
 "0270":"H", // Cedric Alexander
 "0271":"F", // Chris Bey
 "0273":"H", // Eddie Edwards
 "0274":"F", // Elijah
 "0275":"H", // Fabian Aichner
 "0276":"T", // Frankie Kazarian
 "0277":"F", // The Home Town Man
 "0279":"F", // Jeff Hardy
 "0280":"T", // John Skyler
 "0281":"F", // KC Navarro
 "0282":"F", // Leon Slater
 "0283":"F", // Matt Hardy
 "0284":"F", // Moose
 "0286":"H", // Mustafa Ali
 "0287":"H", // Nic Nemeth
 "0288":"F", // Rich Swann
 "0289":"F", // Ricky Sosa
 "0290":"H", // Ryan Nemeth
 "0292":"F", // Atsushi Kotoge
 "0293":"T", // BUSHI
 "0294":"H", // Doc Gallows
 "0295":"H", // Hi69
 "0296":"F", // Kaito Kiyomiya
 "0297":"H", // Karl Anderson
 "0298":"H", // Kazuyuki Fujita
 "0299":"T", // Kenoh
 "0300":"T", // KENTA
 "0301":"F", // Masato Tanaka
 "0303":"F", // Naomichi Marufuji
 "0304":"H", // OZAWA
 "0305":"F", // Saxon Huxley
 "0306":"T", // Shuhei Taniguchi
 "0307":"F", // Shuji Kondo
 "0308":"T", // Super Crazy
 "0309":"H", // Flip Gordon
 "0311":"F", // Titán
 "0312":"H", // Volador Jr.
 "0313":"F", // El Hijo de Dr. Wagner Jr.
 "0314":"H", // Hijo del Vikingo
 "0315":"F", // La Parka
 "0316":"F", // Laredo Kid
 "0317":"F", // Mr. Iguana
 "0318":"F", // Murder Clown
 "0319":"F", // Octagón Jr.
 "0320":"F", // Pagano
 "0321":"F", // Psycho Clown
 "0322":"F", // Aero Star
 "0324":"H", // Alan Angels
 "0325":"H", // Alex Hammerstone
 "0326":"F", // Andrew Everett
 "0327":"H", // Austin Aries
 "0328":"H", // Big Damo
 "0329":"T", // Donovan Dijak
 "0330":"H", // Jesús Rodríguez
 "0331":"H", // Joe Coffey
 "0332":"T", // Killer Kross
 "0333":"H", // Mark Coffey
 "0334":"H", // Matt Riddle
 "0335":"H", // Tom Lawlor
 "0336":"F", // Will Ospreay
 "0337":"T", // Swerve Strickland
 "0338":"F", // Colin Delaney
 "0339":"T", // Gringo Loco
 "0342":"F", // Jack Cartwheel
 "0343":"F", // Joey Janela
 "0344":"H", // Joseph Sawyer
 "0345":"T", // Josh Barnett
 "0346":"H", // Kerry Morton
 "0347":"F", // Orange Cassidy
 "0349":"T", // Ricochet
 "0351":"H", // Aron Stevens
 "0352":"H", // Bryan Idol
 "0353":"H", // Samoa Joe
 "0355":"F", // Nicholas Jackson
 "0356":"H", // Rush
 "0357":"H", // Sammy Guevara
 "0358":"F", // Shelton Benjamin
 "0359":"F", // Wheeler Yuta
 "0360":"H", // Toa Liona
 "0361":"H", // Tony Nese
 "0363":"F", // Turbo Floyd
 "0365":"H", // Zack Gibson
 "0366":"H", // Kratos
 "0367":"H", // Shane Taylor
 "0368":"H", // Mike Knox
 "0369":"H", // Mike Mondo
 "0370":"F", // Ortiz
 "0372":"F", // Ricky Morton
 "0373":"F", // Flash Morgan Webster
 "0374":"F", // Luke Jacobs
 "0375":"F", // Mark Andrews
 "0376":"F", // Michael Oku
 "0377":"H", // Sha Samuels
 "0378":"H", // Zak Knight
 "0379":"F", // Keith Lee
 "0380":"H", // Leyton Buzzard
 "0381":"F", // Axel Tischer
 "0382":"F", // Mark Haskins
 "0383":"F", // Satnam Singh
 "0384":"T", // Tommy End
 "0385":"T", // Cara Noir
 "0386":"T", // Tommaso Ciampa
 "0387":"F", // Michael Nakazawa
 "0388":"F", // Tyler Breeze
 "0396":"H", // Chazz "Starboy" Hall
 "0400":"T", // Zack Sabre Jr.
 "0401":"F", // Togi Makabe
 "0402":"F", // Tomoaki Honma
 "0403":"F", // Tomohiro Ishii
 "0404":"F", // Toru Yano
 "0405":"F", // YOH
 "0406":"F", // YOSHI-HASHI
 "0407":"H", // Yoshinobu Kanemaru
 "0408":"F", // Yota Tsuji
 "0409":"F", // Yuji Nagata
 "0410":"H", // Yujiro Takahashi
 "0412":"H", // Yuto-Ice
 "0413":"F", // Yuya Uemura
 "0415":"T", // Tetsuya Naito
 "0416":"F", // Yoshiki Inamura
 "0417":"H", // Silas Mason
 "0418":"F", // Kento Miyahara
 "0419":"H", // Atticus Cogar
 "0420":"F", // Mance Warner
 "0421":"F", // Man Like DeReiss
 "0422":"H", // Charles Mason
 "0423":"F", // EFFY
 "0424":"F", // Madoka Kikuta
 "0425":"F", // Neón
 "0426":"F", // Yuki Ueno
 "0427":"F", // Mike Bailey
 "0428":"H", // Soberano Jr.
 "0429":"F", // Steve Maclin
 "0430":"F", // Nigel McGuinness
 "0431":"F", // Esfinge
 "0432":"H", // Bárbaro Cavernario
 "0433":"F", // KZY
 "0434":"F", // Ryoya Tanaka
 "0435":"F", // Masaaki Mochizuki
 "0436":"F", // Elijah Blum
 "0437":"H", // Averno
 "0438":"H", // Stuka Jr.
 "0439":"H", // Gran Guerrero
 "0440":"F", // Xelhua
 "0441":"F", // AJ Lee
 "0442":"F", // Alexa Bliss
 "0443":"H", // Arianna Grace
 "0444":"F", // Asuka
 "0445":"H", // B-Fab
 "0446":"F", // Bayley
 "0447":"F", // Becky Lynch
 "0448":"F", // Bianca Belair
 "0449":"H", // Blake Monroe
 "0450":"H", // Brie Bella
 "0451":"H", // Candice LeRae
 "0452":"F", // Charlotte Flair
 "0453":"F", // Chelsea Green
 "0454":"H", // Fallon Henley
 "0455":"F", // Giulia
 "0456":"F", // IYO SKY
 "0457":"H", // Ivy Nile
 "0458":"H", // Jacy Jayne
 "0459":"H", // Jade Cargill
 "0460":"H", // Jaida Parker
 "0461":"F", // Jordynne Grace
 "0462":"F", // Kairi Sane
 "0463":"H", // Kelani Jordan
 "0464":"F", // Kendal Grey
 "0465":"H", // Kiana James
 "0466":"H", // Lash Legend
 "0467":"H", // Liv Morgan
 "0468":"F", // Lola Vice
 "0469":"H", // Lyra Valkyria
 "0470":"H", // Maxxine Dupri
 "0471":"H", // Nattie
 "0472":"H", // Nia Jax
 "0473":"H", // Nikki Bella
 "0474":"H", // Nikkita Lyons
 "0475":"F", // Paige
 "0476":"H", // Raquel Rodriguez
 "0477":"F", // Rhea Ripley
 "0478":"H", // Roxanne Perez
 "0479":"F", // Sol Ruca
 "0480":"F", // Stephanie Vaquer
 "0481":"F", // Thea Hail
 "0482":"H", // Tiffany Stratton
 "0483":"F", // Wren Sinclair
 "0484":"H", // Zaria
 "0485":"H", // Zelina
 "0486":"F", // Alex Windsor
 "0487":"F", // Deonna Purrazzo
 "0488":"F", // Hyan
 "0489":"F", // Kris Statlander
 "0490":"F", // Maya World
 "0491":"F", // Nyla Rose
 "0492":"F", // Red Velvet
 "0493":"F", // Tay Melo
 "0494":"F", // Willow Nightingale
 "0495":"F", // Anna Jay
 "0496":"H", // Diamante
 "0497":"F", // Jamie Hayter
 "0498":"F", // Leila Grey
 "0499":"H", // Megan Bayne
 "0500":"H", // Penelope Ford
 "0501":"F", // Riho
 "0502":"H", // Taya Valkyrie
 "0503":"F", // Yuka Sakazaki
 "0504":"H", // Athena
 "0505":"H", // Emi Sakura
 "0506":"H", // Kamille
 "0507":"F", // Madison Rayne
 "0508":"F", // Mina Shirakawa
 "0509":"F", // Queen Aminata
 "0510":"H", // Serena Deeb
 "0511":"F", // Thunder Rosa
 "0512":"F", // Dani Luna
 "0513":"H", // Hikaru Shida
 "0514":"T", // Marina Shafir
 "0515":"H", // Skye Blue
 "0516":"F", // Toni Storm
 "0517":"H", // Mercedes Moné
 "0518":"H", // Persephone
 "0519":"H", // Thekla
 "0520":"F", // Zayda Steel
 "0521":"H", // Britt Baker D.M.D.
 "0522":"F", // Harley Cameron
 "0523":"H", // Julia Hart
 "0524":"H", // Lena Kross
 "0525":"F", // Ruby Soho
 "0526":"H", // Alisha Edwards
 "0527":"F", // Allie
 "0528":"H", // Ash By Elegance
 "0529":"H", // Xia Brookside
 "0530":"H", // Kiera Hogan
 "0531":"H", // M By Elegance
 "0532":"F", // Elayna Black
 "0533":"F", // Rosemary
 "0534":"H", // Heather By Elegance
 "0535":"T", // Masha Slamovich
 "0536":"F", // Indi Hartwell
 "0537":"F", // Jody Threat
 "0538":"H", // Tasha Steelz
 "0539":"F", // Léi Yǐng Lee
 "0540":"H", // Zoey Serrano
 "0541":"F", // Mara Sadé
 "0543":"F", // Olympia
 "0544":"H", // Zeuxis
 "0545":"H", // Dark Silueta
 "0560":"F", // India Sioux
 "0561":"F", // La Catalina
 "0562":"F", // Lady Shani
 "0563":"H", // Flammer
 "0564":"H", // La Hiedra
 "0566":"F", // Syuri
 "0567":"F", // Ami Sohrei
 "0568":"F", // Ranna Yagami
 "0569":"F", // Hina
 "0570":"F", // Lady C
 "0571":"F", // Tomoka Inaba
 "0572":"F", // Kiyoka Kotatsu
 "0573":"H", // Starlight Kid
 "0574":"F", // AZM
 "0575":"F", // Mei Seira
 "0576":"F", // Miyu Amasaki
 "0577":"F", // Ema Maishima
 "0578":"H", // Natsuko Tora
 "0579":"H", // Momo Watanabe
 "0580":"H", // Konami
 "0581":"H", // Saya Kamitani
 "0583":"H", // Rina
 "0584":"H", // Bea Priestley
 "0585":"H", // Azusa Inaba
 "0587":"T", // Suzu Suzuki
 "0588":"T", // Rina Yamashita
 "0589":"F", // Itsuki Aoki
 "0591":"F", // Hazuki
 "0592":"F", // Koguma
 "0593":"F", // Rian
 "0594":"F", // Kikyo Furusawa
 "0595":"T", // Maki Itoh
 "0596":"F", // Hanan
 "0597":"F", // Saya Iida
 "0598":"F", // Momo Kohgo
 "0599":"F", // Yuria Hime
 "0600":"F", // Aya Sakura
 "0602":"F", // Natsupoi
 "0603":"F", // Saori Anou
 "0604":"F", // Yuna Mizumori
 "0605":"F", // Anne Kanaya
 "0606":"F", // Maika
 "0607":"F", // HANAKO
 "0608":"F", // Waka Tsukiyama
 "0609":"F", // Utami Hayashishita
 "0610":"F", // Fuwa-chan
 "0611":"F", // Akari
 "0612":"F", // Matoi Hamabe
 "0614":"F", // Sareee
 "0615":"F", // Mayu Iwatani
 "0616":"F", // Mizuki
 "0617":"H", // Nina Samuels
 "0618":"F", // Rhio
 "0619":"H", // Kenzie Paige
 "0620":"F", // Takumi Iroha
 "0621":"F", // Miu Watanabe
 "0622":"F", // Suzume
 "0623":"F", // Miku Aono
 "0624":"H", // Natalia Markova
 "0625":"F", // Shoko Nakajima
 "0626":"H", // Janai Kai
 "0628":"H", // Gisele Shaw
 "0629":"F", // Miyu Yamashita
 "0630":"F", // Chihiro Hashimoto
 "0631":"H", // Lana Austin
 "0632":"H", // Trish Adora
 "0633":"F", // Mika Iwata
 "0634":"H", // Tessa Blanchard
 "0635":"F", // Yuki Arai
 "0636":"F", // Kaho Matsushita
 "0637":"F", // Hikari Minami
 "0638":"F", // MIRAI
 "0639":"H", // Billie Starkz
 "0640":"F", // Steph De Lander
 "0641":"F", // Shotzi Blackheart
 "0642":"F", // Lady Frost
 "0643":"H", // Alexxis Falcon
};
const named:Readonly<Record<"F"|"H"|"T",WrestlerAlignment>>={F:"FACE",H:"HEEL",T:"TWEENER"};

export function rosterAlignment(personId:string):WrestlerAlignment|null{
 const id=/^person-(\d{4})$/.exec(personId)?.[1];
 const known=id===undefined?undefined:people[id];
 return known?named[known]:null;
}
export const rosterAlignmentCount=Object.keys(people).length;
