import { useEffect, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { Award, Check, Copy, Download, Share2, UserCheck, X } from 'lucide-react';
import { useGraphics } from '../context/GraphicsContext';
import { getCopy, type Language } from '../i18n';
import type { SyndicateMember } from '../types/roster';
import { formatVoiceDuration } from '../utils/formatVoice';
import { getMemberHonors, type HonorId } from '../utils/memberHonors';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';
import fedoraSeal from '../assets/images/mafia_fedora_seal_1796937278161.jpg';

interface MemberCredentialModalProps {
  member: SyndicateMember | null;
  lang: Language;
  guildName?: string;
  claimedMemberId?: string | null;
  salutesCount?: number;
  onToggleClaimSelf?: (memberId: string) => void;
  onSaluteMember?: (memberId: string) => Promise<void> | void;
  onClose: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatDate(iso: string | null, lang: Language): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getDaysSince(iso: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function MemberCredentialModal({
  member,
  lang,
  guildName = 'Mafia Family',
  claimedMemberId = null,
  salutesCount = 0,
  onToggleClaimSelf,
  onSaluteMember,
  onClose,
}: MemberCredentialModalProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const { features } = useGraphics();
  const enable3D = !prefersReducedMotion && features.tiltAndSensors;
  const enableSpotlights = !prefersReducedMotion && features.pointerEffects === 'full';

  const [paperTheme, setPaperTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });
  const [isDownloading, setIsDownloading] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSaluting, setIsSaluting] = useState(false);
  const [salutedThisOpen, setSalutedThisOpen] = useState(false);
  const [stampCount, setStampCount] = useState(0);

  const rawRotX = useMotionValue(0);
  const rawRotY = useMotionValue(0);
  const rawGlowX = useMotionValue(50);
  const rawGlowY = useMotionValue(50);
  const smoothRotX = useSpring(rawRotX, { stiffness: 220, damping: 24 });
  const smoothRotY = useSpring(rawRotY, { stiffness: 220, damping: 24 });
  const sheenBg = useMotionTemplate`radial-gradient(360px circle at ${rawGlowX}% ${rawGlowY}%, ${
    paperTheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(12,12,10,0.06)'
  }, transparent 70%)`;

  useEffect(() => {
    setStampCount(0);
    setSalutedThisOpen(false);
    setCopiedLink(false);
    rawRotX.set(0);
    rawRotY.set(0);
  }, [member?.id, rawRotX, rawRotY]);

  const handleCardPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!enable3D && !enableSpotlights) return;
    if (e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    if (enable3D) {
      rawRotX.set((0.5 - ny) * 6.5);
      rawRotY.set((nx - 0.5) * 8);
    }
    if (enableSpotlights) {
      rawGlowX.set(nx * 100);
      rawGlowY.set(ny * 100);
    }
  };

  const handleCardPointerLeave = () => {
    rawRotX.set(0);
    rawRotY.set(0);
    rawGlowX.set(50);
    rawGlowY.set(50);
  };

  useEffect(() => {
    if (!member) return;
    const html = document.documentElement;
    const body = document.body;
    html.classList.add('overflow-hidden');
    body.classList.add('overflow-hidden');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        soundEngine.playDrawerShift(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      html.classList.remove('overflow-hidden');
      body.classList.remove('overflow-hidden');
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [member, onClose]);

  if (typeof document === 'undefined') return null;

  const accessionNumber = member ? `ACC. ${member.id.slice(-8)}` : '';
  const totalMsgs = member
    ? member.messagesTotal ?? member.messagesMonth ?? member.messagesWeek ?? member.messagesToday ?? 0
    : 0;
  const totalVoiceMins = member
    ? member.voiceMinutesTotal ??
      member.voiceMinutesMonth ??
      member.voiceMinutesWeek ??
      member.voiceMinutesToday ??
      0
    : 0;
  const tenureDays = member ? getDaysSince(member.joinedAt) : 0;

  const handleCopySummary = async () => {
    if (!member) return;
    const lines = [
      `${copy.title} — ${copy.credentialTitle}`,
      `${accessionNumber}`,
      `${member.displayName} (@${member.username})`,
      `${copy.ranksLabel}: ${member.roles.length > 0 ? member.roles.join(' · ') : member.primaryRole}`,
      `${copy.joinedDateLabel}: ${formatDate(member.joinedAt, lang)} (${copy.daysTenureLabel(tenureDays)})`,
      `${copy.credentialMessagesLabel}: ${totalMsgs.toLocaleString()} · ${copy.credentialVoiceLabel}: ${formatVoiceDuration(totalVoiceMins, lang)}`,
    ].join('\n');

    let ok = false;
    try {
      await navigator.clipboard.writeText(lines);
      ok = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = lines;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        ok = document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (ok) {
      triggerHaptic(8);
      soundEngine.playCopyChime();
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1800);
    }
  };

  const handleDownloadPng = async () => {
    if (!member || isDownloading) return;
    setIsDownloading(true);
    triggerHaptic(12);
    soundEngine.playWaxSealPress();

    try {
      const width = 1200;
      const height = 740;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const isDark = paperTheme === 'dark';
      const bg = isDark ? '#0d0d10' : '#fbfaf6';
      const fg = isDark ? '#f5f5f4' : '#0a0a0a';
      const muted = isDark ? '#a3a3a3' : '#525252';
      const hairline = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(10,10,10,0.16)';
      const border = isDark ? 'rgba(255,255,255,0.34)' : 'rgba(10,10,10,0.34)';

      // Background surface
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle ruled ledger lines
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(10,10,10,0.03)';
      ctx.lineWidth = 1;
      for (let y = 40; y < height; y += 36) {
        ctx.beginPath();
        ctx.moveTo(40, y);
        ctx.lineTo(width - 40, y);
        ctx.stroke();
      }

      // Outer double frame
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.strokeRect(32, 32, width - 64, height - 64);

      ctx.strokeStyle = hairline;
      ctx.lineWidth = 1;
      ctx.strokeRect(46, 46, width - 92, height - 92);

      // Header metadata
      ctx.fillStyle = muted;
      ctx.font = '500 18px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${guildName.toUpperCase()}  ·  MAFIAREGISTRY`, 78, 96);

      ctx.textAlign = 'right';
      ctx.fillText(accessionNumber, width - 78, 96);

      // Divider
      ctx.strokeStyle = hairline;
      ctx.beginPath();
      ctx.moveTo(78, 122);
      ctx.lineTo(width - 78, 122);
      ctx.stroke();

      // Avatar or monogram circle
      const avatarX = 166;
      const avatarY = 262;
      const avatarR = 82;
      const avatarImg = member.avatarUrl ? await loadImageSafe(member.avatarUrl) : null;

      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      if (avatarImg) {
        ctx.filter = 'grayscale(100%) contrast(118%)';
        ctx.drawImage(avatarImg, avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
      } else {
        ctx.fillStyle = fg;
        ctx.fillRect(avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
        ctx.fillStyle = bg;
        ctx.font = '600 54px "Cormorant Garamond", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getInitials(member.displayName), avatarX, avatarY + 2);
      }
      ctx.restore();

      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, avatarR + 6, 0, Math.PI * 2);
      ctx.stroke();

      // Member Identity
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = muted;
      ctx.font = '500 17px "IBM Plex Mono", monospace';
      ctx.fillText(member.primaryRole.toUpperCase(), 292, 206);

      ctx.fillStyle = fg;
      ctx.font = '600 56px "Cormorant Garamond", Georgia, serif';
      const displayTitle =
        member.displayName.length > 26
          ? `${member.displayName.slice(0, 25)}…`
          : member.displayName;
      ctx.fillText(displayTitle, 292, 272);

      ctx.fillStyle = muted;
      ctx.font = '400 22px "IBM Plex Mono", monospace';
      ctx.fillText(`@${member.username}`, 292, 314);

      if (member.roles.length > 0) {
        ctx.fillStyle = muted;
        ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
        const rolesLine = member.roles.slice(0, 5).join('  ·  ');
        ctx.fillText(rolesLine, 292, 354);
      }

      // Metrics strip divider
      ctx.strokeStyle = hairline;
      ctx.beginPath();
      ctx.moveTo(78, 412);
      ctx.lineTo(width - 78, 412);
      ctx.stroke();

      const statsCols = [
        { label: copy.joinedDateLabel.toUpperCase(), val: formatDate(member.joinedAt, 'en') },
        { label: copy.credentialTenureLabel.toUpperCase(), val: `${tenureDays} DAYS` },
        { label: copy.credentialMessagesLabel.toUpperCase(), val: totalMsgs.toLocaleString() },
        { label: copy.credentialVoiceLabel.toUpperCase(), val: formatVoiceDuration(totalVoiceMins, 'en') },
      ];

      const colW = (width - 156) / 4;
      statsCols.forEach((col, i) => {
        const cx = 78 + colW * i;
        ctx.fillStyle = muted;
        ctx.font = '500 15px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(col.label, cx, 460);

        ctx.fillStyle = fg;
        ctx.font = '600 32px "Cormorant Garamond", Georgia, serif';
        ctx.fillText(col.val, cx, 504);

        if (i < 3) {
          ctx.strokeStyle = hairline;
          ctx.beginPath();
          ctx.moveTo(cx + colW - 24, 434);
          ctx.lineTo(cx + colW - 24, 520);
          ctx.stroke();
        }
      });

      ctx.strokeStyle = hairline;
      ctx.beginPath();
      ctx.moveTo(78, 548);
      ctx.lineTo(width - 78, 548);
      ctx.stroke();

      // Wax Seal Stamp in bottom right
      const sealImg = await loadImageSafe(fedoraSeal);
      const sealX = width - 152;
      const sealY = 618;
      const sealR = 52;
      if (sealImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(sealX, sealY, sealR, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.filter = 'grayscale(100%) contrast(125%)';
        ctx.drawImage(sealImg, sealX - sealR, sealY - sealR, sealR * 2, sealR * 2);
        ctx.restore();
        ctx.strokeStyle = border;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sealX, sealY, sealR + 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Footer signature & ID
      ctx.fillStyle = muted;
      ctx.font = '500 15px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`DISCORD ID: ${member.id}`, 78, 608);
      ctx.fillText(copy.credentialSealCaption.toUpperCase(), 78, 638);

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `mafiaregistry-${member.username || member.id}.png`;
      link.href = url;
      link.click();
    } finally {
      setIsDownloading(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {member && (
        <motion.div
          key="credential-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => {
            soundEngine.playDrawerShift(false);
            onClose();
          }}
          onWheel={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[80] flex items-center justify-center overflow-hidden overscroll-contain bg-black/65 p-3 backdrop-blur-xs sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={copy.credentialTitle}
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-xl border border-neutral-400/80 bg-[#f6f5ef] p-4 text-neutral-950 shadow-[0_28px_80px_rgba(0,0,0,0.45)] dark:border-neutral-700 dark:bg-[#0b0b0e] dark:text-white sm:p-6"
          >
            {/* Modal Toolbar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-300/80 pb-3 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[10.5px] tracking-[0.16em] text-neutral-700 uppercase dark:text-neutral-300">
                  {copy.credentialTitle}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="dock-tray">
                  {(['light', 'dark'] as const).map((finish) => (
                    <button
                      key={finish}
                      type="button"
                      onClick={() => {
                        soundEngine.playBrassDetent(finish === 'light' ? 1 : 0);
                        setPaperTheme(finish);
                      }}
                      className={`dock-key cursor-pointer px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase ${
                        paperTheme === finish
                          ? 'dock-key-pill-active text-white dark:text-neutral-950'
                          : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      {finish === 'light' ? copy.credentialPaperLight : copy.credentialPaperDark}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playDrawerShift(false);
                    onClose();
                  }}
                  aria-label={copy.closeModalLabel}
                  title={copy.closeModalLabel}
                  className="btn-keycap h-8 w-8 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Archival Credential Specimen */}
            <motion.div
              onPointerMove={handleCardPointerMove}
              onPointerLeave={handleCardPointerLeave}
              onPointerCancel={handleCardPointerLeave}
              style={
                enable3D
                  ? {
                      rotateX: smoothRotX,
                      rotateY: smoothRotY,
                      transformPerspective: 1100,
                    }
                  : undefined
              }
              className={`group/card relative overflow-hidden border p-5 transition-colors sm:p-7 ${
                paperTheme === 'dark'
                  ? 'border-neutral-700 bg-[#0d0d10] text-neutral-100'
                  : 'border-neutral-300 bg-[#fbfaf6] text-neutral-950'
              }`}
            >
              {enableSpotlights && (
                <motion.span
                  aria-hidden="true"
                  style={{ backgroundImage: sheenBg }}
                  className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover/card:opacity-100"
                />
              )}
              {/* Hairline corner registration marks */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2 left-2 h-2.5 w-2.5 border-t border-l border-current opacity-35"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2 right-2 h-2.5 w-2.5 border-t border-r border-current opacity-35"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b border-l border-current opacity-35"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2 bottom-2 h-2.5 w-2.5 border-r border-b border-current opacity-35"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/15 pb-3 font-mono text-[10px] tracking-[0.16em] uppercase opacity-70">
                <span>
                  {guildName} · {copy.title}
                </span>
                <span className="tabular-nums">
                  {copy.credentialAccessionPrefix} {member.id.slice(-8)}
                </span>
              </div>

              <div className="mt-5 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                {member.avatarUrl ? (
                  <img
                    src={member.avatarUrl}
                    alt={member.displayName}
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 shrink-0 rounded-full border border-current/25 object-cover grayscale contrast-125 sm:h-24 sm:w-24"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full border font-display text-2xl font-semibold sm:h-24 sm:w-24 ${
                      paperTheme === 'dark'
                        ? 'border-neutral-300 bg-white text-neutral-950'
                        : 'border-neutral-900 bg-neutral-950 text-white'
                    }`}
                  >
                    {getInitials(member.displayName)}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10.5px] tracking-[0.16em] uppercase opacity-70">
                    {member.primaryRole}
                  </p>
                  <h3
                    dir="auto"
                    className="mt-0.5 truncate font-display text-3xl font-semibold tracking-tight sm:text-4xl"
                  >
                    {member.displayName}
                  </h3>
                  <p dir="ltr" className="mt-0.5 font-mono text-xs opacity-70">
                    @{member.username}
                  </p>
                  {member.roles.length > 0 && (
                    <p dir="auto" className="mt-2 text-xs opacity-80">
                      {member.roles.join(' · ')}
                    </p>
                  )}
                  {(() => {
                    const honors = getMemberHonors(member);
                    if (honors.length === 0) return null;
                    const labelFor = (id: HonorId) => {
                      switch (id) {
                        case 'high_council':
                          return copy.honorHighCouncil;
                        case 'veteran':
                          return copy.honorVeteran;
                        case 'voice_sentinel':
                          return copy.honorVoiceSentinel;
                        case 'grand_orator':
                          return copy.honorGrandOrator;
                        case 'live_voice':
                          return copy.honorLiveVoice;
                      }
                    };
                    return (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {honors.map((h) => (
                          <span
                            key={h}
                            className="inline-flex items-center rounded-[2px] border border-current/25 px-2 py-0.5 font-mono text-[9.5px] tracking-wider uppercase"
                          >
                            {labelFor(h)}
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>

              <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-current/15 py-4 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-current/15">
                <div className="sm:px-3 sm:first:ps-0">
                  <dt className="font-mono text-[9.5px] tracking-wider uppercase opacity-65">
                    {copy.joinedDateLabel}
                  </dt>
                  <dd className="mt-1 font-display text-lg font-semibold tabular-nums">
                    {formatDate(member.joinedAt, lang)}
                  </dd>
                </div>
                <div className="sm:px-3">
                  <dt className="font-mono text-[9.5px] tracking-wider uppercase opacity-65">
                    {copy.credentialTenureLabel}
                  </dt>
                  <dd className="mt-1 font-display text-lg font-semibold tabular-nums">
                    {tenureDays} {lang === 'ar' ? 'يوم' : 'days'}
                  </dd>
                </div>
                <div className="sm:px-3">
                  <dt className="font-mono text-[9.5px] tracking-wider uppercase opacity-65">
                    {copy.credentialMessagesLabel}
                  </dt>
                  <dd className="mt-1 font-display text-lg font-semibold tabular-nums">
                    {totalMsgs.toLocaleString()}
                  </dd>
                </div>
                <div className="sm:px-3">
                  <dt className="font-mono text-[9.5px] tracking-wider uppercase opacity-65">
                    {copy.credentialVoiceLabel}
                  </dt>
                  <dd className="mt-1 font-display text-lg font-semibold tabular-nums">
                    {formatVoiceDuration(totalVoiceMins, lang)}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between gap-4">
                <div className="space-y-1 font-mono text-[10px] tracking-wider uppercase opacity-75">
                  <p className="tabular-nums">ID · {member.id}</p>
                  <p>{copy.credentialSealCaption}</p>
                  {stampCount > 0 && (
                    <motion.span
                      key={`cred-verified-${stampCount}`}
                      initial={prefersReducedMotion ? false : { scale: 1.35, opacity: 0, rotate: -6 }}
                      animate={{ scale: 1, opacity: 1, rotate: -2 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                      className="mt-1 inline-flex items-center gap-1 rounded-[2px] border border-current px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.14em]"
                    >
                      <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>{copy.credentialVerifiedBadge}</span>
                    </motion.span>
                  )}
                </div>

                <motion.button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playWaxSealPress();
                    triggerHaptic(14);
                    setStampCount((n) => n + 1);
                  }}
                  whileHover={enable3D ? { scale: 1.07 } : undefined}
                  whileTap={{ scale: 0.84 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 18 }}
                  aria-label={copy.credentialStampHint}
                  title={copy.credentialStampHint}
                  className="relative h-12 w-12 shrink-0 cursor-pointer rounded-full border border-current/35 p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
                >
                  {stampCount > 0 && !prefersReducedMotion && (
                    <motion.span
                      key={`cred-seal-ring-${stampCount}`}
                      aria-hidden="true"
                      initial={{ scale: 0.75, opacity: 0.85 }}
                      animate={{ scale: 2.15, opacity: 0 }}
                      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                      className="pointer-events-none absolute inset-0 rounded-full border border-current/60"
                    />
                  )}
                  <motion.img
                    key={`cred-seal-img-${stampCount}`}
                    initial={
                      stampCount > 0 && !prefersReducedMotion
                        ? { scale: 1.25, rotate: (stampCount * 23 - 15) % 360 }
                        : false
                    }
                    animate={{ scale: 1, rotate: prefersReducedMotion ? 0 : (stampCount * 23) % 360 }}
                    transition={{ type: 'spring', stiffness: 440, damping: 20 }}
                    src={fedoraSeal}
                    alt={copy.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-full object-cover grayscale contrast-125"
                  />
                </motion.button>
              </div>
              {/* Honor Unlock Progress Ledger */}
              <div className="mt-4 border-t border-current/15 pt-3.5">
                <p className="mb-2.5 font-mono text-[9.5px] tracking-[0.14em] uppercase opacity-65">
                  {copy.honorProgressHeading}
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {(
                    [
                      {
                        label: copy.honorVeteran,
                        rule: copy.honorTenureRule(tenureDays, 180),
                        pct: Math.min(100, Math.round((tenureDays / 180) * 100)),
                        done: tenureDays >= 180,
                      },
                      {
                        label: copy.honorVoiceSentinel,
                        rule: copy.honorVoiceRule(totalVoiceMins, 600),
                        pct: Math.min(100, Math.round((totalVoiceMins / 600) * 100)),
                        done: totalVoiceMins >= 600,
                      },
                      {
                        label: copy.honorGrandOrator,
                        rule: copy.honorMsgsRule(totalMsgs, 500),
                        pct: Math.min(100, Math.round((totalMsgs / 500) * 100)),
                        done: totalMsgs >= 500,
                      },
                    ] as const
                  ).map((track) => (
                    <div key={track.label} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 font-mono text-[10px]">
                        <span className="truncate font-semibold">{track.label}</span>
                        <span className="shrink-0 tabular-nums opacity-75">
                          {track.done ? copy.honorUnlockedLabel : `${track.pct}%`}
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-[1px] bg-current/15">
                        <div
                          style={{ width: `${track.pct}%` }}
                          className="h-full bg-current transition-[width] duration-300"
                        />
                      </div>
                      <p className="font-mono text-[9.5px] tabular-nums opacity-65">{track.rule}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* Modal Actions */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {onToggleClaimSelf && (
                  <PhysicalButton
                    onClick={() => {
                      triggerHaptic(8);
                      soundEngine.playPinLatch(claimedMemberId !== member.id);
                      onToggleClaimSelf(member.id);
                    }}
                    magneticStrength={2}
                    tiltStrength={6}
                    soundMode="none"
                    className={`min-h-[40px] cursor-pointer gap-2 px-3.5 py-2 font-mono text-[11px] tracking-wider uppercase ${
                      claimedMemberId === member.id ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    <UserCheck className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">
                      {claimedMemberId === member.id ? copy.unclaimMeLabel : copy.claimMeBtnLabel}
                    </span>
                  </PhysicalButton>
                )}

                {onSaluteMember && (
                  <PhysicalButton
                    disabled={isSaluting}
                    onClick={async () => {
                      if (isSaluting) return;
                      setIsSaluting(true);
                      try {
                        await onSaluteMember(member.id);
                        setSalutedThisOpen(true);
                        setStampCount((c) => c + 1);
                      } finally {
                        setIsSaluting(false);
                      }
                    }}
                    magneticStrength={2}
                    tiltStrength={6}
                    soundMode="none"
                    className={`min-h-[40px] cursor-pointer gap-2 px-3.5 py-2 font-mono text-[11px] tracking-wider uppercase tabular-nums ${
                      salutedThisOpen ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    <Award className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">
                      {salutedThisOpen ? copy.hallSalutedLabel : copy.hallSaluteBtnLabel} · {salutesCount}
                    </span>
                  </PhysicalButton>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <PhysicalButton
                  onClick={async () => {
                    if (typeof window === 'undefined') return;
                    const url = new URL(window.location.href);
                    url.searchParams.set('member', member.id);
                    try {
                      await navigator.clipboard.writeText(url.toString());
                      soundEngine.playCopyChime();
                      triggerHaptic(6);
                      setCopiedLink(true);
                      window.setTimeout(() => setCopiedLink(false), 1600);
                    } catch {
                    }
                  }}
                  magneticStrength={2}
                  tiltStrength={6}
                  hapticMs={6}
                  soundMode="none"
                  className="btn-keycap min-h-[40px] cursor-pointer gap-2 px-3.5 py-2 font-mono text-[11px] tracking-wider uppercase"
                >
                  {copiedLink ? (
                    <>
                      <Check className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{copy.copiedLabel}</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{copy.hallCopyProfileLink}</span>
                    </>
                  )}
                </PhysicalButton>

                <PhysicalButton
                  onClick={() => void handleCopySummary()}
                  magneticStrength={2}
                  tiltStrength={6}
                  hapticMs={7}
                  soundMode="none"
                  className="btn-keycap min-h-[40px] cursor-pointer gap-2 px-4 py-2 font-mono text-[11px] tracking-wider uppercase"
                >
                  {copiedSummary ? (
                    <>
                      <Check className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{copy.copiedLabel}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{copy.credentialCopySummary}</span>
                    </>
                  )}
                </PhysicalButton>

                <PhysicalButton
                  onClick={() => void handleDownloadPng()}
                  disabled={isDownloading}
                  magneticStrength={2.5}
                  tiltStrength={6}
                  hapticMs={10}
                  soundMode="none"
                  className="btn-keycap-primary min-h-[40px] cursor-pointer gap-2 px-4 py-2 font-mono text-[11px] font-medium tracking-wider uppercase"
                >
                  <Download className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">
                    {isDownloading ? copy.credentialDownloading : copy.credentialDownloadPng}
                  </span>
                </PhysicalButton>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
