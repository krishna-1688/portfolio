/** Image imports (Astro image pipeline: AVIF/WebP, responsive srcset, explicit sizes). */
import { site } from './site';
import placeholder from '../assets/portrait/placeholder-dot-silhouette.png';

const portraits = import.meta.glob<{ default: ImageMetadata }>('../assets/portrait/*.{png,jpg}', { eager: true });
const pick = (file: string) => portraits[`../assets/portrait/${file}`]?.default;

export const heroPortrait: ImageMetadata = pick(site.portraits.hero) ?? placeholder;
export const aboutPortrait: ImageMetadata = pick(site.portraits.about) ?? placeholder;
export const usingPlaceholderPortrait = heroPortrait === placeholder;
