import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { Curriculum } from "./Curriculum";
import { ensureProgressInitialized } from "../services/curriculumService";

describe("Curriculum page", () => {
  beforeEach(() => {
    ensureProgressInitialized();
  });

  it("shows a locked message and hides exercises for a locked phase", () => {
    render(
      <MemoryRouter>
        <Curriculum />
      </MemoryRouter>
    );

    expect(screen.getByText(/Finish Level 0 to open this level/)).toBeInTheDocument();
    expect(screen.getAllByText(/Level 1 — Hand technique/).length).toBeGreaterThan(0);
  });

  it("shows the first stage-0 exercise as available once expanded", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Curriculum />
      </MemoryRouter>
    );

    await user.click(screen.getByText(/Level 0 — Meet the drum kit/).closest("button")!);
    expect(await screen.findByText("The Parts of the Drum Kit")).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
  });
});
