export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center justify-between py-32 px-16 bg-white dark:bg-black sm:items-start">
        <div className="flex flex-col items-center gap-6 text-center sm:items-start sm:text-left">
          <h1 className="max-w-xs text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
            StayPlugged.In
          </h1>
          <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            Coming Soon{" "}
          </p>
        </div>
        <footer className="flex w-full items-center justify-center border-t border-zinc-100 pt-16 dark:border-zinc-800">
          <p>Made with ❤️ by Kartik Tiwari</p>
        </footer>
      </main>
    </div>
  );
}
