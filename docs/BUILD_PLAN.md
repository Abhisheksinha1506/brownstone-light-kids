# Build Plan — Brownstone Light Kids

## Source
- 4 playable kids & powers: Arlo (telepathy/telekinesis), Dana (super speed + light-time slow-mo 10s/20s recharge + whirlwind kick), Nell (energy blasts, high jump, martial arts), Marco (armor-cutting, tinkering/lockpicking)
- Story: kids hacked CIA mainframe, FBI raid; father James abducted by aliens; Light Weilder aliens from Moretti; villain Lord Cinder of the Void
- Scoring: points per kill + stealth/efficiency bonuses; shop between missions; 4 acts (Brooklyn → mothership → Moretti → Void realm)

## design
- Single-level top-down stealth infiltration of the George house (Act 1)
- 4 switchable characters (1-4/Q) each with signature ability: Arlo 2.2x interact range, Dana light-time slow-mo + whirlwind kick, Nell energy blast, Marco armor strike
- Vision-cone guards (2 agents, janitor, Pruett) with detection meters → caught = game over
- Crouch (Ctrl) reduces detection; 'D' doorways, locked 'd' door, small-only 'W' window
- Pure-JS sim + canvas renderer + Node smoke test (45 checks)

## Fidelity choices
- Top-down 2D instead of TPP 3D; single level instead of 4 acts; no shop/points shop
