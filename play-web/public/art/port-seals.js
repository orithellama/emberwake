// A single crest is repeated on the harbour gate, the town colours and the
// mosaics beneath the ship. The same province can trade under different skies.
const seals={
  orchard:['....xx.','...xx..','.xx.xx.','xxx.xxx','xxxooxx','.xxxxx.','..x.x..'],
  foundry:['...x...','...xx..','.x.xx..','xx.x.xx','xxxooxx','.xooox.','..xxx..'],
  aerie:  ['x..o..x','xx...xx','.xx.xx.','..xox..','xx.x.xx','...x...','...x...'],
  crypt:  ['..xxx..','.xx..x.','xx.....','xx...o.','xx.....','.xx..x.','..xxx..'],
  reef:   ['..xxx..','.x...x.','....x..','..ox.xx','x.xxx..','xx...xx','.......'],
  tundra: ['x..x..x','.x.x.x.','..xxx..','xxxooxx','..xxx..','.x.x.x.','x..x..x'],
  bastion:['x..x..x','xxxxxxx','.x...x.','.x.o.x.','.x.o.x.','.x...x.','xxxxxxx'],
  quarry: ['...x...','..xox..','.x.oxx.','x..o..x','.x...x.','..x.x..','...x...'],
  grove:  ['...o...','..xxx..','.xxxxx.','x.x.x.x','..xxx..','...x...','.xxxxx.'],
  refinery:['..xxx..','..x.x..','..x.x..','.x...x.','x..o..x','xxxxxxx','.xxxxx.'],
  neon:   ['x..xxxx','.x....x','..x..x.','...o...','.x..x..','x....x.','xxxx..x']
}
export const portSeal=style=>seals[style]||seals.orchard
