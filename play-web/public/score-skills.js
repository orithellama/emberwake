// Keep public leaderboard navigation independent of the game and art bundles.
export const skillGroups={
  Combat:['swordsmanship','archery','magic','defense','stealth','summoning','combat'],
  Gathering:['woodcutting','mining','fishing','farming','hunting','herbalism'],
  Artisan:['smithing','alchemy','cooking','construction','tailoring','enchanting','craft','fire'],
  Advanced:['engineering','piloting','robotics','archaeology','astronomy','diplomacy']
}
export const scoreSkills=Object.values(skillGroups).flat()
export const skillName=id=>({fire:'Firemaking',craft:'Crafting'})[id]||id[0].toUpperCase()+id.slice(1)
export const adventureMetrics={total:'Total level',quests:'Quests',bosses:'Boss kills',kills:'Monsters'}
export const scoreMetric=key=>Object.hasOwn(adventureMetrics,key)||
  typeof key==='string'&&key.startsWith('skill-')&&scoreSkills.includes(key.slice(6))
