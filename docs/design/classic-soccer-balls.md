# Traditional soccer balls

Both photographs now use the [v7 lighting and contact-shadow integration](ball-lighting-integration.md), preserving the traditional design with natural shading and foreground turf overlap.

The evening photograph is superseded by the [clean-panel refinement](evening-ball-refinement.md), saved as `football-training-classic-ball-v6.webp`. The daylight photograph remains v5.

Mode: built-in imagegen, precise-object-edit. The existing ball close-ups are edit targets; the user's supplied image is a panel-design reference only. Both use traditional plain black pentagons and white hexagons with no branding.

Final assets:
- `public/images/football-daylight-classic-ball-v5.webp`: 1672 × 941, 985,824 bytes.
- `public/images/football-training-classic-ball-v5.webp`: 1122 × 1402, 788,492 bytes.

Generated crop edits were composited only inside each original ball silhouette, with a narrow edge feather. The daylight boot overlap was excluded from the edit. A raw pixel comparison verified zero changed pixels outside the ball masks. Shirt logos, footwear, players, grass outside the balls, scene framing, and the app previews retain their previous pixels. Both outputs use lossless WebP. Versioned filenames refresh image optimizer and browser caches; social image references use the updated daylight photo.

Daylight edit source crop: left 1010, top 655, 200 × 200. Evening edit source crop: left 630, top 1010, 240 × 240. The selected outputs remain in the imagegen output directory, and the integrated final photos are saved in this workspace under `public/images/`.

## Daylight prompt

Use case: precise-object-edit. Image 1 is the edit target: a close-up crop from an existing football photo, showing a white unbranded boot resting on a ball on a sunny pitch. Image 2 is the user's reference for BALL PANEL DESIGN ONLY. Replace ONLY the ball's incorrect panel pattern with a real traditional 32-panel soccer-ball pattern: 12 plain black PENTAGONS and 20 plain white HEXAGONS, correct truncated-icosahedron topology with every black pentagon surrounded by white hexagons, no adjacent black panels, realistic curved seams following the spherical surface. Match the reference's broad simple black pentagons and white hexagons, with no modern joined shapes, graphics, stripes, lettering or brands. The ball must stay EXACTLY in its existing position, same pixel diameter, same round silhouette, same contact with the boot and grass. Preserve the exact boot and its overlapping studs, sock, grass blades in front of the ball, ground shadow, background blur, crop and camera perspective. Match the existing warm daylight from the left and natural lower-right shadow; photographic leather texture, subtle seams. Change only the ball's surface pattern. Do not add logos, marks or watermarks anywhere. Do not copy the reference background/checkerboard or studio lighting. Output the same square close-up composition with no resizing or repositioning of the ball.

## Evening prompt

Use case: precise-object-edit. Image 1 is the edit target: an enlarged square crop of a football on grass during dusk training, with part of a plain black boot on the far right. Image 2 is the user's authoritative reference for the ball PANEL DESIGN only. Correct ONLY the soccer ball surface to the traditional 32-panel design: 12 plain BLACK PENTAGONS separated on every side by plain WHITE HEXAGONS, twenty white hexagons in total on the sphere. Use real truncated-icosahedron topology, clean five-sided black patches, six-sided white patches, coherent curved stitched seams and natural spherical foreshortening. No large black hexagons, no arbitrary patch polygons, no adjacent black panels, no stripes or printed graphics. Keep the ball's EXACT existing centre, diameter, silhouette, ground contact and original crop position. Keep the original amber rim light from the upper right, subtle dim cream colour on white panels, deep shadow under the ball and photographic leather texture. Preserve the exact grass, foreground blades, boot, background blur, shadow, framing and perspective. No brand logos, words, symbols or watermarks on the ball or footwear. Do not copy the reference checkerboard/background or its lighting. Change only the ball panel design and return the same square crop.
