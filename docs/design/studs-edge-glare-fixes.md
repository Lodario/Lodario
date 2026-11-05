# Targeted studs, ball edge and glare corrections

The user reported the daylight spot still present after this version. It was subsequently identified and resolved with the [28-pixel outer-edge correction](daylight-edge-spot.md). The evening treatment is superseded by [60% glare-layer reduction and original-pitch restoration](night-glare-tones.md).

Mode: built-in imagegen. Daylight uses a precise-object-edit; evening uses a lighting-weather edit as a tonal guide.

Final workspace assets:
- `public/images/football-daylight-refined-v10.webp`: 1672 × 941, 995,922 bytes.
- `public/images/football-training-refined-v10.webp`: 1122 × 1402, 794,958 bytes.

The daylight edit is integrated only around the outsole/studs and a narrow strip at the outer right ball contour, removing the dark edge remnant while preserving legitimate black panel interiors. The rest of the ball retains its previous pixels.

The evening geometry is explicitly protected: no generated ball pixels, polygon shapes, seams or positions are substituted. Instead, a smooth luminance-gain field from the imagegen lighting edit reduces the existing photograph's upper-right glare. The same scalar gain is applied to the original RGB channels at each unchanged coordinate. Original texture, panel corners, rolling orientation and contour remain in place. Warm light direction and contact shadows are retained.

Both outputs are lossless WebP. Raw pixel comparisons verified zero changes outside their local masks. Shirt marks, faces, photo composition, app previews and landing layout are unchanged. New v10 filenames refresh browser/optimizer caches. Selected outputs: `exec-00512293-f436-43ed-a766-59d05cafe798.png` (studs/edge) and `exec-312e7ed8-36f3-4c67-810c-8ef3b46b4ae9.png` (glare tonal guide).

## Daylight prompt

Use case: precise-object-edit. Image 1 is the exact photographic edit target. Make ONLY two local corrections: (1) repair the small studs underneath the white football cleat so they are realistic, short, cleanly separated, evenly constructed pale rubber studs, properly attached to the existing outsole and foreshortened in perspective. Remove fused/melted-looking dangling dark stud blobs, especially at the toe underside and heel/outer-right underside. Keep the same boot shape, sole curve, position and pressure on the ball, and realistic tiny contact shadows. (2) remove the stray dark crescent/blob JUST OUTSIDE the ball's outer RIGHT silhouette and reconstruct the clean round ball-to-grass boundary there. Preserve all legitimate black pentagonal panels, including the lower-right black panel: do NOT delete or redesign black panels. The unwanted thing is an extra dark protrusion/edge remnant outside the round outline. Preserve the ball's exact existing panel shapes, seams, size, orientation, glossy reflections, warm LEFT sunlight, boot shadow and grass contact. Preserve the rest of the shoe, sock, pitch, background, crop, colour and framing exactly. No new logos or text on footwear or ball. Return the same photographic crop with only repaired studs and a clean ball perimeter.

## Evening prompt

Use case: lighting-weather. Reduce only the football's excessive shiny glare in this existing evening photograph crop. Make its surface moderately less glossy, closer to satin, by softening and reducing the peak brightness of the orange-white specular glare on the upper-right rim and the bright reflective patches on the upper/right white panels by roughly one third. Keep the existing warm upper-right light direction and shaded front/underside, photographic texture and realistic contact shadow. Preserve the ball's EXACT outer silhouette, centre, size, tilted rolling orientation, all polygon corners, all black/white panel shapes, every seam position and the current black/white pattern; do not redraw, rotate, warp or replace the ball. Keep black panels black and white panels warm cream; do not darken the whole photograph or flatten the ball's dimensional shading. The change must be localized to glare/reflection intensity and softness. Preserve boots, legs, grass, background, composition and framing exactly. No added markings, logos or text. Return the same photographic crop and aspect ratio with only less shiny ball highlights.
