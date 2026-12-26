// All coordinates are native sprite pixels. The renderer owns scaling and shadows.
const paint = {
  N: '#17152e', D: '#251933', P: '#452a53', V: '#69517b', L: '#9a82a3', W: '#fff9df',
  I: '#ffe9bb', S: '#dfaca2', M: '#a46b7c', R: '#f55251', A: '#ff9261', B: '#a53653',
  Y: '#ffcf36', F: '#fff28a', O: '#e7772a', H: '#8f4152', U: '#433e82', J: '#656bb3',
  T: '#6cf5ed', C: '#fbffff', G: '#259fae', K: '#275475', Z: '#a4f5ff',
  q: '#783c9f', p: '#b764d5', l: '#ffadfa', j: '#624066', h: '#8f575c', t: '#c7865a',
  i: '#efb66a', s: '#50aa90', g: '#206165', m: '#b8ffbd'
};

function surface(width, height, reverse) {
  const cells = new Array(width * height);
  const put = (c, x, y) => {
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
      const color = cells[i];
      if (!color && !(cells[i-width] || cells[i+width] || (x && cells[i-1]) || (x < width-1 && cells[i+1]))) continue;
      ctx.fillStyle = color || paint.D;
      ctx.fillRect(reverse ? width - 1 - x : x, y, 1, 1);
    }
    return canvas;
  }
  return { put, box, line, poly, oval, stamp, finish };
}

function hero(tier, f, dir, unarmed=false) {
  const { put, box, stamp, line, finish } = surface(23, 29, dir === 3);
  const side = dir === 1 || dir === 3;
  const rear = dir === 2;
  const bob = f % 2;
  const leg = [0, -1, 0, 1][f];
  const blade = ['L', 'T', 'Y', 'p'][tier % 4];
  const gleam = ['C', 'C', 'F', 'l'][tier % 4];
  const sword = () => stamp(15, 14 - bob, [
    '......a','.....ab','....abb','...abb.','..abb..','.Ybb...','..Y....','.PYF...','P..H...'
  ], {a:gleam,b:blade});
  if (rear&&!unarmed) sword();
  // Boots, undersuit, cuirass, gloves.
  stamp(7 + leg, 23 + Math.min(leg, 0), ['.NUU.', '.NUJ.', 'NUUU.', 'NNNN.']);
  stamp(13 - leg, 23 - Math.max(leg, 0), ['NUU.', 'NUJ.', 'NUUU', 'NNNN']);
  if (side && f % 2) box('N', 8, 24, 8, 2);
  stamp(5, 16-bob, [
    '...UUUUPPP...', '..UJUUUUPPP..', '.IWSSSSSSUUP.', 'IWDIWIISDSSM.',
    'SSDIWISSDSSM.', 'MUDSSSSMDUUP.', 'PUDDDYYDDPPP.', '.DNUUDYUUPD..', '..NNPDPPPN...'
  ]);
  if (rear || side) stamp(rear ? 8 : 5, 18-bob, [
    '.DDDDD.','DIWIISD','DIUUVSD','DSSSSMD','DMBBHMD','.DDDDD.'
  ]);
  if (!rear&&!unarmed) sword();
  // The split tail of the scarf streams out behind the helmet.
  const tail = [0, -1, 0, 1][f];
  stamp(1, 15+tail-bob, [
    'YFYY.......','..FFYYY....','...YYFFYYY.','..OYOOYYFY.','.OOH..OOOOY','H.....H....'
  ]);
  stamp(6, 15-bob, [
    '.FFFFFYYYYY.', 'YFYYYYYYYOOY','YOYYYYYOOOH.', 'OOHHOOOOHH..','..OHYYOH....'
  ]);
  if (side) {
    stamp(4, 2-bob, [
      '.WW.........II.', '.WII..WWWW.IIS.', '.WIIIIWWWWWISS.', '.WIIIIIIIIIIIS.',
      '..IWWWWWWIIIIIS','..WIIWIIIISSSSS','..IIIIISSNNNNNN','..ISSSUDNNNNNNN',
      '.SSWISDNNNNNNNN','.MSIYSNNNTTNNNT', '..MSSDNNNTCNNNC','..MMSUNNNTTNNNT',
      '...MSMUNNNNNNNN','....MMSSUUUUUU.', '.....MSSSSSSM..'
    ]);
  } else {
    stamp(4, 2-bob, [
      'WW...........II','WII.........IIS','WSSI.WWWWW.IIMS','WSAIIWWWWWIIAMS',
      'IWIIWWWWWWIIIIS','.WWWWIIIIIIIIS.', '.WIIISSSSISSSS.','IISSSMMMMMSSSSS',
      'WSSMMUUUUUMMSSM','ISMUNNNNNNNUMSM','MSSUNNNNNNNUSMM','.MSUUNNNNNUUSM.',
      '.MMSUUUUUUUSMM.','..MMSSSSSSSMM..','....MMMMMMM....'
    ]);
    if (rear) {
      stamp(5, 8-bob, [
        'WWIIIIIIIISSS','WIIIIIIIIISSS','IIISIIIIISSSS','ISISSSSSSSSSM',
        'SSSLMSSSMLSSM','SSSMMMMMMMSSM','MSSSSSSSSSSMM','.MMSSSSSSMMM.'
      ]);
    } else {
      stamp(5, 8-bob, [
        'IIISSSSSSSSIS','ISSNNNNNNNSSS','SSNNNNNNNNNSM','MNNNNNNNNNNNM',
        'MNNZTNNNTZNNM','MNNCTNNNTCNNM','.UNTGNNNGTNU.','..UUNNNNNUU..','....SSSSS....'
      ]);
      put('Y', 11, 6-bob);
      line('O', 10, 5-bob, 11, 6-bob, 12, 5-bob);
    }
  }
  return finish();
}

