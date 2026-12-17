import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, Copy, Feather, RotateCcw } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type { CustomRuleItem } from '../types/roster';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface RulesPanelProps {
  lang: Language;
  customRules?: CustomRuleItem[] | null;
}

const SIGNED_STORAGE_KEY = 'mafia-rules-signed-at';
const SIGNER_NAME_KEY = 'mafia-rules-signer-name';

export function RulesPanel({ lang, customRules = null }: RulesPanelProps) {
  const copy = getCopy(lang);
  const prefersReducedMotion = useReducedMotion();
  const hasCustomRules = Boolean(customRules && customRules.length > 0);
  const activeRules = hasCustomRules ? customRules! : copy.rulesList;
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(activeRules[0]?.id ?? null);
  const [copiedRules, setCopiedRules] = useState(false);
  const [signedAt, setSignedAt] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(SIGNED_STORAGE_KEY);
  });
  const [signerName, setSignerName] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(SIGNER_NAME_KEY) ?? '';
  });

  const handleSignCode = () => {
    const iso = new Date().toISOString();
    const cleaned = signerName.trim();
    setSignedAt(iso);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SIGNED_STORAGE_KEY, iso);
      if (cleaned) {
        window.localStorage.setItem(SIGNER_NAME_KEY, cleaned);
      } else {
        window.localStorage.removeItem(SIGNER_NAME_KEY);
      }
    }
    triggerHaptic(14);
    soundEngine.unlock();
    soundEngine.playTypewriterBell();
    soundEngine.playQuillWrite();
  };

  const handleClearSign = () => {
    setSignedAt(null);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(SIGNED_STORAGE_KEY);
    }
    triggerHaptic(6);
    soundEngine.playTapDetent();
  };

  const formattedSignDate = signedAt
    ? new Date(signedAt).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  const handleToggleRule = (id: string) => {
    const opening = expandedRuleId !== id;
    soundEngine.playDossierFold(opening);
    triggerHaptic(5);
    setExpandedRuleId(opening ? id : null);
  };

  const handleCopyAllRules = async () => {
    const text = [
      copy.rulesHeading,
      '',
      ...activeRules.map(
        (rule, idx) => `${idx + 1}. ${rule.title} — ${rule.summary}\n   ${rule.detail}`,
      ),
    ].join('\n');

    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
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
      soundEngine.playCopyChime();
      triggerHaptic(8);
      setCopiedRules(true);
      window.setTimeout(() => setCopiedRules(false), 1800);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="py-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5 dark:border-neutral-800">
        <div>
          <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
            {copy.rulesHeading}
          </h2>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
            {copy.rulesSubheading}
          </p>
          {hasCustomRules && (
            <p className="mt-1.5 font-mono text-[10px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
              {copy.rulesEditedNotice}
            </p>
          )}
        </div>

        <PhysicalButton
          onClick={() => void handleCopyAllRules()}
          magneticStrength={2}
          tiltStrength={6}
          hapticMs={7}
          soundMode="none"
          className="btn-keycap min-h-[38px] shrink-0 cursor-pointer gap-2 px-3.5 py-2 font-mono text-[10.5px] tracking-wider uppercase whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
        >
          {copiedRules ? (
            <>
              <Check className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{copy.copiedLabel}</span>
            </>
          ) : (
            <>
              <Copy className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{copy.copyRulesLabel}</span>
            </>
          )}
        </PhysicalButton>
      </div>

      <ol className="divide-y divide-neutral-200 pt-2 dark:divide-neutral-800/90">
        {activeRules.map((rule, index) => {
          const isExpanded = expandedRuleId === rule.id;
          return (
            <motion.li
              key={rule.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: Math.min(index * 0.04, 0.28), ease: [0.22, 1, 0.36, 1] }}
            >
              <motion.button
                type="button"
                onClick={() => handleToggleRule(rule.id)}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') soundEngine.playHoverTick();
                }}
                whileHover={{ x: lang === 'ar' ? -3 : 3 }}
                whileTap={{ scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                aria-expanded={isExpanded}
                className="group -mx-1.5 flex w-[calc(100%+0.75rem)] cursor-pointer items-start justify-between gap-3 rounded-sm px-1.5 py-3.5 text-start transition-colors hover:bg-neutral-950/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:hover:bg-white/[0.035] dark:focus-visible:outline-white sm:-mx-2 sm:w-[calc(100%+1rem)] sm:gap-4 sm:px-2.5 sm:py-4"
              >
                <div className="flex min-w-0 items-start gap-2.5 sm:gap-4">
                  <span
                    className={`mt-1 shrink-0 border-e border-neutral-200 pe-2 font-mono text-[11px] tabular-nums transition-colors dark:border-neutral-800 sm:pe-3 sm:text-xs ${
                      isExpanded
                        ? 'font-semibold text-neutral-950 dark:text-white'
                        : 'text-neutral-600 group-hover:text-neutral-950 dark:text-neutral-400 dark:group-hover:text-white'
                    }`}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-[9.5px] tracking-[0.16em] text-neutral-600 uppercase dark:text-neutral-400 sm:text-[10px] sm:tracking-[0.18em]">
                      {copy.ruleClausePrefix(index + 1)}
                    </p>
                    <h3 className="mt-0.5 font-display text-lg font-semibold text-neutral-950 dark:text-white sm:text-2xl">
                      {rule.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {rule.summary}
                    </p>
                  </div>
                </div>

                <ChevronDown
                  aria-hidden="true"
                  className={`mt-2 h-4 w-4 shrink-0 text-neutral-600 transition-transform duration-250 dark:text-neutral-400 ${
                    isExpanded ? 'rotate-180 text-neutral-950 dark:text-white' : ''
                  }`}
                />
              </motion.button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <motion.div
                      initial={{ rotateX: -14, y: -6, opacity: 0 }}
                      animate={{ rotateX: 0, y: 0, opacity: 1 }}
                      exit={{ rotateX: -8, y: -4, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                      style={{ transformPerspective: 900, transformOrigin: 'top center' }}
                      className="ms-0 border-t border-neutral-200/70 pt-3 pb-4 text-xs leading-relaxed text-neutral-700 dark:border-neutral-800/70 dark:text-neutral-300 sm:ms-10"
                    >
                      {rule.detail}
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ol>

      {/* Sworn Family Code Fountain-Pen Signature Box */}
      <div className="mt-6 flex flex-col items-stretch justify-between gap-4 rounded-xl border border-neutral-300/80 bg-neutral-950/[0.02] p-4 dark:border-neutral-800 dark:bg-white/[0.02] sm:flex-row sm:items-center sm:px-5 sm:py-4">
        <div className="flex min-w-0 flex-1 items-end gap-3">
          <span className="font-display text-lg font-semibold text-neutral-500 italic select-none dark:text-neutral-500">
            X
          </span>
          <div className="relative h-11 flex-1 border-b border-neutral-400/80 dark:border-neutral-700">
            {signedAt ? (
              <div className="relative flex h-full items-end gap-3 overflow-hidden pb-1">
                {signerName.trim() && (
                  <motion.span
                    dir="auto"
                    initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    className="max-w-[14ch] truncate font-display text-xl font-semibold italic text-neutral-950 dark:text-white"
                  >
                    {signerName.trim()}
                  </motion.span>
                )}
                <svg
                  viewBox="0 0 220 44"
                  fill="none"
                  aria-hidden="true"
                  className="h-9 w-36 max-w-full shrink-0 overflow-visible text-neutral-950 dark:text-white"
                >
                  <motion.path
                    d="M 8 33 C 18 10, 32 8, 28 31 C 25 40, 44 12, 56 18 C 66 23, 55 34, 72 28 C 86 23, 98 12, 108 26 C 115 35, 132 14, 145 24 C 156 32, 174 17, 206 23"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                  />
                </svg>
              </div>
            ) : (
              <input
                type="text"
                dir="auto"
                maxLength={28}
                value={signerName}
                onChange={(e) => {
                  soundEngine.playQuillScratch();
                  setSignerName(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSignCode();
                  }
                }}
                aria-label={copy.rulesSignerPlaceholder}
                placeholder={copy.rulesSignerPlaceholder}
                className="h-full w-full bg-transparent pt-3 font-display text-lg font-semibold italic text-neutral-950 placeholder:font-mono placeholder:text-[11px] placeholder:not-italic placeholder:tracking-wider placeholder:text-neutral-500 focus:outline-none dark:text-white dark:placeholder:text-neutral-500"
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {signedAt && formattedSignDate ? (
            <>
              <motion.span
                initial={prefersReducedMotion ? { opacity: 1 } : { scale: 1.18, opacity: 0, rotate: -3 }}
                animate={{ scale: 1, opacity: 1, rotate: -1.5 }}
                transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-neutral-900 px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.14em] text-neutral-950 uppercase tabular-nums dark:border-neutral-200 dark:text-white"
              >
                <Check className="h-3 w-3" aria-hidden="true" />
                <span>
                  {signerName.trim()
                    ? copy.rulesSignedByLabel(signerName.trim(), formattedSignDate)
                    : copy.rulesSignedStatus(formattedSignDate)}
                </span>
              </motion.span>
              <button
                type="button"
                onClick={handleClearSign}
                aria-label={copy.rulesClearSignLabel}
                title={copy.rulesClearSignLabel}
                className="btn-keycap h-8 w-8 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <PhysicalButton
              onClick={handleSignCode}
              magneticStrength={2.5}
              tiltStrength={7}
              hapticMs={10}
              soundMode="none"
              className="btn-keycap-primary min-h-[38px] shrink-0 cursor-pointer gap-2 px-3.5 py-1.5 font-mono text-[10.5px] font-medium tracking-[0.14em] uppercase whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
            >
              <Feather className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
              <span className="relative z-10">{copy.rulesSignAction}</span>
            </PhysicalButton>
          )}
        </div>
      </div>
    </motion.div>
  );
}
