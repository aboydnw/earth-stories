// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, it, expect } from "vitest";
import { ScenePlaybackProvider, useScenePlayback } from "./ScenePlayback.js";
afterEach(cleanup);
function Probe({ id }: { id: string }) {
  return <output>{String(useScenePlayback({ kind: "chapter", id }))}</output>;
}
it("overrides only the bound placement and leaves ordinary readers uncontrolled", () => {
  const { rerender } = render(<Probe id="opening" />);
  expect(screen.getByRole("status").textContent).toBe("undefined");
  rerender(
    <ScenePlaybackProvider
      value={{ target: { kind: "chapter", id: "opening" }, progress: 0.25 }}
    >
      <Probe id="opening" />
    </ScenePlaybackProvider>,
  );
  expect(screen.getByRole("status").textContent).toBe("0.25");
  rerender(
    <ScenePlaybackProvider
      value={{ target: { kind: "chapter", id: "other" }, progress: 0.25 }}
    >
      <Probe id="opening" />
    </ScenePlaybackProvider>,
  );
  expect(screen.getByRole("status").textContent).toBe("undefined");
});
