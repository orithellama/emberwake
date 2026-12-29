// Native-resolution backdrop. Keep each generated canvas until the viewport or realm changes.
const skies = [
  // From deep vacuum through haze and the sunlit edges of the gas clouds.
  '211936 271d3e 302349 392951 462e5e 55376d 69447c 85588d a16b9b',
  '271526 311627 3c1b2e 482031 602737 78333b 974043 b95648 dc7851',
  '342d61 3e3a73 4d4a84 5c5892 696aa4 867daf a691bc c7aec6 e9d1c6',
  '111226 16152e 1b193a 221e47 2a2458 352c69 4a3879 604c8f 8967a8',
  '131426 18182e 1e1b34 231d39 2a2241 32274b 392e55 47406a 564c77'
];
const planets = [
  // Dark rim, night side, penumbra, lowlands, crater floor, surface, ridges and light.
  '29203f 362e55 455278 4b8095 62a8b2 8ad0c9 b4f2dc e3ffea',
  '311c36 592241 843047 b04341 e46b45 f39557 ffbe6b ffeab6',
  '4d4182 6d5994 8f6eaa b986af da9da6 f2baa1 ffd69a fff5d3',
  '1e1b39 34264b 543268 7c428b a052a3 d875c0 f2a9d8 ffe3f4',
  '17182d 24243a 2a3051 2b455d 307379 4ca4aa 7bd5cd d4ffde'
];

const dither = [0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5];
const colors = list => list.split(' ').map(value => '#' + value);
const tau = Math.PI * 2;

function hash(x,y) {
  let k = Math.imul(x, 0x5a5bc639) ^ Math.imul(y, 0x96684107);
  k = Math.imul(k ^ (k >>> 16),0x45d9f3b);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
}

function noise(x,y) {
  const i = Math.floor(x), j = Math.floor(y);
  const a = x-i, b = y-j;
  return (hash(i,j)*(1-a) + hash(i+1,j)*a)*(1-b)
       + (hash(i,j+1)*(1-a) + hash(i+1,j+1)*a)*b - .5;
}

