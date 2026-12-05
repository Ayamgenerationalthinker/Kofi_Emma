import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Search, WifiOff } from "lucide-react";
import { KOFI_EMMA_VIDEOS, VIDEO_CATEGORIES, type KofiEmmaVideo } from "../data/kofiEmmaVideos";
import { getVideoStudy } from "../services/videoStudyService";
import { useLocalDbVersion } from "../hooks/useLocalDb";
import { VideoCard } from "../components/shed/VideoCard";
import { VideoStudySheet } from "../components/shed/VideoStudySheet";

type FilterValue = "All" | "Favorites" | (typeof VIDEO_CATEGORIES)[number];

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);
  return online;
}

/**
 * Study great playing: watch a Kofi Emma video, note what you hear, and come
 * back to it. Moved here from the old Shed page when the app was trimmed to
 * its core (2026-12-05).
 */
export function VideoStudy() {
  useLocalDbVersion();
  const online = useOnlineStatus();
  const [filter, setFilter] = useState<FilterValue>("All");
  const [query, setQuery] = useState("");
  const [openVideo, setOpenVideo] = useState<KofiEmmaVideo | null>(null);

  const filtered = useMemo(() => {
    let list = KOFI_EMMA_VIDEOS;
    if (filter === "Favorites") list = list.filter((v) => getVideoStudy(v.youtubeId).favorite);
    else if (filter !== "All") list = list.filter((v) => v.category === filter);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.focus.toLowerCase().includes(q) ||
          v.category.toLowerCase().includes(q) ||
          v.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return list;
  }, [filter, query]);

  const watched = KOFI_EMMA_VIDEOS.filter((v) => getVideoStudy(v.youtubeId).watched).length;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <Link to="/learn" className="inline-flex items-center gap-1.5 pt-2 text-sm text-parchment/60 hover:text-gold-400">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Learn
      </Link>
      <header>
        <h1 className="text-[1.75rem] font-bold leading-tight md:text-4xl">Video study</h1>
        <p className="mt-1 max-w-xl text-sm text-parchment/60">
          Watch how Kofi Emma plays, then write down what you hear: the grooves, the fills, how he serves the song. Studying great
          players is how every professional learned. {watched} of {KOFI_EMMA_VIDEOS.length} studied.
        </p>
      </header>

      {!online && (
        <div className="flex items-center gap-2 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          Videos need an internet connection. Your lessons, rudiments and Timing Coach all work offline.
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, style, tag..."
            aria-label="Search videos"
            className="panel w-full py-2 pl-9 pr-3 text-sm placeholder:text-parchment/40 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter videos">
          {(["All", "Favorites", ...VIDEO_CATEGORIES] as FilterValue[]).map((cat) => (
            <button
              key={cat}
              role="tab"
              aria-selected={filter === cat}
              onClick={() => setFilter(cat)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                filter === cat ? "bg-gold-500 text-charcoal-950" : "bg-charcoal-800 text-parchment/70 hover:text-parchment"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((video) => (
          <VideoCard key={video.youtubeId} video={video} study={getVideoStudy(video.youtubeId)} onOpen={() => setOpenVideo(video)} />
        ))}
      </div>

      {openVideo && <VideoStudySheet video={openVideo} open={!!openVideo} onClose={() => setOpenVideo(null)} />}
    </div>
  );
}
