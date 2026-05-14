import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Github, MessageSquare, MapPin, CheckCircle2 } from "lucide-react";

const CONTACT_KEY = "classifier-contact-messages";

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  createdAt: number;
}

export default function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("Feedback");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const entry: ContactMessage = {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: email.trim(),
      topic,
      message: message.trim(),
      createdAt: Date.now(),
    };
    try {
      const raw = localStorage.getItem(CONTACT_KEY);
      const list: ContactMessage[] = raw ? JSON.parse(raw) : [];
      list.push(entry);
      localStorage.setItem(CONTACT_KEY, JSON.stringify(list));
    } catch {
      // ignore storage errors
    }
    setSent(true);
    setName("");
    setEmail("");
    setMessage("");
  }

  return (
    <div className="max-w-3xl mx-auto space-y-12">
      <header>
        <p className="text-sm text-primary font-medium mb-2">Contact</p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          Say hi, file a bug, or suggest a feature.
        </h1>
        <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
          I read every message. Honest feedback — even the harsh kind — is the
          fastest way to make this thing better.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 space-y-2">
            <div className="inline-flex w-9 h-9 rounded-md bg-muted items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <h3 className="font-medium">Email</h3>
            <a
              href="mailto:hello@classifier.local"
              className="text-sm text-primary hover:underline break-all"
            >
              hello@classifier.local
            </a>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 space-y-2">
            <div className="inline-flex w-9 h-9 rounded-md bg-muted items-center justify-center">
              <Github className="w-4 h-4" />
            </div>
            <h3 className="font-medium">GitHub</h3>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="text-sm text-primary hover:underline"
            >
              File an issue
            </a>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 space-y-2">
            <div className="inline-flex w-9 h-9 rounded-md bg-muted items-center justify-center">
              <MapPin className="w-4 h-4" />
            </div>
            <h3 className="font-medium">Where</h3>
            <p className="text-sm text-muted-foreground">
              Built remotely — replies from CET hours.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-1">
            <MessageSquare className="w-4 h-4 text-primary" />
            <h2 className="text-lg font-semibold">Send a message</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-6">
            Drop a note below and I'll get back to you. Messages stay in your
            browser — there's no server collecting them.
          </p>

          {sent ? (
            <div className="flex items-start gap-3 rounded-md border border-primary/20 bg-primary/5 p-4">
              <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 shrink-0" />
              <div className="space-y-1">
                <p className="font-medium">Thanks — your message is saved.</p>
                <p className="text-sm text-muted-foreground">
                  In a real deployment this would be emailed to me. For now it
                  lives in your browser as a draft.
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="text-sm text-primary hover:underline mt-2"
                >
                  Send another
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="c-name">Your name</Label>
                  <Input
                    id="c-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jamie Rivera"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="c-email">Email</Label>
                  <Input
                    id="c-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="c-topic">Topic</Label>
                <select
                  id="c-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option>Feedback</option>
                  <option>Bug report</option>
                  <option>Feature request</option>
                  <option>Privacy question</option>
                  <option>Something else</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="c-message">Message</Label>
                <textarea
                  id="c-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                  minLength={10}
                  rows={6}
                  placeholder="What's on your mind?"
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <p className="text-xs text-muted-foreground">
                  By sending you agree this is a personal project, not a
                  customer-support desk.
                </p>
                <Button type="submit">Send message</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
