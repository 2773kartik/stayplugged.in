export default function Home() {
  return (
    <div className="py-12 sm:py-20">
      <section>
        <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-foreground/15 px-3 py-1 text-sm text-foreground/70">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-orange-500" />
          Coming soon
        </p>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight text-balance sm:text-6xl">
          Stay plugged in to what matters.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-foreground/70">
          A newsletter for curious readers. Clear, well-researched stories that
          are worth your time.
        </p>
      </section>

      <footer className="mt-16 text-sm text-foreground/60">
        Made with ❤️ by Kartik Tiwari
      </footer>
    </div>
  );
}
