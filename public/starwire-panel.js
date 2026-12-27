import {book,connected,quote,prices,listings,submit,payout,collect} from './starwire.js'
import {itemArt} from './pack-art.js'
import {stacks} from './pack.js'
import {details} from './stores.js'
import {icon} from './art/icons.js'

export function starwirePanel(game,body,{el,btn,action,save}){
  const {s}=game,online=connected(game)
  const head=el('div','wireHeading'),bar=el('div','wireModes'),view=el('div','wireView')
  const note=el('div','wireNote')
  note.setAttribute('role','status')
  body.append(head,bar,view,note)
  function render(mode,selected='',message=''){
    const b=book(s),buy=mode==='buy'
    const name=s.inside==='moon'?'Vesper':game.w.name
    head.replaceChildren(el('strong','',name+' · '+(online?'Connected':'Preview')),el('span','',s.bag.coin+' crowns'))
    bar.replaceChildren()
    note.textContent=message||(!online?'Visit a town or landing port on this world to place and collect orders.':
      'Local traders make offers every 3 game hours. Orders expire after one game day.')
    for(const [key,text] of [['buy','Buy'],['sell','Sell'],['orders','Orders · '+b.orders.length+'/6'],['history','History']]){
      const tab=btn(text,()=>render(key),'wireMode')
      tab.setAttribute('aria-pressed',key===mode)
      bar.append(tab)
    }
    view.replaceChildren()
    if(mode==='orders'||mode==='history'){
      const history=mode==='history',rows=history?b.history:b.orders
      if(!rows.length)view.append(el('p','',history?'No closed orders on '+name+'.':'Your orders on '+name+' appear here.'))
      for(const t of rows){
        const row=el('div','wireReceipt'),desc=el('div'),{items,coin}=payout(t)
        const closed=b.turn>=t.start+8,done=!t.left
        const status=done?'Filled':history?'Closed':closed?'Expired':'Waiting'
        desc.append(el('strong','',(t.side==='buy'?'Buy':'Sell')+' · '+game.itemName(t.id)),
          el('div','',status+' · '+(t.qty-t.left)+'/'+t.qty+' at '+t.limit+' limit · '+t.total+' crowns traded'))
        if(!history){
          desc.append(el('small','', 'Receive '+[items&&items+' × '+game.itemName(t.id),coin&&coin+' crowns'].filter(Boolean).join(' + ')))
          const take=action(done||closed?'Collect':t.left===t.qty?'Cancel':'Collect & cancel',()=>{
            const error=collect(game,t)
            if(!error)save()
            render(mode,'',error||'Settled · '+game.itemName(t.id)+' · '+(t.qty-t.left)+' traded')
          },done||closed)
          take.disabled=!online
          row.append(itemArt(t.id),desc,take)
        }else row.append(itemArt(t.id),desc)
        view.append(row)
      }
      return
    }
    const pack=new Map(stacks(s).map(o=>[o.id,o.count]))
    const ids=buy?listings(s):[...pack.keys()]
    if(!ids.length){view.append(el('p','','No spare items in your pack.'));return}
    const id=selected||ids[0],{price,depth}=quote(s,b,id,mode)
    const columns=el('div','wireColumns'),list=el('div','wireListings'),ticket=el('div','wireTicket')
    columns.append(list,ticket)
    view.append(columns)
    for(const key of ids){
      const row=btn('',()=>{const y=list.scrollTop;render(mode,key);view.querySelector('.wireListings').scrollTop=y},'wireListing')
      row.setAttribute('aria-pressed',key===id)
      const rate=quote(s,b,key,mode)
      row.append(itemArt(key),el('span','',game.itemName(key)+(buy?'':' ×'+pack.get(key))),el('b','',rate.price+' c'))
      list.append(row)
    }
    const title=el('div','wireProduct')
    title.append(itemArt(id),el('strong','',game.itemName(id)))
    ticket.append(title,el('div','wireRate',(buy?'For sale':'Wanted')+' · '+depth+' at '+price+' crowns'))
    const inputs=el('div','wireFields')
    function field(text,value,max){
      const label=el('label','',text),input=el('input')
      Object.assign(input,{type:'number',inputMode:'numeric',min:1,max,value})
      input.oninput=update
      label.append(input);inputs.append(label)
      return input
    }
    const count=field('Quantity',1,buy?99:Math.min(99,pack.get(id)))
    const priceInput=field(buy?'Max per item':'Min per item',price,99999)
    const total=el('div','wireTotal'),submitOrder=action(buy?'Place buy order':'Place sell order',()=>{
      const error=submit(game,id,mode,+count.value,+priceInput.value)
      if(error)note.textContent=error
      else {save();render('orders','','Order placed · Collect here or let the remaining offer run.')}
    },true)
    submitOrder.prepend(icon('coin'))
    const trend=el('div','wireTrend'),bars=el('div','wireBars')
    const rates=prices(s,b,id,mode),low=Math.min(...rates),high=Math.max(...rates)
    bars.setAttribute('aria-label','Prices from oldest to newest in crowns · '+rates.join(', '))
    for(const rate of rates){
      const col=el('i')
      col.title=rate+' crowns'
      col.style.height=100*rate/high+'%'
      bars.append(col)
    }
    const info=id.startsWith('gear:')?details(id):'In pack ×'+(pack.get(id)||0)
    trend.append(el('div','',info),el('span','','24 h · '+(low===high?low:low+'–'+high)+' crowns'),bars)
    ticket.append(inputs,total,trend,submitOrder)
    function update(){
      const qty=+count.value,n=+priceInput.value,valid=qty&&n&&count.validity.valid&&priceInput.validity.valid
      const amount=n*qty,fill=(buy?n>=price:n<=price)?Math.min(qty,depth):0
      total.textContent=!valid?'Check quantity and price':buy&&amount>s.bag.coin?'Need '+(amount-s.bag.coin)+' more crowns':
        (buy?'Reserve ':'Minimum ')+amount+' crowns · '+fill+'/'+qty+' now'
      submitOrder.disabled=!online||!valid||buy&&amount>s.bag.coin
    }
    update()
  }
  render(book(s).orders.length?'orders':'buy')
}
