import {mantle} from './heraldry.js'
import {pastureCow} from './pasture.js'
import {bloomActors} from './bloomreach.js'
import {hellBeast} from './hell-beast.js'
import {inks} from './gear.js'
import {uniformHead} from './regalia.js'
import {outfit,helmTint,crown,greaves,tunic,necklace,jewelry,weaponTint,fittings} from './outfit.js'

// All coordinates are native sprite pixels. The renderer owns scaling and shadows.
const paint = {
  N: '#17152e', D: '#251933', P: '#452a53', V: '#69517b', L: '#9a82a3', W: '#fff9df',
  I: '#ffe9bb', S: '#dfaca2', M: '#a46b7c', R: '#f55251', A: '#ff9261', B: '#a53653',
  Y: '#ffcf36', F: '#fff28a', O: '#e7772a', H: '#8f4152', U: '#433e82', J: '#656bb3',
  T: '#6cf5ed', C: '#fbffff', G: '#259fae', K: '#275475', Z: '#a4f5ff',
  q: '#783c9f', p: '#b764d5', l: '#ffadfa', j: '#624066', h: '#8f575c', t: '#c7865a',
  i: '#efb66a', s: '#50aa90', g: '#206165', m: '#b8ffbd'
};

// Painted accents stay hand placed. A shared rim palette gives the exposed
// top planes a warm light and the undersides a cool bounce. Resolve these
// while baking each enemy cel, never by reading back a live canvas.
const rim=new Map()
function edgeTone(color,sun){
  let pair=rim.get(color)
  if(!pair){
    const n=parseInt(color.slice(1),16)
    const mix=(to,a)=>{
      const channel=k=>Math.round(((n>>k)&255)*(1-a)+((to>>k)&255)*a)
      return '#'+(channel(16)*65536+channel(8)*256+channel(0)).toString(16).padStart(6,'0')
    }
    pair=[mix(0x262041,.29),mix(0xffefc4,.32)]
    rim.set(color,pair)
  }
  return pair[sun?1:0]
}
export function creatureSurface(width,height,reverse){
  return surface(width,height,reverse,true)
}
export function surface(width, height, reverse, shade=false, offsetX=0, offsetY=0) {
  const cells = new Array(width * height);
  const put = (c, x, y) => {
    x+=offsetX;y+=offsetY
    if (x >= 0 && x < width && y >= 0 && y < height) cells[y * width + x] = paint[c] || c;
  };
  function box(c, x, y, w = 1, h = 1) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(c, i, j);
  }
  function line(c, ...points) {
    for (let p = 2; p < points.length; p += 2) {
      const x = points[p-2], y = points[p-1], dx = points[p] - x, dy = points[p+1] - y;
      const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
      for (let t = 0; t <= steps; t++) put(c, x + Math.round(t * dx / steps), y + Math.round(t * dy / steps));
    }
  }
  function poly(c, ...coords) {
    let min = height, max = 0;
    for (let k = 1; k < coords.length; k += 2) {
      min = Math.min(min, coords[k]);
      max = Math.max(max, coords[k]);
    }
    for (let y = min; y < max; y++) {
      const cuts = [];
      for (let k = 0; k < coords.length; k += 2) {
        const next = (k + 2) % coords.length;
        const a = coords[k+1], b = coords[next+1];
        if ((a <= y) !== (b <= y)) cuts.push(coords[k] + (coords[next] - coords[k]) * (y - a) / (b - a));
      }
      cuts.sort((a,b) => a-b);
      for (let k = 0; k + 1 < cuts.length; k += 2) {
        for (let x = Math.round(cuts[k]); x <= Math.round(cuts[k+1]); x++) put(c, x, y);
      }
    }
    line(c, ...coords, coords[0], coords[1]);
  }
  function oval(c, x, y, rx, ry) {
    for (let j = -ry; j <= ry; j++) {
      const span = Math.round(rx * Math.sqrt(1 - (j / ry) ** 2));
      box(c, x - span, y + j, 1 + 2 * span);
    }
  }
  function stamp(x, y, art, colors = {}) {
    art.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch !== '.') put(colors[ch] ?? ch, x+i, y+j);
    }));
  }
  function finish() {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let color = cells[i];
      if (!color && !(cells[i-width] || cells[i+width] || (x && cells[i-1]) || (x < width-1 && cells[i+1]))) continue;
      if (shade && color && color!==paint.N && color!==paint.D && color!==paint.W && color!==paint.C) {
        if(!cells[i-width] && cells[i+width])color=edgeTone(color,true)
        else if(!cells[i+width] && cells[i-width])color=edgeTone(color,false)
      }
      ctx.fillStyle = color || paint.D;
      ctx.fillRect(reverse ? width - 1 - x : x, y, 1, 1);
    }
    return canvas;
  }
  return { put, box, line, poly, oval, stamp, finish, cells };
}

function hero(tier, f, dir, action='',worn={},seated=false) {
  // A plume or a pointed hood needs extra room above the mask. Boots
  // stay anchored to the same pixel regardless of the silhouette.
  const tall=worn.helmet?.style
  const body=tall?surface(27,33,dir===3,true,2,4):surface(23,29,dir===3,true)
  const { put, box, stamp, line, finish } = body
  const side = dir === 1 || dir === 3;
  const rear = dir === 2;
  const phase = action ? f : f*3;
  const moving = !action&&f!==0||['walk','run','sneak','wade'].includes(action);
  const crouch = action==='sneak'||action==='brace'||action==='hurt';
  const stretch = action==='stretch';
  const blink = (action==='idle'||action==='soak')&&phase===9||stretch&&phase>=3&&phase<=6||action==='hurt'&&phase<5;
  const striking = ['strike','return','thrust','special'].includes(action);
  const bob = (moving?[0,0,1,1,1,0][phase%6]:striking?[0,-1,-1,0,1,1,0,-1,-1,0,0,0][phase]:phase>=3&&phase<8?1:0)-(crouch?1:0);
  const run = action==='run';
  const jumping=action==='jump';
  const tuck=jumping?[0,1,2,3,4,4,4,4,3,2,0,0][phase]:0;
  const blade = ['L', 'T', 'Y', 'p'][tier % 4];
  const gleam = ['C', 'C', 'F', 'l'][tier % 4];
  const sword = () => stamp(15, 14 - bob, [
    '......a','.....ab','....abb','...abb.','..abb..','.Ybb...','..Y....','.PYF...','P..H...'
  ], {a:gleam,b:blade});
  if (rear&&!action) sword();
  // Both boots follow the same heel strike, plant, toe-off and recovery,
  // half a cycle apart. Keep the planted foot moving against the ground.
  const reach=run?1.35:action==='sneak'?.65:1;
  const brace=striking?[0,0,1,1,2,3,3,3,2,1,1,0][phase]:action==='brace'?1:0;
  if(!seated)for(const k of [-1,1]){
    const step=(phase+(k===1?0:6))%12;
    const stride=moving?[5,4,2,0,-2,-4,-5,-5,-3,0,3,5][step]:0;
    const lift=moving?(run?[0,0,0,0,1,2,3,4,4,3,2,1]:
      [0,0,0,0,0,0,0,1,2,3,2,1])[step]:jumping?(k===1?tuck:Math.max(0,tuck-2)):0;
    const forward=moving?Math.round(stride*reach):k*(3+brace+tuck)-Math.floor(brace*.5);
    const x=side?9+forward:10+(moving&&!lift?4:3)*k;
    const plant=striking&&!side?(rear?-1:1)*(action==='return'?-1:1)*k*Math.floor(brace*.5):0;
    const y=23-lift+plant+(moving&&!side?Math.round(stride*(rear?-1:1)/5):0);
    const far=side&&k===-1;
    const knee=side?Math.round((x+12)/2)+Math.min(3,lift):x+1;
    for(let i=0;i<2;i++)line(far?'P':'U',10+k+i,21-bob,knee+i,y,x+1+i,y+2);
    const boot=side?lift>=2?['.NUU.','NUUJ.','NUUUN','NNN..']:
      ['.NUU.','.NUJ.','.NUUU','NNNNN']:['.NUU.','.NUJ.','NUUU.','NNNN.'];
    stamp(x,y,boot,far?{U:'P',J:'U'}:{});
    greaves(body,worn,x,y,k,knee,bob,far)
  }
  if(!worn.armor?.style)stamp(5, 16-bob, [
    '...UUUUPPP...', '..UJUUUUPPP..', '.IWSSSSSSUUP.', 'IWDIWIISDSSM.',
    'SSDIWISSDSSM.', 'MUDSSSSMDUUP.', 'PUDDDYYDDPPP.', '.DNUUDYUUPD..', '..NNPDPPPN...'
  ]);
  tunic(body,worn,bob,side,rear,phase)
  if ((rear || side)&&!worn.pack&&!worn.armor?.style) stamp(rear ? 8 : 5, 18-bob, [
    '.DDDDD.','DIWIISD','DIUUVSD','DSSSSMD','DMBBHMD','.DDDDD.'
  ]);
  if (!rear&&!action) sword();
  // The split tail of the scarf streams out behind the helmet.
  const tail = jumping?[0,1,2,2,1,0,-1,-2,-3,-3,-1,0][phase]:
    [0,-1,-1,-2,-2,-1,0,0,1,1,1,0][phase]-(run?2:0);
  if(!worn.armor?.style)stamp(1, 15+tail-bob, [
    'YFYY.......','..FFYYY....','...YYFFYYY.','..OYOOYYFY.','.OOH..OOOOY','H.....H....'
  ],worn.look?.scarf);
  if(!worn.armor?.style)stamp(6, 15-bob, [
    '.FFFFFYYYYY.', 'YFYYYYYYYOOY','YOYYYYYOOOH.', 'OOHHOOOOHH..','..OHYYOH....'
  ],worn.look?.scarf);
  if(worn.look?.cape)mantle(body,worn.look.cape,rear,side,bob,tail)
  const head=4+(side&&moving?1:side&&striking?[0,-1,-1,0,1,1,1,1,0,0,0,0][phase]:0);
  const tint={...worn.look?.tint,...helmTint(worn.helmet)}
  if(tall)uniformHead(body,worn.helmet,head,2-bob,side,rear,blink,phase)
  else if (side) {
    stamp(head, 2-bob, [
      '.WW.........II.', '.WII..WWWW.IIS.', '.WIIIIWWWWWISS.', '.WIIIIIIIIIIIS.',
      '..IWWWWWWIIIIIS','..WIIWIIIISSSSS','..IIIIISSNNNNNN','..ISSSUDNNNNNNN',
      '.SSWISDNNNNNNNN','.MSIYSNNNTTNNNT', '..MSSDNNNTCNNNC','..MMSUNNNTTNNNT',
      '...MSMUNNNNNNNN','....MMSSUUUUUU.', '.....MSSSSSSM..'
    ],tint);
    if(blink){
      box('N',head+9,11-bob,6,3);
      box('T',head+9,13-bob,2);put('T',head+14,13-bob);
    }
  } else {
    stamp(4, 2-bob, [
      'WW...........II','WII.........IIS','WSSI.WWWWW.IIMS','WSAIIWWWWWIIAMS',
      'IWIIWWWWWWIIIIS','.WWWWIIIIIIIIS.', '.WIIISSSSISSSS.','IISSSMMMMMSSSSS',
      'WSSMMUUUUUMMSSM','ISMUNNNNNNNUMSM','MSSUNNNNNNNUSMM','.MSUUNNNNNUUSM.',
      '.MMSUUUUUUUSMM.','..MMSSSSSSSMM..','....MMMMMMM....'
    ],tint);
    if (rear) {
      stamp(5, 8-bob, [
        'WWIIIIIIIISSS','WIIIIIIIIISSS','IIISIIIIISSSS','ISISSSSSSSSSM',
        'SSSLMSSSMLSSM','SSSMMMMMMMSSM','MSSSSSSSSSSMM','.MMSSSSSSMMM.'
      ],tint);
    } else {
      stamp(5, 8-bob, [
        'IIISSSSSSSSIS','ISSNNNNNNNSSS','SSNNNNNNNNNSM','MNNNNNNNNNNNM',
        'MNNZTNNNTZNNM','MNNCTNNNTCNNM','.UNTGNNNGTNU.','..UUNNNNNUU..','....SSSSS....'
      ],tint);
      put('Y', 11, 6-bob);
      line('O', 10, 5-bob, 11, 6-bob, 12, 5-bob);
      if(blink){
        box('N',8,12-bob,8,3);
        box('T',8,14-bob,2);box('T',13,14-bob,2);
      }
    }
  }
  if(worn.helmet&&!tall)crown(body,worn.helmet,head,bob,side,rear)
  if(worn.charm)necklace(body,worn.charm,bob,side,rear)
  if(seated){
    // Near knee bent forward and one boot held in a brass stirrup. Leave
    // the far leg behind the animal rather than stamping two walking feet.
    stamp(9,20,[
      '.DUUUUUD.','DUJJUUUUD','DUUUUUPPD','.DDUUPPD.','..DPPPPD.',
      '..DUUUUUD','..DNNNNND','..DYYYYYD'
    ])
    greaves(body,worn,11,24,1,15,0,false)
    if(action==='ride'){
      line('P',13,18-bob,17,20,20,18)
      line('S',14,18-bob,17,19,20,17)
      box('I',19,17,3,2)
    }
  }
  return finish();
}

