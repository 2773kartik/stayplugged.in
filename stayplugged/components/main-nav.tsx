import Link from "next/link"

export function MainNav() {
  return (
    <Link href="/" className="text-lg font-semibold tracking-tight">
      StayPlugged<span className="text-orange-500">.in</span>
    </Link>
  )
}
