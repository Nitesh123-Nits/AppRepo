"use server";

import { z } from "zod";

// In your application these come from modules that start with: import "server-only"
declare function currentUser(): Promise<{ id: string } | null>;
declare function renameProject(input: { projectId: string; ownerId: string; name: string }): Promise<number>;
declare function revalidateProject(projectId: string): Promise<void>;

const schema = z.object({
  projectId: z.string().uuid(),
  name: z.string().trim().min(1, "Enter a name").max(80, "Use at most 80 characters"),
});

export type RenameState = { status: "idle" } | { status: "saved" } | { status: "error"; message: string };

export async function renameProjectAction(_previous: RenameState, form: FormData): Promise<RenameState> {
  const user = await currentUser(); // checked here, not only in middleware
  if (!user) return { status: "error", message: "Sign in again to save your change" };

  const input = schema.safeParse({ projectId: form.get("projectId"), name: form.get("name") });
  if (!input.success) return { status: "error", message: input.error.issues[0]?.message ?? "Check your input" };

  // The owner is part of the WHERE clause, so another user's project is simply not found.
  const changed = await renameProject({ ...input.data, ownerId: user.id });
  if (changed === 0) return { status: "error", message: "Project not found" };

  await revalidateProject(input.data.projectId);
  return { status: "saved" };
}
