// The show is a fictional, read-only replay fixture. Presentation consumes these facts.
const art = 'branding/arena-pulse/';
const legend = 'assets/legends/';
const promotion = (name, logo, color) => ({name, logo: 'branding/' + logo + '-wrestling-emblem.svg', color});
const atlas = promotion('Atlas Wrestling', 'atlas', '#68e1ef');
const crown = promotion('Crown Wrestling', 'crown', '#f1cc89');
const frontier = promotion('Frontier Wrestling', 'frontier', '#ef8668');

const wrestler = (name, image, style, stat) => ({name, image: legend + image + '-portrait.webp', style, stat});
const aj = wrestler('AJ Styles', 'aj-styles', 'Main eventer', 'Aerial · 96');
const booker = wrestler('Booker T', 'booker-t-0', 'Champion', 'Power · 91');
const bret = wrestler('Bret Hart', 'bret-hart-0', 'Legend', 'Technical · 98');
const brock = wrestler('Brock Lesnar', 'brock-lesnar', 'Heel', 'Power · 99');
const roode = wrestler('Bobby Roode', 'bobby-roode', 'Heel', 'Charisma · 89');
const bradshaw = wrestler('Bradshaw', 'bradshaw', 'Brawler', 'Power · 88');
const crowdArt = art + 'crowd.webp';
const belt = art + 'belts/world.webp';

const modules = [
  ['studio','Broadcast Studio','Match cards & lower thirds',art+'weekly-match.webp','screen'],
  ['watch','Watch Show','An episodic show replay',art+'weekly-angle.webp','play'],
  ['arena','Arena Builder','Venues, cameras & lighting',art+'home-arena.webp','cube'],
  ['portraits','Living Portraits','Depth, light & entrances',aj.image,'profile'],
  ['honours','Championship Moments','Belts, awards & milestones',art+'championship.webp','award'],
  ['media','Media & Rivalries','Headlines & ratings wars',art+'wire.webp','news'],
  ['interface','Living Interface','Backstage & adviser sequences',art+'backstage.webp','layers'],
  ['sound','Sound & Atmosphere','Crowd, bells & broadcast audio',crowdArt,'sound']
];

const cards = [
  {title:'Singles showcase', teams:[[aj],[brock]], stipulation:'One fall · 20-minute limit', promotion:atlas},
  {title:'Tag team feature', teams:[[aj,roode],[booker,bradshaw]], stipulation:'Tag team · One fall', promotion:frontier},
  {title:'Triple threat', teams:[[aj],[bret],[booker]], stipulation:'First fall wins', promotion:crown},
  {title:'Fatal four-way', teams:[[aj],[booker],[brock],[bret]], stipulation:'No disqualification', promotion:atlas},
  {title:'World championship', teams:[[booker],[aj]], stipulation:'Title match · 60-minute limit', promotion:atlas, belt, main:true},
  {title:'Main event', teams:[[bret],[brock]], stipulation:'Steel cage · Escape or pinfall', promotion:crown, main:true}
];

const show = {
  name:'Saturday Night Collision', promotion:atlas, rating:88, attendance:7420, capacity:8000,
  venue:'The Meridian · Chicago, IL', segments:[
    {kind:'Opening broadcast', title:'Saturday Night Collision', moment:'The camera sweeps The Meridian as the opening bell brings Chicago to its feet.', crowd:'Opening roar', image:art+'home-arena.webp'},
    {kind:'Singles match', title:'A test of speed', teams:[[aj],[roode]], moment:'Styles counters the Glorious DDT into a Styles Clash.', crowd:'Standing ovation', winner:aj.name, finish:'Pinfall · Styles Clash', rating:84},
    {kind:'Tag team match', title:'Power against precision', teams:[[booker,bradshaw],[brock,roode]], moment:'Bradshaw cuts off Roode as Booker makes the cover on Lesnar.', crowd:'Hot tag pop', winner:'Booker T & Bradshaw', finish:'Pinfall · Scissors Kick', rating:81},
    {kind:'Backstage interview', title:'Styles calls his shot', person:aj, moment:'Styles promises to win the title in the centre of the ring.', crowd:'Anticipation', image:art+'backstage.webp'},
    {kind:'Grudge match', title:'A costly distraction', teams:[[bret],[roode]], moment:'Lesnar appears on the ramp and distracts Hart.', crowd:'Boos from the hard-camera side', interference:brock.name, winner:roode.name, finish:'Pinfall · Schoolboy roll-up', rating:78},
    {kind:'Surprise appearance', title:'The glass shatters', person:wrestler('Steve Austin','steve-austin-0','Legend','Crowd connection · 99'), moment:'Austin walks to the stage and raises a hand to the crowd.', crowd:'Surprise ovation'},
    {kind:'Championship main event', title:'Atlas World Championship', teams:[[booker],[aj]], moment:'Booker reaches for the ropes. Styles pulls him back to centre ring.', crowd:'Sustained roar', winner:aj.name, finish:'Submission · Calf Crusher', titleChange:'AJ Styles wins the Atlas World Championship', rating:94, belt},
    {kind:'Post-show summary', title:'The final bell', image:art+'home-arena.webp'}
  ]
};

