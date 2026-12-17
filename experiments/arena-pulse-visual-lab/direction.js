// Each mask follows the existing portrait in its original image coordinate space.
// The subjects are still photographs. Entrances move the stage lighting and matte.
const mattes = new Map([
  [aj,'36 31,37 26,36 24,38 18,41 15,46 13,54 13,59 15,61 20,64 25,64 30,69 32,74 36,82 35,90 35,94 37,92 42,88 47,80 49,71 48,68 58,72 75,71 89,31 89,32 76,29 62,30 48,19 47,10 44,5 40,6 36,10 34,20 34,29 35'],
  [brock,'41 26,40 23,39 18,41 16,41 13,45 8,49 6,55 6,59 8,63 13,64 17,65 18,64 24,63 26,72 29,77 33,80 37,86 42,89 48,88 54,94 63,96 68,93 75,89 76,80 74,76 69,74 63,72 74,74 94,20 94,26 79,31 75,30 69,31 60,28 56,18 65,10 67,6 65,4 57,5 54,15 44,17 38,19 34,24 31,31 30,35 28'],
  [roode,'34 38,31 32,30 26,28 21,29 17,30 12,33 9,40 6,45 6,51 9,54 14,54 20,57 20,55 27,55 32,66 37,72 41,80 44,84 49,85 53,90 59,95 73,93 83,87 94,74 94,81 76,75 71,68 80,67 88,68 94,24 94,25 70,21 82,13 94,5 94,7 82,11 71,17 58,16 52,19 46,25 43'],
  [bradshaw,'34 28,28 27,24 24,23 20,25 17,30 16,35 17,43 8,52 8,58 16,65 15,67 20,65 24,58 28,56 38,66 43,82 46,88 61,94 78,88 88,78 94,12 94,6 89,7 76,12 52,24 47,37 39'],
  [booker,'27 0,89 0,90 15,87 29,85 40,80 45,86 54,100 63,100 100,0 100,0 52,7 49,16 36,23 18'],
  [bret,'27 32,29 27,26 20,28 14,33 8,40 5,46 3,54 4,60 6,65 11,65 19,61 31,71 34,79 39,84 54,94 64,100 73,100 94,42 90,20 85,9 82,3 65,3 51,5 44,14 38'],
  [show.segments[5].person,'36 0,67 0,76 6,80 12,83 25,82 29,84 35,81 46,76 55,82 59,83 65,100 69,100 100,0 100,0 57,11 54,21 46,22 42,17 36,17 28,21 25,23 15,28 6']
]);
function cutout(person) {
  if(!person) return '';
  const coords=mattes.get(person);
  const clip=coords?coords.split(',').map(pair=>pair.split(' ').join('% ')+'%').join(','):'0 0,100% 0,100% 100%,0 100%';
  const closeup=person===booker||person===show.segments[5].person;
  return '<div class="cutout'+(closeup?' closeup':'')+'" style="--matte:polygon('+clip+')" data-initials="'+esc(person.name)+'">'+img(person.image,person.name)+'</div>';
}
function lightRig() {
  return '<div class="rig" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';
}
function dust(count=34) {
  if(settings.quality==='low'||settings.motion) return '';
  return '<div class="confetti" aria-hidden="true">'+Array.from({length:count},(_,i)=>
    '<i style="left:'+((i*47)%101)+'%;top:'+((i*29)%95)+'%;--turn:'+i*47+'deg;--delay:'+((i*153)%950)+'ms"></i>').join('')+'</div>';
}
function plates(tier=1,angle=0,fill=100) {
  const prefix=tier+'-'+angle;
  function plate(name,classes){
    const path='plates/'+name+'.webp';
    return '<img class="'+classes+'" alt="" src="'+(embedded[path]??path)+'">';
  }
  return '<div class="plates" style="--fill:'+fill/100+'">'+
    (fill<100?plate(prefix+'-0','empty'): '')+plate(prefix+'-100','house')+
    (angle===1?'':plate('ring-'+prefix,'mat'))+'</div>';
}
function beltPlate(path=belt) {
  return '<div class="metal"><div>'+img(path,'World championship belt')+'</div></div>';
}
function network(brandData,label) {
  return '<div class="bug">'+brand(brandData)+'<b>'+esc(label)+'</b></div>';
}
function packageScene(item,look,lower,station) {
  const promo=item.promotion;
  const people=item.teams.flat();
  const names=item.teams.map(team=>'<div>'+team.map(person=>'<span>'+esc(person.name)+
    (lower?'<small>'+esc(person.stat)+'</small>':'')+'</span>').join('')+'</div>').join('<em>VS</em>');
  const title=item.title;
  const background=look===0?plates(promo===frontier?0:promo===crown?2:1,1):img('assets/mpr2-tv/'+(look===1?'the-grand-stage':'renegade-tv')+'.jpg','','venue-art');
  return '<div class="package look-'+look+' count-'+people.length+(item.belt?' for-gold':'')+'" style="--promo:'+promo.color+'">'+
    background+lightRig()+'<div class="type-wall">'+esc(look===1?'GLORY':look===2?'FIGHT':promo.name.split(' ')[0])+'</div>'+
    network(promo,station??['SATURDAY NIGHT','PAY-PER-VIEW','LIVE • RINGSIDE'][look])+
    '<div class="bill">'+(item.main?kicker('Main event'):'')+'<h2>'+esc(title)+'</h2></div>'+
    '<div class="cast">'+people.map(cutout).join('')+'</div>'+
    (item.belt?beltPlate(item.belt):'<b class="clash">VS</b>')+
    '<div class="billing">'+names+'</div><div class="rule">'+esc(item.stipulation)+'</div>'+dust(24)+'</div>';
}
function studioV2() {
  const {card,treatment,lower}=state.studio;
  return packageScene(cards[card],treatment,lower);
}
function honourV2() {
  const {moment,treatment}=state.honours;
  const [name,person,title,detail]=honours[moment];
  const titleWin=[0,1,3].includes(moment);
  return '<div class="ceremony event-'+moment+' metal-'+treatment+'">'+
    (titleWin?plates(1,0):img(art+'legacy/'+(moment===5?'boardroom':'tournaments')+'.webp','','venue-art'))+
    lightRig()+'<div class="type-wall">'+esc(['CHAMPION','RETAINED','VICTORY','421 DAYS','AWARDS','LEGACY'][moment])+'</div>'+
    '<div class="recipient">'+cutout(person)+'</div>'+network(atlas,'PPW HONOURS')+
    (titleWin?beltPlate():'')+'<div class="award-name">'+kicker(name)+'<h2>'+esc(person.name)+'</h2>'+
    '<strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small></div>'+dust(72)+'</div>';
}
function portraitV2() {
  const {person,effect,alignment}=state.portraits;
  const subject=[aj,booker,bret,brock][person];
  const light=alignment?'#ff4a35':['#36e4ff','#ffc968','#fbaad6','#e1ecfa'][person];
  return '<div class="entrance entrance-'+person+' depth-'+effect+'" style="--promo:'+light+'">'+
    plates(1,1)+lightRig()+'<div class="type-wall">'+esc(subject.name.split(' ').at(-1))+'</div>'+
    '<div class="star">'+cutout(subject)+'</div>'+network(atlas,alignment?'HEEL':'BABYFACE')+
    (person===1?beltPlate():'')+'<div class="identity">'+kicker(subject.style)+'<h2>'+esc(subject.name)+'</h2>'+
    '<p>'+esc(subject.stat)+'</p></div>'+dust()+'</div>';
}
function episodeV2() {
  const {segment,beat}=state.watch;
  const item=show.segments[segment];
  const final=segment===show.segments.length-1;
  const bug=network(show.promotion,'CHICAGO • '+(segment+1)+' / '+show.segments.length);
  const titleCard=(label,title,detail)=>'<div class="caption">'+kicker(label)+'<h2>'+esc(title)+'</h2><p>'+esc(detail)+'</p></div>';
  if(final) return '<div class="wrap-up">'+plates()+bug+'<div class="roll">'+show.segments.filter(s=>s.winner).map(s=>
    '<span>'+cutout(s.teams.find(team=>team.map(p=>p.name).join(' & ')===s.winner)[0])+'</span>').join('')+'</div>'+
    '<div class="watch-title"><h2>'+esc(item.title)+'</h2></div>'+showSummary()+'</div>';
  if(!segment) return '<div class="episode open-'+beat+'">'+plates(1,beat?1:0)+lightRig()+bug+
    (beat?titleCard(item.kind,show.name,show.venue):titleCard('The Meridian','Chicago, IL',number(show.attendance)+' in attendance'))+dust()+'</div>';
  if(item.teams&&!beat) return packageScene({...item,promotion:show.promotion,title:item.kind,main:false,stipulation:item.title},item.belt?1:0,false,'COLLISION • '+(segment+1)+' / 8');
  if(item.person) {
    const interview=segment===3;
    return '<div class="episode '+(interview?'interview':'return')+(beat?' follow-up':'')+'">'+
      (interview?img(art+'backstage.webp','','venue-art'):plates(1,1))+lightRig()+bug+
      '<div class="feature">'+cutout(item.person)+'</div>'+titleCard(item.kind,item.person.name,beat?item.moment:item.title)+
      (beat?'<div class="reaction">'+esc(item.crowd)+'</div>':'')+'</div>';
  }
  if(beat===1) {
    return '<div class="episode '+(item.interference?'run-in':'action-shot')+'">'+plates(1,item.interference?1:2)+lightRig()+bug+
      (item.interference?'<div class="feature">'+cutout([...mattes.keys()].find(person=>person.name===item.interference))+'</div>':'<div class="impact">'+
        item.teams.map(team=>cutout(team[0])).join('')+'</div>')+
      '<div class="watch-call">'+kicker(item.interference?'Interference • '+item.interference:item.kind)+
      '<strong>'+esc(item.moment)+'</strong><span>'+esc(item.crowd)+'</span></div></div>';
  }
  const winners=item.teams.find(team=>team.map(person=>person.name).join(' & ')===item.winner);
  return '<div class="episode decision '+(item.belt?'coronation':'')+'">'+plates()+lightRig()+bug+
    '<div class="victors">'+winners.map(cutout).join('')+'</div>'+(item.belt?beltPlate(item.belt):'')+
    '<div class="finish-call">'+esc(item.finish.split(' · ').at(-1))+'</div>'+
    '<div class="result-strip">'+kicker(item.titleChange?'New champion':'Winner')+'<h2>'+esc(item.winner)+'</h2><p>'+esc(item.finish)+'</p>'+
    (item.titleChange?'<strong>'+esc(item.titleChange)+'</strong>':'')+'<aside>RATING<b>'+item.rating+'</b></aside></div>'+dust(item.belt?74:22)+'</div>';
}
function newsV2(){
  const n=state.media.story;
  const [type,title,text,person,promo,docket]=wire[n];
  const split=n>=3&&n<=6;
  const podium=n===5?'<div class="press-table">'+brand(atlas)+brand(crown)+'</div>':'';
  const analyst=n===6?'<div class="versus-wall">'+brand(crown)+'<i>VS</i>'+brand(atlas)+'</div>':'';
  const imageName=['industry-news','signing','departure','press-room','press-room','press-room','ratings-war','wire'][n];
  return '<div class="desk story-'+n+'" style="--promo:'+promo.color+'">'+
    img(art+'legacy/news-'+imageName+'.webp','','venue-art')+
    '<div class="desk-cast">'+[person,...(split?[person===sterling?kane:sterling]:[])].map(p=>img(p.image,p.name)).join('')+'</div>'+
    podium+analyst+'<div class="broadcast-head"><span class="wire-bug">PPW <b>WIRE</b></span>'+kicker(type)+'</div>'+
    '<div class="desk-copy">'+(n===5||n===6?'':brand(promo))+'<h2>'+esc(title)+'</h2><p>'+esc(text)+'</p>'+
    (n===6?'<div class="rating-bars"><span style="--bar:96%">Crown <b>2.41</b></span><span style="--bar:88%">Atlas <b>2.20</b></span></div>':'')+
    (n===7?'<div class="audience-number">1.04M <small>VIEWERS</small></div>':'')+'</div>'+
    '<div class="ticker"><b>'+esc(docket)+'</b><span>'+esc(person.name)+(n===5?' & Victoria Sterling':'')+' · '+esc(promo.name)+'</span></div></div>';
}
function officeV2(){
  const {tab}=state.interface;
  const background=tab===1?plates():tab===3?img(art+'legacy/boardroom.webp','','venue-art'):'';
  const callSheet=tab===0?'<div class="call-sheet">'+brand(atlas)+'<b>SHOW CALL</b><span>01 &nbsp; OPENING BROADCAST</span><span>02 &nbsp; SINGLES MATCH</span></div>':'';
  return '<div class="office office-'+tab+'">'+background+callSheet+interfaceScene()+'</div>';
}
const directors={studio:studioV2,watch:episodeV2,honours:honourV2,portraits:portraitV2,media:newsV2,interface:officeV2};