export function ship(f,gear=1) {
  const { box, line, poly, put, oval, stamp, finish } = surface(86,72);
  const pulse = [0,1,2,1][f];
  // Far wing and dorsal tail, parked facing southwest.
  poly('D', 25,29, 22,14, 28,10, 52,18, 59,27, 55,36);
  poly('M', 25,23, 23,14, 29,11, 49,18, 54,24, 34,29);
  poly('I', 24,14, 28,11, 48,18, 48,22, 38,24, 29,20);
  poly('R', 23,14, 28,11, 36,14, 30,18);
  line('W', 25,13, 28,11, 36,14);
  poly('D', 44,23, 55,8, 67,3, 70,4, 68,19, 62,28, 50,32);
  poly('B', 46,22, 56,9, 67,4, 69,4, 67,19, 61,27, 51,30);
  poly('R', 46,22, 56,9, 67,4, 60,19);
  line('A', 47,21, 56,9, 66,5);
  poly('I', 51,17, 56,10, 61,8, 57,14);
  box('D',60,16,5); box('D',59,18,5);
  // Landing assembly with two spring struts and broad rubber feet.
  function strut(x,y) {
    poly('D',x,y,x+8,y-2,x+7,y+7,x+5,y+10,x+6,y+12,x-4,y+12,x-2,y+7);
    line('L',x+2,y+1,x,y+9,x+3,y+10);
    line('P',x+6,y,x+5,y+7,x+3,y+10);
    box('S',x-1,y+3,7,2); box('M',x,y+5,5);
    box('M',x-2,y+7,7,2); box('I',x-2,y+7,4);
    stamp(x-6,y+10,['..DDDDDDDDDD..','.DUJJJJJUUUPD.','DUUUUUUUPPPPPD','NNNNNNNNNNNNNN']);
  }
  if(gear>0){
    const retract=Math.round((1-gear)*10)
    strut(24+Math.round(retract*.5),52-retract)
    strut(56-Math.round(retract*.5),56-retract)
  }
  function thruster(x,y) {
    poly('D',x-8,y+5,x-6,y-3,x+1,y-4,x+4,y-2,x+4,y+5,x+1,y+9,x-7,y+9);
    oval('V', x,y+2,3,5);
    oval('K', x+1,y+2,2,4);
    box('G',x+2,y-1,2,7);
    box('T',x+2,y,2+pulse,5);
    box('C',x+2,y+1,3+pulse,2);
    box('T',x+3,y+4,3);
    put('T',x+5+pulse,y);
    line('P',x-4,y-1,x-5,y+5,x-3,y+7);
    line('L',x-2,y-3,x,y-3,x+1,y-2);
  }
  thruster(74,25);
  poly('D',41,27,54,19,65,17,72,19,74,23,73,30,69,34,43,35);
  poly('M',44,27,54,20,65,18,71,20,73,23,72,30,68,33,45,34);
  poly('I',46,26,54,20,65,18,71,20,72,23,66,26,48,29);
  poly('R',55,24,60,19,66,18,61,23,59,27,54,29);
  line('W',54,20,64,18,69,19);
  // Curved armored belly.
  poly('D',5,46,16,38,38,29,63,29,69,39,65,50,53,56,31,60,14,57,6,53);
  poly('P',7,49,60,35,67,40,64,49,52,55,31,59,14,56,7,52);
  poly('V',9,48,62,38,58,50,34,57,20,56,12,53);
  for (let x=15; x<36; x+=4) line('P',x,53,x+1,55);
  // Upper fuselage. Coral nose and wraparound bumper.
  poly('D',3,45,6,40,14,34,27,31,41,20,52,19,62,24,66,34,62,46,52,50,24,55,10,53,3,49);
  poly('S',4,45,7,40,15,35,27,32,41,21,52,20,61,25,65,34,61,45,51,49,24,54,10,52,4,48);
  poly('I',4,44,7,40,15,35,27,32,41,21,52,20,60,25,55,35,41,41,19,48,8,47,4,46);
  poly('W',7,41,15,35,32,31,33,37,20,42,10,43);
  poly('M',5,47,10,49,21,51,43,47,61,40,61,45,51,49,24,54,10,52,5,48);
  poly('B',4,44,8,40,14,38,22,40,23,45,19,51,22,54,11,52,4,48);
  poly('R',4,44,8,40,14,38,21,40,22,44,16,48,7,47,4,46);
  line('A',6,42,10,40,15,39,20,40);
  box('I',9,40,5); box('W',8,41,3);
  line('H',4,47,9,49,17,50,21,48);
  line('I',23,46,36,43,48,39);
  line('B',34,50,49,46,56,42);
  // Canopy cradle and translucent blue glass with broad reflected bands.
  poly('D',17,35,21,28,29,21,37,18,46,18,51,21,54,27,52,33,44,38,29,41,20,39);
  poly('M',18,35,22,28,30,22,38,19,46,19,50,22,53,27,51,32,44,37,29,40,20,38);
  poly('W',18,34,22,28,30,22,38,19,46,19,50,22,45,32,36,37,27,38,20,37);
  poly('D',20,34,23,28,30,22,37,19,43,19,49,23,50,30,46,34,37,37,27,38,21,36);
  poly('K',21,33,24,28,31,22,37,20,43,20,48,24,49,30,45,33,37,36,27,37,22,35);
  poly('G',22,33,24,28,31,22,37,20,43,20,47,24,45,27,39,29,34,33,26,35,22,34);
  poly('T',24,29,31,22,37,20,42,20,45,22,39,22,30,29,26,33,23,33);
  poly('Z',26,28,31,23,37,21,39,21,33,24,28,30,25,31);
  line('C',27,27,31,23,36,21);
  line('C',31,30,35,26);
  line('K',34,22,38,24,41,28,41,34);
  line('D',35,21,39,23,42,27,42,35);
  line('G',45,30,47,28);
  line('W',22,38,27,39,34,38);
  // Side insignia, service hatch, hull joints.
  stamp(25,43,['...B...', '..BRB..','.BRARB.','BRAYARB','.BRARB.','..BRB..','...B...']);
  line('M',32,42,35,46,35,49);
  box('P',38,43,3); box('M',38,44,3); box('P',38,46,2);
  put('W',22,45); put('W',33,44);
  box('H',54,29,5,7); box('D',55,30,4,6);
  box('G',56,31,2,4); box('T',56,31,2);
  line('A',56,25,60,27,61,30);
  // Near engine and swept fin.
  thruster(77,44);
  poly('D',47,40,56,35,67,34,73,36,76,41,75,47,70,51,57,53,45,49);
  poly('B',48,41,56,36,67,35,73,37,75,41,74,47,70,50,57,52,46,48);
  poly('R',48,41,56,36,67,35,72,37,74,40,68,43,55,45,48,44);
  line('A',54,38,58,36,67,35,71,37);
  poly('S',59,37,64,36,67,38,68,44,65,50,60,51,63,44,62,40);
  poly('W',59,37,64,36,67,38,67,41,63,42,62,39);
  stamp(69,39,['P.P.P','P.P.P','P.P.P']);
  poly('D',43,43,50,39,55,39,59,43,69,54,74,59,73,62,61,65,52,62,41,52);
  poly('M',44,43,50,40,55,40,60,47,73,59,72,61,61,64,52,61,42,52);
  poly('I',44,43,50,40,55,40,59,46,71,58,61,61,52,58,43,50);
  poly('W',45,43,50,40,55,40,57,44,50,46,45,47);
  poly('R',48,54,50,52,60,48,64,52,56,55,53,58);
  line('A',48,54,51,52,60,49);
  poly('B',60,60,70,56,73,59,72,61,61,64);
  poly('R',60,60,69,56,72,58,62,62);
  box('Y',67,59,3); box('F',68,58,2);
  line('S',49,48,55,46,57,46);
  box('P',50,47,2); box('P',54,45,2);
  // Running lights, antenna and headlight.
  box('D',50,13,2,7); box('S',50,13,1,6);
  box('B',49,11,3,3); box(pulse===2?'W':'Y',49,11,2,2);
  stamp(7,44,['.DDD.','DFFYD','DWWYD','.HHH.']);
  put('F',44,43);
  return finish();
}

