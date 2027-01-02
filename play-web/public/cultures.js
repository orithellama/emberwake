import {islandTowns} from './island-towns.js'
import {charterCity} from './city-charters.js'
import {hash} from './world.js'
import {shops,wards} from './districts.js'
import {localCargo} from './cargo.js'

export const relayHistory='Centuries ago the Bell Network folded space for mail, medicine and blueprints. Then the outer bells went silent. Some worlds rebuilt from salvage. Others kept their older ways. Seven years ago Lowbell fell and the last four routes began to fail. Nell took Moth out to trace the break.'

const histories=[
  ['Foxfolk','Orbital age','Our grandparents planted the orchards over a buried launch field. Vesper still sends us engines. Since Lowbell fell, the only people allowed to open the hangars are couriers and the king’s guard.'],
  ['Horned smiths','Steam age','The last parts ship brought a crate of clock hands and no fuel cells. We tore the boilers from the docks to power the mills. Nell found the old relay ticking inside one of them.'],
  ['Wingfolk','Harmonic engineering','An inventor heard two bells ringing across a gap in space. She built the first warp arch. Our choirs still tune the arches by ear, though the lowest note has been missing for seven years.'],
  ['Shades','Memory lanterns','Our elders stored their voices in lamps before the network went dark. The lanterns have begun to play new messages. The most recent is a girl tapping twice on brass.'],
  ['Reefkin','Tidal power','Our first cities sank when the relay stopped driving the pumps. We built mills that turned with the tide and returned to the drowned streets in little submarines.'],
  ['Ice bears','Geothermal age','A long winter split the landing tower. The survivors drilled to the hot springs with its mast. Our glasshouses grow enough food now to feed both heirs and their armies.'],
  ['Jackal folk','Bronze age','The brass army took our last working cell a hundred winters ago. Every shield at Red Gate has been cast from the wrecks of their machines.'],
  ['Brass automata','Mechanical age','We woke in a foundry when the orders stopped. The first law we wrote for ourselves gave every worker a winding key and a day of rest.'],
  ['Living crystal','Optical computing','The old transmissions are frozen in the shelf. We learned to read them by passing light through our hands. The regent charges a fortune for a minute of clear sunlight.'],
  ['Mothfolk','Woodcraft','The last ship brought a fever that nearly killed the singing trees. The court sealed the docks. Our buildings grow from living wood, shaped a branch at a time.'],
  ['Plantfolk','Living machines','When the relay failed, we grafted its silver threads into fruit trees. A warning can now travel from the lowest root to the farthest terrace before a raindrop lands.'],
  ['Cyborgs','Neural networks','The first masks were bolted on during a gas leak. Generations later our visors share a single view of the fen. Last night someone else looked back.'],
  ['Sky birds','Glider age','Our ancestors watched the last cargo ship climb away. Our first gliders used feathers and packing silk. These days a child can sail one across the quarry before breakfast.'],
  ['Antler folk','Oral tradition','A relay fire took every book in the capital. The old oaks remembered the readers. We teach our children to ask a tree before they trust a printed decree.'],
  ['Sun lizards','Solar fusion','Salt ate through the last reactor casing. We learned to focus the sun through towers of salt glass. Now the dynasty can turn off the power just by closing a shutter.'],
  ['Clockwork divers','Hydraulic age','Soldiers cut the power lines to the river towns. Our divers tapped the current to wind their suits. A single working sluice can keep a hospital lit all night.'],
  ['Fireflies','Lantern age','When our last star went out we spent a year in darkness. We built lantern towers to carry messages across the moor in flashes of living light.'],
  ['Harefolk','Rider clans','The army seized the relay and began opening letters. Couriers stitched names and orders into saddlecloths. Our fastest riders still travel with empty bags.'],
  ['Moon jellies','Deep sea acoustics','The old bells shattered under deep water. We grew pearls around the fragments and learned to send sound through the sea. Every shipwreck still has a voice.'],
  ['Neon synths','Memory exchange','We recorded our minds when the relay failed. The Assembly rented us new bodies to live in. Miss a payment and you wake up on a public terminal. My mother lives in the ticket machine on Line Zero.']
].map(([species,era,history])=>({species,era,history}))

