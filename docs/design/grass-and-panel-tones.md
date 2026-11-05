# Original grass tones and two matte black panels

Final assets:
- `public/images/football-daylight-blended-v13.webp`: 1672 × 941, 989,126 bytes.
- `public/images/football-training-matte-v13.webp`: 1122 × 1402, 787,820 bytes.

Mode: built-in imagegen supplies a daylight colour/lighting guide and the evening reflection-removal edit. Both final assets are lossless WebP.

Daylight: the surrounding turf is recovered from the original `football-daylight-clean-shirt-v4.webp` rather than generated grass. The local yellow cast/halo is subdued with a colour/lighting correction applied to existing pixels; luminosity is never increased. Panel geometry and original detail remain in place. The repaired sole/studs are protected. The prior tiny outer-edge correction is retained using matching original-pitch samples, preventing the dark protrusion from returning. The original grass recovery covers 32,075 pixels; all changes remain within the local grass/tonal target.

Evening: only the centre black pentagon and the top, slightly right black pentagon receive the matte material edit. Masks are fixed to the original panel locations and inset to retain the original seams/corners. The white panels, other black panels, grass, ball orientation, full-photo composition and all other pixels remain unchanged. The two interiors account for 2,100 changed pixels. A raw comparison verifies zero changes outside the selected masks.

Both use distinct v13 filenames for fresh browser/image-optimizer caches. The landing-page layout and app preview components are unchanged. Selected imagegen outputs: `exec-90b28b6c-cd57-489b-8e34-630efa0fc24a.png` (daylight tonal guide) and `exec-38ea4b36-4488-46dc-a95b-32699a9ed22d.png` (two matte panel interiors).

## Daylight prompt

Lighting/colour correction only. Remove the localized yellow/golden halo around the ball and the over-yellow flare on its left rim. Match the nearby grass and background tones in Image 2, the original pitch reference. Keep the first image's exact ball design, panels, seams, size, boot, studs, position and shadows. The ball should blend quietly into the photograph, with subdued natural cream whites and no spotlight effect or glowing outline. Do not add detail, replace the ball, change its shape or invent new grass. Return the same crop with only balanced local tones.

## Evening prompt

Precise reflection removal only. Remove the reflected scenery/horizon band from the LARGE BLACK PENTAGON IN THE CENTRE and the glossy blue/grey highlight from the BLACK PENTAGON AT THE TOP, SLIGHTLY RIGHT OF CENTRE. Give just these two black panels a plain non-reflective black finish with gentle diffuse shading matching the existing dusk light. No visible reflections, reflected trees, sky images or shiny hotspots on those two panels. Preserve their exact existing five-sided outlines, all corners, seams and positions. Keep every white panel, other black panel, the outer rim light, grass, shadow, ball orientation and framing unchanged. Do not redesign or replace the ball. Return the same crop.
