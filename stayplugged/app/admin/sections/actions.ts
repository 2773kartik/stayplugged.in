"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@stayplugged/database";
import { getCurrentUser } from "@/lib/session";
import { slugOrRandom } from "@/lib/slug";

export type SectionState = { error?: string; name?: string };

/** Adds a section, or renames the one in `id`. Renaming keeps the slug so public links do not break. */
export async function saveSection(_previous: SectionState, formData: FormData): Promise<SectionState> {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return { error: "Only admins can change sections." };

  const id = formData.get("id");
  const rawName = formData.get("name");
  const name = typeof rawName === "string" ? rawName.trim() : "";
  if (!name || name.length > 60) return { error: "Use a name of 1 to 60 characters.", name };

  const existing = await prisma.section.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, NOT: { id: typeof id === "string" ? id : "" } },
    select: { id: true },
  });
  if (existing) return { error: "That section already exists.", name };

  try {
    if (typeof id === "string" && id) {
      await prisma.section.update({ where: { id }, data: { name } });
    } else {
      const last = await prisma.section.aggregate({ _max: { sortOrder: true } });
      await prisma.section.create({
        data: { name, slug: slugOrRandom(name, "section"), sortOrder: (last._max.sortOrder ?? 0) + 1 },
      });
    }
  } catch (error) {
    const code = error instanceof Error && "code" in error ? error.code : undefined;
    if (code === "P2002") return { error: "Another section already uses that web address.", name };
    if (code === "P2025") return { error: "That section no longer exists.", name };
    throw error;
  }

  revalidatePath("/admin", "layout");
  return {};
}
