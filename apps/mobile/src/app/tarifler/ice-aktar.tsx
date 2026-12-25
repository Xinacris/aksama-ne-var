import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { SourcePlatform } from "@anv/core/data/models";
import { extractUrl } from "@anv/core/domain/import/detect";
import type { ImportProvider, ImportResult } from "@anv/core/domain/import/types";
import type { ImportRoute } from "@anv/core/domain/import/videoImport";
import { getLocale } from "@anv/core/i18n";
import { keepSource, sourceCredit, toRecipeDraft } from "@anv/core/services/importDraft";
import type { AiConsent } from "@anv/core/lib/devicePrefs";
import { translateAvailable, type FetchLike } from "@anv/core/services/translate";
import type { RecipeDraft } from "@anv/core/services/recipeForm";
import { AiConsentSheet } from "@/components/AiConsentSheet";
import { useAiConsent } from "@/import/aiConsent";
import { API_URL, postJson } from "@/api";
import { RecipeForm } from "@/components/RecipeForm";
import { VideoImportSheets, VideoImportStatus } from "@/components/VideoImportSheets";
import { readCaptionFromScreenshots, screenshotReadingAvailable } from "@/import/screenshots";
import { useVideoImport } from "@/import/useVideoImport";
import { useApp } from "@/store";
import { useTheme } from "@/theme";
import { Button, Card, Field, Screen, Text } from "@/ui";

const SCREENSHOT_ERRORS = { empty: "import.screenshotEmpty", unavailable: "import.screenshotUnavailable", failed: "import.screenshotFailed" } as const;

type ApiResponse = ImportResult & { error?: string; counted?: { platform: SourcePlatform | null; provider: ImportProvider } | null };

