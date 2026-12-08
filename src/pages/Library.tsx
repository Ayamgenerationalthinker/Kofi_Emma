import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { ARTICLES, LIBRARY_CATEGORIES, type Article } from "../data/libraryArticles";

export function Library() {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [activeArticle, setActiveArticle] = useState<Article | null>(null);

  const filteredArticles = selectedCategory === "ALL" ? ARTICLES : ARTICLES.filter((a) => a.category === selectedCategory);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="pt-2">
        <h1 className="text-[1.75rem] font-bold leading-tight md:text-4xl">Drummer's library</h1>
        <p className="mt-1 max-w-2xl text-sm text-parchment/60">
          What a teacher tells you beyond the sticking: dynamics, listening to the band, serving the song, and Ghanaian
          highlife and gospel heritage.
        </p>
      </div>

        <div className="space-y-6">
          {/* Category Filter Chips */}
          <div className="flex flex-wrap gap-2">
            {["ALL", ...LIBRARY_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setActiveArticle(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  selectedCategory === cat
                    ? "bg-gold-500 text-charcoal-950"
                    : "border border-charcoal-700 bg-charcoal-800/60 text-parchment/60 hover:text-parchment"
                }`}
              >
                {cat === "ALL" ? "All" : cat}
              </button>
            ))}
          </div>

          {/* Active Article Viewer */}
          {activeArticle ? (
            <div className="rounded-2xl border border-gold-500/40 bg-gradient-to-br from-charcoal-900 to-charcoal-950 p-6 md:p-8 shadow-xl">
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-gold-400 hover:text-gold-300"
              >
                &larr; Back to all guides
              </button>

              <div className="flex items-center gap-2 text-xs text-gold-400">
                <span className="font-semibold">{activeArticle.category}</span>
                <span>&middot;</span>
                <span className="text-parchment/50">{activeArticle.readTime}</span>
              </div>

              <h2 className="mt-2 text-2xl font-black text-parchment md:text-3xl">{activeArticle.title}</h2>
              <p className="mt-2 text-sm text-gold-300/80 italic border-l-2 border-gold-500 pl-3 py-0.5">
                "{activeArticle.summary}"
              </p>

              <div className="mt-6 space-y-4 text-sm leading-relaxed text-parchment/80">
                {activeArticle.content.map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}
              </div>

              <div className="mt-8 border-t border-charcoal-800 pt-4 flex justify-between items-center">
                <span className="text-xs text-parchment/40">Abele Drums Coach</span>
                <button
                  type="button"
                  onClick={() => setActiveArticle(null)}
                  className="rounded-lg bg-charcoal-800 px-4 py-2 text-xs font-semibold text-parchment hover:bg-charcoal-700"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            /* Articles Grid */
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredArticles.map((article) => (
                <button
                  type="button"
                  key={article.id}
                  onClick={() => {
                    setActiveArticle(article);
                    window.scrollTo({ top: 0 });
                  }}
                  className="group panel w-full p-6 text-left shadow-md transition-all hover:border-gold-500/40 hover:bg-charcoal-900"
                >
                  <div className="flex items-center justify-between text-xs text-gold-400">
                    <span className="font-semibold">{article.category}</span>
                    <span className="text-parchment/40">{article.readTime}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-parchment group-hover:text-gold-300 transition-colors">
                    {article.title}
                  </h3>
                  <p className="mt-2 text-xs text-parchment/60 line-clamp-2 leading-relaxed">
                    {article.summary}
                  </p>
                  <div className="mt-4 flex items-center gap-1 text-xs font-bold text-gold-400 group-hover:translate-x-1 transition-transform">
                    <span>Read</span>
                    <ChevronRight className="h-4 w-4" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

    </div>
  );
}
