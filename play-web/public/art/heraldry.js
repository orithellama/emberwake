// Native-pixel courier dyes and clasped mastery mantles.
export const dyes=[
  ['Dawn','#fff28a','#ffcf36','#e7772a','#8f4152'],
  ['Lagoon','#c1fff1','#38ebd4','#148ba7','#244587'],
  ['Orchid','#ffceff','#da7bfc','#8150c6','#552977'],
  ['Rose','#ffe8c0','#ff898d','#d43c66','#7a2355'],
  ['Fern','#faffac','#aee967','#40a36b','#136167'],
  ['Midnight','#b4e7ff','#649bd7','#495b9c','#282859']
]
export const masks=['Pearl','Sea glass','Amethyst','Foxfire','Wild sage']
export const lenses=['Sky','Seafoam','Lilac','Ruby','Jade','Amber']
export function appearance(id,mask,eyes,cape){
  const [,F,Y,O,H]=dyes[id]||dyes[0]
  const shell=dyes[mask]||dyes[0],iris=dyes[eyes]||dyes[0]
  return {scarf:{F,Y,O,H},tint:{...mask?{W:shell[1],I:shell[2],S:shell[3],M:shell[4]}:{},
    ...eyes?{Z:iris[1],T:iris[2],G:iris[3]}:{}},cape:Number(cape)||0}
}
export function mantle({stamp},cape,rear,side,bob,tail){
  const [,a,b,c,d]=dyes[(cape-1)%dyes.length]
  const trim={a,b,c,d,h:'#ffdc84',e:'#fff9e2'}
  if(rear){
    stamp(4,15-bob,[
      '..hhbbbbbbhh..','.dhhhhhhhhhhd.','.dcbabbabbacd.','.dcbbaaaabbcd.',
      '.dcbcchhccbcd.','.dcbbheehbbcd.','dcbbchhhhcbbcd','dcbccbhhbccbcd',
      'dcbccbbbbccbcd','dhhhhhhhhhhhhd','..hd......dh..'
    ],trim)
    for(let k=0;k<5;k++)if(cape&(1<<k))stamp(7+2*k,23-bob,['e'],trim)
    if(cape&32)stamp(10,18-bob,['ee'],trim)
  }else if(side){
    stamp(0,17-bob+Math.round(tail/2),['.....hhab','....ahbbc','...ahbbcd','..ahbbcd.','.ahbbcd..','ahbbcd...','hhhhd....'],trim)
  }else{
    for(const x of [3,17])stamp(x,16-bob,['.hh','heb','hbc','hbd','hcd','hd.'],trim)
  }
}
