/**
 * Layout classes shared by the post page, the MDX body and the hero, so the
 * hero text and the body text cannot drift apart.
 *
 * The article is a 900px wrapper (inline images may span it). Body text
 * elements are a 700px column centred inside that wrapper. The hero text has
 * to start at the exact same x as the body text, so it uses the wrapper plus
 * an offset equal to the column's left inset.
 */

/** Outer article width: also what the hero's inner container uses. */
export const POST_WRAPPER = "mx-auto w-full max-w-[900px] px-6";

/** Body text column (paragraphs, headings, lists ...), centred in POST_WRAPPER. */
export const TEXT_COLUMN = "mx-auto w-full max-w-[700px]";

/**
 * Left inset of TEXT_COLUMN inside POST_WRAPPER's content box: (width - 700px) / 2,
 * never negative. Percentages here resolve against that same content box, so
 * an element with this margin starts exactly where TEXT_COLUMN does at every
 * viewport width, yet may extend past the column's right edge (a wide headline).
 */
export const TEXT_COLUMN_OFFSET = "ml-[max(0px,calc((100%_-_700px)_/_2))]";
