import { expect, it } from "vitest";
import {
  reviewRequestAllowed,
  reviewContentSecurityPolicy,
} from "./artwork-review-renderer.js";
const paths = new Set(["/review.html", "/assets/review.js", "/images/art.png"]);
it.each([
  "https://evil.example/preview.png",
  "http://127.0.0.1:4317/api/projects",
  "file:///tmp/private",
  "https://earth-review.invalid/api/projects",
  "https://earth-review.invalid/assets/../private",
  "https://earth-review.invalid/images/art.png?secret=1",
  "https://user:password@earth-review.invalid/review.html",
  "wss://earth-review.invalid/assets/review.js",
])("denies requests outside the exact trusted allowlist: %s", (url) => {
  expect(reviewRequestAllowed(url, "GET", "Image", paths)).toBe(false);
});
it("only permits trusted asset reads and forbids arbitrary navigation, APIs and worker/network authority", () => {
  expect(
    reviewRequestAllowed(
      "https://earth-review.invalid/review.html",
      "GET",
      "Document",
      paths,
    ),
  ).toBe(true);
  expect(
    reviewRequestAllowed(
      "https://earth-review.invalid/assets/review.js",
      "GET",
      "Script",
      paths,
    ),
  ).toBe(true);
  expect(
    reviewRequestAllowed(
      "https://earth-review.invalid/assets/review.js",
      "GET",
      "Document",
      paths,
    ),
  ).toBe(false);
  expect(
    reviewRequestAllowed(
      "https://earth-review.invalid/assets/review.js",
      "POST",
      "Script",
      paths,
    ),
  ).toBe(false);
  expect(
    reviewRequestAllowed(
      "https://earth-review.invalid/assets/review.js",
      "GET",
      "XHR",
      paths,
    ),
  ).toBe(false);
  for (const policy of [
    "connect-src 'none'",
    "worker-src 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    "form-action 'none'",
  ])
    expect(reviewContentSecurityPolicy).toContain(policy);
});
