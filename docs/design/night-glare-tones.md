# Evening: glare and original pitch tones only

Final asset: `public/images/football-training-toned-v11.webp`, 1122 × 1402, 788,486 bytes, lossless WebP.

Mode: built-in imagegen supplies a diffuse lighting guide. The final image retains the existing ball pixels and panel coordinates. The positive glare component above the guide is blended at opacity 0.40, reducing that glare layer by 60%; there is no ball replacement, rotation, resampling or panel redraw.

The surrounding pitch is restored from the original `football-training-clean-shirt-v4.webp` pixels rather than generated/recoloured grass. A raw comparison verifies exact equality for 58,423 restored grass pixels. The existing boots and all pixels outside the local region are retained. This removes the prior coloured halo/patch around the ball while preserving the original scene tones. The first photograph was unchanged during this update; its spot was subsequently resolved with the [exact outer-edge correction](daylight-edge-spot.md).

Selected guide: `exec-757043d9-4524-4e94-bcba-e49cfabd1d11.png`. New v11 filename prevents the previous optimized image being served from cache.

## Guide prompt

Lighting-only tonal reference. Image 1 is the current evening photo crop; Image 2 shows the original pitch tones. On Image 1, remove the ball's specular glare and glowing orange fringe to produce a diffuse, matte-lighting guide. Preserve every existing ball panel, seam, corner, size and position exactly. Match the surrounding grass colour/exposure to the original pitch in Image 2. Keep the warm right-side light and contact shadow, but no bright halo. Do not redesign the ball, add detail, change the boots or make a new scene. This guide will be blended with the original highlights at 40% opacity for a 60% glare reduction. Return Image 1's same crop.
