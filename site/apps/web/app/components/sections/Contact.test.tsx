// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stageStore, initialStageState } from "../../lib/store";
import { Contact } from "./Contact";

// The contact form with a stand-in API (fetch) on fake timers: validation, the trap field, the send, the
// tracker through to Sent (cheer, the store's mail state), the mailto fallback and "Send another".

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;
let calls: { url: string; init: RequestInit }[];
let route: (url: string, init: RequestInit) => Promise<Response>;
const reply = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
  stageStore.setState(initialStageState());
  calls = [];
  route = (url) => (url.endsWith("/ticket") ? reply(200, { ticket: "t1" }) : reply(202, { id: "11111111-1111-4111-8111-111111111111", token: "tok-secret" }));
  vi.stubGlobal(
    "fetch",
    vi.fn((u: string, init: RequestInit) => {
      calls.push({ url: u, init });
      return route(u, init);
    }),
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<Contact />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const $ = <T extends Element = HTMLElement>(sel: string) => host.querySelector<T>(sel)!;
const form = () => $<HTMLFormElement>("#contactForm");
function type(name: string, value: string) {
  const el = form().elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  act(() => {
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const submit = () =>
  act(() => {
    form().requestSubmit();
  });
const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it("bad fields: red border, the demo's error lines, focus on the first, and nothing sent", () => {
  type("message", "short");
  submit();
  expect($("#f-name").classList.contains("bad")).toBe(true);
  expect($("#f-email").classList.contains("bad")).toBe(true);
  expect($("#f-message").classList.contains("bad")).toBe(true);
  expect($("#err-name").textContent).toBe("Please tell me your name.");
  // phase 9b item 13: every error line is announced when it appears, not only the focused field's
  for (const k of ["name", "email", "message"]) expect($(`#err-${k}`).getAttribute("role")).toBe("alert");
  expect(document.activeElement).toBe(form().elements.namedItem("name"));
  // focusing the name field is the form's first focusin: only the ticket is asked for
  expect(calls.map((c) => c.url)).toEqual(["http://localhost:5181/api/contact/ticket"]);
  // fixing a field clears its error at once
  type("name", "Ada");
  expect($("#f-name").classList.contains("bad")).toBe(false);
  expect($("#f-message").classList.contains("bad")).toBe(true);
});

it("phase 9c F1: the form posts (never a GET with the fields in the URL), Send is enabled once mounted, and the server HTML has it disabled", async () => {
  expect(form().getAttribute("method")).toBe("post");
  expect(form().getAttribute("action")).toBe("#");
  expect($<HTMLButtonElement>("#contactForm button[type=submit]").disabled).toBe(false);
  expect(form().querySelector("noscript")).not.toBeNull();
  const { renderToString } = await import("react-dom/server");
  const html = renderToString(<Contact />);
  const formTag = /<form\b[^>]*>/.exec(html)?.[0] ?? "";
  expect(formTag).toContain('method="post"');
  expect(formTag).toContain('action="#"');
  expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
  expect(html).toMatch(/<noscript><p class="form-noscript">This form needs JavaScript\. Please <a href="mailto:[^"]+">email me<\/a> instead\.<\/p><\/noscript>/);
  expect(html).not.toContain("style=");
});

it("phase 9c F4: a name with a line break or a bidi override shows the API's unsupported-characters line, and nothing is sent", () => {
  type("name", "Ada\u202Eevil");
  type("email", "ada@example.com");
  type("message", "Hello there, this is a note.");
  submit();
  expect($("#f-name").classList.contains("bad")).toBe(true);
  expect($("#err-name").textContent).toBe("Please remove unsupported characters.");
  expect($("#f-message").classList.contains("bad")).toBe(false);
  expect(calls.some((c) => c.url.endsWith("/api/contact"))).toBe(false);
});

it("the trap field is out of the tab order, hidden from assistive technology and not autofilled", () => {
  const trap = form().elements.namedItem("website_url_confirm") as HTMLInputElement;
  expect(trap.tabIndex).toBe(-1);
  expect(trap.getAttribute("aria-hidden")).toBe("true");
  expect(trap.getAttribute("autocomplete")).toBe("off");
  expect(trap.closest(".trap")?.getAttribute("aria-hidden")).toBe("true");
});

it("sends and plays Received, Sending, Sent; the token stays in memory; Sent cheers once", async () => {
  act(() => {
    (form().elements.namedItem("name") as HTMLInputElement).focus();
  });
  expect(calls.map((c) => c.url)).toEqual(["http://localhost:5181/api/contact/ticket"]);
  type("name", "<b>Ada</b>");
  type("email", "ada@example.com");
  type("message", "Hello there, this is a note.");
  submit();
  expect($("#contactForm button[type=submit]").textContent).toContain("Sending");
  await tick(3200); // held until the ticket is 3 s old, then the 202
  expect($("#formCard").classList.contains("sent")).toBe(true);
  expect($("#tracker").dataset.stage).toBe("received");
  expect(document.activeElement).toBe($("#trackerTitle"));
  expect(stageStore.getState().mail).toMatchObject({ stage: "received", step: 0 });
  const post = calls.find((c) => c.url.endsWith("/api/contact"))!;
  expect(JSON.parse(post.init.body as string)).toMatchObject({ name: "<b>Ada</b>", ticket: "t1", website_url_confirm: "" });

  route = () => reply(200, { stage: "sent" });
  await tick(1000);
  expect($("#tracker").dataset.stage).toBe("sending");
  expect($("#trackerSteps li:nth-child(2)").classList.contains("on")).toBe(true);
  expect($("#tracker").dataset.step).toBe("1"); // the fill and token move by data-step in CSS (no style attribute)
  await tick(700);
  expect($("#tracker").dataset.stage).toBe("sent");
  expect($("#trackerTitle").textContent).toBe("Sent.");
  expect($("#trackerMsg").textContent).toBe("Thank you, <b>Ada</b>. I will reply to ada@example.com.");
  expect($("#trackerMsg").querySelector("b")).toBeNull(); // text, never HTML
  expect($("#tracker").dataset.step).toBe("2");
  expect(host.querySelectorAll("[style]")).toHaveLength(0);
  expect(stageStore.getState().cheerAt).toBe(1);
  expect(stageStore.getState().mail).toMatchObject({ stage: "sent", step: 2 });
  for (const c of calls) expect(c.url).not.toContain("tok-secret");
  const status = calls.find((c) => c.url.includes("/status"))!;
  expect((status.init.headers as Record<string, string>)["X-Status-Token"]).toBe("tok-secret");
  await tick(30_000);
  expect(calls.filter((c) => c.url.includes("/status"))).toHaveLength(1); // polling stopped at Sent

  // Send another: empty form, focus on the name, tracker reset, 3D token gone
  act(() => $("#againBtn").click());
  expect($("#formCard").classList.contains("sent")).toBe(false);
  expect((form().elements.namedItem("name") as HTMLInputElement).value).toBe("");
  expect(document.activeElement).toBe(form().elements.namedItem("name"));
  expect(stageStore.getState().mail).toBeNull();
});

it("a failed send keeps the form filled and offers the filled-in mailto link", async () => {
  route = (url) => (url.endsWith("/ticket") ? reply(200, { ticket: "t1" }) : reply(429, { error: "rate_limited" }));
  type("name", "Ada");
  type("email", "ada@example.com");
  type("message", "Hello there, this is a note.");
  submit();
  await tick(3200);
  const a = $<HTMLAnchorElement>(".form-fail a");
  expect($(".form-fail").textContent).toBe("I couldn't send this right now. Email it to me instead.");
  expect(a.href.startsWith("mailto:")).toBe(true);
  expect(decodeURIComponent(a.href)).toContain("Hello there, this is a note.");
  expect((form().elements.namedItem("message") as HTMLTextAreaElement).value).toBe("Hello there, this is a note.");
  expect($("#formCard").classList.contains("sent")).toBe(false);
});

it("API field errors show on their fields with the API's words", async () => {
  route = (url) => (url.endsWith("/ticket") ? reply(200, { ticket: "t1" }) : reply(400, { errors: { email: "Please enter a valid email." } }));
  type("name", "Ada");
  type("email", "ada@example.com");
  type("message", "Hello there, this is a note.");
  submit();
  await tick(3200);
  expect($("#f-email").classList.contains("bad")).toBe(true);
  expect($("#err-email").textContent).toBe("Please enter a valid email.");
  expect(document.activeElement).toBe(form().elements.namedItem("email"));
});

it("saved: Sending, then the saved line with the mailto link; no cheer", async () => {
  type("name", "Ada");
  type("email", "ada@example.com");
  type("message", "Hello there, this is a note.");
  submit();
  await tick(3200);
  route = () => reply(200, { stage: "saved" });
  await tick(1000);
  // a saved row was claimed first: Sending shows for its 700 ms, then Saved
  expect($("#tracker").dataset.stage).toBe("sending");
  await tick(700);
  expect($("#tracker").dataset.stage).toBe("saved");
  expect($("#trackerSteps li:nth-child(2)").classList.contains("on")).toBe(true);
  expect($("#trackerTitle").textContent).toBe("Your message is saved.");
  expect($("#trackerMsg").textContent).toBe("Your message is saved, but my mailbox is not answering. Please email me directly.");
  expect($<HTMLAnchorElement>("#trackerMsg a").href.startsWith("mailto:")).toBe(true);
  expect(stageStore.getState().cheerAt).toBe(0);
});

it("lost (the first status poll is a 404): the mailto line, and no step is lit", async () => {
  type("name", "Ada");
  type("email", "ada@example.com");
  type("message", "Hello there, this is a note.");
  submit();
  await tick(3200);
  route = () => reply(404, { error: "not_found" });
  await tick(1000);
  expect($("#tracker").dataset.stage).toBe("lost");
  expect($("#trackerTitle").textContent).toBe("I couldn't send this right now.");
  expect($<HTMLAnchorElement>("#trackerMsg a").href.startsWith("mailto:")).toBe(true);
  expect(host.querySelectorAll("#trackerSteps li.on")).toHaveLength(0);
});
