export type Language = 'en' | 'ar';
export type ThemeMode = 'dark' | 'light';

export interface RuleEntry {
  id: string;
  title: string;
  summary: string;
  detail: string;
}

interface CopyBundle {
  title: string;
  subtitle: string;
  clickToOpen: string;
  clickToCloseHint: string;
  ledgerKicker: string;
  membersLabel: (count: number, online?: number | null) => string;
  sinceLabel: (year: string) => string;
  discordInviteLabel: string;
  darkLabel: string;
  lightLabel: string;
  soundOnLabel: string;
  soundOffLabel: string;
  waitingSyncTitle: string;
  waitingSyncHint: string;
  copiedLabel: string;
  copyUsernameHint: string;
  serverMembersBadge: (total: number, online: number | null) => string;
  searchPlaceholder: string;
  allRolesLabel: string;
  clearFilterLabel: string;
  noMatchesTitle: string;
  noMatchesHint: string;
  refreshLabel: string;
  syncedJustNow: string;
  syncedMinutesAgo: (mins: number) => string;
  syncedHoursAgo: (hours: number) => string;
  syncedDateLabel: (dateStr: string) => string;
  pullToOpenHint: string;
  pullToCloseHint: string;
  syncErrorHint: string;
  retryLabel: string;
  rolesCountLabel: (count: number) => string;
  joinedDateLabel: string;
  ranksLabel: string;
  expandDetailsLabel: string;
  collapseDetailsLabel: string;
  copyInviteLabel: string;
  backToTopLabel: string;
  filteredCountLabel: (shown: number, total: number) => string;
  // Section tabs inside the scroll
  tabRoster: string;
  tabTopActive: string;
  tabRules: string;
  // Server age timer outside the scroll
  serverTimerKicker: string;
  serverFoundedPrefix: string;
  timerUnits: {
    days: string;
    hours: string;
    minutes: string;
    seconds: string;
  };
  timerSoundOn: string;
  timerSoundOff: string;
  // Wheel unfurl & resize
  wheelOpenHint: string;
  resizeHint: string;
  resetSizeLabel: string;
  // Top active stats
  topActiveHeading: string;
  topActiveSubheading: string;
  periodToday: string;
  periodWeekly: string;
  periodMonthly: string;
  periodAllTime: string;
  periodSubheadingToday: string;
  periodSubheadingWeekly: string;
  periodSubheadingMonthly: string;
  periodSubheadingAllTime: string;
  totalMsgsTodayLabel: string;
  messagesMetricLabel: string;
  voiceTimeMetricLabel: string;
  activeSendersLabel: string;
  onlineNowLabel: string;
  voiceTodayLabel: string;
  voiceTotalLabel: string;
  liveVoiceHeading: string;
  inVoiceNowLabel: (count: number) => string;
  inVoiceBadge: string;
  voiceHoursLabel: string;
  messagesTodayLabel: string;
  filterAllActivity: string;
  filterVoiceHours: string;
  filterMessages: string;
  sortRankLabel: string;
  sortVoiceLabel: string;
  sortActiveLabel: string;
  msgsCount: (count: number) => string;
  msgsTodayCount: (count: number) => string;
  msgsWeekCount: (count: number) => string;
  voiceMinsToday: (mins: number) => string;
  voiceTotalCompact: (formatted: string) => string;
  voiceTodayCompact: (formatted: string) => string;
  activeJustNow: string;
  activeMinsAgo: (mins: number) => string;
  activeHoursAgo: (hours: number) => string;
  noMessageStatsTitle: string;
  noMessageStatsHint: string;
  noVoiceStatsTitle: string;
  noVoiceStatsHint: string;
  inductedRosterHeading: string;
  // Rules menu
  rulesHeading: string;
  rulesSubheading: string;
  copyRulesLabel: string;
  ruleClausePrefix: (num: number) => string;
  rulesList: RuleEntry[];
  // Tactile ledger endorsement & ribbon
  endorseSealAction: string;
  endorsedSealLabel: (count: number) => string;
  ribbonPullHint: string;
  chronometerWindHint: string;
  chronometerAnniversaryPrefix: string;
  chronometerAgeToggleHint: string;
  loupeLabel: string;
  loupeActiveLabel: string;
  randomSpotlightLabel: string;
  copyLeaderboardLabel: string;
  dossierCopiedIdLabel: string;
  activitySplitLabel: (msgPct: number, voicePct: number) => string;
  peelCornerHint: string;
  sealHoldHint: string;
  bookmarkPinLabel: string;
  bookmarkJumpLabel: string;
  bookmarkClearLabel: string;
  rulesSignAction: string;
  rulesSignedStatus: (dateStr: string) => string;
  rulesClearSignLabel: string;
  plumbCordHint: string;
  // Chronicle tab
  tabChronicle: string;
  chronicleHeading: string;
  chronicleSubheading: string;
  chronicleFoundedLabel: string;
  chronicleSwornLabel: string;
  chronicleAvgTenureLabel: string;
  chronicleTotalActivityLabel: string;
  chronicleMilestoneFounding: string;
  chronicleMilestoneNewest: string;
  chronicleMilestoneVoice: string;
  chronicleMilestoneSpeaker: string;
  chronicleTimelineHeading: string;
  chronicleSortNewest: string;
  chronicleSortOldest: string;
  chronicleInductionIndex: (num: number) => string;
  chronicleEmptyTitle: string;
  chronicleEmptyHint: string;
  daysTenureLabel: (days: number) => string;
  // Hierarchy view
  viewListLabel: string;
  viewHierarchyLabel: string;
  rankDistributionLabel: string;
  tierMembersCount: (count: number) => string;
  // Member Credential
  issueCredentialLabel: string;
  credentialTitle: string;
  credentialAccessionPrefix: string;
  credentialTenureLabel: string;
  credentialMessagesLabel: string;
  credentialVoiceLabel: string;
  credentialDownloadPng: string;
  credentialDownloading: string;
  credentialCopySummary: string;
  credentialPaperLight: string;
  credentialPaperDark: string;
  credentialSealCaption: string;
  closeModalLabel: string;
  // Desk Guide
  deskGuideLabel: string;
  deskGuideTitle: string;
  deskGuideSubheading: string;
  deskGuideGesturesHeading: string;
  deskGuideShortcutsHeading: string;
  deskGuideGestures: Array<{ label: string; detail: string }>;
  deskGuideShortcuts: Array<{ keyLabel: string; detail: string }>;
  // Owner / Admin Auth & Moderation Desk
  ownerAccessLabel: string;
  modDeskLabel: string;
  tabModeration: string;
  moderateMemberLabel: string;
  authModalTitle: string;
  authModalSubheading: string;
  authDiscordSignIn: string;
  authDiscordConnecting: string;
  authDiscordUnavailable: string;
  authPasskeyToggle: string;
  authPasskeyLabel: string;
  authPasskeyPlaceholder: string;
  authPasskeySubmit: string;
  authClaimTitle: string;
  authClaimHint: string;
  authClaimPlaceholder: string;
  authClaimSubmit: string;
  authSignedInAs: (displayName: string, roleLabel: string) => string;
  authDeniedMessage: string;
  authRoleOwner: string;
  authRoleAdmin: string;
  authRolePasskey: string;
  authRoleMember: string;
  authOpenModDesk: string;
  authSignOut: string;
  modHeading: string;
  modSubheading: string;
  modBotMissingWarning: string;
  modRefreshLabel: string;
  modMetricLiveVoice: string;
  modMetricTimedOut: string;
  modMetricBans: string;
  modMetricBlacklist: string;
  modSubActions: string;
  modSubBlacklist: string;
  modSubAudit: string;
  modSelectTargetHeading: string;
  modSearchMembersPlaceholder: string;
  modDirectIdPlaceholder: string;
  modUseIdButton: string;
  modReasonLabel: string;
  modReasonPlaceholder: string;
  modVoiceGroupLabel: string;
  modVoiceMute: string;
  modVoiceUnmute: string;
  modVoiceDeafen: string;
  modVoiceUndeafen: string;
  modVoiceStatusInVc: (channel: string) => string;
  modVoiceStatusOffline: string;
  modTimeoutGroupLabel: string;
  modTimeout5m: string;
  modTimeout10m: string;
  modTimeout1h: string;
  modTimeout1d: string;
  modTimeout7d: string;
  modTimeoutClear: string;
  modTimedOutUntil: (timeStr: string) => string;
  modBanishGroupLabel: string;
  modKickLabel: string;
  modBanLabel: string;
  modConfirmKickLabel: string;
  modConfirmBanLabel: string;
  modCancelLabel: string;
  modPurgeLabel: string;
  modPurgeNone: string;
  modPurge1d: string;
  modPurge7d: string;
  modAlsoBlacklistLabel: string;
  modProtectedOwnerLabel: string;
  modBlacklistAddHeading: string;
  modBlacklistIdPlaceholder: string;
  modBlacklistNamePlaceholder: string;
  modBlacklistReasonPlaceholder: string;
  modBlacklistBanNowLabel: string;
  modBlacklistAddBtn: string;
  modBlacklistListHeading: string;
  modBlacklistEmpty: string;
  modBlacklistRemoveBtn: string;
  modBlacklistUnbanRemoveBtn: string;
  modServerBansHeading: string;
  modServerBansEmpty: string;
  modUnbanBtn: string;
  modAuditHeading: string;
  modAuditEmpty: string;
  modStatusMuted: string;
  modStatusDeafened: string;
  modStatusBlacklisted: string;
  modSubRooms: string;
  modVcDisconnectBtn: string;
  modVcMoveLabel: string;
  modVcMovePlaceholder: string;
  modVcMoveBtn: string;
  modNickGroupLabel: string;
  modNickPlaceholder: string;
  modNickSaveBtn: string;
  modNickClearBtn: string;
  modRolesGroupLabel: string;
  modRolesEmpty: string;
  modWarnGroupLabel: string;
  modWarnSeverityNotice: string;
  modWarnSeverityStrike: string;
  modWarnSeverityFinal: string;
  modWarnReasonPlaceholder: string;
  modWarnIssueBtn: string;
  modWarnCountBadge: (count: number) => string;
  modWarnRevokeBtn: string;
  modWarnThresholdAlert: (count: number) => string;
  modBatchToggleLabel: string;
  modBatchSelectedCount: (count: number) => string;
  modBatchClearLabel: string;
  modBatchHeading: string;
  modBatchMute: string;
  modBatchUnmute: string;
  modBatchTimeout10m: string;
  modBatchTimeout1h: string;
  modBatchKick: string;
  modBatchBanBlacklist: string;
  modBatchConfirmDanger: string;
  modRoomsHeading: string;
  modRoomsEmpty: string;
  modRoomMuteAll: string;
  modRoomUnmuteAll: string;
  modRoomActiveCount: (count: number) => string;
  modDecreeHeading: string;
  modDecreeHint: string;
  modDecreeTitlePlaceholder: string;
  modDecreeBodyPlaceholder: string;
  modDecreePublishBtn: string;
  modDecreeClearBtn: string;
  modAuditFilterAll: string;
  modAuditFilterVoice: string;
  modAuditFilterTimeout: string;
  modAuditFilterExpel: string;
  modAuditFilterRolesNick: string;
  modAuditFilterStrikes: string;
  modAuditFilterDecree: string;
  modAuditExportJson: string;
  modStrikesLedgerHeading: string;
  modStrikesLedgerEmpty: string;
  decreeBannerKicker: string;
  modSubServer: string;
  modSyncNowBtn: string;
  modSlowmodeHeading: string;
  modSlowmodeEmpty: string;
  modSlowmodeOff: string;
  modNotesGroupLabel: string;
  modNotePlaceholder: string;
  modNoteAddBtn: string;
  modNoteDeleteBtn: string;
  modTargetFilterAll: string;
  modTargetFilterVc: string;
  modTargetFilterMuted: string;
  modTargetFilterTimedOut: string;
  modTargetFilterStrikes: string;
  modRulesHeading: string;
  modRulesHint: string;
  modRulesAddBtn: string;
  modRulesSaveBtn: string;
  modRulesResetBtn: string;
  modRuleTitlePlaceholder: string;
  modRuleSummaryPlaceholder: string;
  modRuleDetailPlaceholder: string;
  modRuleRemoveBtn: string;
  modAuditFilterServer: string;
  presenceAllLabel: string;
  presenceOnlineLabel: string;
  presenceVoiceLabel: string;
  copyProfileLinkLabel: string;
  copiedLinkLabel: string;
  readingScaleLabel: string;
  rulesEditedNotice: string;
  // Graphics settings
  graphicsSettingsLabel: string;
  graphicsModalTitle: string;
  graphicsModalSubheading: string;
  graphicsPresetAutoTitle: string;
  graphicsPresetAutoDesc: (tierLabel: string) => string;
  graphicsPresetLowTitle: string;
  graphicsPresetLowDesc: string;
  graphicsPresetMediumTitle: string;
  graphicsPresetMediumDesc: string;
  graphicsPresetHighTitle: string;
  graphicsPresetHighDesc: string;
  graphicsActiveEffectsHeading: string;
  graphicsEffectCanvasLabel: string;
  graphicsEffect3DLabel: string;
  graphicsEffectPointerLabel: string;
  graphicsEffectShadowsLabel: string;
  graphicsValueOff: string;
  graphicsValueOn: string;
  graphicsValueLite: string;
  graphicsValueFull: string;
  graphicsValueRipplesOnly: string;
  graphicsValueFullGlow: string;
  graphicsValueLightweight: string;
  graphicsValueBalanced: string;
  graphicsValueFullShadows: string;
  graphicsResetAutoLabel: string;
  deskInstrumentsHeading: string;
  deskInstrumentsSubheading: string;
  deskInstrumentsEnableAll: string;
  deskInstrumentsDisableAll: string;
  deskInstrumentCompassName: string;
  deskInstrumentCompassDesc: string;
  deskInstrumentBellName: string;
  deskInstrumentBellDesc: string;
  deskInstrumentCoinName: string;
  deskInstrumentCoinDesc: string;
  // Archival Honours
  honorsLabel: string;
  honorHighCouncil: string;
  honorVeteran: string;
  honorVoiceSentinel: string;
  honorGrandOrator: string;
  honorLiveVoice: string;
  // Member Comparison
  compareBtnLabel: string;
  compareQueuedBtnLabel: string;
  compareBarTitle: string;
  compareBarSelectHint: string;
  compareVsRandomLabel: string;
  compareOpenBtnLabel: string;
  compareModalTitle: string;
  compareModalSubheading: string;
  compareMetricTenure: string;
  compareMetricMessagesTotal: string;
  compareMetricMessagesToday: string;
  compareMetricVoiceTotal: string;
  compareMetricVoiceToday: string;
  compareMetricRanks: string;
  compareSwapLabel: string;
  compareTieLabel: string;
  // Admin Panel Upgrades
  modReasonPresetsLabel: string;
  modReasonPresets: string[];
  modCustomTimeoutPlaceholder: string;
  modCustomTimeoutBtn: string;
  modCopyReportBtn: string;
  modCopyReportDone: string;
  modExportSnapshotBtn: string;
  // Physical Desk Compass & Coin
  deskCompassLabel: string;
  deskCompassHint: string;
  deskCoinLabel: string;
  deskCoinHint: string;
  deskCoinHeads: string;
  deskCoinTails: string;
  drawingMemberLabel: string;
  deskBellLabel: string;
  deskBellHint: string;
  deskBellChimeCallout: string;
  censusBarLabel: string;
  censusOfflineLabel: string;
  credentialStampHint: string;
  credentialVerifiedBadge: string;
  pinMemberLabel: string;
  unpinMemberLabel: string;
  pinnedStripTitle: string;
  pinnedFilterOnlyLabel: string;
  chronicleRankBreakdownHeading: string;
  chronicleRankBreakdownHint: string;
  soundVolumeHeading: string;
  soundVolumeSubheading: string;
  soundVolumeQuiet: string;
  soundVolumeStandard: string;
  soundVolumeRich: string;
  chronometerPulsePrefix: string;
  chronometerPulseSummary: (members: number, online: number, voice: number) => string;
  rulesSignerPlaceholder: string;
  rulesSignedByLabel: (name: string, dateStr: string) => string;
  viewGridLabel: string;
  compareTopTwoLabel: string;
  podiumDistinctionLabel: (place: number) => string;
  // Admin Bot Dispatch & Channel Tools
  modSubDispatch: string;
  modDispatchHeading: string;
  modDispatchSubheading: string;
  modDispatchChannelLabel: string;
  modDispatchModeMessage: string;
  modDispatchModeEmbed: string;
  modDispatchModePoll: string;
  modDispatchContentLabel: string;
  modDispatchContentPlaceholder: string;
  modDispatchReplyPlaceholder: string;
  modDispatchSuppressMentions: string;
  modDispatchSendBtn: string;
  modDispatchPreviewLabel: string;
  modDispatchEmbedAuthorPlaceholder: string;
  modDispatchEmbedTitlePlaceholder: string;
  modDispatchEmbedUrlPlaceholder: string;
  modDispatchEmbedDescPlaceholder: string;
  modDispatchEmbedFooterPlaceholder: string;
  modDispatchEmbedThumbPlaceholder: string;
  modDispatchEmbedImagePlaceholder: string;
  modDispatchEmbedColorLabel: string;
  modDispatchEmbedTimestampLabel: string;
  modDispatchFieldsHeading: string;
  modDispatchAddFieldBtn: string;
  modDispatchFieldNamePlaceholder: string;
  modDispatchFieldValuePlaceholder: string;
  modDispatchFieldInlineLabel: string;
  modDispatchPresetsHeading: string;
  modDispatchSaveTemplatePlaceholder: string;
  modDispatchSaveTemplateBtn: string;
  modDispatchSavedTemplatesHeading: string;
  modDispatchPollQuestionPlaceholder: string;
  modDispatchPollOptionPlaceholder: (index: number) => string;
  modDispatchPollAddOption: string;
  modDispatchPollDurationLabel: string;
  modDispatchPollMultiLabel: string;
  modDispatchHistoryHeading: string;
  modDispatchHistoryEmpty: string;
  modDispatchEditBtn: string;
  modDispatchSaveEditBtn: string;
  modDispatchPinBtn: string;
  modDispatchUnpinBtn: string;
  modDispatchDeleteBtn: string;
  modDmGroupLabel: string;
  modDmPlaceholder: string;
  modDmWrapEmbedLabel: string;
  modDmSendBtn: string;
  modChannelInspectorHeading: string;
  modChannelInspectorSubheading: string;
  modChannelLoadMsgsBtn: string;
  modChannelLockBtn: string;
  modChannelUnlockBtn: string;
  modChannelLockedStatus: string;
  modChannelTopicPlaceholder: string;
  modChannelSaveTopicBtn: string;
  modChannelPurgeCountPlaceholder: string;
  modChannelPurgeBtn: string;
  modInviteGenHeading: string;
  modInviteGenBtn: string;
  modInviteMaxUsesLabel: string;
  modInviteMaxAgeLabel: string;
  modRoomDisconnectAll: string;
  modAuditFilterBot: string;
  // Expanded Admin & Bot Controls
  modBotIdentityHeading: string;
  modBotNickPlaceholder: string;
  modBotNickSaveBtn: string;
  modDispatchBroadcastToggle: string;
  modDispatchBroadcastCount: (count: number) => string;
  modDispatchReactionsLabel: string;
  modDispatchCustomReactionPlaceholder: string;
  modDispatchAddReactionBtn: string;
  modDispatchScheduleToggle: string;
  modDispatchScheduleWhenLabel: string;
  modDispatchScheduleRepeatLabel: string;
  modDispatchScheduleSubmitBtn: string;
  modDispatchScheduledHeading: string;
  modDispatchScheduledEmpty: string;
  modDispatchRunNowBtn: string;
  modDispatchRecurrenceOnce: string;
  modDispatchRecurrence6h: string;
  modDispatchRecurrence12h: string;
  modDispatchRecurrence24h: string;
  modDispatchRecurrence7d: string;
  modDispatchStartThreadBtn: string;
  modDispatchThreadPlaceholder: string;
  modDispatchCreateThreadBtn: string;
  modDispatchLoadToComposerBtn: string;
  modDispatchUpdateLiveBtn: string;
  modWelcomeHeading: string;
  modWelcomeSubheading: string;
  modWelcomeEnableLabel: string;
  modWelcomeChannelLabel: string;
  modWelcomeAutoRoleLabel: string;
  modWelcomeNoAutoRole: string;
  modWelcomeTitlePlaceholder: string;
  modWelcomeMessagePlaceholder: string;
  modWelcomeSaveBtn: string;
  modWelcomeTestBtn: string;
  modCreateChannelHeading: string;
  modCreateChannelNamePlaceholder: string;
  modCreateChannelTextType: string;
  modCreateChannelVoiceType: string;
  modCreateChannelBtn: string;
  modChannelDeleteBtn: string;
  modRoleStudioHeading: string;
  modRoleStudioSubheading: string;
  modRoleCreateNamePlaceholder: string;
  modRoleHoistLabel: string;
  modRoleMentionableLabel: string;
  modRoleCreateBtn: string;
  modRoleSaveBtn: string;
  modRoleDeleteBtn: string;
  modEventsHeading: string;
  modEventsSubheading: string;
  modEventNamePlaceholder: string;
  modEventDescPlaceholder: string;
  modEventStartLabel: string;
  modEventVoiceType: string;
  modEventExternalType: string;
  modEventLocationPlaceholder: string;
  modEventCreateBtn: string;
  modEventEmpty: string;
  modInvitesActiveHeading: string;
  modInvitesEmpty: string;
  modInviteRevokeBtn: string;
  modAuditSourcePanel: string;
  modAuditSourceDiscord: string;
  modAuditDiscordLoadBtn: string;
  modBatchRoleLabel: string;
  modBatchRoleAddBtn: string;
  modBatchRoleRemoveBtn: string;
  modCopyMentionBtn: string;
  // Chronometer, Ambience, Command Palette, Public Events & Auto-Responders
  deskInstrumentChronometerName: string;
  deskInstrumentChronometerDesc: string;
  deskChronometerLabel: string;
  deskChronometerHint: string;
  deskChronometerStartLabel: string;
  deskChronometerPauseLabel: string;
  deskChronometerResetLabel: string;
  ambientSoundHeading: string;
  ambientSoundSubheading: string;
  ambientSoundOff: string;
  ambientSoundVinyl: string;
  ambientSoundRain: string;
  commandPaletteBtnLabel: string;
  commandPaletteTitle: string;
  commandPalettePlaceholder: string;
  commandPaletteActionsHeading: string;
  commandPaletteMembersHeading: string;
  commandPaletteEmpty: string;
  commandPaletteHint: string;
  publicEventsHeading: string;
  publicEventsLiveNow: string;
  publicEventsInHours: (hours: number, mins: number) => string;
  publicEventsInMins: (mins: number) => string;
  publicEventsInterested: (count: number) => string;
  liveVoiceBannerLabel: (count: number) => string;
  liveVoiceViewMembersBtn: string;
  modResponderHeading: string;
  modResponderSubheading: string;
  modResponderTriggerPlaceholder: string;
  modResponderReplyPlaceholder: string;
  modResponderModeStarts: string;
  modResponderModeExact: string;
  modResponderModeContains: string;
  modResponderAllChannels: string;
  modResponderEmbedToggle: string;
  modResponderEmbedTitlePlaceholder: string;
  modResponderReactionPlaceholder: string;
  modResponderCooldownLabel: string;
  modResponderAddBtn: string;
  modResponderScanNowBtn: string;
  modResponderEmpty: string;
  modResponderHitsLabel: (count: number) => string;
  modAuditFilterResponder: string;
  // Die, Wax Stamp, Hearth Ambience, Foley Preview, Reaction Roles & Sticky Notice
  deskInstrumentDieName: string;
  deskInstrumentDieDesc: string;
  deskDieLabel: string;
  deskDieHint: string;
  deskDieResult: (value: number, numeral: string) => string;
  deskInstrumentStampName: string;
  deskInstrumentStampDesc: string;
  deskStampLabel: string;
  deskStampHint: string;
  deskStampCycleInkLabel: string;
  deskStampSealWords: [string, string, string];
  ambientSoundHearth: string;
  soundTestFoleyBtn: string;
  modReactionRolesHeading: string;
  modReactionRolesSubheading: string;
  modReactionRoleTitlePlaceholder: string;
  modReactionRoleDescPlaceholder: string;
  modReactionRoleEmojiPlaceholder: string;
  modReactionRoleLabelPlaceholder: string;
  modReactionRoleAddRowBtn: string;
  modReactionRoleSyncRemovalsLabel: string;
  modReactionRolePublishBtn: string;
  modReactionRoleSyncNowBtn: string;
  modReactionRoleEmpty: string;
  modReactionRoleGrantedLabel: (count: number) => string;
  modStickyHeading: string;
  modStickySubheading: string;
  modStickyTitlePlaceholder: string;
  modStickyContentPlaceholder: string;
  modStickyBetweenLabel: string;
  modStickyPublishBtn: string;
  modStickyRefreshNowBtn: string;
  modStickyEmpty: string;
  modStickyRepostsLabel: (count: number) => string;
  modTempRoleHeading: string;
  modTempRoleRolePlaceholder: string;
  modTempRoleAssignBtn: string;
  modTempRoleRevokeBtn: string;
  modTempRoleExpiresPrefix: string;
  modTempRoleEmpty: string;
  modRaidLockdownHeading: string;
  modRaidLockdownSubheading: string;
  modRaidLockdownStatusLabel: (locked: number, total: number) => string;
  modRaidLockAllBtn: string;
  modRaidLockConfirmBtn: string;
  modRaidUnlockAllBtn: string;
  modGovernanceHeading: string;
  modGovernanceSubheading: string;
  modGovernanceNameLabel: string;
  modGovernanceVerifyLabel: string;
  modGovernanceVerifyLevels: [string, string, string, string, string];
  modGovernanceNotifyLabel: string;
  modGovernanceNotifyAll: string;
  modGovernanceNotifyMentions: string;
  modGovernanceFilterLabel: string;
  modGovernanceFilterLevels: [string, string, string];
  modGovernanceSaveBtn: string;
  modAutoModHeading: string;
  modAutoModSubheading: string;
  modAutoModModeKeyword: string;
  modAutoModModeMentionSpam: string;
  modAutoModNamePlaceholder: string;
  modAutoModKeywordsPlaceholder: string;
  modAutoModMentionLimitLabel: string;
  modAutoModTimeoutLabel: string;
  modAutoModTimeoutNone: string;
  modAutoModAlertChannelNone: string;
  modAutoModCreateBtn: string;
  modAutoModPauseBtn: string;
  modAutoModEnableBtn: string;
  modAutoModEmpty: string;
  modEmojiHeading: string;
  modEmojiSubheading: string;
  modEmojiNamePlaceholder: string;
  modEmojiUrlPlaceholder: string;
  modEmojiUploadBtn: string;
  modEmojiEmpty: string;
  modWebhookHeading: string;
  modWebhookSubheading: string;
  modWebhookNamePlaceholder: string;
  modWebhookCreateBtn: string;
  modWebhookTestPlaceholder: string;
  modWebhookTestBtn: string;
  modWebhookEmpty: string;
  modPruneHeading: string;
  modPruneSubheading: string;
  modPruneDaysLabel: (days: number) => string;
  modPruneCheckBtn: string;
  modPrunePreviewResult: (count: number, days: number) => string;
  modPruneExecuteBtn: string;
  modPruneConfirmBtn: (count: number | null) => string;
  // Normal Member Features: My Pass, Honors Ledger, Squads, Trivia, Focus Timer & Notepad
  claimMeBtnLabel: string;
  claimedYouLabel: string;
  myPassBtnLabel: string;
  unclaimMeLabel: string;
  honorProgressHeading: string;
  honorUnlockedLabel: string;
  honorLockedCouncilHint: string;
  honorLockedLiveVoiceHint: string;
  honorTenureRule: (days: number, target: number) => string;
  honorVoiceRule: (mins: number, target: number) => string;
  honorMsgsRule: (msgs: number, target: number) => string;
  chronicleHonorsHeading: string;
  chronicleHonorsSubheading: string;
  honorDescHighCouncil: string;
  honorDescVeteran: string;
  honorDescVoiceSentinel: string;
  honorDescGrandOrator: string;
  honorDescLiveVoice: string;
  honorHoldersLabel: string;
  squadsBtnLabel: string;
  squadsModalTitle: string;
  squadsModalSubheading: string;
  squadsPoolLabel: string;
  squadsPoolVoice: string;
  squadsPoolOnline: string;
  squadsPoolPinned: string;
  squadsPoolFiltered: string;
  squadsModeTeams: string;
  squadsModeOrder: string;
  squadsTeamsCountLabel: string;
  squadsBalanceSkillLabel: string;
  squadsShuffleBtn: string;
  squadsCopyDiscordBtn: string;
  squadsTeamTitle: (num: number) => string;
  squadsCaptainLabel: string;
  squadsPoolEmpty: string;
  squadsSelectAllBtn: string;
  squadsClearPoolBtn: string;
  squadsSelectedCount: (selected: number, total: number) => string;
  triviaBtnLabel: string;
  triviaModalTitle: string;
  triviaModalSubheading: string;
  triviaScoreLabel: string;
  triviaStreakLabel: string;
  triviaBestLabel: string;
  triviaRevealAvatarBtn: string;
  triviaCorrectFeedback: string;
  triviaWrongFeedback: (name: string) => string;
  triviaNextBtn: string;
  triviaClueRank: string;
  triviaClueJoined: string;
  triviaClueHonors: string;
  triviaClueActivity: string;
  triviaNoBioHint: string;
  deskInstrumentFocusTimerName: string;
  deskInstrumentFocusTimerDesc: string;
  deskFocusTimerLabel: string;
  deskFocusTimerHint: string;
  deskFocusDoneBadge: string;
  deskInstrumentScratchpadName: string;
  deskInstrumentScratchpadDesc: string;
  deskScratchpadLabel: string;
  deskScratchpadPlaceholder: string;
  deskScratchpadClearLabel: string;
  // Community Hall, Salutes, Ballots, Voice Chambers & Archival Cipher
  tabCommunityHall: string;
  hallHeading: string;
  hallSubheading: string;
  hallGateBadge: string;
  hallGateLoginTitle: string;
  hallGateLoginDesc: string;
  hallGateNotMemberTitle: string;
  hallGateNotMemberDesc: (username: string) => string;
  hallGateJoinServerBtn: string;
  hallGateRecheckBtn: string;
  hallGateRecheckingBtn: string;
  hallGateStillNotInServer: string;
  hallGatePasskeyNote: string;
  hallGatePerks: string[];
  hallVerifiedMemberBadge: string;
  hallGateLockedHint: string;
  hallVoiceChambersHeading: string;
  hallVoiceChambersQuiet: string;
  hallVoiceChambersQuietHint: string;
  hallVoiceActiveSpeakers: (count: number) => string;
  hallBallotHeading: string;
  hallBallotSubheading: string;
  hallBallotVotesCount: (count: number) => string;
  hallBallotVotedLabel: string;
  hallBallotClosedLabel: string;
  hallBallotCreateBtn: string;
  hallBallotQuestionPlaceholder: string;
  hallBallotOptionsPlaceholder: string;
  hallBallotPublishBtn: string;
  hallBallotToggleClose: string;
  hallBallotReopen: string;
  hallBallotDelete: string;
  hallGuestbookHeading: string;
  hallGuestbookSubheading: string;
  hallGuestbookAuthorPlaceholder: string;
  hallGuestbookTargetAll: string;
  hallGuestbookMessagePlaceholder: string;
  hallGuestbookPostBtn: string;
  hallGuestbookEmpty: string;
  hallGuestbookPinned: string;
  hallGuestbookPinBtn: string;
  hallGuestbookUnpinBtn: string;
  hallGuestbookDeleteBtn: string;
  hallRankAtlasHeading: string;
  hallRankAtlasSubheading: string;
  hallCipherHeading: string;
  hallCipherSubheading: string;
  hallCipherModeCaesar: string;
  hallCipherModeAtbash: string;
  hallCipherModeAbjad: string;
  hallCipherEncodeLabel: string;
  hallCipherDecodeLabel: string;
  hallCipherShiftLabel: string;
  hallCipherInputPlaceholder: string;
  hallCipherSwapBtn: string;
  hallCipherCopySealed: string;
  hallCipherAbjadTotalLabel: (total: number) => string;
  hallSaluteBtnLabel: string;
  hallSalutedLabel: string;
  hallSalutesCount: (count: number) => string;
  hallCopyProfileLink: string;
  hallTopSalutedHeading: string;
  // Community Suggestions & Anniversary Radar
  hallSuggestionsHeading: string;
  hallSuggestionsSubheading: string;
  hallSuggestionCatAll: string;
  hallSuggestionCatEvent: string;
  hallSuggestionCatDiscord: string;
  hallSuggestionCatWebsite: string;
  hallSuggestionCatGeneral: string;
  hallSuggestionStatusOpen: string;
  hallSuggestionStatusPlanned: string;
  hallSuggestionStatusDone: string;
  hallSuggestionAuthorPlaceholder: string;
  hallSuggestionTitlePlaceholder: string;
  hallSuggestionSubmitBtn: string;
  hallSuggestionEmpty: string;
  hallSuggestionCycleStatusBtn: string;
  hallAnniversariesHeading: string;
  hallAnniversariesEmpty: string;
  hallAnniversaryBadge: (years: number, daysUntil: number) => string;
  // Family Parlor Games Arcade
  arcadeBtnLabel: string;
  arcadeModalTitle: string;
  arcadeModalSubheading: string;
  arcadeTabTtt: string;
  arcadeTabMemory: string;
  arcadeTabHighLow: string;
  arcadeModeVsBot: string;
  arcadeModeTwoPlayer: string;
  arcadeResetBtn: string;
  arcadeTurnLabel: (mark: 'X' | 'O') => string;
  arcadeWinnerLabel: (mark: 'X' | 'O') => string;
  arcadeDrawLabel: string;
  arcadeMemoryMovesLabel: string;
  arcadeMemoryPairsLabel: string;
  arcadeMemoryCleared: string;
  arcadeHighLowMessagesPrompt: string;
  arcadeHighLowVoicePrompt: string;
  arcadeHighLowTenurePrompt: string;
  arcadeHighLowCorrect: string;
  arcadeHighLowWrong: string;
  arcadeHighLowNextBtn: string;
  // Desk Chess Clock & Telegraph Morse Key
  deskInstrumentChessClockName: string;
  deskInstrumentChessClockDesc: string;
  deskChessClockTitle: string;
  deskChessClockSideA: string;
  deskChessClockSideB: string;
  deskChessClockFlagged: string;
  deskInstrumentMorseKeyName: string;
  deskInstrumentMorseKeyDesc: string;
  deskMorseKeyTitle: string;
  deskMorseHoldHint: string;
  deskMorseClearBtn: string;
  deskMorseSpaceBtn: string;
  deskMorseSosBtn: string;
  // Community Check-In & Guild Almanac
  hallCheckInHeading: string;
  hallCheckInSubheading: string;
  hallCheckInNamePlaceholder: string;
  hallCheckInNotePlaceholder: string;
  hallCheckInSubmitBtn: string;
  hallCheckInEmpty: string;
  hallCheckInMoodLfg: string;
  hallCheckInMoodVoice: string;
  hallCheckInMoodMafia: string;
  hallCheckInMoodStudying: string;
  hallCheckInMoodChill: string;
  hallAlmanacHeading: string;
  hallAlmanacSubheading: string;
  hallAlmanacOldestVeteran: string;
  hallAlmanacVoiceLeader: string;
  hallAlmanacMessageLeader: string;
  hallAlmanacCommendedLeader: string;
  hallAlmanacTierFounders: string;
  hallAlmanacTierVeterans: string;
  hallAlmanacTierInitiates: string;
  // Championship Bracket in Parlor Games
  arcadeTabBracket: string;
  arcadeBracketTitle: string;
  arcadeBracketQuarterfinals: string;
  arcadeBracketSemifinals: string;
  arcadeBracketFinals: string;
  arcadeBracketChampionLabel: string;
  arcadeBracketShuffleBtn: string;
  arcadeBracketCopyDiscordBtn: string;
  // Mafia Party Night Referee
  mafiaNightBtnLabel: string;
  mafiaNightModalTitle: string;
  mafiaNightModalSubheading: string;
  mafiaNightRosterLabel: string;
  mafiaNightAddGuestPlaceholder: string;
  mafiaNightAddGuestBtn: string;
  mafiaNightFillVoiceBtn: string;
  mafiaNightMafiaCountLabel: string;
  mafiaNightDetectiveToggle: string;
  mafiaNightDoctorToggle: string;
  mafiaNightDealBtn: string;
  mafiaNightPassTitle: string;
  mafiaNightPassHint: string;
  mafiaNightRevealBtn: string;
  mafiaNightHideNextBtn: string;
  mafiaNightStartGameBtn: string;
  mafiaNightPhaseNight: string;
  mafiaNightPhaseDay: string;
  mafiaNightNextPhaseBtn: string;
  mafiaNightNewSessionBtn: string;
  mafiaNightAliveBadge: string;
  mafiaNightEliminatedBadge: string;
  mafiaNightToggleAliveBtn: string;
  mafiaNightRoleDon: string;
  mafiaNightRoleMafia: string;
  mafiaNightRoleDetective: string;
  mafiaNightRoleDoctor: string;
  mafiaNightRoleCitizen: string;
  // Desk Metronome & Desk Foley Soundboard
  deskInstrumentMetronomeName: string;
  deskInstrumentMetronomeDesc: string;
  deskMetronomeTitle: string;
  deskMetronomeTapBtn: string;
  deskInstrumentSoundboardName: string;
  deskInstrumentSoundboardDesc: string;
  deskSoundboardTitle: string;
  deskSoundboardCueGavel: string;
  deskSoundboardCueBell: string;
  deskSoundboardCueCoin: string;
  deskSoundboardCueDice: string;
  deskSoundboardCueDing: string;
  deskSoundboardCueStamp: string;
  // Unified Parlor & Games Menu Tab
  tabGamesMenu: string;
  gamesMenuHeading: string;
  gamesMenuSubheading: string;
  gamesMenuOpenBtn: (name: string) => string;
  gamesMenuDrawDesc: string;
  gamesMenuInspectBtn: string;
  gamesMenuNeedMembers: (min: number) => string;
}

