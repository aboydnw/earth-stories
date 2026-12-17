// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { ScientificEvidenceFields } from "./ScientificEvidenceFields";
afterEach(cleanup);
it("preserves zero counts, rejects negative counts, and omits unknown values", () => {
  const onChange = vi.fn();
  render(
    <EarthStoriesProvider>
      <ScientificEvidenceFields onChange={onChange} />
    </EarthStoriesProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Scientific evidence/ }));
  fireEvent.change(screen.getByLabelText("Training sample count"), {
    target: { value: "0" },
  });
  expect(onChange).toHaveBeenLastCalledWith({ trainingCount: 0 });
  fireEvent.change(screen.getByLabelText("Validation sample count"), {
    target: { value: "-1" },
  });
  expect(onChange).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText("Limitations"), {
    target: { value: "No independent validation" },
  });
  expect(onChange).toHaveBeenLastCalledWith({
    limitations: "No independent validation",
  });
});
