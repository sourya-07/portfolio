import { stageStore, type StageStore } from "./store";

// The cheer hook (brief 6e, for phase 8): after a message is sent, the avatar cheers and the drifting
// contact tokens wobble fast for 4 s (the demo's stage.cheer(), design/demo/src/app.js line 183).
// The page never waits for the 3D stage: this only writes a timestamp to the store, and the mounted
// stage (three/mount.client.ts) plays it. With no stage (Still tier, an error, not loaded yet) nothing
// visible happens. Under reduced motion the cheer pose is held as a still frame for 4 s (no motion).
// Off screen: the scene's clock pauses while nothing 3D is drawn, so a cheer asked for then plays on return.
// cheerAt is a request counter, not a clock reading: two calls in the same timer tick still count twice.
export function cheer(store: StageStore = stageStore): void {
  store.setState({ cheerAt: store.getState().cheerAt + 1 });
}
