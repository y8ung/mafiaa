import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Edit3,
  LayoutTemplate,
  Pin,
  PinOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type {
  BotDispatchEntry,
  BotEmbedTemplate,
  DiscordEmbedDraft,
  DiscordTextChannel,
} from '../types/roster';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

type DispatchComposeMode = 'message' | 'embed' | 'poll';

interface BotDispatchPanelProps {
  lang: Language;
  textChannels: DiscordTextChannel[];
  dispatches: BotDispatchEntry[];
  templates: BotEmbedTemplate[];
  busyAction: string | null;
  executeModRequest: (
    actionKey: string,
    url: string,
    method: 'POST' | 'DELETE',
    body: unknown,
    successText: string,
    heavySound?: boolean,
    shouldRefreshRoster?: boolean,
  ) => Promise<boolean>;
}

const DEFAULT_EMBED: DiscordEmbedDraft = {
  title: '',
  description: '',
  url: '',
  colorHex: '#171717',
  authorName: 'MafiaRegistry',
  footerText: '',
  thumbnailUrl: '',
  imageUrl: '',
  timestamp: true,
  fields: [],
};

const EMBED_COLOR_SWATCHES = [
  { label: 'Obsidian', hex: '#171717' },
  { label: 'Alabaster', hex: '#E5E5E5' },
  { label: 'Brass', hex: '#B45309' },
  { label: 'Crimson', hex: '#991B1B' },
  { label: 'Royal', hex: '#1E3A8A' },
  { label: 'Emerald', hex: '#15803D' },
] as const;

