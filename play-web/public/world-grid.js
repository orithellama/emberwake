export const W=560, H=440
export function hash(seed,...keys){
  let n=seed|0
  for(const k of keys){
    n=Math.imul(n^(k|0),0x45d9f3b)
    n=Math.imul(n^(n>>>16),0x45d9f3b)
    n^=n>>>16
  }
  return n>>>0
}
export const relayLot=n=>n%100>=18&&n%100<23&&n%13===0