// The first four courts govern the story worlds. Following entries use the
// permanent survey slot, never the borrowed terrain palette or visit order.
const cultures = [
  ['Orchard Pact','Gilt Company','Keepers of the Seed','pear',
    'We bury a pear pip for each child. Their first harvest belongs to the next family to arrive.',
    'The king wants a count of all the trees. My aunt keeps moving the saplings across the border.',
    'Elm Luma Jun Hedda Ori Ivo Linn Wren Reed Sorrel Finch Puck Dot May','Pippin Branch Wold Briar Quince Thorne'],
  ['Furnace League','Ash Corsairs','The Undying Coal','anvil',
    'Before a wedding we carry a coal from each family hearth. The couple must cook their first supper over both.',
    'The forge masters want the night shift back. Half the town still hears the old shift bell in their sleep.',
    'Emna Kord Ferris Bess Rook Arla Ott Vale Brin Dross Tul Cora Grit Enna','Kiln Brass Tongs Flint Soot Ember'],
  ['Choir of Glass','Cloudbreakers','The Seventh Voice','wing',
    'When six singers take the high note, the wind through the empty seventh arch answers for those we lost.',
    'A chorus can veto the council here. Yesterday the apprentices sang a tax bill down in three minutes.',
    'Ari Lark Ysol Iri Alta Esme Eon Mera Ciel Fenn Tavi Zia Gala Penn','Plume Gale Eyrie Alto Dove Lyre'],
  ['Quiet Court','Pale Banner','The Unlit Star','eclipse',
    'We darken one lantern at supper. Anyone coming out of the night knows there is a seat for them.',
    'The court scrapes names off the prison doors. We have started sewing them into our cuffs.',
    'Noor Veil Alis Etta Mara Nox Lux Rune Dusk Mio Ira Oris Neri Edda','Shade Hush Moth Umber Eclipse Vesper'],
  ['Crown of the Shallows','Keel Lords','Choir of Shells','shell',
    'We whisper each birth into a shell. Divers lay it in the nursery where the turtles hatch.',
    'The queen banned iron anchors over the reef. My uncle ties up to a whale now. Sometimes he wakes up abroad.',
    'Nalu Kea Tali Mako Oru Anu Kiri Pau Lani Nia Alon Rima Eko Una','Conch Foam Ray Fin Spray Keel'],
  ['Rimehold Crown','White March','Order of the Thaw','snowflake',
    'We keep the last snow of winter wrapped in wool. The first child to melt it names the spring.',
    'Two princes claim the hot springs. The gardeners ran a pipe under both their thrones to heat the nursery.',
    'Freya Esk Nils Ylva Eira Dag Sila Jori Liv Hald Skye Venn Asa Tarn','Drift Hart Rime Pike Fell Frost'],
  ['Amber Throne','Brass Army','Pilgrims of the Cairn','spear',
    'Each soldier owes the fallen one stone. The cairns hold friends and strangers from both armies.',
    'The marshal counts spears at dawn. We count the families who make it through Red Gate before dusk.',
    'Zahra Samir Adil Layla Karim Sana Jala Rafi Tala Nuri Salma Idris Yara Amal','Ochre Silt Gate Dune Vane Sun'],
  ['Nine Foundries','Red Riveters','Temple of the Great Wheel','gear',
    'We leave a tooth out of every temple gear. Even the sacred wheel needs a moment to rest.',
    'Eight foundries voted to seal the lower works. The ninth still has people down there.',
    'Gage Pia Odo Ada Weld Cato Bo Jin Ara Nel Dex Ida Bram Bea','Cog Piston Coil Bell Clasp Axle'],
  ['Prism Regency','Glass Knives','The Divided Light','prism',
    'A child looks through an opal on naming day. The first color they see becomes their household banner.',
    'Our regent divided one crown into seven gems to quiet the heirs. Now each heir wants the other six.',
    'Olia Ves Lio Aya Dia Cal Iona Kai Zuri Mira Theo Isa Uma Ila','Violet Prism Clarity Pearl Facet Gleam'],
  ['Court of Boughs','Rootbound','Grove of Bells','bell',
    'We hang a bell on each tree before we cut it. If another tree answers, we put our axes away.',
    'The court sent a sawmill to Leafsong. The grove rang until the builders carried it back.',
    'Alder Yew Fern Fernal Finch Rowan Maple Hazel Sylvan Oak Tansy Ivy Sedge Hollis','Bark Root Knot Willow Sap Chime'],
  ['Rain Crown','Dry Fleet','Order of First Rain','leaf',
    'We gather the first rain in a folded leaf. It goes to the driest tree on the terrace.',
    'The palace bought every fruit boat this year. We sent the harvest downriver in baskets tied to ducks.',
    'Miri Bao Rin Fia Sol Asha Poli Dew Tin Rai Mei Koa Lea Hali','Plum Bloom Fern Creek Lime Fig'],
  ['Violet Assembly','Sump Kings','House of the Mirror','mirror',
    'We face our mirrors toward the fen at dawn. The reflection gets to leave the house before we do.',
    'The assembly promised free filters. Ask the workers on Filter Row what a promise tastes like.',
    'Vela Ibis Iris Leda Nico Oz Elin Nami Rhea Jan Circe Lise Fen Kora','Reed Mist Glass Haze Iris Vale'],
  ['Ivory Throne','Chalk Miners','The Floating Temple','crown',
    'We release a stone at a funeral. Those that rise are said to build the next floor of the temple.',
    'The queen taxed every stone that touched the road. The miners carry theirs overhead on strings.',
    'Ivo Opal Maia Cleo Isen Elea Asa Io Ruen Dove Fira Quill Hal Olin','Arch Pillar Chalk Sky Vault Wing'],
  ['Hollow Parliament','The Mute','Keepers of the Last Word','antlers',
    'Every oak holds a last word. We sit under the branches in silence until a voice finds us.',
    'Parliament meets among the old trees so the dead can vote. I have heard a few change their minds.',
    'Briar Mora Sable Nyx Crow Fenn Aster Dell Lune Oren Gray Moss Bram Sybil','Horn Wood Owl Stag Hollow Thorn'],
  ['Helio Dynasty','Salt Eaters','Priests of Noon','sun',
    'At noon we turn our masks toward the sun. The salt on the glass traces the path of the next storm.',
    'The dynasty owns the shade under every public roof. We wear very wide hats.',
    'Surya Mina Ram Devi Jai Ravi Neel Om Anya Tara Zoya Priya Kiran Arin','Flare Noon Salt Halo Bright Flax'],
  ['Copper Principality','Red Standard','The Two Banks','anchor',
    'We float a copper cup downstream. Whoever catches it promises shelter to someone from the opposite bank.',
    'The prince burned the bridges. Every night the fishers lash their boats together so the nurses can cross.',
    'Mila Vas Rada Ilya Olek Lena Sasha Nika Yuri Vera Dima Anka Luka Zora','Lock Oar Rush Span Ford Tiller'],
  ['Wickspire Crown','Ash Riders','The Everlight','lantern',
    'A lantern passes from hand to hand all night. Whoever carries it must walk the next stranger home.',
    'Our sovereign wears a crown of candle stubs. When the last one goes out we choose another keeper.',
    'Nellie Lux Joss Pim Beryl Lumen Aster Wynn Elio Ash Olan Tess Kit Sora','Wick Glow Spark Moss Ember Dell'],
  ['Saffron Khanate','Iron Banner','The Woven Path','loom',
    'We braid a ribbon for each rider who leaves. Only the rider may untie it on the way home.',
    'The khan ordered new flags. The weavers sent blankets instead. The patrols sleep better now.',
    'Altan Saran Erka Boro Tana Bayar Anar Od Elen Zaya Nara Saru Oyu Tem','Silk Knot Reed Grass Mane Kite'],
  ['Pearl Duchies','Black Sail','Pilgrims of the Deep Moon','moon',
    'We light a pearl beneath the sea for each lost ship. On a clear night the seabed looks like the sky.',
    'The dukes collect a toll for lighthouse oil. Divers found the last three barrels in a wreck still sealed.',
    'Nacre Rill Cela Aki Neru Pel Ora Ula Sil Teth Nori Nim Aera Umi','Tide Abyss Reef Wake Shell Brine'],
  ['Signal Assembly','Null Choir','Church of the Last Signal','circuit',
    'At midnight we cut the lights for a minute. If someone you love is missing, tune your radio to the sound of rain.',
    'The Assembly says all seats were filled at the last vote. I counted the living. Half the seats were empty.',
    'Lux Sera Byte Kit Ryn Yu Kade Enna Sol Iko Nix Ro Vee Vega','Pulse Prism Flux Arc Phase Trace']
].map(([kingdom,rival,faith,emblem,custom,rumor,names,houses],id)=>({
  id,...histories[id],kingdom,rival,faith,emblem,custom,rumor,names:names.split(' '),houses:houses.split(' ')
}))
export const culture=z=>cultures[Number.isInteger(z.frontier)?4+z.frontier:z.r]||cultures[0]
export const civicPlace=z=>(!z.inside||z.shop)&&(z.type==='harbor'||wards.includes(z.type))

