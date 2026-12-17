// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { EarthStoriesProvider } from "@earth-stories/ui";
import { sourcePresentationSchema } from "@earth-stories/story-schema";
import { CategoryFields } from "./CategoryFields";
afterEach(cleanup);
it("updates draft rows after resetting shared defaults without resurrecting old labels", () => {
  const original = sourcePresentationSchema.parse({
    categoryColors: { "1": "#ff8000" },
    categoryLabels: { "1": "Shared" },
  });
  function Example() {
    const [value, setValue] = useState(original);
    return (
      <EarthStoriesProvider>
        <CategoryFields
          raster
          value={value}
          onChange={(patch) => setValue({ ...value, ...patch })}
        />
        <button type="button" onClick={() => setValue(original)}>
          Reset
        </button>
        <output>{JSON.stringify(value.categoryLabels)}</output>
      </EarthStoriesProvider>
    );
  }
  render(<Example />);
  fireEvent.change(screen.getByLabelText("Category label 1"), {
    target: { value: "Local" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect(
    (screen.getByLabelText("Category label 1") as HTMLInputElement).value,
  ).toBe("Shared");
  fireEvent.change(screen.getByLabelText("Category color 1"), {
    target: { value: "#0000ff" },
  });
  expect(screen.getByRole("status").textContent).toBe('{"1":"Shared"}');
});
