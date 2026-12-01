"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Lock, Moon, Sun } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useTheme } from "@/context/theme-context";
import { SpringButton } from "@/components/ui/motion-primitives";
import { SPRING_SNAPPY, TAP_TACTILE } from "@/lib/motion";

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePasswordLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setMessage(null);

    const supabase = createClient();
    if (!supabase) {
      router.push("/");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan koneksi ke Supabase. Coba lagi."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMagicLink = async () => {
    setErrorMsg(null);
    setMessage(null);
    if (!email.trim()) {
      setErrorMsg("Masukkan alamat email founder Zevora terlebih dahulu.");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      router.push("/");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: false,
          emailRedirectTo: `${window.location.origin}/`,
        },
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setMessage("Tautan masuk sudah dikirim. Periksa kotak masuk email Anda.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan koneksi ke Supabase. Coba lagi."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F5F5F7] dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 flex flex-col items-center justify-center p-4">
      <div className="fixed top-4 right-4">
        <motion.button
          type="button"
          aria-label={
            theme === "dark" ? "Aktifkan Light Mode" : "Aktifkan Dark Mode"
          }
          whileTap={TAP_TACTILE}
          transition={SPRING_SNAPPY}
          onClick={toggleTheme}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full backdrop-blur-xl saturate-150 bg-white/70 dark:bg-zinc-900/70 border border-black/5 dark:border-white/10 text-zinc-700 dark:text-zinc-300"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </motion.button>
      </div>

      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING_SNAPPY}
        className="w-full max-w-md rounded-3xl backdrop-blur-xl saturate-150 bg-white/75 dark:bg-zinc-900/75 border border-black/5 dark:border-white/10 shadow-xl p-7 space-y-6"
      >
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center">
            <Lock className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-[-0.02em]">
            Zevora Workspace
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Akses khusus tim internal Zevora (Akmal, Mikail, dan Hanif).
          </p>
        </div>

        {!configured ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/5 dark:border-white/10 text-xs text-zinc-700 dark:text-zinc-300 space-y-1.5">
              <p className="font-semibold text-zinc-950 dark:text-white">
                Mode Preview Lokal Aktif
              </p>
              <p>
                Variabel lingkungan Supabase belum diisi di file{" "}
                <code>.env.local</code>. Kamu bisa langsung mencoba seluruh
                fitur Zevora secara lokal terlebih dahulu.
              </p>
            </div>
            <SpringButton
              variant="primary"
              className="w-full"
              onClick={() => router.push("/")}
            >
              Masuk ke Mode Preview Lokal
            </SpringButton>
          </div>
        ) : (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            {errorMsg && (
              <p
                role="alert"
                className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 px-3.5 py-2.5 rounded-2xl"
              >
                {errorMsg}
              </p>
            )}
            {message && (
              <p
                role="status"
                className="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2.5 rounded-2xl"
              >
                {message}
              </p>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Email Founder
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@zevora.id"
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Kata Sandi
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-zinc-950 border border-black/10 dark:border-white/15 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500"
              />
            </div>

            <div className="space-y-2 pt-1">
              <SpringButton
                type="submit"
                variant="primary"
                disabled={loading}
                className="w-full"
              >
                {loading ? "Memproses..." : "Masuk dengan Kata Sandi"}
              </SpringButton>
              <SpringButton
                type="button"
                variant="secondary"
                disabled={loading}
                onClick={() => void handleMagicLink()}
                className="w-full"
              >
                Kirim Magic Link ke Email
              </SpringButton>
            </div>
          </form>
        )}
      </motion.main>
    </div>
  );
}
