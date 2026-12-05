import { PhotoHeader } from "../components/media/PhotoHeader";
import { PHOTOS } from "../data/photos";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, ExternalLink, ArrowRight, CheckCircle2 } from "lucide-react";
import { PAS_RUDIMENTS, type RudimentCategory } from "../data/rudiments";
import { getMethodProgress } from "../services/rudimentMethodService";
import { useLocalDbVersion } from "../hooks/useLocalDb";

export function RudimentsSchool() {
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | RudimentCategory>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  useLocalDbVersion();

  const filteredRudiments = PAS_RUDIMENTS.filter((r) => {
    const matchesCat = selectedCategory === "ALL" || r.category === selectedCategory;
    const matchesSearch =
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.sticking.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(r.number).includes(searchQuery);
    return matchesCat && matchesSearch;
  });

  const categories: Array<{ key: "ALL" | RudimentCategory; label: string; count: number }> = [
    { key: "ALL", label: "All 40 Rudiments", count: 40 },
    { key: "ROLL", label: "Rolls", count: 15 },
    { key: "PARADIDDLE", label: "Paradiddles", count: 4 },
    { key: "FLAM", label: "Flams", count: 11 },
    { key: "DRAG", label: "Drags", count: 10 },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8 pt-2">
      <PhotoHeader photo={PHOTOS.snareStudio} title="The 40 rudiments">
        The standard vocabulary of the hands, as set by the Percussive Arts Society. Each one comes with a full method: accents,
        inversions, grooves and fills.
      </PhotoHeader>

      <section className="panel p-5">
        <h2 className="font-display text-lg font-bold text-parchment">How to practise any rudiment</h2>
        <p className="mt-1 text-sm leading-relaxed text-parchment/70">
          Start slow and open. Speed up gradually to the fastest tempo you can play cleanly, then come back down to slow.
          Never trade even spacing or a good sound for speed.
        </p>
      </section>

      {/* Search & Category Filter Chips */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setSelectedCategory(cat.key)}
              className={[
                "min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all",
                selectedCategory === cat.key
                  ? "bg-gold-500 text-charcoal-950 shadow-md"
                  : "border border-charcoal-700 bg-charcoal-900/60 text-parchment/70 hover:border-gold-500/40 hover:text-parchment",
              ].join(" ")}
            >
              {cat.label} ({cat.count})
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-parchment/40" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search rudiment or sticking..."
            className="w-full panel py-2 pl-9 pr-3 text-xs text-parchment placeholder-parchment/40 focus:border-gold-500 focus:outline-none"
          />
        </div>
      </div>

      {/* 40 Rudiments Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filteredRudiments.map((rudiment) => {
          const method = getMethodProgress(rudiment.id);
          const complete = method.total > 0 && method.learned === method.total;

          return (
            <Link
              key={rudiment.id}
              to={`/rudiments/${rudiment.id}`}
              className="group flex flex-col justify-between panel p-5 transition-all hover:border-gold-500/50 hover:bg-charcoal-900 shadow-lg hover:shadow-gold-500/5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-parchment/50">No. {rudiment.number}</span>
                    {complete && (
                      <span className="flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                        <CheckCircle2 className="h-3 w-3" /> Method complete
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-parchment/45">{rudiment.categoryLabel}</span>
                </div>

                <h3 className="mt-3 text-base font-bold text-parchment group-hover:text-gold-300">
                  {rudiment.name}
                </h3>

                <div className="mt-2 rounded-lg border border-charcoal-800 bg-charcoal-950/80 px-3 py-2 font-mono text-xs font-bold text-gold-300">
                  {rudiment.sticking}
                </div>

                <p className="mt-2.5 line-clamp-2 text-xs text-parchment/60 leading-relaxed">
                  {rudiment.description}
                </p>
              </div>

              <div className="mt-4 space-y-2 border-t border-charcoal-800/80 pt-3 text-xs text-parchment/50">
                <div className="flex items-center justify-between">
                  <span>
                    {method.learned > 0 ? (
                      <>
                        <strong className="text-parchment">{method.learned}</strong> of {method.total} method steps
                      </>
                    ) : (
                      <>{method.total}-step method: accents, inversions, grooves, fills</>
                    )}
                  </span>
                  <span className="flex items-center gap-1 font-bold text-gold-400 transition-transform group-hover:translate-x-0.5">
                    {method.learned > 0 && !complete ? "Continue" : "Open"} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
                {method.learned > 0 && (
                  <div className="h-1.5 overflow-hidden rounded-full bg-charcoal-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-gold-400 to-ember-500"
                      style={{ width: `${(method.learned / method.total) * 100}%` }}
                    />
                  </div>
                )}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Verified Resource Notice */}
      <div className="panel p-4 text-xs text-parchment/60 flex items-center justify-between gap-4">
        <div>
          <strong className="text-parchment">Percussive Arts Society Reference:</strong> All 40 names, stickings, and groupings correspond directly to the official PAS 40 International Drum Rudiments standard.
        </div>
        <a
          href="https://www.pas.org/resources/rudiments"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-gold-400 hover:text-gold-300 shrink-0 font-bold"
        >
          PAS Official Reference <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
