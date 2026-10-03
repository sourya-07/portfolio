import { useEffect, useLayoutEffect } from "react";

/** useLayoutEffect in the browser, useEffect on the server (layout effects never run there; this keeps React quiet). */
export const useClientLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;