// The capital feeds the provincial army. Border companies maintain their
// own banner and shrine, including when a market falls to the rival court.
const regiments=[
  'Pearl Lancers','Coal Legion','Sky Dragoons','Lamp Wardens',
  'Reef Marines','Icebound Guard','Amber Spears','Crucible Corps','Mirror Guard','Thorn Rangers',
  'Monsoon Guard','Violet Watch','Cloud Lancers','Ash Riders','Sun Guard','Canal Fleet',
  'Lantern Corps','Saffron Riders','Pearl Divers','Relay Guard'
]
const orders={
  desert:['Dune Riders','Well of Noon','The first water drawn each dawn goes to travellers.'],
  tundra:['Rime Guard','White Hearth','We leave one fire burning through the longest night.'],
  forest:['Longbows','Oak Circle','A sapling marks the grave of every ranger.'],
  rainforest:['River Scouts','Temple of Rain','We pour the first rain of the season over the old river stones.'],
  highlands:['Stone Guard','Cairn Keepers','Each traveller adds a stone to the pass.'],
  badlands:['Ash Legion','Ember Vigil','Our altar holds a coal from the last eruption.'],
  obsidian:['Black Shields','Glass Shrine','We read the stars in a mirror of black glass.'],
  sulfur:['Vent Wardens','The Yellow Flame','The vents feed the lamps in our sanctuary.'],
  wetlands:['Reed Spears','Ferry Keepers','A floating lantern guides each soul across the marsh.'],
  coast:['Marines','Tidal Choir','We sing for returning ships at low tide.'],
  meadow:['Pikemen','Chapel of Bread','Every oven sends its first loaf to the hungry.'],
  elfwood:['Night Watch','The Veiled Moon','We leave night flowers at the gate for lost children.']
}
export function cityOrder(z){
  if(z.folk){
    const {army,faith,custom}=islandTowns[z.folk]
    return {army,faith,custom}
  }
  const c=culture(z),local=orders[z.biome]
  if(local&&(z.type==='borough'||z.type==='hamlet'||charterCity(z))){
    return {army:local[0],faith:local[1],custom:local[2]}
  }
  return {army:regiments[c.id],faith:c.faith,custom:c.custom}
}

