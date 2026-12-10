# Pon Mascot Sprite Assets (`/public/pon/`)

The `<Pon />` component loads 6 3D red panda sprites using `/pon/{state}.png`:

| Filename | State | Context |
| --- | --- | --- |
| `sit.png` | `sit` | Default calm sitting pose (breathing idle animation) |
| `stand.png` | `stand` | Alert standing/perked pose (on hover / keyboard focus) |
| `happy.png` | `happy` | Cheerful celebration pose (correct answer or click interaction) |
| `sad.png` | `sad` | Sympathetic / encouraging pose (wrong answer feedback) |
| `sleep.png` | `sleep` | Dozing pose (triggered automatically after 30s inactivity) |
| `celebrate.png` | `celebrate` | Milestone cheering pose (streak reward / session finished) |

## Asset Specifications
- **Format:** PNG with alpha transparency (`RGBA`), `512 x 512` px recommended.
- **Style:** 3D toy/clay red panda (warm coral-terracotta fur, cream cheeks, fluffy striped tail), facing forward slightly toward center-left.
- **Replacing placeholders:** Drop custom renders with the exact filenames above into `apps/web/public/pon/` — `<Pon />` cross-fades between sprites cleanly with zero code edits.
