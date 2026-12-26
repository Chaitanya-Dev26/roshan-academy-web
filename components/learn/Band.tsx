import Photo from "@/components/kit/Photo";

/** The top of a module's page. Shared by the student's page and the admin's editor, so both look the same. */

/**
 * The page's columns: edge, text, gap, list of videos, edge. The dark band spans all of them and lines its text up
 * with `grid-cols-subgrid`. One column until there's room for the list beside the text.
 */
export const pageColumns = {
  phone: "grid grid-cols-[1rem_minmax(0,1fr)_1rem] sm:grid-cols-[1.5rem_minmax(0,1fr)_1.5rem]",
  fromLg: "lg:grid-cols-[minmax(2rem,1fr)_minmax(0,756px)_2.5rem_360px_minmax(2rem,1fr)]",
  fromXl: "xl:grid-cols-[minmax(2rem,1fr)_minmax(0,756px)_2.5rem_380px_minmax(2rem,1fr)]",
};

/** Section titles below the band */
export const sectionTitle = "v2-display text-[19px] font-semibold leading-tight";

export const bandClass = "on-dark relative col-span-full row-start-1 grid grid-cols-subgrid bg-fg text-white";

/** The picture behind the title, darkest under the text so that stays easy to read on any photo */
export function BandPicture({ src }: { src: string | null }) {
  if (!src) return null;
  return (
    <span className="absolute inset-0 overflow-hidden" aria-hidden>
      <Photo key={src} src={src} lazy={false} />
      <span className="absolute inset-0 bg-black/70 lg:bg-transparent lg:bg-linear-to-r lg:from-black/85 lg:via-black/70 lg:via-55% lg:to-black/20" />
    </span>
  );
}
