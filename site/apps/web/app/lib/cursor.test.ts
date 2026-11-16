// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { cursorKind, followShare, followStep } from "./cursor";

// The custom cursor's pure parts (phase 6j): what is under the pointer, and how the ring trails it.

describe("cursorKind", () => {
  document.body.innerHTML = `
    <a id="a" href="#x"><span id="in-a">x</span></a>
    <button id="b"><i id="in-b"></i></button>
    <div role="button" id="rb"></div>
    <label id="l">Name <input id="i"></label>
    <textarea id="t"></textarea>
    <input id="cb" type="checkbox">
    <select id="s"><option>a</option></select>
    <a id="card" href="/work/x" data-cursor="view"><span id="in-card">card</span></a>
    <p id="p">text</p>`;
  const k = (id: string) => cursorKind(document.getElementById(id));
  it("links, buttons and labels are 'link'", () => {
    for (const id of ["a", "in-a", "b", "in-b", "rb", "l"]) expect(k(id)).toBe("link");
  });
  it("a project (data-cursor=view) is 'view', also from inside it", () => {
    expect(k("card")).toBe("view");
    expect(k("in-card")).toBe("view");
  });
  it("text fields are 'off' (the system's I-beam shows), even inside a label", () => {
    expect(k("i")).toBe("off");
    expect(k("t")).toBe("off");
  });
  it("other form controls are pressed, not typed in: 'link'", () => {
    expect(k("cb")).toBe("link");
    expect(k("s")).toBe("link");
  });
  it("anything else is plain", () => {
    expect(k("p")).toBe("");
    expect(cursorKind(null)).toBe("");
    expect(cursorKind(window)).toBe("");
  });
});

describe("the trailing ring", () => {
  it("moves 1 - e^(-15 dt) of the way each frame; reduced motion: all the way", () => {
    expect(followShare(1 / 60, false)).toBeCloseTo(1 - Math.exp(-0.25), 6);
    expect(followShare(1 / 60, true)).toBe(1);
    expect(followShare(0, false)).toBe(0);
  });
  it("snaps the last tenth of a pixel so it comes to rest", () => {
    expect(followStep(0, 0, 100, 0, 0.5)).toEqual([50, 0]);
    expect(followStep(99.95, 10, 100, 10, 0.2)).toEqual([100, 10]);
    expect(followStep(0, 0, 100, 100, 1)).toEqual([100, 100]);
  });
});