const COPY: Record<Language, CopyBundle> = {
  en: {
    title: 'MafiaRegistry',
    subtitle: 'Official Family Registry',
    clickToOpen: 'Scroll down, pull, or click to open',
    clickToCloseHint: 'Click scroll rod or press Esc to close',
    ledgerKicker: 'Sworn Roster',
    membersLabel: (count, online) => {
      const base = `${count} ${count === 1 ? 'Member' : 'Members'}`;
      return online != null ? `${base} · ${online} Online` : base;
    },
    sinceLabel: (year) => `Since ${year}`,
    discordInviteLabel: 'Join the Family on Discord',
    darkLabel: 'Dark',
    lightLabel: 'White',
    soundOnLabel: 'Sound on',
    soundOffLabel: 'Sound muted',
    waitingSyncTitle: 'Awaiting Discord Server Sync',
    waitingSyncHint:
      'Set DISCORD_BOT_TOKEN & DISCORD_GUILD_ID in Secrets, or push members from your Discord bot server to POST /api/discord/sync.',
    copiedLabel: 'Copied',
    copyUsernameHint: 'Click to copy username',
    serverMembersBadge: (total, online) =>
      online !== null
        ? `${total} Members in Server · ${online} Online`
        : `${total} Members in Server`,
    searchPlaceholder: 'Search member, role, or @handle…',
    allRolesLabel: 'All',
    clearFilterLabel: 'Reset',
    noMatchesTitle: 'No matching records',
    noMatchesHint: 'Try clearing the search query or selecting another rank.',
    refreshLabel: 'Refresh roster',
    syncedJustNow: 'Synced just now',
    syncedMinutesAgo: (mins) => `Synced ${mins}m ago`,
    syncedHoursAgo: (hours) => `Synced ${hours}h ago`,
    syncedDateLabel: (dateStr) => `Synced ${dateStr}`,
    pullToOpenHint: 'Release to unroll',
    pullToCloseHint: 'Release to roll up',
    syncErrorHint: 'Unable to reach the registry server.',
    retryLabel: 'Retry',
    rolesCountLabel: (count) => `${count} ${count === 1 ? 'rank' : 'ranks'}`,
    joinedDateLabel: 'Inducted',
    ranksLabel: 'Ranks',
    expandDetailsLabel: 'Show member details',
    collapseDetailsLabel: 'Hide member details',
    copyInviteLabel: 'Copy invite link',
    backToTopLabel: 'Back to top',
    filteredCountLabel: (shown, total) => `Showing ${shown} of ${total}`,
    tabRoster: 'Roster',
    tabTopActive: 'Top Active',
    tabRules: 'Rules',
    serverTimerKicker: 'Server Chronometer',
    serverFoundedPrefix: 'Founded',
    timerUnits: {
      days: 'Days',
      hours: 'Hours',
      minutes: 'Min',
      seconds: 'Sec',
    },
    timerSoundOn: 'Chronometer tick on',
    timerSoundOff: 'Chronometer tick muted',
    wheelOpenHint: 'Keep scrolling down to unroll',
    resizeHint: 'Drag edges to resize or corners to scale',
    resetSizeLabel: 'Reset size',
    topActiveHeading: 'Top Active',
    topActiveSubheading: 'Daily text messages and live server voice hours tracked in real time.',
    periodToday: 'Today',
    periodWeekly: 'Weekly',
    periodMonthly: 'Monthly',
    periodAllTime: 'All Time',
    periodSubheadingToday: 'Activity recorded since 00:00 UTC across text and voice channels.',
    periodSubheadingWeekly: 'Rolling 7-day breakdown of text messages and voice hours.',
    periodSubheadingMonthly: 'Rolling 30-day family activity across all channels.',
    periodSubheadingAllTime: 'Cumulative recorded server messages and voice hours.',
    totalMsgsTodayLabel: 'Messages Today',
    messagesMetricLabel: 'Messages',
    voiceTimeMetricLabel: 'Voice Hours',
    activeSendersLabel: 'Active Members',
    onlineNowLabel: 'Online Now',
    voiceTodayLabel: 'Voice Today',
    voiceTotalLabel: 'Server Voice',
    liveVoiceHeading: 'Live Voice Channels',
    inVoiceNowLabel: (count) => `${count} in voice`,
    inVoiceBadge: 'In VC',
    voiceHoursLabel: 'Voice Hours',
    messagesTodayLabel: 'Messages Today',
    filterAllActivity: 'All Activity',
    filterVoiceHours: 'Voice Hours',
    filterMessages: 'Messages',
    sortRankLabel: 'Rank',
    sortVoiceLabel: 'Voice',
    sortActiveLabel: 'Activity',
    msgsCount: (count) => `${count.toLocaleString()} ${count === 1 ? 'msg' : 'msgs'}`,
    msgsTodayCount: (count) => `${count} ${count === 1 ? 'msg' : 'msgs'} today`,
    msgsWeekCount: (count) => `${count} this week`,
    voiceMinsToday: (mins) => `${mins}m voice`,
    voiceTotalCompact: (formatted) => `${formatted} total`,
    voiceTodayCompact: (formatted) => `${formatted} today`,
    activeJustNow: 'Active now',
    activeMinsAgo: (mins) => `Active ${mins}m ago`,
    activeHoursAgo: (hours) => `Active ${hours}h ago`,
    noMessageStatsTitle: 'Message counts await activity in this window',
    noMessageStatsHint:
      'Enable Read Message History on the Discord bot or push messages via /api/discord/sync to rank speakers.',
    noVoiceStatsTitle: 'Live voice tracker is listening',
    noVoiceStatsHint:
      'Server voice hours accumulate automatically as members join voice channels, or when synced via /api/discord/sync.',
    inductedRosterHeading: 'Recent & Senior Roster Order',
    rulesHeading: 'Family Code & Rules',
    rulesSubheading: 'Standing conduct governing every sworn member and guest on Discord.',
    copyRulesLabel: 'Copy full rules',
    ruleClausePrefix: (num) => `Article ${String(num).padStart(2, '0')}`,
    rulesList: [
      {
        id: 'respect',
        title: 'Respect Hierarchy & Every Member',
        summary: 'Zero harassment, hate speech, personal attacks, or needless drama.',
        detail:
          'Disagreements stay civil. Targeting members by race, religion, nationality, or background results in immediate moderation action.',
      },
      {
        id: 'channels',
        title: 'Keep Channels Clean & On-Topic',
        summary: 'Use each room for its stated purpose; no spam, flood pings, or unsolicited promos.',
        detail:
          'Avoid mass-mentioning roles, copypasta walls, or dropping external invite links and advertisements without leadership approval.',
      },
      {
        id: 'safety',
        title: 'No NSFW, Gore, or Malicious Links',
        summary: 'Strictly zero explicit content, shock media, or suspicious downloads.',
        detail:
          'Phishing domains, token grabbers, and unsafe executables result in an instant permanent ban to protect the family.',
      },
      {
        id: 'privacy',
        title: 'Guard Privacy & Confidentiality',
        summary: 'Never leak DMs, personal data, or private voice conversations.',
        detail:
          'Doxxing, sharing real-world details without consent, or recording private rooms without permission is strictly forbidden.',
      },
      {
        id: 'identity',
        title: 'Authentic Accounts Only',
        summary: 'No staff impersonation, deceptive nicknames, or ban-evading alt accounts.',
        detail:
          'Your Discord handle and server rank reflect your official standing in the MafiaRegistry ledger.',
      },
      {
        id: 'voice',
        title: 'Voice Lounge Etiquette',
        summary: 'Keep microphones clear and respect active speakers.',
        detail:
          'Avoid intentional mic distortion, loud soundboard spam, or channel hopping to disrupt ongoing calls.',
      },
      {
        id: 'terms',
        title: 'Discord Guidelines & Staff Word',
        summary: 'Follow Discord Terms of Service and moderator instructions at all times.',
        detail:
          'Moderators and owners enforce the spirit of the rules. Open a ticket or DM leadership for appeals.',
      },
    ],
    endorseSealAction: 'Stamp Official Seal',
    endorsedSealLabel: (count) =>
      count === 1 ? 'Ledger Endorsed · 1 Seal' : `Ledger Endorsed · ${count} Seals`,
    ribbonPullHint: 'Pull ribbon to open',
    chronometerWindHint: 'Click dial to chime',
    chronometerAnniversaryPrefix: 'Next Anniversary',
    chronometerAgeToggleHint: 'Click readout to switch chronometer mode',
    loupeLabel: 'Loupe',
    loupeActiveLabel: 'Stow Loupe',
    randomSpotlightLabel: 'Draw member',
    copyLeaderboardLabel: 'Copy top list',
    dossierCopiedIdLabel: 'ID Copied',
    activitySplitLabel: (msgPct, voicePct) => `${msgPct}% chat · ${voicePct}% voice`,
    peelCornerHint: 'Peel corner to turn page',
    sealHoldHint: 'Press & hold to stamp official seal',
    bookmarkPinLabel: 'Pin spot',
    bookmarkJumpLabel: 'Jump to spot',
    bookmarkClearLabel: 'Clear bookmark',
    rulesSignAction: 'Sign & Witness Code',
    rulesSignedStatus: (dateStr) => `Sworn · ${dateStr}`,
    rulesClearSignLabel: 'Clear signature',
    plumbCordHint: 'Pull weighted cord down to roll scroll closed',
    tabChronicle: 'Chronicle',
    chronicleHeading: 'Family Chronicle',
    chronicleSubheading: 'Chronological induction ledger, founding tenure, and standing milestones.',
    chronicleFoundedLabel: 'Founded',
    chronicleSwornLabel: 'Sworn Roster',
    chronicleAvgTenureLabel: 'Avg. Tenure',
    chronicleTotalActivityLabel: 'Recorded Activity',
    chronicleMilestoneFounding: 'Earliest Sworn',
    chronicleMilestoneNewest: 'Latest Inductee',
    chronicleMilestoneVoice: 'Voice Pillar',
    chronicleMilestoneSpeaker: 'Lead Speaker',
    chronicleTimelineHeading: 'Induction Ledger',
    chronicleSortNewest: 'Newest First',
    chronicleSortOldest: 'Founding Order',
    chronicleInductionIndex: (num) => `Entry ${String(num).padStart(2, '0')}`,
    chronicleEmptyTitle: 'Chronicle awaits roster sync',
    chronicleEmptyHint: 'Induction dates appear here once members are synced from Discord.',
    daysTenureLabel: (days) => (days === 1 ? '1 day in family' : `${days} days in family`),
    viewListLabel: 'Ledger',
    viewHierarchyLabel: 'Hierarchy',
    rankDistributionLabel: 'Rank Distribution',
    tierMembersCount: (count) => `${count} ${count === 1 ? 'member' : 'members'}`,
    issueCredentialLabel: 'Credential',
    credentialTitle: 'Official Registry Credential',
    credentialAccessionPrefix: 'ACC.',
    credentialTenureLabel: 'Tenure',
    credentialMessagesLabel: 'Messages',
    credentialVoiceLabel: 'Voice Time',
    credentialDownloadPng: 'Download PNG',
    credentialDownloading: 'Rendering…',
    credentialCopySummary: 'Copy Dossier',
    credentialPaperLight: 'Alabaster',
    credentialPaperDark: 'Obsidian',
    credentialSealCaption: 'Sealed & Recorded in MafiaRegistry',
    closeModalLabel: 'Close',
    deskGuideLabel: 'Desk Guide',
    deskGuideTitle: 'Archival Desk Reference',
    deskGuideSubheading: 'Tactile scroll mechanics and keyboard controls across the registry.',
    deskGuideGesturesHeading: 'Physical Scroll Mechanics',
    deskGuideShortcutsHeading: 'Keyboard Shortcuts',
    deskGuideGestures: [
      { label: 'Unroll & Roll', detail: 'Scroll down, pull the silk ribbon, or drag the mahogany rods.' },
      { label: 'Resize Sheet', detail: 'Drag left/right edges for width, bottom edge for length, corners to scale.' },
      { label: 'Turn Chapter', detail: 'Peel the top outer corner of the parchment to turn to the next chapter.' },
      { label: 'Bookmark Spot', detail: 'Pull or click the top hanging ribbon to pin your current scroll position.' },
      { label: 'Row Gestures', detail: 'Click a member row to copy @handle, or swipe right to expand dossier.' },
      { label: 'Weighted Plumb', detail: 'Pull the bottom-right hanging brass plumb cord down to roll the scroll shut.' },
      { label: 'Brass Compass', detail: 'Grab and fling the compass across the desk, tap to spin the needle, or double-click to reset.' },
      { label: 'Syndicate Coin', detail: 'Tap the engraved coin to flip it in 3D, drag and flick it across the desk, or double-click to reset.' },
      { label: 'Brass Bell', detail: 'Press the desk bell plunger for a bronze chime, drag or fling it across the desk, or double-click to reset.' },
    ],
    deskGuideShortcuts: [
      { keyLabel: '/ or ⌘K', detail: 'Focus member search' },
      { keyLabel: '1 – 4', detail: 'Switch Roster, Top Active, Chronicle, Rules' },
      { keyLabel: 'F', detail: 'Draw & spotlight a random member' },
      { keyLabel: 'G', detail: 'Open Graphics & Desk Settings' },
      { keyLabel: 'L', detail: 'Toggle 1.65x Archival Magnifying Loupe' },
      { keyLabel: 'T', detail: 'Switch Obsidian / Alabaster theme' },
      { keyLabel: 'M', detail: 'Mute or enable acoustic foley' },
      { keyLabel: '? / Esc', detail: 'Open desk guide / Close overlay or scroll' },
    ],
    ownerAccessLabel: 'Owner Access',
    modDeskLabel: 'Mod Desk',
    tabModeration: 'Moderation',
    moderateMemberLabel: 'Moderate',
    authModalTitle: 'Owner & Admin Verification',
    authModalSubheading:
      'Restricted to the Discord Server Owner and verified Administrators. Guests never see moderation controls.',
    authDiscordSignIn: 'Sign in with Discord',
    authDiscordConnecting: 'Awaiting Discord verification…',
    authDiscordUnavailable: 'Discord OAuth is not configured yet (DISCORD_CLIENT_ID / SECRET).',
    authPasskeyToggle: 'Or sign in with Owner Passkey',
    authPasskeyLabel: 'Owner Passkey',
    authPasskeyPlaceholder: 'Enter owner passkey…',
    authPasskeySubmit: 'Unlock Moderation Desk',
    authClaimTitle: 'First-Time Owner Passkey Setup',
    authClaimHint:
      'Set a private passkey (min. 8 characters) to lock this Moderation Desk to the owner until Discord OAuth secrets are added.',
    authClaimPlaceholder: 'Create owner passkey (8+ chars)…',
    authClaimSubmit: 'Claim Owner Access',
    authSignedInAs: (displayName, roleLabel) => `Verified as ${displayName} · ${roleLabel}`,
    authDeniedMessage:
      'Your Discord account is authenticated, but only the Discord Server Owner or an Administrator can view or use the Moderation Desk.',
    authRoleOwner: 'Server Owner',
    authRoleAdmin: 'Administrator',
    authRolePasskey: 'Owner Passkey',
    authRoleMember: 'Server Member',
    authOpenModDesk: 'Open Moderation Desk',
    authSignOut: 'Sign Out',
    modHeading: 'Moderation Desk',
    modSubheading:
      'Execute live Discord voice mutes, deafens, timeouts, kicks, bans, and permanent blacklist enforcement directly from the web.',
    modBotMissingWarning:
      'Configure DISCORD_BOT_TOKEN and DISCORD_GUILD_ID in Secrets to push live Discord actions. Local blacklist records remain active.',
    modRefreshLabel: 'Sync Mod State',
    modMetricLiveVoice: 'In Voice',
    modMetricTimedOut: 'Timed Out',
    modMetricBans: 'Server Bans',
    modMetricBlacklist: 'Blacklisted',
    modSubActions: 'Actions Desk',
    modSubBlacklist: 'Blacklist & Bans',
    modSubAudit: 'Audit Log',
    modSelectTargetHeading: 'Select Member or Enter Discord ID',
    modSearchMembersPlaceholder: 'Filter members by name, @handle, or ID…',
    modDirectIdPlaceholder: 'Paste 17–20 digit Discord User ID…',
    modUseIdButton: 'Target ID',
    modReasonLabel: 'Audit Log Reason',
    modReasonPlaceholder: 'Optional reason recorded in Discord Audit Log…',
    modVoiceGroupLabel: 'Voice Channel Controls',
    modVoiceMute: 'Server Mute',
    modVoiceUnmute: 'Unmute',
    modVoiceDeafen: 'Server Deafen',
    modVoiceUndeafen: 'Undeafen',
    modVoiceStatusInVc: (channel) => `Connected to ${channel}`,
    modVoiceStatusOffline: 'Not in voice channel (Discord requires VC presence for mute/deafen)',
    modTimeoutGroupLabel: 'Communication Timeout',
    modTimeout5m: '5m',
    modTimeout10m: '10m',
    modTimeout1h: '1h',
    modTimeout1d: '1d',
    modTimeout7d: '7d',
    modTimeoutClear: 'Clear Timeout',
    modTimedOutUntil: (timeStr) => `Timed out until ${timeStr}`,
    modBanishGroupLabel: 'Expulsion & Banishment',
    modKickLabel: 'Kick Member',
    modBanLabel: 'Ban Member',
    modConfirmKickLabel: 'Confirm Kick',
    modConfirmBanLabel: 'Confirm Ban',
    modCancelLabel: 'Cancel',
    modPurgeLabel: 'Purge History',
    modPurgeNone: 'None',
    modPurge1d: '24h',
    modPurge7d: '7d',
    modAlsoBlacklistLabel: 'Also add to permanent Blacklist',
    modProtectedOwnerLabel: 'Server Owner account is protected from expulsion and blacklisting.',
    modBlacklistAddHeading: 'Add Discord ID to Blacklist',
    modBlacklistIdPlaceholder: 'Discord User ID (17–20 digits)…',
    modBlacklistNamePlaceholder: 'Optional label / @username…',
    modBlacklistReasonPlaceholder: 'Reason for blacklisting…',
    modBlacklistBanNowLabel: 'Ban from Discord immediately & auto-enforce on sync',
    modBlacklistAddBtn: 'Add to Blacklist',
    modBlacklistListHeading: 'Permanent Blacklist Ledger',
    modBlacklistEmpty: 'No blacklisted Discord accounts.',
    modBlacklistRemoveBtn: 'Remove',
    modBlacklistUnbanRemoveBtn: 'Unban & Remove',
    modServerBansHeading: 'Active Discord Server Bans',
    modServerBansEmpty: 'No active bans found on the Discord server.',
    modUnbanBtn: 'Unban',
    modAuditHeading: 'Web Moderation Audit & Strike Ledger',
    modAuditEmpty: 'No moderation actions have been recorded yet.',
    modStatusMuted: 'Muted',
    modStatusDeafened: 'Deafened',
    modStatusBlacklisted: 'Blacklisted',
    modSubRooms: 'Rooms & Decree',
    modVcDisconnectBtn: 'Disconnect VC',
    modVcMoveLabel: 'Move to Voice Channel',
    modVcMovePlaceholder: 'Select destination channel…',
    modVcMoveBtn: 'Move',
    modNickGroupLabel: 'Server Nickname & Discord Roles',
    modNickPlaceholder: 'New server nickname…',
    modNickSaveBtn: 'Set Nick',
    modNickClearBtn: 'Reset',
    modRolesGroupLabel: 'Toggle Discord Roles',
    modRolesEmpty: 'Connect bot token & guild ID to manage live Discord roles.',
    modWarnGroupLabel: 'Member Strikes & Warnings',
    modWarnSeverityNotice: 'Notice',
    modWarnSeverityStrike: 'Strike',
    modWarnSeverityFinal: 'Final Warning',
    modWarnReasonPlaceholder: 'Warning or strike reason…',
    modWarnIssueBtn: 'Record Strike',
    modWarnCountBadge: (count) => `${count} ${count === 1 ? 'Strike' : 'Strikes'}`,
    modWarnRevokeBtn: 'Revoke',
    modWarnThresholdAlert: (count) =>
      `${count} active strikes recorded — consider escalating to timeout or ban.`,
    modBatchToggleLabel: 'Batch Select',
    modBatchSelectedCount: (count) => `${count} selected`,
    modBatchClearLabel: 'Clear',
    modBatchHeading: 'Batch Raid & Multi-Member Enforcement',
    modBatchMute: 'Mute All',
    modBatchUnmute: 'Unmute All',
    modBatchTimeout10m: 'Timeout 10m',
    modBatchTimeout1h: 'Timeout 1h',
    modBatchKick: 'Kick Selected',
    modBatchBanBlacklist: 'Ban & Blacklist',
    modBatchConfirmDanger: 'Confirm Batch Enforcement',
    modRoomsHeading: 'Live Discord Voice Rooms',
    modRoomsEmpty: 'No voice channels found or nobody is currently in voice.',
    modRoomMuteAll: 'Mute Room',
    modRoomUnmuteAll: 'Unmute Room',
    modRoomActiveCount: (count) => `${count} in room`,
    modDecreeHeading: 'Official Scroll Decree (Public Banner)',
    modDecreeHint:
      'Publish an official notice pinned inside the public family scroll for all members and guests.',
    modDecreeTitlePlaceholder: 'Decree title (e.g. Assembly Tonight · 21:00 UTC)…',
    modDecreeBodyPlaceholder: 'Message body shown inside the scroll…',
    modDecreePublishBtn: 'Publish Decree',
    modDecreeClearBtn: 'Clear Decree',
    modAuditFilterAll: 'All',
    modAuditFilterVoice: 'Voice',
    modAuditFilterTimeout: 'Timeouts',
    modAuditFilterExpel: 'Kick & Ban',
    modAuditFilterRolesNick: 'Roles & Nick',
    modAuditFilterStrikes: 'Strikes',
    modAuditFilterDecree: 'Decree',
    modAuditExportJson: 'Export JSON',
    modStrikesLedgerHeading: 'Active Member Strikes',
    modStrikesLedgerEmpty: 'No active strikes recorded.',
    decreeBannerKicker: 'Official Decree',
    modSubServer: 'Server & Rules',
    modSyncNowBtn: 'Sync Discord',
    modSlowmodeHeading: 'Text Channel Slowmode',
    modSlowmodeEmpty: 'Connect bot token & guild ID to adjust channel slowmode.',
    modSlowmodeOff: 'Off',
    modNotesGroupLabel: 'Private Staff Notes',
    modNotePlaceholder: 'Internal context note (staff only)…',
    modNoteAddBtn: 'Save Note',
    modNoteDeleteBtn: 'Delete',
    modTargetFilterAll: 'All',
    modTargetFilterVc: 'In VC',
    modTargetFilterMuted: 'Muted',
    modTargetFilterTimedOut: 'Timed Out',
    modTargetFilterStrikes: 'Strikes',
    modRulesHeading: 'Family Code Editor (Live Public Rules)',
    modRulesHint: 'Customize the articles displayed in the Rules section for all registry visitors.',
    modRulesAddBtn: 'Add Rule',
    modRulesSaveBtn: 'Publish Rules',
    modRulesResetBtn: 'Restore Defaults',
    modRuleTitlePlaceholder: 'Rule title…',
    modRuleSummaryPlaceholder: 'Short one-line summary…',
    modRuleDetailPlaceholder: 'Detailed enforcement note…',
    modRuleRemoveBtn: 'Remove',
    modAuditFilterServer: 'Server & Rules',
    presenceAllLabel: 'All',
    presenceOnlineLabel: 'Online',
    presenceVoiceLabel: 'In Voice',
    copyProfileLinkLabel: 'Share Link',
    copiedLinkLabel: 'Link Copied',
    readingScaleLabel: 'Text Scale',
    rulesEditedNotice: 'Live Custom Edition',
    graphicsSettingsLabel: 'Settings',
    graphicsModalTitle: 'Graphics & Desk Settings',
    graphicsModalSubheading:
      'Choose a performance preset for your device and enable optional physical desk instruments.',
    graphicsPresetAutoTitle: 'Auto-Detect',
    graphicsPresetAutoDesc: (tierLabel) => `Adapts automatically to this device (${tierLabel})`,
    graphicsPresetLowTitle: 'Low · Phone',
    graphicsPresetLowDesc:
      'Turns off dust canvas, 3D tilt, blur, and ripples for maximum smoothness on phones.',
    graphicsPresetMediumTitle: 'Balanced',
    graphicsPresetMediumDesc:
      'Light ambient dust and crisp tap ripples without heavy 3D tilt or glass blur.',
    graphicsPresetHighTitle: 'High · PC',
    graphicsPresetHighDesc:
      'Full 60fps volumetric light shafts, 3D scroll tilt, gyro inertia & deep shadows.',
    graphicsActiveEffectsHeading: 'Active Effects Profile',
    graphicsEffectCanvasLabel: 'Atmosphere Canvas',
    graphicsEffect3DLabel: '3D Scroll Tilt & Sensors',
    graphicsEffectPointerLabel: 'Pointer Glow & Ripples',
    graphicsEffectShadowsLabel: 'Glass Blur & Deep Shadows',
    graphicsValueOff: 'Off',
    graphicsValueOn: 'On',
    graphicsValueLite: 'Lite (30fps)',
    graphicsValueFull: 'Full (60fps)',
    graphicsValueRipplesOnly: 'Ripples Only',
    graphicsValueFullGlow: 'Full Spotlights',
    graphicsValueLightweight: 'Lightweight',
    graphicsValueBalanced: 'Balanced',
    graphicsValueFullShadows: 'Full Archival',
    graphicsResetAutoLabel: 'Use Auto-Detect',
    deskInstrumentsHeading: 'Desk Instruments',
    deskInstrumentsSubheading: 'Optional draggable desk props (all off by default).',
    deskInstrumentsEnableAll: 'Turn All On',
    deskInstrumentsDisableAll: 'Turn All Off',
    deskInstrumentCompassName: 'Brass Compass',
    deskInstrumentCompassDesc: 'Cursor-tracking needle, fling inertia, and ratchet spin.',
    deskInstrumentBellName: 'Brass Desk Bell',
    deskInstrumentBellDesc: 'Spring plunger with bronze chime and shockwave rings.',
    deskInstrumentCoinName: 'Syndicate Coin',
    deskInstrumentCoinDesc: '3D Crest & Scales coin flip with weighted landing bounce.',
    honorsLabel: 'Distinctions',
    honorHighCouncil: 'High Council',
    honorVeteran: 'Elder · 180d+',
    honorVoiceSentinel: 'Voice Sentinel',
    honorGrandOrator: 'Orator · 500+',
    honorLiveVoice: 'Live in VC',
    compareBtnLabel: 'Compare',
    compareQueuedBtnLabel: 'Pinned · Pick 2nd',
    compareBarTitle: 'Dossier Comparison',
    compareBarSelectHint: 'Pick a second member to compare or duel a random member',
    compareVsRandomLabel: 'vs Random',
    compareOpenBtnLabel: 'Open Duel',
    compareModalTitle: 'Head-to-Head Member Dossier',
    compareModalSubheading:
      'Side-by-side breakdown of tenure, Discord voice presence, and recorded activity.',
    compareMetricTenure: 'Tenure (Days)',
    compareMetricMessagesTotal: 'Total Messages',
    compareMetricMessagesToday: 'Messages Today',
    compareMetricVoiceTotal: 'Total Voice',
    compareMetricVoiceToday: 'Voice Today',
    compareMetricRanks: 'Ranks Held',
    compareSwapLabel: 'Swap Sides',
    compareTieLabel: 'Even',
    modReasonPresetsLabel: 'Quick Reasons',
    modReasonPresets: [
      'Voice disruption',
      'Spam / Flood',
      'Family Code breach',
      'Repeated warnings',
      'Appeal cleared',
    ],
    modCustomTimeoutPlaceholder: 'Min',
    modCustomTimeoutBtn: 'Apply',
    modCopyReportBtn: 'Copy Report',
    modCopyReportDone: 'Report Copied',
    modExportSnapshotBtn: 'Export Backup Snapshot',
    deskCompassLabel: 'Magnetic brass desk compass',
    deskCompassHint: 'Drag or fling across desk · Tap to spin needle · Double-click to reset',
    deskCoinLabel: 'Syndicate challenge coin',
    deskCoinHint: 'Tap to flip coin · Drag or fling across desk · Double-click to reset',
    deskCoinHeads: 'Crest',
    deskCoinTails: 'Scales',
    drawingMemberLabel: 'Drawing…',
    deskBellLabel: 'Archival brass desk bell',
    deskBellHint: 'Tap plunger to ring bell · Drag or fling across desk · Double-click to reset',
    deskBellChimeCallout: 'Order',
    censusBarLabel: 'Presence Census',
    censusOfflineLabel: 'Offline',
    credentialStampHint: 'Click seal to stamp & verify credential',
    credentialVerifiedBadge: 'Verified · Archived',
    pinMemberLabel: 'Pin Dossier',
    unpinMemberLabel: 'Pinned',
    pinnedStripTitle: 'Pinned Dossiers',
    pinnedFilterOnlyLabel: 'Pinned Only',
    chronicleRankBreakdownHeading: 'Rank Ledger Breakdown',
    chronicleRankBreakdownHint: 'Click any rank to filter the Roster',
    soundVolumeHeading: 'Acoustic Foley Gain',
    soundVolumeSubheading: 'Adjust volume of parchment, brass, and clock foley.',
    soundVolumeQuiet: 'Quiet',
    soundVolumeStandard: 'Standard',
    soundVolumeRich: 'Rich',
    chronometerPulsePrefix: 'Live Guild Pulse',
    chronometerPulseSummary: (m, o, v) => `${m} sworn · ${o} online · ${v} VC`,
    rulesSignerPlaceholder: 'Sign your handle or initials…',
    rulesSignedByLabel: (name, dateStr) => `Signed by ${name} · ${dateStr}`,
    viewGridLabel: 'Cards',
    compareTopTwoLabel: 'Duel #1 vs #2',
    podiumDistinctionLabel: (place) => (place === 1 ? 'I' : place === 2 ? 'II' : 'III'),
    modSubDispatch: 'Bot Dispatch',
    modDispatchHeading: 'Bot Message & Embed Studio',
    modDispatchSubheading:
      'Send live text messages, custom styled Discord embeds, or interactive polls directly from the server bot.',
    modDispatchChannelLabel: 'Target Channel',
    modDispatchModeMessage: 'Message',
    modDispatchModeEmbed: 'Rich Embed',
    modDispatchModePoll: 'Discord Poll',
    modDispatchContentLabel: 'Message Content',
    modDispatchContentPlaceholder: 'Write message text, Discord markdown, or mentions…',
    modDispatchReplyPlaceholder: 'Optional Reply Message ID…',
    modDispatchSuppressMentions: 'Suppress @everyone / role pings',
    modDispatchSendBtn: 'Send via Bot',
    modDispatchPreviewLabel: 'Live Discord Preview',
    modDispatchEmbedAuthorPlaceholder: 'Author header (optional)…',
    modDispatchEmbedTitlePlaceholder: 'Embed title…',
    modDispatchEmbedUrlPlaceholder: 'Title URL https://… (optional)',
    modDispatchEmbedDescPlaceholder: 'Embed description body…',
    modDispatchEmbedFooterPlaceholder: 'Footer caption…',
    modDispatchEmbedThumbPlaceholder: 'Thumbnail image https://…',
    modDispatchEmbedImagePlaceholder: 'Large banner image https://…',
    modDispatchEmbedColorLabel: 'Accent Stripe',
    modDispatchEmbedTimestampLabel: 'Include timestamp',
    modDispatchFieldsHeading: 'Embed Fields',
    modDispatchAddFieldBtn: 'Add Field',
    modDispatchFieldNamePlaceholder: 'Field title',
    modDispatchFieldValuePlaceholder: 'Field value',
    modDispatchFieldInlineLabel: 'Inline',
    modDispatchPresetsHeading: 'Quick Presets',
    modDispatchSaveTemplatePlaceholder: 'Template name…',
    modDispatchSaveTemplateBtn: 'Save Template',
    modDispatchSavedTemplatesHeading: 'Saved Templates',
    modDispatchPollQuestionPlaceholder: 'Poll question…',
    modDispatchPollOptionPlaceholder: (index) => `Option ${index + 1}…`,
    modDispatchPollAddOption: 'Add Option',
    modDispatchPollDurationLabel: 'Duration',
    modDispatchPollMultiLabel: 'Allow multiple choices',
    modDispatchHistoryHeading: 'Sent Bot Dispatches',
    modDispatchHistoryEmpty: 'No bot dispatches recorded from the panel yet.',
    modDispatchEditBtn: 'Edit',
    modDispatchSaveEditBtn: 'Save Edit',
    modDispatchPinBtn: 'Pin',
    modDispatchUnpinBtn: 'Unpin',
    modDispatchDeleteBtn: 'Delete',
    modDmGroupLabel: 'Direct Bot Message (DM)',
    modDmPlaceholder: 'Send an official private DM from the bot to this member…',
    modDmWrapEmbedLabel: 'Send as official framed embed',
    modDmSendBtn: 'Send DM',
    modChannelInspectorHeading: 'Channel Inspector & Bulk Purge',
    modChannelInspectorSubheading:
      'Inspect live channel messages, lock permissions, edit channel topics, or purge messages in bulk.',
    modChannelLoadMsgsBtn: 'Load Messages',
    modChannelLockBtn: 'Lock',
    modChannelUnlockBtn: 'Unlock',
    modChannelLockedStatus: 'Locked',
    modChannelTopicPlaceholder: 'Edit channel topic…',
    modChannelSaveTopicBtn: 'Save Topic',
    modChannelPurgeCountPlaceholder: 'Count',
    modChannelPurgeBtn: 'Purge',
    modInviteGenHeading: 'Instant Invite Generator',
    modInviteGenBtn: 'Create Invite',
    modInviteMaxUsesLabel: 'Max Uses',
    modInviteMaxAgeLabel: 'Expires',
    modRoomDisconnectAll: 'Disconnect All',
    modAuditFilterBot: 'Bot & Channels',
    modBotIdentityHeading: 'Bot Server Identity',
    modBotNickPlaceholder: 'Bot display nickname…',
    modBotNickSaveBtn: 'Update Nickname',
    modDispatchBroadcastToggle: 'Multi-Channel Broadcast',
    modDispatchBroadcastCount: (count) => `${count} channels selected`,
    modDispatchReactionsLabel: 'Auto-Seed Emoji Reactions',
    modDispatchCustomReactionPlaceholder: 'Custom emoji…',
    modDispatchAddReactionBtn: 'React',
    modDispatchScheduleToggle: 'Schedule / Repeat',
    modDispatchScheduleWhenLabel: 'Send At',
    modDispatchScheduleRepeatLabel: 'Repeat',
    modDispatchScheduleSubmitBtn: 'Queue Scheduled Dispatch',
    modDispatchScheduledHeading: 'Scheduled & Repeating Queue',
    modDispatchScheduledEmpty: 'No scheduled bot dispatches queued.',
    modDispatchRunNowBtn: 'Run Now',
    modDispatchRecurrenceOnce: 'One-Time',
    modDispatchRecurrence6h: 'Every 6 Hours',
    modDispatchRecurrence12h: 'Every 12 Hours',
    modDispatchRecurrence24h: 'Daily (24h)',
    modDispatchRecurrence7d: 'Weekly (7d)',
    modDispatchStartThreadBtn: 'Thread',
    modDispatchThreadPlaceholder: 'Discussion thread title…',
    modDispatchCreateThreadBtn: 'Open Thread',
    modDispatchLoadToComposerBtn: 'Edit Target',
    modDispatchUpdateLiveBtn: 'Update Live Message',
    modWelcomeHeading: 'Automated Welcome & Auto-Role Bot',
    modWelcomeSubheading:
      'Automatically greet new guild arrivals with a styled embed and assign an entry rank. Supports {user} and {server}.',
    modWelcomeEnableLabel: 'Enable automated greeting on member join',
    modWelcomeChannelLabel: 'Welcome Channel',
    modWelcomeAutoRoleLabel: 'Auto-Assign Role',
    modWelcomeNoAutoRole: 'None (greeting only)',
    modWelcomeTitlePlaceholder: 'Welcome embed title…',
    modWelcomeMessagePlaceholder: 'Welcome {user} to **{server}**…',
    modWelcomeSaveBtn: 'Save Automation',
    modWelcomeTestBtn: 'Send Test Welcome',
    modCreateChannelHeading: 'Create Discord Channel',
    modCreateChannelNamePlaceholder: 'new-channel-name',
    modCreateChannelTextType: 'Text Channel',
    modCreateChannelVoiceType: 'Voice Room',
    modCreateChannelBtn: 'Create Channel',
    modChannelDeleteBtn: 'Delete',
    modRoleStudioHeading: 'Discord Role Studio',
    modRoleStudioSubheading: 'Create new guild roles, adjust rank colors and names, or remove unused roles.',
    modRoleCreateNamePlaceholder: 'New role title…',
    modRoleHoistLabel: 'Display separately',
    modRoleMentionableLabel: 'Mentionable',
    modRoleCreateBtn: 'Create Role',
    modRoleSaveBtn: 'Save',
    modRoleDeleteBtn: 'Delete',
    modEventsHeading: 'Discord Server Events',
    modEventsSubheading: 'Schedule official Discord guild events directly in voice halls or external venues.',
    modEventNamePlaceholder: 'Event title…',
    modEventDescPlaceholder: 'Optional event briefing…',
    modEventStartLabel: 'Start Date & Time',
    modEventVoiceType: 'Voice Room Event',
    modEventExternalType: 'External Venue Event',
    modEventLocationPlaceholder: 'Venue or link…',
    modEventCreateBtn: 'Schedule Event',
    modEventEmpty: 'No upcoming Discord server events scheduled.',
    modInvitesActiveHeading: 'Active Server Invites',
    modInvitesEmpty: 'No active Discord invites found.',
    modInviteRevokeBtn: 'Revoke',
    modAuditSourcePanel: 'Panel Ledger',
    modAuditSourceDiscord: 'Discord Server Log',
    modAuditDiscordLoadBtn: 'Fetch Server Log',
    modBatchRoleLabel: 'Batch Role Update',
    modBatchRoleAddBtn: 'Assign Role',
    modBatchRoleRemoveBtn: 'Remove Role',
    modCopyMentionBtn: 'Copy Mention',
    deskInstrumentChronometerName: 'Pocket Chronometer',
    deskInstrumentChronometerDesc: 'Mechanical stopwatch with balance-wheel escapement tick-tock.',
    deskChronometerLabel: 'Archival pocket chronometer',
    deskChronometerHint: 'Tap crown to start or pause · Tap side pin to reset · Drag across desk',
    deskChronometerStartLabel: 'Start',
    deskChronometerPauseLabel: 'Pause',
    deskChronometerResetLabel: 'Reset',
    ambientSoundHeading: 'Study Desk Ambience',
    ambientSoundSubheading: 'Optional continuous room atmosphere (off by default).',
    ambientSoundOff: 'Off',
    ambientSoundVinyl: 'Vinyl Crackle',
    ambientSoundRain: 'Night Rain',
    commandPaletteBtnLabel: 'Search · ⌘K',
    commandPaletteTitle: 'Archival Command & Member Finder',
    commandPalettePlaceholder: 'Search members, ranks, actions, or switch chapters…',
    commandPaletteActionsHeading: 'Desk Actions & Chapters',
    commandPaletteMembersHeading: 'Sworn Roster Matches',
    commandPaletteEmpty: 'No matching members or desk actions.',
    commandPaletteHint: 'Use ↑↓ arrows and Enter to jump · Esc to close',
    publicEventsHeading: 'Upcoming Gatherings',
    publicEventsLiveNow: 'Live Now',
    publicEventsInHours: (hours, mins) => (hours >= 24 ? `In ${Math.floor(hours / 24)}d` : `In ${hours}h ${mins}m`),
    publicEventsInMins: (mins) => (mins <= 1 ? 'Starting' : `In ${mins}m`),
    publicEventsInterested: (count) => `${count} RSVP`,
    liveVoiceBannerLabel: (count) => `${count} Active in Voice`,
    liveVoiceViewMembersBtn: 'Filter VC',
    modResponderHeading: 'Bot Auto-Responder & !Commands',
    modResponderSubheading:
      'Automatically reply to keyword triggers or !commands in Discord channels. Supports {user}, {name}, {channel}, and {server}.',
    modResponderTriggerPlaceholder: 'Trigger word or !command (e.g. !rules)…',
    modResponderReplyPlaceholder: 'Automated reply sent by the bot…',
    modResponderModeStarts: 'Starts with',
    modResponderModeExact: 'Exact match',
    modResponderModeContains: 'Contains',
    modResponderAllChannels: 'All Top Text Channels',
    modResponderEmbedToggle: 'Send reply as framed embed',
    modResponderEmbedTitlePlaceholder: 'Embed title (optional)…',
    modResponderReactionPlaceholder: 'Emoji react (e.g. ✅)…',
    modResponderCooldownLabel: 'Cooldown (sec)',
    modResponderAddBtn: 'Add Trigger Rule',
    modResponderScanNowBtn: 'Scan Channels Now',
    modResponderEmpty: 'No bot auto-responder rules configured yet.',
    modResponderHitsLabel: (count) => `${count} hits`,
    modAuditFilterResponder: 'Auto-Bot',
    deskInstrumentDieName: 'Ivory Syndicate Die',
    deskInstrumentDieDesc: 'Weighted 6-sided bone & brass die with parabolic tumble roll.',
    deskDieLabel: 'Weighted Ivory Die',
    deskDieHint: 'Tap to roll · Drag or fling across desk · Double-click or R to reset',
    deskDieResult: (value, numeral) => `Rolled ${numeral} (${value})`,
    deskInstrumentStampName: 'Brass Wax Stamp',
    deskInstrumentStampDesc: 'Ebony & brass seal stamp that presses fading wax crests onto the desk.',
    deskStampLabel: 'Brass Wax Seal Stamp',
    deskStampHint: 'Tap to press seal onto desk · Corner pin cycles wax color · Drag anywhere',
    deskStampCycleInkLabel: 'Cycle wax seal color',
    deskStampSealWords: ['SEALED', 'SWORN', 'VERIFIED'],
    ambientSoundHearth: 'Hearth',
    soundTestFoleyBtn: 'Test Foley',
    modReactionRolesHeading: 'Bot Reaction Roles Studio',
    modReactionRolesSubheading:
      'Publish an interactive embed with up to 6 emoji reactions that automatically grant server roles.',
    modReactionRoleTitlePlaceholder: 'Panel title (e.g. Claim Your Interests)…',
    modReactionRoleDescPlaceholder: 'Optional instructions shown above role reactions…',
    modReactionRoleEmojiPlaceholder: 'Emoji',
    modReactionRoleLabelPlaceholder: 'Display label…',
    modReactionRoleAddRowBtn: 'Add Role Option',
    modReactionRoleSyncRemovalsLabel: 'Also remove role when reaction is removed',
    modReactionRolePublishBtn: 'Publish Reaction Panel',
    modReactionRoleSyncNowBtn: 'Sync Roles Now',
    modReactionRoleEmpty: 'No reaction role panels published yet.',
    modReactionRoleGrantedLabel: (count) => `${count} granted`,
    modStickyHeading: 'Sticky Channel Notice Bot',
    modStickySubheading:
      'Keep a notice pinned at the bottom of a busy channel by auto-reposting after newer messages.',
    modStickyTitlePlaceholder: 'Sticky notice heading…',
    modStickyContentPlaceholder: 'Notice text kept at the bottom of the channel…',
    modStickyBetweenLabel: 'Repost after msgs',
    modStickyPublishBtn: 'Pin Sticky Notice',
    modStickyRefreshNowBtn: 'Check & Repost',
    modStickyEmpty: 'No sticky channel notices active.',
    modStickyRepostsLabel: (count) => `${count} reposts`,
    modTempRoleHeading: 'Timed Temporary Role',
    modTempRoleRolePlaceholder: 'Select role…',
    modTempRoleAssignBtn: 'Grant',
    modTempRoleRevokeBtn: 'Revoke Early',
    modTempRoleExpiresPrefix: 'Expires',
    modTempRoleEmpty: 'No active temporary roles.',
    modRaidLockdownHeading: 'Emergency Raid Lockdown',
    modRaidLockdownSubheading:
      'Immediately lock or restore @everyone message permissions across all public Discord text channels.',
    modRaidLockdownStatusLabel: (locked, total) => `${locked} / ${total} channels locked`,
    modRaidLockAllBtn: 'Lock All Channels',
    modRaidLockConfirmBtn: 'Confirm Raid Lockdown',
    modRaidUnlockAllBtn: 'Restore All Channels',
    modGovernanceHeading: 'Server Governance & Security',
    modGovernanceSubheading:
      'Update server identity, verification gate, default notification ping policy, and explicit content screening.',
    modGovernanceNameLabel: 'Server Name',
    modGovernanceVerifyLabel: 'Verification Level',
    modGovernanceVerifyLevels: ['None', 'Low (Email)', 'Medium (5m)', 'High (10m)', 'Highest (Phone)'],
    modGovernanceNotifyLabel: 'Default Notifications',
    modGovernanceNotifyAll: 'All Messages',
    modGovernanceNotifyMentions: 'Only @Mentions',
    modGovernanceFilterLabel: 'Explicit Content Filter',
    modGovernanceFilterLevels: ['Disabled', 'No-Role Members', 'All Members'],
    modGovernanceSaveBtn: 'Save Governance',
    modAutoModHeading: 'Native Discord AutoMod Shield',
    modAutoModSubheading:
      'Create, pause, or remove native Discord AutoMod filters with optional alert logging and auto-timeout.',
    modAutoModModeKeyword: 'Keyword Blocklist',
    modAutoModModeMentionSpam: 'Mention Spam Shield',
    modAutoModNamePlaceholder: 'Rule name (e.g. Anti-Scam Links)…',
    modAutoModKeywordsPlaceholder: 'Blocked words or phrases separated by commas or new lines…',
    modAutoModMentionLimitLabel: 'Max mentions/msg',
    modAutoModTimeoutLabel: 'Auto-timeout',
    modAutoModTimeoutNone: 'Block message only',
    modAutoModAlertChannelNone: 'No alert channel',
    modAutoModCreateBtn: 'Deploy AutoMod Rule',
    modAutoModPauseBtn: 'Pause',
    modAutoModEnableBtn: 'Enable',
    modAutoModEmpty: 'No Discord AutoMod rules configured.',
    modEmojiHeading: 'Custom Server Emojis Studio',
    modEmojiSubheading:
      'Inspect custom guild emojis or upload PNG, JPG, GIF, or WebP artwork from a public HTTPS image link (up to 256 KB).',
    modEmojiNamePlaceholder: 'Emoji_name',
    modEmojiUrlPlaceholder: 'https://… public image URL',
    modEmojiUploadBtn: 'Upload Emoji',
    modEmojiEmpty: 'No custom server emojis found.',
    modWebhookHeading: 'Channel Webhooks Studio',
    modWebhookSubheading:
      'Provision incoming webhooks in text channels and send server-verified test dispatches without exposing webhook secrets.',
    modWebhookNamePlaceholder: 'Webhook name…',
    modWebhookCreateBtn: 'Create Webhook',
    modWebhookTestPlaceholder: 'Test dispatch text…',
    modWebhookTestBtn: 'Send Test',
    modWebhookEmpty: 'No channel webhooks active.',
    modPruneHeading: 'Inactive Member Prune Preview',
    modPruneSubheading:
      'Run a live non-destructive headcount of roleless inactive members before confirming a Discord cleanup.',
    modPruneDaysLabel: (days) => `${days} Days`,
    modPruneCheckBtn: 'Preview Count',
    modPrunePreviewResult: (count, days) => `${count} inactive (${days}d+ no roles)`,
    modPruneExecuteBtn: 'Prune Inactive',
    modPruneConfirmBtn: (count) =>
      count !== null ? `Confirm Prune (${count})` : 'Confirm Prune Now',
    claimMeBtnLabel: 'This is Me',
    claimedYouLabel: 'You',
    myPassBtnLabel: 'My Pass',
    unclaimMeLabel: 'Clear Profile',
    honorProgressHeading: 'Honor Unlock Progress',
    honorUnlockedLabel: 'Unlocked',
    honorLockedCouncilHint: 'Granted to senior command (Rank 1–2)',
    honorLockedLiveVoiceHint: 'Join any voice room to light up',
    honorTenureRule: (days, target) => `Tenure ${days} / ${target} days`,
    honorVoiceRule: (mins, target) => `Voice ${mins} / ${target} mins`,
    honorMsgsRule: (msgs, target) => `Messages ${msgs.toLocaleString()} / ${target.toLocaleString()}`,
    chronicleHonorsHeading: 'Family Honors & Distinctions',
    chronicleHonorsSubheading: 'Archival honors earned automatically through tenure, voice time, and conversation.',
    honorDescHighCouncil: 'Held by the top 2 command ranks in the family hierarchy.',
    honorDescVeteran: '180+ days since joining the official Discord server.',
    honorDescVoiceSentinel: '600+ recorded minutes (10+ hours) spent in voice rooms.',
    honorDescGrandOrator: '500+ total recorded messages across text channels.',
    honorDescLiveVoice: 'Currently connected inside a live Discord voice room.',
    honorHoldersLabel: 'Current Holders',
    squadsBtnLabel: 'Squads',
    squadsModalTitle: 'Squad & Lobby Randomizer',
    squadsModalSubheading: 'Split active members into balanced squads or roll a fair game-night turn order.',
    squadsPoolLabel: 'Member Pool',
    squadsPoolVoice: 'In Voice',
    squadsPoolOnline: 'Online',
    squadsPoolPinned: 'Pinned',
    squadsPoolFiltered: 'Filtered List',
    squadsModeTeams: 'Split Squads',
    squadsModeOrder: 'Turn Order',
    squadsTeamsCountLabel: 'Teams',
    squadsBalanceSkillLabel: 'Balance by activity',
    squadsShuffleBtn: 'Shuffle & Draft',
    squadsCopyDiscordBtn: 'Copy for Discord',
    squadsTeamTitle: (num) => `Squad ${String(num).padStart(2, '0')}`,
    squadsCaptainLabel: 'Captain',
    squadsPoolEmpty: 'Pick at least 2 members to form squads or roll turn order.',
    squadsSelectAllBtn: 'All',
    squadsClearPoolBtn: 'Clear',
    squadsSelectedCount: (selected, total) => `${selected} / ${total} selected`,
    triviaBtnLabel: 'Trivia',
    triviaModalTitle: 'Who in the Family?',
    triviaModalSubheading: 'Guess the sworn member from rank, induction year, tenure, and activity clues.',
    triviaScoreLabel: 'Score',
    triviaStreakLabel: 'Streak',
    triviaBestLabel: 'Best',
    triviaRevealAvatarBtn: 'Peek Portrait',
    triviaCorrectFeedback: 'Verified Match!',
    triviaWrongFeedback: (name) => `Correct match: ${name}`,
    triviaNextBtn: 'Next Dossier',
    triviaClueRank: 'Primary Rank',
    triviaClueJoined: 'Joined Server',
    triviaClueHonors: 'Honors',
    triviaClueActivity: 'Activity Record',
    triviaNoBioHint: 'No custom bio recorded',
    deskInstrumentFocusTimerName: 'Focus & Study Timer',
    deskInstrumentFocusTimerDesc: 'Draggable 25m / 10m / 5m countdown timer that chimes when time completes.',
    deskFocusTimerLabel: 'Archival Focus Timer',
    deskFocusTimerHint: 'Pick 25m / 10m / 5m, press play, or drag across desk',
    deskFocusDoneBadge: 'Time Up',
    deskInstrumentScratchpadName: 'Archival Field Notepad',
    deskInstrumentScratchpadDesc: 'Collapsible draggable desk pad saved locally for game scores, lobby codes, and notes.',
    deskScratchpadLabel: 'Field Notepad',
    deskScratchpadPlaceholder: 'Jot lobby codes, scores, or reminders…',
    deskScratchpadClearLabel: 'Clear',
    tabCommunityHall: 'Hall',
    hallHeading: 'Community Hall',
    hallSubheading: 'Live voice chambers, public family ballots, archival salutes, and member guestbook.',
    hallGateBadge: 'Members-Only Chamber',
    hallGateLoginTitle: 'Sign in with Discord to Enter the Hall',
    hallGateLoginDesc:
      'Access to the Community Hall is restricted to verified Discord members currently inside the Mafia Family server.',
    hallGateNotMemberTitle: 'Discord Server Membership Required',
    hallGateNotMemberDesc: (username) =>
      `Signed in as ${username}, but this Discord account is not a member of the Mafia Family server yet. Join the server and re-check membership to unlock the Hall.`,
    hallGateJoinServerBtn: 'Join Mafia Family Server',
    hallGateRecheckBtn: 'Re-check Membership',
    hallGateRecheckingBtn: 'Checking server…',
    hallGateStillNotInServer:
      'Still not detected in the server. Join via the Discord invite first, then click Re-check Membership.',
    hallGatePasskeyNote:
      'Owner Passkey unlocks Moderation Desk, while viewing the Community Hall still requires Discord sign-in to verify server membership.',
    hallGatePerks: [
      'Live Discord voice room radar & active speaker status',
      'Family ballots, idea box voting & live check-in board',
      'Archival guestbook tributes & Arabic/English cipher desk',
    ],
    hallVerifiedMemberBadge: 'Verified Server Member',
    hallGateLockedHint: 'Locked · Discord & Server Member Only',
    hallVoiceChambersHeading: 'Live Voice Chambers',
    hallVoiceChambersQuiet: 'All voice chambers are currently quiet',
    hallVoiceChambersQuietHint: 'When members join a Discord voice room, their chamber appears here live.',
    hallVoiceActiveSpeakers: (count) => `${count} ${count === 1 ? 'member inside' : 'members inside'}`,
    hallBallotHeading: 'Family Ballot',
    hallBallotSubheading: 'Cast an open vote on upcoming community nights and server decisions.',
    hallBallotVotesCount: (count) => `${count} ${count === 1 ? 'vote' : 'votes'}`,
    hallBallotVotedLabel: 'Vote Recorded',
    hallBallotClosedLabel: 'Closed',
    hallBallotCreateBtn: 'New Ballot',
    hallBallotQuestionPlaceholder: 'Ballot question…',
    hallBallotOptionsPlaceholder: 'Options separated by new lines or commas…',
    hallBallotPublishBtn: 'Open Ballot',
    hallBallotToggleClose: 'Close Ballot',
    hallBallotReopen: 'Reopen',
    hallBallotDelete: 'Remove',
    hallGuestbookHeading: 'Archival Guestbook & Tributes',
    hallGuestbookSubheading: 'Leave a public note for the family or dedicate a salute to a sworn member.',
    hallGuestbookAuthorPlaceholder: 'Your name or @handle…',
    hallGuestbookTargetAll: 'To the Entire Family',
    hallGuestbookMessagePlaceholder: 'Write a tribute, greeting, or note for the ledger…',
    hallGuestbookPostBtn: 'Inscribe Note',
    hallGuestbookEmpty: 'No entries in the guestbook yet. Be the first to leave a mark.',
    hallGuestbookPinned: 'Pinned',
    hallGuestbookPinBtn: 'Pin',
    hallGuestbookUnpinBtn: 'Unpin',
    hallGuestbookDeleteBtn: 'Delete',
    hallRankAtlasHeading: 'Hierarchy & Role Atlas',
    hallRankAtlasSubheading: 'Click any tier to jump straight to those members inside the main roster.',
    hallCipherHeading: 'Archival Cipher Desk',
    hallCipherSubheading: 'Seal or decode secret family notes in both Arabic & English using Caesar shift, Atbash mirror, or classic Abjad Jummal.',
    hallCipherModeCaesar: 'Caesar',
    hallCipherModeAtbash: 'Atbash',
    hallCipherModeAbjad: 'Abjad',
    hallCipherEncodeLabel: 'Seal',
    hallCipherDecodeLabel: 'Decode',
    hallCipherShiftLabel: 'Shift',
    hallCipherInputPlaceholder: 'Type Arabic or English text to seal or decode…',
    hallCipherSwapBtn: 'Use Output',
    hallCipherCopySealed: 'Copy Sealed Text',
    hallCipherAbjadTotalLabel: (total) => `Abjad Σ ${total.toLocaleString()}`,
    hallSaluteBtnLabel: 'Salute',
    hallSalutedLabel: 'Saluted',
    hallSalutesCount: (count) => `${count} ${count === 1 ? 'Salute' : 'Salutes'}`,
    hallCopyProfileLink: 'Copy Link',
    hallTopSalutedHeading: 'Most Commended Members',
    hallSuggestionsHeading: 'Family Idea & Suggestion Box',
    hallSuggestionsSubheading: 'Propose community nights, Discord improvements, or website tools and upvote favorites.',
    hallSuggestionCatAll: 'All',
    hallSuggestionCatEvent: 'Events',
    hallSuggestionCatDiscord: 'Discord',
    hallSuggestionCatWebsite: 'Website',
    hallSuggestionCatGeneral: 'General',
    hallSuggestionStatusOpen: 'Open',
    hallSuggestionStatusPlanned: 'Planned',
    hallSuggestionStatusDone: 'Done',
    hallSuggestionAuthorPlaceholder: 'Your name…',
    hallSuggestionTitlePlaceholder: 'Share a concise idea or request…',
    hallSuggestionSubmitBtn: 'Submit Idea',
    hallSuggestionEmpty: 'No ideas in this category yet. Drop the first proposal above.',
    hallSuggestionCycleStatusBtn: 'Status',
    hallAnniversariesHeading: 'Upcoming Join Anniversaries',
    hallAnniversariesEmpty: 'No member join anniversaries falling within the next 45 days.',
    hallAnniversaryBadge: (years, daysUntil) =>
      daysUntil === 0 ? `Today · ${years}y` : `In ${daysUntil}d · ${years}y`,
    arcadeBtnLabel: 'Parlor Games',
    arcadeModalTitle: 'Family Parlor Games',
    arcadeModalSubheading: 'Three classic archival tabletop challenges powered by real family dossiers.',
    arcadeTabTtt: 'Tactical Grid',
    arcadeTabMemory: 'Portrait Match',
    arcadeTabHighLow: 'High-Low',
    arcadeModeVsBot: 'vs House Bot',
    arcadeModeTwoPlayer: '2 Players',
    arcadeResetBtn: 'New Round',
    arcadeTurnLabel: (mark) => `Turn: ${mark}`,
    arcadeWinnerLabel: (mark) => `${mark} Takes the Board`,
    arcadeDrawLabel: 'Stalemate — Clean Draw',
    arcadeMemoryMovesLabel: 'Moves',
    arcadeMemoryPairsLabel: 'Pairs',
    arcadeMemoryCleared: 'Archive Matched!',
    arcadeHighLowMessagesPrompt: 'Who sent more messages in the server archive?',
    arcadeHighLowVoicePrompt: 'Who logged more voice hours in the guild?',
    arcadeHighLowTenurePrompt: 'Who joined the family archive earlier?',
    arcadeHighLowCorrect: 'Spot on!',
    arcadeHighLowWrong: 'Missed that dossier.',
    arcadeHighLowNextBtn: 'Next Matchup',
    deskInstrumentChessClockName: 'Dual Chess Clock',
    deskInstrumentChessClockDesc: 'Mechanical two-sided match timer with tap-to-switch paddles and 3m / 5m / 10m presets.',
    deskChessClockTitle: 'CHESS CLOCK',
    deskChessClockSideA: 'White',
    deskChessClockSideB: 'Black',
    deskChessClockFlagged: 'Time Out',
    deskInstrumentMorseKeyName: 'Telegraph Morse Key',
    deskInstrumentMorseKeyDesc: 'Draggable brass telegraph key that sounds dots and dashes and decodes letters live.',
    deskMorseKeyTitle: 'MORSE KEY',
    deskMorseHoldHint: 'Tap <180ms dot · hold ≥180ms dash',
    deskMorseClearBtn: 'Clear',
    deskMorseSpaceBtn: 'Space',
    deskMorseSosBtn: 'SOS',
    hallCheckInHeading: 'Live Check-In Status Board',
    hallCheckInSubheading: 'Signal when you are around for voice rooms, Mafia night, gaming, or chill hangout (auto-clears after 6h).',
    hallCheckInNamePlaceholder: 'Your name or @handle…',
    hallCheckInNotePlaceholder: 'Optional note (lobby, game, time)…',
    hallCheckInSubmitBtn: 'Stamp Check-In',
    hallCheckInEmpty: 'No active check-ins right now. Stamp yours above to rally the family.',
    hallCheckInMoodLfg: 'Looking for Games',
    hallCheckInMoodVoice: 'Up for Voice',
    hallCheckInMoodMafia: 'Ready for Mafia Night',
    hallCheckInMoodStudying: 'Quiet Focus / Studying',
    hallCheckInMoodChill: 'Hanging Around',
    hallAlmanacHeading: 'Guild Archive Almanac',
    hallAlmanacSubheading: 'Real tenure tiers and standing all-time records computed from synced family dossiers.',
    hallAlmanacOldestVeteran: 'Founding Senior',
    hallAlmanacVoiceLeader: 'Top Voice Record',
    hallAlmanacMessageLeader: 'Top Scribe',
    hallAlmanacCommendedLeader: 'Most Saluted',
    hallAlmanacTierFounders: 'Veterans (1y+)',
    hallAlmanacTierVeterans: 'Established (3–12m)',
    hallAlmanacTierInitiates: 'Newcomers (<3m)',
    arcadeTabBracket: 'Bracket Cup',
    arcadeBracketTitle: '8-Player Family Championship',
    arcadeBracketQuarterfinals: 'Quarterfinals',
    arcadeBracketSemifinals: 'Semifinals',
    arcadeBracketFinals: 'Grand Final',
    arcadeBracketChampionLabel: 'Tournament Champion',
    arcadeBracketShuffleBtn: 'Reseed Bracket',
    arcadeBracketCopyDiscordBtn: 'Copy Bracket',
    mafiaNightBtnLabel: 'Mafia Night',
    mafiaNightModalTitle: 'Mafia Night Referee & Dealer',
    mafiaNightModalSubheading: 'Deal secret roles in pass-and-play mode and moderate Night/Day phases with a round timer.',
    mafiaNightRosterLabel: 'Players Seated',
    mafiaNightAddGuestPlaceholder: 'Add guest name…',
    mafiaNightAddGuestBtn: 'Add',
    mafiaNightFillVoiceBtn: 'Seat Voice/Online',
    mafiaNightMafiaCountLabel: 'Mafia Seats',
    mafiaNightDetectiveToggle: 'Include Detective',
    mafiaNightDoctorToggle: 'Include Doctor',
    mafiaNightDealBtn: 'Shuffle & Deal Secret Roles',
    mafiaNightPassTitle: 'Pass-and-Play Secret Envelope',
    mafiaNightPassHint: 'Tap a player card when only they can view the screen, then conceal before passing.',
    mafiaNightRevealBtn: 'Reveal Role',
    mafiaNightHideNextBtn: 'Hide & Lock',
    mafiaNightStartGameBtn: 'Open Referee Table',
    mafiaNightPhaseNight: 'Night Phase',
    mafiaNightPhaseDay: 'Day Council',
    mafiaNightNextPhaseBtn: 'Advance Phase',
    mafiaNightNewSessionBtn: 'New Deal',
    mafiaNightAliveBadge: 'Alive',
    mafiaNightEliminatedBadge: 'Out',
    mafiaNightToggleAliveBtn: 'Toggle Status',
    mafiaNightRoleDon: 'Don',
    mafiaNightRoleMafia: 'Mafia',
    mafiaNightRoleDetective: 'Detective',
    mafiaNightRoleDoctor: 'Doctor',
    mafiaNightRoleCitizen: 'Citizen',
    deskInstrumentMetronomeName: 'Brass Metronome',
    deskInstrumentMetronomeDesc: 'Draggable mechanical tempo pendulum (40–200 BPM) with tap-tempo detection and accented beat 1.',
    deskMetronomeTitle: 'METRONOME',
    deskMetronomeTapBtn: 'TAP',
    deskInstrumentSoundboardName: 'Parlor Foley Pad',
    deskInstrumentSoundboardDesc: 'Six tactile archival cues (Gavel, Bell, Coin, Dice, Ding, Stamp) plus ambient room loops.',
    deskSoundboardTitle: 'FOLEY PAD',
    deskSoundboardCueGavel: 'Gavel',
    deskSoundboardCueBell: 'Bell',
    deskSoundboardCueCoin: 'Coin',
    deskSoundboardCueDice: 'Dice',
    deskSoundboardCueDing: 'Ding',
    deskSoundboardCueStamp: 'Stamp',
    tabGamesMenu: 'Games',
    gamesMenuHeading: 'Parlor & Games Menu',
    gamesMenuSubheading:
      'All tabletop challenges, Mafia Night referee tools, trivia, squad drafts, and random member draws gathered in one clean menu.',
    gamesMenuOpenBtn: (name) => `Open ${name}`,
    gamesMenuDrawDesc:
      'Draw one random sworn family member from the archive and inspect their dossier card.',
    gamesMenuInspectBtn: 'Inspect Dossier',
    gamesMenuNeedMembers: (min) => `Requires at least ${min} synced members.`,
  },
  ar: {
    title: 'MafiaRegistry',
    subtitle: 'السجل الرسمي للعائلة',
    clickToOpen: 'اسحب للأسفل أو مرّر أو اضغط لفتح المخطوطة',
    clickToCloseHint: 'اضغط على طرف المخطوطة أو Esc للإغلاق',
    ledgerKicker: 'قائمة الأعضاء',
    membersLabel: (count, online) => {
      const base = `${count} ${count === 1 ? 'عضو' : 'أعضاء'}`;
      return online != null ? `${base} · ${online} متصل الآن` : base;
    },
    sinceLabel: (year) => `منذ ${year}`,
    discordInviteLabel: 'انضم إلى سيرفر العائلة على ديسكورد',
    darkLabel: 'داكن',
    lightLabel: 'أبيض',
    soundOnLabel: 'تشغيل الصوت',
    soundOffLabel: 'كتم الصوت',
    waitingSyncTitle: 'بانتظار المزامنة مع سيرفر ديسكورد',
    waitingSyncHint:
      'أضف DISCORD_BOT_TOKEN و DISCORD_GUILD_ID في الإعدادات، أو أرسل قائمة الأعضاء من بوت ديسكورد إلى POST /api/discord/sync.',
    copiedLabel: 'تم النسخ',
    copyUsernameHint: 'اضغط لنسخ اسم المستخدم',
    serverMembersBadge: (total, online) =>
      online !== null
        ? `${total} عضو في السيرفر · ${online} متصل الآن`
        : `${total} عضو في السيرفر`,
    searchPlaceholder: 'ابحث بالاسم أو الرتبة أو المعرّف…',
    allRolesLabel: 'الكل',
    clearFilterLabel: 'إعادة ضبط',
    noMatchesTitle: 'لا توجد نتائج مطابقة',
    noMatchesHint: 'جرّب مسح البحث أو اختيار رتبة أخرى.',
    refreshLabel: 'تحديث القائمة',
    syncedJustNow: 'تم التحديث للتو',
    syncedMinutesAgo: (mins) => `تم التحديث منذ ${mins} د`,
    syncedHoursAgo: (hours) => `تم التحديث منذ ${hours} س`,
    syncedDateLabel: (dateStr) => `تحديث ${dateStr}`,
    pullToOpenHint: 'اترك لفتح المخطوطة',
    pullToCloseHint: 'اترك لطيّ المخطوطة',
    syncErrorHint: 'تعذّر الاتصال بخادم السجل.',
    retryLabel: 'إعادة المحاولة',
    rolesCountLabel: (count) => `${count} رتب`,
    joinedDateLabel: 'تاريخ الانضمام',
    ranksLabel: 'الرتب',
    expandDetailsLabel: 'عرض تفاصيل العضو',
    collapseDetailsLabel: 'إخفاء تفاصيل العضو',
    copyInviteLabel: 'نسخ رابط الدعوة',
    backToTopLabel: 'العودة للأعلى',
    filteredCountLabel: (shown, total) => `عرض ${shown} من ${total}`,
    tabRoster: 'الأعضاء',
    tabTopActive: 'الأكثر تفاعلاً',
    tabRules: 'القوانين',
    serverTimerKicker: 'عمر السيرفر المباشر',
    serverFoundedPrefix: 'تأسس',
    timerUnits: {
      days: 'يوم',
      hours: 'ساعة',
      minutes: 'دقيقة',
      seconds: 'ثانية',
    },
    timerSoundOn: 'صوت العداد مفعل',
    timerSoundOff: 'صوت العداد مكتوم',
    wheelOpenHint: 'واصل التمرير للأسفل لفتح المخطوطة',
    resizeHint: 'اسحب الحواف لتغيير العرض أو الزوايا للتكبير',
    resetSizeLabel: 'الحجم الافتراضي',
    topActiveHeading: 'الأكثر تفاعلاً',
    topActiveSubheading: 'إحصائيات الرسائل وساعات الفويس المباشرة في السيرفر لحظة بلحظة.',
    periodToday: 'اليوم',
    periodWeekly: 'أسبوعي',
    periodMonthly: 'شهري',
    periodAllTime: 'كل الأوقات',
    periodSubheadingToday: 'النشاط المسجّل منذ بداية اليوم بتوقيت UTC في الشات والفويس.',
    periodSubheadingWeekly: 'ملخص التفاعل خلال آخر 7 أيام للرسائل وساعات الفويس.',
    periodSubheadingMonthly: 'سجل نشاط العائلة خلال آخر 30 يوماً عبر جميع القنوات.',
    periodSubheadingAllTime: 'الإجمالي التراكمي للرسائل وساعات الفويس في السيرفر.',
    totalMsgsTodayLabel: 'رسائل اليوم',
    messagesMetricLabel: 'الرسائل',
    voiceTimeMetricLabel: 'ساعات الفويس',
    activeSendersLabel: 'المتفاعلون',
    onlineNowLabel: 'متصل الآن',
    voiceTodayLabel: 'فويس اليوم',
    voiceTotalLabel: 'ساعات الفويس',
    liveVoiceHeading: 'الرومات الصوتية المباشرة',
    inVoiceNowLabel: (count) => `${count} في الفويس`,
    inVoiceBadge: 'في الفويس',
    voiceHoursLabel: 'ساعات الفويس',
    messagesTodayLabel: 'رسائل اليوم',
    filterAllActivity: 'الكل',
    filterVoiceHours: 'ساعات الفويس',
    filterMessages: 'الرسائل',
    sortRankLabel: 'الرتبة',
    sortVoiceLabel: 'الفويس',
    sortActiveLabel: 'التفاعل',
    msgsCount: (count) => `${count.toLocaleString()} رسالة`,
    msgsTodayCount: (count) => `${count} رسالة اليوم`,
    msgsWeekCount: (count) => `${count} هذا الأسبوع`,
    voiceMinsToday: (mins) => `${mins} د صوتي`,
    voiceTotalCompact: (formatted) => `${formatted} إجمالي`,
    voiceTodayCompact: (formatted) => `${formatted} اليوم`,
    activeJustNow: 'نشط الآن',
    activeMinsAgo: (mins) => `نشط منذ ${mins} د`,
    activeHoursAgo: (hours) => `نشط منذ ${hours} س`,
    noMessageStatsTitle: 'لا توجد رسائل مسجلة في هذه الفترة بعد',
    noMessageStatsHint:
      'فعّل صلاحية قراءة الرسائل للبوت أو أرسل عدد الرسائل عبر /api/discord/sync لعرض الترتيب المباشر.',
    noVoiceStatsTitle: 'راصد ساعات الفويس المباشر يعمل الآن',
    noVoiceStatsHint:
      'تُحسب ساعات الفويس في السيرفر تلقائياً فور دخول الأعضاء إلى الرومات الصوتية، أو عبر /api/discord/sync.',
    inductedRosterHeading: 'ترتيب الأعضاء والمنضمين حديثاً',
    rulesHeading: 'ميثاق وقوانين العائلة',
    rulesSubheading: 'الضوابط الرسمية المُلزمة لجميع الأعضاء والضيوف في ديسكورد.',
    copyRulesLabel: 'نسخ جميع القوانين',
    ruleClausePrefix: (num) => `البند ${String(num).padStart(2, '0')}`,
    rulesList: [
      {
        id: 'respect',
        title: 'احترام التسلسل وجميع الأعضاء',
        summary: 'يُمنع التنمر أو الإساءة أو الإهانات الشخصية أو إثارة الفتن.',
        detail:
          'الخلافات تُحلّ بأسلوب راقٍ، وأي استهداف عنصري أو شخصي يعرّض صاحبه للإجراء الفوري.',
      },
      {
        id: 'channels',
        title: 'الالتزام بموضوع القنوات ومنع السبام',
        summary: 'استخدم كل روم لغرضه المخصص وتجنب التكرار أو المنشن العشوائي أو الإعلانات.',
        detail:
          'يُمنع إغراق الشات بالرسائل المتكررة أو نشر روابط سيرفرات أخرى بدون إذن الإدارة.',
      },
      {
        id: 'safety',
        title: 'منع المحتوى غير اللائق والروابط الضارة',
        summary: 'يُحظر تماماً نشر محتوى مخلّ أو دموي أو ملفات مشبوهة.',
        detail:
          'أي روابط تصيّد أو ملفات ضارة تؤدي إلى حظر دائم فوري حفاظاً على أمان الجميع.',
      },
      {
        id: 'privacy',
        title: 'حماية الخصوصية وسرية الأعضاء',
        summary: 'يُمنع تسريب المحادثات الخاصة أو المعلومات الشخصية.',
        detail:
          'نشر بيانات أي عضو أو تسجيل الرومات الصوتية دون موافقة صريحة مرفوض تماماً.',
      },
      {
        id: 'identity',
        title: 'حسابات حقيقية ومنع الانتحال',
        summary: 'يُمنع انتحال صفة الإدارة أو استخدام حسابات بديلة للالتفاف على العقوبات.',
        detail:
          'اسمك ورتبتك في ديسكورد يمثلان هويتك الرسمية في سجل العائلة.',
      },
      {
        id: 'voice',
        title: 'آداب القنوات الصوتية',
        summary: 'حافظ على هدوء المايك واحترم المتحدثين في الروم.',
        detail:
          'يُمنع الإزعاج المتعمد أو تشغيل المؤثرات الصوتية المزعجة لتعطيل الجلسات.',
      },
      {
        id: 'terms',
        title: 'الالتزام بأنظمة ديسكورد وقرارات الإدارة',
        summary: 'تطبق إرشادات ديسكورد الرسمية وتوجيهات المشرفين في كل الأوقات.',
        detail:
          'كلمة الإدارة والمالكين نهائية، ويمكن التواصل معهم باحترام لأي استفسار أو مراجعة.',
      },
    ],
    endorseSealAction: 'ختم السجل الرسمي',
    endorsedSealLabel: (count) => `سجل مختوم · ${count}`,
    ribbonPullHint: 'اسحب الشريط للفتح',
    chronometerWindHint: 'اضغط على الساعة للرنين',
    chronometerAnniversaryPrefix: 'الذكرى السنوية',
    chronometerAgeToggleHint: 'اضغط للتبديل بين عمر السيرفر والذكرى القادمة',
    loupeLabel: 'عدسة',
    loupeActiveLabel: 'إخفاء العدسة',
    randomSpotlightLabel: 'اختيار عشوائي',
    copyLeaderboardLabel: 'نسخ القائمة',
    dossierCopiedIdLabel: 'تم نسخ المعرّف',
    activitySplitLabel: (msgPct, voicePct) => `${msgPct}% شات · ${voicePct}% فويس`,
    peelCornerHint: 'اسحب الزاوية لتقليب الصفحة',
    sealHoldHint: 'اضغط مع الاستمرار لختم السجل',
    bookmarkPinLabel: 'حفظ الموضع',
    bookmarkJumpLabel: 'العودة للموضع',
    bookmarkClearLabel: 'إزالة العلامة',
    rulesSignAction: 'توقيع واعتماد الميثاق',
    rulesSignedStatus: (dateStr) => `مُوثّق · ${dateStr}`,
    rulesClearSignLabel: 'مسح التوقيع',
    plumbCordHint: 'اسحب الخيط المثقّل للأسفل لطيّ المخطوطة',
    tabChronicle: 'السجل الزمني',
    chronicleHeading: 'السجل الزمني للعائلة',
    chronicleSubheading: 'تسلسل انضمام الأعضاء وأقدمية السيرفر وأبرز محطات التفاعل.',
    chronicleFoundedLabel: 'تاريخ التأسيس',
    chronicleSwornLabel: 'الأعضاء المسجلون',
    chronicleAvgTenureLabel: 'متوسط الأقدمية',
    chronicleTotalActivityLabel: 'إجمالي التفاعل',
    chronicleMilestoneFounding: 'أقدم عضو مسجّل',
    chronicleMilestoneNewest: 'أحدث منضم',
    chronicleMilestoneVoice: 'عميد الفويس',
    chronicleMilestoneSpeaker: 'الأكثر حديثاً',
    chronicleTimelineHeading: 'دفتر قيود الانضمام',
    chronicleSortNewest: 'الأحدث أولاً',
    chronicleSortOldest: 'من التأسيس',
    chronicleInductionIndex: (num) => `قيد ${String(num).padStart(2, '0')}`,
    chronicleEmptyTitle: 'السجل الزمني بانتظار المزامنة',
    chronicleEmptyHint: 'تظهر تواريخ انضمام الأعضاء فور مزامنة قائمة ديسكورد.',
    daysTenureLabel: (days) => (days === 1 ? 'يوم واحد في العائلة' : `${days} يوم في العائلة`),
    viewListLabel: 'القائمة',
    viewHierarchyLabel: 'الهيكلية',
    rankDistributionLabel: 'توزيع الرتب',
    tierMembersCount: (count) => `${count} ${count === 1 ? 'عضو' : 'أعضاء'}`,
    issueCredentialLabel: 'بطاقة العضو',
    credentialTitle: 'بطاقة الاعتماد الرسمية',
    credentialAccessionPrefix: 'قيد',
    credentialTenureLabel: 'الأقدمية',
    credentialMessagesLabel: 'الرسائل',
    credentialVoiceLabel: 'ساعات الفويس',
    credentialDownloadPng: 'حفظ كصورة PNG',
    credentialDownloading: 'جاري التجهيز…',
    credentialCopySummary: 'نسخ الملخص',
    credentialPaperLight: 'أبيض أرشيفي',
    credentialPaperDark: 'أسود ليلي',
    credentialSealCaption: 'مختوم وموثّق في MafiaRegistry',
    closeModalLabel: 'إغلاق',
    deskGuideLabel: 'دليل المكتب',
    deskGuideTitle: 'مرجع المكتب الأرشيفي',
    deskGuideSubheading: 'آليات المخطوطة التفاعلية واختصارات لوحة المفاتيح.',
    deskGuideGesturesHeading: 'حركات المخطوطة الفيزيائية',
    deskGuideShortcutsHeading: 'اختصارات لوحة المفاتيح',
    deskGuideGestures: [
      { label: 'الفتح والطيّ', detail: 'مرّر للأسفل أو اسحب الشريط الحريري أو حرّك أطراف المخطوطة.' },
      { label: 'تغيير الحجم', detail: 'اسحب الحواف الجانبية للعرض، الحافة السفلية للطول، والزوايا للتكبير.' },
      { label: 'تقليب الفصول', detail: 'اسحب الزاوية العلوية للورقة للانتقال إلى الفصل التالي.' },
      { label: 'علامة القراءة', detail: 'اضغط أو اسحب الشريط العلوي لحفظ موضع القراءة والعودة إليه.' },
      { label: 'إيماءات الصفوف', detail: 'اضغط على العضو لنسخ المعرّف، أو اسحب يميناً لفتح ملفه.' },
      { label: 'الخيط المثقّل', detail: 'اسحب الخيط النحاسي أسفل اليمين لطيّ المخطوطة وإغلاقها.' },
      { label: 'البوصلة النحاسية', detail: 'اسحب البوصلة وأفلتها بحركة سريعة فوق المكتب، واضغط لتدوير الإبرة أو نقرتين لإعادتها.' },
      { label: 'عملة العائلة', detail: 'اضغط على العملة لقلبها ثلاثياً في الهواء أو اسحبها فوق المكتب، ونقرتين لإعادتها.' },
      { label: 'جرس المكتب النحاسي', detail: 'اضغط على زر الجرس لإصدار رنين نحاسي، أو اسحبه فوق المكتب، ونقرتين لإعادته.' },
    ],
    deskGuideShortcuts: [
      { keyLabel: '/ أو ⌘K', detail: 'التركيز على البحث' },
      { keyLabel: '1 – 4', detail: 'التبديل بين الأعضاء، التفاعل، السجل، القوانين' },
      { keyLabel: 'F', detail: 'سحب واختيار عضو عشوائياً' },
      { keyLabel: 'G', detail: 'فتح إعدادات الرسومات والمكتب' },
      { keyLabel: 'L', detail: 'تفعيل عدسة الفحص 1.65x' },
      { keyLabel: 'T', detail: 'تبديل الوضع الداكن والأبيض' },
      { keyLabel: 'M', detail: 'كتم أو تشغيل الصوت التفاعلي' },
      { keyLabel: '? / Esc', detail: 'فتح الدليل / إغلاق النافذة أو المخطوطة' },
    ],
    ownerAccessLabel: 'دخول المالك',
    modDeskLabel: 'غرفة الإشراف',
    tabModeration: 'الإشراف',
    moderateMemberLabel: 'إشراف',
    authModalTitle: 'التحقق من المالك والإدارة',
    authModalSubheading:
      'مخصّص لمالك السيرفر والمشرفين المعتمدين فقط. لا تظهر أي أدوات إشراف للزوار.',
    authDiscordSignIn: 'تسجيل الدخول عبر ديسكورد',
    authDiscordConnecting: 'بانتظار التحقق من ديسكورد…',
    authDiscordUnavailable: 'تسجيل ديسكورد OAuth غير مُعد بعد (DISCORD_CLIENT_ID / SECRET).',
    authPasskeyToggle: 'أو الدخول عبر رمز المالك السري',
    authPasskeyLabel: 'رمز المالك السري',
    authPasskeyPlaceholder: 'أدخل رمز المالك…',
    authPasskeySubmit: 'فتح لوحة الإشراف',
    authClaimTitle: 'إعداد رمز المالك لأول مرة',
    authClaimHint:
      'عيّن رمزاً سرياً (8 أحرف على الأقل) لقفل لوحة الإشراف للمالك فقط حتى يتم ربط ديسكورد OAuth.',
    authClaimPlaceholder: 'أنشئ رمز المالك (8+ أحرف)…',
    authClaimSubmit: 'اعتماد صلاحية المالك',
    authSignedInAs: (displayName, roleLabel) => `تم التحقق: ${displayName} · ${roleLabel}`,
    authDeniedMessage:
      'تم توثيق حسابك في ديسكورد، لكن لوحة الإشراف متاحة حصراً لمالك السيرفر أو حاملي رتبة Administrator.',
    authRoleOwner: 'مالك السيرفر',
    authRoleAdmin: 'مشرف عام',
    authRolePasskey: 'رمز المالك',
    authRoleMember: 'عضو السيرفر',
    authOpenModDesk: 'فتح لوحة الإشراف',
    authSignOut: 'تسجيل الخروج',
    modHeading: 'لوحة الإشراف والتحكم',
    modSubheading:
      'تنفيذ كتم الصوت أو الصمم أو التايم أوت أو الطرد والحظر وإدارة القائمة السوداء مباشرة عبر الويب.',
    modBotMissingWarning:
      'أضف DISCORD_BOT_TOKEN و DISCORD_GUILD_ID في الإعدادات لتطبيق الأوامر مباشرة على ديسكورد. تبقى القائمة السوداء محفوظة محلياً.',
    modRefreshLabel: 'تحديث الحالة',
    modMetricLiveVoice: 'في الفويس',
    modMetricTimedOut: 'تايم أوت',
    modMetricBans: 'المحظورون',
    modMetricBlacklist: 'القائمة السوداء',
    modSubActions: 'مركز الإجراءات',
    modSubBlacklist: 'القائمة السوداء والحظر',
    modSubAudit: 'سجل الإجراءات',
    modSelectTargetHeading: 'اختر عضواً أو أدخل معرّف ديسكورد',
    modSearchMembersPlaceholder: 'ابحث بالاسم أو المعرّف أو ID…',
    modDirectIdPlaceholder: 'ألصق معرّف ديسكورد (17–20 رقماً)…',
    modUseIdButton: 'استهداف ID',
    modReasonLabel: 'سبب الإجراء (يظهر في سجل ديسكورد)',
    modReasonPlaceholder: 'سبب اختياري يُسجل في Audit Log…',
    modVoiceGroupLabel: 'التحكم بالصوتيات (الفويس)',
    modVoiceMute: 'كتم المايك (Mute)',
    modVoiceUnmute: 'فك الكتم',
    modVoiceDeafen: 'صمم صوتي (Deafen)',
    modVoiceUndeafen: 'فك الصمم',
    modVoiceStatusInVc: (channel) => `متصل في روم: ${channel}`,
    modVoiceStatusOffline: 'غير متصل بروم صوتي (يشترط ديسكورد وجوده في الفويس للـ Mute/Deafen)',
    modTimeoutGroupLabel: 'التايم أوت المؤقت (Timeout)',
    modTimeout5m: '5 د',
    modTimeout10m: '10 د',
    modTimeout1h: '1 س',
    modTimeout1d: 'يوم',
    modTimeout7d: '7 أيام',
    modTimeoutClear: 'إزالة التايم أوت',
    modTimedOutUntil: (timeStr) => `في تايم أوت حتى ${timeStr}`,
    modBanishGroupLabel: 'الطرد والحظر النهائي',
    modKickLabel: 'طرد (Kick)',
    modBanLabel: 'حظر (Ban)',
    modConfirmKickLabel: 'تأكيد الطرد',
    modConfirmBanLabel: 'تأكيد الحظر',
    modCancelLabel: 'إلغاء',
    modPurgeLabel: 'حذف الرسائل',
    modPurgeNone: 'بدون',
    modPurge1d: '24 ساعة',
    modPurge7d: '7 أيام',
    modAlsoBlacklistLabel: 'إضافة للقائمة السوداء الدائمة أيضاً',
    modProtectedOwnerLabel: 'حساب مالك السيرفر محمي من الطرد والحظر والقائمة السوداء.',
    modBlacklistAddHeading: 'إضافة معرّف ديسكورد للقائمة السوداء',
    modBlacklistIdPlaceholder: 'معرّف ديسكورد (17–20 رقماً)…',
    modBlacklistNamePlaceholder: 'اسم أو يوزر توضيحي (اختياري)…',
    modBlacklistReasonPlaceholder: 'سبب الإدراج في القائمة السوداء…',
    modBlacklistBanNowLabel: 'حظر فوري من ديسكورد وتفعيل الحظر التلقائي عند المزامنة',
    modBlacklistAddBtn: 'إدراج في القائمة السوداء',
    modBlacklistListHeading: 'سجل القائمة السوداء الدائم',
    modBlacklistEmpty: 'لا توجد حسابات في القائمة السوداء.',
    modBlacklistRemoveBtn: 'إزالة',
    modBlacklistUnbanRemoveBtn: 'فك الحظر وإزالة',
    modServerBansHeading: 'قائمة المحظورين في السيرفر',
    modServerBansEmpty: 'لا يوجد محظورون حالياً في سيرفر ديسكورد.',
    modUnbanBtn: 'فك الحظر',
    modAuditHeading: 'سجل الإجراءات والإنذارات',
    modAuditEmpty: 'لم يتم تنفيذ أي إجراء إشرافي بعد.',
    modStatusMuted: 'مكتوم',
    modStatusDeafened: 'أصم',
    modStatusBlacklisted: 'قائمة سوداء',
    modSubRooms: 'الرومات والإعلان',
    modVcDisconnectBtn: 'طرد من الروم',
    modVcMoveLabel: 'نقل إلى روم صوتي',
    modVcMovePlaceholder: 'اختر الروم الصوتي…',
    modVcMoveBtn: 'نقل',
    modNickGroupLabel: 'اللقب (Nickname) والرتب',
    modNickPlaceholder: 'الاسم المستعار الجديد…',
    modNickSaveBtn: 'حفظ اللقب',
    modNickClearBtn: 'إعادة ضبط',
    modRolesGroupLabel: 'تبديل رتب ديسكورد',
    modRolesEmpty: 'أضف توكن البوت ومعرّف السيرفر لإدارة الرتب مباشرة.',
    modWarnGroupLabel: 'الإنذارات والمخالفات (Strikes)',
    modWarnSeverityNotice: 'تنبيه',
    modWarnSeverityStrike: 'إنذار',
    modWarnSeverityFinal: 'إنذار أخير',
    modWarnReasonPlaceholder: 'سبب الإنذار أو المخالفة…',
    modWarnIssueBtn: 'تسجيل إنذار',
    modWarnCountBadge: (count) => `${count} ${count === 1 ? 'إنذار' : 'إنذارات'}`,
    modWarnRevokeBtn: 'إزالة',
    modWarnThresholdAlert: (count) =>
      `سُجّل ${count} إنذارات نشطة — يُنصح بتطبيق تايم أوت أو حظر.`,
    modBatchToggleLabel: 'تحديد متعدد',
    modBatchSelectedCount: (count) => `${count} محدد`,
    modBatchClearLabel: 'مسح',
    modBatchHeading: 'إجراءات جماعية ومكافحة التخريب',
    modBatchMute: 'كتم الكل',
    modBatchUnmute: 'فك كتم الكل',
    modBatchTimeout10m: 'تايم أوت 10د',
    modBatchTimeout1h: 'تايم أوت 1س',
    modBatchKick: 'طرد المحددين',
    modBatchBanBlacklist: 'حظر وقائمة سوداء',
    modBatchConfirmDanger: 'تأكيد الإجراء الجماعي',
    modRoomsHeading: 'الرومات الصوتية المباشرة',
    modRoomsEmpty: 'لا توجد رومات صوتية أو لا يوجد أعضاء متصلون حالياً.',
    modRoomMuteAll: 'كتم الروم بالكامل',
    modRoomUnmuteAll: 'فك كتم الروم',
    modRoomActiveCount: (count) => `${count} في الروم`,
    modDecreeHeading: 'إعلان رسمي في المخطوطة (مرسوم عام)',
    modDecreeHint:
      'انشر تنبيهاً رسمياً يظهر داخل المخطوطة لجميع الأعضاء والزوار.',
    modDecreeTitlePlaceholder: 'عنوان الإعلان (مثال: اجتماع العائلة الليلة)…',
    modDecreeBodyPlaceholder: 'نص الرسالة الظاهر في أعلى المخطوطة…',
    modDecreePublishBtn: 'نشر الإعلان',
    modDecreeClearBtn: 'إزالة الإعلان',
    modAuditFilterAll: 'الكل',
    modAuditFilterVoice: 'الصوتيات',
    modAuditFilterTimeout: 'تايم أوت',
    modAuditFilterExpel: 'الطرد والحظر',
    modAuditFilterRolesNick: 'الرتب والألقاب',
    modAuditFilterStrikes: 'الإنذارات',
    modAuditFilterDecree: 'الإعلانات',
    modAuditExportJson: 'تصدير JSON',
    modStrikesLedgerHeading: 'الإنذارات النشطة للأعضاء',
    modStrikesLedgerEmpty: 'لا توجد إنذارات نشطة مسجلة.',
    decreeBannerKicker: 'مرسوم رسمي',
    modSubServer: 'السيرفر والقوانين',
    modSyncNowBtn: 'مزامنة ديسكورد',
    modSlowmodeHeading: 'التهدئة البطيئة للقنوات (Slowmode)',
    modSlowmodeEmpty: 'اربط توكن البوت ومعرّف السيرفر للتحكم بتهدئة القنوات النصية.',
    modSlowmodeOff: 'إيقاف',
    modNotesGroupLabel: 'ملاحظات الإدارة الخاصة',
    modNotePlaceholder: 'ملاحظة داخلية (تظهر للإدارة فقط)…',
    modNoteAddBtn: 'حفظ الملاحظة',
    modNoteDeleteBtn: 'حذف',
    modTargetFilterAll: 'الكل',
    modTargetFilterVc: 'في الفويس',
    modTargetFilterMuted: 'مكتوم',
    modTargetFilterTimedOut: 'تايم أوت',
    modTargetFilterStrikes: 'إنذارات',
    modRulesHeading: 'محرر القوانين (تظهر للجميع مباشرة)',
    modRulesHint: 'عدّل أو أضف بنود القوانين المعروضة لجميع الزوار داخل قسم القوانين.',
    modRulesAddBtn: 'إضافة بند',
    modRulesSaveBtn: 'حفظ ونشر القوانين',
    modRulesResetBtn: 'استعادة الافتراضي',
    modRuleTitlePlaceholder: 'عنوان البند…',
    modRuleSummaryPlaceholder: 'ملخص قصير من سطر واحد…',
    modRuleDetailPlaceholder: 'تفاصيل وتطبيق البند…',
    modRuleRemoveBtn: 'حذف',
    modAuditFilterServer: 'السيرفر والقوانين',
    presenceAllLabel: 'الكل',
    presenceOnlineLabel: 'متصل',
    presenceVoiceLabel: 'في الفويس',
    copyProfileLinkLabel: 'مشاركة الرابط',
    copiedLinkLabel: 'تم نسخ الرابط',
    readingScaleLabel: 'حجم النص',
    rulesEditedNotice: 'نسخة السيرفر المحدّثة',
    graphicsSettingsLabel: 'الإعدادات',
    graphicsModalTitle: 'إعدادات الرسومات والمكتب',
    graphicsModalSubheading: 'اختر مستوى الأداء المناسب لجهازك وتحكم في أدوات المكتب الاختيارية.',
    graphicsPresetAutoTitle: 'ضبط تلقائي',
    graphicsPresetAutoDesc: (tierLabel) => `يتكيّف تلقائياً مع قدرات جهازك (${tierLabel})`,
    graphicsPresetLowTitle: 'منخفضة · للهاتف',
    graphicsPresetLowDesc:
      'يعطّل الغبار والميلان ثلاثي الأبعاد والتمويه والتموّجات لأقصى سلاسة وتوفير البطارية.',
    graphicsPresetMediumTitle: 'متوازنة',
    graphicsPresetMediumDesc:
      'غبار خفيف وتموّجات نقر واضحة بدون ميلان ثلاثي الأبعاد أو تمويه ثقيل.',
    graphicsPresetHighTitle: 'فائقة · للكمبيوتر',
    graphicsPresetHighDesc:
      'كامل المؤثرات بسرعة 60 إطاراً: إضاءة، ميلان ثلاثي الأبعاد، مستشعرات وظلال عميقة.',
    graphicsActiveEffectsHeading: 'ملف المؤثرات المفعّلة',
    graphicsEffectCanvasLabel: 'خلفية الغبار والإضاءة',
    graphicsEffect3DLabel: 'الميلان ثلاثي الأبعاد والمستشعرات',
    graphicsEffectPointerLabel: 'إضاءة المؤشر وتموّجات النقر',
    graphicsEffectShadowsLabel: 'التمويه الزجاجي والظلال',
    graphicsValueOff: 'متوقف',
    graphicsValueOn: 'مفعّل',
    graphicsValueLite: 'خفيف (30 إطار)',
    graphicsValueFull: 'كامل (60 إطار)',
    graphicsValueRipplesOnly: 'تموّجات فقط',
    graphicsValueFullGlow: 'كامل الإضاءة',
    graphicsValueLightweight: 'خفيفة',
    graphicsValueBalanced: 'متوازنة',
    graphicsValueFullShadows: 'كاملة',
    graphicsResetAutoLabel: 'استخدام الضبط التلقائي',
    deskInstrumentsHeading: 'أدوات المكتب الفيزيائية',
    deskInstrumentsSubheading: 'أدوات اختيارية قابلة للسحب والرمي (متوقفة افتراضياً).',
    deskInstrumentsEnableAll: 'تشغيل الكل',
    deskInstrumentsDisableAll: 'إيقاف الكل',
    deskInstrumentCompassName: 'البوصلة النحاسية',
    deskInstrumentCompassDesc: 'إبرة تتبع المؤشر مع رمي فيزيائي وتدوير سريع.',
    deskInstrumentBellName: 'جرس المكتب النحاسي',
    deskInstrumentBellDesc: 'زر نابض برنين نحاسي وموجات صوتية متوسعة.',
    deskInstrumentCoinName: 'عملة العائلة',
    deskInstrumentCoinDesc: 'قلب ثلاثي الأبعاد بين الشعار والميزان مع ارتداد واقعي.',
    honorsLabel: 'الأوسمة',
    honorHighCouncil: 'القيادة العليا',
    honorVeteran: 'مخضرم +180 يوم',
    honorVoiceSentinel: 'عميد الفويس',
    honorGrandOrator: 'نشط +500 رسالة',
    honorLiveVoice: 'في الروم الآن',
    compareBtnLabel: 'مقارنة',
    compareQueuedBtnLabel: 'مُثبّت · اختر الثاني',
    compareBarTitle: 'مقارنة الأعضاء',
    compareBarSelectHint: 'اختر عضواً ثانياً للمقارنة أو واجه عضواً عشوائياً',
    compareVsRandomLabel: 'ضد عشوائي',
    compareOpenBtnLabel: 'فتح المقارنة',
    compareModalTitle: 'مقارنة ملفّي عضوين',
    compareModalSubheading:
      'مقارنة تفصيلية جنباً إلى جنب للأقدمية وساعات الفويس وسجل التفاعل.',
    compareMetricTenure: 'الأقدمية (أيام)',
    compareMetricMessagesTotal: 'إجمالي الرسائل',
    compareMetricMessagesToday: 'رسائل اليوم',
    compareMetricVoiceTotal: 'إجمالي الفويس',
    compareMetricVoiceToday: 'فويس اليوم',
    compareMetricRanks: 'عدد الرتب',
    compareSwapLabel: 'تبديل الأطراف',
    compareTieLabel: 'تعادل',
    modReasonPresetsLabel: 'أسباب جاهزة',
    modReasonPresets: [
      'إزعاج في الروم الصوتي',
      'إغراق أو سبام',
      'مخالفة دستور العائلة',
      'تكرار المخالفات',
      'قبول الاعتراض',
    ],
    modCustomTimeoutPlaceholder: 'دقائق',
    modCustomTimeoutBtn: 'تطبيق',
    modCopyReportBtn: 'نسخ التقرير',
    modCopyReportDone: 'تم النسخ',
    modExportSnapshotBtn: 'تصدير نسخة احتياطية',
    deskCompassLabel: 'بوصلة المكتب النحاسية المغناطيسية',
    deskCompassHint: 'اسحبها أو ارمِها فوق المكتب · اضغط لتدوير الإبرة · نقرتان لإعادتها',
    deskCoinLabel: 'عملة العائلة المعدنية',
    deskCoinHint: 'اضغط لقلب العملة · اسحبها فوق المكتب · نقرتان لإعادتها',
    deskCoinHeads: 'الشعار',
    deskCoinTails: 'الميزان',
    drawingMemberLabel: 'جاري السحب…',
    deskBellLabel: 'جرس المكتب النحاسي',
    deskBellHint: 'اضغط للرنين · اسحبه فوق المكتب · نقرتان لإعادته',
    deskBellChimeCallout: 'حضور',
    censusBarLabel: 'توزيع الحضور',
    censusOfflineLabel: 'غير متصل',
    credentialStampHint: 'اضغط على الختم لتوثيق البطاقة وختمها',
    credentialVerifiedBadge: 'مُوثّق · محفوظ',
    pinMemberLabel: 'تثبيت الملف',
    unpinMemberLabel: 'مثبّت',
    pinnedStripTitle: 'الملفات المثبتة',
    pinnedFilterOnlyLabel: 'المثبتون فقط',
    chronicleRankBreakdownHeading: 'توزيع رتب السجل',
    chronicleRankBreakdownHint: 'اضغط على أي رتبة لتصفية الأعضاء',
    soundVolumeHeading: 'مستوى الصوت التفاعلي',
    soundVolumeSubheading: 'ضبط شدة أصوات الورق والنحاس والساعة.',
    soundVolumeQuiet: 'هادئ',
    soundVolumeStandard: 'قياسي',
    soundVolumeRich: 'واضح',
    chronometerPulsePrefix: 'نبض العائلة المباشر',
    chronometerPulseSummary: (m, o, v) => `${m} عضو · ${o} متصل · ${v} فويس`,
    rulesSignerPlaceholder: 'اكتب اسمك أو توقيعك…',
    rulesSignedByLabel: (name, dateStr) => `وقّعه ${name} · ${dateStr}`,
    viewGridLabel: 'بطاقات',
    compareTopTwoLabel: 'مواجهة #1 ضد #2',
    podiumDistinctionLabel: (place) => (place === 1 ? 'I' : place === 2 ? 'II' : 'III'),
    modSubDispatch: 'رسائل البوت',
    modDispatchHeading: 'استوديو رسائل البوت والإيمبد',
    modDispatchSubheading:
      'أرسل رسائل مباشرة أو إيمبد احترافي مخصص أو استطلاعات رأي تفاعلية عبر بوت السيرفر.',
    modDispatchChannelLabel: 'القناة المستهدفة',
    modDispatchModeMessage: 'رسالة نصية',
    modDispatchModeEmbed: 'إيمبد منسّق',
    modDispatchModePoll: 'استطلاع رأي',
    modDispatchContentLabel: 'نص الرسالة',
    modDispatchContentPlaceholder: 'اكتب نص الرسالة أو تنسيق ديسكورد أو المنشن…',
    modDispatchReplyPlaceholder: 'معرّف رسالة للرد عليها (اختياري)…',
    modDispatchSuppressMentions: 'منع إشعار @everyone والمنشن الجماعي',
    modDispatchSendBtn: 'إرسال عبر البوت',
    modDispatchPreviewLabel: 'معاينة مباشرة',
    modDispatchEmbedAuthorPlaceholder: 'عنوان الكاتب بالأعلى (اختياري)…',
    modDispatchEmbedTitlePlaceholder: 'عنوان الإيمبد…',
    modDispatchEmbedUrlPlaceholder: 'رابط العنوان https://… (اختياري)',
    modDispatchEmbedDescPlaceholder: 'وصف ومحتوى الإيمبد…',
    modDispatchEmbedFooterPlaceholder: 'نص التذييل أسفل الإيمبد…',
    modDispatchEmbedThumbPlaceholder: 'رابط الصورة المصغرة https://…',
    modDispatchEmbedImagePlaceholder: 'رابط الصورة الكبيرة https://…',
    modDispatchEmbedColorLabel: 'لون الشريط الجانبي',
    modDispatchEmbedTimestampLabel: 'إرفاق الوقت والتاريخ',
    modDispatchFieldsHeading: 'حقول الإيمبد',
    modDispatchAddFieldBtn: 'إضافة حقل',
    modDispatchFieldNamePlaceholder: 'عنوان الحقل',
    modDispatchFieldValuePlaceholder: 'محتوى الحقل',
    modDispatchFieldInlineLabel: 'متجاور',
    modDispatchPresetsHeading: 'قوالب سريعة',
    modDispatchSaveTemplatePlaceholder: 'اسم القالب…',
    modDispatchSaveTemplateBtn: 'حفظ كقالب',
    modDispatchSavedTemplatesHeading: 'القوالب المحفوظة',
    modDispatchPollQuestionPlaceholder: 'سؤال الاستطلاع…',
    modDispatchPollOptionPlaceholder: (index) => `الخيار ${index + 1}…`,
    modDispatchPollAddOption: 'إضافة خيار',
    modDispatchPollDurationLabel: 'المدة',
    modDispatchPollMultiLabel: 'السماح باختيارات متعددة',
    modDispatchHistoryHeading: 'سجل رسائل البوت المرسلة',
    modDispatchHistoryEmpty: 'لم يتم إرسال رسائل عبر البوت من اللوحة بعد.',
    modDispatchEditBtn: 'تعديل',
    modDispatchSaveEditBtn: 'حفظ التعديل',
    modDispatchPinBtn: 'تثبيت',
    modDispatchUnpinBtn: 'إلغاء التثبيت',
    modDispatchDeleteBtn: 'حذف',
    modDmGroupLabel: 'رسالة خاصة من البوت (DM)',
    modDmPlaceholder: 'أرسل رسالة رسمية خاصة من البوت لهذا العضو…',
    modDmWrapEmbedLabel: 'إرسال داخل إطار إيمبد رسمي',
    modDmSendBtn: 'إرسال خاص',
    modChannelInspectorHeading: 'مراقب القنوات والمسح الجماعي',
    modChannelInspectorSubheading:
      'تصفح الرسائل الأخيرة، قفل القنوات، تعديل وصف القناة، أو حذف الرسائل دفعة واحدة.',
    modChannelLoadMsgsBtn: 'جلب الرسائل',
    modChannelLockBtn: 'قفل القناة',
    modChannelUnlockBtn: 'فتح القناة',
    modChannelLockedStatus: 'مقفلة',
    modChannelTopicPlaceholder: 'تعديل وصف القناة…',
    modChannelSaveTopicBtn: 'حفظ الوصف',
    modChannelPurgeCountPlaceholder: 'العدد',
    modChannelPurgeBtn: 'مسح جماعي',
    modInviteGenHeading: 'منشئ روابط الدعوة الفورية',
    modInviteGenBtn: 'إنشاء رابط دعوة',
    modInviteMaxUsesLabel: 'أقصى استخدام',
    modInviteMaxAgeLabel: 'ينتهي بعد',
    modRoomDisconnectAll: 'إخراج الكل',
    modAuditFilterBot: 'البوت والقنوات',
    modBotIdentityHeading: 'هوية البوت في السيرفر',
    modBotNickPlaceholder: 'الاسم المستعار للبوت…',
    modBotNickSaveBtn: 'تحديث الاسم',
    modDispatchBroadcastToggle: 'بث لعدة قنوات معاً',
    modDispatchBroadcastCount: (count) => `تم تحديد ${count} قنوات`,
    modDispatchReactionsLabel: 'إضافة تفاعلات تلقائية (إيموجي)',
    modDispatchCustomReactionPlaceholder: 'إيموجي مخصص…',
    modDispatchAddReactionBtn: 'تفاعل',
    modDispatchScheduleToggle: 'جدولة أو تكرار تلقائي',
    modDispatchScheduleWhenLabel: 'موعد الإرسال',
    modDispatchScheduleRepeatLabel: 'التكرار',
    modDispatchScheduleSubmitBtn: 'جدولة الإرسال',
    modDispatchScheduledHeading: 'قائمة الرسائل المجدولة والمتكررة',
    modDispatchScheduledEmpty: 'لا توجد رسائل مجدولة حالياً.',
    modDispatchRunNowBtn: 'إرسال الآن',
    modDispatchRecurrenceOnce: 'مرة واحدة',
    modDispatchRecurrence6h: 'كل 6 ساعات',
    modDispatchRecurrence12h: 'كل 12 ساعة',
    modDispatchRecurrence24h: 'يومياً (24 ساعة)',
    modDispatchRecurrence7d: 'أسبوعياً',
    modDispatchStartThreadBtn: 'ثريد',
    modDispatchThreadPlaceholder: 'عنوان الثريد النقاشي…',
    modDispatchCreateThreadBtn: 'فتح ثريد',
    modDispatchLoadToComposerBtn: 'تعديل بالمحرر',
    modDispatchUpdateLiveBtn: 'تحديث الرسالة المنشورة',
    modWelcomeHeading: 'الترحيب التلقائي والرتبة المبدئية',
    modWelcomeSubheading:
      'يرسل البوت إيمبد ترحيبي تلقائياً للأعضاء الجدد مع منح رتبة افتراضية. يدعم {user} و {server}.',
    modWelcomeEnableLabel: 'تفعيل الترحيب التلقائي عند انضمام الأعضاء',
    modWelcomeChannelLabel: 'قناة الترحيب',
    modWelcomeAutoRoleLabel: 'رتبة تلقائية عند الانضمام',
    modWelcomeNoAutoRole: 'بدون رتبة (ترحيب فقط)',
    modWelcomeTitlePlaceholder: 'عنوان رسالة الترحيب…',
    modWelcomeMessagePlaceholder: 'مرحباً {user} في **{server}**…',
    modWelcomeSaveBtn: 'حفظ الإعدادات',
    modWelcomeTestBtn: 'إرسال ترحيب تجريبي',
    modCreateChannelHeading: 'إنشاء قناة ديسكورد جديدة',
    modCreateChannelNamePlaceholder: 'اسم-القناة-الجديدة',
    modCreateChannelTextType: 'قناة نصية',
    modCreateChannelVoiceType: 'روم صوتي',
    modCreateChannelBtn: 'إنشاء القناة',
    modChannelDeleteBtn: 'حذف',
    modRoleStudioHeading: 'استوديو إدارة الرتب',
    modRoleStudioSubheading: 'أنشئ رتباً جديدة أو عدّل الأسماء والألوان أو احذف الرتب غير المستخدمة.',
    modRoleCreateNamePlaceholder: 'اسم الرتبة الجديدة…',
    modRoleHoistLabel: 'عرض منفصل في القائمة',
    modRoleMentionableLabel: 'قابل للمنشن',
    modRoleCreateBtn: 'إنشاء الرتبة',
    modRoleSaveBtn: 'حفظ',
    modRoleDeleteBtn: 'حذف',
    modEventsHeading: 'فعاليات السيرفر المجدولة',
    modEventsSubheading: 'أنشئ فعاليات ديسكورد رسمية داخل الرومات الصوتية أو خارجها.',
    modEventNamePlaceholder: 'عنوان الفعالية…',
    modEventDescPlaceholder: 'وصف مختصر للفعالية…',
    modEventStartLabel: 'وقت وتاريخ البدء',
    modEventVoiceType: 'فعالية روم صوتي',
    modEventExternalType: 'فعالية خارجية',
    modEventLocationPlaceholder: 'المكان أو الرابط…',
    modEventCreateBtn: 'جدولة الفعالية',
    modEventEmpty: 'لا توجد فعاليات سيرفر قادمة حالياً.',
    modInvitesActiveHeading: 'روابط الدعوة النشطة حالياً',
    modInvitesEmpty: 'لا توجد روابط دعوة نشطة.',
    modInviteRevokeBtn: 'إلغاء الرابط',
    modAuditSourcePanel: 'سجل اللوحة',
    modAuditSourceDiscord: 'سجل سيرفر ديسكورد',
    modAuditDiscordLoadBtn: 'تحديث سجل السيرفر',
    modBatchRoleLabel: 'تحديث رتبة جماعي',
    modBatchRoleAddBtn: 'منح الرتبة',
    modBatchRoleRemoveBtn: 'سحب الرتبة',
    modCopyMentionBtn: 'نسخ المنشن',
    deskInstrumentChronometerName: 'ساعة التوقيت الكلاسيكية',
    deskInstrumentChronometerDesc: 'مؤقت ميكانيكي بعقرب ثوانٍ وصوت تكتكة توازن واقعي.',
    deskChronometerLabel: 'ساعة التوقيت الأرشيفية',
    deskChronometerHint: 'اضغط التاج للبدء أو الإيقاف · الزر الجانبي للتصفير · اسحبها فوق المكتب',
    deskChronometerStartLabel: 'تشغيل',
    deskChronometerPauseLabel: 'إيقاف',
    deskChronometerResetLabel: 'تصفير',
    ambientSoundHeading: 'أجواء المكتب الهادئة',
    ambientSoundSubheading: 'صوت محيطي اختياري مستمر (متوقف افتراضياً).',
    ambientSoundOff: 'متوقف',
    ambientSoundVinyl: 'خشخشة فينيل',
    ambientSoundRain: 'مطر ليلي',
    commandPaletteBtnLabel: 'بحث سريع · ⌘K',
    commandPaletteTitle: 'لوحة الأوامر والبحث السريع',
    commandPalettePlaceholder: 'ابحث عن عضو أو رتبة أو انتقل بين الأقسام والإعدادات…',
    commandPaletteActionsHeading: 'الأوامر والأقسام',
    commandPaletteMembersHeading: 'نتائج الأعضاء',
    commandPaletteEmpty: 'لا توجد نتائج أو أوامر مطابقة.',
    commandPaletteHint: 'استخدم الأسهم ↑↓ و Enter للتنفيذ · Esc للإغلاق',
    publicEventsHeading: 'الفعاليات القادمة',
    publicEventsLiveNow: 'مباشر الآن',
    publicEventsInHours: (hours, mins) => (hours >= 24 ? `بعد ${Math.floor(hours / 24)} ي` : `بعد ${hours} س و ${mins} د`),
    publicEventsInMins: (mins) => (mins <= 1 ? 'يبدأ الآن' : `بعد ${mins} د`),
    publicEventsInterested: (count) => `${count} مهتم`,
    liveVoiceBannerLabel: (count) => `${count} في الرومات الصوتية`,
    liveVoiceViewMembersBtn: 'عرض المتصلين',
    modResponderHeading: 'الرد التلقائي وأوامر البوت (!Commands)',
    modResponderSubheading:
      'يرد البوت تلقائياً على الكلمات المفتاحية أو الأوامر مثل !rules داخل ديسكورد. يدعم {user} و {name} و {channel} و {server}.',
    modResponderTriggerPlaceholder: 'الأمر أو الكلمة المفتاحية (مثال: !rules)…',
    modResponderReplyPlaceholder: 'نص الرد التلقائي الذي يرسله البوت…',
    modResponderModeStarts: 'يبدأ بـ',
    modResponderModeExact: 'تطابق تام',
    modResponderModeContains: 'يحتوي على',
    modResponderAllChannels: 'جميع القنوات النصية الرئيسية',
    modResponderEmbedToggle: 'إرسال الرد داخل إيمبد منسّق',
    modResponderEmbedTitlePlaceholder: 'عنوان الإيمبد (اختياري)…',
    modResponderReactionPlaceholder: 'إيموجي تفاعل (مثال: ✅)…',
    modResponderCooldownLabel: 'فترة الانتظار (ثانية)',
    modResponderAddBtn: 'إضافة قاعدة رد',
    modResponderScanNowBtn: 'فحص القنوات الآن',
    modResponderEmpty: 'لم يتم إضافة قواعد رد تلقائي للبوت بعد.',
    modResponderHitsLabel: (count) => `${count} استجابة`,
    modAuditFilterResponder: 'الرد التلقائي',
    deskInstrumentDieName: 'نرد العاج والنحاس',
    deskInstrumentDieDesc: 'نرد سداسي ثقيل يرمي بحركة قوسية وصوت ارتطام على الخشب.',
    deskDieLabel: 'نرد النقابة الثقيل',
    deskDieHint: 'اضغط للرمي · اسحب أو اقذف على المكتب · نقرتان أو R للإرجاع',
    deskDieResult: (value, numeral) => `النتيجة ${numeral} (${value})`,
    deskInstrumentStampName: 'ختم الشمع النحاسي',
    deskInstrumentStampDesc: 'ختم خشبي بنحاس يطبع أختام شمعية مؤقتة تذوب على سطح المكتب.',
    deskStampLabel: 'ختم الشمع الرسمي',
    deskStampHint: 'اضغط لطباعة ختم على المكتب · الزر الجانبي يغيّر لون الشمع · اسحب بحرية',
    deskStampCycleInkLabel: 'تغيير لون الشمع',
    deskStampSealWords: ['مُعتمد', 'مُوثّق', 'رسمي'],
    ambientSoundHearth: 'مدفأة دافئة',
    soundTestFoleyBtn: 'اختبار الصوت',
    modReactionRolesHeading: 'أدوار التفاعل التلقائية (Reaction Roles)',
    modReactionRolesSubheading:
      'انشر لوحة تفاعلية تحتوي حتى 6 إيموجيات تمنح الأعضاء رتبهم في ديسكورد تلقائياً عند التفاعل.',
    modReactionRoleTitlePlaceholder: 'عنوان اللوحة (مثال: اختر رتبك)…',
    modReactionRoleDescPlaceholder: 'وصف اختياري يظهر أعلى قائمة الرتب…',
    modReactionRoleEmojiPlaceholder: 'إيموجي',
    modReactionRoleLabelPlaceholder: 'وصف الرتبة…',
    modReactionRoleAddRowBtn: 'إضافة خيار رتبة',
    modReactionRoleSyncRemovalsLabel: 'سحب الرتبة أيضاً عند إزالة التفاعل',
    modReactionRolePublishBtn: 'نشر لوحة التفاعل',
    modReactionRoleSyncNowBtn: 'مزامنة الرتب الآن',
    modReactionRoleEmpty: 'لم يتم نشر لوحات رتب تفاعلية بعد.',
    modReactionRoleGrantedLabel: (count) => `${count} منحة`,
    modStickyHeading: 'الرسالة المثبتة المتجددة (Sticky)',
    modStickySubheading:
      'يحافظ البوت على إعلان دائم في أسفل القناة ويعيد نشره تلقائياً عند تراكم الرسائل الجديدة.',
    modStickyTitlePlaceholder: 'عنوان التنبيه المثبت…',
    modStickyContentPlaceholder: 'نص التنبيه الذي يبقى في أسفل القناة…',
    modStickyBetweenLabel: 'إعادة النشر بعد',
    modStickyPublishBtn: 'تثبيت الإعلان',
    modStickyRefreshNowBtn: 'فحص وتحديث',
    modStickyEmpty: 'لا توجد إعلانات متجددة مفعّلة في القنوات.',
    modStickyRepostsLabel: (count) => `${count} تجديد`,
    modTempRoleHeading: 'رتبة مؤقتة بمؤقت سحب تلقائي',
    modTempRoleRolePlaceholder: 'اختر الرتبة…',
    modTempRoleAssignBtn: 'منح مؤقت',
    modTempRoleRevokeBtn: 'سحب مبكر',
    modTempRoleExpiresPrefix: 'تنتهي',
    modTempRoleEmpty: 'لا توجد رتب مؤقتة نشطة حالياً.',
    modRaidLockdownHeading: 'إغلاق الطوارئ الشامل (Raid Lockdown)',
    modRaidLockdownSubheading:
      'قفل أو إعادة فتح صلاحية الإرسال للجميع (@everyone) في كافة القنوات النصية بضغطة واحدة.',
    modRaidLockdownStatusLabel: (locked, total) => `${locked} / ${total} قناة مغلقة`,
    modRaidLockAllBtn: 'قفل جميع القنوات',
    modRaidLockConfirmBtn: 'تأكيد إغلاق الطوارئ',
    modRaidUnlockAllBtn: 'فتح جميع القنوات',
    modGovernanceHeading: 'حوكمة وأمان السيرفر',
    modGovernanceSubheading:
      'تعديل اسم السيرفر ومستوى التحقق وإشعارات الأعضاء وفلتر المحتوى الصريح مباشرة في ديسكورد.',
    modGovernanceNameLabel: 'اسم السيرفر',
    modGovernanceVerifyLabel: 'مستوى التحقق',
    modGovernanceVerifyLevels: ['بدون', 'منخفض (بريد)', 'متوسط (5 دقائق)', 'مرتفع (10 دقائق)', 'أعلى مستوى (هاتف)'],
    modGovernanceNotifyLabel: 'الإشعارات الافتراضية',
    modGovernanceNotifyAll: 'كل الرسائل',
    modGovernanceNotifyMentions: 'المنشن فقط (@Mentions)',
    modGovernanceFilterLabel: 'فلتر المحتوى الصريح',
    modGovernanceFilterLevels: ['معطّل', 'أعضاء بلا رتب', 'جميع الأعضاء'],
    modGovernanceSaveBtn: 'حفظ إعدادات السيرفر',
    modAutoModHeading: 'درع الحماية التلقائي (AutoMod)',
    modAutoModSubheading:
      'إنشاء أو إيقاف أو حذف قواعد ديسكورد التلقائية لمنع الكلمات المحظورة أو سبام المنشن مع تنبيه أو تايم أوت تلقائي.',
    modAutoModModeKeyword: 'قائمة كلمات محظورة',
    modAutoModModeMentionSpam: 'حماية سبام المنشن',
    modAutoModNamePlaceholder: 'اسم القاعدة (مثال: منع الروابط المشبوهة)…',
    modAutoModKeywordsPlaceholder: 'الكلمات أو العبارات المحظورة مفصولة بفاصلة أو سطر جديد…',
    modAutoModMentionLimitLabel: 'حد المنشن بالرسالة',
    modAutoModTimeoutLabel: 'عقوبة التايم أوت',
    modAutoModTimeoutNone: 'منع الرسالة فقط',
    modAutoModAlertChannelNone: 'بدون قناة تنبيهات',
    modAutoModCreateBtn: 'تفعيل قاعدة الحماية',
    modAutoModPauseBtn: 'إيقاف مؤقت',
    modAutoModEnableBtn: 'تفعيل',
    modAutoModEmpty: 'لا توجد قواعد AutoMod مضافة في السيرفر.',
    modEmojiHeading: 'استوديو إيموجيات السيرفر',
    modEmojiSubheading:
      'استعراض إيموجيات السيرفر المخصصة أو رفع إيموجي جديد عبر رابط صورة HTTPS عام (PNG/JPG/GIF/WebP حتى 256 KB).',
    modEmojiNamePlaceholder: 'اسم_الإيموجي',
    modEmojiUrlPlaceholder: 'https://… رابط الصورة العام',
    modEmojiUploadBtn: 'رفع الإيموجي',
    modEmojiEmpty: 'لا توجد إيموجيات مخصصة في السيرفر.',
    modWebhookHeading: 'استوديو الويب هوك (Webhooks)',
    modWebhookSubheading:
      'إنشاء ويب هوك للقنوات وإرسال رسالة اختبار عبر الخادم دون كشف مفاتيح السرية في المتصفح.',
    modWebhookNamePlaceholder: 'اسم الويب هوك…',
    modWebhookCreateBtn: 'إنشاء Webhook',
    modWebhookTestPlaceholder: 'رسالة اختبار الإرسال…',
    modWebhookTestBtn: 'إرسال اختبار',
    modWebhookEmpty: 'لا توجد روابط Webhook نشطة في القنوات.',
    modPruneHeading: 'تصفية الأعضاء الخاملين (Prune)',
    modPruneSubheading:
      'معاينة عدد الأعضاء الخاملين الذين لا يحملون رتباً قبل تنفيذ التصفية النهائية من ديسكورد.',
    modPruneDaysLabel: (days) => `${days} يوم`,
    modPruneCheckBtn: 'فحص العدد أولاً',
    modPrunePreviewResult: (count, days) => `${count} عضو خامل (${days}+ يوم بلا رتب)`,
    modPruneExecuteBtn: 'تصفية الخاملين',
    modPruneConfirmBtn: (count) =>
      count !== null ? `تأكيد طرد (${count}) عضو` : 'تأكيد تنفيذ التصفية',
    claimMeBtnLabel: 'هذا أنا',
    claimedYouLabel: 'أنت',
    myPassBtnLabel: 'بطاقتي',
    unclaimMeLabel: 'إلغاء تحديدي',
    honorProgressHeading: 'تقدّم الأوسمة والشارات',
    honorUnlockedLabel: 'مفتوح',
    honorLockedCouncilHint: 'تُمنح لرتب القيادة العليا (الرتب ١–٢)',
    honorLockedLiveVoiceHint: 'ادخل أي روم صوتي لتفعيلها',
    honorTenureRule: (days, target) => `الأقدمية ${days} / ${target} يوم`,
    honorVoiceRule: (mins, target) => `الفويس ${mins} / ${target} دقيقة`,
    honorMsgsRule: (msgs, target) => `الرسائل ${msgs.toLocaleString()} / ${target.toLocaleString()}`,
    chronicleHonorsHeading: 'دليل أوسمة وشرف العائلة',
    chronicleHonorsSubheading: 'أوسمة تمنح تلقائياً بحسب مدة العضوية وساعات الفويس والرسائل النشطة.',
    honorDescHighCouncil: 'تُمنح لأعلى رتبتين في سلم القيادة بالعائلة.',
    honorDescVeteran: 'إتمام ١٨٠ يوماً فأكثر منذ الانضمام لسيرفر ديسكورد.',
    honorDescVoiceSentinel: 'قضاء ٦٠٠ دقيقة (١٠ ساعات) فأكثر داخل الرومات الصوتية.',
    honorDescGrandOrator: 'إرسال ٥٠٠ رسالة مسجلة فأكثر في القنوات النصية.',
    honorDescLiveVoice: 'متصل حالياً داخل أحد الرومات الصوتية مباشرة.',
    honorHoldersLabel: 'أبرز الحاملين',
    squadsBtnLabel: 'توزيع فرق',
    squadsModalTitle: 'منظّم الفرق واللوبي العشوائي',
    squadsModalSubheading: 'وزّع الأعضاء المتصلين أو المختارين إلى فرق متوازنة أو اسحب ترتيب أدوار اللعب.',
    squadsPoolLabel: 'قائمة الأعضاء',
    squadsPoolVoice: 'في الفويس',
    squadsPoolOnline: 'المتصلون',
    squadsPoolPinned: 'المثبّتون',
    squadsPoolFiltered: 'القائمة الحالية',
    squadsModeTeams: 'تقسيم فرق',
    squadsModeOrder: 'ترتيب الأدوار',
    squadsTeamsCountLabel: 'عدد الفرق',
    squadsBalanceSkillLabel: 'موازنة حسب النشاط',
    squadsShuffleBtn: 'سحب وتوزيع',
    squadsCopyDiscordBtn: 'نسخ منشن الديسكورد',
    squadsTeamTitle: (num) => `الفريق ${String(num).padStart(2, '0')}`,
    squadsCaptainLabel: 'القائد',
    squadsPoolEmpty: 'اختر عضوين على الأقل لتشكيل الفرق أو ترتيب الأدوار.',
    squadsSelectAllBtn: 'الكل',
    squadsClearPoolBtn: 'مسح',
    squadsSelectedCount: (selected, total) => `تم اختيار ${selected} من ${total}`,
    triviaBtnLabel: 'تحدّي الأعضاء',
    triviaModalTitle: 'خمّن من هو العضو؟',
    triviaModalSubheading: 'استنتج هوية العضو من الرتبة وسنة الانضمام ومدة العضوية وتلميحات التفاعل.',
    triviaScoreLabel: 'النقاط',
    triviaStreakLabel: 'التتابع',
    triviaBestLabel: 'أفضل تتابع',
    triviaRevealAvatarBtn: 'كشف الصورة',
    triviaCorrectFeedback: 'إجابة صحيحة!',
    triviaWrongFeedback: (name) => `العضو الصحيح: ${name}`,
    triviaNextBtn: 'السؤال التالي',
    triviaClueRank: 'الرتبة الرئيسية',
    triviaClueJoined: 'تاريخ الانضمام',
    triviaClueHonors: 'الأوسمة',
    triviaClueActivity: 'سجل النشاط',
    triviaNoBioHint: 'لا توجد نبذة مسجلة',
    deskInstrumentFocusTimerName: 'مؤقت التركيز (Pomodoro)',
    deskInstrumentFocusTimerDesc: 'مؤقت عد تنازلي قابل للسحب (٢٥ / ١٠ / ٥ د) يرن عند الانتهاء.',
    deskFocusTimerLabel: 'مؤقت التركيز الأرشيفي',
    deskFocusTimerHint: 'اختر ٢٥ / ١٠ / ٥ دقائق واضغط تشغيل أو اسحب المؤقت',
    deskFocusDoneBadge: 'انتهى الوقت',
    deskInstrumentScratchpadName: 'مفكرة المكتب السريعة',
    deskInstrumentScratchpadDesc: 'مفكرة قابلة للطيّ والسحب تحفظ الملاحظات وأرقام اللوبي محلياً.',
    deskScratchpadLabel: 'المفكرة السريعة',
    deskScratchpadPlaceholder: 'دوّن أكواد اللوبي أو نقاط اللعب أو تذكيراتك…',
    deskScratchpadClearLabel: 'مسح',
    tabCommunityHall: 'الديوان',
    hallHeading: 'ديوان العائلة',
    hallSubheading: 'رومات الفويس المباشرة، تصويت العائلة، دفتر الإهداءات، والتحيات التقديرية للأعضاء.',
    hallGateBadge: 'قاعة خاصة بأعضاء السيرفر',
    hallGateLoginTitle: 'سجّل الدخول بديسكورد لدخول الديوان',
    hallGateLoginDesc:
      'دخول الديوان مقتصر على الأعضاء الموثّقين بحساب ديسكورد والمتواجدين داخل سيرفر Mafia Family.',
    hallGateNotMemberTitle: 'يلزم التواجد داخل سيرفر ديسكورد',
    hallGateNotMemberDesc: (username) =>
      `تم تسجيل دخولك بحساب ${username}، لكن هذا الحساب غير منضم حالياً لسيرفر Mafia Family. انضم إلى السيرفر ثم أعد التحقق لفتح الديوان.`,
    hallGateJoinServerBtn: 'انضم لسيرفر Mafia Family',
    hallGateRecheckBtn: 'إعادة التحقق من العضوية',
    hallGateRecheckingBtn: 'جارٍ فحص السيرفر…',
    hallGateStillNotInServer:
      'لم يُرصد الحساب داخل السيرفر بعد. انضم عبر رابط الدعوة أولاً ثم اضغط إعادة التحقق.',
    hallGatePasskeyNote:
      'رمز المالك يفتح لوحة الإشراف فقط، أما دخول الديوان فيتطلب ربط حساب ديسكورد للتحقق من وجودك بالسيرفر.',
    hallGatePerks: [
      'متابعة رومات الفويس المباشرة وحالة التواجد',
      'تصويت العائلة، صندوق المقترحات ولوحة الحضور',
      'دفتر الإهداءات ومختبر الشيفرة الأرشيفية العربية',
    ],
    hallVerifiedMemberBadge: 'عضو موثّق في السيرفر',
    hallGateLockedHint: 'مغلق · لأعضاء السيرفر بديسكورد فقط',
    hallVoiceChambersHeading: 'رومات الصوت المباشرة',
    hallVoiceChambersQuiet: 'جميع الرومات الصوتية هادئة الآن',
    hallVoiceChambersQuietHint: 'عند دخول أي عضو لروم صوتي على ديسكورد يظهر الروم هنا مباشرة.',
    hallVoiceActiveSpeakers: (count) => `${count} ${count === 1 ? 'متواجد الآن' : 'متواجدون الآن'}`,
    hallBallotHeading: 'تصويت العائلة',
    hallBallotSubheading: 'شارك برأيك في فعاليات العائلة وقرارات السيرفر المفتوحة.',
    hallBallotVotesCount: (count) => `${count} ${count === 1 ? 'صوت' : 'أصوات'}`,
    hallBallotVotedLabel: 'تم تسجيل صوتك',
    hallBallotClosedLabel: 'مغلق',
    hallBallotCreateBtn: 'استفتاء جديد',
    hallBallotQuestionPlaceholder: 'سؤال التصويت…',
    hallBallotOptionsPlaceholder: 'اكتب الخيارات مفصولة بسطر جديد أو فاصلة…',
    hallBallotPublishBtn: 'فتح التصويت',
    hallBallotToggleClose: 'إغلاق التصويت',
    hallBallotReopen: 'إعادة فتح',
    hallBallotDelete: 'حذف',
    hallGuestbookHeading: 'دفتر الزوار والإهداءات',
    hallGuestbookSubheading: 'اترك كلمة للعائلة أو اكتب إهداءً خاصاً لأحد الأعضاء المسجلين.',
    hallGuestbookAuthorPlaceholder: 'اسمك أو @معرّفك…',
    hallGuestbookTargetAll: 'إلى العائلة كافة',
    hallGuestbookMessagePlaceholder: 'اكتب تحية أو رسالة أرشيفية في الدفتر…',
    hallGuestbookPostBtn: 'تدوين الرسالة',
    hallGuestbookEmpty: 'لا توجد تدوينات في الدفتر بعد. كن أول من يوقّع.',
    hallGuestbookPinned: 'مثبّت',
    hallGuestbookPinBtn: 'تثبيت',
    hallGuestbookUnpinBtn: 'إلغاء التثبيت',
    hallGuestbookDeleteBtn: 'حذف',
    hallRankAtlasHeading: 'أطلس الرتب والتسلسل',
    hallRankAtlasSubheading: 'اضغط على أي رتبة للانتقال مباشرة إلى أعضائها داخل القائمة.',
    hallCipherHeading: 'مختبر الشيفرة الأرشيفية العربية',
    hallCipherSubheading: 'شفّر أو فك تشفير الرسائل السرية بالعربية والإنجليزية عبر إزاحة قيصر أو مرآة أتباش أو حساب الجُمَّل.',
    hallCipherModeCaesar: 'إزاحة قيصر',
    hallCipherModeAtbash: 'مرآة أتباش',
    hallCipherModeAbjad: 'حساب الجُمَّل',
    hallCipherEncodeLabel: 'تشفير',
    hallCipherDecodeLabel: 'فك التشفير',
    hallCipherShiftLabel: 'الإزاحة',
    hallCipherInputPlaceholder: 'اكتب نصاً عربياً أو إنجليزياً لتشفيره أو فكّه…',
    hallCipherSwapBtn: 'تبديل للنص',
    hallCipherCopySealed: 'نسخ النص المشفّر',
    hallCipherAbjadTotalLabel: (total) => `قيمة الجُمَّل: ${total.toLocaleString()}`,
    hallSaluteBtnLabel: 'تقدير',
    hallSalutedLabel: 'تم التقدير',
    hallSalutesCount: (count) => `${count} تقدير`,
    hallCopyProfileLink: 'نسخ الرابط',
    hallTopSalutedHeading: 'الأكثر تقديراً في العائلة',
    hallSuggestionsHeading: 'صندوق الأفكار والمقترحات',
    hallSuggestionsSubheading: 'اقترح فعاليات أو تطويرات للديسكورد أو الموقع وصوّت للأفكار التي تناسبك.',
    hallSuggestionCatAll: 'الكل',
    hallSuggestionCatEvent: 'الفعاليات',
    hallSuggestionCatDiscord: 'الديسكورد',
    hallSuggestionCatWebsite: 'الموقع',
    hallSuggestionCatGeneral: 'عام',
    hallSuggestionStatusOpen: 'مفتوح',
    hallSuggestionStatusPlanned: 'قيد التخطيط',
    hallSuggestionStatusDone: 'تم التنفيذ',
    hallSuggestionAuthorPlaceholder: 'اسمك…',
    hallSuggestionTitlePlaceholder: 'اكتب فكرتك أو اقتراحك باختصار…',
    hallSuggestionSubmitBtn: 'إرسال الفكرة',
    hallSuggestionEmpty: 'لا توجد مقترحات في هذا القسم بعد. شارك أول فكرة بالأعلى.',
    hallSuggestionCycleStatusBtn: 'تغيير الحالة',
    hallAnniversariesHeading: 'ذكرى انضمام الأعضاء القادمة',
    hallAnniversariesEmpty: 'لا توجد مناسبات ذكرى انضمام خلال الـ ٤٥ يوماً القادمة.',
    hallAnniversaryBadge: (years, daysUntil) =>
      daysUntil === 0 ? `اليوم · ${years} س` : `بعد ${daysUntil} ي · ${years} س`,
    arcadeBtnLabel: 'ألعاب الديوان',
    arcadeModalTitle: 'ألعاب ديوان العائلة',
    arcadeModalSubheading: 'ثلاث ألعاب كلاسيكية مدمجة تستخدم ملفات وإحصائيات أعضاء العائلة الحقيقية.',
    arcadeTabTtt: 'إكس أو التكتيكية',
    arcadeTabMemory: 'تطابق الوجوه',
    arcadeTabHighLow: 'أعلى أم أقل',
    arcadeModeVsBot: 'ضد البوت',
    arcadeModeTwoPlayer: 'لاعبان',
    arcadeResetBtn: 'جولة جديدة',
    arcadeTurnLabel: (mark) => `الدور: ${mark}`,
    arcadeWinnerLabel: (mark) => `فوز ${mark}`,
    arcadeDrawLabel: 'تعادل في الطاولة',
    arcadeMemoryMovesLabel: 'الحركات',
    arcadeMemoryPairsLabel: 'الأزواج',
    arcadeMemoryCleared: 'اكتمل التطابق!',
    arcadeHighLowMessagesPrompt: 'من صاحب الرسائل الأكثر في سجل السيرفر؟',
    arcadeHighLowVoicePrompt: 'من أمضى ساعات أكثر في الرومات الصوتية؟',
    arcadeHighLowTenurePrompt: 'من انضم إلى العائلة أولاً (الأقدم)؟',
    arcadeHighLowCorrect: 'إجابة دقيقة!',
    arcadeHighLowWrong: 'أخطأت التقدير هذه المرة.',
    arcadeHighLowNextBtn: 'المواجهة التالية',
    deskInstrumentChessClockName: 'ساعة الشطرنج المزدوجة',
    deskInstrumentChessClockDesc: 'ساعة مباراة مزدوجة قابلة للسحب مع تبديل الدور بالنقر وخيارات ٣ / ٥ / ١٠ دقائق.',
    deskChessClockTitle: 'ساعة اللعب',
    deskChessClockSideA: 'أبيض',
    deskChessClockSideB: 'أسود',
    deskChessClockFlagged: 'انتهى الوقت',
    deskInstrumentMorseKeyName: 'مفتاح مورس التلغرافي',
    deskInstrumentMorseKeyDesc: 'مفتاح تلغراف نحاسي يصدر إشارات مورس ويفك ترجمتها إلى حروف مباشرة.',
    deskMorseKeyTitle: 'تلغراف مورس',
    deskMorseHoldHint: 'نقر قصير نقطة · ضغط مطوّل شرطة',
    deskMorseClearBtn: 'مسح',
    deskMorseSpaceBtn: 'مسافة',
    deskMorseSosBtn: 'SOS',
    hallCheckInHeading: 'لوحة الحضور والتواجد المباشر',
    hallCheckInSubheading: 'أعلن حالتك للعب أو الفويس أو سهرة المافيا أو الدراسة (تُمسح تلقائياً بعد ٦ ساعات).',
    hallCheckInNamePlaceholder: 'اسمك أو @معرّفك…',
    hallCheckInNotePlaceholder: 'ملاحظة اختيارية (اسم اللعبة أو اللوبي)…',
    hallCheckInSubmitBtn: 'تسجيل الحضور',
    hallCheckInEmpty: 'لا يوجد تسجيلات حضور نشطة الآن. سجّل حضورك بالأعلى لدعوة العائلة.',
    hallCheckInMoodLfg: 'جاهز للعب',
    hallCheckInMoodVoice: 'متاح للفويس',
    hallCheckInMoodMafia: 'جاهز لمافيا نايت',
    hallCheckInMoodStudying: 'تركيز / دراسة',
    hallCheckInMoodChill: 'متواجد للدردشة',
    hallAlmanacHeading: 'تقويم وسجلات العائلة',
    hallAlmanacSubheading: 'توزيع الأقدمية الحقيقي والأرقام القياسية المسجلة من بيانات السيرفر المزامنة.',
    hallAlmanacOldestVeteran: 'أقدم عضو مؤسس',
    hallAlmanacVoiceLeader: 'صاحب رقم الفويس',
    hallAlmanacMessageLeader: 'الأكثر تفاعلاً بالرسائل',
    hallAlmanacCommendedLeader: 'الأكثر تقديراً',
    hallAlmanacTierFounders: 'مخضرمون (+سنة)',
    hallAlmanacTierVeterans: 'متوسطو المدة (٣–١٢ شهر)',
    hallAlmanacTierInitiates: 'الجدد (<٣ أشهر)',
    arcadeTabBracket: 'بطولة إقصائية',
    arcadeBracketTitle: 'شجرة بطولة من ٨ لاعبين',
    arcadeBracketQuarterfinals: 'ربع النهائي',
    arcadeBracketSemifinals: 'نصف النهائي',
    arcadeBracketFinals: 'النهائي',
    arcadeBracketChampionLabel: 'بطل البطولة',
    arcadeBracketShuffleBtn: 'إعادة القرعة',
    arcadeBracketCopyDiscordBtn: 'نسخ النتائج للديسكورد',
    mafiaNightBtnLabel: 'لعبة المافيا',
    mafiaNightModalTitle: 'مُدير وتوزيع لعبة المافيا',
    mafiaNightModalSubheading: 'وزّع الأدوار السرية بين الجالسين وأدِر مراحل الليل والنهار ومؤقت النقاش.',
    mafiaNightRosterLabel: 'اللاعبون المشاركون',
    mafiaNightAddGuestPlaceholder: 'إضافة لاعب ضيف…',
    mafiaNightAddGuestBtn: 'إضافة',
    mafiaNightFillVoiceBtn: 'تعبئة من الفويس/المتصلين',
    mafiaNightMafiaCountLabel: 'عدد المافيا',
    mafiaNightDetectiveToggle: 'تضمين المحقق',
    mafiaNightDoctorToggle: 'تضمين الطبيب',
    mafiaNightDealBtn: 'خلط وتوزيع الأدوار السرية',
    mafiaNightPassTitle: 'كشف الدور السري بالمرور',
    mafiaNightPassHint: 'يضغط كل لاعب على بطاقته لمعرفة دوره بمفرده ثم يخفيها قبل تمرير الشاشة.',
    mafiaNightRevealBtn: 'كشف الدور',
    mafiaNightHideNextBtn: 'إخفاء وإقفال',
    mafiaNightStartGameBtn: 'بدء إدارة الطاولة',
    mafiaNightPhaseNight: 'مرحلة الليل',
    mafiaNightPhaseDay: 'مجلس النهار',
    mafiaNightNextPhaseBtn: 'المرحلة التالية',
    mafiaNightNewSessionBtn: 'جولة جديدة',
    mafiaNightAliveBadge: 'حي',
    mafiaNightEliminatedBadge: 'مُقصى',
    mafiaNightToggleAliveBtn: 'تبديل الحالة',
    mafiaNightRoleDon: 'الدون (الزعيم)',
    mafiaNightRoleMafia: 'مافيا',
    mafiaNightRoleDetective: 'المحقق',
    mafiaNightRoleDoctor: 'الطبيب',
    mafiaNightRoleCitizen: 'مواطن',
    deskInstrumentMetronomeName: 'الميترونوم النحاسي',
    deskInstrumentMetronomeDesc: 'رقّاص إيقاع قابل للسحب (٤٠–٢٠٠ نبضة/د) مع زر النقر السريع لضبط الإيقاع.',
    deskMetronomeTitle: 'الميترونوم',
    deskMetronomeTapBtn: 'إيقاع',
    deskInstrumentSoundboardName: 'لوحة المؤثرات الصوتية',
    deskInstrumentSoundboardDesc: 'ستة مفاتيح لمؤثرات الطاولة (المطرقة، الجرس، العملة، النرد، الرنين، الختم) مع أصوات محيطية.',
    deskSoundboardTitle: 'لوحة الصوت',
    deskSoundboardCueGavel: 'مطرقة',
    deskSoundboardCueBell: 'جرس',
    deskSoundboardCueCoin: 'عملة',
    deskSoundboardCueDice: 'نرد',
    deskSoundboardCueDing: 'تنبيه',
    deskSoundboardCueStamp: 'ختم',
    tabGamesMenu: 'الألعاب',
    gamesMenuHeading: 'قائمة الألعاب والترفيه',
    gamesMenuSubheading:
      'جميع ألعاب الطاولة، إدارة سهرة المافيا، تحدي المعرفة، تقسيم الفرق والسحب العشوائي في قائمة واحدة مرتبة.',
    gamesMenuOpenBtn: (name) => `فتح ${name}`,
    gamesMenuDrawDesc:
      'اسحب عضواً عشوائياً من سجل العائلة واستعرض بطاقته وإحصائياته مباشرة.',
    gamesMenuInspectBtn: 'عرض البطاقة',
    gamesMenuNeedMembers: (min) => `يتطلب وجود ${min} أعضاء متزامنين على الأقل.`,
  },
};

export function getCopy(lang: Language): CopyBundle {
  return COPY[lang];
}