function fire(f) {
  const { stamp, poly, box, put, finish } = surface(26,27);
  stamp(1,16,[
    '....LLL..VLLL...LVV.....',
    '...LVV..LVMVVV..VVVV....',
    '..LVVPDDDDDDDDDDPPPLLL..',
    'LLVVPDDBRRROORRBBDPLVVV.',
    'VVPDDDBRROYYYOORRDDDVVVP',
    'PPDDDBBROOYYYOOORBBDDPPP',
    '.LVVVDDDBRRRRRRRDDDVLLL.',
    '.VLLVPDDDDDDDDDDDDLVVVP.',
    '..VVPP..LVVV..VLLV.VPP..',
    '........VVPP..VVVP......'
  ]);
  poly('D',5,17,7,15,20,20,21,22,18,24,5,20);
  poly('h',6,17,7,16,19,21,18,23,6,19);
  poly('D',5,21,18,15,21,17,20,20,7,25,4,23);
  poly('h',5,21,18,16,20,17,19,19,7,24,5,23);
  stamp(4,20,['.DiiD','Ditht','Dittt','.DhhD']);
  stamp(16,20,['.DiiD','Ditht','Dittt','.DhhD']);
  const x = [11,14,13,10][f];
  const y = [5,3,6,4][f];
  poly('R',6,16,6,12,8,13,9,10,x,y,x+2,9,16,13,18,10,19,15,17,19,13,21,9,20);
  poly('O',7,16,8,14,10,15,11,11,x+1,y+2,14,11,16,15,18,13,17,18,13,20,10,19);
  poly('Y',8,16,9,13,11,16,12,12,13,10+f%2,16,17,14,20,10,19);
  poly('F',10,17,12,14,14,17,15,16,14,19,11,19);
  box('W',12,17,2,2);
  put('Y',x-3,3+f); put('A',18,8-f); put('F',6,9-f);
  return finish();
}

function chest(open, f) {
  const { stamp, put, box, finish } = surface(24,22);
  if (open) {
    stamp(2,1,[
      '...IFFFFFFFFFFFFI...','..YOOYYOOOOOOYYOOY..','.YOUUDDDDDDDDDDUUOY.',
      'YOUPPPPPPPPPPPPPPUOY','YOUPPBBBBBBBBBBPPUOY','OHDPPHHHHHHHHHHPPDHO',
      'OHDPPPPPPPPPPPPPPDHO','DODDDDDDDDDDDDDDDDOD'
    ]);
    box('N',2,9,20,3);
    box('D',3,10,18);
  } else {
    stamp(1,5,[
      '...FFYYYYYYYYYYYYFF...','..IYYROAYYYYYYARRYYY..','.FOYHOIYYYYYYYYOOYOYH.',
      'YYOYHIYOOOOOOOOYYYOYHO','YOHOHYORRRRRRRROYHOYHO','YOHOOYHHBBBBBBHHYOOYHO',
      'FFFFFFFFYYYYYYYYYYYYYY','OHOHHHDHHHHHHHHHDHHOHO'
    ]);
  }
  stamp(1,12,[
    'FFDFFFFFYYYYYYYYYYYDYY','IYHYHRRRYFFFYRRRRHYOHO','IYHYHBBBYODDYBBBBHYOHO',
    'YOHYHBBBYOODYBBBBHYHHO','YOHYHHHHYOOOYHHHHHYHHO','OOHOOHHHHHHHHHHHHOOHHO',
    'FFYYYYYYYYYYYYYYYYYYYY','HHOOHHHHHHHHHHHHHHOOHH','.DDD..............DDD.'
  ]);
  if (open) box('P',9,13,5,4);
  if (!open) {
    const x = [4,8,14,17][f];
    put('W',x,6); put('F',x,7); put('F',x+1,6);
  }
  return finish();
}

function sign() {
  const { box, stamp, finish } = surface(23,23);
  box('h',9,1,4,21);
  box('t',9,1,2,21);
  box('I',9,1,3);
  box('D',9,17,4); box('H',9,18,4);
  stamp(1,4,[
    'iiiiiiiiiiiiiiiii....',
    'ittiiiitttitiittit...',
    'thttttttttttDIittht..',
    'tDthttttttttDDItttht.',
    'tthhhthDDDDDDDDItthth',
    'hhthhthDDDDDDDItthth.',
    'hDthhhthttttDDIttth..',
    'hthttthhhhttDIthth...',
    'hhhjjhhhhhhhhhhhh....',
    'jjjhhjjjjjjjjjjj.....'
  ]);
  return finish();
}

function letter(f) {
  const { stamp, put, finish } = surface(21,19);
  const y = [6,5,4,5][f];
  stamp(2,y,[
    'IWWWWWWWWWWWWWWWI',
    'ISWWWWWWWWWWWWWSI',
    'IWMSWWWWWWWWWSMWI',
    'IWIIMSWWWWWSMIIWI',
    'IWIIIIMRRRMIISIWI',
    'IWIIIIRRARBIISIWI',
    'IWIISMRRBBBMISIWI',
    'IWISMIIBBBIIMSIWI',
    'ISSMIIIIIIIIIIMSI',
    'SSSSSSSSSSSSSSSSS'
  ]);
  put('Y',3,y-2); put('F',15,y-3);
  return finish();
}

const realms = [
  ['F','Y','O','H'],['I','A','R','B'],['W','Z','T','G'],['l','p','q','P']
];

function shrine(variant, f) {
  const { box, oval, poly, line, stamp, put, finish } = surface(29,42);
  const [bright,lit,mid,shade] = realms[variant%4];
  poly('P',2,36,9,32,19,32,26,36,26,39,22,40,6,40,2,39);
  poly('U',2,36,9,32,19,32,26,36,22,38,6,38);
  line('L',2,36,6,38,22,38,26,36);
  poly('D',5,36,8,30,10,9,14,5,18,9,20,30,23,36);
  poly('V',6,35,9,30,11,9,14,6,17,9,19,30,22,35);
  poly('P',14,7,17,9,19,30,22,35,14,35);
  line('L',7,34,10,30,12,9,14,7);
  line(shade,19,31,20,34,13,34);
  poly('D',9,15,14,10,19,15,18,22,14,25,10,22);
  poly(shade,10,15,14,11,18,15,17,21,14,24,11,21);
  poly(mid,11,16,14,12,17,16,16,20,14,23,12,20);
  poly(lit,11,16,14,12,17,16,14,20);
  poly(bright,13,16,14,14,15,16,14,18);
  box(lit,14,26,1,5); box(mid,12,27,1,2); box(mid,16,27,1,2);
  stamp(10,31,['LLLitiiii','VVPPUUVVV','UUPPPPPPP'],{i:lit,t:bright});
  for (const x of [3,20]) {
    stamp(x,26,['..LL.','.Lii.','iLVUd','VUUUP','VUUPP','VUPPP','Liiid','UUUPP','UPPPP'],{i:mid,d:shade});
  }
  const y = [5,4,3,4][f];
  poly(lit,12,y,14,y-2,16,y,14,y+3);
  put(bright,14,y); put(bright,14,y-1);
  put(bright,7,12-f%2); put(lit,21,7+f%2);
  return finish();
}

function villager(variant, f, dir, walking=false) {
  const { stamp, put, box, poly, line, finish } = surface(24,30, dir===3);
  const n = variant % 4;
  const r = n === 0;
  const pal = [
    {a:'i', b:'t', c:'h', d:'H'}, {a:'T', b:'s', c:'g', d:'K'},
    {a:'l', b:'p', c:'q', d:'U'}, {a:'A', b:'R', c:'B', d:'H'}
  ][n];
  const up = walking ? f%2 : f === 2 ? 1 : 0;
  const side=dir===1||dir===3;
  const stride=[0,1,0,-1][f];
  if(walking){
    for(const k of [-1,1]){
      const step=k*stride;
      const x=side?10+step*4+k:10+k*3+stride;
      stamp(x,25+(step<0?-1:0),['.PP.','PPPU','PUPJ','NNNN']);
    }
  }
  stamp(4,17-(walking?up:0),[
    '...DDPccccDDD...', '...ababbbcccd..', '..SbdbbbbcbcdS.', '.WIddFIbbcdddi.',
    '.SIbbXbdccccdM.', '.MDddddYYddddD.', '..babbbcYcccd..', '.abbabbbbbcccd.',
    '.bbbbbcccccccd.', '.ccddddddddddd.', '..DPUD...DPUD..', '..PPPD...PPPD..'
  ].slice(0,walking?10:12),{...pal, X:'Y'});
  stamp(4,9-up,[
    '...ccccccccc...', '..bbbaaaaabcc..', '.bbbNNNNNNNbcc.', '.bbNNNNNNNNNbc.',
    '.bcNNNNNNNNNbc.', '.bcNNNNNNNNNbc.', '.dcNNNNNNNNNcd.', '..dcNNNNNNNcd..',
    '...dbcccccbd...', '...cbaaaaabd...', '....cbbbbbc....'
  ],pal);
  box(f===3?'Y':'F',9,13-up,1,f===3?1:2);
  box(f===3?'Y':'F',13,13-up,1,f===3?1:2);
  if (r) {
    stamp(4,5-up,[
      'aa...........aa','aba..aaaaa..aba','abbaaIIIIaaabba','bSbbaIIIIabbSSb',
      'bbaaabbbbaaabbc','.abbcccccccbbc.', '.bcccNNNNNcccd.'
    ],pal);
    stamp(14,18-(walking?stride:0), ['.....WSI','....WII.','....aiS.','....bbt.','...aab..','..abbc..','.bbcc...'],pal);
  } else if (n===1) {
    stamp(3,5-up,[
      '.....IWIWII......','...IWWWWWWWII....','..IWWWIIWIIIIS...','..IbIISSSSSSIS...',
      '..IbbbaaaabbbS...','..bccbabbabccc...','..bbSSSaaSSbbc...','.bbbcNNNNNNbbbcc.', '.bcNNNNNNNNNcccd.'
    ],pal);
    box('Y',11,10-up,2,2);
  } else {
    poly(pal.c, 2,10-up,5,8-up,8,4-up,15,2-up,19,3-up,14,4-up,17,8-up,20,10-up,22,12-up,15,11-up,8,11-up,1,13-up);
    poly(pal.b, 3,10-up,7,8-up,9,5-up,15,2-up,18,3-up,12,4-up,14,9-up);
    line(pal.a, 4,9-up,9,4-up,15,2-up);
    line('D',6,8-up,11,7-up,17,8-up);
    line(pal.a,2,11-up,8,9-up,14,9-up,21,11-up);
    box('Y',10,7-up,3,2); put('W',11,7-up);
    const lift=walking?stride:0;
    box('h',19,14-lift,1,14);
    box('Y',18,12-lift,3,3); put('W',19,12-lift); put('O',20,14-lift);
  }
  if(walking&&dir===2){
    stamp(5,11-up,[
      'bbaabbbbbbbbc','bbbabbbbbbbcc','bbbbbbbbbbccc','cbbbbbbbbcccc',
      'ccbbbbbbccccd','.ccbbccccccd.','..cccccccdd..','...ddddddd...'
    ],pal);
    stamp(8,19-up,['.DDDDD.','Ditiith','ttiitth','hhtYthh','hhiihhh','.hhhhh.']);
  }else if(walking&&side){
    stamp(5,11-up,[
      'bbbbcccNNNccc','bbbbbccNNNNNc','bbbbccNNNFNNF','cbbbccNNNFNNF',
      'ccccccNNNNNNc','.cccccNNNNNc.','..cccccNNcc..'
    ],pal);
    stamp(7+stride*2,19-up,['.abb.','abbcc','bbccd','cdddc','.SSI.'],pal);
  }
  return finish();
}

