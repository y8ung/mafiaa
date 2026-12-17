import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Bot,
  CalendarClock,
  Edit3,
  LayoutTemplate,
  MessageSquarePlus,
  Pin,
  PinOff,
  Play,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
  StickyNote,
  Tags,
  Trash2,
  UserPlus,
  Zap,
} from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type {
  BotAutoResponderMatchMode,
  BotAutoResponderRule,
  BotDispatchEntry,
  BotEmbedTemplate,
  BotReactionRolePanel,
  BotStickyMessageRule,
  BotWelcomeConfig,
  DiscordEmbedDraft,
  DiscordGuildRole,
  DiscordTextChannel,
  ScheduledDispatchEntry,
  ScheduledDispatchRecurrence,
} from '../types/roster';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

type DispatchComposeMode = 'message' | 'embed' | 'poll';

interface BotDispatchPanelProps {
  lang: Language;
  botNickname: string | null;
  textChannels: DiscordTextChannel[];
  roles: DiscordGuildRole[];
  dispatches: BotDispatchEntry[];
  templates: BotEmbedTemplate[];
  scheduledDispatches: ScheduledDispatchEntry[];
  welcomeConfig: BotWelcomeConfig;
  autoResponders: BotAutoResponderRule[];
  reactionRolePanels: BotReactionRolePanel[];
  stickyMessages: BotStickyMessageRule[];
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

const QUICK_REACTIONS = ['✅', '🔥', '👑', '❤️', '👍', '⚡'] as const;

function defaultScheduleInputValue(): string {
  const d = new Date(Date.now() + 60 * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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
  botNickname,
  textChannels,
  roles,
  dispatches,
  templates,
  scheduledDispatches,
  welcomeConfig,
  autoResponders,
  reactionRolePanels,
  stickyMessages,
  busyAction,
  executeModRequest,
}: BotDispatchPanelProps) {
  const copy = getCopy(lang);
  const [botNickInput, setBotNickInput] = useState(botNickname ?? '');
  const [channelId, setChannelId] = useState<string>('');
  const [broadcastMode, setBroadcastMode] = useState(false);
  const [broadcastChannelIds, setBroadcastChannelIds] = useState<string[]>([]);
  const [mode, setMode] = useState<DispatchComposeMode>('embed');
  const [content, setContent] = useState('');
  const [replyToId, setReplyToId] = useState('');
  const [suppressMentions, setSuppressMentions] = useState(false);
  const [seedReactions, setSeedReactions] = useState<string[]>([]);
  const [customReactionInput, setCustomReactionInput] = useState('');

  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleWhen, setScheduleWhen] = useState<string>(() => defaultScheduleInputValue());
  const [scheduleRecurrence, setScheduleRecurrence] = useState<ScheduledDispatchRecurrence>('once');

