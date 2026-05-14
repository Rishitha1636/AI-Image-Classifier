import { useState } from "react";
import { Link } from "wouter";
import {
  useListClassifications,
  useListClassificationFrequency,
} from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Database as DatabaseIcon,
  ImageIcon,
  Loader2,
  ArrowRight,
  Lock,
  BarChart3,
  Trophy,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const PAGE_SIZE = 24;

function formatLabel(raw: string): string {
  const first = raw.split(",")[0].trim();
  if (!first) return raw;
  return first.charAt(0).toUpperCase() + first.slice(1);
}

function SignInGate() {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          Database
        </h1>
        <p className="mt-1 text-sm text-muted-foreground max-w-xl">
          A live record of every classification stored on the server.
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
                Sign in to view the database
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                The classification history and frequency stats are only
                available once you have an account.
              </p>
              <Link
                href="/sign-in"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
              >
                Sign in or create account
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Database() {
  const { user, isReady } = useAuth();
  const [page, setPage] = useState(0);

  const { data: freqData, isLoading: isFreqLoading } =
    useListClassificationFrequency({ limit: 50 });
  const { data: rowsData, isLoading: isRowsLoading } = useListClassifications({
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });

  if (!isReady) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (!user) return <SignInGate />;

  const total = rowsData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rows = rowsData?.classifications ?? [];
  const freq = freqData?.items ?? [];
  const maxCount = freq.reduce((m, f) => Math.max(m, f.count), 0);

  return (
    <div className="space-y-10">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight flex items-center gap-2">
            <DatabaseIcon className="w-6 h-6 text-primary" />
            Database
          </h1>
          <p className="mt-1 text-sm text-muted-foreground max-w-xl">
            Every classification ever stored on the server, plus how often each
            object has been detected.
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">
              Total
            </div>
            <div className="text-2xl font-semibold tabular-nums">
              {freqData?.totalClassifications ?? total}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">
              Distinct objects
            </div>
            <div className="text-2xl font-semibold tabular-nums">
              {freqData?.totalDistinct ?? 0}
            </div>
          </div>
        </div>
      </header>

      {/* Frequency section */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
          <BarChart3 className="w-4 h-4" />
          Object frequency
        </h2>
        <Card>
          <CardContent className="p-0">
            {isFreqLoading ? (
              <div className="p-8 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : freq.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No detections yet. Classify something to start building stats.
              </div>
            ) : (
              <ul className="divide-y">
                {freq.map((item, idx) => {
                  const pct = maxCount > 0 ? (item.count / maxCount) * 100 : 0;
                  return (
                    <li key={item.prediction} className="px-4 py-3 sm:px-5">
                      <div className="flex items-baseline justify-between gap-3 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          {idx === 0 && (
                            <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          )}
                          <span className="font-medium truncate">
                            {formatLabel(item.prediction)}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-3 shrink-0 text-xs text-muted-foreground tabular-nums font-mono">
                          <span>
                            avg {(item.averageConfidence * 100).toFixed(0)}%
                          </span>
                          <span className="text-foreground text-sm">
                            {item.count}×
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
                          style={{ width: `${Math.max(2, pct)}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Records section */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-medium text-muted-foreground">
            All records
          </h2>
          {total > 0 && (
            <span className="text-xs text-muted-foreground tabular-nums font-mono">
              Page {page + 1} of {totalPages}
            </span>
          )}
        </div>

        <Card>
          <CardContent className="p-0">
            {isRowsLoading ? (
              <div className="p-12 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : rows.length === 0 ? (
              <div className="p-12 flex flex-col items-center text-center text-muted-foreground gap-2">
                <ImageIcon className="w-8 h-8 opacity-40" strokeWidth={1.5} />
                <p className="text-sm">Nothing has been classified yet.</p>
                <Link
                  href="/"
                  className="text-sm text-primary hover:underline mt-1"
                >
                  Open the classifier →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 p-3">
                {rows.map((r) => (
                  <div
                    key={r.id}
                    className="group rounded-lg border bg-card overflow-hidden hover:shadow-sm transition-shadow"
                  >
                    <div className="aspect-square bg-muted overflow-hidden">
                      <img
                        src={r.image}
                        alt={r.prediction}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-3 space-y-1">
                      <div
                        className="text-sm font-medium leading-tight truncate"
                        title={formatLabel(r.prediction)}
                      >
                        {formatLabel(r.prediction)}
                      </div>
                      <div className="flex items-baseline justify-between text-xs text-muted-foreground tabular-nums font-mono">
                        <span>{(r.confidence * 100).toFixed(0)}%</span>
                        <span>
                          {formatDistanceToNow(new Date(r.createdAt), {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 pt-1">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0 || isRowsLoading}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Previous
            </Button>
            <span className="text-xs text-muted-foreground tabular-nums">
              Showing {page * PAGE_SIZE + 1}–
              {Math.min((page + 1) * PAGE_SIZE, total)} of {total}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page + 1 >= totalPages || isRowsLoading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