export function sky(width,height,realm=0) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const cells = new Array(width*height);
  const cave = realm===4;
  const base = colors(skies[realm] || skies[0]);
  const rock = colors(planets[realm] || planets[0]);
  const gold = realm===1 ? '#ffca76' : realm===3 ? '#95e3f7' : '#fcd89f';
  const ivory = '#fff8d8';
  const ice = realm===1 ? '#ff9c6a' : '#a9edf3';
  const spark = [gold,ice,rock[6],ivory];
  const small = width < height;
  const r = Math.round(Math.max(6,Math.min(height*.085,width*.092)));
  const cx = Math.round(width*(small ? .705 : .721));
  const cy = Math.round(Math.max(1.34*r,height*.159));
  const band = Math.max(100, Math.min(height,width*.92));
  const shift = realm*33;
  const set = (x,y,c) => {
    if(x>=0 && x<width && y>=0 && y<height) cells[y*width+x] = c;
  };
  const brush = (x,y,c,w=1,h=1) => {
    for(let i=0;i<w;i++) for(let j=0;j<h;j++) set(x+i,y+j,c);
  };
  const at = (x,y) => dither[(x&3) + ((y&3) << 2)] / 16;

  // Cloud banks break into narrow streaks along their upper edges.
  for(let x=0;x<width;x++) {
    const fold = Math.sin(x/band*3.6+shift)*band*.052;
    const drift = noise(x/71,shift+20)*band*.073 + noise(x/17,shift+9)*3;
    const ridge = height*.31 - (x-width*.34)*.23 + fold + drift;
    const haze = height*.66 + (x-width*.65)*.25 - fold + drift;
    for(let y=0;y<height;y++) {
      const mist = noise((x+shift)/48,(y+x*.13)/21);
      const detail = noise(x/18,(y+x*.15)/8);
      const grit = noise(x/5,y/3);
      const threshold = at(x,y);
      const distance = Math.min(Math.abs(y-ridge), Math.abs(y-haze)+band*.06)/band;
      const value = .88 + (1-y/height)*.74 + mist*.73 + detail*.23 + (threshold-.5)*.24;
      const strength = Math.max(0,1.1-distance*4.6);
      const cloud = cave ? .45 + mist*1.6 + detail + grit*.4 :
        strength*(3.25 + 4.2*mist + 2.2*detail + .85*grit + threshold*.32);
      const wisp = Math.abs(y - ridge + band*.102 + 7*detail + 3*grit) < 1.1;
      const tint = !cave && wisp && mist+detail>.14 ? 1 : 0;
      const tone = Math.max(0,Math.min(8,Math.floor(value+cloud+tint)));
      cells[y*width+x] = base[tone];
    }
  }

  function star(x,y,c,size=1) {
    set(x,y,c);
    if(size<2) return;
    brush(x-size+1,y,c,size*2-1);
    brush(x,y-size+1,c,1,size*2-1);
    set(x,y,ivory);
    if(size>2) {
      set(x,y-size,c); set(x,y+size,c);
      for (const i of [-1,1]) for(const j of [-1,1]) set(x+i,y+j,base[7]);
    }
  }

  function globe(x0,y0,radius,ringed) {
    // Both ring arcs are plotted in the same ellipse, one behind the disk and one in front.
    const angle = -.39;
    const co = Math.cos(angle), si = Math.sin(angle);
    const halo = radius * 2.26;
    for(let y=-Math.ceil(halo);y<=halo;y++) for(let x=-Math.ceil(halo);x<=halo;x++) {
      const distance = Math.sqrt(x*x+y*y) / radius;
      const d = at(x,y);
      const px = x+x0, py = y+y0;
      if(distance < 1 || distance>2.26) continue;
      if(d < (1.9-distance)*.34) set(px,py,base[5]);
      if(d > .82 + (distance-1)*.52) set(px,py,base[6]);
      if(distance<1.17 && d < (1.17-distance)*4.3) set(px,py,rock[3]);
    }
    function ring(front) {
      const points = Math.max(180,radius*12);
      const arcs = [[1.50,.272,base[7]], [1.71,.343,rock[3]], [1.78,.355,front?gold:base[8]], [1.95,.408,base[7]]];
      for(let k=0;k<arcs.length;k++) {
        const [rx,ry,c] = arcs[k];
        for(let i=0;i<=points;i++) {
          const a = i/points*Math.PI + (front?0:Math.PI);
          if(k===3 && (Math.sin(a*7)<.3 || Math.cos(a*6)<-.5)) continue;
          if(k===0 && (Math.cos(a*5)<-.25 || Math.cos(a*8)<-.3)) continue;
          const h = Math.cos(a)*rx*radius, v = Math.sin(a)*ry*radius;
          const x = Math.round(x0+h*co-v*si), y = Math.round(y0+h*si+v*co);
          if(k===2 && front) set(x,y+1,rock[1]);
          set(x,y,k===2 && Math.cos(a)<-.47 ? ivory : c);
        }
      }
    }
    if(ringed) ring(false);
    const craters = [
      [-.63,-.33,.16],[-.39,-.08,.085],[-.16,-.6,.105],[-.45,.42,.18],
      [-.06,.61,.082],[.34,-.56,.057],[.57,.14,.12],[.29,.33,.083],[-.72,.05,.052]
    ];
    for(let y=-radius;y<=radius;y++) for(let x=-radius;x<=radius;x++) {
      const u = x/radius, v = y/radius;
      const d = u*u + v*v;
      if(d>1.025) continue;
      const z = Math.sqrt(Math.max(0,1-d));
      const delta = at(x,y)-.5;
      const noise1 = noise(3.2*u,3.8*v);
      const noise2 = noise(11*u,14*v);
      const shade = -.77*u-.55*v-.31*z;
      let level;
      if(shade+delta*.14>0) {
        level = Math.min(7,Math.max(3,Math.floor(5.2+shade*1.84+noise1*1.5+noise2*.95+delta*.45)));
      } else {
        level = shade+delta*.13 > -.135 ? 3 : shade+delta*.15 > -.31 ? 2 : 1;
        if(noise1+noise2*.5>.4 && shade<-.35) level++;
      }
      if(ringed) for(const [a,b,size] of craters) {
        const du = (u-a)/size, dv = (v-b)/(size*.78), ratio = du*du+dv*dv;
        if(ratio>1.4) continue;
        if(ratio>1) level += du+dv<-.25 ? 1 : -1;
        else level -= du+dv<-.14 ? 2 : 1;
      }
      if(d>.925) level = shade>0?7:shade>-.43?5:3;
      set(x0+x,y0+y,rock[Math.max(0,Math.min(7,level))]);
    }
    if(ringed) ring(true);
  }

  // Scattered stars are sparse near the game board and denser along the gas clouds.
  for(let i=0;i<width*height/(cave?1400:450);i++) {
    const x = Math.floor(hash(i,93+shift)*width);
    const y = Math.floor(hash(72+shift,i)*height);
    const m = hash(i,11);
    const size = !cave && m>.96 ? 2 : 1;
    const color = m>.64 ? spark[i%4] : m>.26 ? base[7] : base[5];
    star(x,y,color,size);
  }
  if(cave) {
    for(let layer=0;layer<3;layer++) {
      const level = [4,2,0][layer];
      const gap = [13,21,34][layer];
      const offset = layer*15;
      for(let x=0;x<width;x++) {
        const index = Math.floor((x+offset)/gap);
        const f = (x+offset)/gap-index;
        const tip = .2 + hash(index,layer)*.6;
        const amp = (layer===0?.12:.08) + hash(index,33+layer)*.18;
        const shaft = Math.max(0,1-Math.abs(f-tip)*2.1);
        const len = Math.floor(band*(.036+amp*shaft*shaft+noise(x/33,layer)*.076) * (1-.34*layer));
        brush(x,0,base[level],1,len);
        if(f>tip && len>6) brush(x,0,base[level+1],1,len-2);
        if(hash(x,31+layer)>.89 && len>8) {
          brush(x,len-4,rock[3],1,4);
          set(x,len,rock[4]);
        }
      }
    }
  } else {
    globe(Math.round(width*.125),Math.round(height*.435),Math.round(r*.40),false);
    globe(Math.round(cx-r*1.42),Math.round(cy-r*.52),Math.round(r*.17),false);
    globe(cx,cy,r,true);
    star(Math.round(cx-r*1.39),Math.round(cy+r*.83),ivory,2);
    star(Math.round(width*.315),Math.round(height*.103),gold,3);
    star(Math.round(width*.19),Math.round(height*.257),ice,2);
    star(Math.round(width*.92),Math.round(height*.431),ivory,3);
    star(Math.round(width*.06),Math.round(height*.675),gold,2);
    star(Math.round(width*.525),Math.round(height*.804),ice,3);
    star(Math.round(width*.78),Math.round(height*.925),gold,2);
  }
  // Horizontal runs retain exact texel boundaries at every camera zoom.
  for(let y=0;y<height;y++) for(let x=0;x<width;) {
    const color = cells[y*width+x];
    let end = x+1;
    while(end<width && cells[y*width+end]===color) end++;
    ctx.fillStyle = color;
    ctx.fillRect(x,y,end-x,1);
    x = end;
  }
  return canvas;
}
