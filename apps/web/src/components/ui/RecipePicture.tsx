"use client";

import { recipeImageUrl, type RecipeImageSize } from "@anv/core/domain/recipeImage";
import type { Recipe } from "@anv/core/data/models";
import { useCallback, useState, type CSSProperties, type ReactNode } from "react";
import s from "./RecipePicture.module.css";

type PicturedRecipe = Pick<Recipe, "id" | "name" | "catalogId" | "householdId">;

/**
 * The painted picture over the box the app has always drawn there. The box keeps its size and look
 * until the picture has fully arrived, so a missing, slow or offline picture changes nothing.
 * A plain <img> on purpose: the files are already in their two sizes, and Next's optimizer would
 * keep second copies on the server's disk.
 */
export function RecipePicture({
  recipe,
  size,
  thumb = false,
  className,
  style,
  children,
  role,
  "aria-label": label,
  "aria-hidden": hidden,
}: {
  recipe?: PicturedRecipe | null;
  size: RecipeImageSize;
  /** Small square in a list: the dish fills it. */
  thumb?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  role?: string;
  "aria-label"?: string;
  "aria-hidden"?: boolean;
}) {
  const src = recipeImageUrl(process.env.NEXT_PUBLIC_RECIPE_IMAGE_BASE, recipe, size);
  /** The address that arrived or failed; another recipe in the same box starts again. */
  const [state, setState] = useState<{ src: string; ok: boolean } | null>(null);
  const now = src && state?.src === src ? state : null;
  // A cached picture can be ready before React listens for `load`.
  const ref = useCallback((el: HTMLImageElement | null) => {
    if (src && el?.complete && el.naturalWidth > 0) setState((v) => (v?.src === src && v.ok ? v : { src, ok: true }));
  }, [src]);
  const shown = !!now?.ok;

  return (
    <div
      className={className}
      style={src ? { ...style, position: "relative" } : style}
      role={shown ? undefined : role}
      aria-label={shown ? undefined : label}
      aria-hidden={shown ? undefined : hidden}
    >
      {children}
      {src && (!now || now.ok) && (
        <span className={[s.frame, thumb && s.thumb, shown && s.shown].filter(Boolean).join(" ")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={src}
            ref={ref}
            src={src}
            alt={shown ? recipe!.name : ""}
            width={size}
            height={size}
            loading={thumb ? "lazy" : "eager"}
            decoding="async"
            draggable={false}
            className={s.img}
            onLoad={() => setState({ src, ok: true })}
            onError={() => setState({ src, ok: false })}
          />
        </span>
      )}
    </div>
  );
}
