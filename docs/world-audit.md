# Emberwake world audit · v2.2.2

The earlier clearance test asked whether a resource stood on a recognized road. It missed two things visible in play. Some decorative stone looked just like paving, and a clear road could still lead nowhere. The new tests also follow the finished road surface on foot.

## Roads and water

![A continuous trail, steps and bridge across a river](images/valley-road.png)

- **Isolated paving.** The purple rectangles were a repeating brick pattern in random rock patches. I removed that pattern from wild terrain. Mineral patches on the outer worlds keep a natural texture.
- **Dead ends.** The game used to draw long dirt tracks independently of rivers, then hide parts under water and lawns. Bridge ramps could end in grass. The new routes follow dry ground between rivers. Both approaches must reach a route or a town street before a bridge appears.
- **Town streets.** The harbor inn and bakery had no connecting walk. They now share a lane south of the pond. Cross streets meet the next district or stop at the last turning. The atlas now draws the town streets where the trails arrive.
- **Water on paths.** The large teal pool beside the cactus is a permanent lake connected to a stream. Rain pools were a separate bug. Their placement and the snow layer now check the entire patch against roads, decks, water and cliffs. Ground details stay on their own surface.

## Height, movement and camps

![Farm beds and fences beside the village path](images/farm-rows.png)

- **Cliffs.** The painter drew a vertical face where movement still saw walkable ground. A flat top remains walkable from a gentle slope or stairs. Walking and dodging stop at the steep face. Taps route around it, with a finer search for narrow openings. A tap directly on the face gives a hint.
- **Props.** Garden beds and fences had no physical base. Crates blocked only their middle. Walking, dodging, tap navigation, grounded enemies and villagers now use the same prop outlines. The two gateposts block travel and the arch stays open. Routes also account for logs, plants, camp furniture and the edges of wide objects.
- **Placement.** Crate stacks, planters and beds now need level ground across their base. Some villagers started in a building or fire and enemies could spawn in bushes. Placement now leaves space for these actors.
- **Camps.** Both fire placement modes check the flame as well as the logs. The shortcut looks for a clear spot nearby on the same bank. If none is available, the wood stays in the bag. New building plots avoid roads and steep faces.
- **Saves.** Old harvest IDs stay stable and partially harvested trees and veins can still be finished. The game searches for a safe spot if a new obstacle covers the player on load. A camp caught on a new road or cliff can move with its stored supplies and checkpoint. Export a save before upgrading.

## Gathering

![Open desert and the path to the Silver Ruins](images/silver-ruins.png)

The old generator used a large scatter count even in deserts, where fallen logs were as common a choice as ore. The new limits depend on the biome. Deserts have loose timber only at wrecks, forests favor trees, and quarries favor ore. The catalog and the contents of existing backpacks are unchanged.

| Mean count per sampled region | Before | After |
| --- | ---: | ---: |
| Wild gatherable objects | 50.6 | 19.9 |
| Desert gatherable objects | 47.5 | 10.8 |
| Desert cacti | 18.4 | 4.9 |
| Harbor gatherable objects | 51.3 | 20.2 |

The density comparison sampled 713 wilderness regions across four worlds. All 512 starter harbors checked still had at least three trees, two ore nodes, two mushrooms and one flower.

## Verification

| Check | Result |
| --- | --- |
| Road network across 16 seeded maps | 228 of 228 sampled destinations joined the walkable network across 1,152 regions |
| District paving | 410 entrances and 151 adjoining approaches connected in 100 regions |
| Navigation | 414 bridge crossings, 425 cliff detours and 384 quest approaches passed |
| Weather | No overlaps among 2,082 rain patches and 4,259 snow patches in 80 scenes |
| Controls and rendering | Chromium and WebKit rendered the scenes, including landscape touch layouts and the Canvas fallback |

The network check sampled the painted road, stair, bridge and street masks every four pixels. It ran again after excluding solid object bases. Five apparent breaks reached the edge of a sampled map. Expanding those maps showed the routes rejoining outside the original view.

Run `npm test` for the regression suite. The connected road test is in `test/routes.test.js`. Run `npm run test:graphics` with Playwright Chromium installed to capture the example scenes. The desert example uses seed 2 at region (−1, 6), the farm uses seed 335 east of the village, and the crossing uses seed 413 at (−2, 1).

These checks cover generated regions and selected saves. The screenshots use reproducible sample worlds. The original screenshots did not identify a seed. Player-built settlements can have their own local streets. The sample counts do not guarantee every possible seed, custom town layout or physical phone.
