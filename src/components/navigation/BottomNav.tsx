import { NavLink } from "react-router-dom";
import { Home, ListMusic, BookOpen, Flame, LineChart, Mic } from "lucide-react";

// Mobile bottom navigation with comfortable 44px+ touch targets and safe-area padding.
// Settings and the metronome live in the mobile header, so these six are the practice loop.
const NAV_ITEMS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/learn", label: "Learn", icon: BookOpen },
  { to: "/practice", label: "Practice", icon: ListMusic },
  { to: "/timing-coach", label: "Timing", icon: Mic },
  { to: "/shed", label: "Shed", icon: Flame },
  { to: "/progress", label: "Progress", icon: LineChart },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-6 rounded-[1.75rem] bg-charcoal-900/85 px-1 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.9),inset_0_1px_0_rgb(255_236_210/0.07)] backdrop-blur-xl"
      style={{ marginBottom: "var(--safe-area-bottom)" }}
    >
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          className={({ isActive }) =>
            [
              "relative flex min-h-[60px] flex-col items-center justify-center gap-1 py-2 text-[10.5px] font-semibold transition-colors",
              isActive ? "text-gold-400" : "text-parchment/45 hover:text-parchment/80",
            ].join(" ")
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 h-8 w-12 rounded-full bg-gold-500/15 shadow-[0_0_18px_rgb(232_169_59/0.35)]"
                />
              )}
              <Icon className="relative h-5 w-5" aria-hidden="true" strokeWidth={isActive ? 2.4 : 1.9} />
              <span className="relative">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
