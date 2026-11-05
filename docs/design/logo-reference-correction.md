# Shirt logo: user reference correction

## Both shirts: current correction

The same original-fabric restoration now applies to both shirts. Current assets are `public/images/football-daylight-clean-shirt-v4.webp` and `public/images/football-training-clean-shirt-v4.webp`. The daylight photograph restores the original pale shirt pixels within the 130 × 140 chest region at left 1272, top 190, then overlays only the black pigment from the selected built-in imagegen reference edit. The evening photograph uses the equivalent original-fabric recovery and white-pigment overlay described below. No generated rectangular fabric is retained around either glyph. Both use distinct new filenames in the landing page; the daylight social image references are also updated. The app preview components are unchanged.

## Visible fabric patch correction

The previous evening edit retained a visible rectangular replacement of the shirt fabric. The current evening asset is `public/images/football-training-clean-shirt-v4.webp` (1122 × 1402, 784,254 bytes). It restores the clean pixels from the original pre-branding photograph around the chest, with a soft oval recovery boundary. Only the white ink silhouette from the selected built-in imagegen edit is composited over that original fabric; all generated surrounding fabric is fully transparent. The prompts for the selected glyph are recorded below. A separate transparent-output attempt was discarded because its edge quality was unsuitable.

The repair is confined to the 130 × 140 chest area at left 840, top 370; a raw comparison verified zero pixel changes outside that region. Close-up and small-image inspection confirmed the rectangular patch is gone. The distinct `football-training-clean-shirt-v4.webp` filename prevents reuse of the previously optimized image. The daylight image and app preview components remain unchanged in this correction.

## Previous reference correction

Mode: built-in imagegen, precise-object-edit, using the existing shirt crops as edit targets and the supplied `Lodario logo-Photoroom.png` as the authoritative shape reference. Both marks use the reference's rounded L and separate zigzag rising arrow: black on the pale shirt, white on the dark shirt. No backing, surrounding shape, outline, or coloured gradient.

Final assets:
- `public/images/football-daylight.webp`: 1672 × 941, 984,766 bytes.
- `public/images/football-training.webp`: 1122 × 1402, 785,130 bytes.

The generated retouches replace only the original 75 × 70 and 65 × 60 chest crops. Raw pixel comparisons confirmed zero changes outside those crops. Lossless WebP preserves the rest of each photograph. Previous versions are retained under ignored `.cache/photo-backups-before-logo-reference/`. Image references use `?v=lodario-reference-3` to refresh optimized caches. App preview components are unchanged.

## Daylight prompt

Use case: precise-object-edit. Image 1 is the exact edit target, an enlarged crop of a pale football shirt. Image 2 is the user's authoritative Lodario logo SHAPE reference only. Replace the existing thin black chest mark in Image 1 with a small, perfectly faithful monochrome BLACK version of the exact silhouette in Image 2. Match its thick rounded L with rounded terminal caps and curved inner corner, and the SEPARATE rising arrow with its distinct up-down-up zigzag and rounded arrowhead. Preserve the gap between the arrow and L. Preserve the reference's width-to-height proportions (about 0.85), thick stroke weights, and soft rounded corners; do not simplify it into a straight diagonal arrow or chart axes. Use the same overall centre and approximately the existing mark's small height, so this stays a discreet chest logo. Change only the ink silhouette. The shirt fabric, folds, lighting and colour must continue seamlessly around and inside the negative space of the glyph. Flat black screenprinted ink directly on the fabric, with a clean fabric-to-black edge. NO background, square, badge, patch, tile, rectangle, outline, shadow, glow, halo, embossed edge or surrounding shape. Do not copy the reference's orange/red/yellow colour or transparent/black preview background. No extra text or logos. Preserve the full crop composition and fabric gradient, aspect ratio 75:70. Return only the edited crop.

## Evening prompt

Use case: precise-object-edit. Image 1 is the exact edit target, an enlarged crop of a black football shirt. Image 2 is the user's authoritative Lodario logo SHAPE reference only. Replace the existing incorrect white chest mark in Image 1 with a small faithful monochrome WHITE version of the exact silhouette in Image 2: a thick rounded L with rounded terminal caps and curved inner corner, and a SEPARATE rising arrow with its distinct up-down-up zigzag and rounded arrowhead. Keep the open fabric gap between the arrow and L. Preserve the reference's width-to-height proportions (about 0.85), bold stroke weights, and rounded corners. The arrow MUST have the central zigzag kink, not a single straight diagonal. Use the same centre and approximately the existing mark's small height, so it stays discreet. Change only the printed mark. Preserve the exact original black shirt gradients, folds and lighting everywhere outside the ink silhouette; continuous black fabric must be visible in all open negative space around and between L and arrow. Flat matte WHITE screenprinted ink directly on the shirt, without any second coloured edging or backing. NO square, patch, badge, tile, rectangle, border, outline, dark plate, glow, drop shadow, bevel, embroidery or embossed effect. Do not copy the orange/red/yellow reference colour or any reference background. No extra text or logos. Preserve the full crop composition and aspect ratio 65:60. Return only the edited crop.
