// The same panel templates run on the official server, in solo play and in
// private co-op. Only hosted games use the separately published guide.
export const hostedWiki='https://wiki.emberwake.world/'

export function guideURL(suffix=''){
  return (document.querySelector('meta[name="emberwake-online"][content="true"]')?hostedWiki:'./wiki.html')+suffix
}

export function hostedLinks(html){
  return html.replace(/href="\.?\/wiki\.html(?=["?#])/g,'href="'+hostedWiki)
}
