# Hidden Heart

Atmospheric interactive fiction about yearning. A person moves through a house saturated with someone's presence. The piece ends in the bedroom with a quiet embrace, then the words fade one by one until the screen is empty.

## Emotional intent
Yearning as aliveness — not grief, not loss. The ache of being pulled toward someone who exists and is near. Modelled on the emotional register of Lelouch's *C'était un rendez-vous*: the drive toward is the point, the arrival is fleeting and almost incidental.

See `HIDDEN_HEART_GDD.docx` for full design document.

## Stack
- Vanilla HTML / CSS / JS, no framework, no build step
- `index.html` — entry point
- `style.css` — all visual styling
- `story.js` — story engine + all passage content

## Design principles
- Stillness is rewarding, not a failure state
- Golden hour throughout — warm ambers, dark background (#1a1208), text (#e8d5a3)
- No HUD, no UI chrome, no score, no explicit instructions
- Links are amber, understated, block-level — not inline
- Each passage fades in on arrival
- Final passage fades out word by word, leaving darkness

## Current state (v0.1)
Working prototype with all passages. Fading ending implemented.

## Next steps to consider
- Ambient audio (generative or looped)
- Visual art layer (per-passage or persistent background)
- Typographic polish (consider a more characterful serif)
- Passage transition refinement
- Mobile layout check
- GitHub Pages deployment