function angel(f, dir) {
  const {stamp, box, put, line, poly, finish} = surface(36,34,dir===3);
  const b = [0,1,2,1][f];
  for (const flip of [false,true]) {
    const wing = (c,...coords)=>poly(c,...coords.map((v,i)=>!flip || i%2 ? v : 35-v));
    wing('S', 12,17-b, 7,14-b, 1,9-2*b, 1,15-b, 3,17-b, 2,20-b, 5,22-b, 4,24-b, 9,25-b, 8,27-b, 14,24-b);
    wing('I', 12,17-b, 7,14-b, 1,9-2*b, 2,14-b, 6,18-b, 2,17-b, 4,20-b, 8,21-b, 5,22-b, 7,23-b, 13,23-b);
    wing('W', 10,16-b, 7,14-b, 1,9-2*b, 3,14-b, 7,17-b, 9,17-b);
    wing('W', 9,19-b, 4,17-b, 6,19-b, 9,20-b);
  }
  stamp(10,9-b,[
    '.....WWWWW......','...WIIIIIIIW....','..WIIWIIIWIIS...','.WIIWYYFYYWISS..',
    '.IWSYNNFNNYSIS..','.ISYNNNNNNNYSI..','.IYNNNNNNNNNYI..','.ISNNZTNTZNNSI..',
    '.ISNNZTNTZNNSI..','.MSSNNNNNNNSSM..','..ISSSIIISSSI...','..WWIYYYYYIWW...',
    '.WISDIIFYIIDSIW.','.WISDIYYYSIDSIW.','.SISDIWFWIIDSSI.','..ISMIGTGIMSSI..',
    '..MSIIFYFIISSM..','...IIWWIWWIII...','..IWWIWYIWIWI...','..IWIIWFIIWII...',
    '.IYIIYSYYSIIYI..','..SYYSIIISYYS...','.....ISIIS......'
  ]);
  line('Y',12,6-b,15,4-b,21,4-b,23,6-b,20,7-b,15,7-b,12,6-b);
  box('F',15,4-b,5);
  put('C',12,6-b);
  if (f===0 || f===2) {
    box('F',7,8+b,3); box('W',8,7+b,1,3);
    put('Y',28,25-b);
  }
  return finish();
}

function slime(variant,f,dir,pose) {
  const {oval,box,put,line,finish}=creatureSurface(27,22,dir===3)
  const [a,b,c,d]=[['l','p','q','P'],['I','A','R','B'],['m','s','g','K'],['Z','J','U','P']][variant%4]
  const leap=pose==='rush',load=pose==='windup',idle=pose==='idle'
  // Compress against the ground, stretch vertically through takeoff and
  // rebound in two ripples. The simulation already owns the ballistic arc.
  const squash=load?Math.floor(f/3):leap?[-3,-4,-4,-3,-2,-1,0,0,-1,-1,-1,0][f]:
    pose==='land'?[3,4,4,2,0,-2,-2,-1,0,1,1,0][f]:pose==='hit'?[1,3,2,0,-1,-1,0,1,1,0,0,0][f]:
    idle?Math.round(Math.sin(f*Math.PI/6)):[0,1,2,1,0,-1,-2,-2,-1,0,1,1][f]
  const r=9+Math.round(squash*.65),y=12+Math.round(squash/2),h=7-Math.round(squash/2)
  const x=leap?14:load?12:13,eyeY=y-1
  oval(d,13,17,r,3);oval(c,x,y,r-1,h);oval(b,x-1,y-1,r-3,h-1)
  line(a,x-r+2,y-2,x-4,y-h+2,x-1,y-h+1,x+2,y-h+1)
  line('W',x-4,y-h+3,x-3,y-h+2,x-1,y-h+2)
  box(a,x-r+2,y+1,2);put('W',x+r-3,y-2)
  // Slower inclusions travel up through the jelly behind the face.
  for(let k=0;k<3;k++){
    const phase=(f+4*k)%12
    put(a,x+[-5,0,5][k],18-Math.floor(phase*.6))
  }
  const blink=idle&&f===9||pose==='hit'&&f<6
  for(const u of [x-3,x+3]){
    box('N',u-1,eyeY,3,blink?1:4)
    if(!blink)put(load?'Y':'W',u,eyeY)
    if(load)line('N',u-2,eyeY-(u<x?2:0),u+2,eyeY-(u>x?2:0))
    box(a,u-2,eyeY+4,2)
  }
  if(leap){
    box('N',x-2,y+2,5,4);box('R',x-1,y+4,3)
    put('W',x-2,y+2);put('W',x+2,y+2)
  }else line('N',x-1,y+2,x,y+3,x+1,y+2)
  for(const side of [-1,1]){
    const u=13+side*(r-2)
    line(c,u-side*2,18,u+side,17,u+side*2,18)
    box(b,u-1,17,3);put(a,u,17)
    if((leap||pose==='land')&&f<8)put(a,13+side*11,17-Math.round(4*Math.sin(f*Math.PI/8)))
  }
  return finish()
}

function bat(variant,f,dir,pose) {
  const {stamp,poly,line,box,put,finish}=creatureSurface(39,29,dir===3)
  const [a,b,c,d]=[['l','p','q','P'],['I','A','R','B'],['Z','T','G','K'],['Z','J','U','P']][variant%4]
  const wind=pose==='windup',rush=pose==='rush',hurt=pose==='hit'
  const wave=[1,0,-2,-3,-3,-2,-1,1,3,4,4,3]
  const y=wind?16-Math.floor(f/4):rush?17:15-wave[(f+1)%12]
  // The elbows lead, the wing fingers unfurl behind, then tuck for a dive.
  for(const s of [-1,1]){
    const wrist=wind?6:Math.max(3,y-5+wave[f]*2)
    const reach=rush?11:wind?13:hurt&&s===1?12:17
    const tip=rush?17:wind?Math.max(2,10-f):Math.max(2,Math.min(18,wrist+wave[(f+10)%12]))
    const u=19+9*s,x=19+reach*s,m=19+s*13
    poly(d,19,y,u,wrist,x,tip,x-s*2,tip+5,x,tip+9,m,tip+7,u,y+6,19,y+4)
    poly(c,19,y,u,wrist,x,tip,x-s*2,tip+4,x-s,tip+7,m,tip+5,u,y+4)
    line(b,19,y,u,wrist,x,tip);line(a,u-s,wrist+1,u,wrist,x-s*3,tip)
    line(d,u,wrist+1,m,tip+5);line(d,u,wrist+2,u,y+4)
    put('I',u,wrist-1)
    line('V',19+3*s,y+3,19+4*s,y+7,19+6*s,y+7)
  }
  stamp(12,y-8,[
    'b............b','bb..........bb','bcc........ccb','cacPddddddPcac',
    'dcPddbbdddbPcd','.PPbcddccddPP.','..DNNNNNNNND..','..DNaNNNNaND..',
    '..DNCNNNNCND..','..DNNNNNNNND..','..PPIRRRRIPP..','...PIBBBBIP...',
    '....PPddPP....','.....PPPP.....'
  ],{a:wind?'Y':a,b,c,d})
  if(rush)stamp(16,y+2,['WBRRBW','I.BB.I','..RR..'])
  if(wind)line('R',15,y-2,17,y-1,20,y-1,22,y-2)
  box(b,18,y-4,2)
  return finish()
}

function wraith(f,dir,pose) {
  const { stamp, box, put, line, finish } = creatureSurface(36,35,dir===3);
  const up = [0,0,1,1,2,2,2,2,1,1,0,0][f];
  stamp(8,5-up,[
    '........JJJ.........','......JJUUUJ........','.....JUUUUPPU.......','....JUUUUPPPPU......',
    '...JUUUUUUUPSPU.....','..JUUUJUUUPPSPPU....','..UUJUUNNUPPPPPU....','..UJUUNNNNNUPPPU....',
    '.UJUNNNNNNNNNUPPU...', '.UUUNNNNNNNNNUPPU...', '.UPNNTTNNNTTNPPPU...', '.UPNNCTNNNTCNNPPU...',
    '.UUNNNNNNNNNNUPUU...', '..JUUUNNNNNNUPPU....','..UJJUUPPPPUPPUU....', '..UJUPJUUPJPPJUPU...',
    '.UUUPPUUTUUPPPUPPU..','JUUPPPPUTUPPPPPUPU..','UUPPPPPPUUPPPPPPUUU.','UNPPPPPPUPPPPPPPNUU.',
    'U.PPUUPPPPPPPUPP..U.', '..PUUPPPUPPPPUUP..U.','..PUPPPUPUUPPUPP....','..PUP.UP.UUUPPUP....',
    '..UU..UP..UUUP.U....','..U..UP...UU.U......'
  ],{S:'J'});
  const cast=pose==='windup'?f:pose==='land'?11-f:0
  for(let x=11;x<27;x+=4){
    const wave=Math.round(Math.sin((f+x)*Math.PI/6)*2)
    line('U',x,25-up,x+wave,28-up,x+wave-1,31-up)
    put('T',x+wave,30-up);put('G',x+wave,33-up)
  }
  for(const k of [-1,1]){
    const u=18+k*(11+Math.round(cast/5)),v=24-up-Math.round(cast*.9)+k*Math.round(2*Math.sin(f*Math.PI/6))
    const elbow=18+k*8
    line('P',18,20-up,elbow,24-up,u,v)
    line('U',18,19-up,elbow,22-up,u,v-1)
    line('J',elbow,21-up,u,v-2)
    stamp(u-2,v-2,['.TTT.','GZZZG','UGTGU','.UUU.'])
    if(cast>2){
      const r=cast>7?3:2
      box('p',u-r,v-6,2*r+1)
      box('l',u,v-6-r,1,2*r+1)
      box('C',u-1,v-7,3,3)
      put('T',u+k*2,v-11+f%3)
    }else put('Z',u,v-5)
  }
  return finish()
}

function demon(f,dir,pose) {
  const {stamp,line,put,poly,finish}=creatureSurface(37,33,dir===3)
  const wind=pose==='windup',rush=pose==='rush',hurt=pose==='hit'
  const stride=[3,2,1,0,-1,-2,-3,-2,-1,0,1,2][f]
  const moving=pose==='chase'||pose==='patrol'||rush
  const x=wind?18-Math.floor(f/4):rush?20:hurt?16:18
  const y=wind?3+Math.floor(f/4):rush?5:hurt?2:3+Math.round(stride/3)
  const tail=wind?11:17-stride
  line('B',16,24,8,26,4,22,4,tail)
  line('R',14,25,8,27,3,22,3,tail)
  stamp(1,tail-6,['...R.','.RRR.','ROORR','ROYOR','.RYR.','..R..'])
  for(const k of [-1,1]){
    const fx=18+5*k+(moving?k*stride:0)
    const fy=31-(moving&&k*stride<0?3:0)
    poly('N',x+k*3-3,y+18,x+k*3+3,y+18,fx+2,fy,fx-3,fy)
    stamp(fx-3,fy-5,['.DPPPD','.DPUPD','.DPPPD','.DPUPD','DPPPPD','SDDSD.'])
  }
  stamp(x-11,y,[
    '..I...............I....','..SI.............IS....','..SS.....RA......SS....',
    '..MSS..RARARR...SSM....','...MSRRRARRRRRRSSM.....','....HRAARRRBRRRHH......',
    '....BRAARBHHBRRRB......','...RRRRBNNNNNBRRRB.....','...RRBNNNNNNNNNBRB.....',
    '...RBNFFYNNNYFFNBB.....','...RBNNYONNNOYNBBB.....','...BBNNNNNNNNNNNBB.....',
    '...HBBNNNNNNNNNBBH.....','....HBSISRRRISISB......','.....HBBSHHHSBBH.......',
    '....RRPBBBBBBPPPBB.....','...ARRPPRRHRRPPPRRB....','...RBBPPRRHRRPPPBRB....',
    '...HBBDPPYYPPPDDBBH....','......DPPPPPPPD........'
  ],wind&&f>7?{Y:'W',F:'Y'}:{})
  for(const k of [-1,1]){
    const fist=x+k*(rush?12:10)
    const h=y+(wind?17-f:rush?14+stride:19+k*stride)
    poly('P',x+k*5,y+17,fist,y+19,fist+2*k,h,fist-3*k,h)
    line('R',x+k*7,y+15,fist,y+17,fist+2*k,h)
    stamp(fist-3,h-2,['..AA...','.ARRRB.','RRRRRRB','RBBBBHB','.SSSSS.','.I.I.I.'])
    if(wind||rush){
      put('Y',fist,h-2);put('O',fist+k*2,h-4-f%3);put('R',fist-k,h-5-f%4)
    }
  }
  return finish()
}

