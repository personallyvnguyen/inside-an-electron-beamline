# How it was made

By somebody who is learning, together with Claude, an AI by Anthropic, in the last week of December 2026. The AI wrote the programs, ran them and drafted the texts;
the person asked, chose and rejected. Please check before you rely on it.

```mermaid
flowchart LR
  A["RadiaSoft's twin<br>(RF-Track)"] --> B[Stored runs]
  B --> C[Website]
  A -->|checks| D[Small tracker in Rust]
  D --> C
  D --> E[Searches and<br>thousands of runs]
  E -->|winners| A
  E --> F[Emulator]
```

| Step | How |
|---|---|
| Stored runs | the line was split at YAG4: 35 to 105 runs of the first part, then 25 quick variants of the second on each |
| Small tracker | written from the physics, compared with RF-Track one knob at a time; reviews by other AI models looked for faults ([list](../../awa_twin_apps/web_demo/shared/live/REVIEWS.md)) |
| Searches | an evolution strategy (CMA-ES) from three starts; every winner run again in RF-Track |
| Claims | each result was attacked first: finer grid, more particles, errors on every magnet. What failed is in [tried and dropped](tried-and-dropped.md) |
| 3D | shapes as Python programs, light computed with Blender, compared with a photograph from the photographer's own place |

Computers: two desktop-class Linux machines with 24 threads each, shared with other work, and an Apple computer for the 3D light. No cluster and no cloud.