function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatDispatchTime(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function BotDispatchPanel({
  lang,
  textChannels,
  dispatches,
  templates,
  busyAction,
  executeModRequest,
}: BotDispatchPanelProps) {
  const copy = getCopy(lang);
  const [channelId, setChannelId] = useState<string>('');
  const [mode, setMode] = useState<DispatchComposeMode>('embed');
  const [content, setContent] = useState('');
  const [replyToId, setReplyToId] = useState('');
  const [suppressMentions, setSuppressMentions] = useState(false);

  const [embed, setEmbed] = useState<DiscordEmbedDraft>(() => ({ ...DEFAULT_EMBED }));
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollAnswers, setPollAnswers] = useState<string[]>(['', '']);
  const [pollDurationHours, setPollDurationHours] = useState<number>(24);
  const [pollAllowMulti, setPollAllowMulti] = useState(false);

  const [templateName, setTemplateName] = useState('');
  const [editingDispatchId, setEditingDispatchId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');

  useEffect(() => {
    if (!channelId && textChannels.length > 0) {
      setChannelId(textChannels[0].id);
    }
  }, [channelId, textChannels]);

  const builtInPresets = useMemo(
    () =>
      lang === 'ar'
        ? [
            {
              id: 'assembly',
              label: 'اجتماع العائلة',
              content: '',
              embed: {
                ...DEFAULT_EMBED,
                title: 'اجتماع رسمي لأعضاء العائلة',
                description:
                  'تُدعى القيادة والأعضاء للحضور في القاعة الصوتية لمناقشة الترتيبات القادمة وتحديثات السجل.',
                colorHex: '#B45309',
                footerText: 'MafiaRegistry · ديوان القيادة',
                fields: [
                  { name: 'الموعد', value: 'الليلة · 21:00 UTC', inline: true },
                  { name: 'المكان', value: 'القاعة الصوتية الرئيسية', inline: true },
                ],
              },
            },
            {
              id: 'rules',
              label: 'تذكير بالدستور',
              content: '',
              embed: {
                ...DEFAULT_EMBED,
                title: 'تذكير بقواعد السيرفر والالتزام',
                description:
                  'يرجى مراجعة دستور العائلة في المخطوطة الرسمية والالتزام بالاحترام المتبادل ونظام الرومات.',
                colorHex: '#171717',
                footerText: 'الإدارة العليا',
                fields: [],
              },
            },
            {
              id: 'notice',
              label: 'تنبيه إداري',
              content: '',
              embed: {
                ...DEFAULT_EMBED,
                title: 'إشعار إداري هام',
                description:
                  'تم تحديث صلاحيات القنوات وإعدادات السيرفر. تواصل مع الإدارة في حال وجود أي استفسار.',
                colorHex: '#991B1B',
                footerText: 'مكتب الإدارة',
                fields: [],
              },
            },
          ]
        : [
            {
              id: 'assembly',
              label: 'Family Assembly',
              content: '',
              embed: {
                ...DEFAULT_EMBED,
                title: 'Official Family Assembly',
                description:
                  'All sworn members and council leadership are summoned to the main hall for upcoming announcements and ledger updates.',
                colorHex: '#B45309',
                footerText: 'MafiaRegistry · High Council',
                fields: [
                  { name: 'Schedule', value: 'Tonight · 21:00 UTC', inline: true },
                  { name: 'Lounge', value: 'Main Voice Hall', inline: true },
                ],
              },
            },
            {
              id: 'rules',
              label: 'Code Reminder',
              content: '',
              embed: {
                ...DEFAULT_EMBED,
                title: 'Standing Family Code Reminder',
                description:
                  'Review the Family Code inside the official registry scroll. Keep text rooms clean, voice channels clear, and discussions civil.',
                colorHex: '#171717',
                footerText: 'Archive Moderation Desk',
                fields: [],
              },
            },
            {
              id: 'notice',
              label: 'Council Alert',
              content: '',
              embed: {
                ...DEFAULT_EMBED,
                title: 'High Council Directive',
                description:
                  'Channel permissions or event schedules have been updated. Reach out to leadership if assistance is needed.',
                colorHex: '#991B1B',
                footerText: 'Official Dispatch',
                fields: [],
              },
            },
          ],
    [lang],
  );

  const selectedChannel = textChannels.find((c) => c.id === channelId) ?? null;

  const hasEmbedContent =
    Boolean(embed.title.trim()) ||
    Boolean(embed.description.trim()) ||
    Boolean(embed.authorName.trim()) ||
    Boolean(embed.footerText.trim()) ||
    Boolean(embed.imageUrl.trim()) ||
    Boolean(embed.thumbnailUrl.trim()) ||
    embed.fields.some((f) => f.name.trim() && f.value.trim());

  const cleanPollAnswers = pollAnswers.map((a) => a.trim()).filter(Boolean);
  const canSend =
    Boolean(channelId) &&
    (mode === 'message'
      ? Boolean(content.trim())
      : mode === 'embed'
        ? Boolean(content.trim() || hasEmbedContent)
        : Boolean(pollQuestion.trim() && cleanPollAnswers.length >= 2));

  const handleDispatchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSend) return;

    const payload: Record<string, unknown> = {
      channelId,
      channelName: selectedChannel?.name,
      content: content.trim() || undefined,
      replyToMessageId: replyToId.trim() || undefined,
      suppressMentions,
    };

    if (mode === 'embed' && hasEmbedContent) {
      payload.embed = embed;
    }

    if (mode === 'poll') {
      payload.poll = {
        question: pollQuestion.trim(),
        answers: cleanPollAnswers,
        durationHours: pollDurationHours,
        allowMultiselect: pollAllowMulti,
      };
    }

    const ok = await executeModRequest(
      'bot-dispatch',
      '/api/mod/bot/dispatch',
      'POST',
      payload,
      `${copy.modDispatchSendBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      if (mode === 'poll') {
        setPollQuestion('');
        setPollAnswers(['', '']);
      } else {
        setContent('');
        setReplyToId('');
      }
    }
  };

  const handleSaveTemplate = async (e: FormEvent) => {
    e.preventDefault();
    if (!templateName.trim()) return;
    const ok = await executeModRequest(
      'save-template',
      '/api/mod/bot/templates',
      'POST',
      {
        name: templateName.trim(),
        content: content.trim(),
        embed,
      },
      `${copy.modDispatchSaveTemplateBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setTemplateName('');
    }
  };

  const handleSaveInlineEdit = async (item: BotDispatchEntry) => {
    if (!editingContent.trim()) return;
    const ok = await executeModRequest(
      `edit-msg-${item.messageId}`,
      `/api/mod/bot/message/${item.channelId}/${item.messageId}/edit`,
      'POST',
      { content: editingContent.trim(), channelName: item.channelName },
      `${copy.modDispatchSaveEditBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setEditingDispatchId(null);
      setEditingContent('');
    }
  };

  return (
    <div className="mt-5 space-y-6">
      <div className="rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-neutral-200 pb-4 dark:border-neutral-800 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.modDispatchHeading}</span>
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.modDispatchSubheading}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'message', label: copy.modDispatchModeMessage },
                { id: 'embed', label: copy.modDispatchModeEmbed },
                { id: 'poll', label: copy.modDispatchModePoll },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playTapDetent();
                  setMode(item.id);
                }}
                className={`cursor-pointer px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase ${
                  mode === item.id ? 'btn-keycap-active' : 'btn-keycap'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Presets & Saved Templates Strip */}
        {mode === 'embed' && (
          <div className="mt-4 space-y-2.5 border-b border-neutral-200 pb-4 dark:border-neutral-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="flex items-center gap-1 font-mono text-[9.5px] tracking-[0.12em] text-neutral-500 uppercase dark:text-neutral-400">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>{copy.modDispatchPresetsHeading}:</span>
              </span>
              {builtInPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playTapDetent();
                    triggerHaptic(5);
                    setContent(preset.content);
                    setEmbed({
                      ...preset.embed,
                      fields: preset.embed.fields.map((f) => ({ ...f })),
                    });
                  }}
                  className="btn-keycap min-h-[28px] cursor-pointer px-2.5 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {templates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="flex items-center gap-1 font-mono text-[9.5px] tracking-[0.12em] text-neutral-500 uppercase dark:text-neutral-400">
                  <LayoutTemplate className="h-3 w-3" aria-hidden="true" />
                  <span>{copy.modDispatchSavedTemplatesHeading}:</span>
                </span>
                {templates.map((tpl) => (
                  <div key={tpl.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTapDetent();
                        setContent(tpl.content);
                        setEmbed({
                          ...tpl.embed,
                          fields: tpl.embed.fields.map((f) => ({ ...f })),
                        });
                      }}
                      className="btn-keycap min-h-[28px] cursor-pointer px-2.5 py-1 font-mono text-[10px] tracking-wide whitespace-nowrap"
                    >
                      {tpl.name}
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        void executeModRequest(
                          `del-tpl-${tpl.id}`,
                          `/api/mod/bot/templates/${encodeURIComponent(tpl.id)}`,
                          'DELETE',
                          {},
                          `${copy.modNoteDeleteBtn} — OK`,
                          false,
                          false,
                        )
                      }
                      aria-label={`Delete ${tpl.name}`}
                      className="ms-1 cursor-pointer p-1 text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-4 grid gap-6 lg:grid-cols-12">
          {/* Left 7 cols: Composer Form */}
          <form onSubmit={(e) => void handleDispatchSubmit(e)} className="space-y-3.5 lg:col-span-7">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="block font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.modDispatchChannelLabel}
                </span>
                <select
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  className="min-h-[38px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:focus:border-white"
                >
                  {textChannels.length === 0 ? (
                    <option value="">{copy.modSlowmodeEmpty}</option>
                  ) : (
                    textChannels.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        #{ch.name}
                        {ch.locked ? ` (${copy.modChannelLockedStatus})` : ''}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="block font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                  Reply ID
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={replyToId}
                  onChange={(e) => setReplyToId(e.target.value)}
                  placeholder={copy.modDispatchReplyPlaceholder}
                  className="min-h-[38px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                />
              </label>
            </div>

            {mode !== 'poll' && (
              <label className="block space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                    {copy.modDispatchContentLabel}
                  </span>
                  <span className="font-mono text-[9.5px] text-neutral-500 tabular-nums dark:text-neutral-400">
                    {content.length}/2000
                  </span>
                </div>
                <textarea
                  rows={mode === 'message' ? 5 : 2}
                  maxLength={2000}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={copy.modDispatchContentPlaceholder}
                  className="w-full resize-y rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                />
              </label>
            )}

            {mode === 'embed' && (
              <div className="space-y-3 border-t border-neutral-200 pt-3 dark:border-neutral-800">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    maxLength={256}
                    value={embed.authorName}
                    onChange={(e) => setEmbed((p) => ({ ...p, authorName: e.target.value }))}
                    placeholder={copy.modDispatchEmbedAuthorPlaceholder}
                    className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                  <input
                    type="text"
                    maxLength={256}
                    value={embed.title}
                    onChange={(e) => setEmbed((p) => ({ ...p, title: e.target.value }))}
                    placeholder={copy.modDispatchEmbedTitlePlaceholder}
                    className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs font-medium text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                </div>

                <textarea
                  rows={4}
                  maxLength={4000}
                  value={embed.description}
                  onChange={(e) => setEmbed((p) => ({ ...p, description: e.target.value }))}
                  placeholder={copy.modDispatchEmbedDescPlaceholder}
                  className="w-full resize-y rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                />

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="url"
                    dir="ltr"
                    maxLength={500}
                    value={embed.url}
                    onChange={(e) => setEmbed((p) => ({ ...p, url: e.target.value }))}
                    placeholder={copy.modDispatchEmbedUrlPlaceholder}
                    className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 font-mono text-[11px] text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                  <input
                    type="text"
                    maxLength={2048}
                    value={embed.footerText}
                    onChange={(e) => setEmbed((p) => ({ ...p, footerText: e.target.value }))}
                    placeholder={copy.modDispatchEmbedFooterPlaceholder}
                    className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                  <input
                    type="url"
                    dir="ltr"
                    maxLength={500}
                    value={embed.thumbnailUrl}
                    onChange={(e) => setEmbed((p) => ({ ...p, thumbnailUrl: e.target.value }))}
                    placeholder={copy.modDispatchEmbedThumbPlaceholder}
                    className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 font-mono text-[11px] text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                  <input
                    type="url"
                    dir="ltr"
                    maxLength={500}
                    value={embed.imageUrl}
                    onChange={(e) => setEmbed((p) => ({ ...p, imageUrl: e.target.value }))}
                    placeholder={copy.modDispatchEmbedImagePlaceholder}
                    className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 font-mono text-[11px] text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                  />
                </div>

                {/* Color swatches & Timestamp toggle */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                      {copy.modDispatchEmbedColorLabel}:
                    </span>
                    {EMBED_COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        title={sw.label}
                        onClick={() => setEmbed((p) => ({ ...p, colorHex: sw.hex }))}
                        style={{ backgroundColor: sw.hex }}
                        className={`h-5 w-5 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                          embed.colorHex.toUpperCase() === sw.hex
                            ? 'ring-2 ring-neutral-950 ring-offset-2 dark:ring-white dark:ring-offset-neutral-950'
                            : 'border-neutral-400 dark:border-neutral-600'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label={copy.modDispatchEmbedColorLabel}
                      value={embed.colorHex}
                      onChange={(e) => setEmbed((p) => ({ ...p, colorHex: e.target.value }))}
                      className="h-6 w-8 cursor-pointer border border-neutral-300 bg-transparent p-0 dark:border-neutral-700"
                    />
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10.5px] text-neutral-700 dark:text-neutral-300">
                    <input
                      type="checkbox"
                      checked={embed.timestamp}
                      onChange={(e) => setEmbed((p) => ({ ...p, timestamp: e.target.checked }))}
                      className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                    />
                    <span>{copy.modDispatchEmbedTimestampLabel}</span>
                  </label>
                </div>

                {/* Embed Fields Builder */}
                <div className="space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                      {copy.modDispatchFieldsHeading} ({embed.fields.length}/10)
                    </span>
                    <button
                      type="button"
                      disabled={embed.fields.length >= 10}
                      onClick={() => {
                        soundEngine.playTapDetent();
                        setEmbed((p) => ({
                          ...p,
                          fields: [...p.fields, { name: '', value: '', inline: true }],
                        }));
                      }}
                      className="btn-keycap cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider uppercase"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{copy.modDispatchAddFieldBtn}</span>
                    </button>
                  </div>

                  {embed.fields.map((field, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 rounded-[2px] border border-neutral-200 p-2.5 dark:border-neutral-800 sm:grid-cols-12"
                    >
                      <input
                        type="text"
                        maxLength={256}
                        value={field.name}
                        onChange={(e) =>
                          setEmbed((p) => ({
                            ...p,
                            fields: p.fields.map((f, i) =>
                              i === idx ? { ...f, name: e.target.value } : f,
                            ),
                          }))
                        }
                        placeholder={copy.modDispatchFieldNamePlaceholder}
                        className="rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-4"
                      />
                      <input
                        type="text"
                        maxLength={1024}
                        value={field.value}
                        onChange={(e) =>
                          setEmbed((p) => ({
                            ...p,
                            fields: p.fields.map((f, i) =>
                              i === idx ? { ...f, value: e.target.value } : f,
                            ),
                          }))
                        }
                        placeholder={copy.modDispatchFieldValuePlaceholder}
                        className="rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-5"
                      />
                      <div className="flex items-center justify-between gap-2 sm:col-span-3">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[10px] text-neutral-700 dark:text-neutral-300">
                          <input
                            type="checkbox"
                            checked={Boolean(field.inline)}
                            onChange={(e) =>
                              setEmbed((p) => ({
                                ...p,
                                fields: p.fields.map((f, i) =>
                                  i === idx ? { ...f, inline: e.target.checked } : f,
                                ),
                              }))
                            }
                            className="h-3 w-3 accent-neutral-950 dark:accent-white"
                          />
                          <span>{copy.modDispatchFieldInlineLabel}</span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setEmbed((p) => ({
                              ...p,
                              fields: p.fields.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove field"
                          className="btn-keycap-danger cursor-pointer p-1"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {mode === 'poll' && (
              <div className="space-y-3 border-t border-neutral-200 pt-3 dark:border-neutral-800">
                <input
                  type="text"
                  maxLength={300}
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder={copy.modDispatchPollQuestionPlaceholder}
                  className="w-full rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs font-medium text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white dark:focus:border-white"
                />

                <div className="space-y-2">
                  {pollAnswers.map((ans, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={55}
                        value={ans}
                        onChange={(e) =>
                          setPollAnswers((prev) => prev.map((a, i) => (i === idx ? e.target.value : a)))
                        }
                        placeholder={copy.modDispatchPollOptionPlaceholder(idx)}
                        className="flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                      />
                      {pollAnswers.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setPollAnswers((prev) => prev.filter((_, i) => i !== idx))}
                          className="btn-keycap-danger cursor-pointer p-1.5"
                          aria-label="Remove poll option"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))}
                  {pollAnswers.length < 10 && (
                    <button
                      type="button"
                      onClick={() => setPollAnswers((prev) => [...prev, ''])}
                      className="btn-keycap cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] uppercase"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{copy.modDispatchPollAddOption}</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                      {copy.modDispatchPollDurationLabel}:
                    </span>
                    <select
                      value={pollDurationHours}
                      onChange={(e) => setPollDurationHours(Number(e.target.value))}
                      className="rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1 font-mono text-[10.5px] text-neutral-950 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                    >
                      <option value={1}>1h</option>
                      <option value={4}>4h</option>
                      <option value={8}>8h</option>
                      <option value={24}>24h</option>
                      <option value={72}>3d</option>
                      <option value={168}>7d</option>
                    </select>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10.5px] text-neutral-700 dark:text-neutral-300">
                    <input
                      type="checkbox"
                      checked={pollAllowMulti}
                      onChange={(e) => setPollAllowMulti(e.target.checked)}
                      className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                    />
                    <span>{copy.modDispatchPollMultiLabel}</span>
                  </label>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-3 dark:border-neutral-800">
              <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10.5px] text-neutral-700 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={suppressMentions}
                  onChange={(e) => setSuppressMentions(e.target.checked)}
                  className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                />
                <span>{copy.modDispatchSuppressMentions}</span>
              </label>

              <PhysicalButton
                type="submit"
                disabled={busyAction !== null || !canSend}
                className="btn-keycap-primary min-h-[38px] cursor-pointer gap-1.5 px-4 py-2 font-mono text-[10.5px] font-medium tracking-wider whitespace-nowrap uppercase"
              >
                {mode === 'poll' ? (
                  <BarChart3 className="relative z-10 h-3.5 w-3.5" />
                ) : (
                  <Send className="relative z-10 h-3.5 w-3.5" />
                )}
                <span className="relative z-10">{copy.modDispatchSendBtn}</span>
              </PhysicalButton>
            </div>
          </form>

          {/* Right 5 cols: Live Discord Preview + Save Template */}
          <div className="space-y-4 lg:col-span-5">
            <div className="space-y-2 rounded-[3px] border border-neutral-200 bg-neutral-100/70 p-3.5 dark:border-neutral-800 dark:bg-neutral-900/50">
              <p className="font-mono text-[9.5px] tracking-[0.14em] text-neutral-500 uppercase dark:text-neutral-400">
                {copy.modDispatchPreviewLabel}
              </p>

              <div className="rounded-[3px] border border-neutral-300 bg-[#313338] p-3.5 text-neutral-100 dark:border-neutral-700">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 bg-neutral-950 font-display text-xs font-semibold text-white">
                    MR
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-white">MafiaRegistry</span>
                      <span className="rounded-[2px] bg-[#5865F2] px-1 py-0.2 font-mono text-[9px] font-semibold text-white uppercase">
                        BOT
                      </span>
                      <span className="font-mono text-[9.5px] text-neutral-400">Today</span>
                    </div>

                    {mode !== 'poll' && content.trim() && (
                      <p dir="auto" className="whitespace-pre-wrap text-xs leading-relaxed text-neutral-200">
                        {content}
                      </p>
                    )}

                    {mode === 'embed' && (
                      <div
                        style={{ borderInlineStartColor: embed.colorHex }}
                        className="mt-1 rounded-[3px] border-s-[3px] bg-[#2B2D31] p-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-1">
                            {embed.authorName.trim() && (
                              <p className="text-[11px] font-semibold text-neutral-200">
                                {embed.authorName}
                              </p>
                            )}
                            {embed.title.trim() &&
                              (isSafeHttpUrl(embed.url) ? (
                                <a
                                  href={embed.url.trim()}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block font-semibold text-[#00A8FC] hover:underline"
                                >
                                  {embed.title}
                                </a>
                              ) : (
                                <p className="font-semibold text-white">
                                  {embed.title || copy.modDispatchEmbedTitlePlaceholder}
                                </p>
                              ))}
                            {embed.description.trim() && (
                              <p
                                dir="auto"
                                className="whitespace-pre-wrap text-[11.5px] leading-relaxed text-neutral-300"
                              >
                                {embed.description}
                              </p>
                            )}
                          </div>
                          {isSafeHttpUrl(embed.thumbnailUrl) && (
                            <img
                              src={embed.thumbnailUrl.trim()}
                              alt="Embed thumbnail preview"
                              referrerPolicy="no-referrer"
                              className="h-14 w-14 shrink-0 rounded-[3px] object-cover"
                            />
                          )}
                        </div>

                        {embed.fields.some((f) => f.name.trim() || f.value.trim()) && (
                          <div className="mt-2.5 grid grid-cols-12 gap-2">
                            {embed.fields.map((f, i) => (
                              <div
                                key={i}
                                className={f.inline ? 'col-span-6 sm:col-span-4' : 'col-span-12'}
                              >
                                <p className="text-[11px] font-semibold text-neutral-200">
                                  {f.name || 'Field'}
                                </p>
                                <p className="whitespace-pre-wrap text-[11px] text-neutral-300">
                                  {f.value || '—'}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {isSafeHttpUrl(embed.imageUrl) && (
                          <img
                            src={embed.imageUrl.trim()}
                            alt="Embed banner preview"
                            referrerPolicy="no-referrer"
                            className="mt-2.5 max-h-40 w-full rounded-[3px] object-cover"
                          />
                        )}

                        {(embed.footerText.trim() || embed.timestamp) && (
                          <p className="mt-2.5 font-mono text-[10px] text-neutral-400">
                            {[embed.footerText.trim(), embed.timestamp ? 'Today' : '']
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                    )}

                    {mode === 'poll' && (
                      <div className="mt-1 space-y-2 rounded-[3px] border border-white/10 bg-[#2B2D31] p-3 text-xs">
                        <p dir="auto" className="font-semibold text-white">
                          {pollQuestion.trim() || copy.modDispatchPollQuestionPlaceholder}
                        </p>
                        <div className="space-y-1.5">
                          {(cleanPollAnswers.length > 0 ? cleanPollAnswers : ['Option 1', 'Option 2']).map(
                            (opt, idx) => (
                              <div
                                key={idx}
                                className="rounded-[2px] border border-white/15 bg-[#313338] px-2.5 py-1.5 text-[11px] text-neutral-200"
                              >
                                {opt}
                              </div>
                            ),
                          )}
                        </div>
                        <p className="font-mono text-[9.5px] text-neutral-400">
                          {pollDurationHours}h · {pollAllowMulti ? copy.modDispatchPollMultiLabel : 'Single choice'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {mode === 'embed' && (
              <form
                onSubmit={(e) => void handleSaveTemplate(e)}
                className="flex flex-wrap gap-2 rounded-[3px] border border-neutral-200 p-3 dark:border-neutral-800"
              >
                <input
                  type="text"
                  maxLength={64}
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder={copy.modDispatchSaveTemplatePlaceholder}
                  className="min-w-[140px] flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={busyAction !== null || !templateName.trim()}
                  className="btn-keycap min-h-[34px] shrink-0 cursor-pointer gap-1.5 px-3 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                >
                  <LayoutTemplate className="h-3 w-3" />
                  <span>{copy.modDispatchSaveTemplateBtn}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Sent Dispatches History with Live Edit / Pin / Delete */}
      <div>
        <h3 className="mb-3 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
          {copy.modDispatchHistoryHeading}
        </h3>
        {dispatches.length > 0 ? (
          <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {dispatches.map((item) => {
              const isEditing = editingDispatchId === item.messageId;
              const isDm = item.mode === 'dm';
              return (
                <li key={item.id} className="space-y-2 px-4 py-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-mono text-[10.5px] uppercase text-neutral-950 dark:text-white">
                        <span className="font-semibold">{item.mode}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{isDm ? item.channelName : `#${item.channelName}`}</span>
                        {item.pinned && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-semibold">{copy.modDispatchPinBtn}</span>
                          </>
                        )}
                      </p>
                      <p dir="auto" className="mt-0.5 truncate text-xs text-neutral-800 dark:text-neutral-200">
                        {item.preview}
                      </p>
                      <p className="mt-0.5 font-mono text-[9.5px] text-neutral-500 tabular-nums dark:text-neutral-400">
                        {item.sentBy} · {formatDispatchTime(item.sentAt, lang)}
                        {item.editedAt ? ` · Edited` : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-1.5">
                      {!isDm && item.mode !== 'poll' && (
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => {
                            soundEngine.playTapDetent();
                            if (isEditing) {
                              setEditingDispatchId(null);
                              setEditingContent('');
                            } else {
                              setEditingDispatchId(item.messageId);
                              setEditingContent(item.preview);
                            }
                          }}
                          className="btn-keycap cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>{isEditing ? copy.modCancelLabel : copy.modDispatchEditBtn}</span>
                        </button>
                      )}
                      {!isDm && (
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            void executeModRequest(
                              `pin-${item.messageId}`,
                              `/api/mod/bot/message/${item.channelId}/${item.messageId}/pin`,
                              'POST',
                              { pinned: !item.pinned, channelName: item.channelName },
                              `${item.pinned ? copy.modDispatchUnpinBtn : copy.modDispatchPinBtn} — OK`,
                              false,
                              false,
                            )
                          }
                          className={`cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase ${
                            item.pinned ? 'btn-keycap-active' : 'btn-keycap'
                          }`}
                        >
                          {item.pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                          <span>{item.pinned ? copy.modDispatchUnpinBtn : copy.modDispatchPinBtn}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void executeModRequest(
                            `del-msg-${item.messageId}`,
                            `/api/mod/bot/message/${item.channelId}/${item.messageId}`,
                            'DELETE',
                            { channelName: item.channelName },
                            `${copy.modDispatchDeleteBtn} — OK`,
                            false,
                            false,
                          )
                        }
                        className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>{copy.modDispatchDeleteBtn}</span>
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        type="text"
                        maxLength={2000}
                        value={editingContent}
                        onChange={(e) => setEditingContent(e.target.value)}
                        className="min-w-[200px] flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={busyAction !== null || !editingContent.trim()}
                        onClick={() => void handleSaveInlineEdit(item)}
                        className="btn-keycap-primary cursor-pointer px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                      >
                        {copy.modDispatchSaveEditBtn}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-[3px] border border-neutral-200 px-4 py-6 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
            {copy.modDispatchHistoryEmpty}
          </p>
        )}
      </div>
    </div>
  );
}
