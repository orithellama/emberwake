import assert from 'node:assert/strict'

// On a portrait touch screen the game's landscape frame turns clockwise.
// Compare both edges of the content with the navbar in the displayed frame.
export async function checkPublicFrame(page){
  const issues=await page.evaluate(async()=>{
    await document.fonts.ready
    const rotated=matchMedia('(pointer:coarse) and (orientation:portrait)').matches
    const edges=el=>{
      const rect=el.getBoundingClientRect()
      return rotated?[rect.top,rect.bottom]:[rect.left,rect.right]
    }
    const nav=document.querySelector('header nav.wrap')
    const expected=edges(nav),issues=[]
    for(const node of document.querySelectorAll('main.wrap,#gate,#servers,.banner,.rankings,footer.wrap,.backHome')){
      const [left,right]=edges(node)
      if(Math.abs(left-expected[0])>1||(!node.matches('.backHome')&&Math.abs(right-expected[1])>1))
        issues.push([node.id||node.className,left,right,expected])
    }
    for(const node of document.querySelectorAll('.pageScroll,main,header nav,.gateHeading,.lists,#privateAccess,.roomBar,.rankings,form')){
      if(node.scrollWidth>node.clientWidth+1)issues.push([node.id||node.className,'horizontal overflow'])
    }
    return issues
  })
  assert.deepEqual(issues,[],new URL(page.url()).pathname+' should align with navigation')
}
