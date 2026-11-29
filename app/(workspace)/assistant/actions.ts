"use server";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { invalidateWorkspaceCache } from "@/lib/cache";
import { myExporter } from "@/lib/db";
import { demoWritesEnabled } from "@/lib/demo-policy";
import { runImessageAssistant } from "@/lib/imessage-agent";

export interface AssistantTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantReply {
  reply?: string;
  error?: string;
  /** True when the assistant changed workspace data, so the page should refresh. */
  edited?: boolean;
}

const input = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .max(40),
});

/**
 * The website chat: the same assistant as the iMessage line, answering as the
 * signed-in demo exporter. Edits follow the demo write switch.
 */
export async function askAssistant(
  message: string,
  history: AssistantTurn[],
): Promise<AssistantReply> {
  const parsed = input.safeParse({ message, history });
  if (!parsed.success) return { error: "That message is too long." };
  try {
    const exporter = await myExporter();
    if (!exporter) return { error: "No exporter workspace is set up yet." };
    // Keep the last 20 turns, starting on a user turn as the API expects.
    const turns = parsed.data.history.filter((t) => t.content.trim()).slice(-20);
    while (turns.length && turns[0].role !== "user") turns.shift();
    const result = await runImessageAssistant(
      {
        message: parsed.data.message,
        conversationId: `web-${exporter.id}`,
        remoteNumber: "",
        surface: "web",
        exporter,
        history: turns,
      },
      {
        readOnly: !demoWritesEnabled(),
        invalidateCache: invalidateWorkspaceCache,
      },
    );
    const edited = result.editsMade.length > 0;
    if (edited) {
      invalidateWorkspaceCache();
      revalidatePath("/", "layout");
    }
    return { reply: result.reply, edited };
  } catch (err) {
    unstable_rethrow(err); // let an expired demo session redirect to /login
    console.error("[assistant] web chat failed:", err);
    return {
      error: "Sorry, I couldn't answer that just now. Please try again.",
    };
  }
}
