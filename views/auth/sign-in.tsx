"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { completePasswordReset } from "@/controllers/account-controls";
import { sendSignInCode, signInAction, signInWithCode } from "@/controllers/auth";
import { BrandLogo } from "@/views/brand/logo";
import { Button } from "@/views/ui/button";
import { Input } from "@/views/ui/input";
import { Label } from "@/views/ui/label";

export function SignIn() {
  return (
    <Suspense fallback={null}>
      <SignInGate />
    </Suspense>
  );
}

function SignInGate() {
  const token = useSearchParams().get("token");
  if (token) return <ResetForm token={token} />;
  return <SignInForm />;
}

function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");

  return (
    <main className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1.05fr)_minmax(22rem,0.95fr)]">
      <section className="flex flex-col justify-between bg-[#11174a] px-8 py-10 text-[#f7f5f1]">
        <BrandLogo className="h-20 w-auto shrink-0 self-start object-contain brightness-0 invert" />
        <div className="max-w-md space-y-4 py-12">
          <span className="block h-px w-12 bg-[#bb8643]" />
          <h1 className="font-serif text-4xl font-normal tracking-tight text-balance">Choose a new password</h1>
          <p className="text-sm leading-relaxed text-white/70">Use a password you have not used here before.</p>
        </div>
        <p className="text-sm text-white/50">Mattel Infrastructures</p>
      </section>
      <form
        className="flex w-full flex-col justify-center gap-4 px-8 py-12 sm:px-14"
        onSubmit={(event) => {
          event.preventDefault();
          void (async () => {
            const result = await completePasswordReset(token, password);
            setNotice(result.message);
            if (result.success) router.replace("/");
          })();
        }}
      >
        <h1 className="font-serif text-3xl font-normal tracking-tight">Choose a new password</h1>
        <Input aria-label="New password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <Button type="submit" className="w-full">Update password</Button>
        {notice ? <p className="text-sm text-muted-foreground">{notice}</p> : null}
      </form>
    </main>
  );
}

function SignInForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeOk, setNoticeOk] = useState(false);
  const [pending, setPending] = useState(false);

  async function emailCode() {
    setPending(true);
    setNotice("");
    setNoticeOk(false);
    try {
      const result = await sendSignInCode(username);
      setNotice(result.message);
      setNoticeOk(result.ok);
      if (result.ok) setCodeSent(true);
    } catch {
      setNotice("The code could not be sent.");
    } finally {
      setPending(false);
    }
  }

  async function signInByCode() {
    setPending(true);
    setNotice("");
    setNoticeOk(false);
    try {
      const result = await signInWithCode(username, code);
      if (result.ok) {
        window.location.assign("/");
        return;
      }
      setNotice(result.message);
    } catch {
      setNotice("Sign in could not be completed. Check the database connection on the server.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1.05fr)_minmax(22rem,0.95fr)]">
      <section className="flex flex-col justify-between bg-[#11174a] px-8 py-10 text-[#f7f5f1]">
        <BrandLogo className="h-20 w-auto shrink-0 self-start object-contain brightness-0 invert" />
        <div className="max-w-md space-y-4 py-12">
          <span className="block h-px w-12 bg-[#bb8643]" />
          <h1 className="font-serif text-4xl font-normal tracking-tight text-balance">Mattel Infrastructures</h1>
          <p className="text-sm leading-relaxed text-white/70">The office for sites, people, and payments.</p>
        </div>
        <p className="text-sm text-white/50">Sign in to continue</p>
      </section>
      <form
        className="flex w-full flex-col justify-center gap-4 px-8 py-12 sm:px-14"
        onSubmit={(event) => {
          event.preventDefault();
          void (async () => {
            setPending(true);
            setNotice("");
            setNoticeOk(false);
            try {
              const result = await signInAction(username, password);
              if (result.ok) {
                window.location.assign("/");
                return;
              }
              setNotice(result.message);
            } catch {
              setNotice("Sign in could not be completed. Check the database connection on the server.");
            } finally {
              setPending(false);
            }
          })();
        }}
      >
        <h1 className="font-serif text-3xl font-normal tracking-tight">Sign in</h1>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          Use the email on your account.
        </p>
        <label className="block space-y-1 text-sm">
          <Label htmlFor="username">Email</Label>
          <Input id="username" type="email" autoComplete="email" value={username} onChange={(event) => setUsername(event.target.value)} />
        </label>
        <label className="block space-y-1 text-sm">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Signing in" : "Sign in"}
        </Button>
        <button type="button" className="text-left text-sm text-primary" disabled={pending} onClick={() => void emailCode()}>
          Email me a code
        </button>
        {codeSent ? (
          <div className="space-y-3">
            <label className="block space-y-1 text-sm">
              <Label htmlFor="code">Code</Label>
              <Input id="code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} />
            </label>
            <Button type="button" variant="outline" className="w-full" disabled={pending} onClick={() => void signInByCode()}>
              Sign in with code
            </Button>
          </div>
        ) : null}
        {notice ? <p className={noticeOk ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>{notice}</p> : null}
      </form>
    </main>
  );
}
