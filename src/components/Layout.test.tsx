import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { Layout } from "./Layout";
import { AppProvider } from "../context/AppContext";
import { ImmersiveProvider } from "../context/ImmersiveContext";
import { createUser } from "../services/profileService";

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <AppProvider>
        <ImmersiveProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<div>Home content</div>} />
              <Route path="/settings" element={<div>Settings content</div>} />
              <Route path="/metronome" element={<div>Metronome content</div>} />
              <Route path="/timing-coach" element={<div>Timing content</div>} />
            </Route>
          </Routes>
        </ImmersiveProvider>
      </AppProvider>
    </MemoryRouter>
  );
}

function seedUser() {
  createUser({
      name: "Test Drummer",
      experienceLevel: "INTERMEDIATE",
      timezone: "Africa/Accra",
      morningOn: true,
      eveningOn: true,
      morningTime: "07:00",
      eveningTime: "19:00",
  });
}

describe("Layout — key screens are reachable on mobile", () => {
  it("has a Settings link in the mobile header (not only the desktop sidebar)", async () => {
    seedUser();
    const user = userEvent.setup();
    renderLayout();

    // Links to /settings exist in the desktop sidebar (hidden below lg) and
    // the mobile header; the last one is what mobile users can see and tap.
    const settingsLinks = screen.getAllByRole("link", { name: /settings/i });
    expect(settingsLinks.length).toBeGreaterThanOrEqual(1);

    await user.click(settingsLinks[settingsLinks.length - 1]);
    expect(await screen.findByText("Settings content")).toBeInTheDocument();
  });

  it("reaches the metronome from the header and the Timing Coach from the bottom nav", async () => {
    seedUser();
    const user = userEvent.setup();
    renderLayout();

    const metronomeLinks = screen.getAllByRole("link", { name: /metronome/i });
    await user.click(metronomeLinks[metronomeLinks.length - 1]);
    expect(await screen.findByText("Metronome content")).toBeInTheDocument();

    const timingLinks = screen.getAllByRole("link", { name: /^timing$/i });
    await user.click(timingLinks[0]);
    expect(await screen.findByText("Timing content")).toBeInTheDocument();
  });
});
