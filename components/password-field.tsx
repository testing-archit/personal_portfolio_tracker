"use client";

import { useState } from "react";

export function PasswordField() {
  const [shown, setShown] = useState(false);
  return (
    <div className="password">
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type={shown ? "text" : "password"} required autoComplete="current-password" autoCapitalize="none" />
      <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown}>{shown ? "Hide" : "Show"}</button>
    </div>
  );
}