// The columns line up with the seven work schedules in town.js.
const trades=[
  ['Glassblower','Ferryman','Gardener','Trail guard','Tinkerer','Cartographer','Bellsmith'],
  ['Kiln glazier','Coal bargeman','Ash gardener','Boiler guard','Steam fitter','Mine surveyor','Gong maker'],
  ['Halo blower','Sky pilot','Cloud gardener','Stair guard','Arch tuner','Wind reader','Choirmaster'],
  ['Lamp caster','Night ferrier','Mourner','Watch keeper','Lantern mender','Star reader','Chime keeper'],
  ['Pearl cutter','Skiff pilot','Coral tender','Reef warden','Pump diver','Channel marker','Shell singer'],
  ['Ice glazier','Sled driver','Glasshouse grower','Snow scout','Pipe fitter','Drift tracker','Thaw caller'],
  ['Lens maker','Caravan guide','Cairn keeper','Gate sentry','Bronzesmith','Dune tracker','War herald'],
  ['Gauge maker','Lift operator','Moss farmer','Pit watch','Key cutter','Tunnel mapper','Shift caller'],
  ['Prism cutter','Shelf runner','Crystal grower','Lens guard','Light engineer','Ray tracer','Resonator'],
  ['Amber worker','Canopy guide','Grove keeper','Tree warden','Woodwright','Trail finder','Bell keeper'],
  ['Dew catcher','Raft pilot','Fruit grafter','Terrace guard','Root splicer','Rain reader','Storm caller'],
  ['Visor maker','Mist pilot','Filter grower','Sump guard','Nerve surgeon','Mist surveyor','Alarm fitter'],
  ['Goggle maker','Glider pilot','Sky farmer','Quarry guard','Wingwright','Cliff mapper','Cloud caller'],
  ['Lantern maker','Dusk guide','Oak tender','Hollow warden','Archive keeper','Root mapper','Voice keeper'],
  ['Salt glazier','Sand pilot','Shade grower','Tower watch','Sun engineer','Shadow reader','Noon caller'],
  ['Porthole maker','Barge pilot','Reed keeper','Bridge guard','Sluice diver','Bank surveyor','Ferry caller'],
  ['Wick setter','Moor guide','Wax tender','Light keeper','Tower fitter','Wayfinder','Signal keeper'],
  ['Bead maker','Post rider','Dye grower','Banner guard','Loom mender','Steppe guide','Truce herald'],
  ['Pearl shaper','Reef pilot','Kelp tender','Wreck guard','Hull mender','Depth reader','Echo diver'],
  ['Holographer','Rail pilot','Roof farmer','Grid patrol','Memory surgeon','Line tracer','Radio host']
]
const errands=['Pip','Orra','Kit','Rue']
const envoys=[null,['Forgemaster','Watch chief'],['Cantor','Scout'],['Chancellor','Warden']]
const offices={king:'Steward',guard:'Captain',lunar:'Oona',watch:'Marshal',navigator:'Pilot',broker:'Broker'}

