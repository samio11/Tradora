"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, MailPlus } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/shared/AuthShell";
import { Button } from "@/components/ui/button";
import { useUser } from "@/context/UserContext";
import { getErrorMessage, useAcceptInvitationMutation } from "@/store/api/tradoraApi";

function AcceptInvitationInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const router = useRouter();
  const { user, isLoading: userLoading } = useUser();
  const [acceptInvite, { isLoading }] = useAcceptInvitationMutation();
  const [accepted, setAccepted] = useState(false);

  const handleAccept = async () => {
    try {
      await acceptInvite({ token }).unwrap();
      setAccepted(true);
      toast.success("Invitation accepted! Redirecting to dashboard...");
      setTimeout(() => router.push("/dashboard"), 1000);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to accept invitation"));
    }
  };

  return (
    <AuthShell title="Team Invitation" subtitle="Join your team workspace on Tradora.">
      {accepted ? (
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-success/10 text-success ring-1 ring-inset ring-success/20">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <p className="text-sm text-muted-foreground">Invitation accepted! Redirecting...</p>
        </div>
      ) : userLoading ? (
        <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Checking session...
        </div>
      ) : !user ? (
        <div className="space-y-4 text-sm text-muted-foreground">
          <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/40 p-3.5">
            <MailPlus className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p>Sign in with the invited email address to accept this invitation.</p>
          </div>
          <Button asChild className="w-full">
            <Link
              href={`/login?redirectPath=${encodeURIComponent(`/accept-invitation?token=${token}`)}`}
            >
              Sign In to Accept
            </Link>
          </Button>
        </div>
      ) : (
        <Button onClick={() => void handleAccept()} disabled={isLoading || !token} className="w-full">
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Accept &amp; Join Organization
        </Button>
      )}
    </AuthShell>
  );
}

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <AcceptInvitationInner />
    </Suspense>
  );
}
