import { describe, it, expect } from "vitest";
import {
  reserveWorkflowCall,
  reserveStructuralRepair,
  reserveVisualRevision,
} from "./workflow-budget.js";
const base = {
  startedAt: 1000,
  calls: 0,
  structuralRepairs: 0,
  visualRevisions: {},
};
describe("bounded artwork work", () => {
  it("never reserves request 37 or a request after the deadline", () => {
    const b = { ...base, calls: 36 };
    expect(() => reserveWorkflowCall(b, 2000)).toThrow(/request budget/i);
    expect(() => reserveWorkflowCall(base, 901001)).toThrow(/time budget/i);
    expect(b.calls).toBe(36);
    expect(reserveWorkflowCall(base, 2000).calls).toBe(1);
  });
  it("limits structural repair and isolates visual revisions", () => {
    expect(() =>
      reserveStructuralRepair({ ...base, structuralRepairs: 2 }),
    ).toThrow(/structural/i);
    let b = reserveVisualRevision(base, "one");
    expect(() => reserveVisualRevision(b, "one")).toThrow(/revision/i);
    for (const id of ["two", "three", "four"]) b = reserveVisualRevision(b, id);
    expect(() => reserveVisualRevision(b, "five")).toThrow(/revision/i);
    expect(base.visualRevisions).toEqual({});
  });
});
