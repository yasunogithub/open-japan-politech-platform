"use client";

import { useEffect } from "react";

export default function AppError({
  error: routeError,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(routeError);
  }, [routeError]);

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <div className="pv-card w-full rounded-xl p-8">
        <h1 className="text-xl font-bold text-[var(--pv-text-primary)]">
          ページの読み込みに失敗しました
        </h1>
        <p className="mt-3 text-sm text-[var(--pv-text-secondary)]">
          一時的な問題が発生した可能性があります。もう一度お試しください。
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="pv-accent-button rounded-lg px-5 py-3 text-sm font-medium"
          >
            再試行
          </button>
          <a href="/" className="pv-outline-button rounded-lg px-5 py-3 text-sm font-medium">
            ホームへ
          </a>
        </div>
      </div>
    </div>
  );
}
