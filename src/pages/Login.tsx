import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import clsx from "clsx";

export type LoginPayload = {
  email: string;
  password: string;
};

export type LoginResult = {
  ok: boolean;
  message?: string;
};

export type LoginPageProps = {
  onLogin?: (payload: LoginPayload) => Promise<LoginResult>;
  onSuccess?: (result: LoginResult) => void;
  title?: string;
  subtitle?: string;
  apiBaseUrl?: string;
};

function isValidEmail(email: string) {
  return /.+@.+\..+/.test(email);
}

async function loginStub(payload: LoginPayload, apiBaseUrl?: string): Promise<LoginResult> {
  const endpoint = (apiBaseUrl?.replace(/\/$/, "") || "") + "/api/auth/login";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: payload.email, password: payload.password }),
    });

    if (!res.ok) {
      const text = await res.text();
      return { ok: false, message: text || `Login failed with status ${res.status}` };
    }

    let data: any = null;
    try { data = await res.json(); } catch (e) {}

    return { ok: true, message: data?.message || "Logged in" };
  } catch (err: any) {
    return { ok: false, message: err?.message || "Network error" };
  }
}

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={clsx(
        "w-full rounded-2xl border border-gray-200 bg-white/70 px-4 py-3",
        "text-gray-900 placeholder:text-gray-400 shadow-sm outline-none",
        "focus:ring-2 focus:ring-indigo-500 focus:border-transparent",
        "dark:bg-gray-900/70 dark:text-white dark:border-gray-800",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

const Label: React.FC<React.LabelHTMLAttributes<HTMLLabelElement>> = ({ className, ...props }) => (
  <label className={clsx("mb-2 block text-sm font-medium text-gray-700 dark:text-gray-200", className)} {...props} />
);

const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, children, ...props }) => (
  <button
    className={clsx(
      "w-full inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3",
      "bg-indigo-600 text-white font-semibold shadow-sm",
      "hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500",
      "disabled:opacity-50 disabled:cursor-not-allowed",
      className
    )}
    {...props}
  >
    {children}
  </button>
);

const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div
    className={clsx(
      "w-full max-w-md rounded-3xl border border-gray-200 bg-white/60 p-6",
      "shadow-xl backdrop-blur-sm dark:border-gray-800 dark:bg-gray-900/60",
      className
    )}
    {...props}
  />
);

const HelperText: React.FC<{ intent?: "error" | "success" | "muted"; children?: React.ReactNode }> = ({ intent = "muted", children }) => (
  <p
    className={clsx("mt-2 text-sm", {
      "text-red-600 dark:text-red-400": intent === "error",
      "text-emerald-600 dark:text-emerald-400": intent === "success",
      "text-gray-500 dark:text-gray-400": intent === "muted",
    })}
  >
    {children}
  </p>
);

export default function LoginPage({
  onLogin,
  onSuccess,
  title = "Welcome back",
  subtitle = "Sign in to your account",
  apiBaseUrl,
}: LoginPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  console.log(apiBaseUrl);

  const disabled = useMemo(() => !isValidEmail(email) || password.length < 6 || submitting, [email, password, submitting]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    const login = onLogin || ((payload: LoginPayload) => loginStub(payload, apiBaseUrl));

    const result = await login({ email, password });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.message || "Invalid email or password");
      return;
    }

    setSuccess(result.message || "You're in!");
    onSuccess?.(result);
  }

  return (
    <div className="min-h-svh w-full bg-gradient-to-br from-indigo-50 via-white to-blue-50 dark:from-gray-950 dark:via-gray-950 dark:to-indigo-950">
      <div className="mx-auto flex min-h-svh max-w-7xl items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex w-full flex-col items-center"
        >
          <div className="mb-8 text-center">
            <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">{title}</h1>
            <p className="mt-1 text-gray-600 dark:text-gray-300">{subtitle}</p>
          </div>

          <Card>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><Mail size={18} /></span>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10"
                    aria-invalid={!isValidEmail(email)}
                    aria-describedby="email_help"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><Lock size={18} /></span>
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 pr-10"
                    aria-invalid={password.length < 6}
                    aria-describedby="password_help"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:hover:bg-gray-800 dark:text-gray-300"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <Button type="submit" disabled={disabled}>
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" size={18} /> Signing in…
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>

              {error && (
                <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-red-700 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium">We couldn’t sign you in</p>
                    <p className="text-sm opacity-90">{error}</p>
                  </div>
                </div>
              )}

              {success && (
                <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium">Success</p>
                    <p className="text-sm opacity-90">{success}</p>
                  </div>
                </div>
              )}

              <p className="text-center text-xs text-gray-500 dark:text-gray-400">
                © 2026 Matter Collective LLC
              </p>
            </form>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
