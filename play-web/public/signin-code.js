// Preserve leading zeroes. Only use an unambiguous code, never digits
// concatenated from a sign-in URL, the expiry notice or another code.
export function emailCode(text){
  const plain=text.normalize('NFKC').replace(/https?:\/\/\S+/gi,'')
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g,'')
  const numbers=plain.match(/\d(?:[\s\p{Dash_Punctuation}]*\d)*/gu)??[]
  const candidates=numbers.map(n=>n.replace(/\D/g,'')).filter(n=>n.length>=6)
  return candidates.length===1&&candidates[0].length<=8?candidates[0]:''
}

export function installCodeEntry(input,button,help){
  const hint=help.textContent
  let revision=0
  function reset(){
    revision++
    help.textContent=hint
    help.classList.remove('error')
  }
  function manual(message){
    help.textContent=message
    help.classList.add('error')
    input.focus()
    input.select()
  }
  function paste(text){
    reset()
    const code=emailCode(text)
    if(!code){
      input.value=''
      return manual('Copy just the 6–8 digits from your email and paste again.')
    }
    input.value=code
    input.dispatchEvent(new Event('input',{bubbles:true}))
    input.setSelectionRange(code.length,code.length)
  }
  input.addEventListener('paste',event=>{
    const text=event.clipboardData?.getData('text/plain')
    if(!text)return
    event.preventDefault()
    paste(text)
  })
  input.addEventListener('input',()=>{
    reset()
    const value=input.value.normalize('NFKC').replace(/\D/g,'')
    if(value!==input.value)input.value=value
    if(value.length>8)manual('Enter only the 6–8 digits from your email.')
  })
  // The player initiates clipboard access. Native Paste and keyboard
  // autofill work independently, including in restricted web views.
  button.addEventListener('click',async()=>{
    const current=++revision
    let text
    try{text=await navigator.clipboard?.readText()}catch{}
    if(current!==revision||input.form.hidden)return
    if(text)paste(text)
    else manual('Select the code field and use Paste, or type your code.')
  })
  return reset
}
