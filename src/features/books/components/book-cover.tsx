"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface CoverBook {
  title: string;
  coverUrl?: string | null;
  isbn?: string;
  authors?: { name: string }[];
}

/** Token-coloured fallback covers; picked from the ISBN (or title) so a book always gets the same one. */
const FALLBACKS = [
  "bg-primary text-primary-foreground",
  "bg-info text-primary-foreground",
  "bg-success text-primary-foreground",
  "bg-danger text-primary-foreground",
  "bg-accent text-accent-foreground",
  "bg-foreground text-primary-foreground",
] as const;

function hash(value: string): number {
  let h = 0;
  for (const char of value) h = (h * 31 + char.codePointAt(0)!) >>> 0;
  return h;
}

const OPEN_LIBRARY_HOST = "covers.openlibrary.org";

/** `next/image` handles local covers and the one configured remote host; other https hosts use a plain img. */
function isOptimisable(url: string): boolean {
  if (url.startsWith("/covers/")) return true;
  try {
    return new URL(url).hostname === OPEN_LIBRARY_HOST;
  } catch {
    return false;
  }
}

export interface BookCoverProps {
  book: CoverBook;
  /** `sizes` hint for next/image (the rendered width at each breakpoint). */
  sizes?: string;
  priority?: boolean;
  /** "thumb" drops the lettering of the generated cover (tiny previews). */
  size?: "full" | "thumb";
  className?: string;
}

/**
 * 2:3 book cover with a spine and page-edge treatment. Falls back to a generated cover (title and
 * author on a token colour) when there is no URL or the image fails, so there is never a broken image.
 */
export function BookCover({ book, sizes = "200px", priority = false, size = "full", className }: BookCoverProps) {
  const t = useTranslations("books.cover");
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = book.coverUrl ?? null;
  const showImage = url !== null && failedUrl !== url;
  const authors = (book.authors ?? []).map((author) => author.name).join(", ");
  const alt = authors ? t("alt", { title: book.title, authors }) : book.title;
  const palette = FALLBACKS[hash(book.isbn || book.title) % FALLBACKS.length];

  const imageProps = {
    onError: () => setFailedUrl(url),
    // The image may fail before hydration, so also check once it is attached.
    ref: (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth === 0) setFailedUrl(url);
    },
    className: "object-cover",
  };

  return (
    <div
      className={cn(
        "@container relative isolate aspect-[2/3] w-full overflow-hidden rounded-s-sm rounded-e-md bg-surface-sunken shadow-[0_6px_16px_-6px_oklch(0.24_0.02_250/0.35),0_1px_3px_oklch(0.24_0.02_250/0.2)]",
        className,
      )}
    >
      {showImage && url ? (
        isOptimisable(url) ? (
          <Image {...imageProps} alt={alt} src={url} fill sizes={sizes} priority={priority} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- arbitrary https host the optimiser is not configured for
          <img {...imageProps} alt={alt} src={url} loading={priority ? "eager" : "lazy"} referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />
        )
      ) : (
        <div role="img" aria-label={alt} className={cn("absolute inset-0 flex flex-col justify-between p-[12cqw] ps-[16cqw]", palette)}>
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-br from-surface/20 via-transparent to-foreground/25" />
          <span aria-hidden="true" className="pointer-events-none absolute inset-[5cqw] rounded-[2cqw] border border-current opacity-25" />
          {size === "thumb" ? (
            <span aria-hidden="true" dir="auto" className="m-auto text-[34cqw] leading-none font-semibold ltr:font-serif">
              {Array.from(book.title.trim())[0] ?? ""}
            </span>
          ) : (
            <>
              <span className="relative space-y-[6cqw]">
                <span aria-hidden="true" dir="auto" className="line-clamp-5 block text-[13cqw] leading-[1.25] font-semibold text-balance ltr:font-serif">
                  {book.title}
                </span>
                <span aria-hidden="true" className="block h-[0.5cqw] w-[18cqw] bg-current opacity-50" />
              </span>
              {authors ? (
                <span aria-hidden="true" dir="auto" className="relative line-clamp-2 text-[8cqw] leading-snug opacity-90">
                  {authors}
                </span>
              ) : null}
            </>
          )}
        </div>
      )}
      {/* Spine (start edge) and a faint page-edge shine, mirrored in RTL. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-0 w-[7%] bg-linear-to-r from-foreground/30 via-surface/15 to-transparent rtl:bg-linear-to-l" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-foreground/10 ring-inset" />
    </div>
  );
}