// The sovereign has occupied the twelfth place in the original capital
// roster. Keep that identity independent of later additions to the square.
export function capitalRuler(z){
  const c=culture(z)
  if(!c.id)return 'King Orren'
  const district=hash(z.seed,c.id,z.i,z.j,0,0,0)
  const title=Number.isInteger(z.frontier)?offices.king:envoys[z.r][0]
  return title+' '+c.names[(district+11)%c.names.length]
}

// Keep a distinct cast at each address without serializing generated data.
// A room's coordinate and seed are shared with its neighbours, so the door
// also participates in identity. Do not consume the world's random stream.
export function dressCitizens(z,door){
  const community=islandTowns[z.folk]
  const c=culture(z)
  const district=hash(z.seed,c.id,z.i,z.j,1+shops.indexOf(z.shop),door?.x||0,door?.y||0)
  let slot=0
  for(const o of z.objects){
    if(!['villager','angel','king','guard','lunar'].includes(o.kind))continue
    if(o.civic||o.slayerMaster||o.employee!==undefined)continue
    const variant=hash(district,slot,801)
    const office=o.station||o.role
    const personal=c.names[(district+slot)%c.names.length]
    const family=c.houses[variant%c.houses.length]
    let name=personal+' '+family
    if(!c.id&&!z.inside&&z.type==='harbor'&&o.resident)name=o.resident===2?'Luma':'Ivo'
    if(!Number.isInteger(z.frontier)){
      if(o.kind==='villager'&&z.type==='village'&&!z.inside&&!o.resident&&!o.smith&&!o.merchant)name=errands[z.r]
      if(office==='guard')name=z.r?envoys[z.r][1]+' '+personal:'Captain Ives'
      if(office==='lunar')name='Oona'
    }
    if(office==='king')name=capitalRuler(z)
    else if(office&&offices[office]&&(Number.isInteger(z.frontier)||o.station))name=offices[office]+' '+personal
    o.citizen={id:c.id,variant,name}
    if(o.resident)o.citizen.trade=trades[c.id][(o.resident-1)%7]
    if(community){
      const {names,houses,work}=community
      name=names[(district+slot)%names.length]+' '+houses[variant%houses.length]
      o.folk=z.folk
      Object.assign(o.citizen,{name,folk:z.folk})
      if(o.resident)o.citizen.trade=work[(o.resident-1)%work.length]
    }
    if(o.resident||o.kind==='angel'||o.kind==='king'||o.role==='guard')o.prompt='Talk to '+name
    if(o.sentry){
      o.citizen.trade=cityOrder(z).army
      o.prompt='Talk to '+name+' · City guard'
    }
    if(o.merchant)o.prompt='Trade with '+name
    if(o.smith)o.prompt='Craft with '+name
    slot++
  }
  const sovereign=z.objects.find(o=>o.kind==='king')?.citizen
  if(sovereign)for(const o of z.objects)if(o.kind==='palace'){
    o.citizen=sovereign
    o.prompt='Audience with '+sovereign.name
  }
}

