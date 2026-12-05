import { useLocation, Link } from "react-router-dom";
import { WifiOff, AlertTriangle, ChevronRight, Sparkles } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import { getCurriculumState } from "../../services/curriculumService";
import { useLocalDbVersion } from "../../hooks/useLocalDb";

function getBreadcrumb(pathname: string): { section?: string; current: string } {
  if (pathname === "/") return { current: "Home" };
  if (pathname === "/learn") return { current: "Learn" };
  if (pathname.startsWith("/curriculum/")) return { section: "Learn", current: "Exercise Studio" };
  if (pathname === "/curriculum") return { section: "Learn", current: "11-Stage Curriculum" };
  if (pathname.startsWith("/rudiments/")) return { section: "Learn", current: "Rudiment Studio" };
  if (pathname === "/rudiments") return { section: "Learn", current: "40 PAS Rudiments" };
  if (pathname === "/practice") return { current: "Daily Practice Shed" };
  if (pathname === "/timing-coach") return { current: "Timing Coach" };
  if (pathname === "/videos") return { section: "Learn", current: "Video Study" };
  if (pathname === "/library") return { section: "Learn", current: "Knowledge Base" };
  if (pathname === "/metronome") return { section: "Tools", current: "Web Audio Metronome" };
  if (pathname === "/calendar") return { section: "Tools", current: "Calendar & Reminders" };
  if (pathname === "/progress") return { current: "Progress & Mastery" };
  if (pathname === "/settings") return { current: "Settings" };
  if (pathname === "/achievements") return { section: "Progress", current: "Achievements" };

  return { current: "Abele Drums Coach" };
}

interface DesktopTopBarProps {
  isOnline: boolean;
}

export function DesktopTopBar({ isOnline }: DesktopTopBarProps) {
  useLocalDbVersion();
  const location = useLocation();
  const { storageAvailable } = useAppContext();
  const state = getCurriculumState();
  const { section, current } = getBreadcrumb(location.pathname);

  return (
    <header className="sticky top-0 z-20 hidden bg-charcoal-950/50 backdrop-blur-xl lg:block">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-8">
        {/* Left: Breadcrumbs */}
        <div className="flex items-center gap-2 text-sm font-medium">
          {section && (
            <>
              <span className="text-parchment/40">{section}</span>
              <ChevronRight className="h-4 w-4 text-parchment/20" />
            </>
          )}
          <span className="font-bold text-parchment">{current}</span>
        </div>

        {/* Right: Status Indicators & Quick Actions */}
        <div className="flex items-center gap-3">
          {!isOnline && (
            <span className="flex items-center gap-1.5 rounded-full border border-info/40 bg-info/10 px-3 py-1 text-xs font-semibold text-info">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Offline Ready</span>
            </span>
          )}

          {!storageAvailable && (
            <span className="flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-xs font-semibold text-warning">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Storage Blocked</span>
            </span>
          )}

          {/* Level Badge */}
          <Link
            to="/curriculum"
            className="flex items-center gap-1.5 rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-bold text-gold-300 transition-colors hover:border-gold-500/50 hover:bg-gold-500/20"
          >
            <Sparkles className="h-3.5 w-3.5 text-gold-400" />
            <span>Level {state.currentPhaseNumber}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
