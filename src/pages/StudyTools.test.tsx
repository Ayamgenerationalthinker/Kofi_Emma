import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Library } from "./Library";
import { TimingCoach } from "./TimingCoach";
import { VideoStudy } from "./VideoStudy";
import { AppProvider } from "../context/AppContext";

describe("Study and feedback tools", () => {
  it("renders Drummer's Library with educational articles", () => {
    render(
      <MemoryRouter>
        <AppProvider>
          <Library />
        </AppProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Drummer's Library/i)).toBeInTheDocument();
    expect(screen.getByText(/Less is More/i)).toBeInTheDocument();
    expect(screen.getByText(/Ghanaian Gospel Drumming Tradition/i)).toBeInTheDocument();
  });

  it("renders the Timing Coach setup, calibration prompt and honest scope note", () => {
    render(
      <MemoryRouter>
        <AppProvider>
          <TimingCoach />
        </AppProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: /Timing Coach/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start take/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Calibrate now/i })).toBeInTheDocument();
    expect(screen.getByText(/doesn't tell kick, snare and hi-hat apart/i)).toBeInTheDocument();
  });

  it("renders the Kofi Emma video study with progress", () => {
    render(
      <MemoryRouter>
        <AppProvider>
          <VideoStudy />
        </AppProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole("heading", { name: "Video study" })).toBeInTheDocument();
    expect(screen.getByText(/0 of 12 studied/)).toBeInTheDocument();
  });
});
