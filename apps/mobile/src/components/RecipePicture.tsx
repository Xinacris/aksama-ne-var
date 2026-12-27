import { useState, type ReactNode } from "react";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { recipeImageUrl, type RecipeImageSize } from "@anv/core/domain/recipeImage";
import type { Recipe } from "@anv/core/data/models";
import { useTheme } from "@/theme";
import { Icon } from "@/ui";

type PicturedRecipe = Pick<Recipe, "id" | "name" | "catalogId" | "householdId">;

/** Addresses that failed since the app was opened: a missing picture's banner isn't reserved a second time. */
const failed = new Set<string>();

/** The dish sits just above the middle of the picture: a box lower than the square shows that part. In a list it comes closer. */
const WIDE = { position: "absolute", left: 0, right: 0, top: 0, bottom: "-12%" } as const;
const THUMB = { position: "absolute", left: "-11%", right: "-11%", top: "-11%", bottom: "-11%" } as const;

const addressOf = (recipe: PicturedRecipe | null | undefined, size: RecipeImageSize) => recipeImageUrl(process.env.EXPO_PUBLIC_RECIPE_IMAGE_BASE, recipe, size);

/**
 * The painted picture over the box the app has always drawn there (its children): the box keeps its
 * size and look until the picture has arrived, so a missing, slow or offline picture changes nothing.
 * `force-cache` keeps a loaded picture on the phone's disk and shows it offline too; a new set of
 * pictures gets a new base address (…/v2), so an old copy is never shown for it.
 */
export function RecipePicture({
  recipe,
  size,
  thumb = false,
  style,
  children,
  onFail,
}: {
  recipe?: PicturedRecipe | null;
  size: RecipeImageSize;
  /** Small square in a list: the dish fills it. */
  thumb?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  onFail?: () => void;
}) {
  const { scheme } = useTheme();
  const uri = addressOf(recipe, size);
  /** The address that arrived or failed; another recipe in the same box starts again. */
  const [state, setState] = useState<{ uri: string; ok: boolean } | null>(null);
  const now = uri && state?.uri === uri ? state : null;
  const shown = !!now?.ok;
  if (!uri) return <View style={style}>{children}</View>;

  return (
    <View style={[style, { overflow: "hidden" }]}>
      {children}
      {(!now || now.ok) && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: shown ? 1 : 0 }]}>
          <Image
            key={uri}
            testID={`recipe-picture-${recipe!.id}`}
            source={{ uri, cache: "force-cache" }}
            accessible={shown}
            accessibilityRole="image"
            accessibilityLabel={shown ? recipe!.name : undefined}
            resizeMode="cover"
            style={thumb ? THUMB : WIDE}
            onLoad={() => setState({ uri, ok: true })}
            onError={() => {
              failed.add(uri);
              setState({ uri, ok: false });
              onFail?.();
            }}
          />
          {/* A little dimmer at night, like a lamp turned down. */}
          {shown && scheme === "dark" && <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(27,22,18,0.16)" }]} />}
        </View>
      )}
    </View>
  );
}

/**
 * The picture at the top of a recipe and of tonight's card, where the phone showed nothing before.
 * Its place is kept while it loads; a recipe without a picture, or one that can't be reached, has no banner.
 */
export function RecipeBanner({ recipe, size }: { recipe?: PicturedRecipe | null; size: RecipeImageSize }) {
  const { colors } = useTheme();
  const uri = addressOf(recipe, size);
  const [gone, setGone] = useState<string | null>(null);
  if (!uri || gone === uri || failed.has(uri)) return null;
  return (
    <RecipePicture
      recipe={recipe}
      size={size}
      onFail={() => setGone(uri)}
      style={{ width: "100%", aspectRatio: 1.75, borderRadius: 20, backgroundColor: colors.sandSoft, alignItems: "center", justifyContent: "center" }}
    >
      <Icon name="cutlery" size={28} color={colors.sand} />
    </RecipePicture>
  );
}
