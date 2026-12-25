import { youtubeId } from "../detect";
import { getJson, s, SourceUnavailableError, type AdapterContext, type SourceAdapter } from "./types";

/**
 * YouTube: with `YOUTUBE_API_KEY`, the Data API v3 gives the full description
 * (where recipes usually are); without it, public oEmbed gives the title only.
 */
export const youtubeAdapter: SourceAdapter = {
  platform: "youtube",
  async fetchSource(url, ctx) {
    const id = youtubeId(url);
    const key = ctx.env.YOUTUBE_API_KEY;
    if (id && key) {
      const data = await getJson(ctx, `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}`, "youtube");
      const items = Array.isArray(data.items) ? (data.items as Record<string, unknown>[]) : [];
      const snippet = (items[0]?.snippet ?? null) as Record<string, unknown> | null;
      if (!snippet) throw new SourceUnavailableError("youtube", "video not found");
      const thumbs = (snippet.thumbnails ?? {}) as Record<string, { url?: string }>;
      const title = s(snippet.title);
      const description = s(snippet.description);
      return {
        platform: "youtube",
        url,
        title,
        text: [title, description].filter(Boolean).join("\n\n") || null,
        author: s(snippet.channelTitle),
        thumbnailUrl: s(thumbs.high?.url) ?? s(thumbs.medium?.url) ?? s(thumbs.default?.url),
        needsPaste: !description,
      };
    }
    const data = await getJson(ctx, `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`, "youtube");
    const title = s(data.title);
    return {
      platform: "youtube",
      url,
      title,
      text: title,
      author: s(data.author_name),
      thumbnailUrl: s(data.thumbnail_url),
      needsPaste: true,
    };
  },
};

export interface VideoFacts {
  seconds: number;
  /** Public, finished, not live, no age limit: something an AI service may be pointed to. */
  open: boolean;
}

/** "PT1M5S" → 65. */
export function isoSeconds(d: string | null): number | null {
  const m = d?.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  return m ? Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0) : null;
}

/** Length and visibility from the Data API. Null without a key or an answer: then the video isn't read. */
export async function youtubeFacts(url: string, ctx: AdapterContext): Promise<VideoFacts | null> {
  const id = youtubeId(url);
  const key = ctx.env.YOUTUBE_API_KEY;
  if (!id || !key) return null;
  const data = await getJson(ctx, `https://www.googleapis.com/youtube/v3/videos?part=status,contentDetails,snippet&id=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}`, "youtube");
  const item = (Array.isArray(data.items) ? data.items[0] : null) as { status?: Record<string, unknown>; contentDetails?: Record<string, unknown>; snippet?: Record<string, unknown> } | null;
  const seconds = isoSeconds(s(item?.contentDetails?.duration));
  if (!item || !seconds) return null;
  const rating = (item.contentDetails?.contentRating ?? {}) as Record<string, unknown>;
  const live = s(item.snippet?.liveBroadcastContent);
  return { seconds, open: item.status?.privacyStatus === "public" && (!live || live === "none") && rating.ytRating !== "ytAgeRestricted" };
}
