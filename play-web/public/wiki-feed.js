// One search produces an ordered list of references. Keep only the batches
// near the reader painted, even after scrolling through thousands of sprites.
const batchSize=24
export function createFeed({root,grid,more,card}){
  let entries=[],blocks=[],near,end,frame
  const mount=block=>{
    if(block.childElementCount)return
    const start=+block.dataset.start
    block.replaceChildren(...entries.slice(start,start+batchSize).map(card))
    block.style.height=''
  }
  function append(height=0){
    const block=document.createElement('div')
    block.className='batch'
    block.dataset.start=blocks.length*batchSize
    blocks.push(block)
    if(height)block.style.height=height+'px'
    else mount(block)
    grid.append(block)
    near?.observe(block)
    more.hidden=blocks.length*batchSize>=entries.length
    return block
  }
  function loadMore(focus=false){
    if(more.hidden||!more.getClientRects().length)return
    const block=append()
    if(focus)block.querySelector('a')?.focus()
    // A very tall viewport may still contain the end marker after appending.
    end?.unobserve(more)
    if(!more.hidden)end?.observe(more)
  }
  more.onclick=()=>loadMore(true)
  function stop(){
    cancelAnimationFrame(frame)
    near?.disconnect()
    end?.disconnect()
  }
  function snapshot(){
    return blocks.map(block=>block.getBoundingClientRect().height)
  }
  function show(items,heights=[]){
    stop()
    grid.replaceChildren()
    blocks=[]
    entries=items
    more.hidden=true
    if(!entries.length)return
    if('IntersectionObserver' in window){
      near=new IntersectionObserver(changes=>{
        for(const {target,isIntersecting,boundingClientRect} of changes){
          if(!target.isConnected)continue
          if(isIntersecting)mount(target)
          else if(target.childElementCount&&boundingClientRect.height&&!target.contains(document.activeElement)){
            target.style.height=boundingClientRect.height+'px'
            target.replaceChildren()
          }
        }
      },{root,rootMargin:'1400px 0px'})
      end=new IntersectionObserver(rows=>{
        if(rows.some(row=>row.isIntersecting)){
          cancelAnimationFrame(frame)
          frame=requestAnimationFrame(()=>loadMore())
        }
      },{root,rootMargin:'460px 0px'})
    }
    append()
    for(let i=1;i<heights.length&&!more.hidden;i++)append(near?heights[i]:0)
    if(!more.hidden)end?.observe(more)
  }
  function restore(id){
    const i=entries.findIndex(p=>p.id===id)
    const block=i>=0&&blocks[Math.floor(i/batchSize)]
    if(!block)return
    mount(block)
    block.children[i%batchSize]?.focus({preventScroll:true})
  }
  return {show,snapshot,restore,stop}
}
