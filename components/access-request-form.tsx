"use client";

import { useState } from "react";
import { Mail, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AccessRequestForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function requestAccessLink() {
    setIsLoading(true);
    setStatus(null);

    try {
      const response = await fetch("/api/access/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });

      const payload = (await response.json()) as { message?: string; error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Could not request access link");
      }

      setStatus(payload.message ?? "If your email has an active purchase, an access link is on its way.");
      setEmail("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not request access link");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-[#30363d] bg-[#161b22] p-5">
      <p className="text-sm font-semibold text-[#e6edf3]">Already purchased?</p>
      <p className="text-sm text-[#8b949e]">Enter your checkout email and we will send a fresh dashboard access link.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@yourdomain.com"
          type="email"
        />
        <Button disabled={isLoading || email.trim().length === 0} onClick={requestAccessLink}>
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Sending
            </>
          ) : (
            <>
              <Mail className="mr-2 h-4 w-4" />
              Send link
            </>
          )}
        </Button>
      </div>
      {status ? <p className="text-xs text-[#8b949e]">{status}</p> : null}
    </div>
  );
}
