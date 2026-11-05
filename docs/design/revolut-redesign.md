# Lodario — bright marketing redesign

This version replaces the original dark landing page. It remains a local change in the existing Next.js application. The public homepage, login/signup entry, and private workspaces retain their routes and account gates.

## Reference and direction

Reviewed the current [Revolut Portugal homepage](https://www.revolut.com/en-PT/) and [Cards page](https://www.revolut.com/cards/). The useful structure is an aspirational opening, focused product stories with feature selectors, audience-specific exploration, and repeated simple entry points. The Cards page also illustrates how a collection can be explored through choices instead of a wall of features.

The new design adapts that progression to football: a daylight campaign hero; an interactive readiness, training, and calendar story; a dark Player/Coach/Guardian showcase; a photographic everyday-progress story; a transparent free-beta offer; FAQs; and a final signup invitation. Outfit and the Lodario logo remain. Black pill buttons, white surfaces, soft grey and pastel panels, and restrained orange accents distinguish the public website from the private app.

Browser inspection could not be initialized: both available UI runtimes reported missing runtime assets, including after a reset. The reference research used the live pages' accessible content and published product structure. The motion implementation is an original adaptation, not a measured copy of Revolut's animation timings.

## Behavioural design

- Lead with aspiration, then make the product and the next step concrete.
- Introduce one product benefit at a time to reduce scanning effort.
- Keep a consistent primary CTA and direct account access.
- Show illustrative product data explicitly as examples.
- State that the current public beta costs €0 and requires no payment.
- Answer equipment, solo use, cost, and Guardian-access questions.
- Use motion to connect states and guide attention. Avoid forced delays, autoplay, scarcity claims, fabricated testimonials, and unsupported performance promises.

## Motion and navigation

The first screen enters gently. Sections reveal once when entering the viewport; content remains visible without JavaScript or IntersectionObserver. Feature tabs and role previews animate into place. Feature tabs preserve a consistent phone frame size and support arrow keys, Home, and End. Product-menu anchors select the matching feature.

A light sticky header includes a product menu, mobile navigation, Escape/outside-click dismissal, and a subtle reading-progress line. Native FAQ disclosures remain usable without custom JavaScript.

The View Transitions API enhances only marked links between the homepage and login, with a bounded wait for the Next.js route commit. Unsupported browsers use ordinary Next.js navigation. Private workspace routes, external links, hash anchors, modified clicks, and same-page navigation retain their usual behaviour. Reduced-motion preferences disable entrances, parallax, animated scrolling, and route animation.

## Hero asset

Generated with the built-in imagegen tool, inspected, and encoded to WebP quality 88.

- Workspace asset: `public/images/football-daylight-blended-v13.webp`
- Size: 1672 × 941, 989,126 bytes after [grass/tone blending](grass-and-panel-tones.md), preserving the supplied-ball design, repaired studs, clean outer edge and [shirt correction](logo-reference-correction.md).
- The prior dusk photograph remains as the evening editorial image.
- Both photographs received a localized branding cleanup; see [photo-brand-cleanup.md](photo-brand-cleanup.md) for the current asset details and edit prompts.

Final prompt:

> Use case: photorealistic-natural. Asset type: wide photographic hero for Lodario, a premium football training and readiness website. Create one high-end editorial sports campaign photograph in landscape 16:9, generous real daylight and a bright optimistic mood. A solitary athletic adult male footballer with medium brown skin in a plain off-white short-sleeve training jersey, black shorts, white socks and understated football boots stands on the right third of a sunlit green football pitch, controlling a white football with a dark panel pattern near his foot. Full adult body visible, looking towards the open pitch with quiet confidence, natural posture, no exaggerated action. Wide low camera angle with lush grass texture in foreground, distant simple goal and softly blurred trees, pale blue sky with soft cloud haze taking the upper half, warm late-afternoon sunlight on skin. The left half is uncluttered with pale sky and distant softly lit pitch for large black website headline and interface overlay, keep subject on the right. Sophisticated natural photography, tactile fabric, realistic skin, subtle film grain, expensive sports lifestyle campaign, airy and serene, no futuristic effects. No text, no typography, no logos, no brand marks, no UI, no watermarks, no extra people. Keep the head and feet comfortably away from image edges. Output one polished wide image.

## Validation

TypeScript, ESLint, and all 74 Node tests pass. Two new navigation tests verify the allowed marketing route handoff and excluded destinations. The production build passes; CSS is parsed with PostCSS. The final local preview is served on port 3001 and checked via HTTP for the page, signup entry, private app authentication shell, hero asset, and compiled styles.

Visual browser QA and runtime interaction/animation checks were unavailable in this session because the browser and Computer Use runtimes failed to initialize. Prior-version screenshots should not be treated as screenshots of this redesign. No deployment or real account/data changes are part of this task. Conversion outcomes remain unmeasured.
