// Eight stone ramps, from the occlusion line to a sunlit bevel. Each is
// tinted with its world's ambient light by the native terrain painter.
export const cliffColors=[
  '231933 392039 5a2944 803a53 a24f5b c87263 eea675 ffdca0', // rose shale
  '181a32 25243c 32354a 494657 615665 827077 b3977e f3d5a1', // forest basalt
  '301d30 4c2632 743638 9f4c38 be663e df874b f7b960 ffe7a3', // red sandstone
  '141932 24293f 303853 3f5265 546776 6b8481 96afa0 e2edb3', // river slate
  '211833 34213e 50314d 6b415b 86596c a7787a d9a17d fdd697', // highland granite
  '151e32 252940 383c51 505365 696976 908782 bcb28f ffe2aa', // coastal limestone
  '21162b 361b2e 542633 773335 984638 c6653e ef8e41 ffd473', // scorched rock
  '1c1935 2a2750 3a3967 505284 6975a6 91a1c7 bfd8e9 f1ffff', // frozen gneiss
  '251934 392443 573953 795466 a37974 c69879 e7b979 ffe4a2', // worn steps
  '21303a 283e43 275751 367463 549573 79af76 b2d88b f1f3ab', // hanging moss
  '392034 5b2a38 8c3846 ae4a54 d46063 e97f71 fca780 ffe696', // red grasses
  '332642 4b3860 675985 847db0 a4a6d9 c5d9f4 e2f7ff fffffa', // snow
  '402335 693333 98483c b96340 d0864a f2aa59 fcd180 fff3ba', // sandy rim
]
const stone=144,steps=208,moss=216,rose=224,snow=232,sand=240
const caps=[rose,moss,sand,moss,sand,moss,rose,snow]
const {abs,min,max,floor}=Math

// An irregular repeat of cracked columns. A projecting shelf, broken
// corner and slanting joint share a dark seam with the next column.
const stonework=[
  '144443322125444432223336544443221',
  '144433322125544432222336544443321',
  '154433322215554443222236654433321',
  '155443332211554443322226554433221',
  '155443332221544443322222654433221',
  '155444332221544443322211155443221',
  '154444432221544443322165511155221',
  '154444432221544443221655433211111',
  '114444332215554443216554433221541',
  '141444332155444433216544433221541',
  '144111111555444332216544432221541',
  '144655543211444332215554432221541',
  '144555433222114332215554433221541',
  '144554433222561111116554433221541',
  '144554332222465554455154433221541',
  '145543332222455544433215443221541',
  '155543322222155544433221443221541',
  '155543322222155444333222111111541',
  '155543322221554443332221165554441',
  '155443322211554443322216555444431',
  '154443322115544433322165554444321',
  '154443322125544433221655444443321',
  '154443322125544433221655444433321',
  '144443322125544433222165444433321',
].map(row=>Uint8Array.from(row,Number))

// Tufts over the lip, with two longer roots or icicles between shelves.
const fringe=Uint8Array.from('000112100000015210000000111000101200000136300110',Number)
const shelf=[
  '99966659999',
  '96675555599',
  '55554444329',
  '14433322211',
  '91122211109',
  '99900000999',
].map(row=>Uint8Array.from(row,Number))

// A negative value keeps the original ground. A caller packing terrain
// metadata can tag the actual wall pixels without guessing from their
// colours. The same stone palette also appears in low, walkable edging.
export function cliffInk(seed,x,y,kind,elevation,above,path,shade,rough,a,b,c,d,u,v,g,k,wall=0){
  if(elevation<-.12&&above<-.12)return -1
  const dx=(b.height-a.height)*(1-v)+(d.height-c.height)*v
  const dy=(c.height-a.height)*(1-u)+(d.height-b.height)*u
  const z=a.height+(b.height-a.height)*u+dy*v
  // Each contour gets its own lip and projected, south-facing drop. Use
  // the smooth lattice height to keep the rim continuous through the grain.
  // A narrow outcrop can fit entirely between the two endpoints. Its
  // intermediate sample keeps the foot attached to the crest.
  const middle=g?(g.height+(k.height-g.height)*u)*(1-v)+(a.height+(b.height-a.height)*u)*v:above
  const drop=max(above,middle)-z,grade=min(.024,.006+abs(dx)*.055+abs(drop)*.034)
  const projected=min(.217,max(0,drop))
  const level=max(0,Math.ceil(z/.24)*.24)
  if(z<0&&level-z>projected+grade*3.2)return -1
  const depth=(level-z)/grade
  const height=projected/grade
  const cap=(z-level+.24)/grade
  const body=stone+kind*8
  const steep=height>=4
  if(path<0){
    if(depth>height||!steep)return -1
    const tread=(y%5+5)%5
    const joint=(x+floor(y/5)*7)%15===0
    if(path> -2.6)return steps+(path> -1.4?0:5)
    return steps+(tread===0?1:tread===1?6:tread===2?joint?3:5:tread===3?4:2)
  }
  const lip=caps[kind]
  if(level>0&&cap<3.2){
    return lip+(cap<.67?2:cap<1.8?7:shade>.22?6:5)
  }
  if(depth>height+3.2)return -1
  if(depth>=height){
    const foot=depth-height
    if(height<1)return foot<1?body+1:foot<2?body+3:-1
    return foot<1.05?body:foot<2.2?body+1:lip+2
  }
  // Only the projected drop is solid. Leave the top, low slopes, the
  // contact shadow below the wall, and the carved stairs open to travel.
  const face=steep?wall:0
  const tuft=fringe[((seed+x+floor(y/48)*13)%48+48)%48]
  const overhang=height>6?tuft*(lip===sand?.4:1):0
  if(depth<1.5+overhang){
    if(overhang>1&&depth>1)return face|lip+(lip===snow?6:depth>overhang?2:4)
    return face|lip+(depth<.75?5:2)
  }
  if(depth<2.5+overhang||height-depth<1)return face|body
  const sx=((x+seed)%33+33)%33,sy=((y+floor((x+seed)/33)*13)%24+24)%24
  if(height>8&&sx>=2&&sx<13&&sy>=8&&sy<14){
    const shelfTone=shelf[sy-8][sx-2]
    if(shelfTone<8)return face|(shelfTone>=5?lip:body)+shelfTone
  }
  const light=dx>.044?1:dx<-.054?-1:0
  let tone=stonework[sy][sx]
  if(depth<4||depth>height*.75)tone--
  if(tone>1)tone+=light
  if(rough>.45)tone++
  return face|body+max(0,min(7,tone))
}
