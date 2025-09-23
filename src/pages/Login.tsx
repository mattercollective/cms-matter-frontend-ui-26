import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import clsx from "clsx";
import { useTheme } from "@/theme/ThemeProvider";
import type { LoginPayload } from "@/api/login";
import { requestOtp } from "@/api/login";
import { useAuth } from "@/context/AuthProvider";
import { useNavigate } from 'react-router-dom';
import LogoWhite from "@/assets/Matter_Logo_White.png";

function isValidEmail(email: string) {
  return /.+@.+\..+/.test(email);
}

function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={clsx(
        "w-full rounded-2xl border border-gray-200 bg-white/70 px-4 py-3",
        "text-gray-900 placeholder:text-gray-400 shadow-sm outline-none",
        "focus:ring-2 focus:ring-indigo-500 focus:border-transparent",
        "dark:bg-gray-900/70 dark:text-white dark:border-gray-800",
        className
      )}
      {...props}
    />
  );
}

function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={clsx("mb-2 block text-sm font-medium text-gray-700 dark:text-gray-200", className)} {...props} />;
}

function Button({ className, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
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
}

function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx(
        "w-full max-w-md rounded-3xl border border-gray-200 bg-white/60 p-6",
        "shadow-xl backdrop-blur-sm dark:border-gray-800 dark:bg-gray-900/60",
        className
      )}
      {...props}
    />
  );
}


export default function LoginPage() {
  // Force dark theme while on login (one-time)
  const { theme, setTheme } = useTheme();
  useEffect(() => {
    if (theme !== "dark") setTheme("dark");
  }, []);
  const [email, setEmail] = useState("");
  // token represents the one-time passcode user receives via email
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [otpRequested, setOtpRequested] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const navigate = useNavigate();
  const { login } = useAuth();
  // apiBaseUrl available for custom endpoint if provided

  const disabled = !isValidEmail(email) || (otpRequested && token.length < 4) || submitting;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    // Step 1: request OTP
    if (!otpRequested) {
      const res = await requestOtp({ email });
      if (!res.ok) {
        setError("Error with login");
        setSubmitting(false);
        return;
      }
      setOtpRequested(true);
      setSuccess("Code sent to your email");
      setSubmitting(false);
      return;
    }

    // Step 2: perform login with token
    const payload: LoginPayload = { email, token };
    const ok = await login(payload.email, payload.token);
    if (ok) {
      navigate("/");
      return;
    }
    setError("Login failure");
    setSubmitting(false);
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
            <img src={LogoWhite} alt="Matter" className="mx-auto mb-4 h-7 md:h-9" />
            <p className="mt-1 text-gray-600 dark:text-gray-300">Sign in to your account</p>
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

              {otpRequested && (
                <div>
                  <Label htmlFor="token">One-Time Passcode</Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><Lock size={18} /></span>
                    <Input
                      id="token"
                      type={showToken ? "text" : "password"}
                      autoComplete="one-time-code"
                      placeholder="Enter code"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      className="pl-10 pr-10"
                      aria-invalid={token.length < 4}
                      aria-describedby="token_help"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((s) => !s)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:hover:bg-gray-800 dark:text-gray-300"
                      aria-label={showToken ? "Hide code" : "Show code"}
                    >
                      {showToken ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              )}

              <Button type="submit" disabled={disabled}>
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" size={18} /> {otpRequested ? "Signing in…" : "Sending…"}
                  </>
                ) : (
                  otpRequested ? "Sign in" : "Login"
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
