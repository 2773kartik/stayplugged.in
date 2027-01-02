import Link from "next/link";

import { primaryButtonClass, secondaryButtonClass } from "./form-styles";

export function NotFoundMessage({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-xl py-16 text-center sm:py-28">
      <p className="text-sm font-medium text-orange-700 dark:text-orange-400">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
      <p className="mt-4 text-lg leading-8 text-foreground/70 text-balance">{body}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/articles" className={primaryButtonClass}>See all stories</Link>
        <Link href="/" className={secondaryButtonClass}>Go to the home page</Link>
      </div>
    </div>
  );
}
