# Lodario public landing page

> This document records the original landing page. The current design is described in [revolut-redesign.md](revolut-redesign.md); its validation limitations supersede the earlier browser checks below.

The website root is the public product page. Players work at `/app`; `/login` handles sign-in, direct account creation (`?mode=signup`), and redirecting an existing session to its Player, Coach, or Guardian workspace. The installed web app starts at `/login`. Existing role, age, Guardian, consent, onboarding, and data gates still apply to the private application.

## Reference study

- [Alex Hormozi’s Landing Page Strategy for 2026](https://www.youtube.com/watch?v=zA0B-VwOPn4): reviewed its video description and timestamped [Video Highlight summary](https://videohighlight.com/v/zA0B-VwOPn4?view=defaultSummary). Apply an outcome-led headline, priority to the first screen, low effort, visible product context, and reassurance near the CTA. YouTube transcript export was unavailable; the mirrored transcript required sign-in.
- [The $1 Million Landing Page](https://www.youtube.com/watch?v=az1Zh-FNSno): read the full English transcript exported from YouTube. Apply a specific outcome hook, a small set of benefits, and a clear next step. Its assessment funnel is not added here: the product already has wellness check-ins, and this request concerns the product landing page.
- [I Studied 1000 Landing Pages](https://www.youtube.com/watch?v=PcwuZJNJny4): reviewed the video’s on-page chapters/description and timestamped [Video Highlight summary](https://videohighlight.com/v/PcwuZJNJny4). Apply clear hierarchy, emotional relevance, scannable sections, familiar navigation, and real information that answers objections. YouTube’s transcript panel remained loading and export was unavailable.
- [The Psychology of High Converting Landing Pages](https://www.youtube.com/watch?v=qGJG7nLPd8w): read the full English transcript exported from YouTube. Apply a premium first impression, believable evidence, and cognitive ease. Show the product rather than inventing testimonials, customer logos, adoption numbers, or performance claims.

Conversion rates remain unmeasured. This implementation is a considered baseline for later testing with real visitor data, not a claim that any reference’s conversion results apply to Lodario.

## Design decisions

Keep the existing Outfit font, charcoal surfaces, and yellow/orange Lodario accents. Use quieter gradients, measured whitespace, fine borders, and a sports editorial hero. The primary conversion is creating a free beta account; returning users have a direct login link that becomes Open your workspace when their account role is available. The existing beta waitlist remains available in the footer.

Previews are illustrative HTML, marked as example data. Role tabs support arrow keys, Home, and End. FAQs use native disclosure controls. The page includes a skip link, visible focus states, mobile layouts, and reduced-motion support. Browser zoom is enabled at the root layout.

All marketing content reflects the enabled beta features. No AI, payments, wearable integrations, medical treatment outcomes, or unverifiable social proof are advertised. Guardian access is described as invite-based, verified, and subject to player-specific permissions.

## Hero image

Generated with the built-in imagegen tool and optimized to WebP at 85 quality: `public/images/football-training.webp`, 1122 × 1402, approximately 108 KB. The original generated PNG remains in the Codex generated-images directory.

Final generation prompt:

> Use case: photorealistic-natural. Asset type: a photographic hero asset for Lodario, a premium football training and readiness app, to be placed on the right side of a dark website hero. Create a high-end editorial sports photograph, portrait aspect ratio 4:5. Scene: a solitary adult football player training on a pitch at dusk, athletic adult male footballer with medium brown skin wearing a plain black short sleeve training jersey, black shorts and long dark socks, controlled forward running/dribbling action with one white football with dark panels by his boot, full body visible, focused expression. Framed from a low three-quarter camera angle with subject occupying center-right of image. Background very dark charcoal and subtle desaturated olive pitch and empty stadium, atmospheric soft haze, a distant out-of-focus white stadium floodlight. Sophisticated directional amber rim lighting outlines the athlete's shoulders and arms from the upper right; realistic natural skin texture, tactile jersey fabric, slight motion in grass but sharp athlete. Warm gold and orange highlights, deep almost-black shadows; premium sports campaign photography, quiet confidence and dedication. Dark empty space on left third for overlay; full body composition including ball near bottom. No text, no typography, no logo, no brand marks, no UI, no watermarks, no extra people. Landscape context should feel real, not science fiction. Return one polished photograph.

## Verification

TypeScript and ESLint checks pass, and all 72 existing Node tests pass with the updated routing contracts. The production build succeeds. The original player homepage is preserved at `/app`.

Browser checks cover desktop layouts at 1280 and 1440 pixels, phones at 320 and 390 pixels, Outfit typography, image loading, and page width without horizontal overflow. Player, Coach, and Guardian previews switch correctly; arrow-key navigation works; the Guardian link opens its access FAQ. Signup and login lead to their distinct forms, the return link reaches the landing page, and an anonymous visit to `/app` shows the authentication gate. No accounts or application data were created during these checks.

The page is ready for local review. It has not been deployed, and authenticated database-backed flows were covered by the existing safeguards and routing tests rather than a live user session.
