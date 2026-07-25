# Card art

Every illustration is one Brazilian *xilogravura* (woodcut) print, generated
from a shared style spine plus a one-line subject from `art-prompts.json`.
Locking the spine is what makes ~86 separately generated images read as one
printed set.

## The spine

> Brazilian cordel xilogravura woodcut print. **{SUBJECT}**. Carved from a
> single wood block: bold crude black ink lines, chunky visible gouge marks,
> heavy parallel hatching for all shadow, stark high contrast pure black on flat
> cream paper, absolutely no grey tones or gradients. Rough hand-cut edges with
> slight ink bleed. Single subject centred, filling the frame, viewed head-on.
> Naive folk-art proportions. No text, no letters, no words, no border, no
> frame.

Negative prompt:

> text, letters, words, numbers, signature, watermark, border, frame, grey
> gradients, soft shading, photorealism, 3d render, color photograph, anime,
> digital painting

Settings: `model_tier: nb2`, `aspect_ratio: 1:1`, `resolution: 1k`,
`enable_grounding: false`.

Cards tint their art with the hero's dye colour at the CSS layer, so the source
images stay pure black on cream — never generate them coloured.

## Post-processing

The model draws a decorative ink frame around the block no matter how firmly the
prompt forbids one, so `process-art.sh` centre-crops 9% off each side to remove
it, then downsizes to 320px JPEG. Raw 1024px PNGs are ~1.1 MB each; the
processed set is a couple of hundred KB in total, which is what belongs in git.

```sh
scripts/process-art.sh <raw-dir>   # → public/art/*.jpg + src/ui/artManifest.ts
```

## Adding or redoing one card

1. Edit its subject in `art-prompts.json`.
2. Generate with the spine above into a scratch directory.
3. Re-run `process-art.sh` on that directory.
