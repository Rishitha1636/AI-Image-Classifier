import { Card, CardContent } from "@/components/ui/card";
import { Cpu, Eye, Database, Lock } from "lucide-react";

const FEATURES = [
  {
    icon: Cpu,
    title: "MobileNet v2",
    body: "A small convolutional neural network designed to run on phones — about 14 MB on disk and a few hundred million arithmetic operations per inference. Small enough to download in seconds, accurate enough to be useful.",
  },
  {
    icon: Eye,
    title: "Trained on ImageNet",
    body: "The model knows about 1,000 categories from the ImageNet dataset: animals, instruments, vehicles, foods, household objects. Anything outside those 1,000 classes will get squeezed into the closest match.",
  },
  {
    icon: Database,
    title: "Runs in TensorFlow.js",
    body: "Inference happens in your browser via TensorFlow.js. With WebGL it's near-instant; without it (older browsers, locked-down sandboxes) it falls back to the CPU and takes a couple of seconds.",
  },
  {
    icon: Lock,
    title: "Nothing leaves your device",
    body: "The image is never uploaded for inference. The only thing that gets stored on the server is the snapshot you choose to keep in your history — and even that is opt-out by clearing the history.",
  },
];

export default function HowItWorks() {
  return (
    <div className="max-w-3xl mx-auto space-y-12">
      <header>
        <p className="text-sm text-primary font-medium mb-2">How it works</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          A small neural network, running entirely in your browser.
        </h1>
        <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
          Here's the short version of what happens between pressing the shutter
          and seeing a guess on screen.
        </p>
      </header>

      <ol className="space-y-6">
        {[
          {
            step: "1",
            title: "Capture a centered square",
            body: "Your camera streams a non-square video feed. We crop the middle to a square because that's what the model was trained on. Cropping (instead of squashing) preserves shapes and improves accuracy.",
          },
          {
            step: "2",
            title: "Resize and normalize",
            body: "The square gets scaled to 224×224 pixels and pixel values are normalized to the range the model expects. This is the only preprocessing — no clever tricks.",
          },
          {
            step: "3",
            title: "One forward pass through the network",
            body: "About 300 million multiply-and-add operations later, the model produces a probability for each of its 1,000 known categories. We keep the top three.",
          },
          {
            step: "4",
            title: "Show the friendliest synonym",
            body: "ImageNet labels are usually a comma-separated list of synonyms (e.g. 'polecat, fitch, foulmart'). We display just the first, which is normally the most common name.",
          },
          {
            step: "5",
            title: "For videos, sample and tally",
            body: "Uploaded videos are sampled at a few evenly-spaced points. The top-three categories from each frame are added to a running tally, and the highest cumulative score wins. This is much more robust than just picking the single best frame.",
          },
        ].map((s) => (
          <li key={s.step} className="flex gap-4">
            <div className="shrink-0 w-9 h-9 rounded-full bg-muted text-foreground font-mono text-sm flex items-center justify-center">
              {s.step}
            </div>
            <div className="pt-1.5">
              <h3 className="font-medium mb-1">{s.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <section>
        <h2 className="text-xl font-semibold tracking-tight mb-4">
          Under the hood
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <Card key={title}>
              <CardContent className="p-5 space-y-3">
                <div className="inline-flex w-9 h-9 rounded-md bg-muted items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="font-medium">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {body}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <Card>
        <CardContent className="p-6 sm:p-8 space-y-3">
          <h2 className="text-lg font-semibold">What it gets wrong</h2>
          <p className="text-muted-foreground leading-relaxed">
            MobileNet was trained in 2018 on photos that mostly showed a single
            object dead-center. So:
          </p>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex gap-2">
              <span className="text-foreground/60">—</span>
              <span>
                It struggles with cluttered scenes. Frame your subject clearly.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-foreground/60">—</span>
              <span>
                It only knows the 1,000 ImageNet classes. Modern things (smart
                speakers, AirPods) often get matched to the closest old category.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="text-foreground/60">—</span>
              <span>
                It is not a face recognizer. People will usually be guessed as
                clothing or as the closest matching role (e.g. "ballplayer").
              </span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
