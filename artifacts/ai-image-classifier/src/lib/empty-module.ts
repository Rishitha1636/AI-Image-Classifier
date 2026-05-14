// Empty stub used by Vite to satisfy unused static imports in
// @tensorflow-models/pose-detection. The pose-detection ESM bundle
// statically imports `Pose` from `@mediapipe/pose` and `webgpu_util` /
// `WebGPUBackend` from `@tensorflow/tfjs-backend-webgpu`, but we only use
// MoveNet so those code paths are never reached at runtime. We export
// stub values so the bundler is satisfied without pulling in tens of MB
// of unused dependencies.

class StubPose {
  constructor() {
    throw new Error("MediaPipe Pose is not available in this build.");
  }
}

const stubBackend = {};

export const Pose = StubPose;
export const Hands = StubPose;
export const webgpu_util = stubBackend;
export const WebGPUBackend = StubPose;

export default {};
