import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

export type Provider = "openai" | "anthropic";

function resolveProvider(
  providerOverride?: Provider,
  apiKeyOverride?: string,
): { provider: Provider; apiKey: string; model: string } | null {
  if (providerOverride && apiKeyOverride) {
    return {
      provider: providerOverride,
      apiKey: apiKeyOverride,
      model:
        providerOverride === "openai"
          ? (process.env.OPENAI_MODEL ?? "gpt-5-mini")
          : (process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5"),
    };
  }

  if (process.env.OPENAI_API_KEY) {
    return {
      provider: "openai",
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL ?? "gpt-5-mini",
    };
  }

  if (process.env.ANTHROPIC_API_KEY) {
    return {
      provider: "anthropic",
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5",
    };
  }

  return null;
}

function buildPrompt(input: {
  title: string;
  politicianName: string;
  meetingName: string | null;
  content: string;
}) {
  const cleaned = sanitizeStatementContent(input.content);
  return {
    system:
      "あなたは日本の政治発言を要約する編集者です。推測や評価は避け、発言内容だけを120文字以内の自然な日本語で要約してください。",
    user: [
      `発言タイトル: ${input.title}`,
      `発言者: ${input.politicianName}`,
      `会議名: ${input.meetingName ?? "不明"}`,
      "発言全文:",
      cleaned,
    ].join("\n"),
  };
}

async function generateWithOpenAI(apiKey: string, model: string, system: string, user: string) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "system",
          content: [{ type: "input_text", text: system }],
        },
        {
          role: "user",
          content: [{ type: "input_text", text: user }],
        },
      ],
      max_output_tokens: 220,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI request failed: ${response.status}`);
  }

  const data = (await response.json()) as {
    output_text?: string;
    output?: Array<{
      content?: Array<{ type?: string; text?: string }>;
    }>;
  };

  const fallbackText =
    data.output
      ?.flatMap((item) => item.content ?? [])
      .find((item) => item.type === "output_text" || item.type === "text")?.text ?? "";

  return (data.output_text ?? fallbackText).trim();
}

async function generateWithAnthropic(apiKey: string, model: string, system: string, user: string) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 220,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Anthropic request failed: ${response.status}`);
  }

  const data = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  return (data.content?.find((item) => item.type === "text")?.text ?? "").trim();
}

export async function generateStatementSummary(input: {
  title: string;
  politicianName: string;
  meetingName: string | null;
  content: string;
  provider?: Provider;
  apiKey?: string;
}) {
  const providerConfig = resolveProvider(input.provider, input.apiKey);
  if (!providerConfig) {
    throw new Error(
      "AI APIキーが未設定です。OPENAI_API_KEY または ANTHROPIC_API_KEY を設定してください。",
    );
  }

  const { system, user } = buildPrompt(input);

  const summary =
    providerConfig.provider === "openai"
      ? await generateWithOpenAI(providerConfig.apiKey, providerConfig.model, system, user)
      : await generateWithAnthropic(providerConfig.apiKey, providerConfig.model, system, user);

  if (!summary) {
    throw new Error("AI要約を生成できませんでした。");
  }

  return summary.replace(/\s+/g, " ").trim();
}
