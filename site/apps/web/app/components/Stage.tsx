import { Component, useEffect, type ReactNode } from "react";
import { showStillPictures } from "../lib/stillPictures";

// Mounts the 3D stage after hydration. Rendered only by the home route. All three.js code lives in
// app/three/*.client.ts and is loaded with a dynamic import inside an effect, so the prerendered
// HTML has no canvas and pages other than "/" download no 3D code. Leaving "/" unmounts (fades and
// disposes) the stage. Any failure drops to the Still tier and adds `body.no3d`.

function dropToStill(err: unknown) {
  console.warn("3D is not available here, showing the page without it.", err);
  document.body.classList.add("no3d");
  document.documentElement.classList.remove("scene");
  document.getElementById("gl")?.remove();
  showStillPictures(); // phase 9b: the 3D code never arrived, so the Still tier's pictures stand in
}

function StageMount() {
  useEffect(() => {
    let cancelled = false;
    let unmount: (() => void) | undefined;
    import("../three/mount.client")
      .then((m) => {
        if (!cancelled) unmount = m.mount();
      })
      .catch((err: unknown) => {
        if (!cancelled) dropToStill(err);
      });
    return () => {
      cancelled = true;
      unmount?.();
    };
  }, []);
  return null;
}

class StageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(err: unknown) {
    dropToStill(err);
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Stage() {
  return (
    <StageBoundary>
      <StageMount />
    </StageBoundary>
  );
}
