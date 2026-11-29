'use client';

import React, { useEffect, useRef, useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Mail, Lock, Loader2, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const AUTH_SYNC_CHANNEL = 'portfolio-sync-auth';

export default function LoginPage() {
  const router = useRouter();
  const syncChannelRef = useRef<BroadcastChannel | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const broadcastAuthSync = useCallback((status: 'signed_in' | 'ready') => {
    const eventDetail = {
      section: 'auth',
      status,
      updatedAt: Date.now(),
    };

    try {
      if (syncChannelRef.current) {
        syncChannelRef.current.postMessage(eventDetail);
      }
    } catch {
      // Abaikan jika BroadcastChannel tidak tersedia
    }

    try {
      localStorage.setItem(AUTH_SYNC_CHANNEL, JSON.stringify(eventDetail));
    } catch {
      // Abaikan jika localStorage diblokir
    }

    window.dispatchEvent(
      new CustomEvent(AUTH_SYNC_CHANNEL, { detail: eventDetail })
    );
  }, []);

  const syncSessionCookie = useCallback((accessToken: string | null) => {
    if (typeof document === 'undefined') return;
    if (accessToken) {
      document.cookie = `sb-access-token=${accessToken}; path=/; max-age=604800; SameSite=Lax`;
    } else {
      document.cookie = 'sb-access-token=; path=/; max-age=0; SameSite=Lax';
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      syncChannelRef.current = new BroadcastChannel(AUTH_SYNC_CHANNEL);
    }

    return () => {
      if (syncChannelRef.current) {
        syncChannelRef.current.close();
        syncChannelRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted) return;
      if (session) {
        syncSessionCookie(session.access_token);
        broadcastAuthSync('signed_in');
        router.replace('/dashboard');
        router.refresh();
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        syncSessionCookie(session.access_token);
        broadcastAuthSync('signed_in');
        router.replace('/dashboard');
        router.refresh();
      } else if (event === 'SIGNED_OUT') {
        syncSessionCookie(null);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [broadcastAuthSync, syncSessionCookie, router]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(
          error.message === 'Invalid login credentials'
            ? 'Email atau password salah.'
            : error.message
        );
        return;
      }

      if (data.session) {
        syncSessionCookie(data.session.access_token);
        broadcastAuthSync('signed_in');
        router.replace('/dashboard');
        router.refresh();
      }
    } catch {
      setErrorMsg('Terjadi kesalahan koneksi saat mencoba masuk.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#07090e] text-slate-200 flex flex-col items-center justify-center p-4">
      {/* Tombol Kembali ke Website */}
      <div className="absolute top-6 left-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-accent transition-colors"
        >
          <ArrowLeft size={13} />
          <span>Kembali ke Website</span>
        </Link>
      </div>

      {/* Box Card Container */}
      <div className="w-full max-w-md flex flex-col items-center space-y-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-accent/20 border border-accent/30 text-accent font-bold flex items-center justify-center mx-auto text-sm font-mono shadow-lg">
            IB
          </div>
          <h1 className="text-2xl font-extrabold text-[var(--text-main)] tracking-tight">
            Admin Console
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Masuk untuk mengelola portofolio
          </p>
        </div>

        {/* Supabase Auth Form Card */}
        <form
          onSubmit={handleLogin}
          className="w-full bg-[#0b0e17] border border-[var(--card-border)] rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl"
        >
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-xs font-semibold text-slate-200"
            >
              Email Admin
            </label>
            <div className="relative">
              <Mail
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ibezlaia@gmail.com"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#121824] border border-[var(--card-border)] text-sm text-white placeholder-slate-400 focus:outline-none focus:border-accent transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-semibold text-slate-200"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#121824] border border-[var(--card-border)] text-sm text-white placeholder-slate-400 focus:outline-none focus:border-accent transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-accent hover:opacity-90 disabled:opacity-50 text-slate-950 font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Memverifikasi...</span>
              </>
            ) : (
              <span>Masuk ke Dashboard</span>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}