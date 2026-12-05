import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { RudimentDetail } from "./RudimentDetail";
import { TimingCoach } from "./TimingCoach";
import { AppProvider } from "../context/AppContext";
import { createUser } from "../services/profileService";
import { getMethodProgress } from "../services/rudimentMethodService";
import { installWebAudioMock, uninstallWebAudioMock } from "../test/webAudioMock";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppProvider>
        <Routes>
          <Route path="/rudiments/:rudimentId" element={<RudimentDetail />} />
          <Route path="/timing-coach" element={<TimingCoach />} />
        </Routes>
      </AppProvider>
    </MemoryRouter>
  );
}

describe("Rudiment method on the rudiment page", () => {
  beforeEach(() => {
    installWebAudioMock();
    createUser({ name: "Prince", experienceLevel: "BEGINNER", timezone: "Africa/Accra", morningOn: false, eveningOn: false, morningTime: "07:00", eveningTime: "19:00" });
  });
  afterEach(() => uninstallWebAudioMock());

  it("shows the seven-step method for the paradiddle, starting at step 1", () => {
    renderAt("/rudiments/pas-16");
    expect(screen.getByRole("heading", { name: "The method" })).toBeInTheDocument();
    for (const title of ["Learn it", "Accents and dynamics", "Inversions", "New rhythms", "Around the kit", "Grooves", "Fills"]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    }
    expect(screen.getByText("0/7")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Play Right hand lead" })).toBeInTheDocument();
  });

  it("marking a step learned saves progress and opens the next step", async () => {
    const user = userEvent.setup();
    renderAt("/rudiments/pas-16");
    await user.click(screen.getByRole("button", { name: /I can play this step cleanly/i }));
    expect(getMethodProgress("pas-16")).toMatchObject({ learned: 1, nextStepId: "accents" });
    expect(screen.getByText("1/7")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: 'Play Accent on the "e"' })).toBeInTheDocument();
  });

  it("plays an exercise and switches the button to Stop", async () => {
    const user = userEvent.setup();
    renderAt("/rudiments/pas-16");
    await user.click(screen.getByRole("button", { name: "Play Right hand lead" }));
    expect(await screen.findByRole("button", { name: "Stop Right hand lead" })).toBeInTheDocument();
  });

  it("links a single-surface exercise to the Timing Coach with its tempo and subdivision", async () => {
    const user = userEvent.setup();
    renderAt("/rudiments/pas-16");
    const card = screen.getByRole("button", { name: "Play Right hand lead" }).closest("article")!;
    await user.click(within(card).getByRole("link", { name: /check your timing/i }));
    expect(await screen.findByRole("heading", { name: "Timing Coach" })).toBeInTheDocument();
    expect(screen.getByText("60")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /16ths/ })).toHaveAttribute("aria-pressed", "true");
  });
});
