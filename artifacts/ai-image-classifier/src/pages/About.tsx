import { Card, CardContent } from "@/components/ui/card";
import { Github, Mail } from "lucide-react";

export default function About() {
  return (
    <div className="max-w-3xl mx-auto space-y-12">
      <header>
        <p className="text-sm text-primary font-medium mb-2">About</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          A small, honest tool for guessing what's in a picture.
        </h1>
        <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
          AI Image Classifier is a tiny side project — point your camera at an
          object and a neural network running in your browser will take a guess.
          No servers see your photos. No training data is collected. Nothing
          fancy under the hood, just an old-but-reliable model wired to a clean
          interface.
        </p>
      </header>

      <Card>
        <CardContent className="p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-semibold">Why it exists</h2>
          <p className="text-muted-foreground leading-relaxed">
            Most "AI" demos online either send your data to an opaque server
            or ask you to sign up before doing anything useful. I wanted to
            see how far I could get with a model that lives entirely on the
            visitor's computer — fast first guess, no API keys, no waitlists.
          </p>
          <p className="text-muted-foreground leading-relaxed">
            It works surprisingly well for everyday objects (mugs, dogs,
            keyboards, fruit) and is delightfully wrong for abstract things,
            people, and anything outside the ImageNet vocabulary. That gap
            is half the fun.
          </p>
        </CardContent>
      </Card>

      <section>
        <h2 className="text-lg font-semibold mb-4">What you can do here</h2>
        <ul className="space-y-3 text-muted-foreground">
          <li className="flex gap-3">
            <span className="font-mono text-xs text-foreground/60 mt-1 shrink-0">01</span>
            <span>
              <span className="text-foreground font-medium">Snap a photo.</span>{" "}
              Open the camera, frame an object in the middle, and capture.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs text-foreground/60 mt-1 shrink-0">02</span>
            <span>
              <span className="text-foreground font-medium">Record a clip.</span>{" "}
              Same idea, but with a short video — the last frame gets analyzed.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs text-foreground/60 mt-1 shrink-0">03</span>
            <span>
              <span className="text-foreground font-medium">Upload a video.</span>{" "}
              We sample a handful of frames and aggregate the guesses, so a
              single noisy frame can't throw off the result.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs text-foreground/60 mt-1 shrink-0">04</span>
            <span>
              <span className="text-foreground font-medium">Browse history.</span>{" "}
              Saved guesses and thumbnails are kept so you can look back.
            </span>
          </li>
        </ul>
      </section>

      <Card>
        <CardContent className="p-6 sm:p-8 space-y-3">
          <h2 className="text-lg font-semibold">Contact</h2>
          <p className="text-muted-foreground leading-relaxed">
            Found a bug or have a suggestion? I'd love to hear from you.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <a
              href="mailto:hello@classifier.local"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm border bg-card hover:bg-muted transition-colors"
            >
              <Mail className="w-4 h-4" />
              Email
            </a>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm border bg-card hover:bg-muted transition-colors"
            >
              <Github className="w-4 h-4" />
              GitHub
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
