import {rank} from './professions.js'
import {itemArt} from './pack-art.js'
import {askFor,negotiatedSale,pitches} from './bargain.js'

export function showBargain(game,panel,{btn,node,store,item,count,opening,back,submit}){
  const {s}=game,{art,label}=item,base=opening.total
  const scroll=node('div','bidBody'),actions=node('div','bidActions')
  const caption=node('div','bidItem',count+' × '+label)
  caption.prepend(itemArt(art))
  const openingBid=node('div','openingBid','Offer · '+base+' crowns')
  openingBid.append(node('span','','Diplomacy Lv. '+rank(s,'diplomacy')))
  const reasons=pitches(s,art,count,opening)
  let choice=reasons[0]
  const ask=node('input','askPrice')
  ask.type='number'
  ask.inputMode='numeric'
  ask.min=base+1
  ask.max=1e9
  ask.value=base+Math.max(1,Math.ceil(base*.2))
  ask.setAttribute('aria-label','Your asking price in crowns for the whole lot')
  const step=delta=>{
    const b=btn(delta>0?'+':'−',()=>{
      ask.value=Math.min(1e9,Math.max(base+1,(Number(ask.value)||base)+delta))
      validate()
    },'stepOrder')
    b.setAttribute('aria-label',delta>0?'Raise price':'Lower price')
    return b
  }
  const entry=node('div','askEntry','Your price')
  entry.append(step(-1),ask,step(1))
  const options=node('div','pitches')
  for(const reason of reasons){
    const b=btn(reason.name,()=>{
      choice=reason
      for(const n of options.children)n.setAttribute('aria-pressed',String(n===b))
    },'pitch')
    b.append(node('span','',reason.locked?'Unlock at Diplomacy '+reason.level:reason.line))
    b.dataset.reason=reason.id
    b.disabled=!!reason.locked
    b.setAttribute('aria-pressed',String(choice===reason))
    options.append(b)
  }
  const cancel=btn('Back',back,'action cancelDeal')
  const offer=btn('Make offer',()=>{
    const deal=askFor(s,store,art,count,opening,Number(ask.value),choice.id)
    const bid=negotiatedSale(game,store,art,count,opening,deal)
    const reply=node('div','merchantReply',bid.error||(bid.counter?
      'I can’t pay '+deal.ask+'. How about '+bid.total+' crowns?':
      'Agreed. I’ll pay '+bid.total+' crowns.'))
    reply.setAttribute('role','status')
    scroll.replaceChildren(caption,openingBid,node('div','yourPitch','“'+choice.line+'”'),reply)
    if(bid.error){
      actions.replaceChildren(cancel,btn('Try again',edit,'action primary'))
    }else{
      scroll.append(node('div','bidGain','+'+(bid.total-base)+' crowns · +'+bid.xp+' bonus Diplomacy XP'))
      const accept=btn('Accept · '+bid.total,()=>submit(deal,bid,accept),'action primary acceptDeal')
      actions.replaceChildren(cancel,accept)
    }
    scroll.scrollTop=0
  },'action primary makeOffer')
  function validate(){
    offer.disabled=!ask.value||!ask.validity.valid
  }
  ask.oninput=validate
  ask.onkeydown=e=>{
    if(e.key==='Escape')back()
    if(e.key==='Enter')offer.click()
  }
  function edit(){
    scroll.replaceChildren(caption,openingBid,entry,node('div','pitchLabel','Make your case'),options)
    actions.replaceChildren(cancel,offer)
    validate()
    scroll.scrollTop=0
  }
  panel.replaceChildren(scroll,actions)
  edit()
}
