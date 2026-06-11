import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <div className="pv-card w-full rounded-xl p-8">
        <h1 className="text-xl font-bold text-[var(--pv-text-primary)]">ページが見つかりません</h1>
        <p className="mt-3 text-sm text-[var(--pv-text-secondary)]">
          お探しのページは移動または削除された可能性があります。
        </p>
        <Link
          href="/"
          className="pv-accent-button mt-6 inline-block rounded-lg px-5 py-3 text-sm font-medium"
        >
          ホームへ戻る
        </Link>
      </div>
    </div>
  );
}
