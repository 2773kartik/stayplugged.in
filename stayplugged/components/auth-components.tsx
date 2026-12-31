import { signOut } from "@/auth"
import { Button } from "./ui/button"

export function SignOut() {
  return (
    <form
      action={async () => {
        "use server"
        await signOut({ redirectTo: "/" })
      }}
    >
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        className="hover:bg-foreground/5 focus-visible:ring-orange-500"
      >
        Sign out
      </Button>
    </form>
  )
}
