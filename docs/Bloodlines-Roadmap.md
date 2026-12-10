# Bloodlines — Tentative roadmap

The first milestone is a small playable founder arc in which lasting work can carry across lives before the guild exists. It tests whether spending years on a project can change what a new character can do. Milestones can move as the founder arc develops.

| Milestone | What to make | What to check before expanding |
| --- | --- | --- |
| 1. River-crossing founder prototype | Survey a timber source, face a wolf, and open the road to Dunmere by repairing a bridge. Earn standing, acquire a hall, and found the guild. Completed project stages, lasting records, and visited towns carry across lives. Personal skills, tools, and resource surveys reset. | The player can explain what they can do next, use an inheritance after a restart, and found the guild. Training helps meet the bridge and guild requirements while side work offers other ways to spend a life. |
| 2. First life with a guild | Start a new character after founding. Keep the headquarters and give one facility a concrete use. | The player can name an opportunity the guild added to this life and can decide whether to pursue it. |
| 3. Interaction slices | Give inventory an equipment choice with a visible effect and expand the first crafting and combat interactions. | Equip an item and see its effect. Trace crafting duration to supply. Read an encounter and respond. Each can be tested independently with prepared scenarios. |
| 4. Founder arc as a standalone game | Add projects that span several lives before founding, more reasons to revisit places, and more ways to build standing. Tune onboarding and session breaks toward roughly a day of play if the short arc earns that expansion. | Each restart opens a useful plan, and a returning player can tell what their predecessors accomplished and what remains. |
| 5. Jobs and legacies | Add one deeper discipline and another when there’s a concrete use for it. Tie each to a persistent system, such as a persistent map or heirlooms. Grow guild facilities as needed. | Focusing pays off, a short detour into another discipline can help, and a player can keep the same focus across lives. |
| 6. World-scale arc | Test a looming villain against an existing region and guild. Then try the first world reset and one new way to prepare for the threat. | The villain changes what the player does before the reset. A new world gives them a reason to make a different plan. Decide where soul creation fits after seeing this loop. |

## Development approach

Keep content in typed TypeScript files in `content/`. Keep timing, travel, inventory, combat, and reset rules in Bloodlines code. Add shared controls when two real activities need them. Keep lasting records and guild facilities in saved state so they can be used again in a later life. How the guild preserves resource access is open.

The opening introduces a material source, a staged crafting project, and one combat encounter. Dedicated inventory, crafting, and combat views can grow from later slices. The prototype caps skills at level 3. As the map expands, test raising caps through opportunities that require visiting new regions so training in one town cannot replace engaging with the rest of the world. The unlock mechanism is open.

When there are multiple regions to revisit, test increasing the local clock speed as the player spends time in a region. Show the effective rate in the status strip. How regional familiarity carries across lives is open.

The first prototype carries progress on the river crossing across life boundaries and ends when the guild is founded. Faster relearning, a broader selection of legacies, and any prestige economy can be evaluated after that handoff has been played. The expanded founder arc can add lives by giving them worthwhile projects with dependencies across generations.
