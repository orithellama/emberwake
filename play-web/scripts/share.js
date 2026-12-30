// Link unfurlers read the initial HTML without running JavaScript. Keep the
// canonical URL independent of a player's session, room and email link.
const game='https://emberwake.world/'
const descriptions={
  title:'Explore strange planets, recover the lost letters and fight alongside friends in a pixel-art online RPG. Play in your browser.',
  worlds:'Sign in to Emberwake, create your courier and join friends in an online world.',
  'my-servers':'Host a private Emberwake world or join friends in a password-protected PvE or PvP game.',
  highscores:'See the top couriers in Emberwake, from skill leaders to duel champions.',
  wiki:'Explore the illustrated Emberwake wiki. Search quests, skills, creatures, crafting recipes, equipment and planetary guides.'
}
export function shareTags(page,html){
  if(page==='index')page='title'
  const title=html.match(/<title>([^<]+)<\/title>/)?.[1]
  const description=descriptions[page]
  if(!title||!description)throw Error('Missing link card for '+page)
  const url=page==='wiki'?'https://wiki.emberwake.world/':page==='title'?game:game+page
  const image=game+'emberwake-share.png'
  const alt='Emberwake · The Lost Letters. A courier beside a starship looks out over floating castles and a ringed planet.'
  return html.replace('</head>',`<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Emberwake">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${alt}">
</head>`)
}
