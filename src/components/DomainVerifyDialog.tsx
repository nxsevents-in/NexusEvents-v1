import { useEffect, useState } from "react"
import { Loader2, MailCheck } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { useToast } from "@/components/ui/use-toast"
import {
  emailPassesDomainGate,
  sendDomainOtp,
  verifyDomainOtp,
} from "@/utils/nexusRepository"

interface DomainVerifyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The Nexus's allowed email domains — the entered email must match one. */
  gateDomains: string[]
  /** Called with the verified address once the OTP check succeeds. */
  onVerified: (email: string) => void
}

/**
 * Two-step dialog that proves a user owns an email on one of `gateDomains`:
 * enter the address → receive a 6-digit code by email → confirm it. On success
 * the address is recorded server-side (user_verified_emails) and returned via
 * onVerified so the caller can unblock the gated action (e.g. joining a Nexus).
 */
export function DomainVerifyDialog({
  open,
  onOpenChange,
  gateDomains,
  onVerified,
}: DomainVerifyDialogProps) {
  const { toast } = useToast()
  const [step, setStep] = useState<"email" | "code">("email")
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [resendIn, setResendIn] = useState(0)

  // Reset everything whenever the dialog is (re)opened.
  useEffect(() => {
    if (open) {
      setStep("email")
      setEmail("")
      setCode("")
      setBusy(false)
      setResendIn(0)
    }
  }, [open])

  // Resend cooldown ticker.
  useEffect(() => {
    if (resendIn <= 0) return
    const t = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [resendIn])

  const domainOk = emailPassesDomainGate(email, gateDomains)
  const domainsLabel = gateDomains.join(", ")

  const handleSend = async () => {
    if (!domainOk) {
      toast({
        title: "Wrong domain",
        description: `Use an email ending in ${domainsLabel}.`,
        variant: "destructive",
      })
      return
    }
    try {
      setBusy(true)
      await sendDomainOtp(email.trim().toLowerCase())
      setStep("code")
      setResendIn(30)
      toast({ title: "Code sent", description: `Check ${email} for a 6-digit code.` })
    } catch (err) {
      toast({
        title: "Couldn't send code",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setBusy(false)
    }
  }

  const handleVerify = async (value: string) => {
    try {
      setBusy(true)
      await verifyDomainOtp(email.trim().toLowerCase(), value)
      toast({ title: "Email verified", description: `${email} is now linked to your account.` })
      onVerified(email.trim().toLowerCase())
      onOpenChange(false)
    } catch (err) {
      setCode("")
      toast({
        title: "Verification failed",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MailCheck className="w-5 h-5 text-[#3b9eff]" />
            Verify a {domainsLabel} email
          </DialogTitle>
          <DialogDescription>
            {step === "email"
              ? `This community is restricted to ${domainsLabel}. Verify an eligible address to join — it doesn't have to be your login email.`
              : `Enter the 6-digit code we sent to ${email}.`}
          </DialogDescription>
        </DialogHeader>

        {step === "email" ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="verify-email" className="text-sm text-[#a1a4a5]">
                Email address
              </label>
              <Input
                id="verify-email"
                type="email"
                autoFocus
                placeholder={`you@${gateDomains[0] ?? "example.edu"}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && domainOk && !busy) handleSend()
                }}
                className="glass-input text-[#f0f0f0] placeholder:text-[#6e727a] border-0"
              />
              {email.length > 0 && !domainOk && (
                <p className="text-xs text-amber-400">Must end in {domainsLabel}.</p>
              )}
            </div>
            <Button
              variant="liquidGlass"
              className="w-full"
              onClick={handleSend}
              disabled={!domainOk || busy}
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send code"}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-center">
              <InputOTP
                maxLength={6}
                value={code}
                onChange={(v) => {
                  setCode(v)
                  if (v.length === 6 && !busy) handleVerify(v)
                }}
                disabled={busy}
              >
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <InputOTPSlot key={i} index={i} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                className="text-[#a1a4a5] hover:text-[#f0f0f0]"
                onClick={() => setStep("email")}
                disabled={busy}
              >
                ← Change email
              </button>
              <button
                type="button"
                className="text-[#3b9eff] disabled:text-[#6e727a] disabled:cursor-not-allowed"
                onClick={handleSend}
                disabled={busy || resendIn > 0}
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
              </button>
            </div>
            {busy && (
              <div className="flex items-center justify-center gap-2 text-sm text-[#a1a4a5]">
                <Loader2 className="w-4 h-4 animate-spin" /> Verifying…
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
