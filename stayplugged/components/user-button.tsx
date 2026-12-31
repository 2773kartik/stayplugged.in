import Link from "next/link"

import { getCurrentUser } from "@/lib/session"
import { SignOut } from "./auth-components"

export default async function UserButton() {
  const user = await getCurrentUser()
  if (!user) return null
  return (
    <div className="flex items-center gap-1">
      <Link
        href="/admin"
        className="rounded-md px-3 py-2 text-sm font-medium hover:bg-foreground/5"
      >
        Admin
      </Link>
      <SignOut />
    </div>
  )
}