// A low, six-legged hunter with a split mask. The front claws lift clear of
// the eyes as it winds up, then strike down together on the impact frame.
function crawler(f,dir,pose){
  const {stamp,line,poly,put,box,finish}=creatureSurface(47,38,dir===3)
  const charge=pose==='windup',slam=pose==='rush'
  const moving=pose==='chase'||pose==='patrol'
  const bob=charge?-Math.floor(f/3):slam?Math.max(0,4-Math.floor(f/2)):
    pose==='hit'?[0,-1,-2,-2,-2,-1,0,1,1,0,0,0][f]:moving?[0,1,1,0,-1,0][f%6]:0
  const y=11+bob
  // Alternate planted and reaching legs, including the far pair visible
  // through the gap below the carapace.
  for(const k of [-1,1])for(let leg=0;leg<3;leg++){
    const step=(f+leg*6+(k===1?0:6))%12
    const lift=moving?[0,0,0,0,0,0,1,3,4,4,2,1][step]:0
    const reach=moving?[3,2,1,0,-1,-2,-3,-2,-1,0,1,2][step]:0
    const hip=23+k*(5+leg),knee=23+k*(18-leg*4)+Math.trunc(reach/2)
    const high=y+5+leg*4-lift,foot=23+k*(19-leg*5)+reach,low=31+leg*2-lift
    poly('N',hip,y+11,knee-k*2,high,knee+k*2,high+2,foot,low,foot-k*3,low-1,knee-k,high+5,hip,y+14)
    line(leg===2?'p':'J',hip,y+10,knee-k*2,high,knee+k,high+1,foot,low-3)
    line('S',foot,low,foot-k*2,low-2)
    put('W',knee,high+1)
  }
  for(const k of [-1,1]){
    const horn=22+k*8
    poly('U',horn-k*3,y+3,horn+k*5,y-6,horn+k*4,y+5)
    line('l',horn-k*2,y+1,horn+k*5,y-6,horn+k*3,y+1)
  }
  stamp(10,y-2,[
    '.........pppplppp..........','......pqqqlLLLqqqqp........',
    '....pqUUUqqppqqUUUqqp......','...qUUUPUUqqqqUUPUUUqq.....',
    '..pUUPPPPUUqqUUPPPPPUq.....','.pUPPPPUUUUppUUUUPPPPUq....',
    '.qUUPUUJJUUqqUUJJUUPPUq....','qUPPUUUSSIUUUUISSSUUPPUq...',
    'qUPPUUSSWWIUUUIWWSSUPPUq...','qUPPUSIIMMMIIIMMMIISUPUq...',
    'UUPUUMMNNNNNMNNNNNMMUUUq...','.UUUINNNNNNNNNNNNNNISUq....',
    '..UUNRRANRRRRNRRRNARRN.....','...UNRFWNYYFFNFYYNWFAN.....',
    '...PNNRANRRRRNRRRNARNN.....','....NNNNNNNNNNNNNNNNN......',
    '.....PSINNNNRRRNNNISP......','......SIIMNNNNNNMIIS.......',
    '.......MSI.NBBN.ISM........','........MI..RR..IM.........',
    '.........W......W..........',
  ],charge&&f>7?{R:'Y',A:'W',p:'l'}:{})
  // Chitinous pincers curl in during the approach and spread on the slam.
  for(const k of [-1,1]){
    const pivot=23+k*(slam?16:14)
    const base=y+12,tip=charge?19-f:slam?27:21+bob
    poly('P',23+k*8,base,pivot,base+4,pivot+k*6,tip+1,pivot+k*4,tip-4,pivot,tip-2)
    line('q',23+k*8,base,pivot,base+3,pivot+k*5,tip)
    poly('M',pivot+k*5,tip+1,pivot+k*3,tip+6,pivot-k*3,tip+7,pivot,tip+4,pivot+k,tip-2)
    line('I',pivot+k,tip-2,pivot+k*4,tip,pivot+k*2,tip+5,pivot-k*3,tip+7)
    put('W',pivot-k*3,tip+7)
    box(charge?'F':'R',pivot-1,tip,3,2)
    put('W',pivot,tip)
  }
  return finish()
}

function guardian(variant,f,dir,pose) {
  const { stamp, poly, line, box, put, finish } = creatureSurface(53,56,dir===3);
  const n = variant % 4;
  const [a,b,c,d] = realms[n];
  const [e,g,h] = [
    ['L','V','P'],['S','M','H'],['W','I','M'],['l','q','P']
  ][n];
  const palette = {a,b,c,d,e,g,h};
  const up = pose==='land'?[-2,-2,-2,-1,-1,0,1,1,1,0,0,0][f]:[0,0,1,1,2,2,2,1,1,1,0,0][f];
  // Shattered mantle, boots and talons.
  poly('D', 19,23, 33,23, 38,39, 43,47, 35,46, 34,50, 26,45, 17,50, 14,45, 9,46, 15,33);
  poly(d, 18,27, 33,25, 38,39, 41,46, 36,44, 32,47, 25,44, 18,48, 14,44, 11,45);
  for (const flip of [false,true]) {
    const x = t=>flip?52-t:t;
    const pts = arr=>arr.map((v,i)=>i%2?v:x(v));
    const fill = (color,...arr)=>poly(color,...pts(arr));
    const stroke = (color,...arr)=>line(color,...pts(arr));
    const step = pose==='chase'?[0,0,0,0,0,0,0,-1,-2,-3,-2,-1][(f+(flip?6:0))%12]:0;
    fill('D', 19,35, 25,37, 22,48+step, 24,52+step, 21,54+step, 10,54+step, 9,51+step, 13,48+step, 13,42+step);
    fill(h, 17,38, 23,38, 21,48+step, 15,48+step, 14,43+step);
    fill(g, 14,42+step, 20,41+step, 22,43+step, 20,48+step, 14,47+step);
    stroke(e, 14,42+step,19,41+step,21,42+step);
    stroke('D',15,45+step,19,44+step,21,45+step);
    stroke(b,15,46+step,19,45+step,20,46+step);
    fill(h, 14,49+step, 20,49+step, 22,52+step, 11,52+step);
    for (let i=0;i<3;i++) {
      fill(i===2 ? g : e,13+i*3,50+step,14+i*3,52+step,11+i*3,53+step);
    }
    // Armored shoulders, upper arms and rune gauntlets.
    const y=pose==='windup'?Math.floor(f*(flip?1.1:.85)):
      pose==='land'?[6,2,-4,-5,-4,-2,0,1,2,2,1,0][f]:flip?up:2-up;
    const arm = (color,...coords)=>fill(color,...coords.map((v,i)=>i%2?v-y:v));
    const edge = (color,...coords)=>stroke(color,...coords.map((v,i)=>i%2?v-y:v));
    arm('D', 4,25, 13,22, 18,28, 12,39, 11,43, 4,45, 1,41, 5,33);
    arm(h,6,30,13,28,12,35,4,34);
    arm(g, 4,34,11,36,11,40,9,43,4,43,2,40);
    edge(e, 4,34, 11,36, 11,38);
    edge('D',4,36,10,38);
    edge(b,4,37,9,39);
    for (let i=0;i<3;i++) {
      arm('D',3+i*3,41,6+i*3,42,6+i*3,45+i%2,4+i*3,46+i%2);
      arm(e,4+i*3,42,5+i*3,43,5+i*3,45+i%2);
    }
    arm('D', 3,30, 2,26,5,22,4,17,9,20,15,20,20,27,14,34,7,32);
    arm(h, 3,26,6,23,6,20,9,21,15,21,18,27,14,33,7,31);
    arm(g,3,26,7,22,13,22,15,24,12,30,5,29);
    arm(e,3,26,7,22,12,22,8,24,5,27);
    edge('D',4,27,12,30,15,26);
    edge(c,4,28,12,31,16,27);
    edge(a,5,28,9,30);
    arm(d,8,26,10,24,12,26,10,28);
    put(b,x(10),26-y);
  }
  // Central breastplate and a beating crystal core.
  stamp(15,23-up,[
    '.DDDDDDDDDDDDDDDDDDDDD.',
    'DDgggggghhhhhhgggggggDD',
    'DegghhhhhDDDDDhhhhhgggD',
    'DeggggghDDbbbDDhggggghD',
    'DheggghDdbbabbdDhggghhD',
    'DghegDDcbaWaWabcDDghhgD',
    '.DghDDcbaWWWWbabcDDhgD.',
    '.DeghDDcbaWWaabcDDhghD.',
    '..DgghDDcbaaabcDDhghD..',
    '..DhggghDdbbbdDhgghhD..',
    '...DhbcchDdbdDhccbhd...',
    '...DghhhggDDDggghhhD...',
    '....DgghhhggghhhggD....',
    '....DhhhhDDcDDhhhhD....',
    '....DbcbbbcacbbbcbD....',
    '....DhhhDDcDcDDhhhD....',
    '.......DhdDgDdhdD......',
    '........DggchggD.......',
    '.........DghhgD........',
    '..........DDD..........'
  ],palette);
  if(f>=4&&f<=7)box(a,25,28-up,3,2);
  if(pose==='windup'||pose==='land'){
    const power=pose==='land'?11-f:f;
    const r=1+Math.floor(power/3);
    poly(b,26-r,29-up,26,29-up-r,26+r,29-up,26,29-up+r);
    box('C',26-r,29-up,r*2+1);box('C',26,29-up-r,1,r*2+1);
    for(const k of [-1,1]){
      line(a,26+k*6,30-up,26+k*8,28-up,26+k*10,28-up);
      put('W',26+k*11,27-up-power%3);
    }
  }
  for (const mirror of [0,1]) {
    const pts = arr=>arr.map((v,i)=>i%2?v-up:(mirror ? 52-v : v));
    const crest = (color,...arr)=>poly(color,...pts(arr));
    const rim = (color,...arr)=>line(color,...pts(arr));
    if(n===0) {
      // Stag-like branching antlers.
      crest(h,17,19,10,13,7,4,12,9,17,11,15,5,22,13,21,19);
      crest(g,17,17,11,12,9,7,13,10,18,12,17,8,21,14);
      rim(e,8,5,12,9,17,11);
      rim(b,11,11,14,13,18,14);
    } else if(n===1) {
      crest(h,19,20,11,16,8,10,11,3,12,9,15,13,20,13);
      crest(c,18,18,12,15,9,10,11,4,11,10,15,14,19,14);
      rim(a,11,4,10,9,12,13);
      rim(d,14,14,12,16);
    } else if(n===2) {
      crest(g,18,18,8,14,4,7,13,11,10,5,17,10,21,16);
      crest(e,18,16,9,13,5,8,15,12,11,6,18,12);
      rim(c,17,16,10,14,8,12);
      rim(b,13,10,16,12);
    } else {
      crest(h,18,23,12,16,12,11,5,4,16,9,21,16);
      crest(g,17,18,13,14,13,10,8,6,16,10,19,14);
      rim(a,6,4,15,8,19,13);
      rim(e,13,11,16,13);
    }
  }
  stamp(15,6-up,[
    '...........a...........',
    '..........abb..........',
    '.........DbbbD.........',
    '......DDeeDbDgeDD......',
    '....DDeeggDbDggggDD....',
    '...DdeggghDbDhggghdD...',
    '..DghDeeggDbDggggDhgD..',
    '.DgghhDheeDbDgggDhhggD.',
    '.DeghhDDhgcacghDDhhggD.',
    '.DeghDDNDhDbDhDNNDDhhD.',
    '.DeghNbbbNhhhNbbbNhhgD.',
    '.DhghNNabbNNNbbbaNhhhD.',
    '..DhhNNNNbNNNbNNNNhhD..',
    '..DghhNNNNNNNNNNNhggD..',
    '...DgghNNNgggNNNhggD...',
    '...DhhheNgegghgNehhD...',
    '....DhgeNghhhhgNegD....',
    '.....DheNghNhggNeD.....',
    '......DDggNNNggDD......',
    '........DDhghDD........',
    '..........DDD..........'
  ],palette);
  if (n===2) {
    line('Y',17,5,22,3,30,3,35,5,30,7,22,7,17,5);
    line('F',17,5,22,3,28,3);
  }
  return finish();
}

