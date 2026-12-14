# Project controls

These sketches share a disposable life at 6 game months per second. They never open a save. On a phone, use the letter in the top right to switch layouts or reset the scene.

- **A** keeps a goal above the tabs. Tap a project to inspect it before choosing.
- **B** puts controls by your thumb. Tapping an available project while idle immediately changes the goal. Try inspecting a map node and deciding against it.
- **C** puts training and its forecast above the whole queue in Plan. Start belongs to the first project. Try reordering the queue and check how the suggested level changes.

In the plan, the solid green button starts work. Navigation and queue edits use quieter controls. Train and Loop stay joined. The queue aligns its numbers, names and remove buttons in the same columns. Start takes the space used by the two reorder arrows on later rows.

## Try three decisions

| Scene | Try | Expected result for the sample life |
| --- | --- | --- |
| [Fits life](https://lulerogaming.github.io/bloodlines/temp/mockups/objectives/?scene=short) | Train DEX from 4 to 5 before Home III | 37.65 yr drops to 33.21 yr including the drill |
| [Long queue](https://lulerogaming.github.io/bloodlines/temp/mockups/objectives/?scene=beyond) | Compare the same drill with a Helper | At expected death, Tap spring reaches 43% directly, 72% after training, 74% after paying or 51% after persuasion |
| [Map](https://lulerogaming.github.io/bloodlines/temp/mockups/objectives/?scene=map&layout=C) | Inspect Deep woods, then open Plan | DEX delays the discovery by 11.23 months but moves Workshop I from 77% to 86% at expected death |

## Does project #3 affect training?

Open [Plan](https://lulerogaming.github.io/bloodlines/temp/mockups/objectives/?layout=C&scene=ready) with Loop off. Each comparison shows the effect of one level. The forecast stops at expected death, including life extensions earned along the way.

1. DEX 4 → 5 takes Tap spring from 43% to 72% at expected death. Removing Village Farm I gives the same recommendation.
2. DEX 5 → 6 finishes Tap spring and reaches 16% of Village Farm I. The queue can now benefit from training for the farm.

For a longer comparison, reset to Ready and run Loop with either two or three projects. In the two-project case, put the farm back after training stops. Starting each project immediately in order gave these completion times in game months from the start of this sample life.

| Queue during training | Levels trained | Home III | Tap spring | Village Farm I |
| --- | ---: | ---: | ---: | ---: |
| First two | 8 | 299.95 | 387.45 | 477.02 |
| All three | 10 | 317.66 | 391.68 | 469.69 |

This example shows a tradeoff between finishing early projects sooner and finishing the whole queue sooner. Neither sequence is guaranteed optimal.

## Boundaries

The comparison runs the ordered queue twice on copies of this life, once directly and once with a single preparation first. XP, support work, hires and completed bonuses take effect along the way. The estimate uses expected lifespan and skips future population changes and random events.

Train chooses the most helpful next level across the queue. Loop checks again after each level and stops when no single drill improves the forecast. Hiring stays manual. The sketch leaves project order and the decision to start the next project to the player. It does not search for a better time to train.

The map covers the village area. Paths show access. A completed node can lead to a follow-up build. Travel times and future encounter outcomes are outside this sketch.
