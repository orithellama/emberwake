// Pixel lettering built on a double grid for stepped serifs and a gilded face.
const alphabet={
  E:['1111111','1111111','1100001','1100000','1111100','1111100','1100000','1100001','1111111','1111111'],
  M:['110000011','111000111','111101111','111111111','110111011','110010011','110000011','110000011','110000011','110000011'],
  B:['1111110','1111111','1100011','1100011','1111110','1111111','1100011','1100011','1111111','1111110'],
  R:['1111110','1111111','1100011','1100011','1111111','1111100','1101110','1100110','1100011','1100011'],
  W:['110000011','110000011','110000011','110000011','110010011','110111011','111111111','111101111','111000111','110000011'],
  A:['0011100','0111110','1110111','1100011','1100011','1111111','1111111','1100011','1100011','1100011'],
  K:['1100011','1100011','1100110','1101100','1111000','1111100','1101110','1100110','1100011','1100011']
}
export function logo(c){
  c.width=160;c.height=37
  const p=c.getContext('2d'),cells=[]
  let x=5
  for(const [i,l] of [...'EMBERWAKE'].entries()){
    const rows=alphabet[l],cap=i===0||i===8
    for(let y=0;y<20;y++){
      const row=rows[Math.floor(y/2)]
      for(let j=0;j<row.length*2;j++)if(row[j>>1]==='1'){
        const xx=x+j,yy=6+y
        cells.push([xx,yy])
        if(cap&&y<2)cells.push([xx,yy-2])
        if(cap&&j<4&&y>=16)cells.push([xx,yy+4])
        if(cap&&i===8&&j>=10&&y>=16)cells.push([xx,yy+4])
      }
    }
    x+=rows[0].length*2+2
  }
  const paint=(x,y,w,h,tone)=>{p.fillStyle=tone;p.fillRect(x,y,w,h)}
  for(const [x,y] of cells)paint(x-2,y-2,5,10,'#160e28')
  for(const [x,y] of cells)paint(x-1,y-1,3,7,'#592349')
  for(const [x,y] of cells)paint(x-1,y-1,3,5,'#2b1539')
  for(const [x,y] of cells)paint(x,y+1,1,3,'#b74540')
  const on=new Set(cells.map(([x,y])=>x+y*160))
  for(const [x,y] of cells){
    const key=x+y*160
    const light=!on.has(key-160)||!on.has(key-1),shade=!on.has(key+160)||!on.has(key+1)
    const col=['#fffadc','#ffedb2','#ffe08b','#ffca68','#ffac54','#fa9350','#f68448'][Math.max(0,Math.floor((y-5)/4))]
    paint(x,y,1,1,light?'#fffbdc':shade?'#e06b38':col)
  }
  for(const [cx,cy] of [[4,6],[144,5],[82,24]]){
    paint(cx-4,cy,9,1,'#fff2b0');paint(cx,cy-4,1,9,'#fff2b0');paint(cx-1,cy-1,3,3,'#ffffe4')
  }
}
