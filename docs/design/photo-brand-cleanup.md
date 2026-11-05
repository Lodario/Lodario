# Photograph branding cleanup

Only the two football photographs and their image-cache version references were updated. The landing-page layout, text, transitions, and illustrative app previews remain unchanged.

## Brand rules for future imagery

Inspect every player, shirt, short, sock, cleat, and ball for foreign logos, swooshes, lettering, and brand-like emblems. Cleats and equipment must be unbranded. Use at most one Lodario L-and-arrow symbol per person per photograph, monochrome black or white, discreetly on clothing. Use only the glyph strokes directly on continuous fabric: no square, backing, patch, outline, glow, or embossed edge. Do not use the application's orange/yellow gradient on the clothing mark. Check the finished image visually; a no-logo prompt alone is insufficient.

## Current assets

The latest [grass-tone and panel-reflection edit](grass-and-panel-tones.md) preserves these shirt corrections and all unbranded footwear. The landing page now uses `football-daylight-blended-v13.webp` and `football-training-matte-v13.webp`.

The [user-reference correction](logo-reference-correction.md) matches the rounded L and zigzag arrow to the supplied logo, following the earlier [glyph-only retouch](glyph-only-retouch.md). The final assets are lossless WebP at the original dimensions:

- `public/images/football-daylight-clean-shirt-v4.webp`: 1672 × 941, 985,082 bytes. One black chest glyph on restored original fabric, with the earlier rectangular fabric patch removed.
- `public/images/football-training-clean-shirt-v4.webp`: 1122 × 1402, 784,254 bytes. One white chest glyph on restored original fabric, with the earlier rectangular fabric patch removed.

Both images use distinct `clean-shirt-v4.webp` filenames and Next Image quality 100 to avoid showing the previous optimized versions. Pixels outside the localized shirt retouches were verified unchanged.

## Initial branding cleanup

Edited with the built-in imagegen tool using the original photograph as the edit target and `public/icons/icon-512x512.png` as the Lodario glyph reference. Both outputs were visually inspected and encoded to WebP at the original dimensions.

- `public/images/football-daylight.webp`: 1672 × 941, 154,454 bytes, quality 88. One black chest mark.
- `public/images/football-training.webp`: 1122 × 1402, 111,044 bytes, quality 85. One white chest mark.

Foreign marks on footwear, shorts, socks, and ball panels were removed. The portraits, poses, framing, and lighting were retained. The image references use `?v=lodario-monochrome-1` so cached optimized photographs do not conceal the edits. Original pre-edit assets are retained in the ignored `.cache/photo-backups-before-brand-cleanup/` directory, outside public website assets.

## Final edit prompts

### Daylight

> Use case: precise-object-edit. Image 1 is the exact edit target: daylight football photograph. Image 2 is a LOGO SHAPE REFERENCE ONLY, not an edit target: Lodario's L and rising arrow symbol. Make narrowly localized edits to Image 1 ONLY. Remove every third-party logo, swoosh, letter, brand symbol or brand-like graphic from BOTH football cleats, shorts, socks and football. In particular erase the dark Nike-style swoosh on the visible side of the raised pale boot on the ball, erase the white swoosh on the shorts and the small dark sock lettering. Reconstruct those areas with matching plain material and natural texture. Both cleats must remain plain unbranded pale boots of exactly the same shape, with natural stitching and laces and NO decorative swooshes or marks anywhere. Keep the football's existing geometry, seams and dark panel arrangement, but make each dark panel a plain solid unbranded panel without emblems, lettering or brand-like graphics. Add EXACTLY ONE discreet small Lodario symbol on the shirt at the player's left chest: faithfully use the connected L and ascending zigzag arrow silhouette from Image 2, as a simple BLACK monochrome printed/embroidered mark, about 3 cm wide, naturally following the existing fabric perspective and folds. Use ONLY the L-and-arrow glyph, NO rounded square background, NO wordmark, NO orange or yellow or gradient. Do not put any other logos anywhere. Preserve the exact same person, face, hair, skin, body, pose, clothing cuts, ball position and panel geometry, pitch, grass, trees, goal, sky, clouds, lighting, shadows, camera angle, composition, aspect ratio and crop. Keep the original 1672 by 941 composition. Do not regenerate or redesign the scene. Only remove the unwanted branding and add that single small monochrome chest mark. Return only the edited daylight photograph.

### Evening

> Use case: precise-object-edit. Image 1 is the exact edit target: the portrait dusk football training photograph. Image 2 is a LOGO SHAPE REFERENCE ONLY, not an edit target: Lodario's L and rising arrow symbol. Make narrowly localized edits to Image 1 ONLY. Erase all third-party brand marks, swooshes, lettering, logos and brand-like graphics from BOTH black cleats, the black shorts, shirt, socks and football. Specifically remove the white Nike-style swoosh on the visible shorts leg and any swoosh-like marks on either boot, keeping both boots exactly the same shape and plain black with natural laces, seams and leather texture. Keep the football's geometry, seams, position and arrangement of dark panels, but clean all the striped/emblem-like graphics within its dark panels into plain solid dark panels: no logos, symbols, lettering or branded graphics on the ball. Add EXACTLY ONE small discreet WHITE monochrome Lodario mark to the player's left chest on his black shirt: faithfully reproduce ONLY the connected L and rising zigzag arrow glyph from Image 2, about 3 cm wide, as a natural small print or embroidery aligned with the existing fabric perspective and folds. No square icon background, no wordmark, no orange, no yellow, no gradient. There must be no other logo anywhere on the player or equipment. Preserve the exact same adult person and facial identity, hair, skin, body, running pose, expression, clothing cuts and folds, ball position and panel geometry, grass, stadium, floodlight, sky, amber rim lighting, shadows, camera angle, composition, aspect ratio and crop. Keep the original 1122 by 1402 portrait composition. Do not regenerate or redesign the scene. Only remove the unwanted branding and add that single small monochrome chest symbol. Return only the edited dusk photograph.
