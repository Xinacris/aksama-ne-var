"use client";

import { useEffect, useState } from "react";
import { t } from "@anv/core/i18n";
import { readVideoSwitches } from "@anv/core/services/videoImport";
import type { FetchLike } from "@anv/core/services/translate";

/** Under a YouTube link whose description has no recipe: the phone app may read the video. Only while that is on. */
export function VideoAppHint({ className }: { className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let here = true;
    void readVideoSwitches(((url, init) => fetch(url, init)) as FetchLike).then((s) => here && setOn(s.videoAnalysis));
    return () => {
      here = false;
    };
  }, []);
  return on ? <p className={className}>{t("video.webHint")}</p> : null;
}
