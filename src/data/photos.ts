// Real drum photography, bundled in public/photos (WebP, compressed) so it
// works offline. All from Pexels under the Pexels License: free to use in
// apps and to edit, attribution optional (we credit anyway — see Settings).
// Two rules from that licence matter here: never use a photo as part of the
// app's logo or trademark, and avoid photos where a person or brand could be
// read as endorsing the app (these were chosen with no readable drum/cymbal
// brand logos and no identifiable people).

export interface DrumPhoto {
  src: string;
  /** ~560px version for cards and thumbnails. */
  srcSmall: string;
  alt: string;
  photographer: string;
  pexelsId: number;
  /** CSS object-position that keeps the subject in frame when cropped. */
  focus: string;
}

const photo = (file: string, alt: string, photographer: string, pexelsId: number, focus = "center"): DrumPhoto => ({
  src: `/photos/${file}.webp`,
  srcSmall: `/photos/${file}-sm.webp`,
  alt,
  photographer,
  pexelsId,
  focus,
});

export const PHOTOS = {
  sticksOnSnare: photo("sticks-on-snare", "Drumsticks resting on a snare drum under warm stage light", "Yan Krukau", 9008801, "50% 55%"),
  stageKit: photo("stage-kit", "A blue drum kit on a stage under coloured lights", "Yan Krukau", 9008741, "50% 60%"),
  snareStudio: photo("snare-studio", "A snare drum in a studio, black and white", "James Collington", 30423003, "50% 40%"),
  stageLights: photo("stage-lights", "A tom drum and cymbal under orange stage beams", "Alena Darmel", 7715647, "50% 65%"),
  blueToms: photo("blue-toms", "Blue sparkle toms lit in red and blue", "ANTONI SHKRABA production", 8041089, "55% 50%"),
} satisfies Record<string, DrumPhoto>;

export const PHOTO_CREDITS: DrumPhoto[] = Object.values(PHOTOS);

export function pexelsUrl(p: DrumPhoto): string {
  return `https://www.pexels.com/photo/${p.pexelsId}/`;
}