  const [embed, setEmbed] = useState<DiscordEmbedDraft>(() => ({ ...DEFAULT_EMBED }));
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollAnswers, setPollAnswers] = useState<string[]>(['', '']);
  const [pollDurationHours, setPollDurationHours] = useState<number>(24);
  const [pollAllowMulti, setPollAllowMulti] = useState(false);

  const [templateName, setTemplateName] = useState('');
  const [editingDispatchId, setEditingDispatchId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [threadDispatchId, setThreadDispatchId] = useState<string | null>(null);
  const [threadNameInput, setThreadNameInput] = useState('');

  // Automated Welcome & Auto-Role state
  const [welcomeEnabled, setWelcomeEnabled] = useState(welcomeConfig.enabled);
  const [welcomeChannelId, setWelcomeChannelId] = useState(welcomeConfig.channelId);
  const [welcomeAutoRoleId, setWelcomeAutoRoleId] = useState(welcomeConfig.autoRoleId ?? '');
  const [welcomeTitle, setWelcomeTitle] = useState(welcomeConfig.title);
  const [welcomeMessage, setWelcomeMessage] = useState(welcomeConfig.message);
  const [welcomeColorHex, setWelcomeColorHex] = useState(welcomeConfig.colorHex);

  // Auto-Responder & !Command state
  const [respTrigger, setRespTrigger] = useState('');
  const [respMode, setRespMode] = useState<BotAutoResponderMatchMode>('startsWith');
  const [respChannelId, setRespChannelId] = useState('');
  const [respReply, setRespReply] = useState('');
  const [respAsEmbed, setRespAsEmbed] = useState(true);
  const [respEmbedTitle, setRespEmbedTitle] = useState('');
  const [respColorHex, setRespColorHex] = useState('#B45309');
  const [respReaction, setRespReaction] = useState('');
  const [respCooldown, setRespCooldown] = useState('30');

  // Reaction Roles Studio state
  const [rrChannelId, setRrChannelId] = useState('');
  const [rrTitle, setRrTitle] = useState('');
  const [rrDesc, setRrDesc] = useState('');
  const [rrColorHex, setRrColorHex] = useState('#B45309');
  const [rrSyncRemovals, setRrSyncRemovals] = useState(true);
  const [rrRows, setRrRows] = useState<Array<{ emoji: string; roleId: string; label: string }>>([
    { emoji: '✅', roleId: '', label: '' },
  ]);

  // Sticky Channel Notice state
  const [stickyChannelId, setStickyChannelId] = useState('');
  const [stickyTitle, setStickyTitle] = useState('');
  const [stickyContent, setStickyContent] = useState('');
  const [stickyColorHex, setStickyColorHex] = useState('#B45309');
  const [stickyBetween, setStickyBetween] = useState('4');

  useEffect(() => {
    setBotNickInput(botNickname ?? '');
  }, [botNickname]);

  useEffect(() => {
    setWelcomeEnabled(welcomeConfig.enabled);
    setWelcomeChannelId(welcomeConfig.channelId || textChannels[0]?.id || '');
    setWelcomeAutoRoleId(welcomeConfig.autoRoleId ?? '');
    setWelcomeTitle(welcomeConfig.title);
    setWelcomeMessage(welcomeConfig.message);
    setWelcomeColorHex(welcomeConfig.colorHex);
  }, [textChannels, welcomeConfig]);

  useEffect(() => {
    if (!channelId && textChannels.length > 0) {
      setChannelId(textChannels[0].id);
    }
    if (!rrChannelId && textChannels.length > 0) {
      setRrChannelId(textChannels[0].id);
    }
    if (!stickyChannelId && textChannels.length > 0) {
      setStickyChannelId(textChannels[0].id);
    }
  }, [channelId, rrChannelId, stickyChannelId, textChannels]);

  useEffect(() => {
    if (roles.length > 0) {
      setRrRows((prev) =>
        prev.map((row) => (row.roleId ? row : { ...row, roleId: roles[0].id })),
      );
    }
  }, [roles]);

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
  const activeChannelTargets = broadcastMode ? broadcastChannelIds : channelId ? [channelId] : [];
  const canSend =
    activeChannelTargets.length > 0 &&
    (mode === 'message'
      ? Boolean(content.trim())
      : mode === 'embed'
        ? Boolean(content.trim() || hasEmbedContent)
        : Boolean(!scheduleEnabled && pollQuestion.trim() && cleanPollAnswers.length >= 2));

  const toggleReactionSeed = (emoji: string) => {
    soundEngine.playTapDetent();
    setSeedReactions((prev) =>
      prev.includes(emoji) ? prev.filter((e) => e !== emoji) : [...prev, emoji].slice(0, 6),
    );
  };

  const handleDispatchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSend) return;

    if (scheduleEnabled && mode !== 'poll') {
      const targetCh = activeChannelTargets[0];
      const ok = await executeModRequest(
        'bot-schedule',
        '/api/mod/bot/schedule',
        'POST',
        {
          channelId: targetCh,
          channelName: textChannels.find((c) => c.id === targetCh)?.name,
          content: content.trim(),
          embed: mode === 'embed' && hasEmbedContent ? embed : null,
          reactions: seedReactions,
          nextRunAt: new Date(scheduleWhen).toISOString(),
          recurrence: scheduleRecurrence,
        },
        `${copy.modDispatchScheduleSubmitBtn} — OK`,
        false,
        false,
      );
      if (ok) {
        setContent('');
        setSeedReactions([]);
      }
      return;
    }

    const payload: Record<string, unknown> = {
      channelId: activeChannelTargets[0],
      channelIds: broadcastMode ? activeChannelTargets : undefined,
      channelName: selectedChannel?.name,
      content: content.trim() || undefined,
      replyToMessageId: !broadcastMode ? replyToId.trim() || undefined : undefined,
      suppressMentions,
      reactions: seedReactions,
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
        setSeedReactions([]);
      }
    }
  };

  const handleBotNicknameSave = async (e: FormEvent) => {
    e.preventDefault();
    await executeModRequest(
      'bot-nick',
      '/api/mod/bot/nickname',
      'POST',
      { nick: botNickInput.trim() },
      `${copy.modBotNickSaveBtn} — OK`,
      false,
      false,
    );
  };

  const handleSaveWelcomeConfig = async (e: FormEvent) => {
    e.preventDefault();
    await executeModRequest(
      'bot-welcome-save',
      '/api/mod/bot/welcome',
      'POST',
      {
        enabled: welcomeEnabled,
        channelId: welcomeChannelId,
        autoRoleId: welcomeAutoRoleId || null,
        title: welcomeTitle.trim(),
        message: welcomeMessage.trim(),
        colorHex: welcomeColorHex,
      },
      `${copy.modWelcomeSaveBtn} — OK`,
      false,
      false,
    );
  };

  const handleCreateThreadForDispatch = async (item: BotDispatchEntry) => {
    if (!threadNameInput.trim()) return;
    const ok = await executeModRequest(
      `thread-${item.messageId}`,
      `/api/mod/bot/message/${item.channelId}/${item.messageId}/thread`,
      'POST',
      { name: threadNameInput.trim(), channelName: item.channelName },
      `${copy.modDispatchCreateThreadBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setThreadDispatchId(null);
      setThreadNameInput('');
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

  const handleCreateResponder = async (e: FormEvent) => {
    e.preventDefault();
    if (!respTrigger.trim() || !respReply.trim()) return;
    const cd = Number(respCooldown);
    const ok = await executeModRequest(
      'responder-add',
      '/api/mod/bot/responders',
      'POST',
      {
        trigger: respTrigger.trim(),
        matchMode: respMode,
        channelId: respChannelId || null,
        replyText: respReply.trim(),
        replyAsEmbed: respAsEmbed,
        embedTitle: respEmbedTitle.trim() || undefined,
        colorHex: respColorHex,
        reactionEmoji: respReaction.trim() || null,
        cooldownSeconds: Number.isFinite(cd) ? cd : 30,
      },
      `${copy.modResponderAddBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setRespTrigger('');
      setRespReply('');
      setRespEmbedTitle('');
      setRespReaction('');
    }
  };

  const handleScanResponders = () => {
    void executeModRequest(
      'responder-scan',
      '/api/mod/bot/responders/scan',
      'POST',
      {},
      `${copy.modResponderScanNowBtn} — OK`,
      false,
      false,
    );
  };

  const handlePublishReactionPanel = async (e: FormEvent) => {
    e.preventDefault();
    const validMappings = rrRows
      .filter((r) => r.emoji.trim() && r.roleId.trim())
      .map((r) => ({
        emoji: r.emoji.trim(),
        roleId: r.roleId.trim(),
        label: r.label.trim() || roles.find((role) => role.id === r.roleId)?.name || '',
      }));
    if (!rrChannelId || validMappings.length === 0) return;

    const ok = await executeModRequest(
      'rr-publish',
      '/api/mod/bot/reaction-roles',
      'POST',
      {
        channelId: rrChannelId,
        title: rrTitle.trim() || 'Self-Assignable Roles',
        description: rrDesc.trim(),
        colorHex: rrColorHex,
        syncRemovals: rrSyncRemovals,
        mappings: validMappings,
      },
      `${copy.modReactionRolePublishBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setRrTitle('');
      setRrDesc('');
      setRrRows([{ emoji: '✅', roleId: roles[0]?.id ?? '', label: '' }]);
    }
  };

  const handleCreateSticky = async (e: FormEvent) => {
    e.preventDefault();
    if (!stickyChannelId || !stickyContent.trim()) return;
    const betweenNum = Math.max(2, Math.min(25, Number(stickyBetween) || 4));
    const ok = await executeModRequest(
      'sticky-publish',
      '/api/mod/bot/sticky',
      'POST',
      {
        channelId: stickyChannelId,
        title: stickyTitle.trim() || 'Pinned Channel Notice',
        content: stickyContent.trim(),
        colorHex: stickyColorHex,
        minMessagesBetween: betweenNum,
      },
      `${copy.modStickyPublishBtn} — OK`,
      false,
      false,
    );
    if (ok) {
      setStickyTitle('');
      setStickyContent('');
    }
  };

  return (
    <div className="mt-5 space-y-6">
      {/* Bot Server Identity Strip */}
      <form
        onSubmit={(e) => void handleBotNicknameSave(e)}
        className="flex flex-col gap-3 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.modBotIdentityHeading}</span>
          {botNickname && (
            <span className="font-normal text-neutral-500 normal-case dark:text-neutral-400">
              · {botNickname}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            maxLength={32}
            value={botNickInput}
            onChange={(e) => setBotNickInput(e.target.value)}
            placeholder={copy.modBotNickPlaceholder}
            className="min-h-[34px] min-w-0 w-full rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:w-auto sm:min-w-[180px]"
          />
          <button
            type="submit"
            disabled={busyAction !== null}
            className="btn-keycap-primary min-h-[34px] cursor-pointer px-3 py-1 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
          >
            {copy.modBotNickSaveBtn}
          </button>
        </div>
      </form>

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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10px] tracking-wider text-neutral-700 uppercase dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={broadcastMode}
                  onChange={(e) => {
                    soundEngine.playTapDetent();
                    setBroadcastMode(e.target.checked);
                    if (e.target.checked && broadcastChannelIds.length === 0 && channelId) {
                      setBroadcastChannelIds([channelId]);
                    }
                  }}
                  className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                />
                <Radio className="h-3 w-3" aria-hidden="true" />
                <span>{copy.modDispatchBroadcastToggle}</span>
              </label>

              {mode !== 'poll' && (
                <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10px] tracking-wider text-neutral-700 uppercase dark:text-neutral-300">
                  <input
                    type="checkbox"
                    checked={scheduleEnabled}
                    onChange={(e) => {
                      soundEngine.playTapDetent();
                      setScheduleEnabled(e.target.checked);
                    }}
                    className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                  />
                  <CalendarClock className="h-3 w-3" aria-hidden="true" />
                  <span>{copy.modDispatchScheduleToggle}</span>
                </label>
              )}
            </div>

            {broadcastMode ? (
              <div className="space-y-1.5 rounded-[2px] border border-neutral-200 p-2.5 dark:border-neutral-800">
                <div className="flex items-center justify-between font-mono text-[9.5px] text-neutral-600 uppercase dark:text-neutral-400">
                  <span>{copy.modDispatchChannelLabel}</span>
                  <span className="tabular-nums">
                    {copy.modDispatchBroadcastCount(broadcastChannelIds.length)}
                  </span>
                </div>
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pt-1">
                  {textChannels.map((ch) => {
                    const selected = broadcastChannelIds.includes(ch.id);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playTapDetent();
                          setBroadcastChannelIds((prev) =>
                            prev.includes(ch.id)
                              ? prev.filter((id) => id !== ch.id)
                              : prev.length < 8
                                ? [...prev, ch.id]
                                : prev,
                          );
                        }}
                        className={`cursor-pointer px-2.5 py-1 font-mono text-[10px] whitespace-nowrap ${
                          selected ? 'btn-keycap-active' : 'btn-keycap'
                        }`}
                      >
                        #{ch.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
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
            )}

            {scheduleEnabled && mode !== 'poll' && (
              <div className="grid gap-3 rounded-[2px] border border-neutral-200 p-3 dark:border-neutral-800 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="block font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                    {copy.modDispatchScheduleWhenLabel}
                  </span>
                  <input
                    type="datetime-local"
                    dir="ltr"
                    value={scheduleWhen}
                    onChange={(e) => setScheduleWhen(e.target.value)}
                    className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="block font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                    {copy.modDispatchScheduleRepeatLabel}
                  </span>
                  <select
                    value={scheduleRecurrence}
                    onChange={(e) =>
                      setScheduleRecurrence(e.target.value as ScheduledDispatchRecurrence)
                    }
                    className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                  >
                    <option value="once">{copy.modDispatchRecurrenceOnce}</option>
                    <option value="6h">{copy.modDispatchRecurrence6h}</option>
                    <option value="12h">{copy.modDispatchRecurrence12h}</option>
                    <option value="24h">{copy.modDispatchRecurrence24h}</option>
                    <option value="7d">{copy.modDispatchRecurrence7d}</option>
                  </select>
                </label>
              </div>
            )}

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

            {mode !== 'poll' && (
              <div className="space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
                <span className="block font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.modDispatchReactionsLabel}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => toggleReactionSeed(emoji)}
                      className={`cursor-pointer px-2.5 py-1 text-xs ${
                        seedReactions.includes(emoji) ? 'btn-keycap-active' : 'btn-keycap'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                  {seedReactions
                    .filter((e) => !QUICK_REACTIONS.includes(e as (typeof QUICK_REACTIONS)[number]))
                    .map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => toggleReactionSeed(emoji)}
                        className="btn-keycap-active cursor-pointer px-2.5 py-1 text-xs"
                      >
                        {emoji}
                      </button>
                    ))}
                  <input
                    type="text"
                    maxLength={16}
                    value={customReactionInput}
                    onChange={(e) => setCustomReactionInput(e.target.value)}
                    placeholder={copy.modDispatchCustomReactionPlaceholder}
                    className="w-28 rounded-[2px] border border-neutral-300 bg-transparent px-2 py-1 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={!customReactionInput.trim()}
                    onClick={() => {
                      const val = customReactionInput.trim();
                      if (val) {
                        toggleReactionSeed(val);
                        setCustomReactionInput('');
                      }
                    }}
                    className="btn-keycap cursor-pointer px-2.5 py-1 font-mono text-[9.5px] uppercase"
                  >
                    {copy.modDispatchAddReactionBtn}
                  </button>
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
                {scheduleEnabled && mode !== 'poll' ? (
                  <CalendarClock className="relative z-10 h-3.5 w-3.5" />
                ) : mode === 'poll' ? (
                  <BarChart3 className="relative z-10 h-3.5 w-3.5" />
                ) : (
                  <Send className="relative z-10 h-3.5 w-3.5" />
                )}
                <span className="relative z-10">
                  {scheduleEnabled && mode !== 'poll'
                    ? copy.modDispatchScheduleSubmitBtn
                    : copy.modDispatchSendBtn}
                </span>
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
                  className="min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:w-auto sm:min-w-[140px]"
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

      {/* Scheduled & Repeating Bot Queue */}
      <div>
        <h3 className="mb-3 flex items-center gap-2 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{copy.modDispatchScheduledHeading}</span>
        </h3>
        {scheduledDispatches.length > 0 ? (
          <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {scheduledDispatches.map((job) => (
              <li
                key={job.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[10.5px] uppercase text-neutral-950 dark:text-white">
                    <span className="font-semibold">#{job.channelName}</span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {job.recurrence === 'once'
                        ? copy.modDispatchRecurrenceOnce
                        : job.recurrence === '6h'
                          ? copy.modDispatchRecurrence6h
                          : job.recurrence === '12h'
                            ? copy.modDispatchRecurrence12h
                            : job.recurrence === '24h'
                              ? copy.modDispatchRecurrence24h
                              : copy.modDispatchRecurrence7d}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums text-neutral-500 dark:text-neutral-400">
                      {formatDispatchTime(job.nextRunAt, lang)}
                    </span>
                  </p>
                  <p dir="auto" className="mt-0.5 truncate text-xs text-neutral-800 dark:text-neutral-200">
                    {job.embed?.title || job.content || job.embed?.description}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void executeModRequest(
                        `run-sched-${job.id}`,
                        `/api/mod/bot/schedule/${encodeURIComponent(job.id)}/run`,
                        'POST',
                        {},
                        `${copy.modDispatchRunNowBtn} — OK`,
                        false,
                        false,
                      )
                    }
                    className="btn-keycap-primary cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                  >
                    <Play className="h-3 w-3" />
                    <span>{copy.modDispatchRunNowBtn}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void executeModRequest(
                        `del-sched-${job.id}`,
                        `/api/mod/bot/schedule/${encodeURIComponent(job.id)}`,
                        'DELETE',
                        {},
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
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-[3px] border border-neutral-200 px-4 py-5 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
            {copy.modDispatchScheduledEmpty}
          </p>
        )}
      </div>

      {/* Sent Dispatches History with Live Edit / React / Thread / Pin / Delete */}
      <div>
        <h3 className="mb-3 font-mono text-[10.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400">
          {copy.modDispatchHistoryHeading}
        </h3>
        {dispatches.length > 0 ? (
          <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {dispatches.map((item) => {
              const isEditing = editingDispatchId === item.messageId;
              const isCreatingThread = threadDispatchId === item.messageId;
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
                        {item.editedAt ? ' · Edited' : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {!isDm && (
                        <>
                          {(['✅', '🔥', '❤️'] as const).map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() =>
                                void executeModRequest(
                                  `react-${item.messageId}-${emoji}`,
                                  `/api/mod/bot/message/${item.channelId}/${item.messageId}/react`,
                                  'POST',
                                  { emoji, channelName: item.channelName },
                                  `${emoji} — OK`,
                                  false,
                                  false,
                                )
                              }
                              className="btn-keycap cursor-pointer px-2 py-1 text-xs"
                              aria-label={`React ${emoji}`}
                            >
                              {emoji}
                            </button>
                          ))}
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => {
                              soundEngine.playTapDetent();
                              if (isCreatingThread) {
                                setThreadDispatchId(null);
                                setThreadNameInput('');
                              } else {
                                setThreadDispatchId(item.messageId);
                                setThreadNameInput(item.embedTitle || item.preview.slice(0, 60));
                              }
                            }}
                            className="btn-keycap cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                          >
                            <MessageSquarePlus className="h-3 w-3" />
                            <span>{copy.modDispatchStartThreadBtn}</span>
                          </button>
                        </>
                      )}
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

                  {isCreatingThread && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        type="text"
                        maxLength={100}
                        value={threadNameInput}
                        onChange={(e) => setThreadNameInput(e.target.value)}
                        placeholder={copy.modDispatchThreadPlaceholder}
                        className="min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:w-auto sm:min-w-[200px]"
                      />
                      <button
                        type="button"
                        disabled={busyAction !== null || !threadNameInput.trim()}
                        onClick={() => void handleCreateThreadForDispatch(item)}
                        className="btn-keycap-primary cursor-pointer px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
                      >
                        {copy.modDispatchCreateThreadBtn}
                      </button>
                    </div>
                  )}

                  {isEditing && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        type="text"
                        maxLength={2000}
                        value={editingContent}
                        onChange={(e) => setEditingContent(e.target.value)}
                        className="min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-3 py-1.5 text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:w-auto sm:min-w-[200px]"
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

      {/* Automated Welcome & Auto-Role Bot Configuration */}
      <form
        onSubmit={(e) => void handleSaveWelcomeConfig(e)}
        className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.modWelcomeHeading}</span>
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.modWelcomeSubheading}
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10.5px] text-neutral-800 dark:text-neutral-200">
            <input
              type="checkbox"
              checked={welcomeEnabled}
              onChange={(e) => setWelcomeEnabled(e.target.checked)}
              className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
            />
            <span>{copy.modWelcomeEnableLabel}</span>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="block font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
              {copy.modWelcomeChannelLabel}
            </span>
            <select
              value={welcomeChannelId}
              onChange={(e) => setWelcomeChannelId(e.target.value)}
              className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
            >
              {textChannels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  #{ch.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="block font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
              {copy.modWelcomeAutoRoleLabel}
            </span>
            <select
              value={welcomeAutoRoleId}
              onChange={(e) => setWelcomeAutoRoleId(e.target.value)}
              className="min-h-[36px] w-full rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
            >
              <option value="">{copy.modWelcomeNoAutoRole}</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            maxLength={256}
            value={welcomeTitle}
            onChange={(e) => setWelcomeTitle(e.target.value)}
            placeholder={copy.modWelcomeTitlePlaceholder}
            className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs font-medium text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-2"
          />
          <div className="flex items-center gap-2">
            <span className="font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
              {copy.modDispatchEmbedColorLabel}:
            </span>
            <input
              type="color"
              value={welcomeColorHex}
              onChange={(e) => setWelcomeColorHex(e.target.value)}
              className="h-7 w-10 cursor-pointer border border-neutral-300 bg-transparent p-0 dark:border-neutral-700"
            />
          </div>
        </div>

        <textarea
          rows={2}
          maxLength={1500}
          value={welcomeMessage}
          onChange={(e) => setWelcomeMessage(e.target.value)}
          placeholder={copy.modWelcomeMessagePlaceholder}
          className="w-full resize-y rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
        />

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={busyAction !== null || !welcomeChannelId}
            onClick={() =>
              void executeModRequest(
                'bot-welcome-test',
                '/api/mod/bot/welcome/test',
                'POST',
                {
                  channelId: welcomeChannelId,
                  title: welcomeTitle.trim(),
                  message: welcomeMessage.trim(),
                  colorHex: welcomeColorHex,
                },
                `${copy.modWelcomeTestBtn} — OK`,
                false,
                false,
              )
            }
            className="btn-keycap min-h-[36px] cursor-pointer px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
          >
            {copy.modWelcomeTestBtn}
          </button>
          <PhysicalButton
            type="submit"
            disabled={busyAction !== null}
            className="btn-keycap-primary min-h-[36px] cursor-pointer px-4 py-1.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
          >
            <span className="relative z-10">{copy.modWelcomeSaveBtn}</span>
          </PhysicalButton>
        </div>
      </form>

      {/* Bot Auto-Responder & !Commands Studio */}
      <div className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-3 dark:border-neutral-800">
          <div>
            <h3 className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.modResponderHeading}</span>
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.modResponderSubheading}
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null || autoResponders.length === 0}
            onClick={handleScanResponders}
            className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
          >
            <RefreshCw className={`h-3 w-3 ${busyAction === 'responder-scan' ? 'animate-spin' : ''}`} />
            <span>{copy.modResponderScanNowBtn}</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleCreateResponder(e)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              maxLength={80}
              value={respTrigger}
              onChange={(e) => setRespTrigger(e.target.value)}
              placeholder={copy.modResponderTriggerPlaceholder}
              className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
            />
            <select
              value={respMode}
              onChange={(e) => setRespMode(e.target.value as BotAutoResponderMatchMode)}
              className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
            >
              <option value="startsWith">{copy.modResponderModeStarts}</option>
              <option value="exact">{copy.modResponderModeExact}</option>
              <option value="contains">{copy.modResponderModeContains}</option>
            </select>
            <select
              value={respChannelId}
              onChange={(e) => setRespChannelId(e.target.value)}
              className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
            >
              <option value="">{copy.modResponderAllChannels}</option>
              {textChannels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  #{ch.name}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={2}
            maxLength={1500}
            value={respReply}
            onChange={(e) => setRespReply(e.target.value)}
            placeholder={copy.modResponderReplyPlaceholder}
            className="w-full resize-y rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
          />

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10.5px] text-neutral-800 dark:text-neutral-200">
              <input
                type="checkbox"
                checked={respAsEmbed}
                onChange={(e) => setRespAsEmbed(e.target.checked)}
                className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
              />
              <span>{copy.modResponderEmbedToggle}</span>
            </label>

            {respAsEmbed && (
              <>
                <input
                  type="text"
                  maxLength={120}
                  value={respEmbedTitle}
                  onChange={(e) => setRespEmbedTitle(e.target.value)}
                  placeholder={copy.modResponderEmbedTitlePlaceholder}
                  className="min-w-0 w-full flex-1 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:w-auto sm:min-w-[160px]"
                />
                <input
                  type="color"
                  value={respColorHex}
                  onChange={(e) => setRespColorHex(e.target.value)}
                  aria-label={copy.modDispatchEmbedColorLabel}
                  className="h-7 w-9 cursor-pointer border border-neutral-300 bg-transparent p-0 dark:border-neutral-700"
                />
              </>
            )}

            <input
              type="text"
              maxLength={32}
              value={respReaction}
              onChange={(e) => setRespReaction(e.target.value)}
              placeholder={copy.modResponderReactionPlaceholder}
              className="w-36 rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
            />

            <label className="inline-flex items-center gap-1.5 font-mono text-[10px] text-neutral-600 dark:text-neutral-400">
              <span>{copy.modResponderCooldownLabel}:</span>
              <input
                type="number"
                min={5}
                max={3600}
                value={respCooldown}
                onChange={(e) => setRespCooldown(e.target.value)}
                className="w-16 rounded-[2px] border border-neutral-300 bg-transparent px-2 py-1 font-mono text-xs text-neutral-950 tabular-nums focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
              />
            </label>

            <PhysicalButton
              type="submit"
              disabled={busyAction !== null || !respTrigger.trim() || !respReply.trim()}
              className="btn-keycap-primary ms-auto min-h-[36px] cursor-pointer gap-1.5 px-4 py-1.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
            >
              <Plus className="relative z-10 h-3 w-3" />
              <span className="relative z-10">{copy.modResponderAddBtn}</span>
            </PhysicalButton>
          </div>
        </form>

        {autoResponders.length > 0 ? (
          <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {autoResponders.map((rule) => (
              <li
                key={rule.id}
                className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-neutral-950 dark:text-white">
                      {rule.trigger}
                    </span>
                    <span className="font-mono text-[9.5px] tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
                      {rule.matchMode} · {rule.channelName ? `#${rule.channelName}` : copy.modResponderAllChannels}
                    </span>
                    <span className="font-mono text-[9.5px] text-neutral-500 tabular-nums dark:text-neutral-400">
                      · {copy.modResponderHitsLabel(rule.hitCount)} · {rule.cooldownSeconds}s
                    </span>
                    {rule.reactionEmoji && <span className="text-xs">{rule.reactionEmoji}</span>}
                  </div>
                  <p dir="auto" className="truncate text-xs text-neutral-600 dark:text-neutral-300">
                    {rule.replyText}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void executeModRequest(
                        `responder-toggle-${rule.id}`,
                        `/api/mod/bot/responders/${encodeURIComponent(rule.id)}/toggle`,
                        'POST',
                        {},
                        `${rule.trigger} — ${!rule.enabled ? copy.graphicsValueOn : copy.graphicsValueOff}`,
                        false,
                        false,
                      )
                    }
                    className={`cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase ${
                      rule.enabled ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    <span>{rule.enabled ? copy.graphicsValueOn : copy.graphicsValueOff}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void executeModRequest(
                        `responder-del-${rule.id}`,
                        `/api/mod/bot/responders/${encodeURIComponent(rule.id)}`,
                        'DELETE',
                        {},
                        `${rule.trigger} — ${copy.modDispatchDeleteBtn}`,
                        false,
                        false,
                      )
                    }
                    className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-[3px] border border-neutral-200 px-4 py-5 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
            {copy.modResponderEmpty}
          </p>
        )}
      </div>

      {/* Bot Reaction Roles Studio */}
      <div className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-3 dark:border-neutral-800">
          <div>
            <h3 className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
              <Tags className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.modReactionRolesHeading}</span>
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.modReactionRolesSubheading}
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null || reactionRolePanels.length === 0}
            onClick={() =>
              void executeModRequest(
                'rr-sync',
                '/api/mod/bot/reaction-roles/sync',
                'POST',
                {},
                `${copy.modReactionRoleSyncNowBtn} — OK`,
                false,
                true,
              )
            }
            className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
          >
            <RefreshCw className={`h-3 w-3 ${busyAction === 'rr-sync' ? 'animate-spin' : ''}`} />
            <span>{copy.modReactionRoleSyncNowBtn}</span>
          </button>
        </div>

        <form onSubmit={(e) => void handlePublishReactionPanel(e)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={rrChannelId}
              onChange={(e) => setRrChannelId(e.target.value)}
              className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
            >
              {textChannels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  #{ch.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={200}
              value={rrTitle}
              onChange={(e) => setRrTitle(e.target.value)}
              placeholder={copy.modReactionRoleTitlePlaceholder}
              className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
            />
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                {copy.modDispatchEmbedColorLabel}:
              </span>
              <input
                type="color"
                value={rrColorHex}
                onChange={(e) => setRrColorHex(e.target.value)}
                className="h-7 w-10 cursor-pointer border border-neutral-300 bg-transparent p-0 dark:border-neutral-700"
              />
            </div>
          </div>

          <input
            type="text"
            maxLength={500}
            value={rrDesc}
            onChange={(e) => setRrDesc(e.target.value)}
            placeholder={copy.modReactionRoleDescPlaceholder}
            className="w-full rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
          />

          <div className="space-y-2">
            {rrRows.map((row, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  maxLength={32}
                  value={row.emoji}
                  onChange={(e) =>
                    setRrRows((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, emoji: e.target.value } : item)),
                    )
                  }
                  placeholder={copy.modReactionRoleEmojiPlaceholder}
                  className="rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-2"
                />
                <select
                  value={row.roleId}
                  onChange={(e) =>
                    setRrRows((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, roleId: e.target.value } : item)),
                    )
                  }
                  className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white sm:col-span-4"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={80}
                  value={row.label}
                  onChange={(e) =>
                    setRrRows((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                    )
                  }
                  placeholder={copy.modReactionRoleLabelPlaceholder}
                  className="rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-5"
                />
                <button
                  type="button"
                  disabled={rrRows.length <= 1}
                  onClick={() => setRrRows((prev) => prev.filter((_, i) => i !== idx))}
                  className="btn-keycap cursor-pointer px-2 py-1.5 font-mono text-xs disabled:opacity-40 sm:col-span-1"
                  aria-label={copy.modDispatchDeleteBtn}
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {rrRows.length < 6 && (
                <button
                  type="button"
                  onClick={() => {
                    const fallbackEmoji = QUICK_REACTIONS[rrRows.length % QUICK_REACTIONS.length] || '⭐';
                    setRrRows((prev) => [
                      ...prev,
                      { emoji: fallbackEmoji, roleId: roles[0]?.id ?? '', label: '' },
                    ]);
                  }}
                  className="btn-keycap cursor-pointer gap-1 px-2.5 py-1.5 font-mono text-[10px] tracking-wider uppercase"
                >
                  <Plus className="h-3 w-3" />
                  <span>{copy.modReactionRoleAddRowBtn}</span>
                </button>
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[10.5px] text-neutral-800 dark:text-neutral-200">
                <input
                  type="checkbox"
                  checked={rrSyncRemovals}
                  onChange={(e) => setRrSyncRemovals(e.target.checked)}
                  className="h-3.5 w-3.5 accent-neutral-950 dark:accent-white"
                />
                <span>{copy.modReactionRoleSyncRemovalsLabel}</span>
              </label>
            </div>

            <PhysicalButton
              type="submit"
              disabled={busyAction !== null || !rrChannelId || roles.length === 0}
              className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-4 py-1.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
            >
              <Send className="relative z-10 h-3 w-3" />
              <span className="relative z-10">{copy.modReactionRolePublishBtn}</span>
            </PhysicalButton>
          </div>
        </form>

        {reactionRolePanels.length > 0 ? (
          <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {reactionRolePanels.map((panel) => (
              <li
                key={panel.id}
                className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-neutral-950 dark:text-white">
                      {panel.title}
                    </span>
                    <span className="font-mono text-[9.5px] text-neutral-500 uppercase dark:text-neutral-400">
                      #{panel.channelName} · {copy.modReactionRoleGrantedLabel(panel.grantedCount)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 font-mono text-[10px] text-neutral-600 dark:text-neutral-300">
                    {panel.mappings.map((m, i) => (
                      <span key={`${panel.id}-${i}`}>
                        {m.emoji} {m.roleName}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void executeModRequest(
                        `rr-toggle-${panel.id}`,
                        `/api/mod/bot/reaction-roles/${encodeURIComponent(panel.id)}/toggle`,
                        'POST',
                        {},
                        `${panel.title} — ${!panel.enabled ? copy.graphicsValueOn : copy.graphicsValueOff}`,
                        false,
                        false,
                      )
                    }
                    className={`cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase ${
                      panel.enabled ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    <span>{panel.enabled ? copy.graphicsValueOn : copy.graphicsValueOff}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void executeModRequest(
                        `rr-del-${panel.id}`,
                        `/api/mod/bot/reaction-roles/${encodeURIComponent(panel.id)}`,
                        'DELETE',
                        {},
                        `${panel.title} — ${copy.modDispatchDeleteBtn}`,
                        false,
                        false,
                      )
                    }
                    className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-[3px] border border-neutral-200 px-4 py-5 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
            {copy.modReactionRoleEmpty}
          </p>
        )}
      </div>

      {/* Sticky Channel Notice Bot */}
      <div className="space-y-4 rounded-[3px] border border-neutral-200 p-4 dark:border-neutral-800 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-3 dark:border-neutral-800">
          <div>
            <h3 className="flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-neutral-950 uppercase dark:text-white">
              <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.modStickyHeading}</span>
            </h3>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {copy.modStickySubheading}
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null || stickyMessages.length === 0}
            onClick={() =>
              void executeModRequest(
                'sticky-run',
                '/api/mod/bot/sticky/run',
                'POST',
                {},
                `${copy.modStickyRefreshNowBtn} — OK`,
                false,
                false,
              )
            }
            className="btn-keycap min-h-[34px] cursor-pointer gap-1.5 px-3 py-1.5 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase"
          >
            <RefreshCw className={`h-3 w-3 ${busyAction === 'sticky-run' ? 'animate-spin' : ''}`} />
            <span>{copy.modStickyRefreshNowBtn}</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleCreateSticky(e)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <select
              value={stickyChannelId}
              onChange={(e) => setStickyChannelId(e.target.value)}
              className="min-h-[36px] rounded-[2px] border border-neutral-300 bg-transparent px-2.5 py-1.5 font-mono text-xs text-neutral-950 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
            >
              {textChannels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  #{ch.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={200}
              value={stickyTitle}
              onChange={(e) => setStickyTitle(e.target.value)}
              placeholder={copy.modStickyTitlePlaceholder}
              className="rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white sm:col-span-2"
            />
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase dark:text-neutral-400">
                {copy.modDispatchEmbedColorLabel}:
              </span>
              <input
                type="color"
                value={stickyColorHex}
                onChange={(e) => setStickyColorHex(e.target.value)}
                className="h-7 w-10 cursor-pointer border border-neutral-300 bg-transparent p-0 dark:border-neutral-700"
              />
            </div>
          </div>

          <textarea
            rows={2}
            maxLength={1800}
            value={stickyContent}
            onChange={(e) => setStickyContent(e.target.value)}
            placeholder={copy.modStickyContentPlaceholder}
            className="w-full resize-y rounded-[2px] border border-neutral-300 bg-transparent px-3 py-2 text-xs text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 font-mono text-[10px] text-neutral-600 dark:text-neutral-400">
              <span>{copy.modStickyBetweenLabel}:</span>
              <input
                type="number"
                min={2}
                max={25}
                value={stickyBetween}
                onChange={(e) => setStickyBetween(e.target.value)}
                className="w-16 rounded-[2px] border border-neutral-300 bg-transparent px-2 py-1 font-mono text-xs text-neutral-950 tabular-nums focus:border-neutral-950 focus:outline-none dark:border-neutral-700 dark:text-white"
              />
            </label>

            <PhysicalButton
              type="submit"
              disabled={busyAction !== null || !stickyChannelId || !stickyContent.trim()}
              className="btn-keycap-primary min-h-[36px] cursor-pointer gap-1.5 px-4 py-1.5 font-mono text-[10px] font-medium tracking-wider whitespace-nowrap uppercase"
            >
              <Pin className="relative z-10 h-3 w-3" />
              <span className="relative z-10">{copy.modStickyPublishBtn}</span>
            </PhysicalButton>
          </div>
        </form>

        {stickyMessages.length > 0 ? (
          <ul className="divide-y divide-neutral-200 rounded-[3px] border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {stickyMessages.map((sticky) => (
              <li
                key={sticky.id}
                className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-neutral-950 dark:text-white">
                      #{sticky.channelName}
                    </span>
                    <span className="font-mono text-[10px] text-neutral-700 dark:text-neutral-300">
                      {sticky.title}
                    </span>
                    <span className="font-mono text-[9.5px] text-neutral-500 tabular-nums dark:text-neutral-400">
                      · {copy.modStickyRepostsLabel(sticky.repostCount)} · every {sticky.minMessagesBetween}
                    </span>
                  </div>
                  <p dir="auto" className="truncate text-xs text-neutral-600 dark:text-neutral-300">
                    {sticky.content}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void executeModRequest(
                        `sticky-force-${sticky.id}`,
                        '/api/mod/bot/sticky/run',
                        'POST',
                        { forceId: sticky.id },
                        `#${sticky.channelName} — ${copy.modStickyRefreshNowBtn}`,
                        false,
                        false,
                      )
                    }
                    className="btn-keycap cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                    title={copy.modStickyRefreshNowBtn}
                  >
                    <Play className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void executeModRequest(
                        `sticky-toggle-${sticky.id}`,
                        `/api/mod/bot/sticky/${encodeURIComponent(sticky.id)}/toggle`,
                        'POST',
                        {},
                        `#${sticky.channelName} — ${!sticky.enabled ? copy.graphicsValueOn : copy.graphicsValueOff}`,
                        false,
                        false,
                      )
                    }
                    className={`cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase ${
                      sticky.enabled ? 'btn-keycap-active' : 'btn-keycap'
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    <span>{sticky.enabled ? copy.graphicsValueOn : copy.graphicsValueOff}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void executeModRequest(
                        `sticky-del-${sticky.id}`,
                        `/api/mod/bot/sticky/${encodeURIComponent(sticky.id)}`,
                        'DELETE',
                        {},
                        `#${sticky.channelName} — ${copy.modDispatchDeleteBtn}`,
                        false,
                        false,
                      )
                    }
                    className="btn-keycap-danger cursor-pointer gap-1 px-2.5 py-1 font-mono text-[9.5px] tracking-wider whitespace-nowrap uppercase"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-[3px] border border-neutral-200 px-4 py-5 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
            {copy.modStickyEmpty}
          </p>
        )}
      </div>
    </div>
  );
}