const honours = [
  ['New champion',aj,'Atlas World Championship','First world title'],
  ['Successful defence',booker,'Atlas World Championship','Fourth successful defence'],
  ['Tournament winner',bret,'Frontier Invitational','Three wins in one night'],
  ['Record reign',booker,'Atlas World Championship','421 days as champion'],
  ['Annual award',aj,'Wrestler of the Year','PPW Year-End Awards'],
  ['Hall of Fame',bret,'Hall of Fame induction','Class of 2027']
];
const promoter = (name, file) => ({name,image:'branding/promoters/'+file+'-portrait.webp'});
const kane = promoter('Marcus Kane','marcus-kane');
const sterling = promoter('Victoria Sterling','victoria-sterling');

const wire = [
  ['Breaking news','Atlas confirms a Chicago return','The Meridian will host a second Saturday Night Collision after a sold-out debut.',kane,atlas,'Developing story'],
  ['Major signing','Styles signs a three-year deal','Atlas has signed AJ Styles to a new deal ahead of its spring tour.',kane,atlas,'Contract desk'],
  ['Shock departure','Roode leaves Frontier','Frontier confirms that Bobby Roode has opted to leave at the end of his contract.',sterling,frontier,'Talent desk'],
  ['Promoter takes a shot','Kane questions Crown’s road record','“A packed home building is one thing. Let’s see them sell out three towns in a week.”',kane,atlas,'Promoter relations'],
  ['Promoter responds','Sterling sets the record straight','“Three cities. Three sold-out nights. Marcus knows where to find the numbers.”',sterling,crown,'Right of reply'],
  ['Press conference','Two promoters meet the press','Kane and Sterling take questions ahead of competing broadcasts on the same night.',kane,atlas,'Press room'],
  ['Rating Wars','Crown takes the week','Crown wins Week 18 by 0.21 rating points.',sterling,crown,'Weekly standings'],
  ['Audience milestone','Atlas crosses one million','Saturday Night Collision draws 1.04 million viewers in its strongest week yet.',kane,atlas,'Audience report']
];

const advice = {
  Brick:[art+'right-hand-brick.webp','Lead with the title match graphic. Let the crowd see what they paid to be here for.','Keep the finish readable from the cheap seats.'],
  Syble:[art+'right-hand-syble.webp','Give the champions the closing shot. The audience will remember the last image of the night.','Use the interview to plant next week’s question.']
};

const venues = [
  {name:'Frontier Hall',size:'Independent hall',capacity:450,width:15,depth:25,tiers:3,accent:'#ee896d',brand:frontier},
  {name:'The Meridian',size:'Televised arena',capacity:8000,width:24,depth:38,tiers:7,accent:'#68e1ef',brand:atlas},
  {name:'Crown Stadium',size:'Global PPV stadium',capacity:58000,width:39,depth:58,tiers:12,accent:'#f1cc89',brand:crown}
];

const heroImage = art+'weekly-match.webp';
const staticAssets = ['branding/ppw-badge.svg',art+'launch-logo.svg', heroImage, belt, crowdArt, art+'backstage.webp',
  ...modules.map(module=>module[3]), ...[atlas,crown,frontier].map(item=>item.logo),
  ...[aj,booker,bret,brock,roode,bradshaw,show.segments[5].person].map(item=>item.image),
  kane.image,sterling.image,...Object.values(advice).map(item=>item[0])];
