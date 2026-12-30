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

export async function checkTitleFooter(page){
  await page.locator('#titleContent > #choices + #version #titleOnline').waitFor()
  const {gap,start,end,overflow}=await page.evaluate(async()=>{
    await document.fonts.ready
    const settings=document.querySelector('#titleSettings').getBoundingClientRect()
    const el=document.querySelector('#version'),footer=el.getBoundingClientRect()
    const rotated=matchMedia('(pointer:coarse) and (orientation:portrait)').matches
    return {gap:rotated?settings.left-footer.right:footer.top-settings.bottom,
      start:rotated?settings.top-footer.top:settings.left-footer.left,
      end:rotated?settings.bottom-footer.bottom:settings.right-footer.right,
      overflow:el.scrollWidth-el.clientWidth}
  })
  assert.ok(Math.abs(start)<1&&Math.abs(end)<1,'Footer follows the width and alignment of Settings')
  assert.ok(gap>0&&gap<=25,'Version and population sit directly below Settings')
  assert.ok(overflow<=1,'Footer text fits inside the menu')
}
