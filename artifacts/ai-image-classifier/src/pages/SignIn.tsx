import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Loader2,
  Sparkles,
  Cpu,
  Eye,
  ShieldCheck,
  Zap,
  Camera,
  GraduationCap,
  Lightbulb,
  Accessibility,
  Boxes,
  Layers,
} from "lucide-react";

type Tab = "signin" | "register";

const MODEL_FACTS = [
  { label: "Architecture", value: "MobileNet v2" },
  { label: "Parameters", value: "~3.5 M" },
  { label: "Input size", value: "224 × 224 px" },
  { label: "Categories", value: "1,000 ImageNet classes" },
  { label: "Top-1 accuracy", value: "~71%" },
  { label: "Top-5 accuracy", value: "~90%" },
  { label: "Runtime", value: "TensorFlow.js (WebGL → CPU)" },
  { label: "Model size", value: "~14 MB (cached after first load)" },
];

const USE_CASES = [
  {
    icon: GraduationCap,
    title: "Learning aid",
    body: "Curious how computer vision actually feels? Snap things around you and watch the model's confidence rise and fall in real time.",
  },
  {
    icon: Lightbulb,
    title: "Quick object lookup",
    body: "Forgot the name of a tool, instrument, or kitchen gadget? The classifier often nails it from a single snapshot.",
  },
  {
    icon: Accessibility,
    title: "Visual descriptions",
    body: "A simple aid for describing what's in front of the camera — useful for kids, language learners, or low-vision contexts.",
  },
  {
    icon: Boxes,
    title: "Inventory hints",
    body: "Point the camera at a shelf or drawer and get rough labels for what's there. Not perfect, but a good first pass.",
  },
  {
    icon: Camera,
    title: "Photo triage",
    body: "Upload a video and get a summary of the dominant objects across frames — handy for sorting through old clips.",
  },
  {
    icon: Layers,
    title: "Prototyping",
    body: "Use it as a sandbox before integrating real-time vision into your own project. The same model runs anywhere TF.js does.",
  },
];

export default function SignIn() {
  const { user, isReady, signIn, register } = useAuth();
  const [, navigate] = useLocation();
  const [tab, setTab] = useState<Tab>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isReady && user) navigate("/");
  }, [isReady, user, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (tab === "signin") {
        await signIn(email, password);
      } else {
        await register(name, email, password);
      }
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,420px)] gap-10 lg:gap-12 items-start">
        <section className="space-y-6 order-2 lg:order-1">
          <div>
            <p className="text-sm text-primary font-medium mb-2">
              About the model
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
              MobileNet v2 — a small vision model that runs in your browser.
            </h1>
            <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
              The classifier behind this app is{" "}
              <span className="text-foreground font-medium">MobileNet v2</span>,
              a convolutional neural network published by Google in 2018. It was
              designed to be small enough to ship to mobile devices and fast
              enough to give answers in milliseconds.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: Cpu, label: "Lightweight", body: "~14 MB on disk" },
              { icon: Zap, label: "Fast", body: "Real-time on most laptops" },
              { icon: Eye, label: "1,000 classes", body: "Trained on ImageNet" },
              { icon: ShieldCheck, label: "Private", body: "Stays on your device" },
            ].map(({ icon: Icon, label, body }) => (
              <Card key={label}>
                <CardContent className="p-4 space-y-2">
                  <div className="inline-flex w-8 h-8 rounded-md bg-muted items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-xs text-muted-foreground">{body}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardContent className="p-5 sm:p-6">
              <h2 className="text-base font-semibold mb-4">
                Specs at a glance
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                {MODEL_FACTS.map((f) => (
                  <div
                    key={f.label}
                    className="flex justify-between gap-4 border-b border-dashed border-border pb-2 last:border-0"
                  >
                    <dt className="text-muted-foreground">{f.label}</dt>
                    <dd className="font-mono text-xs text-right">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>

          <div>
            <h2 className="text-xl font-semibold tracking-tight mb-4">
              What you can use it for
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {USE_CASES.map(({ icon: Icon, title, body }) => (
                <Card key={title}>
                  <CardContent className="p-5 space-y-2">
                    <div className="inline-flex w-8 h-8 rounded-md bg-primary/10 text-primary items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="font-medium text-sm">{title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {body}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground leading-relaxed">
            <p>
              <span className="text-foreground font-medium">A note on
              limits.</span>{" "}
              MobileNet only knows the 1,000 categories from ImageNet. It will
              cheerfully misidentify anything outside that set, and it isn't
              meant for face recognition, medical imaging, or any decision that
              actually matters. Treat its guesses as a fun first impression,
              not as ground truth.
            </p>
          </div>
        </section>

        <aside className="lg:sticky lg:top-8 order-1 lg:order-2">
          <div className="text-center mb-6">
            <div className="inline-flex w-12 h-12 rounded-xl bg-primary text-primary-foreground items-center justify-center mb-4">
              <Sparkles className="w-6 h-6" strokeWidth={2} />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight">
              {tab === "signin" ? "Welcome back" : "Create your account"}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {tab === "signin"
                ? "Sign in to start classifying."
                : "An account is required to use the model."}
            </p>
          </div>

          <Card>
            <CardContent className="p-6">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-muted mb-6 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setTab("signin");
                    setError(null);
                  }}
                  className={`py-1.5 rounded transition-colors ${
                    tab === "signin"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("register");
                    setError(null);
                  }}
                  className={`py-1.5 rounded transition-colors ${
                    tab === "register"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Create account
                </button>
              </div>

              <form onSubmit={onSubmit} className="space-y-4">
                {tab === "register" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Name</Label>
                    <Input
                      id="name"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jamie Rivera"
                      required
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete={tab === "signin" ? "email" : "username"}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete={
                      tab === "signin" ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      tab === "signin" ? "••••••••" : "At least 6 characters"
                    }
                    required
                    minLength={tab === "register" ? 6 : undefined}
                  />
                </div>

                {error && (
                  <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                    {error}
                  </p>
                )}

                <Button type="submit" disabled={busy} className="w-full">
                  {busy ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {tab === "signin"
                        ? "Signing in..."
                        : "Creating account..."}
                    </>
                  ) : tab === "signin" ? (
                    "Sign in"
                  ) : (
                    "Create account"
                  )}
                </Button>
              </form>

              <p className="mt-6 text-xs text-center text-muted-foreground leading-relaxed">
                Heads up — accounts here are stored in your browser's local
                storage. Clearing your site data will sign you out everywhere.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
