// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageLightbox } from "./ImageLightbox.js";

// jsdom has no dialog implementation, and a dialog without the open attribute
// keeps its contents out of the accessibility tree.
const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.open = true;
});
const close = vi.fn(function (this: HTMLDialogElement) {
  this.open = false;
});

beforeEach(() => {
  showModal.mockClear();
  close.mockClear();
  HTMLDialogElement.prototype.showModal = showModal;
  HTMLDialogElement.prototype.close = close;
});

afterEach(cleanup);

describe("ImageLightbox", () => {
  it("opens as a modal showing the image and its caption", () => {
    render(
      <ImageLightbox
        src="/a.png"
        alt="A field"
        caption="Spring"
        onClose={vi.fn()}
      />,
    );

    expect(showModal).toHaveBeenCalled();
    expect(screen.getByRole("img", { name: "A field" })).toBeTruthy();
    expect(screen.getByText("Spring")).toBeTruthy();
    const original = screen.getByRole("link", {
      name: "Open original image (new tab)",
    });
    expect(original.getAttribute("href")).toBe("/a.png");
    expect(original.getAttribute("target")).toBe("_blank");
    expect(original.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("closes from the close button", () => {
    const onClose = vi.fn();
    render(
      <ImageLightbox src="/a.png" alt="A field" caption="" onClose={onClose} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Close image" }));

    expect(onClose).toHaveBeenCalled();
  });
});

it("ignores a queued close from effect cleanup after the dialog reopens", () => {
  const onClose = vi.fn();
  render(
    <ImageLightbox src="/a.png" alt="A field" caption="" onClose={onClose} />,
  );
  const dialog = screen.getByRole("dialog") as HTMLDialogElement;
  fireEvent(dialog, new Event("close"));
  expect(onClose).not.toHaveBeenCalled();
  dialog.open = false;
  fireEvent(dialog, new Event("close"));
  expect(onClose).toHaveBeenCalledOnce();
});
