import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Classifier } from "@/components/Classifier";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, ExternalLink, Lock, ArrowRight, Camera, Video, Upload, ShieldCheck } from "lucide-react";

function inIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function SignInGate() {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          AI Image Classifier
        </h1>
        <p className="mt-1 text-sm text-muted-foreground max-w-xl">
          A neural network that guesses what's in a picture — runs entirely in
          your browser.
        </p>
      </header>

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start gap-5">
            <div className="inline-flex w-12 h-12 rounded-xl bg-primary text-primary-foreground items-center justify-center shrink-0">
              <Lock className="w-5 h-5" strokeWidth={2} />
            </div>
            <div className="flex-1 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight">
                Sign in to use the classifier
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                The model and your guess history are tied to your account. Make
                a free account in about ten seconds — no email confirmation, no
                credit card, nothing leaves your browser.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/sign-in"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
                >
                  Sign in or create account
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/how-it-works"
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  Learn how the model works →
                </Link>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Camera, title: "Snap a photo", body: "Frame an object and capture." },
          { icon: Video, title: "Record a clip", body: "Short videos analyzed in-browser." },
          { icon: Upload, title: "Upload a video", body: "We sample frames and tally guesses." },
          { icon: ShieldCheck, title: "Stays on device", body: "Inference never hits a server." },
        ].map(({ icon: Icon, title, body }) => (
          <Card key={title}>
            <CardContent className="p-5 space-y-3">
              <div className="inline-flex w-9 h-9 rounded-md bg-muted items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              <h3 className="font-medium">{title}</h3>
              <p className="text-sm text-muted-foreground">{body}</p>
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}

export default function Home() {
  const { user, isReady } = useAuth();
  const [embedded, setEmbedded] = useState(false);

  useEffect(() => {
    setEmbedded(inIframe());
  }, []);

  if (!isReady) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (!user) {
    return <SignInGate />;
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          AI Image Classifier
        </h1>
        <p className="mt-1 text-sm text-muted-foreground max-w-xl">
          Welcome back, {user.name.split(" ")[0]}. Point your camera at
          something — or upload a video — and I'll take a guess.
        </p>
      </header>

      {embedded && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          <AlertCircle
            className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0"
            strokeWidth={2}
          />
          <div className="space-y-1.5">
            <p className="text-foreground">
              Embedded previews block camera access for security. Open the app
              in a new tab to use the camera.
            </p>
            <a
              href={window.location.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 hover:underline font-medium"
            >
              Open in a new tab
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      <Classifier />
    </div>
  );
}
