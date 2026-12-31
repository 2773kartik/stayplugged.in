import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="w-full max-w-md rounded-xl border bg-white p-8 text-gray-900 shadow-sm">
        <h1 className="mb-2 text-2xl font-bold">Sign in</h1>
        <p className="mb-6 text-sm text-gray-500">
          Sign in to access the StayPlugged admin dashboard.
        </p>

        <LoginForm />
      </div>
    </main>
  );
}