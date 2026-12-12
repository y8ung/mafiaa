import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, KeyRound, LogOut, Shield, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type { AuthStatusPayload } from '../types/roster';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface OwnerAuthModalProps {
  open: boolean;
  lang: Language;
  authStatus: AuthStatusPayload;
  onClose: () => void;
  onAuthChanged: () => Promise<AuthStatusPayload | null>;
  onOpenModDesk: () => void;
}

export function OwnerAuthModal({
  open,
  lang,
  authStatus,
  onClose,
  onAuthChanged,
  onOpenModDesk,
}: OwnerAuthModalProps) {
  const copy = getCopy(lang);
  const [connectingDiscord, setConnectingDiscord] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [claimInput, setClaimInput] = useState('');
  const [showPasskeyBox, setShowPasskeyBox] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      setPasscodeInput('');
      setClaimInput('');
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundEngine.playDrawerShift(false);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnectingDiscord(false);
        setErrorMsg(null);
        void onAuthChanged().then((next) => {
          if (next?.isAdmin) {
            triggerHaptic(12);
            soundEngine.playAccessGranted();
            onOpenModDesk();
            onClose();
          }
        });
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingDiscord(false);
        setErrorMsg(
          typeof event.data.error === 'string' ? event.data.error : 'Discord authentication failed.',
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onAuthChanged, onClose, onOpenModDesk]);

  const handleDiscordLogin = async () => {
    setErrorMsg(null);
    setConnectingDiscord(true);
    triggerHaptic(6);
    soundEngine.playTapDetent();

    try {
      const res = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Unable to start Discord OAuth');
      }

      const popup = window.open(data.url, 'discord_oauth_popup', 'width=540,height=720');
      if (!popup) {
        setConnectingDiscord(false);
        setErrorMsg('Please allow popups for this site to verify with Discord.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingDiscord(false);
        try {
          const next = await onAuthChanged();
          if (next?.isAdmin) {
            triggerHaptic(12);
            soundEngine.playAccessGranted();
            onOpenModDesk();
            onClose();
          }
        } catch {
          // Ignore transient polling error
        }
      }, 500);
    } catch (err) {
      setConnectingDiscord(false);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Discord OAuth');
    }
  };

  const handlePasscodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim() || submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/passcode', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Invalid owner passkey.');
      }
      setPasscodeInput('');
      await onAuthChanged();
      triggerHaptic(12);
      soundEngine.playAccessGranted();
      onOpenModDesk();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid owner passkey.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!claimInput.trim() || submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/claim-admin', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: claimInput }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Unable to set passkey.');
      }
      setClaimInput('');
      await onAuthChanged();
      triggerHaptic(12);
      soundEngine.playAccessGranted();
      onOpenModDesk();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to set passkey.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
      await onAuthChanged();
      triggerHaptic(6);
      soundEngine.playTapDetent();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const roleLabel =
    authStatus.user?.adminRole === 'owner'
      ? copy.authRoleOwner
      : authStatus.user?.adminRole === 'admin'
        ? copy.authRoleAdmin
        : copy.authRolePasskey;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="owner-auth-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => {
            soundEngine.playDrawerShift(false);
            onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="owner-auth-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-md overflow-y-auto border border-neutral-300 bg-white p-5 text-neutral-950 shadow-2xl dark:border-neutral-800 dark:bg-[#0e0e10] dark:text-neutral-100 sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800">
              <div>
                <p className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-neutral-600 uppercase dark:text-neutral-400">
                  <Shield className="h-3 w-3" aria-hidden="true" />
                  <span>{copy.ownerAccessLabel}</span>
                </p>
                <h2
                  id="owner-auth-title"
                  className="mt-1 font-display text-2xl font-semibold text-neutral-950 dark:text-white"
                >
                  {copy.authModalTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {copy.authModalSubheading}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playDrawerShift(false);
                  onClose();
                }}
                aria-label={copy.closeModalLabel}
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-neutral-300 text-neutral-600 transition-colors hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-400 dark:hover:border-white dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Signed-in Admin State */}
              {authStatus.connected && authStatus.isAdmin && authStatus.user && (
                <div className="space-y-4 border border-neutral-300 bg-neutral-50/80 p-4 dark:border-neutral-800 dark:bg-neutral-950/70">
                  <div className="flex items-center gap-3">
                    {authStatus.user.avatarUrl ? (
                      <img
                        src={authStatus.user.avatarUrl}
                        alt={authStatus.user.displayName}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 rounded-full border border-neutral-300 object-cover grayscale contrast-125 dark:border-neutral-700"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-900 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950">
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p dir="auto" className="truncate font-display text-lg font-semibold text-neutral-950 dark:text-white">
                        {authStatus.user.displayName}
                      </p>
                      <p className="font-mono text-[10.5px] tracking-wider text-neutral-600 uppercase dark:text-neutral-400">
                        {copy.authSignedInAs(`@${authStatus.user.username}`, roleLabel)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <PhysicalButton
                      onClick={() => {
                        triggerHaptic(7);
                        soundEngine.playTapDetent();
                        onOpenModDesk();
                        onClose();
                      }}
                      className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-2 border border-neutral-950 bg-neutral-950 px-4 py-2 font-mono text-[11px] font-medium tracking-wider text-white uppercase transition-opacity hover:opacity-90 dark:border-white dark:bg-white dark:text-neutral-950"
                    >
                      <span className="relative z-10">{copy.authOpenModDesk}</span>
                      <ArrowRight className="relative z-10 h-3.5 w-3.5" />
                    </PhysicalButton>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleLogout()}
                      className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 border border-neutral-300 px-3.5 py-2 font-mono text-[11px] tracking-wider text-neutral-700 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{copy.authSignOut}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Signed-in Non-Admin Discord User */}
              {authStatus.connected && !authStatus.isAdmin && authStatus.user && (
                <div className="space-y-3 border border-neutral-300 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950/60">
                  <div className="flex items-start gap-2.5 text-neutral-800 dark:text-neutral-200">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="space-y-1">
                      <p className="font-mono text-[11px] font-medium uppercase">
                        @{authStatus.user.username}
                      </p>
                      <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                        {copy.authDeniedMessage}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleLogout()}
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 border border-neutral-300 px-3 py-1.5 font-mono text-[10.5px] tracking-wider text-neutral-700 uppercase transition-colors hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>{copy.authSignOut}</span>
                  </button>
                </div>
              )}

              {/* Login Options when not verified as admin */}
              {!authStatus.isAdmin && (
                <>
                  {/* Primary: Discord OAuth2 */}
                  <div className="space-y-2">
                    {authStatus.discordOAuthConfigured ? (
                      <PhysicalButton
                        onClick={() => void handleDiscordLogin()}
                        disabled={connectingDiscord}
                        className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 border border-neutral-950 bg-neutral-950 px-4 py-2.5 font-mono text-xs font-medium tracking-wider text-white uppercase transition-opacity hover:opacity-90 disabled:opacity-60 dark:border-white dark:bg-white dark:text-neutral-950"
                      >
                        <Shield className="relative z-10 h-3.5 w-3.5" />
                        <span className="relative z-10">
                          {connectingDiscord ? copy.authDiscordConnecting : copy.authDiscordSignIn}
                        </span>
                      </PhysicalButton>
                    ) : (
                      <p className="border border-neutral-200 px-3.5 py-2.5 font-mono text-[10.5px] leading-relaxed text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                        {copy.authDiscordUnavailable}
                      </p>
                    )}
                  </div>

                  {/* Secondary: First-run claim or Owner Passkey */}
                  {authStatus.canClaimFirstAdmin ? (
                    <form
                      onSubmit={(e) => void handleClaimSubmit(e)}
                      className="space-y-3 border-t border-neutral-200 pt-4 dark:border-neutral-800"
                    >
                      <div>
                        <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-medium tracking-wider text-neutral-900 uppercase dark:text-neutral-200">
                          <KeyRound className="h-3 w-3" />
                          <span>{copy.authClaimTitle}</span>
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                          {copy.authClaimHint}
                        </p>
                      </div>
                      <input
                        type="password"
                        minLength={8}
                        maxLength={128}
                        required
                        value={claimInput}
                        onChange={(e) => setClaimInput(e.target.value)}
                        placeholder={copy.authClaimPlaceholder}
                        className="w-full border border-neutral-300 bg-transparent px-3 py-2.5 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                      />
                      <button
                        type="submit"
                        disabled={submitting || claimInput.trim().length < 8}
                        className="w-full cursor-pointer border border-neutral-900 px-4 py-2.5 font-mono text-[11px] font-medium tracking-wider text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white disabled:opacity-45 dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
                      >
                        {copy.authClaimSubmit}
                      </button>
                    </form>
                  ) : authStatus.passcodeConfigured ? (
                    <div className="border-t border-neutral-200 pt-4 dark:border-neutral-800">
                      {!showPasskeyBox && authStatus.discordOAuthConfigured ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playTapDetent();
                            setShowPasskeyBox(true);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[10.5px] tracking-wider text-neutral-600 uppercase underline decoration-neutral-400 underline-offset-4 transition-colors hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                        >
                          <KeyRound className="h-3 w-3" />
                          <span>{copy.authPasskeyToggle}</span>
                        </button>
                      ) : (
                        <form onSubmit={(e) => void handlePasscodeSubmit(e)} className="space-y-3">
                          <label className="block space-y-1.5">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-wider text-neutral-700 uppercase dark:text-neutral-300">
                              <KeyRound className="h-3 w-3" />
                              <span>{copy.authPasskeyLabel}</span>
                            </span>
                            <input
                              type="password"
                              required
                              value={passcodeInput}
                              onChange={(e) => setPasscodeInput(e.target.value)}
                              placeholder={copy.authPasskeyPlaceholder}
                              className="w-full border border-neutral-300 bg-transparent px-3 py-2.5 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                            />
                          </label>
                          <button
                            type="submit"
                            disabled={submitting || !passcodeInput.trim()}
                            className="w-full cursor-pointer border border-neutral-900 px-4 py-2.5 font-mono text-[11px] font-medium tracking-wider text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white disabled:opacity-45 dark:border-neutral-300 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
                          >
                            {copy.authPasskeySubmit}
                          </button>
                        </form>
                      )}
                    </div>
                  ) : null}
                </>
              )}

              {errorMsg && (
                <p
                  role="alert"
                  className="border border-neutral-900/40 bg-neutral-100 px-3 py-2 font-mono text-[11px] text-neutral-950 dark:border-white/35 dark:bg-neutral-900 dark:text-white"
                >
                  {errorMsg}
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
