// Each action has a release and a landing. Filter sweeps give the weapon
// its texture, and short, inharmonic resonances model metal, glass and wood.
// The caller supplies the same Web Audio envelopes used by footsteps.
export function combatSound({combat,rank=1,wand,hit,special},emit) {
  const pitch=(.965+.07*Math.random())*(wand ? 1.24 : 1)*(special ? .87 : 1)*(1-.034*(rank-1))
  const time=(wand ? .78 : 1)*(special ? 1.14 : 1)*(1+.032*(rank-1))
  const volume=(hit ? .84 : 1)*(wand ? .91 : 1)
  function layer(type,from,to,duration,gain,delay=0,rise=.002,q){
    emit(type,from*pitch,to*pitch,duration*time,gain*volume,delay*time,rise*time,q)
  }
  const noise=(...a)=>layer('noise',...a)
  const tone=(...a)=>layer('sine',...a)
  const buzz=(...a)=>layer('triangle',...a)
  const ring=(hz,duration,gain,delay=0)=>tone(hz,hz*.98,duration,gain,delay)
  // Irregularly spaced grit, sparks and fragments with separate resonances.
  function debris(count,hz,span,gain){
    for(let i=0;i<count;i++){
      const f=hz*(.7+Math.random()*.78)
      noise(f,f*.41,.028+.041*Math.random(),gain,(i+Math.random())*span/count,.001,1.8)
    }
  }
  if(!hit){
    if(wand)tone(1970,3620,.08,.047)
    if(special){
      noise(150,1500,.21,.21,0,.059)
      tone(129,43,.37,.095,.068)
    }
    if(rank>=4)tone(206,67,.23,.064,.04)
  }
  switch(combat){
    case 'sword':
    case 'saber':
    case 'dagger':{
      const short=combat==='dagger',heavy=combat==='saber'
      const size=short ? .58 : heavy ? 1.33 : 1
      if(hit){
        const t=.04*size
        noise(3540,444,.089*size,.26,t)
        tone(284,78,.128*size,.128,t)
        ring(1560/size,.21*size,.058,t)
        ring(2610/size,.136*size,.029,t+.004)
      }else{
        noise(440/size,4780,.15*size,.32,0,.038*size)
        noise(3400,430/size,.135*size,.21,.043*size)
        if(short)ring(2300,.063,.031,.012)
        if(heavy)buzz(330,72,.21,.093,.035,.02)
        if(special)noise(4240,490,.21,.27,.13,.046)
      }
      break
    }
    case 'axe':
    case 'pick':
      if(hit){
        tone(248,61,.166,.17,.039)
        noise(1960,210,.13,.34,.039)
        if(combat==='pick')ring(1760,.34,.076,.04)
      }else{
        noise(256,1480,.178,.36,0,.053)
        if(combat==='pick')ring(975,.079,.033,.04)
      }
      break
    case 'bow':
    case 'longbow':
    case 'crossbow':{
      const bolt=combat==='crossbow',long=combat==='longbow'
      if(hit){
        noise(2720,310,.111,.34)
        tone(bolt?200:long?245:327,64,long ? .19 : .15,.128)
        buzz(bolt?760:570,bolt?612:451,.1,.042,.021)
      }else{
        // Snap of the string followed by its vibration and the fletching.
        const string=bolt?760:long?276:430
        noise(4900,1710,.055,.31)
        buzz(string,string*.47,long ? .23 : .14,.103,.006)
        tone(string*1.9,string*.91,.153,.055,.008)
        noise(1240,3980,long ? .33 : .185,.139,.02,.039,1.6)
        if(bolt){
          noise(1740,710,.116,.23,.19)
          ring(1030,.08,.047,.23)
          noise(4100,650,.094,.198,.306)
        }
      }
      break
    }
    case 'gun':
    case 'rifle':
    case 'scattergun':
      if(hit){
        noise(5200,710,.087,.259)
        tone(327,67,.102,.099)
        if(combat==='rifle')tone(1750,760,.178,.062,.018)
        if(combat==='scattergun')debris(3,2320,.092,.18)
      }else if(combat==='rifle'){
        noise(6920,129,.27,.42)
        buzz(2530,227,.177,.137)
        tone(170,34,.346,.193)
        noise(1780,155,.35,.192,.094,.02)
        ring(1341,.256,.035,.136)
      }else if(combat==='scattergun'){
        noise(3140,110,.33,.475)
        tone(249,49,.245,.179)
        debris(4,2530,.077,.17)
        noise(1240,405,.145,.212,.212)
        noise(3430,475,.102,.227,.281)
      }else{
        noise(5310,485,.09,.302)
        buzz(1220,110,.126,.156)
        tone(210,49,.15,.146)
        tone(704,163,.092,.055,.048)
      }
      break
    case 'arc':
      noise(hit?3820:660,hit?910:4400,.21,.186,0,.025)
      tone(hit?1380:269,hit?170:1310,.22,.092)
      buzz(hit?1910:681,hit?640:1710,.194,.047,.03)
      break
    case 'air':
      noise(hit?3700:510,hit?380:5390,.23,.34,0,.039)
      noise(hit?1600:990,hit?520:2660,.232,.207,.035,.05,5)
      tone(hit?352:497,hit?96:1090,.166,.048,.016,.025)
      break
    case 'water':
      noise(hit?4070:420,hit?420:2670,.31,.29,0,hit ? .005 : .042)
      noise(1380,341,.264,.27,.028,.036)
      for(let i=0;i<3;i++){
        const f=(hit?410:260)+171*i+Math.random()*130
        tone(f,f*1.92,.079,.078,.027+.057*i,.007)
      }
      break
    case 'earth':
      tone(hit?211:126,42,.279,.177)
      noise(hit?1190:360,hit?210:1430,.312,.335,.01,.016)
      buzz(83,49,.321,.094,.049)
      debris(4,hit?970:1770,.205,.26)
      break
    case 'lightning':
      noise(6330,581,.093,.356)
      buzz(hit?1240:531,hit?102:3410,.083,.099)
      debris(4,4800,.138,.256)
      if(hit)tone(149,39,.327,.16,.042)
      break
    case 'fire':
      noise(hit?2250:260,hit?237:2400,.32,.425,0,hit ? .004 : .034)
      noise(3130,660,.274,.18,.044,.034)
      tone(hit?183:95,hit?55:257,.206,.111,.011,.015)
      debris(rank>1?4:2,4170,rank>1 ? .317 : .18,.15)
      break
    case 'ice':
      noise(4360,1290,.148,.21)
      ring(hit?1430:1760,.296,.064)
      ring(hit?2770:3120,.236,.039,.014)
      noise(1780,4610,.277,.17,.032,.058)
      if(hit)debris(3,4910,.166,.167)
      break
    case 'death':
      // Inward breath, then a low beating resonance as the life drains.
      noise(hit?350:1540,hit?1280:147,.44,.245,0,.082,2.3)
      tone(hit?142:421,hit?59:124,.461,.094,0,.038)
      tone(hit?150:430,hit?54:129,.49,.072,0,.041)
      buzz(hit?364:193,hit?70:96,.31,.066,.039,.037)
      break
    case 'hell':
      buzz(hit?176:94,hit?44:227,.343,.149)
      noise(710,114,.466,.404,.02,.059)
      noise(1460,260,.274,.215,.113)
      debris(3,1070,.26,.221)
      if(hit)tone(140,48,.361,.132,.094)
      break
    case 'heaven':
      noise(1240,5380,.43,.145,0,.083)
      ring(hit?944:1129,.452,.06)
      ring(hit?1331:1627,.5,.046,.009)
      tone(hit?890:615,hit?190:1250,.264,.072,.027,.039)
      break
  }
}
