'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { verifyAdminCredentials } from '@/app/actions';
import { Button } from './ui/button';
import { CodeNoteLogo } from './CodeNoteLogo';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Loader2, Eye, EyeOff, Sparkles, BookOpen, Layers, Terminal, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from './ui/dialog';

const GoogleIcon = (props: React.ComponentProps<'svg'>) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="20px" height="20px" {...props}>
    <path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12s5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24s8.955,20,20,20s20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z" />
    <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z" />
    <path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.222,0-9.619-3.317-11.28-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z" />
    <path fill="#1976D2" d="M43.611,20.083L43.595,20L42,20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571l6.19,5.238C39.902,35.61,44,29.62,44,24C44,22.659,43.862,21.35,43.611,20.083z" />
  </svg>
);

function ForgotPasswordDialog({ isOpen, onOpenChange }: { isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleReset = async () => {
    setIsLoading(true);
    const success = await sendPasswordReset(email);
    setIsLoading(false);
    if (success) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px] rounded-xl border-border bg-card">
        <DialogHeader className="text-left space-y-1.5">
          <DialogTitle className="text-lg font-semibold tracking-tight">Reset password</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Enter your account email. We&apos;ll send a secure password reset link to your inbox.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Label htmlFor="reset-email" className="text-xs font-medium text-foreground">
            Email address
          </Label>
          <Input
            id="reset-email"
            type="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 h-10 rounded-lg text-sm bg-background border-border"
            autoFocus
          />
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <DialogClose asChild>
            <Button type="button" variant="outline" size="sm" disabled={isLoading} className="rounded-lg">
              Cancel
            </Button>
          </DialogClose>
          <Button onClick={handleReset} size="sm" disabled={isLoading || !email} className="rounded-lg font-medium">
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Send reset link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LoginPage() {
  const { loginWithGoogle, signInWithEmail, signUpWithEmail, loading } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'admin'>('signin');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminVerified, setAdminVerified] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isForgotPassOpen, setIsForgotPassOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'signin') {
      await signInWithEmail(email, password);
    } else {
      await signUpWithEmail(email, password);
    }
  };

  return (
    <div className="min-h-dvh w-full flex flex-col lg:flex-row bg-background selection:bg-primary/20 selection:text-primary">
      {/* Brand & Value Proposition Column (Desktop / Tablet) */}
      <div className="relative hidden lg:flex lg:w-[48%] xl:w-[50%] flex-col justify-between p-12 bg-muted/40 border-r border-border overflow-hidden">
        {/* Subtle patterned backdrop */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(59,130,246,0.12),rgba(255,255,255,0))] pointer-events-none" />
        <div className="absolute -right-24 -bottom-24 w-96 h-96 bg-primary/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <CodeNoteLogo />
        </div>

        <div className="relative z-10 max-w-lg space-y-8 my-auto py-12">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Engineered for engineers & students</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-headline font-semibold tracking-tight text-foreground leading-[1.2]">
              The calm workspace for code, concepts, and deep study.
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed">
              Capture rich technical notes, test syntax in runnable sandboxes, and retain knowledge with an intelligent, distraction-free companion.
            </p>
          </div>

          <div className="space-y-4 pt-2">
            <div className="flex items-start gap-3.5 text-sm text-foreground/90">
              <div className="h-7 w-7 rounded-lg bg-background border border-border flex items-center justify-center shrink-0 shadow-xs text-primary">
                <Terminal className="h-3.5 w-3.5" />
              </div>
              <div className="space-y-0.5">
                <p className="font-medium text-foreground">Interactive code execution</p>
                <p className="text-xs text-muted-foreground">Run code snippets directly in your notes across multiple languages.</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 text-sm text-foreground/90">
              <div className="h-7 w-7 rounded-lg bg-background border border-border flex items-center justify-center shrink-0 shadow-xs text-primary">
                <Layers className="h-3.5 w-3.5" />
              </div>
              <div className="space-y-0.5">
                <p className="font-medium text-foreground">Hierarchical topic & folder organization</p>
                <p className="text-xs text-muted-foreground">Keep projects and subjects structured with clean nested trees.</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 text-sm text-foreground/90">
              <div className="h-7 w-7 rounded-lg bg-background border border-border flex items-center justify-center shrink-0 shadow-xs text-primary">
                <BookOpen className="h-3.5 w-3.5" />
              </div>
              <div className="space-y-0.5">
                <p className="font-medium text-foreground">AI quizzes & Pomodoro flow</p>
                <p className="text-xs text-muted-foreground">Stay in the zone with built-in focus timers and instant flashcard generation.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-muted-foreground border-t border-border/80 pt-6">
          <span>&copy; {new Date().getFullYear()} CodeNote. Focused learning.</span>
          <div className="flex gap-4">
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-foreground transition-colors">Privacy</a>
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-foreground transition-colors">Terms</a>
          </div>
        </div>
      </div>

      {/* Form Area */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-16 overflow-y-auto">
        {/* Mobile Header Brand */}
        <div className="lg:hidden flex items-center justify-between pb-6 border-b border-border/60">
          <CodeNoteLogo />
          <span className="text-xs font-medium text-muted-foreground bg-muted px-2.5 py-1 rounded-md">Study Hub</span>
        </div>

        <div className="my-auto w-full max-w-[400px] mx-auto py-8">
          <div className="space-y-2 mb-8">
            <h2 className="text-2xl font-headline font-semibold tracking-tight text-foreground">
              {mode === 'signin' ? 'Welcome back' : 'Create an account'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {mode === 'signin'
                ? 'Enter your credentials to access your notes and study tools.'
                : 'Get started with your personal developer study notebook.'}
            </p>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-3 p-1 mb-6 rounded-lg bg-muted/60 border border-border/70 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode('signin')}
              className={`py-2 rounded-md transition-all ${
                mode === 'signin'
                  ? 'bg-background text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`py-2 rounded-md transition-all ${
                mode === 'signup'
                  ? 'bg-background text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => setMode('admin')}
              className={`py-2 rounded-md transition-all ${
                mode === 'admin'
                  ? 'bg-background text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Admin Access
            </button>
          </div>

          {mode === 'admin' ? (
            <div className="space-y-4">
              {adminVerified ? (
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-3 text-center">
                  <p className="text-xs font-semibold text-emerald-500">
                    Admin credentials verified!
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Click below to enter your workspace with Admin access enabled.
                  </p>
                  <Button
                    type="button"
                    onClick={loginWithGoogle}
                    className="w-full h-10 text-sm font-medium"
                  >
                    Continue with Google (Admin)
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await verifyAdminCredentials(adminUsername, adminPassword);
                    if (res.success) {
                      try { sessionStorage.setItem('codenote_is_admin', 'true'); } catch {}
                      setAdminVerified(true);
                      await loginWithGoogle();
                    } else {
                      alert(res.error || 'Invalid admin credentials.');
                    }
                  }}
                  className="space-y-4"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="admin-user" className="text-xs font-medium text-foreground">
                      Admin Username
                    </Label>
                    <Input
                      id="admin-user"
                      type="text"
                      placeholder="Enter admin username"
                      required
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      className="h-10 rounded-lg text-sm bg-background border-border"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="admin-pass" className="text-xs font-medium text-foreground">
                      Admin Password
                    </Label>
                    <Input
                      id="admin-pass"
                      type="password"
                      placeholder="Enter admin password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      className="h-10 rounded-lg text-sm bg-background border-border"
                    />
                  </div>
                  <Button type="submit" className="w-full h-10 text-sm font-semibold">
                    Verify Admin Access
                  </Button>
                </form>
              )}
            </div>
          ) : (
            <>

          {/* Social Auth */}
          <Button
            variant="outline"
            type="button"
            onClick={loginWithGoogle}
            className="w-full h-11 text-sm font-medium rounded-lg border-border hover:bg-accent/60 transition-colors shadow-xs flex items-center justify-center gap-2.5 mb-6"
            disabled={loading}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
            <span>Continue with Google</span>
          </Button>

          <div className="relative mb-6">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase tracking-wider">
              <span className="bg-background px-3 text-muted-foreground font-medium">
                or with email
              </span>
            </div>
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="auth-email" className="text-xs font-medium text-foreground">
                Email address
              </Label>
              <Input
                id="auth-email"
                type="email"
                placeholder="name@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 rounded-lg text-sm bg-background border-border focus-visible:ring-primary/30"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="auth-password" className="text-xs font-medium text-foreground">
                  Password
                </Label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => setIsForgotPassOpen(true)}
                    className="text-xs text-primary hover:underline font-medium transition-colors"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signup' ? 6 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 pr-10 rounded-lg text-sm bg-background border-border focus-visible:ring-primary/30"
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === 'signup' && (
                <p className="text-[11px] text-muted-foreground pt-0.5">
                  Must be at least 6 characters long.
                </p>
              )}
            </div>

            <Button
              className="w-full h-10 mt-2 rounded-lg font-medium text-sm shadow-xs transition-all"
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="mr-2 h-4 w-4" />
              )}
              {mode === 'signin' ? 'Sign In' : 'Create Account'}
            </Button>
          </form>
            </>
          )}

          {/* Footer note */}
          <p className="mt-6 text-center text-xs text-muted-foreground leading-relaxed">
            By continuing, you agree to CodeNote&apos;s{' '}
            <a
              href="#"
              className="text-foreground hover:underline font-medium"
              onClick={(e) => e.preventDefault()}
            >
              Terms of Service
            </a>{' '}
            and{' '}
            <a
              href="#"
              className="text-foreground hover:underline font-medium"
              onClick={(e) => e.preventDefault()}
            >
              Privacy Policy
            </a>
            .
          </p>
        </div>

        {/* Mobile legal bottom */}
        <div className="lg:hidden text-center pt-6 text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} CodeNote.
        </div>
      </div>

      <ForgotPasswordDialog isOpen={isForgotPassOpen} onOpenChange={setIsForgotPassOpen} />
    </div>
  );
}
