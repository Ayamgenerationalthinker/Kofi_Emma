import type { ReactNode } from "react";
import type { DrumPhoto } from "../../data/photos";

/**
 * A page header set on a real drum photo. The photo is darkened from the
 * bottom-left so white text always reads, in light and dark themes alike.
 */
export function PhotoHeader({
  photo,
  title,
  children,
  className = "",
}: {
  photo: DrumPhoto;
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`relative isolate overflow-hidden rounded-[1.75rem] bg-[#111] text-white ${className}`}>
      <img
        src={photo.src}
        alt={photo.alt}
        className="absolute inset-0 -z-10 h-full w-full object-cover"
        style={{ objectPosition: photo.focus }}
        loading="eager"
        decoding="async"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/45 to-black/10 md:bg-gradient-to-r md:from-black/85 md:via-black/55 md:to-black/0"
      />
      <div className="flex min-h-[200px] flex-col justify-end p-5 md:min-h-[240px] md:max-w-2xl md:p-8">
        <h1 className="text-[1.9rem] font-bold leading-tight text-white md:text-[2.6rem]">{title}</h1>
        {children && <div className="mt-2 text-sm text-white/80 md:text-base">{children}</div>}
      </div>
    </header>
  );
}
