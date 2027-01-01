// The guide and the ticket office read the same route lengths, in regions.
const stages=[2,4,7,12,20,35]
const routes=(skill,names,ranges)=>names.map((name,k)=>({skill,name,level:stages[k],range:ranges[k]}))
export const routeUnlocks=[
  ...routes('agility',['Orchard stiles','Rooftop run','Cliff ladders','Ranger passes','Ridge traverse','Summit crossings'],[4,8,14,22,32,48]),
  ...routes('sailing',['Harbor skiff','River punt','Sound ferry','Estuary sloop','Coastal cutter','Ocean clipper'],[6,12,20,30,45,64])
]
