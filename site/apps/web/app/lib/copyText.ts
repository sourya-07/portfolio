// Copies text for the email pill (phase 6g; the demo's copyText()). The Clipboard API first (secure pages only),
// then the older selection copy; false when neither works or the browser refuses, so the caller opens the
// mail link instead. The browser's pieces are passed in, so the rule is tested without a browser.

export interface CopyDeps {
  clipboard?: { writeText(text: string): Promise<void> } | undefined;
  secure: boolean;
  /** The older way: put the text in a hidden field, select it and run the copy command. True on success. */
  legacy?: ((text: string) => boolean) | undefined;
}

export async function copyText(text: string, deps: CopyDeps): Promise<boolean> {
  if (deps.clipboard && deps.secure) {
    try {
      await deps.clipboard.writeText(text);
      return true;
    } catch {
      // refused (no permission, not focused): try the older way
    }
  }
  try {
    return deps.legacy ? deps.legacy(text) : false;
  } catch {
    return false;
  }
}

/** The browser's pieces (client only). `refocus` gets focus back after the hidden field took it. */
export function browserCopyDeps(refocus: () => void): CopyDeps {
  return {
    clipboard: navigator.clipboard,
    secure: window.isSecureContext,
    legacy(text) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.className = "copy-field";
      document.body.appendChild(ta);
      try {
        ta.select();
        // the deprecated copy command is the only copy older browsers have
        return document.execCommand("copy");
      } finally {
        // also when the command throws: no field left behind, focus back on the pill
        ta.remove();
        refocus();
      }
    },
  };
}
