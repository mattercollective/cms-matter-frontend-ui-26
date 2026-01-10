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
        "w-full bg-zinc-900 border-none px-4 py-3 text-sm text-white font-medium outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-orange-600 transition-all",
        className
      )}
      {...props}
    />
  );
}

function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={clsx("block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2", className)} {...props} />;
}

function Button({ className, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={clsx(
        "w-full inline-flex items-center justify-center gap-2 px-6 py-3",
        "bg-white text-black text-[10px] font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors",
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
        "w-full max-w-md border border-zinc-800 bg-black p-8 shadow-2xl",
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
      setSuccess("One-time code sent to your email");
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
    <div className="min-h-screen w-full bg-black text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
      <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex w-full flex-col items-center"
        >
          <div className="mb-8 text-center">
            <img src={LogoWhite} alt="Matter" className="mx-auto mb-6 h-8 opacity-90" />
            <p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] uppercase">Sign in to your account</p>
          </div>

          <Card>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="YOU@EXAMPLE.COM"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className=""
                    aria-invalid={!isValidEmail(email)}
                    aria-describedby="email_help"
                  />
                </div>
              </div>

              {otpRequested && (
                <div>
                  <Label htmlFor="token">One-Time Passcode</Label>
                  <div className="relative">
                    <Input
                      id="token"
                      type={showToken ? "text" : "password"}
                      autoComplete="one-time-code"
                      placeholder="ENTER CODE"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      className="pr-10"
                      aria-invalid={token.length < 4}
                      aria-describedby="token_help"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white transition-colors focus:outline-none"
                      aria-label={showToken ? "Hide code" : "Show code"}
                    >
                      {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              )}

              <Button type="submit" disabled={disabled}>
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" size={14} /> {otpRequested ? "SIGNING IN…" : "SENDING…"}
                  </>
                ) : (
                  otpRequested ? "SIGN IN" : "LOGIN"
                )}
              </Button>

              {error && (
                <div className="flex items-start gap-3 border border-rose-900/50 bg-rose-950/30 p-4 text-rose-500">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest">WE COULDN’T SIGN YOU IN</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider opacity-90">{error}</p>
                  </div>
                </div>
              )}

              {success && (
                <div className="flex items-start gap-3 border border-emerald-900/50 bg-emerald-950/30 p-4 text-emerald-400">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest">SUCCESS</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider opacity-90">{success}</p>
                  </div>
                </div>
              )}

              <p className="text-center text-[10px] font-bold text-zinc-600 uppercase tracking-widest">
                © 2026 Matter Collective LLC
              </p>
            </form>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
