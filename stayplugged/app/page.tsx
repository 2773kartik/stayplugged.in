const sections = [
  { name: "Technology", description: "The products, policy and people shaping how India builds." },
  { name: "Business", description: "What moves companies and markets, minus the jargon." },
  { name: "Science", description: "New research, and why it matters in everyday life." },
];

export default function Home() {
  return (
    <div className="py-12 sm:py-20">
      <section>
        <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-foreground/15 px-3 py-1 text-sm text-foreground/70">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-orange-500" />
          Coming soon
        </p>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight text-balance sm:text-6xl">
          Stay plugged in to what matters in India.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-foreground/70">
          A newsletter for curious readers. Clear, well-researched stories that
          are worth your time.
        </p>
      </section>

      <section aria-labelledby="sections-heading" className="mt-16 sm:mt-24">
        <h2 id="sections-heading" className="text-sm font-medium text-foreground/60">
          What we&apos;ll cover
        </h2>
        <ul className="mt-4 divide-y divide-foreground/10 border-y border-foreground/10">
          {sections.map(({ name, description }) => (
            <li key={name} className="grid gap-1 py-5 sm:grid-cols-[10rem_1fr] sm:gap-6">
              <h3 className="font-semibold">{name}</h3>
              <p className="text-foreground/70">{description}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-16 text-sm text-foreground/60">
        Made with ❤️ by Kartik Tiwari
      </footer>
    </div>
  );
}