function ship(f) {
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
  strut(24,52); strut(56,56);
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

function slime(variant, f, dir) {
  const {oval, box, stamp, put, line, finish} = surface(21,17,dir===3);
  const [a,b,c,d] = [['l','p','q','P'],['I','A','R','B'],['m','s','g','K'],['Z','J','U','P']][variant%4];
  const y = [0,1,0,-1][f];
  oval(d,10,12,9,3);
  oval(c,10,9+y,8,6-y);
  oval(b,9,7+y,6,5);
  box(b,7,2+y,5); box(c,5,14,10); box(d,4,15,12);
  box(b,6,8+y,10,3); box(b,4,11+y,4,2);
  stamp(6,3+y,['.aaa.','aaW..','aW...'],{a});
  put('W',4,7+y);
  box('N',7,8+y,2,3); box('N',13,8+y,2,3);
  put('W',7,8+y); put('W',13,8+y);
  box(a,4,10+y,2); box(a,15,10+y,2);
  line('N',10,11+y,11,11+y);
  box(b,9,13,3);
  put(a,3,13); put(a,16,6+y);
  return finish();
}

function bat(variant,f,dir) {
  const { stamp, poly, line, finish } = surface(31,23,dir===3);
  const y = [0,1,2,1][f];
  const [a,b,c,d] = [['l','p','q','P'],['I','A','R','B'],['Z','T','G','K'],['Z','J','U','P']][variant%4];
  for (const mirror of [0,1]) {
    const coords = pts=>pts.map((v,i)=>!mirror || i%2 ? v : 30-v);
    const h = [5,1,12,8][f];
    poly('D', ...coords([10,12-y, 5,h, 1,h+1, 2,h+6, 1,h+10, 4,h+8, 6,h+9, 7,h+7, 11,15-y]));
    poly(c,...coords([10,12-y, 5,h+1, 2,h+1, 3,h+4, 2,h+8, 4,h+7, 6,h+8, 7,h+6, 10,14-y]));
    line(b,...coords([2,h+1,5,h+1,9,11-y]));
    line(d,...coords([5,h+2,6,h+7]));
  }
  stamp(9,6-y,[
    'b..........b','bb........bb','bcc......ccb','cacPddddPcac','dcPdddPddPcd',
    '.PPPNNNNPPP.', '.DNaNNNNaND.', '.DNCNNNNCND.', '..DNNNNNND..','..PIBRRBIP..',
    '...IPPPPI...','....PPPP....'
  ],{a,b,c,d});
  return finish();
}

function wraith(f,dir) {
  const { stamp, box, put, finish } = surface(24,31,dir===3);
  const up = [0,1,2,1][f];
  stamp(2,3-up,[
    '........JJJ.........','......JJUUUJ........','.....JUUUUPPU.......','....JUUUUPPPPU......',
    '...JUUUUUUUPSPU.....','..JUUUJUUUPPSPPU....','..UUJUUNNUPPPPPU....','..UJUUNNNNNUPPPU....',
    '.UJUNNNNNNNNNUPPU...', '.UUUNNNNNNNNNUPPU...', '.UPNNTTNNNTTNPPPU...', '.UPNNCTNNNTCNNPPU...',
    '.UUNNNNNNNNNNUPUU...', '..JUUUNNNNNNUPPU....','..UJJUUPPPPUPPUU....', '..UJUPJUUPJPPJUPU...',
    '.UUUPPUUTUUPPPUPPU..','JUUPPPPUTUPPPPPUPU..','UUPPPPPPUUPPPPPPUUU.','UNPPPPPPUPPPPPPPNUU.',
    'U.PPUUPPPPPPPUPP..U.', '..PUUPPPUPPPPUUP..U.','..PUPPPUPUUPPUPP....','..PUP.UP.UUUPPUP....',
    '..UU..UP..UUUP.U....','..U..UP...UU.U......'
  ],{S:'J'});
  box('T',4+up,28-up,1,2); put('G',19-up,29-up); put('G',3,6+up);
  return finish();
}

function demon(f,dir) {
  const { stamp, line, put, finish } = surface(25,27,dir===3);
  const step = f%2;
  stamp(4,20,[
    '..DUUPPPPPPPD....','..DPPUSUUPPPD....','..DPUPPPPDDPD....','..DPUD..DPPPD....',
    '.DPPPD..DPPPPD...','.SDSD....SDDSD...'
  ]);
  stamp(1,2-step,[
    '..I...............I....','..SI.............IS....','..SS.....RA......SS....',
    '..MSS..RARARR...SSM....','...MSRRRARRRRRRSSM.....','....HRAARRRBRRRHH......',
    '....BRAARBHHBRRRB......','...RRRRBNNNNNBRRRB.....','...RRBNNNNNNNNNBRB.....',
    '...RBNFFYNNNYFFNBB.....','...RBNNYONNNOYNBBB.....','...BBNNNNNNNNNNNBB.....',
    '...HBBNNNNNNNNNBBH.....','....HBSISRRRISISB......','.....HBBSHHHSBBH.......',
    '....RRPBBBBBBPPPBB...R.','...ARRPPRRHRRPPPRRB.RY.','...RBBPPRRHRRPPPBRB.AR.',
    '...HBBDPPYYPPPDDBBH..B.','...ISSDPPPPPPPDSSSI.BB.','.............DD....BB..'
  ]);
  line('B',20,20-step,20,23-step,18,24-step,16,24-step);
  put('Y',22,18-step);
  return finish();
}

function guardian(variant,f,dir) {
  const { stamp, poly, line, box, put, finish } = surface(53,56,dir===3);
  const n = variant % 4;
  const [a,b,c,d] = realms[n];
  const [e,g,h] = [
    ['L','V','P'],['S','M','H'],['W','I','M'],['l','q','P']
  ][n];
  const palette = {a,b,c,d,e,g,h};
  const up = [0,1,2,1][f];
  // Shattered mantle, boots and talons.
  poly('D', 19,23, 33,23, 38,39, 43,47, 35,46, 34,50, 26,45, 17,50, 14,45, 9,46, 15,33);
  poly(d, 18,27, 33,25, 38,39, 41,46, 36,44, 32,47, 25,44, 18,48, 14,44, 11,45);
  for (const flip of [false,true]) {
    const x = t=>flip?52-t:t;
    const pts = arr=>arr.map((v,i)=>i%2?v:x(v));
    const fill = (color,...arr)=>poly(color,...pts(arr));
    const stroke = (color,...arr)=>line(color,...pts(arr));
    const step = (flip ? f===1 : f===3) ? -2 : 0;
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
    const y = flip ? up : 2-up;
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
  if (f===2) box(a,25,28-up,3,2);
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

// Draw a weapon in its own coordinate system. Positive u runs down its
// length, v across the grip. Wrist, second hand and blade move together.
function equipped(tier,f,dir,pose){
  const attack=pose==='slash'||pose.endsWith('Attack');
  const type=pose==='slash'?'sword':pose.replace('Attack','');
  const rear=dir===2, side=dir===1||dir===3;
  const back=dir===3;
  const ranged=type==='bow'||type==='gun';
  const body=hero(tier,attack?[0,1,1,0][f]:f,dir,true);
  const {box,line,poly,stamp,finish}=surface(51,43,back);
  const aim=side?0:rear?-81:55;
  let angle=type==='staff'?-81:ranged?-25:type==='sword'?-51:-65;
  let hx=type==='staff'?33:31,hy=34-(f%2);
  if(attack){
    if(ranged){
      angle=aim+[type==='gun'?-18:-9,0,-12,0][f];
      hx=side||rear?[34,35,34,35][f]:[31,29,30,30][f];
      hy=(rear?27:side?33:32)+[0,0,-2,0][f];
    }else{
      angle=side?[-113,-51,9,47][f]:rear?[4,-48,-109,-167][f]:[-60,4,126,185][f];
      if(type==='staff')angle=side?[-96,-41,0,-24][f]:rear?[-72,-80,-91,-84][f]:[-71,-26,64,-18][f];
      hx=side?[29,32,34,32][f]:rear?[31,31,19,19][f]:[31,33,23,19][f];
      hy=side?[32,32,33,32][f]:rear?27:[32,34,31,33][f];
    }
  }
  const a=angle*Math.PI/180;
  const xy=(u,v)=>[hx+Math.round(u*Math.cos(a)-v*Math.sin(a)),
    hy+Math.round((u*Math.sin(a)+v*Math.cos(a))*(attack&&Math.sin(a)>.28 ? .59 : 1))];
  const stroke=(c,u,v,l,w)=>line(c,...xy(u,v),...xy(l,w));
  const shape=(c,...p)=>{
    const list=[];
    for(let i=0;i<p.length;i+=2)list.push(...xy(p[i],p[i+1]));
    poly(c,...list);
  };
  const fist=(x,y)=>stamp(x-2,y-2,['.IIS.','IWISM','ISSSD','.UUP.']);
  const [x0,y0]=[hx<25?20:30,34];
  line('U',x0,y0,hx,hy);line('J',x0,y0-1,hx,hy-1);
  if(type==='sword'){
    const blade=['L','T','Y','p'][tier%4],shine=['C','W','F','l'][tier%4];
    shape('U',2,-1,12,-1,15,0,12,2,2,2);
    shape(blade,3,-1,12,-1,15,0,12,1,3,1);
    stroke(shine,4,-1,13,-1);
    stroke('O',3,-3,3,3);stroke('Y',2,-3,2,3);
    stroke('h',-3,0,2,0);box('Y',...xy(-3,0),2,2);
  }else if(type==='gun'){
    shape('P',-2,-3,8,-3,8,1,2,1,-1,3);
    shape('V',-2,-3,7,-3,7,-1,0,-1);
    stroke('S',-1,-3,6,-3);stroke('T',2,-2,5,-2);
    stroke('Y',-1,-2,0,-2);stroke('G',8,-3,8,0);
    if(attack&&f===1){
      shape('T',9,-2,11,-4,12,-2,16,-1,12,0,10,2);
      stroke('W',9,-1,14,-1);
    }
  }else if(type==='bow'){
    const draw=attack?[4,6,0,2][f]:2;
    for(const k of [-1,1]){
      stroke('h',2,k,1,5*k);stroke('h',1,5*k,-3,9*k);
      stroke('Y',3,k,2,5*k);stroke('Y',2,5*k,-2,9*k);
      stroke('S',-3,9*k,-draw,0);
    }
    if(!attack||f!==2){
      stroke('I',-draw,0,11-draw,0);
      shape('T',8-draw,-2,12-draw,0,8-draw,2);
      fist(...xy(-draw,0));
    }
  }else{
    stroke('h',-4,0,11,0);stroke('t',-4,1,11,1);
    stroke('Y',6,0,6,1);
    if(type==='staff'){
      shape('p',7,0,11,-3,15,0,11,4);
      shape('T',9,0,11,-2,13,0,11,2);box('C',...xy(11,0),2,2);
      for(const k of [-1,1]){
        stroke('Y',7,0,9,k*4);stroke('F',9,k*4,11,k*4);
      }
    }else if(type==='axe'){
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
  fist(hx,hy);
  const hand=finish();
  const result=document.createElement('canvas');
  result.width=51;result.height=43;
  const ctx=result.getContext('2d');
  const drawBody=()=>ctx.drawImage(body,14+(attack&&side?(back?-1:1)*[0,1,2,1][f]:0),14);
  if(!rear)drawBody();
  ctx.drawImage(hand,0,0);
  if(rear)drawBody();
  return result;
}

function roll(f,dir){
  const {box,stamp,finish}=surface(23,29,dir===3);
  const height=[19,16,15,18][f];
  const mask=['..W.........I..','..II.WWWWW.II..','..WIWWWWWWIII..','.WIIIIIIIIIIIS.',
    'IWISSSSSSSSSSIS','IISNNNNNNNNNSIM','ISNNNTTNNNTTNNS','ISNNNCTNNNCTNNS',
    'MSNNNGTNNNGTNNS','.MUSNNNNNNNSUM.','..MSUUUUUUUSM..','..OMSSSSSSSMO..',
    '...YYYYFFFFY...','...UOOOYYUUU...','....UIMMIUU....','....JUPPUUJ....'];
  stamp(1,height-5+f,['YFFYY....','..YYFFYY.','...OOYYYF','..OOH....']);
  const t=dir===2?(4-f)%4:f;
  mask.forEach((row,j)=>[...row].forEach((ch,i)=>{
    if(ch==='.')return;
    const x=i-7,y=j-7;
    box(ch,12+[x,-y,-x,y][t],height+[y,x,-y,-x][t]);
  }));
  return finish();
}

function enemyPose(image,pose,f,dir){
  if(pose!=='windup'&&pose!=='rush')return image;
  const {width:w,height:h}=image;
  const leap=pose==='rush';
  const dest=document.createElement('canvas');
  dest.width=w+12;dest.height=h+6;
  const ctx=dest.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const sign=dir===3?-1:dir===1?1:0;
  const lean=(leap?5:-3)*sign;
  const height=Math.round(h*(leap ? .91 : [.94,.88,.82,.86][f]));
  const lift=leap?[1,4,5,2][f]:0;
  for(let i=0;i<height;i++){
    const dx=Math.round(lean*(1-i/height));
    ctx.drawImage(image,0,Math.floor(i*h/height),w,1,6+dx,h+6-height-lift+i,w,1);
  }
  for(const k of [-1,1]){
    const x=6+Math.round(w*.5)+k*Math.round(w*.38);
    ctx.fillStyle=leap?'#ffe9bb':'#ffaf54';
    if(leap){
      for(let m=0;m<2;m++){
        const y=Math.round(h*(.5+.25*m));
        if(sign)ctx.fillRect(sign<0?w+2:0,y+k*2,8,1);
        else ctx.fillRect(x+m*2,dir===0?2:h-3,1,6);
      }
    }else{
      const y=8+((k===1?f:3-f)*3);
      ctx.fillRect(x,y,1,5);
      ctx.fillRect(x-1,y+2,3,1);
      ctx.fillStyle='#ff5948';ctx.fillRect(x+k*2,y+5,1,2);
    }
  }
  return dest;
}

export function actor(kind,variant=0,frame=0,dir=0,pose='') {
  const f = frame & 3;
  switch (kind) {
    case 'hero': return pose==='roll'?roll(f,dir):pose?equipped(variant,f,dir,pose):hero(variant,f,dir);
    case 'ship': return ship(f);
    case 'fire': return fire(f);
    case 'chest': return chest(variant === 1,f);
    case 'sign': return sign();
    case 'letter': return letter(f);
    case 'shrine': return shrine(variant,f);
    case 'villager': return villager(variant,f,dir,pose==='walk');
    case 'angel': return angel(f,dir);
    case 'slime': return enemyPose(slime(variant,f,dir),pose,f,dir);
    case 'bat': return enemyPose(bat(variant,f,dir),pose,f,dir);
    case 'wraith': return enemyPose(wraith(f,dir),pose,f,dir);
    case 'demon': return enemyPose(demon(f,dir),pose,f,dir);
    case 'guardian': return enemyPose(guardian(variant,f,dir),pose,f,dir);
    default: return hero(0,f,dir);
  }
}
