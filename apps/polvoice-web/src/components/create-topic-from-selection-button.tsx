"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CreateTopicFromSelectionButton({
  lang = "ja",
}: {
  lang?: "ja" | "en";
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const handleClick = () => {
    const selectedText = window.getSelection?.()?.toString().trim() ?? "";
    if (!selectedText) {
      setError(lang === "en" ? "Select text first." : "先に本文のテキストを選択してください。");
      return;
    }

    const params = new URLSearchParams();
    params.set("draft", selectedText);
    if (lang === "en") params.set("lang", "en");
    router.push(`/topics/manage?${params.toString()}`);
  };

  return (
    <div className="mb-3">
      <button
        type="button"
        onClick={handleClick}
        className="pv-outline-button rounded px-3 py-2 text-xs"
      >
        {lang === "en" ? "Create Topic from Selection" : "選択テキストからトピック作成"}
      </button>
      {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
    </div>
  );
}
