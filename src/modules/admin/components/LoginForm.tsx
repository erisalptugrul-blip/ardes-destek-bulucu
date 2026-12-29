"use client";

import { useActionState } from "react";
import { Button } from "@/shared/ui";
import { loginAction, type LoginState } from "../actions";

export function LoginForm({ next, disabled }: { next: string; disabled: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="secret" className="text-sm font-medium text-slate-800">
          Yönetici şifresi
        </label>
        <input
          id="secret"
          name="secret"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          disabled={disabled}
          className="mt-1.5 block w-full rounded-lg border-0 px-3.5 py-2.5 ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100"
          aria-invalid={!!state.error}
          aria-describedby={state.error ? "login-error" : undefined}
        />
      </div>
      {state.error && (
        <p id="login-error" role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-rose-200">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending || disabled} className="w-full">
        {pending ? "Kontrol ediliyor…" : "Giriş yap"}
      </Button>
    </form>
  );
}