const weaponType={saber:'sword',dagger:'sword',longbow:'bow',crossbow:'bow',rifle:'gun',scattergun:'gun',wand:'staff'};
const shieldTints=inks.map(row=>Object.fromEntries(['a','b','c','d','e','f'].map((k,i)=>[k,'#'+row[i].toString(16).padStart(6,'0')])))
const forgedShield=[
  '.....FYF.....','...FFYFYYY...','.FFeddcccYY..','FYedddccccYY.',
  'YedddTFcccbYO','YddcTWFaccbYO','YdcTWFWWabbYO','YcccaWFabbbYO',
  '.YccbTabbbYO.','.YccbbabbYYO.','..YcbbbbbYO..','...YYbbbYO...',
  '....YYYOO....','.....YO......'
]
const buckler=[
  '...YYYYY...','.YYfeeedYY.','.YeddddccY.','YeddaaadccY','YddayfyaccY',
  'YdcafrfaabY','YccaydyabbY','YccbaaabbYO','.YcbbbbbYO.','.OYYbbbYO..','...YYYYO...'
]
function drawGuard(layer,x,y,worn,tint){
  if(worn&&worn.tier<2){
    layer.stamp(x-5,y-5,buckler,tint)
    if(worn.tier===1)for(const d of [-1,1])layer.box(worn.gem,x+4*d,y)
  }else{
    layer.stamp(x-6,y-7,forgedShield,tint)
    if(worn?.tier>=3)for(const d of [-1,1]){
      layer.box(worn.trim,x+d*5,y-6,1,11)
      layer.box(worn.m[4],x+d*5,y+5)
      if(worn.tier===4)layer.line(worn.gem,x+d*4,y-3,x+d*6,y-6)
    }
  }
}

