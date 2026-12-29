import { useEffect, useState } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Button, Card, Spinner } from '@/components/ui';

/** Shown until the data arrives. Explains a slow start and offers another try after an error. */
export function Loading({ queries }: { queries: UseQueryResult<unknown>[] }) {
  const [slow, setSlow] = useState(false);
  const failed = queries.filter((q) => q.isError);
  const loading = failed.length === 0;

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [loading]);

  if (!loading) {
    return (
      <Card className="my-10 text-center">
        <p role="alert">{(failed[0].error as Error).message}</p>
        <Button variant="secondary" className="mt-4 w-full" onClick={() => failed.forEach((q) => void q.refetch())}>
          Try again
        </Button>
      </Card>
    );
  }
  const offline = queries.some((q) => q.fetchStatus === 'paused');
  return (
    <div role="status" className="flex flex-col items-center gap-4 py-24 text-center">
      <Spinner className="h-8 w-8" />
      <span className="sr-only">Loading</span>
      {offline ? (
        <p className="text-balance text-muted">No internet connection. This page loads when you are back online.</p>
      ) : (
        slow && <p className="text-balance text-muted">Waking up the server. This can take up to a minute.</p>
      )}
    </div>
  );
}