/** Linkten ekle: the web's /api/import, then the same draft review in the full form. */
export default function ImportRecipe() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ url?: string; text?: string }>();
  const household = useApp((x) => x.household);
  const createRecipe = useApp((x) => x.createRecipe);
  const logImport = useApp((x) => x.logImport);
  const sharedText = params.text ?? "";
  const sharedUrl = params.url || extractUrl(sharedText) || "";
  const [url, setUrl] = useState(sharedUrl);
  const [text, setText] = useState(sharedText && extractUrl(sharedText) === sharedText.trim() ? "" : sharedText.replace(sharedUrl, "").trim());
  const [pasteOpen, setPasteOpen] = useState(!!text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // The paste box holds text read from screenshots: the server is told (Turkish letters may be missing).
  const [fromOcr, setFromOcr] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [consent, setConsent] = useAiConsent();
  const [ask, setAsk] = useState<{ caption: string; ocr: boolean } | null>(null);
  // Read from the video, or by someone before: not "from the description".
  const [byVideo, setByVideo] = useState(false);
  const auto = useRef(false);
  const lastTags = useRef("");

  /** A finished import: note it, then the review form or the paste box. */
  async function show(body: ApiResponse, route: ImportRoute | null = null) {
    const source = keepSource(result?.source ?? null, body.source);
    setByVideo(route === "video" || route === "cache");
    setResult({ ...body, source });
    if (body.counted) await logImport({ platform: body.counted.platform, provider: body.counted.provider });
    if (body.needsPaste) {
      setPasteOpen(true);
      setDraft(null);
    } else if (body.draft) {
      setDraft({
        ...toRecipeDraft(body.draft, source, lastTags.current, body.writtenRecipeUrl ?? null),
        ...(body.sourceLang ? { sourceLang: body.sourceLang } : {}),
        ...(body.sourceText ? { sourceText: body.sourceText } : {}),
      });
      lastTags.current = "";
      setAttempt((n) => n + 1);
    }
  }

  // Social links with an ad or a subscription. Does nothing in a build without them or while switched off.
  const video = useVideoImport({
    result: (r, route) => void show({ ...r, counted: r.provider ? { platform: r.source?.platform ?? null, provider: r.provider } : null }, route),
    paste: (r, message) => {
      if (r) setResult({ ...r, message: null });
      setNote(null);
      setError(message);
      setPasteOpen(true);
    },
    free: () => void run(text, false, consent, true),
  });

  async function run(caption: string = text, ocr: boolean = fromOcr && !!caption.trim(), allowed: AiConsent = consent, free = false) {
    if (!url.trim() && !caption.trim()) {
      setError(t("import.needLink"));
      return;
    }
    setBusy(true);
    setError(null);
    if (!free && !caption.trim() && (await video.begin(url.trim()))) {
      setBusy(false);
      return;
    }
    // Before the first text goes to an AI service: ask, naming who gets it (only when the server has one).
    if (allowed === null && (await translateAvailable(fetch as unknown as FetchLike, API_URL))) {
      setBusy(false);
      setAsk({ caption, ocr });
      return;
    }
    try {
      const res = await postJson<ApiResponse>("/api/import", { url: url.trim(), text: caption.trim(), householdId: household?.id ?? "", locale: getLocale(), ai: allowed === "yes", ...(ocr ? { textOrigin: "ocr" } : {}) });
      const body = res.body;
      if (!res.ok || body.error) {
        setError(body.error ?? t("import.failed"));
        setPasteOpen(true);
        return;
      }
      await show(body);
    } catch {
      setError(t("import.offline"));
      setPasteOpen(true);
    } finally {
      setBusy(false);
    }
  }

  // Instagram gives no caption: besides pasting, read it from screenshots on the phone.
  async function fromScreenshots() {
    setError(null);
    setNote(null);
    const r = await readCaptionFromScreenshots();
    if (r.kind === "cancelled") return;
    if (r.kind !== "text") {
      setError(t(SCREENSHOT_ERRORS[r.kind]));
      return;
    }
    const caption = text.trim() ? `${text.trim()}\n${r.text}` : r.text;
    setText(caption);
    setFromOcr(true);
    setPasteOpen(true);
    setNote(t("import.screenshotRead", { count: r.count }));
    await run(caption, true);
  }
  const offerScreenshots = pasteOpen && result?.source?.platform === "instagram" && screenshotReadingAvailable();

  useEffect(() => {
    if (auto.current || !household || (!sharedUrl && !sharedText)) return;
    auto.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once for a link handed over by quick add
  }, [household]);

  if (draft && result) {
    return (
      <>
        <Stack.Screen options={{ title: t("import.checkTitle") }} />
        <RecipeForm
          key={attempt}
          initial={draft}
          submitLabel={t("form.saveRecipe")}
          header={
            <Card tone="soft" style={{ borderWidth: 0 }}>
              {result.source?.url && (
                <Text variant="bodySmall" weight="bold">
                  {sourceCredit({ platform: result.source.platform, author: result.source.author, url: result.source.url })}
                </Text>
              )}
              <Text variant="bodySmall" accessibilityLiveRegion="polite">
                <Text variant="bodySmall" weight="bold">
                  {t("import.checkSave")}
                </Text>{" "}
                {byVideo
                  ? t("video.fromVideo")
                  : result.provider === "web"
                  ? t(result.writtenRecipeUrl ? "import.fromWritten" : "import.fromPage")
                  : result.path === "llm"
                    ? t("import.fromLlm")
                    : t("import.fromRules")}
              </Text>
              {result.draft && result.draft.steps.length === 0 && <Text variant="small">{t("import.noSteps")}</Text>}
              <Button
                title={t("import.repaste")}
                variant="ghost"
                size="sm"
                onPress={() => {
                  lastTags.current = draft.tags;
                  setDraft(null);
                  setPasteOpen(true);
                }}
              />
            </Card>
          }
          onSubmit={async (value) => {
            const r = await createRecipe(value, { imported: true });
            if (r) router.replace(`/tarif/${r.id}`);
          }}
        />
      </>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: t("import.title") }} />
      <Text color={colors.ink2}>{t("import.lead")}</Text>
      <Field
        label={t("import.link")}
        placeholder="https://www.instagram.com/reel/…"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        icon="link"
        value={url}
        onChangeText={setUrl}
        testID="import-url"
      />
      {result?.source?.url && (
        <Card tone="soft" style={{ borderWidth: 0 }}>
          <Text variant="bodySmall" weight="bold">
            {sourceCredit({ platform: result.source.platform, author: result.source.author, url: result.source.url })}
          </Text>
          <Button title={t("import.open")} variant="ghost" size="sm" onPress={() => Linking.openURL(result.source!.url)} />
        </Card>
      )}
      {result?.message && (
        <Text accessibilityLiveRegion="polite" color={colors.ink2}>
          {result.message}
        </Text>
      )}
      <Button title={pasteOpen ? t("import.hidePaste") : t("import.showPaste")} variant="ghost" onPress={() => setPasteOpen((v) => !v)} />
      {pasteOpen && (
        <Field
          label={t("import.pasteLabel")}
          hint={t("import.pasteHint")}
          multiline
          maxLength={20000} value={text}
          onChangeText={(v) => {
            setText(v);
            // Cleared and typed again: no longer screenshot text.
            if (!v.trim()) setFromOcr(false);
          }}
        />
      )}
      {offerScreenshots && (
        <View style={{ gap: 6 }}>
          <Button title={t("import.fromScreenshot")} icon="import" variant="secondary" disabled={busy} onPress={() => void fromScreenshots()} />
          <Text variant="small">{t("import.screenshotHint")}</Text>
        </View>
      )}
      {note && (
        <Text variant="bodySmall" accessibilityLiveRegion="polite" color={colors.olive}>
          {note}
        </Text>
      )}
      {error && (
        <View accessibilityLiveRegion="assertive" style={{ backgroundColor: colors.tomatoSoft, borderRadius: 14, padding: 12 }}>
          <Text weight="semibold">{error}</Text>
        </View>
      )}
      <VideoImportStatus video={video} />
      <Button title={busy || video.step.at === "busy" ? t("import.working") : t("import.go")} size="lg" busy={busy || video.step.at === "busy"} onPress={() => void run()} />
      <Text variant="small">{t("import.note")}</Text>
      <VideoImportSheets video={video} />
      <AiConsentSheet
        visible={!!ask}
        onClose={() => setAsk(null)}
        onAnswer={(allowed) => {
          const next = ask;
          setAsk(null);
          setConsent(allowed);
          if (next) void run(next.caption, next.ocr, allowed ? "yes" : "no");
        }}
      />
    </Screen>
  );
}