// Draw a weapon in its own coordinate system. Positive u runs down its
// length, v across the grip. Wrist, second hand and blade move together.
function equipped(tier,f,dir,pose,worn){
  // Older portraits and remote pilots may still request four-frame names.
  if(!pose.includes(':')){
    f*=3;
    pose=pose==='slash'?'strike:sword':pose.endsWith('Attack')?'strike:'+pose.slice(0,-6):'walk:'+pose;
  }
  const [action,weapon,legacyShield,material]=pose.split(':');
  const offhand=worn.shield?'shield':legacyShield
  const shieldTone=worn.shield?{...worn.shield.tones,T:worn.shield.gem,Y:worn.shield.trim}:shieldTints[material]
  const type=weaponType[weapon]||weapon;
  const attack=['strike','return','thrust','special'].includes(action);
  const side=dir===1||dir===3,rear=dir===2,back=dir===3;
  const ranged=type==='bow'||type==='gun',special=action==='special';
  const guard=type==='shield',fishing=type==='hands',gather=type==='gather';
  const body=hero(tier,f,dir,action,worn,legacyShield==='ride');
  if(action==='ride')return body
  const handLayer=surface(59,47,back,true)
  const {box,line,poly,stamp,finish}=handLayer
  const aim=side?0:rear?-80:68;
  const idle=weapon==='staff'?-81:weapon==='wand'?-56:weapon==='longbow'||weapon==='bow'?-10:ranged?-25:type==='sword'?-51:-65;
  const wave=[0,1,2,2,1,1,0,-1,-2,-2,-1,-1][f];
  const walking=['run','walk','sneak','wade'].includes(action);
  const breath=f>=3&&f<8?1:0;
  let angle=idle+(walking?wave*5:wave);
  const heavy=type==='axe'||type==='pick';
  let hx=type==='staff'||heavy?38:35,hy=38-(walking?Math.abs(wave):breath);
  let lean=0,sink=0,arcLength=0,behind=false;
  if(attack){
    // Anticipation, contact, overshoot, settle. The downstroke of a pick
    // carries farther than a chop. The reverse cut starts under the blade.
    const drive=[0,-1,-2,-1,1,3,3,2,2,1,0,0][f];
    lean=drive;
    if(ranged){
      const kick=weapon==='crossbow'?[0,2,3,2,1,0,0,0,0,0,0,0][f]:
        type==='gun'?(special&&weapon==='gun'?[0,4,1,0,4,1,0,4,2,1,0,0]:[0,4,4,3,2,1,1,0,0,0,0,0])[f]:0;
      lean=-Math.floor(kick/2);
      angle=aim-kick*5+(type==='bow'?[0,-2,-4,-5,-5,-3,0,2,1,0,0,0][f]:0);
      hx=side?39-kick:rear?40-Math.round(kick*.4):36;
      hy=(rear?32:side?36:35)-Math.floor(kick*.6);
      if(weapon==='crossbow')angle-=[0,0,0,0,4,10,14,14,10,5,1,0][f]
    }else if(type==='staff'){
      if(weapon==='wand'){
        angle=special?[-65,-82,-98,-113,-101,-90,-75,-68,-60,-56,-54,-56][f]:
          [aim-18,aim,aim+10,aim+3,aim,aim-8,-26,-40,-60,-69,-63,-56][f];
      }else{
        angle=special?[-79,-92,-95,-98,-95,-90,-86,-84,-80,-78,-80,-81][f]:
          [aim-12,aim,aim+6,aim+3,aim,aim-8,-26,-40,-60,-75,-83,-81][f];
      }
      hx=36+drive;
      hy=37-(special?[0,1,3,5,6,6,6,5,4,2,1,0][f]:rear?5:0);
    }else if(gather){
      sink=[0,1,2,3,4,4,4,3,3,2,1,0][f];
      hx=35+drive;hy=38+sink;
    }else{
      const arc=heavy?[-64,-97,-125,-115,-54,0,22,22,17,-3,-26,-48]:
        [-63,-96,-105,-79,-26,5,37,63,74,55,16,-27];
      const sweep=special&&weapon==='dagger'?[-66,-32,-16,0,11,48,23,8,-10,-32,-49,-58][f]:
        action==='return'?[64,85,92,66,34,4,-41,-86,-98,-89,-72,-59][f]:
        action==='thrust'?[-46,-29,-16,-6,0,0,0,0,-6,-12,-23,-38][f]:
        special?[-92,-122,-166,-219,-272,-324,-367,-394,-421,-433,-429,-417][f]:arc[f];
      angle=side?sweep:rear?-90-sweep:90+sweep;
      // Rapid cuts leave a short curved ribbon opposite the moving tip.
      // Hide the blade behind the helmet as it passes behind the head.
      if(action!=='thrust'){
        const fast=special?f>=1&&f<=9:f>=3&&f<=7;
        if(fast)arcLength=(rear?-1:1)*(action==='return'||special?-1:1)*
          (special?.94:heavy?.48:action==='return'?.76:.64);
        behind=side&&(special?Math.sin(sweep*Math.PI/180)<-.24:sweep< -78);
      }
      if(side&&!special){
        hx=35+drive+(action==='thrust'?2:0);
        hy=37+(heavy&&f>=5&&f<=8?(type==='pick'?2:1):drive<0?-2:0);
        // A raised wrist keeps the tool and knuckles clear of the visor.
        if(behind){hx=39;hy=32;}
      }else{
        hx=29+Math.round(Math.cos(angle*Math.PI/180)*(7+Math.max(0,drive)));
        hy=(rear?29:35)+Math.round(Math.sin(angle*Math.PI/180)*2);
      }
    }
  }else if(guard){
    const parry=action==='parry';
    const thrust=parry?[0,3,4,4,3,2,2,1,1,0,0,0][f]:[0,2,3,3,3,3,3,3,3,2,1,0][f];
    hx=side?36+thrust:rear?37:31;
    hy=rear?31:36-Math.floor(thrust/2);
    lean=parry?-2:1;
  }else if(fishing){
    hx=35;hy=37;
    lean=action==='cast'?wave:-Math.abs(wave);
  }else if(walking){
    // Swing the arm opposite the leading leg, lifting to clear the knee.
    hx+=[-2,-2,-1,0,1,2,2,2,1,0,-1,-2][f];lean=action==='run'?2:1;
    if(side)hx+=heavy?2:3;
    if(action==='sneak')sink=1;
  }else if(action==='jump'){
    const raise=[0,2,3,4,5,6,6,5,4,2,0,0][f];
    hy-=raise;hx+=side?2:1;angle-=raise*3;
    lean=side?Math.round(raise/3):0;
  }else if(action==='teleport'){
    hy-=Math.max(0,5-f);angle-=Math.max(0,6-f)*4;
  }else if(action==='stretch'){
    const stretch=[0,1,3,5,7,8,8,7,5,3,1,0][f];
    hy-=stretch;hx+=Math.floor(stretch/3);angle-=stretch*4;
    lean=-Math.floor(stretch/4);
  }else if(action==='hurt'){
    lean=[-1,-2,-3,-3,-2,-1,0,1,1,0,0,0][f];
    angle+=lean*12;hy+=Math.abs(lean);
  }
  const a=angle*Math.PI/180;
  if(weapon==='rifle'||weapon==='scattergun')hy=Math.min(hy,40);
  if(weapon==='staff')hy=Math.min(hy,39)
  // Extend the bow arm to clear the visor. The long lower limb dips below
  // the grip, so lift the wrist as the bow comes upright.
  if(weapon==='longbow'){
    if(side||!attack)hx=Math.min(42,hx+4);
    hy=Math.min(hy,45-Math.round(12*Math.abs(Math.cos(a))-2*Math.sin(a)));
  }else if(weapon==='bow'){
    if(side||!attack)hx=Math.min(42,hx+5);
    hy=Math.min(hy,45-Math.round(9*Math.abs(Math.cos(a))-3*Math.sin(a)));
  }
  // Foreshorten weapons pointing toward the camera. The complete outline
  // must fit above the bottom of the sprite, even at full extension.
  const reach=weapon==='saber'?18:16;
  const stretch=attack&&Math.sin(a)>.28?Math.min(.59,(45-hy)/reach):1;
  const xy=(u,v)=>[hx+Math.round(u*Math.cos(a)-v*Math.sin(a)),
    hy+Math.round((u*Math.sin(a)+v*Math.cos(a))*stretch)];
  const tint=weaponTint(worn.weapon)
  const stroke=(c,u,v,l,w)=>line(tint[c]||c,...xy(u,v),...xy(l,w));
  const shape=(c,...p)=>{
    const list=[];
    for(let i=0;i<p.length;i+=2)list.push(...xy(p[i],p[i+1]));
    poly(tint[c]||c,...list);
  };
  const fist=(x,y)=>stamp(x-2,y-2,['.IIS.','IWISM','ISSSD','.UUP.']);
  const [x0,y0]=[(hx<29?24:34)+(side?lean:0),38+sink];
  if(arcLength){
    const r=weapon==='dagger'?11:heavy?16:18;
    const edge=(t,r)=>[hx+Math.round(Math.cos(t)*r),
      hy+Math.round(Math.sin(t)*Math.min(r,Math.sin(t)>0?45-hy:r))];
    for(let i=1;i<=9;i++){
      const t=a-arcLength*(i+1)/9;
      const point=edge(t,r);
      line(i<=3?'W':special?'Y':heavy?'I':'T',...point,...edge(t+arcLength/9,r));
      if(i<5)box(special?'F':'W',...edge(t,r-1));
    }
    box(special?'A':heavy?'i':'G',...edge(a-arcLength*1.35,r+1));
  }else if(action==='thrust'&&f>=4&&f<=7){
    for(const k of [-1,1])stroke(k<0?'W':'T',1+f,k*4,7+f,k*3);
  }
  line('U',x0,y0,hx,hy);line('J',x0,y0-1,hx,hy-1);
  if(guard){
    if(offhand==='shield')drawGuard(handLayer,hx,hy,worn.shield,shieldTone)
    else stamp(hx-5,hy-6,[
      '....YYY....','..YYFFIYY..','YYTTJJJTTYY','YTKUUUUUKTY','YKUUUFUUUKY',
      'YKUUTFTUUKY','YKUFFFFFUKY','.YUUFFTUUY.','.YKUUFUUKY.','..YKUJUKY..',
      '...YKKKY...','....YYY....','.....O.....'
    ]);
    if(action==='parry'||f<3){
      const x=hx+5,y=hy-(f%4)-3;
      box('F',x-2,y,5);box('C',x,y-2,1,5);box('T',x+3,y-3);
    }
  }else if(fishing||gather){
    const p=action==='reel'?wave:1;
    line('U',29,38,hx-3,hy-p);
    fist(hx-3,hy-p);
    if(gather&&f>=5)stamp(hx-2,hy-5,['.m.s.','.mssm','..sg.','..t..']);
  }else if(weapon==='dagger'){
    shape('V',2,-2,6,-2,10,0,6,2,2,2);
    shape('L',3,-2,6,-2,10,0,3,0);
    stroke('C',4,-2,10,0);
    stroke('h',-3,0,2,0);stroke('Y',2,-3,2,3);
    box('R',...xy(2,-1),2,2);box('A',...xy(2,-1));
    box('O',...xy(-3,0),2,2);
  }else if(weapon==='saber'){
    shape('K',2,-1,10,-1,14,-2,17,-4,14,0,10,1,2,1);
    shape('T',3,-1,10,-1,14,-2,17,-4,13,-1,10,0,3,0);
    stroke('C',3,-1,10,-1);stroke('C',10,-1,17,-4);
    stroke('q',-3,0,2,0);stroke('Y',2,-3,2,3);
    stroke('Y',2,3,-2,3);stroke('O',-2,3,-3,0);
    box('F',...xy(2,-3),2,2);
  }else if(type==='sword'){
    const blade=['L','T','Y','p'][tier%4],shine=['C','W','F','l'][tier%4];
    shape('U',2,-1,12,-1,15,0,12,2,2,2);
    shape(blade,3,-1,12,-1,15,0,12,1,3,1);
    stroke(shine,4,-1,13,-1);
    stroke('O',3,-3,3,3);stroke('Y',2,-3,2,3);
    stroke('h',-3,0,2,0);box('Y',...xy(-3,0),2,2);
  }else if(weapon==='rifle'||weapon==='scattergun'){
    const rifle=weapon==='rifle',muzzle=rifle?14:11;
    // The trigger hand anchors the stock. The other hand moves with
    // the fore-end, including the short pump after each scatter shot.
    const pump=!rifle&&attack?[0,0,0,0,1,2,2,1,0,0,0,0][f]:0;
    line('U',29,38,...xy(5-pump,1));
    shape(rifle?'U':'h',-5,-3,3,-3,3,0,-5,1);
    stroke(rifle?'J':'i',-5,-3,2,-3);
    shape('P',1,-3,muzzle,-3,muzzle,0,1,0);
    if(rifle){
      stroke('L',2,-3,muzzle,-3);stroke('T',2,-2,10,-2);
      stroke('J',1,-5,1,-3);stroke('V',-1,-5,5,-5);
      stroke('T',5,-6,5,-4);stroke('C',0,-6,4,-6);
      stroke('K',muzzle,-3,muzzle,-1);
    }else{
      stroke('I',1,-4,muzzle,-4);stroke('V',2,-3,muzzle,-3);
      stroke('L',1,-2,muzzle,-2);stroke('Y',muzzle,-4,muzzle,0);
      stroke('t',4-pump,0,8-pump,0);
    }
    fist(...xy(5-pump,1));
    if(attack&&f<2){
      const spread=rifle?2:5;
      shape(rifle?'T':'O',muzzle,-2,muzzle+3,-2-spread,muzzle+2,-2,17,-2,muzzle+3,spread-2);
      stroke(rifle?'W':'F',muzzle,-2,17,-2);
    }
  }else if(type==='gun'){
    shape('P',-2,-3,8,-3,8,1,2,1,-1,3);
    shape('V',-2,-3,7,-3,7,-1,0,-1);
    stroke('S',-1,-3,6,-3);stroke('T',2,-2,5,-2);
    stroke('Y',-1,-2,0,-2);stroke('G',8,-3,8,0);
    if(attack&&(special?[0,1,3,4,6,7]:[1,2]).includes(f)){
      shape('T',9,-2,11,-4,12,-2,16,-1,12,0,10,2);
      stroke('W',9,-1,14,-1);
    }
  }else if(weapon==='crossbow'){
    const loaded=!attack||f===0||f>7;
    const string=attack?[0,9,8,8,7,5,3,1,0,0,0,0][f]:0
    line('U',29,38,...xy(5,1))
    for(const k of [-1,1]){
      stroke('U',10,0,8,k*5);stroke('U',8,k*5,5,k*8);
      stroke('L',11,0,9,k*5);stroke('S',9,k*5,6,k*8);
      stroke('I',5,k*8,string,0);
      box('Y',...xy(5,k*8))
    }
    shape('h',-6,-2,11,-2,11,1,2,1,-5,2)
    stroke('t',-6,-2,-2,-2);stroke('L',0,-2,11,-2)
    stroke('i',-6,-1,11,-1);stroke('t',-5,1,10,1)
    stroke('Y',-6,-2,-5,2);stroke('V',9,0,11,0)
    if(loaded){
      stroke('W',1,-1,13,-1);
      shape('L',12,-3,16,-1,12,1);stroke('C',12,-3,16,-1)
      stroke('R',1,-4,4,-1);stroke('R',2,-4,5,-1)
    }
    box('Y',...xy(9,-1),2,2);
    fist(...xy(5,1));
  }else if(type==='bow'){
    // Shots are already in flight on the first update. Release now, then
    // nock and draw a fresh arrow over the remaining cooldown.
    const draw=attack?[9,0,2,0,0,0,1,2,3,5,7,8][f]:2;
    const long=weapon==='longbow';
    for(const k of [-1,1]){
      if(long){
        stroke('g',2,k,1,6*k);stroke('g',1,6*k,-2,10*k);
        stroke('s',3,k,2,6*k);stroke('s',2,6*k,-1,10*k);
        stroke('m',-1,10*k,-2,12*k);stroke('Y',2,4*k,3,4*k);
        stroke('S',-2,k*12,-draw,0);
      }else{
        stroke('h',2,k,1,5*k);stroke('h',1,5*k,-3,9*k);
        stroke('Y',3,k,2,5*k);stroke('Y',2,5*k,-2,9*k);
        stroke('S',-3,9*k,-draw,0);
      }
    }
    if(!attack||f===0||f>5){
      const end=(long?16:12)-draw;
      stroke('I',-draw,0,end-1,0);
      shape(long?'m':'T',end-4,-2,end,0,end-4,2);
      fist(...xy(-draw,0));
    }
  }else if(weapon==='staff'){
    stroke('h',-6,0,13,0);stroke('t',-6,1,13,1)
    stroke('Y',-6,0,-6,1);stroke('Y',7,0,7,1)
    if(attack){
      for(let i=0;i<4;i++){
        const t=f*.6+i*Math.PI/2,r=special?7:5
        const [sx,sy]=xy(12+Math.cos(t)*r,Math.sin(t)*r)
        box(i%2?'T':'l',sx,sy,2,sy>44?1:2)
      }
    }
    shape('p',9,0,13,-3,17,0,13,4)
    shape('T',11,0,13,-2,15,0,13,2);box('C',...xy(13,0),2,2)
    for(const k of [-1,1]){
      stroke('Y',8,0,10,k*4);stroke('F',10,k*4,13,k*4)
    }
    if(attack)fist(...xy(4,0))
  }else if(weapon==='wand'){
    // A one-handed grip, brass crescent and floating crystal. Cast sparks
    // follow the tip rather than rotating around the player's body.
    stroke('q',-2,0,7,0);stroke('p',-2,-1,6,-1)
    stroke('Y',3,-1,3,1);box('F',...xy(-2,0))
    for(const k of [-1,1]){
      stroke('Y',6,0,8,k*3);stroke('F',8,k*3,10,k*3)
    }
    shape('G',8,0,10,-2,12,0,10,2)
    stroke('T',9,0,11,0);box('C',...xy(10,-1))
    if(attack){
      for(let i=0;i<4;i++){
        const t=f*.6+i*Math.PI/2,r=special?7:5
        const [sx,sy]=xy(10+Math.cos(t)*r,Math.sin(t)*r)
        box(i%2?'T':'l',sx,sy,2,sy>44?1:2)
      }
    }else if(f%6<3)box('C',...xy(13,-2))
  }else{
    stroke('h',-4,0,11,0);stroke('t',-4,1,11,1);
    stroke('Y',6,0,6,1);
    if(type==='axe'){
      shape('V',8,-2,12,-2,11,2,13,5,8,6,6,4,9,1);
      shape('L',10,1,12,5,8,5,7,4);
      stroke('W',7,5,12,6);stroke('I',9,-2,12,-2);
    }else{
      shape('V',7,-6,11,-4,12,-1,11,3,7,6,9,1,9,-3);
      stroke('I',8,-5,11,-3);stroke('L',11,-3,11,3);stroke('I',11,3,7,6);
      box('Y',...xy(10,0),2,2);
    }
    if(attack)fist(...xy(4,0));
  }
  if(!guard){
    fittings(handLayer,xy,weapon,type,worn.weapon,f)
    fist(hx,hy)
    jewelry(handLayer,worn,hx,hy)
  }
  const hand=finish();
  const result=document.createElement('canvas');
  result.width=59;result.height=47;
  const ctx=result.getContext('2d');
  const wading=action==='wade'||action==='soak';
  if(wading)sink+=4;
  const sway=walking&&!side?[1,1,1,0,0,-1,-1,-1,-1,0,0,1][f]:attack&&!ranged&&type==='sword'?
    (action==='return'?-1:1)*[0,-1,-2,-2,-1,1,2,2,1,0,0,0][f]:0;
  const drawBody=()=>ctx.drawImage(body,(59-body.width)/2+(side?(back?-lean:lean):sway),47-body.height+sink);
  // The offhand follows the shoulder, with the shield strapped to the
  // back for two-handed actions. A guard transfers it to the raised wrist.
  const carried=rear||heavy||ranged&&weapon!=='gun'||fishing||weapon==='staff'&&attack
  let drawShield
  if((attack||walking||action==='jump')&&!rear&&!worn.armor?.style){
    // The two cloth tips lag behind the rushing shoulder, then curl forward
    // when the front boot plants. They pass behind the satchel and shield.
    const sign=back?-1:1
    const speed=attack?[2,2,3,5,8,11,12,11,9,5,3,2][f]:action==='run'?11:6
    const anchor=29+sign*(lean-5)
    for(let i=0;i<speed+6;i++){
      const k=i/(speed+6),x=anchor-sign*i
      const y=34+sink+Math.round(Math.sin(.46*i-f*.8)*k*2.2-(speed*.5-1)*k)
      const h=i>speed+2?1:3
      ctx.fillStyle=paint.H;ctx.fillRect(x,y+1,1,h+1)
      ctx.fillStyle=i%8<3?paint.Y:paint.O;ctx.fillRect(x,y,1,h)
      if(i<speed){ctx.fillStyle=paint.F;ctx.fillRect(x,y,1,1)}
      if(k>.54&&i<=speed+2){
        ctx.fillStyle=paint.H;ctx.fillRect(x,y+4,1,2)
        ctx.fillStyle=paint.Y;ctx.fillRect(x,y+4,1,1)
      }
    }
  }
  if(offhand==='shield'&&!guard){
    const shield=surface(15,16,back)
    drawGuard(shield,7,8,worn.shield,shieldTone)
    const u=rear?29+sway:side?21+lean:20+sway
    const v=(carried?36:38)+sink-(walking?Math.abs(wave):breath)
    const image=shield.finish()
    drawShield=()=>ctx.drawImage(image,(back?58-u:u)-7,v-8)
  }
  if(carried&&!rear)drawShield?.()
  if(!rear&&!behind)drawBody();
  if(!carried)drawShield?.()
  ctx.drawImage(hand,0,wading?3:0);
  if(rear||behind)drawBody();
  if(rear)drawShield?.()
  if(wading){
    ctx.clearRect(0,45,59,2);
    ctx.fillStyle='#65d9e6';ctx.fillRect(21-wave,45,15,1);
    ctx.fillStyle='#deffff';ctx.fillRect(20-wave,45,5,1);ctx.fillRect(34+wave,44,4,1);
  }
  if(action==='hurt'&&f<5){
    ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle=f<2?'#fffbebb8':'#ff655960';ctx.fillRect(0,0,59,47);
  }
  if(action==='teleport'&&f<9){
    ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle=f<3?'#edffffc9':'#a279ff66';ctx.fillRect(0,0,59,47);
    ctx.fillStyle='#96ffff';
    for(let y=0;y<47;y+=7)ctx.fillRect(0,(y+f*2)%47,59,1);
  }
  return result;
}