export function speakerFor(o,role,variant=o?.v){
  const citizen=o?.citizen
  return {name:citizen?.name,role,variant,citizen}
}

// Local temples share the daily limit with street worshippers. The gift
// is the world's own export, so the ritual cannot create free training.
export function customs(game,speaker,back){
  const s=game.s,c=culture(s),a=s.realms?.[s.r],good=localCargo(s)
  const day=Math.floor(s.minutes/1440),record=game.p
  const rival='the '+c.rival.replace(/^The /,'')
  const status=a?.war?'We are at war with '+rival+'.':a?.pact>a?.beat?'Our truce with '+rival+' still holds.':c.rumor
  const order=cityOrder(game.zone)
  const text=order.custom+'\n\n'+c.kingdom+' · '+status
  const options=[['Our history',()=>{
    const again=['Back',()=>customs(game,speaker,back)]
    game.dialog(c.species+' · '+c.era,c.history,[
      ['The Bell Network',()=>game.dialog('The Bell Network',relayHistory,[again],{speaker})],again
    ],{speaker})
  }]]
  if(a&&record&&record.offering!==day){
    options.push(['Offer 1 '+good.name,()=>{
      if(game.s!==s||game.p!==record||record.offering===day||Math.floor(s.minutes/1440)!==day)return
      const say=body=>game.dialog(order.faith,body,[['Back',back]],{speaker})
      if(!s.bag[good.id])return say('Bring one '+good.name+' from the local market or gather it here.')
      if(a.rep>=100)return say('You already have our highest standing. Keep your gift.')
      game.gain(good.id,-1)
      record.offering=day
      const bonus=Math.min(2,100-a.rep)
      a.rep+=bonus
      game.emit('save')
      say('Your gift is accepted.\n'+a.name+' standing +'+bonus+' · '+a.rep+' total')
    }])
  }
  options.push(['Back',back])
  const hint=record?.offering===day?'Your gift has been received. Come back tomorrow.':'One daily offering earns up to 2 standing.'
  game.dialog(order.faith,text+'\n\n'+hint,options,{speaker})
}

export function localVoice(game,o,text,choices=[]){
  const c=culture(game.s),speaker=speakerFor(o,o.role||o.kind)
  if(!speaker.name)speaker.name=o.kind==='angel'?'Keeper of the gate':'Local voices'
  const speak=()=>game.dialog(speaker.name,text+'\n\n'+c.rumor,[
    ...choices,
    ['Faith & crown',()=>customs(game,speaker,speak)],
    ...(civicPlace(game.zone)?[['Village',()=>game.emit('panel','village')]]:[]),
    ['Goodbye',()=>{}]
  ],{speaker})
  speak()
}