function roll(f,dir,worn){
  const {box,stamp,finish}=surface(27,31,dir===3);
  const height=[20,19,18,17,16,15,15,15,16,17,18,19][f];
  const t=(dir===2?-1:1)*f*Math.PI/6,cos=Math.cos(t),sin=Math.sin(t);
  if(worn.helmet?.style){
    // Curl the actual hood or visor into the tumble, including its plume.
    const sprite=surface(27,27,false,false,2,4)
    tunic(sprite,worn,0,false,false,f)
    uniformHead(sprite,worn.helmet,4,2,false,false,false,f)
    for(let y=-12;y<=12;y++)for(let x=-12;x<=12;x++){
      const i=13+Math.round((y*cos-x*sin)*1.24)
      const j=13+Math.round((x*cos+y*sin)*1.24)
      const color=j>=0&&j<27&&sprite.cells[i*27+j]
      if(color)box(color,13+x,height+y)
    }
    return finish()
  }
  const mask=['..W.........I..','..II.WWWWW.II..','..WIWWWWWWIII..','.WIIIIIIIIIIIS.',
    'IWISSSSSSSSSSIS','IISNNNNNNNNNSIM','ISNNNTTNNNTTNNS','ISNNNCTNNNCTNNS',
    'MSNNNGTNNNGTNNS','.MUSNNNNNNNSUM.','..MSUUUUUUUSM..','..OMSSSSSSSMO..',
    '...YYYYFFFFY...','...UOOOYYUUU...','....UIMMIUU....','....JUPPUUJ....'];
  if(!worn.armor?.style)stamp(1,height-5+f%4,['YFFYY....','..YYFFYY.','...OOYYYF','..OOH....']);
  const tones=helmTint(worn.helmet)
  for(let y=-11;y<=11;y++)for(let x=-11;x<=11;x++){
    const i=7+Math.round(y*cos-x*sin),ch=mask[i]?.[7+Math.round(x*cos+y*sin)]
    const color=i>=14&&worn.armor?worn.armor.m[3]:tones[ch]||ch
    if(ch&&ch!=='.')box(color,13+x,height+y);
  }
  return finish();
}

export function hitFlash(image,f){
  // Keep the silhouette readable through stagger. A narrow moving specular
  // edge crosses the figure, followed by a slower fading ember tint.
  const ctx=image.getContext('2d')
  ctx.globalCompositeOperation='source-atop'
  ctx.fillStyle=f<3?'#fff6cbad':f<6?'#ff754250':'#ff9f7124'
  ctx.fillRect(0,0,image.width,image.height)
  const row=Math.round((11-f)*image.height/11)
  ctx.fillStyle=f<7?'#fffce7b8':'#fff2bf55'
  for(let i=0;i<image.width;i+=3){
    const x=Math.round(image.width*.5)-i
    ctx.fillRect(i,row+Math.round(x*.5),3,2)
  }
  ctx.globalCompositeOperation='source-over'
  return image
}

function enemyPose(image,pose,f,dir,grounded=false){
  const {width:w,height:h}=image
  if(pose==='hit')return hitFlash(image,f)
  if(!['windup','rush','stun','land'].includes(pose))return image;
  const dest=document.createElement('canvas');
  dest.width=w+4;dest.height=h+6;
  const ctx=dest.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const rush=pose==='rush',charge=pose==='windup',stunned=pose==='stun';
  const sign=dir===3?-1:1;
  // Poses already articulate limbs and lean at their native resolution.
  const nudge=stunned?Math.round(Math.sin(f*Math.PI/6)):0
  ctx.drawImage(image,2+nudge,6)
  const spark=(x,y,tint)=>{
    ctx.fillStyle=tint;ctx.fillRect(x-1,y,3,1);ctx.fillRect(x,y-2,1,5);
    ctx.fillStyle='#fff9df';ctx.fillRect(x,y,1,1);
  };
  for(const k of [-1,1]){
    const x=Math.round(w*.5+2+k*w*.4);
    if(stunned){
      const t=k*Math.PI*.5+f*Math.PI/6;
      spark(Math.round(w/2+2+Math.cos(t)*7),4+Math.round(Math.sin(t)*2),'#ffe670');
    }else if(rush&&grounded){
      spark(x+k*Math.floor(f/4),h+2-Math.floor(f/2),f<6?'#ffcb68':'#ff8540')
    }else if(rush){
      ctx.fillStyle='#ffe9bb';
      ctx.fillRect(sign<0?w-4:0,Math.round(h*.62)+k*4,4+(f%4),1);
    }else if(charge){
      const y=8+Math.round((1-f/12)*h*.4)+k*2;
      spark(x,y,f>8?'#fff39a':'#ffaf54');
      ctx.fillStyle='#ff5948';ctx.fillRect(x+k*2,y+5,1,2);
    }else if(f<7){
      ctx.fillStyle='#feb87b';ctx.fillRect(x,h+3-f,2,2);
    }
  }
  return dest;
}

export function actor(kind,variant=0,frame=0,dir=0,pose='') {
  const f = frame & 3;
  const phase=pose?frame%12:f*3;
  if(Object.hasOwn(bloomActors,kind)){
    const image=bloomActors[kind](creatureSurface,phase,dir,pose)
    return enemyPose(image,pose,phase,dir,kind==='sporecap'||kind==='mossguard')
  }
  switch (kind) {
    case 'hero': {
      if(!pose)return hero(variant,f,dir)
      const [action,...pieces]=pose.split('|')
      const worn=outfit(pieces)
      return action==='roll'?roll(frame,dir,worn):equipped(variant,frame,dir,action,worn)
    }
    case 'ship': return ship(f);
    case 'fire': return fire(f);
    case 'chest': return chest(variant === 1,f);
    case 'sign': return sign();
    case 'letter': return letter(f);
    case 'shrine': return shrine(variant,f);
    case 'villager': return villager(variant,f,dir,pose==='walk');
    case 'angel': return angel(f,dir);
    case 'cow': return enemyPose(pastureCow(creatureSurface,variant,phase,dir,pose),pose,phase,dir,true);
    case 'slime': return enemyPose(slime(variant,phase,dir,pose),pose,phase,dir);
    case 'bat': return enemyPose(bat(variant,phase,dir,pose),pose,phase,dir);
    case 'wraith': return enemyPose(wraith(phase,dir,pose),pose,phase,dir);
    case 'demon': return enemyPose(demon(phase,dir,pose),pose,phase,dir);
    case 'crawler': return enemyPose(crawler(phase,dir,pose),pose,phase,dir);
    case 'hellBeast': return enemyPose(hellBeast(creatureSurface,phase,dir,pose),pose,phase,dir,true);
    case 'guardian': return enemyPose(guardian(variant,phase,dir,pose),pose,phase,dir);
    default: return hero(0,f,dir);
  }
}
