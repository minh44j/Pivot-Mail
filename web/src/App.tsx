/* oxlint-disable react/preserve-manual-memoization -- the React Compiler is not part of this build; the rule only notes that it would skip this large component */
import type { GMessage } from './gmail/mime'
import { useMyPhoto } from './components/PersonPic'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useDeferredValue, startTransition } from 'react'
import type { OsSignaturePerson } from './auth'
import type { CSSProperties } from 'react'
import type { Account, Attachment, Colour, ComposeInit, Density, FolderId, MobileView, Message, PaneLayout, Person, Row, Signature } from './types'
import { ACCOUNTS, INITIAL_MESSAGES, LABELS } from './data/mock'
import { StatusBanner, StatusScreen } from './components/StatusBanner'
import type { Problem } from './problems'
import { BrandLogo } from './components/BrandLogo'
import { desktop } from './desktop'
import { CONNECT_ERRORS, connectPending, connectSettled, disconnectAccount, fetchAccounts, fetchOsSignatures, fetchAuthConfig, fetchSession, saveTitle, signOut } from './auth'
import type { AuthAccount, AuthConfig, AuthUser } from './auth'
import { ConnectDialog } from './components/ConnectDialog'
import { CasePanel } from './components/CasePanel'
import { reportAnswers, reportMailStats, startHeartbeat } from './activity'
import { forgetAnswers } from './replies'
import { CASE_ERRORS, fetchCasesInfo, fetchOsFacts, fetchPicks, openCase, updateCase } from './cases'
import type { OsFacts } from './cases'
import type { CaseRecord, NewCase } from './cases'
import { GmailError, SEND_UNCONFIRMED, SESSION_ENDED, findDraftByMessageId, findSentByMessageId, getAttachmentBytes, getLabel, listMessageIds, getMetadataMany, getProfile, getMessageFull, getThreadFull, listLabels } from './gmail/client'
import type { GLabel } from './gmail/client'
import { toMessage } from './gmail/map'
import { mergeMessages, queryFor, syncQuery } from './gmail/sync'
import { Awaited } from './gmail/awaited'
import { fetchChanges } from './gmail/history'
import type { Changes } from './gmail/history'
import { applyLabelIds } from './gmail/map'
import { alertsOn, fetchAway, offerSend, refreshAlerts, seenSend, turnAlertsOff, withdrawSend } from './away'
import type { AwaySend } from './away'
import { allJobs, canTakeBack, exclusively, putJob, removeJob, retryDelay, clearOutbox, isHeld, takeJob, updateJob } from './outbox'
import { followUps, setFollowUps, undoSeconds } from './sendPrefs'
import { addBlocked, isBlockedSender, isOwnDomain, removeBlocked, setKnownFrom } from './trust'
import { loadIgnored, loadMeta, saveIgnored, saveMeta, setMeta, withMeta } from './localMeta'
import type { MetaMap } from './localMeta'
import type { OutJob } from './outbox'
import { createLabel, createMark, createDraft, deleteDraft, deleteFolder, deleteLabel, paintLabel, renameLabel, findDrafts, getRawMessage, listDrafts, listPeople, modifyMessages, modifyThread, renameFolder, sendRaw, updateDraft } from './gmail/client'
import { buildMime, extractInlineImages, outgoingHtml, parseRecipients, toRaw } from './gmail/compose'
import { inlineImageUri } from './gmail/inline'
import type { OutAttachment } from './gmail/compose'
import { playSound, soundPrefs } from './sounds'
import { filed, filingOf, forThreads, gid, labelsOn, moveRows, moveThread, threadsOf } from './gmail/ops'
import { ensureBytes, mockBytes } from './data/mockfile'
import type { Target } from './gmail/sync'
import type { CompanyId } from './data/companies'
import { AccountDialog } from './components/AccountDialog'
import type { AccountDialogState, NewAccount } from './components/AccountDialog'
import { COMPANIES } from './data/companies'
import { FolderDialog } from './components/FolderDialog'
import type { FolderDialogState } from './components/FolderDialog'
import { platform } from './platform'
import { newestFirst, oldestFirst, midsOfRows, matchesMemo, newSearchMemo, parseQuery, prepareMemo, warmSearchText } from './util'
import { Welcome } from './components/Welcome'
import { fetchWeather } from './weather'
import type { Weather } from './weather'
import { Notices, NoticeSign } from './components/Notices'
import type { BarProps, HistoryItem } from './components/Toolbar'
import type { Notice, NoticeKind } from './components/Notices'
import { sanitizeEmailHtml, splitQuotedText } from './mailhtml'
import type { Translation } from './components/ReadTools'
import { guessLang } from './lang'
import { canTranslate, translateOwn } from './translator'
import { ImmersiveReader, ReadAloudBar, canSpeak, googleTranslateUrl, langName, sentences, speak, targetFor, translateHere } from './components/ReadTools'
import { SIG_HTML, dropDefaultInk, escapeHtml, htmlToPlain, textToHtml } from './richtext'
import { addressToken, bareAddress, contactsFromMail, displayName, hasContactPool, mergeContacts, setContactPool } from './data/contacts'
import { isWhole, usableFile } from './whole'
import { firstLines, forgetHere, keepFirstLines, keepHere, keptHere } from './instant'
import { arabicFontOff } from './arabicFirst'
import { DEFAULT_FONT, DEFAULT_SIZE, isFont, isSize, withFont } from './composeFont'
import { setOwnDomains } from './logo'
import type { Contact } from './data/contacts'
import { WhenDialog } from './components/WhenDialog'
import type { PersonInfo } from './components/SenderCard'
import { ANSWER_WORD, buildReply } from './ics'
import type { Answer, Invite } from './ics'
import { fmtWhen } from './when'
import type { WhenMode } from './when'
import { OriginalDialog } from './components/OriginalDialog'
import { buildMessageDoc } from './printdoc'
import { ConfirmDialog } from './components/ConfirmDialog'
import { Rail, SideHead, Toolbar } from './components/Toolbar'
import { SearchBox } from './components/SearchBox'
import { Tooltips } from './components/Tooltips'
import { composerExit } from './motion'
import { inTurn, keptDraft, newKey, newest, replaced, saving, setKept, settled } from './draftKeep'
import { useWide } from './wide'
import { installed } from './home/installed'
import { DeskArc } from './desk/DeskArc'
import { DeskHome } from './desk/DeskHome'
import { DeskStart } from './desk/DeskStart'
import { PhoneStart, homeKnown, rememberHome } from './phone/PhoneStart'
import { FolderPane } from './components/FolderPane'
import { PhoneMail } from './phone/PhoneMail'
import { afterDelete } from './phone/prefs'
import { turnPage } from './phone/turn'
import { accountColour } from './accountColour'
import type { FolderSel } from './components/FolderPane'
import { MessageList } from './components/MessageList'
import { ReadingPane } from './components/ReadingPane'
import { Composer, clearSlot, markSlot } from './components/Composer'
import { Icon } from './components/Icon'
import { refGeneratorOn } from './features'
import { fixMojibake, fixMojibakeHtml } from './mojibake'
import { reconcileSel } from './selReconcile'
import { fixArabicGarbled, fixArabicGarbledHtml, looksArabicGarbled } from './arabicFix'
import { warmMailView } from './components/MessageBody'
import { ContextMenu } from './components/ContextMenu'
import type { MenuEntry } from './components/ContextMenu'
import { RefGenerator } from './components/RefGenerator'
import { PaneSplitter } from './components/PaneSplitter'
import type { RefAnchor } from './components/RefGenerator'
import { SignIn } from './components/SignIn'
import { PerformancePage } from './components/PerformancePage'
import { SettingsPage } from './components/SettingsPage'
import type { SettingsTopic } from './components/SettingsPage'
import { SettingsContext } from './settings'
import { MAC_SYSTEM_KEYS, combo, isMac } from './shortcuts'
import { watchForUpdates } from './update'
import { rememberCopiedEmail } from './emailClipboard'
import { SMART } from './smart'
import { PALETTE, coloursOf, filterMatches, isColour, isMark, isMarkOf, labelOf, markIndex, markLabel, remark, sameName, splitLabels, tidyName } from './filters'
import type { FilterItem, FilterKey } from './filters'
import { fetchFilters, keepFilters, keptFilters, saveFilters } from './filterSync'
import { FiltersWindow, NewFilter } from './components/FiltersWindow'
import { GMAIL_SCOPE, SEARCH_SCOPES, defaultSearchIn, isNamedScope } from './searchScope'
import type { SearchIn } from './searchScope'
import { inOrder, moveBefore } from './accountOrder'
import { FolderJump } from './components/FolderJump'
import { ShortcutHelp } from './components/ShortcutHelp'
import { BulkPanel } from './components/BulkPanel'
import type { EmptyKind } from './components/EmptyState'
import type { SceneKind } from './components/EmptyScene'
import { foldersMoved, isInside, movedPath, parentOf, setFolderOpen } from './folderTree'
import { firstLook, applyLook, isLook, isShade } from './themes'
import type { Look, Shade } from './themes'

/** Wall-clock milliseconds; used by event handlers only (kept out of render logic). */
/** How often Gmail is asked for changes while the tab is visible (hidden tabs: 60 s). */
const POLL_VISIBLE_MS = 5_000

/** Short, plain reason shown in the sync banner (and logged) so a failure can be told apart from the next one. */
/**
 * Mail that could not be fetched is never announced (Minhaj, 2026-12-31: "even there is an error - it shouldnt show"): it is tried again by
 * itself, and the time beside "Synced" at the foot of the list says how old the list is. For us a line in the server's log, once an hour
 * at most: who, and Google's code; nothing of a mail.
 */
let noted = 0
function noteTrouble(e: unknown): void {
  console.warn('Pivot Mail sync problem', e)
  if (Date.now() - noted < 3_600_000) return
  noted = Date.now()
  // code 0: no answer at all (the line), with the browser's word for it; "unavailable" / "google": our server had no key.
  const code = e instanceof GmailError ? e.status : 0
  const why = e instanceof GmailError ? e.reason || (/^[a-z]+$/.test(e.message) ? e.message : '') : e instanceof Error ? `${e.name} ${e.message}`.slice(0, 60) : ''
  void fetch('/api/activity', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'sendproblem', code, stage: 'sync', attempts: 1, refused: false, why }) }).catch(() => (noted = 0)) // (the line is still down: written the next time)
}

/** The preview's sample mail is always "in step". */
const SAMPLE_SYNC = new Date()
const stamp = (): number => Date.now()
/** After what was just asked for is on the screen (at once in a hidden tab, which draws nothing). */
const afterPaint = (f: () => void): void => {
  if (document.visibilityState === 'hidden') return f()
  requestAnimationFrame(() => window.setTimeout(f, 0))
}

/**
 * After sign-out the page starts again from nothing: every background check, timer and Gmail key of the person who left is gone at
 * once, rather than relying on each to notice (a shared computer must not keep fetching or alerting someone else's mail).
 */
function restartClean(): void {
  window.location.replace('/')
}

/** What a person leaves on this device: the mail copy, an unsent draft, recent searches, personal templates. */
async function forgetPersonalData(): Promise<void> {
  await platform.cache.clearAll()
  await clearOutbox()
  forgetAnswers()
  for (const k of ['pm.draft', 'pm.recent', 'pm.saved', 'pm.templates', 'pm.stats', 'pm.away', 'pm.me', 'pm.photo', 'pm.filters', 'pm.marks.gone', 'pm.folders.open', 'pm.lastsync']) platform.storage.remove(k)
}

const bareId = (s: string): string => s.replace(/[<>\s]/g, '')
const keptAway = (): AwaySend[] => {
  try {
    const v: unknown = JSON.parse(platform.storage.get('pm.away') ?? '[]')
    return Array.isArray(v) ? (v as AwaySend[]).filter((x) => x && typeof x.gmailId === 'string' && typeof x.accountId === 'string') : []
  } catch {
    return []
  }
}

/** A label shows everything filed under it, as Gmail does: also what is archived or sent, but nothing thrown away. */
const inLabel = (m: Message): boolean => m.folder !== 'deleted' && m.folder !== 'junk'
const EMPTY_SET: ReadonlySet<string> = new Set<string>()

function usePersisted<T extends string | boolean>(key: string, initial: T, valid: (v: string) => boolean): [T, (v: T) => void, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    const raw = platform.storage.get(key)
    if (raw === null || !valid(raw)) return initial
    return (typeof initial === 'boolean' ? raw === 'true' : raw) as T
  })
  const set = useCallback(
    (v: T) => {
      setValue(v)
      platform.storage.set(key, String(v))
    },
    [key],
  )
  return [value, set, setValue] // the last one shows it here only: another window has kept it already
}

function useStored<T>(key: string, initial: T, valid: (v: unknown) => v is T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = platform.storage.get(key)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (valid(parsed)) return parsed
      }
    } catch {
      /* fall through to the default */
    }
    return initial
  })
  const set = useCallback(
    (v: T) => {
      setValue(v)
      platform.storage.set(key, JSON.stringify(v))
    },
    [key],
  )
  return [value, set]
}

const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')
const isFolderMap = (v: unknown): v is Record<string, string[]> => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every(isStrings)
const isAccounts = (v: unknown): v is Account[] => Array.isArray(v) && v.every((x) => typeof x === 'object' && x !== null && typeof (x as Account).id === 'string' && typeof (x as Account).email === 'string')
type PaneSizes = { folders?: number; list?: number; height?: number }
const isPanes = (v: unknown): v is PaneSizes => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every((x) => typeof x === 'number' && Number.isFinite(x) && x > 0 && x < 4000)
type SigSet = { list: Signature[]; newId: string; replyId: string }
const isSigStore = (v: unknown): v is Record<string, SigSet> =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  Object.values(v).every((s) => {
    const x = s as SigSet
    return typeof x === 'object' && x !== null && Array.isArray(x.list) && typeof x.newId === 'string' && typeof x.replyId === 'string' && x.list.every((g) => typeof g?.id === 'string' && typeof g.name === 'string' && typeof g.body === 'string')
  })
const isOsSigs = (v: unknown): v is Record<string, OsSignaturePerson[]> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every((x) => Array.isArray(x) && x.every((p) => p && typeof p === 'object' && Array.isArray((p as OsSignaturePerson).options)))
const isRecord = (v: unknown): v is Record<string, string> => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every((x) => typeof x === 'string')

/** Only for someone who is not signed in: fetched then, never part of the mail screen. */
const Home = lazy(() => import('./home/Home'))
const FOLDER_TITLES: Record<string, string> = { inbox: 'Inbox', drafts: 'Drafts', sent: 'Sent', archive: 'Archive', deleted: 'Deleted Items', junk: 'Junk Email', scheduled: 'Scheduled', snoozed: 'Snoozed' }

/** A mail sent with Undo send on: what Ctrl+Z takes back. `building`: still being put together, before it is in the outbox. */
interface HeldSend {
  id: string
  d: ComposeInit
  building: boolean
  cancelled?: boolean
}

export default function App() {
  /** Who was signed in here and their mailboxes, as the server last confirmed: the app opens with it (instant.ts) */
  const [kept] = useState(keptHere)
  const [messages, setMessages] = useState<Message[]>(kept ? [] : INITIAL_MESSAGES)
  const [sel, setSel] = useState<FolderSel>({ accountId: kept?.accounts[0]?.id ?? 'me', kind: 'all', id: 'inbox' })
  const accountId = sel.accountId
  const [selectedId, pickId] = useState<string | null>(null)
  /** The open mail stays in the list while a filter or a search is on, computer and phone: "Unread" used to drop it the moment it was read, and the
   *  reading page closed with it (phone 2026-12-23, computer 2026-12-30). Only for the search it was opened in. */
  const [stay, setStay] = useState<{ id: string; query: string; was: string | null } | null>(null)
  const listQueryRef = useRef('')
  const setSelectedId = useCallback((id: string | null) => {
    pickId(id)
    setStay((cur) => (id === null ? null : { id, query: listQueryRef.current, was: cur && cur.id !== id ? cur.id : null }))
  }, [])
  // The one read before leaves a moment later: at once, the rows would move up between the two clicks of a double click.
  useEffect(() => {
    if (!stay?.was) return
    const t = window.setTimeout(() => setStay((cur) => (cur?.was ? { ...cur, was: null } : cur)), 600)
    return () => window.clearTimeout(t)
  }, [stay])
  /** A single mail opened from under its conversation row (the reading pane then shows only it) */
  const [single, setSingle] = useState<string | null>(null)
  /** Conversations selected together (Ctrl/Shift click, checkboxes, Ctrl+A). Empty when only one is open. */
  const [picked, setPicked] = useState<string[]>([])
  const anchorId = useRef<string | null>(null)
  const [query, setQuery] = useState('')
  const [recent, setRecent] = useStored<string[]>('pm.recent', [], isStrings)
  const [saved, setSaved] = useStored<string[]>('pm.saved', [], isStrings)
  const [smart, setSmart] = useState<FilterKey[]>([])
  const [showSmart, setShowSmart] = usePersisted<boolean>('pm.smart', true, (v) => v === 'true' || v === 'false')
  // Every mail on its own row until the person groups them (Minhaj, 2026-12-28).
  const [threaded, setThreaded] = usePersisted<boolean>('pm.threaded', false, (v) => v === 'true' || v === 'false')
  // Light unless the person switched to dark in the avatar menu (their choice is remembered). Applied to the page itself, so every screen follows.
  const [theme, setTheme, showTheme] = usePersisted<'light' | 'dark'>('pm.theme', 'light', (v) => v === 'light' || v === 'dark')
  // Graphite and Pearl remember their own light or dark; Night and Emerald share the one above.
  const [graphite, setGraphite, showGraphite] = usePersisted<Shade>('pm.theme.graphite', 'dark', isShade)
  const [pearl, setPearl, showPearl] = usePersisted<Shade>('pm.theme.pearl', 'light', isShade)
  const shades: Record<Look, Shade> = { night: theme, graphite, pearl, emerald: theme }
  // The theme (Settings, Theme): Night, Graphite, Pearl or Emerald.
  const [look, setLook, showLook] = usePersisted<Look>('pm.look', firstLook(platform.storage.get('pm.theme')), isLook)
  const [pane, setPane] = usePersisted<PaneLayout>('pm.pane', 'right', (v) => ['right', 'bottom', 'off'].includes(v))
  const [density, setDensity] = usePersisted<Density>('pm.density', 'comfortable', (v) => v === 'comfortable' || v === 'compact')
  /** 'density' or 'layout' for a moment after the person changes it: the list then glides to its new size / the panes fade into place. Marked in the same render as the change. */
  const [shifting, setShifting] = useState<'density' | 'layout' | null>(null)
  const shiftTimer = useRef(0)
  const shift = (what: 'density' | 'layout') => {
    setShifting(what)
    window.clearTimeout(shiftTimer.current)
    shiftTimer.current = window.setTimeout(() => setShifting(null), 420)
  }
  const changeDensity = (d: Density) => {
    shift('density')
    setDensity(d)
  }
  const changePane = (l: PaneLayout) => {
    shift('layout')
    setPane(l)
  }
  // The font new mail is written and sent in: Calibri 11 unless the person chose another (Minhaj 2026-12-01).
  const [fontFamily, setFontFamily] = usePersisted<string>('pm.font', DEFAULT_FONT, isFont)
  const [fontSize, setFontSize] = usePersisted<string>('pm.fontSize', DEFAULT_SIZE, isSize)
  // Company logos as sender avatars, as in Spark (Minhaj 2026-12-02). On unless a person turns it off.
  const [logos, setLogos] = usePersisted<boolean>('pm.logos', true, (v) => v === 'true' || v === 'false')
  // Sidebar: only the mailbox you are in is open, unless a person asks for every one to stay open (Minhaj 2026-12-03, design E).
  const [view, setView] = useState<MobileView>('list')
  const [compose, setCompose] = useState<ComposeInit | null>(null)
  const [composeKey, setComposeKey] = useState(0)
  const [notices, setNotices] = useState<Notice[]>([])
  /** The last notices, kept for the bell in the top bar */
  const [noticeLog, setNoticeLog] = useState<HistoryItem[]>([])
  const [seenLog, setSeenLog] = useState(0)
  const [city, setCity] = usePersisted<string>('pm.city', 'Riyadh', (v) => v.length <= 60)
  const [weather, setWeather] = useState<Weather | null>(null)
  const [foldersOpen, setFoldersOpen] = usePersisted<boolean>('pm.folders', true, (v) => v === 'true' || v === 'false')
  /** True for a moment after the folder pane is shown or hidden: only then do the panes glide (dragging a divider must stay instant). */
  const [foldersMoving, setFoldersMoving] = useState(false)
  const movingTimer = useRef(0)
  const toggleFolders = () => {
    // Marked in the same render as the change, so the columns glide (a mark added afterwards is too late to count).
    setFoldersMoving(true)
    window.clearTimeout(movingTimer.current)
    movingTimer.current = window.setTimeout(() => setFoldersMoving(false), 360)
    setFoldersOpen(!foldersOpen)
  }
  const wide = useWide()
  const [notif, setNotif] = useState(platform.notificationState)
  const noticeSeq = useRef(0)
  // Nobody is offered a preview any more: the sign-in screen has no such door, and a "stay in the preview" choice remembered by an older
  // version is forgotten. The sample-data version can only be opened with #demo in the address (used by the automated tests).
  const [entered, setEntered] = useState(() => typeof location !== 'undefined' && location.hash === '#demo')
  useEffect(() => {
    platform.storage.remove('pm.entered')
    const onHash = () => setEntered(location.hash === '#demo')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  /** `short`: opened with the right mouse button, only the everyday actions; the whole menu stands behind the "…" of a mail (Minhaj, 2026-12-31). */
  const [ctx, setCtx] = useState<{ id: string; x: number; y: number; short?: boolean } | null>(null)
  const [refOpen, setRefOpen] = useState(false)
  const [refAnchor, setRefAnchor] = useState<RefAnchor | null>(null)
  const [help, setHelp] = useState(false)
  const [jump, setJump] = useState<null | 'go' | 'move'>(null)
  const searchEl = useRef<HTMLInputElement | null>(null)
  const setSearchEl = useCallback((el: HTMLInputElement | null) => {
    searchEl.current = el
  }, [])
  const messagesRef = useRef<Message[]>(messages)
  const undoStack = useRef<Message[][]>([])
  /** A phone: the one setting whose page is open */
  const [topic, setTopic] = useState<SettingsTopic | null>(null)
  const [screen, setScreen] = useState<'mail' | 'performance' | 'settings' | 'themes'>('mail')
  const [panes, setPanes] = useStored<PaneSizes>('pm.panes', {}, isPanes)
  const setPane1 = (k: keyof PaneSizes, v: number | null) => {
    const next: PaneSizes = { ...panes }
    if (v === null) delete next[k]
    else next[k] = v
    setPanes(next)
  }
  const [signatures] = useStored<Record<string, string>>('pm.signatures', {}, isRecord) // the earlier single-signature store, still read for people who have not edited their signatures yet
  const [sigStore, setSigStore] = useStored<Record<string, SigSet>>('pm.sigs', {}, isSigStore)
  /** Filters and colours, one list of the person's own (filters.ts), the same on every device. */
  const [filters, setFilters] = useState<FilterItem[]>(() => keptFilters().list)
  const filtersRef = useRef(filters)
  filtersRef.current = filters
  const [authUser, setAuthUser] = useState<AuthUser | null>(kept?.user ?? null)
  /** False until the server has said whether someone is signed in, so the sign-in page does not flash first. */
  const [sessionChecked, setSessionChecked] = useState(kept !== null)
  // Windows app: nobody signed in (after sign-out, or a session that ended) means the app's small sign-in window, like Outlook's,
  // instead of this page's large sign-in screen.
  const desktopSignedOut = sessionChecked && !authUser && !entered && typeof desktop()?.signedOut === 'function'
  useEffect(() => {
    if (desktopSignedOut) desktop()?.signedOut?.()
  }, [desktopSignedOut])
  /** False until the first list of mailboxes has arrived (or failed), so the app opens ready instead of empty. */
  const [accountsTried, setAccountsTried] = useState(kept !== null)
  // Nobody signed in: the homepage and the sign-in page are plain white, whatever was chosen here (the app on a computer has its own window for that).
  const out = !(entered || authUser || (!sessionChecked && homeKnown())) && !desktop()
  const lookNow: Look = entered || authUser || (!sessionChecked && homeKnown()) ? look : 'pearl'
  const shade = out ? 'light' : shades[lookNow]
  const onDark = (v: boolean) => ({ night: setTheme, emerald: setTheme, graphite: setGraphite, pearl: setPearl })[lookNow](v ? 'dark' : 'light')
  // The app on a computer remembers it, so its window opens in the right colour next time (no flash).
  useEffect(() => {
    desktop()?.setTheme?.(shade, lookNow)
  }, [shade, lookNow])
  const themeSeen = useRef(shade + lookNow + out)
  useLayoutEffect(() => {
    if (themeSeen.current !== shade + lookNow + out) {
      // The colours glide for a moment instead of snapping (see .theme-fade in index.css).
      themeSeen.current = shade + lookNow + out
      const root = document.documentElement
      root.classList.add('theme-fade')
      window.setTimeout(() => root.classList.remove('theme-fade'), 450)
    }
    applyLook(lookNow, shade, out)
  }, [shade, lookNow, out])
  // Chosen in one window: the other windows (a mail or a new mail on its own) follow.
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key === 'pm.look' && isLook(e.newValue)) showLook(e.newValue)
      const show = { 'pm.theme': showTheme, 'pm.theme.graphite': showGraphite, 'pm.theme.pearl': showPearl }[e.key ?? '']
      if (show && isShade(e.newValue)) show(e.newValue)
    }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [showLook, showTheme, showGraphite, showPearl])
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null)
  const [authError, setAuthError] = useState<string | null>(() => new URLSearchParams(window.location.search).get('auth_error'))
  // A signed-in person's role comes from the server (the preview is an administrator).
  const myPhoto = useMyPhoto(authUser?.email)
  const role: 'admin' | 'staff' = authUser && authUser.role !== 'admin' ? 'staff' : 'admin'
  const [netOnline, setOnline] = useState(() => navigator.onLine)
  const [sim, setSim] = useState<Problem | null>(null)
  const [retrying, setRetrying] = useState(false)
  const online = netOnline && sim !== 'offline'
  const [syncing, setSyncing] = useState(false)
  /** When everything was last in step with Gmail: only ever a real success, kept on the device; null = not known yet. */
  const [lastSync, setLast] = useState<Date | null>(() => {
    const kept = Number(platform.storage.get('pm.lastsync'))
    return kept > 0 ? new Date(kept) : null
  })
  /** What did not come through the last time: the folder on screen, or the change log. The foot says "Synced" only when both did. */
  const [behind, setBehind] = useState({ folder: false, poll: true })
  const fellBehind = useCallback((k: 'folder' | 'poll', failed: boolean) => setBehind((b) => (b[k] === failed ? b : { ...b, [k]: failed })), [])
  const setLastSync = useCallback((d: Date) => {
    setLast(d)
    platform.storage.set('pm.lastsync', String(d.getTime()))
  }, [])

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  useEffect(() => {
    let alive = true
    const load = () => void fetchWeather(city).then((w) => alive && setWeather(w))
    load()
    const t = window.setInterval(load, 30 * 60_000)
    return () => {
      alive = false
      window.clearInterval(t)
    }
  }, [city])
  const dismissNotice = useCallback((id: number) => setNotices((l) => l.filter((n) => n.id !== id)), [])
  /** One status card. Wording that says something went wrong is shown as an error without every caller having to say so. */
  const showToast = useCallback(
    (text: string, opts?: { kind?: NoticeKind; action?: Notice['action']; sticky?: boolean; duration?: number }) => {
      const kind = opts?.kind ?? (/\b(couldn'?t|could not|can'?t|cannot|failed|not sent|not allowed|error|refused|blocked|over gmail|please attach|did not accept|did not confirm|didn'?t|not available|unavailable|is not a gmail|can only be|only mail that|put back|try again|offline, so|at least one|enter a valid|fix the highlighted)/i.test(text) ? 'error' : /^(nothing to undo|you are offline)/i.test(text) ? 'info' : 'success')
      const id = ++noticeSeq.current
      setNotices((l) => {
        const rest = l.filter((n) => n.text !== text)
        // A waiting update is never pushed out by other cards.
        return [...rest.filter((n) => n.sticky), ...rest.filter((n) => !n.sticky).slice(-2), { id, kind, text, action: opts?.action, sticky: opts?.sticky }]
      })
      setNoticeLog((l) => [{ id, kind, text, at: new Date() }, ...l].slice(0, 15))
      if (!opts?.sticky) window.setTimeout(() => dismissNotice(id), opts?.duration ?? (kind === 'error' ? 9000 : opts?.action ? 7000 : 3500))
    },
    [dismissNotice],
  )

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  useEffect(() => {
    const small = () => showToast('Make the window larger to see that size.', { kind: 'info' })
    window.addEventListener('pm-screen-limit', small)
    return () => window.removeEventListener('pm-screen-limit', small)
  }, [showToast])


  // Optimistic update helper: UI changes instantly; the sync layer will reconcile later.
  // Each tracked change keeps a snapshot so Ctrl+Z can undo it.
  const patch = useCallback((ids: string[], change: Partial<Message>, track = true) => {
    const set = new Set(ids)
    if (track) {
      const before = messagesRef.current.filter((m) => set.has(m.id))
      if (before.length > 0) {
        undoStack.current.push(before)
        if (undoStack.current.length > 30) undoStack.current.shift()
      }
    }
    setMessages((prev) => prev.map((m) => (set.has(m.id) ? { ...m, ...change } : m)))
  }, [])

  /* ---------- real mailboxes: colour, follow-up date, pin, snooze and ignore, kept on this device (localMeta.ts) ---------- */
  const [meta, setMetaState] = useState<MetaMap>(loadMeta)
  const updateMeta = useCallback((ids: string[], change: Parameters<typeof setMeta>[2]) => {
    setMetaState((m) => {
      const next = setMeta(m, ids, change)
      saveMeta(next)
      return next
    })
  }, [])
  const [ignored, setIgnored] = useState<Record<string, number>>(loadIgnored)

  const pushUndo = useCallback((group: Message[]) => {
    undoStack.current.push(group)
  }, [])

  /** `at`: that very change (the Undo button on its notice), not simply the last one. */
  const undo = (at?: object) => {
    if (realMode) {
      // A mail held by Undo send counts as something done, too. One that has gone meanwhile cannot be undone: the change before it is.
      const still = new Set(outboxRef.current.filter(canTakeBack).map((j) => j.id))
      realUndo.current = realUndo.current.filter((x) => !x.send || x.send.building || still.has(x.send.id))
      if (!at) {
        // Held, but not sent from this window (a mail written in its own window, or before the page was loaded again).
        const known = new Set(realUndo.current.map((x) => x.send?.id))
        const other = outboxRef.current.filter((j) => canTakeBack(j) && !known.has(j.id)).at(-1)
        if (other) return void takeBack(other.id, other.d)
      }
      const i = at ? realUndo.current.findIndex((x) => x === at || x.before === at) : realUndo.current.length - 1
      const entry = i < 0 ? undefined : realUndo.current.splice(i, 1)[0]
      if (!entry) {
        showToast('Nothing to undo')
        return
      }
      if (entry.send) {
        const s = entry.send
        if (s.building) s.cancelled = true // sendNow opens it again as soon as it gets there
        else void takeBack(s.id, s.d)
        return
      }
      restoreLocal(entry.before)
      showToast('Undone')
      void entry.inverse().catch(() => showToast('Gmail could not undo that change. Refresh the folder to see the real state.'))
      return
    }
    const j = at ? undoStack.current.findIndex((x) => x === at) : undoStack.current.length - 1
    const snap = j < 0 ? undefined : undoStack.current.splice(j, 1)[0]
    if (!snap) {
      showToast('Nothing to undo')
      return
    }
    const byId = new Map(snap.map((m) => [m.id, m]))
    setMessages((prev) => prev.map((m) => byId.get(m.id) ?? m))
    showToast('Undone')
  }

  const [addedAccounts, setAddedAccounts] = useStored<Account[]>('pm.accounts.added', [], isAccounts)
  const [removedIds, setRemovedIds] = useStored<string[]>('pm.accounts.removed', [], isStrings)
  // Real mailboxes come from the server once someone has signed in; the preview keeps its sample mailboxes.
  const realMode = authUser !== null
  const realModeRef = useRef(realMode)
  realModeRef.current = realMode

  // Every change made here (delete, move, read, flag...) is also written to this device's copy, so the next visit
  // starts from what you left, not from an older picture. Compared one second after the last change.
  const persisted = useRef<Map<string, Message> | null>(null)
  useEffect(() => {
    if (!realMode) {
      persisted.current = null
      return
    }
    const t = window.setTimeout(() => {
      const prev = persisted.current
      const cur = new Map(messagesRef.current.filter((m) => !m.id.startsWith('outq:')).map((m) => [m.id, m]))
      persisted.current = cur
      if (!prev) return
      const changed = [...cur.values()].filter((m) => prev.get(m.id) !== m && !fromStore.current.has(m))
      const gone = [...prev.keys()].filter((id) => !cur.has(id))
      if (changed.length > 0) void platform.cache.save(changed)
      if (gone.length > 0) void platform.cache.remove(gone)
    }, 1000)
    return () => window.clearTimeout(t)
  }, [messages, realMode])

  // Pictures load from people this person has written to (trust.ts).
  useEffect(() => {
    const t = window.setTimeout(() => setKnownFrom(messages), 300)
    return () => window.clearTimeout(t)
  }, [messages])

  // The local entries laid over the mail from Gmail, again whenever either changes.
  const colourOf = useMemo(() => markIndex(filters), [filters])
  useEffect(() => {
    if (!realMode) return
    const known = new Set(coloursOf(filtersRef.current).map((c) => c.id))
    setMessages((prev) => {
      let changed = false
      const out = prev.map((m) => {
        const e = meta[m.id]
        if (!e && !m.colour && !m.marks?.length && !m.dueAt && !m.pinned && !m.snoozedUntil && m.folder !== 'snoozed') return m
        // Its colour: the label it has in Gmail, or one given here before colours went to Gmail (moved there by itself, below).
        const n = withMeta(m, e, colourOf(m.marks) ?? (e?.colour && known.has(e.colour) ? e.colour : undefined))
        if (n) changed = true
        return n ?? m
      })
      return changed ? out : prev
    })
  }, [messages, meta, realMode, colourOf])

  /* ---------- Send later, kept by our server (away.ts): the same on every device ---------- */
  // The last list is remembered (ids and times only): a scheduled mail must not stand in Drafts until the server has answered.
  const [away, setAway] = useState<AwaySend[]>(keptAway)
  const awayRef = useRef<AwaySend[]>(away)
  /** Counts the changes made here, so that a list asked for before one of them does not undo it. */
  const awayTurn = useRef(0)
  const keepAway = useCallback((next: AwaySend[]) => {
    awayTurn.current++
    awayRef.current = next
    for (const x of next) sentDrafts.current.delete(`${x.accountId}:${x.gmailId}`)
    platform.storage.set('pm.away', JSON.stringify(next))
    setAway((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur : next))
  }, [])
  const awayOf = (m: Message): AwaySend | undefined => awayRef.current.find((x) => m.id === `${x.accountId}:${x.gmailId}`)
  // In Gmail such a mail is a draft; here it stands under Scheduled, with its time. Off the list: a draft again.
  // Before anything is drawn: a sync that brings it as a draft must not show it in Drafts even for a blink.
  useLayoutEffect(() => {
    if (!realMode) return
    const by = new Map(away.filter((x) => x.status === 'waiting' || x.status === 'sending').map((x) => [`${x.accountId}:${x.gmailId}`, x]))
    if (by.size === 0 && !messages.some((m) => m.folder === 'scheduled')) return // nearly always: nothing to do, and no second drawing
    setMessages((prev) => {
      let changed = false
      const out = prev.map((m): Message => {
        const s = by.get(m.id)
        if (s) {
          if ((m.folder === 'scheduled' && m.sendAt === s.dueAt) || m.folder === 'deleted') return m
          changed = true
          return { ...m, folder: 'scheduled', sendAt: s.dueAt, gmailDraftId: s.draftId }
        }
        if (m.folder !== 'scheduled' || m.id.startsWith('outq:')) return m
        changed = true
        return { ...m, folder: 'drafts', sendAt: undefined }
      })
      return changed ? out : prev
    })
  }, [messages, away, realMode])

  const [realAccounts, setRealAccounts] = useState<AuthAccount[] | null>(kept?.accounts ?? null)
  /** Opening the app: between the mailboxes being known and the first look at them there is a moment that is neither loading nor empty. */
  const [looked, setLooked] = useState(false)
  const boxesKnown = Boolean(realAccounts?.length)
  useEffect(() => {
    if (looked || !boxesKnown) return
    const t = window.setTimeout(() => setLooked(true), syncing ? 0 : 1200)
    return () => window.clearTimeout(t)
  }, [looked, boxesKnown, syncing])
  const [gmailInfo, setGmailInfo] = useState<Record<string, { total: number } | 'error'>>({})
  const [connectProblem, setConnectProblem] = useState<{ text: string; boxes: boolean } | null>(null)
  const [connectDlg, setConnectDlg] = useState<{ company: CompanyId } | 'new' | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<AuthAccount | null>(null)
  // The mailboxes in the order the person dragged them into (kept on this computer).
  const [accOrder, setAccOrder] = usePersisted<string>('pm.accorder', '', (v) => /^[\w,-]*$/.test(v))
  const accountList = useMemo<Account[]>(
    () =>
      inOrder(
        realMode
          ? (realAccounts ?? []).map((a) => ({ id: a.id, name: a.name, email: a.email, signature: a.name, status: a.status, company: a.company }))
          : [...ACCOUNTS.filter((a) => !removedIds.includes(a.id)), ...addedAccounts],
        accOrder ? accOrder.split(',') : [],
      ),
    [realMode, realAccounts, addedAccounts, removedIds, accOrder],
  )
  useEffect(() => setOwnDomains(accountList.map((a) => a.email)), [accountList])
  useEffect(() => {
    if (realMode && realAccounts) rememberHome(realAccounts.length)
  }, [realMode, realAccounts])

  const moveAccount = (moving: string, before: string | null) =>
    setAccOrder(moveBefore(accountList.map((a) => a.id), moving, before).join(','))

  /* ---------- fast sync: ask Gmail what changed, every few seconds ---------- */
  const historyIds = useRef(new Map<string, string>())
  /** Messages the person just changed here: a slightly older Gmail answer must not flip them back. */
  const recentlyChanged = useRef(new Map<string, number>())
  const touch = useCallback((ids: string[]) => {
    const n = stamp()
    for (const i of ids) recentlyChanged.current.set(i, n)
  }, [])
  const hasReal = (realAccounts?.length ?? 0) > 0
  const inboxUnreadStale = useRef(true)
  const [inboxUnread, setInboxUnread] = useState<Record<string, number>>({})
  const failStreak = useRef(0)
  const pollCount = useRef(0)
  const polling = useRef(false)
  const selRef = useRef(sel)
  const selectedIdRef = useRef(selectedId)
  useEffect(() => {
    selRef.current = sel
    selectedIdRef.current = selectedId
  })

  const setHistory = useCallback((accountId: string, id: string) => {
    historyIds.current.set(accountId, id)
    void platform.cache.setMeta(`hist:${accountId}`, id)
  }, [])

  /** Cases are stored on the server and shared by the company's staff. */
  const [casesDb, setCasesDb] = useState<CaseRecord[] | null>(null)
  const casesAt = useRef(0)
  /** True when the server is connected to Pivot OS: numbers and pick-lists then come from there. */
  const [osLinked, setOsLinked] = useState(false)
  const [osFacts, setOsFacts] = useState<Record<string, OsFacts>>({})
  const [caseCompanies, setCaseCompanies] = useState<('scl' | 'tmc')[]>([])
  const loadCases = useCallback(async () => {
    casesAt.current = Date.now()
    const info = await fetchCasesInfo()
    if (info) {
      setCasesDb(info.cases)
      setOsLinked(info.linked)
      setCaseCompanies(info.companies)
    }
  }, [])
  const [labelsByAccount, setLabelsByAccount] = useState<Record<string, GLabel[]>>({})
  const labelsRef = useRef<Record<string, GLabel[]>>({})
  const labelsAsked = useRef<Record<string, Promise<GLabel[]>>>({})
  const realAccountsRef = useRef<AuthAccount[]>(kept?.accounts ?? [])
  const lastSynced = useRef(new Map<string, number>())
  /** Folders whose newest mail was fully re-read this session (see syncTarget). */
  const freshened = useRef(new Set<string>())
  /** Reading each mailbox's copy from this device, and where its change tracking continues: started once per mailbox (openBox) */
  const stored = useRef(new Map<string, Promise<unknown>>())
  const tracked = useRef(new Map<string, Promise<unknown>>())
  /** That promise is kept once the copy is on screen (a background update may take a moment on a phone), not when it has been read. */
  const storedN = useRef(0)
  const [storedTick, setStoredTick] = useState(0)
  const storedWait = useRef<{ n: number; id: string; done: () => void }[]>([])
  const storedHere = useRef(new Set<string>())
  useEffect(() => {
    storedWait.current = storedWait.current.filter((w) => {
      if (w.n > storedTick) return true
      storedHere.current.add(w.id)
      w.done()
      return false
    })
  }, [storedTick])
  // The first screenful is written down for the next start: a little after things change, and when the app goes to the background.
  useEffect(() => {
    if (!realAccounts) return
    const keep = () => keepFirstLines(realAccounts.filter((a) => storedHere.current.has(a.id)), messagesRef.current)
    const t = window.setTimeout(keep, 2500)
    const hide = () => document.visibilityState === 'hidden' && keep()
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [messages, realAccounts, storedTick])
  const runId = useRef(0)
  /** Search results for one search (key: the words + where it searches). Local hits (desktop app) and Gmail's hits add up. */
  const [liveSearch, setLiveSearch] = useState<{ key: string; ids: Set<string> } | null>(null)
  /** The search (its key) Gmail is still being asked about: the list says "Searching deeper" until it has answered. */
  const [deepFor, setDeepFor] = useState<string | null>(null)

  /** Everything fetched from Gmail goes through here: into the list and into this device's local copy. */
  /** Drafts of messages that are being sent: not shown any more, also when a sync that began earlier still lists them. */
  const sentDrafts = useRef(new Map<string, string>())
  /** Still one of this person's mailboxes: an answer or a stored copy that comes in after one was taken away (or after signing out) is dropped. */
  const mineNow = useCallback((m: Message) => realAccountsRef.current.some((a) => a.id === m.accountId), [])
  const mergeIn = useCallback((all: Message[]) => {
    // A sync can meet the copy made for our server before Gmail has told us its id: it is known by its Message-ID.
    const copies = new Set(outboxRef.current.filter((j) => j.scheduledFor && j.messageId && !awayRef.current.some((x) => x.messageId === j.messageId)).map((j) => bareId(j.messageId)))
    if (copies.size > 0) for (const m of all) if (m.folder === 'drafts' && m.rfcId && copies.has(bareId(m.rfcId))) sentDrafts.current.set(m.id, '')
    const msgs = all.filter((m) => mineNow(m) && !sentDrafts.current.has(m.id))
    setMessages((prev) => {
      // What Gmail sends back a moment after a change made here may still be the old picture: keep what the person just did.
      const now = stamp()
      const guarded = msgs.map((x) => {
        if (now - (recentlyChanged.current.get(x.id) ?? 0) >= 8000) return x
        const mine = prev.find((y) => y.id === x.id)
        return mine ? { ...x, folder: mine.folder, labels: mine.labels, marks: mine.marks, unread: mine.unread, flagged: mine.flagged, senderHigh: mine.senderHigh } : x
      })
      return mergeMessages(prev, guarded)
    })
    void platform.cache.save(msgs)
  }, [mineNow])

  /** Mail arriving in the background (five mailboxes at once): put in together a few times a second, not batch by batch. (Never as
   *  a React transition: the layout effect that sets "scheduled" mails then goes round without end.) */
  const arriving = useRef<{ msgs: Message[]; timer: number }>({ msgs: [], timer: 0 })
  const settleIn = useCallback(() => {
    const a = arriving.current
    window.clearTimeout(a.timer)
    a.timer = 0
    const msgs = a.msgs.filter((m) => !goneIds.current.has(m.id))
    a.msgs = []
    if (msgs.length > 0) mergeIn(msgs)
  }, [mergeIn])
  const mergeSoon = useCallback(
    (msgs: Message[]) => {
      const a = arriving.current
      a.msgs.push(...msgs)
      if (!a.timer) a.timer = window.setTimeout(settleIn, messagesRef.current.length === 0 ? 0 : 180)
    },
    [settleIn],
  )

  /** Messages that are gone for good: out of the list and out of this device's copy. */
  const dropGone = useCallback((ids: string[]) => {
    const gone = new Set(ids)
    for (const id of ids) goneIds.current.add(id)
    setMessages((prev) => prev.filter((m) => !gone.has(m.id)))
    void platform.cache.remove(ids)
  }, [])

  /** Messages known to be gone this session: a stored copy read a moment earlier must not bring one back. */
  const goneIds = useRef(new Set<string>())
  /** Copies read from this device's store: already saved there, so they are not saved again. */
  const fromStore = useRef(new WeakSet<Message>())
  /** List lines of the first screenful (instant.ts), shown until the mailbox's own copy has been read */
  const firstOnes = useRef(new WeakSet<Message>())
  /**
   * Adds copies from this device's store to what is on screen. What is on screen is never older than the store: a stored copy only
   * fills in what is missing (a message not on screen, or the full text of one on screen as a list line), and read, flag and folder
   * always stay as they are on screen (a change made a second ago may not be stored yet).
   */
  const addStored = useCallback((stored: Message[], lines = false) => {
    const usable = stored
      .filter((m) => mineNow(m) && !goneIds.current.has(m.id) && !sentDrafts.current.has(m.id))
      // Copies made before the Arabic fix: the garbled letters are put right at once (and the mail is read again from Gmail when opened).
      .map((m) => (looksArabicGarbled(m.body) ? { ...m, body: fixArabicGarbled(m.body).text, html: m.html ? fixArabicGarbledHtml(m.html).html : m.html } : m))
    if (usable.length === 0) return
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]))
      let changed = false
      for (const m of usable) {
        const cur = byId.get(m.id)
        let next: Message | null = null
        if (!cur || (firstOnes.current.has(cur) && !lines)) next = m // (a first line gives way to the real copy)
        else if (!cur.loaded && m.loaded) next = { ...m, folder: cur.folder, labels: cur.labels, marks: cur.marks, unread: cur.unread, flagged: cur.flagged, senderHigh: cur.senderHigh }
        if (next) {
          fromStore.current.add(next)
          if (lines) firstOnes.current.add(next)
          byId.set(m.id, next)
          changed = true
        }
      }
      return changed ? [...byId.values()] : prev
    })
  }, [mineNow])

  /** A mailbox's folders, as Gmail has them now or as they were just changed here. A renamed one, here or in Gmail, keeps its mail, stays open and stays on screen. */
  const takeLabels = useCallback((accountId: string, list: GLabel[]): GLabel[] => {
    const old = labelsRef.current[accountId]
    if (JSON.stringify(old) === JSON.stringify(list)) return list
    labelsRef.current = { ...labelsRef.current, [accountId]: list }
    setLabelsByAccount(labelsRef.current)
    void platform.cache.setMeta(`labels:${accountId}`, JSON.stringify(list))
    const now = new Map(list.map((l) => [l.id, l.name]))
    const moved = new Map<string, string>()
    const gone = new Set<string>()
    for (const l of old ?? []) {
      const name = now.get(l.id)
      if (name === undefined) gone.add(l.name)
      else if (name !== l.name) moved.set(l.name, name)
    }
    if (moved.size + gone.size > 0) {
      const now2 = (names: string[]) => names.filter((n) => !gone.has(n)).map((n) => moved.get(n) ?? n)
      setMessages((prev) => prev.map((m) => {
        if (m.accountId !== accountId) return m
        const had = [...m.labels, ...(m.marks ?? []).map(markLabel)]
        return had.some((n) => moved.has(n) || gone.has(n)) ? { ...m, ...splitLabels(now2(had)) } : m
      }))
      foldersMoved(accountId, moved)
      setSel((s) => (s.kind !== 'label' || s.accountId !== accountId ? s : gone.has(s.id) ? { accountId, kind: 'folder', id: 'inbox' } : moved.has(s.id) ? { ...s, id: moved.get(s.id) ?? s.id } : s))
    }
    return list
  }, [])
  const labelsAt = useRef<Record<string, number>>({})
  /** Asks Gmail for the folders again: made, renamed or deleted there, they change here too. */
  const askLabels = useCallback(
    (accountId: string): Promise<GLabel[]> => {
      labelsAt.current[accountId] = Date.now()
      return (labelsAsked.current[accountId] ??= listLabels(accountId)
        .then((list) => takeLabels(accountId, list))
        .finally(() => delete labelsAsked.current[accountId]))
    },
    [takeLabels],
  )
  const ensureLabels = useCallback(async (accountId: string): Promise<GLabel[]> => {
    const have = labelsRef.current[accountId]
    if (have) return have
    const ask = askLabels(accountId)
    // The folders of the last visit are used at once; Gmail's list takes their place a moment later.
    ask.catch(() => undefined)
    try {
      const v: unknown = JSON.parse((await platform.cache.getMeta(`labels:${accountId}`)) || 'null')
      if (Array.isArray(v) && v.length > 0) return labelsRef.current[accountId] ?? takeLabels(accountId, v as GLabel[])
    } catch {
      /* nothing kept */
    }
    return ask
  }, [askLabels, takeLabels])

  const markReconnect = useCallback((accountId: string) => {
    setRealAccounts((list) => (list ?? []).map((x) => (x.id === accountId ? { ...x, status: 'needs_reconnect' } : x)))
  }, [])

  /** Proves the saved permission still works and reads the mailbox size straight from Gmail (the browser talks to Gmail directly). */
  const checkMailbox = useCallback(async (a: AuthAccount) => {
    try {
      const p = await getProfile(a.id)
      setGmailInfo((i) => ({ ...i, [a.id]: { total: p.messagesTotal } }))
    } catch (e) {
      setGmailInfo((i) => ({ ...i, [a.id]: 'error' }))
      if (e instanceof GmailError && e.status === 401) markReconnect(a.id)
    }
  }, [markReconnect])

  const again = useRef<{ timer: number | undefined; tries: number; run?: () => void }>({ timer: undefined, tries: 0 })
  /** Mailboxes whose change log was lost: nothing about their mail can be assumed. */
  const lost = useRef(new Set<string>())
  const syncRef = useRef<(s: FolderSel, force?: boolean) => Promise<boolean>>(async () => false)
  /** Bring a folder (or the inboxes of all mailboxes, or a case) up to date. A newer choice cancels an older one still running. */
  const syncTarget = useCallback(
    /** False when it failed (tried again by itself); only "Sync now" says so. */
    async (s: FolderSel, force = false): Promise<boolean> => {
      const accounts = realAccountsRef.current
      const jobs: { accountId: string; t: Target }[] =
        s.kind === 'all' ? accounts.map((x) => ({ accountId: x.id, t: { kind: 'folder', id: s.id } })) : [{ accountId: s.accountId, t: { kind: s.kind, id: s.id } }]
      const my = ++runId.current
      window.clearTimeout(again.current.timer)
      setSyncing(true)
      /** One mailbox. Its folder on screen comes up to date whatever happens in the others. */
      const one = async ({ accountId, t }: { accountId: string; t: Target }): Promise<void> => {
        const acc = accounts.find((x) => x.id === accountId)
        if (!acc || acc.status === 'needs_reconnect') return
        const key = `${accountId}/${t.kind}/${t.id}`
        if (!force && stamp() - (lastSynced.current.get(key) ?? 0) < 60_000) return
        const labels = await ensureLabels(accountId)
        const query = queryFor(t, acc.syncWindowDays, labels)
        if (!query) return
        // What this device holds is being read meanwhile, so only what it lacks is asked for.
        const known = Promise.resolve(stored.current.get(accountId)).then(() => new Map(messagesRef.current.filter((m) => m.accountId === accountId).map((m) => [m.id, m])))
        await syncQuery({
          accountId,
          query,
          known,
          labelNames: Object.fromEntries(labels.map((l) => [l.id, l.name])),
          isCancelled: () => runId.current !== my,
          // What changed since the last visit, also while the app was closed, comes from Gmail's change log (followed every few seconds). So the
          // first time a folder is opened in this session only its newest 20 are read again; all 100 where that log does not reach back.
          refreshNewest: !historyIds.current.has(accountId) ? 100 : freshened.current.has(key) ? 0 : lost.current.has(accountId) ? 100 : 20,
          onBatch: mergeSoon,
          // A folder view also checks that nothing is listed here which Gmail has moved or deleted.
          reconcile: t.kind === 'folder' && ['inbox', 'sent', 'drafts', 'deleted', 'archive'].includes(t.id) ? { folder: t.id as Message['folder'], windowDays: t.id === 'drafts' ? 0 : acc.syncWindowDays } : undefined,
          onGone: dropGone,
          // A folder holds what Gmail says it holds, also mail whose copy here still carries the folder's earlier name.
          onIds: t.kind === 'label' ? (ids) => {
            const here = new Set(ids)
            setMessages((prev) => (prev.some((m) => here.has(m.id) && !m.labels.includes(t.id)) ? prev.map((m) => (here.has(m.id) && !m.labels.includes(t.id) ? { ...m, labels: [...m.labels, t.id] } : m)) : prev))
          } : undefined,
        })
        if (runId.current === my) {
          lastSynced.current.set(key, stamp())
          freshened.current.add(key)
        }
      }
      // All mailboxes at the same time (each has its own allowance at Gmail): five of them used to wait for one another.
      const failed: { accountId: string; e: unknown }[] = []
      await Promise.all(jobs.map((j) => one(j).catch((e: unknown) => failed.push({ accountId: j.accountId, e }))))
      settleIn()
      if (runId.current !== my) return failed.length === 0
      setSyncing(false)
      for (const { accountId, e } of failed) if (e instanceof GmailError && e.status === 401) markReconnect(accountId)
      fellBehind('folder', failed.some(({ e }) => !(e instanceof GmailError && e.status === 401)))
      if (failed.length === 0) {
        setLastSync(new Date())
        again.current.tries = 0
        return true
      }
      const bad = failed.find(({ e }) => e instanceof GmailError && e.status === SESSION_ENDED) ?? failed.find(({ e }) => !(e instanceof GmailError && e.status === 401))
      if (bad?.e instanceof GmailError && bad.e.status === SESSION_ENDED) setSim('expired')
      else if (bad) {
        noteTrouble(bad.e)
        // Again by itself: after 5 s when only the line had dropped, else half a minute; then 1, 2, 4 minutes; another folder opened meanwhile takes its place.
        const run = () => runId.current === my && void syncRef.current(s, true)
        again.current.run = run
        again.current.timer = window.setTimeout(run, again.current.tries++ === 0 && !(bad.e instanceof GmailError && bad.e.status !== 503) ? 5000 : Math.min(240_000, 30_000 * 2 ** (again.current.tries - 1)))
      }
      return false
    },
    [ensureLabels, mergeSoon, settleIn, markReconnect, dropGone, fellBehind, setLastSync],
  )
  useEffect(() => {
    syncRef.current = syncTarget
  }, [syncTarget])

  /** Fetch the whole conversation (bodies, attachments) when it is opened. */
  const bccAsked = useRef(new Set<string>())
  const loadThread = useCallback(
    async (m: Message, force = false, quiet = false): Promise<Message[]> => {
      // Our own sent mail kept before Bcc was read: shown at once from the copy, and read again quietly (once) for its Bcc.
      const askBcc = (xs: Message[]) => {
        const key = `${m.accountId}/${m.threadId}`
        if (quiet || !navigator.onLine || bccAsked.current.has(key) || !xs.some((x) => x.folder === 'sent' && x.bcc === undefined)) return
        bccAsked.current.add(key)
        void loadThread(m, true, true)
      }
      const have = messagesRef.current.filter((x) => x.accountId === m.accountId && x.threadId === m.threadId)
      if (!force && have.length > 0 && have.every(isWhole)) {
        askBcc(have)
        return have
      }
      // Windows app: the conversation is usually stored complete on this computer; open it from there at once.
      if (!force) {
        const local = await (platform.cache.thread(m.accountId, m.threadId) ?? Promise.resolve([]))
        if (local.length > 0 && local.length >= have.length && local.every(isWhole) && have.every((h) => local.some((x) => x.id === h.id))) {
          addStored(local)
          askBcc(local)
          return local
        }
      }
      try {
        const labels = await ensureLabels(m.accountId)
        const full = await getThreadFull(m.accountId, m.threadId, quiet ? (force ? 'sync' : 'maybe') : 'now')
        const names = Object.fromEntries(labels.map((l) => [l.id, l.name]))
        const msgs = full.map((g) => toMessage(m.accountId, g, names)).filter((x): x is Message => x !== null)
        mergeIn(msgs)
        return msgs
      } catch {
        if (!quiet) showToast('Could not open this message. Please try again.')
        return []
      }
    },
    [ensureLabels, mergeIn, showToast, addStored],
  )

  /**
   * A mail is fetched early (Minhaj 2026-12-03): when the pointer rests on a row, and for the rows either side of the one being read, so
   * that opening it shows it at once. Quietly (no error shown), at background priority behind anything a person is waiting for, at most
   * two at a time, each conversation once in five minutes, and never marking anything read. Only a mailbox that is online.
   */
  const prefetched = useRef(new Map<string, number>())
  const prefetching = useRef(0)
  const prefetch = useCallback(
    (m: Message): Promise<void> | undefined => {
      if (!realMode || !online || m.folder === 'drafts') return
      const key = `${m.accountId}/${m.threadId}`
      const have = messagesRef.current.filter((x) => x.accountId === m.accountId && x.threadId === m.threadId)
      if (have.length > 0 && have.every(isWhole)) return
      const at = prefetched.current.get(key)
      if (at !== undefined && Date.now() - at < 300_000) return
      if (prefetching.current >= 2) return
      prefetched.current.set(key, Date.now())
      prefetching.current += 1
      return loadThread(m, false, true)
        .then((got) => {
          const last = got[got.length - 1]
          if (last?.html && last.loaded) warmMailView(last) // cleaned in idle time, so opening it later costs nothing
        })
        .finally(() => {
          prefetching.current -= 1
        })
    },
    [realMode, online, loadThread],
  )

  /** A mailbox opens: its first screenful, then its whole copy from this device, and its key from our server, all at the same time. */
  const openBox = useCallback(
    (id: string) => {
      if (stored.current.has(id)) return
      // The first screenfuls of all mailboxes are asked for before any whole copy, which keeps the store busy for a while.
      const first = firstLines(id).then((l) => addStored(l, true))
      stored.current.set(
        id,
        first.then(() => new Promise((r) => window.setTimeout(r, 30))).then(() => platform.cache.load(id)).then((all) => {
          const have = new Set(all.map((m) => m.id))
          const n = ++storedN.current
          setStoredTick(n)
          addStored(all)
          // A first line whose mail is no longer in the copy: it was deleted or moved since.
          if (all.length > 0) setMessages((prev) => (prev.some((m) => m.accountId === id && firstOnes.current.has(m) && !have.has(m.id)) ? prev.filter((m) => m.accountId !== id || !firstOnes.current.has(m) || have.has(m.id)) : prev))
          return new Promise<void>((done) => storedWait.current.push({ n, id, done }))
        }),
      )
      // Where change tracking continues: the saved point, or "now" for a mailbox seen for the first time.
      tracked.current.set(
        id,
        platform.cache.getMeta(`hist:${id}`).then((v) => {
          if (v) historyIds.current.set(id, v)
          else {
            lost.current.add(id)
            return getProfile(id).then((p) => setHistory(id, p.historyId))
          }
        }).catch(() => undefined),
      )
      void ensureLabels(id).catch(() => undefined)
    },
    [addStored, ensureLabels, setHistory],
  )

  const loadAccounts = useCallback(async (early?: Promise<AuthAccount[] | null>) => {
    let list = await (early ?? fetchAccounts())
    setAccountsTried(true)
    // A brief server or network hiccup used to leave the app empty, with no mailboxes and no message: try again in the
    // background (the app shows meanwhile), then say so.
    for (const pause of [1500, 4000, 10_000]) {
      if (list !== null) break
      await new Promise((r) => window.setTimeout(r, pause))
      list = await fetchAccounts()
    }
    if (list === null) {
      if (realAccountsRef.current.length === 0) showToast('Mailboxes did not load. Refresh to try again.')
      return
    }
    const was = realAccountsRef.current
    realAccountsRef.current = list
    setRealAccounts((cur) => (JSON.stringify(cur) === JSON.stringify(list) ? cur : list))
    setSel((s) => reconcileSel(s, list))
    // A mailbox this person may no longer open: its mail leaves the screen and this device.
    const lost = was.filter((x) => !list.some((y) => y.id === x.id)).map((x) => x.id)
    if (lost.length > 0) {
      setMessages((prev) => prev.filter((m) => !lost.includes(m.accountId)))
      for (const id of lost) void platform.cache.clearAccount(id)
    }
    for (const a of list) {
      openBox(a.id)
      void checkMailbox(a)
    }
    return list
  }, [checkMailbox, openBox, showToast])
  useEffect(() => {
    if (!desktop() || !authUser) return
    let last = 0
    const onFocus = () => {
      // Back from "Add account" in the browser: always look, even right after another focus.
      if (Date.now() - last < 10_000 && !connectPending()) return
      last = Date.now()
      // Only a real change (a mailbox added or removed in the browser) reloads the mailboxes.
      void fetchAccounts().then((list) => {
        if (!list) return
        const was = realAccountsRef.current.map((x) => `${x.id}:${x.status}`).sort().join()
        const now = list.map((x) => `${x.id}:${x.status}`).sort().join()
        if (was !== now) {
          connectSettled()
          void loadAccounts()
        }
      })
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [authUser, loadAccounts])
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const connected = q.get('connected')
    const connectError = q.get('connect_error')
    if (q.has('auth_error') || connected || connectError) window.history.replaceState(null, '', window.location.pathname)
    void fetchAuthConfig().then(setAuthConfig)
    for (const a of kept?.accounts ?? []) openBox(a.id)
    // Someone signed in here before: ask for the mailbox list at the same time as the sign-in check (the answer belongs to
    // whoever the session cookie is, so it is only used once that session is confirmed). Saves one round trip at every start.
    const early = platform.storage.get('pm.lastuser') ? fetchAccounts().catch(() => null) : undefined
    const settle = async (u: AuthUser | null | undefined, tries = 0) => {
      // No answer (offline, a busy moment): what this device holds stays on screen, and the server is asked again.
      if (u === undefined && kept) {
        await new Promise((r) => {
          const t = window.setTimeout(r, Math.min(60_000, 3000 * 2 ** tries))
          window.addEventListener('online', () => (window.clearTimeout(t), r(null)), { once: true })
        })
        return settle(await fetchSession(), tries + 1)
      }
      if (u) {
        // Someone else on this device? Their mail copy and unsent draft must not stay behind.
        const last = platform.storage.get('pm.lastuser')
        if (last && last !== u.email.toLowerCase()) {
          setMessages([])
          await Promise.race([turnAlertsOff(), new Promise((r) => window.setTimeout(r, 4000))])
          await forgetPersonalData()
          platform.storage.set('pm.lastuser', u.email.toLowerCase())
          window.location.reload() // start clean: nothing of the previous person is left in memory either
          return
        }
        platform.storage.set('pm.lastuser', u.email.toLowerCase())
      }
      setAuthUser((cur) => (u && JSON.stringify(cur) === JSON.stringify(u) ? cur : (u ?? null)))
      setSessionChecked(true)
      if (!u) {
        // Nobody is signed in (any more): the sign-in page, and the next start waits for the server's word.
        forgetHere()
        if (kept) {
          realAccountsRef.current = []
          setRealAccounts(null)
          setMessages([])
          setSim(null)
        }
        return rememberHome(null)
      }
      if (!kept) setMessages([]) // a real person never sees the sample mail
      void loadCases()
      // After connecting a mailbox the list has just changed: ask again rather than use the early answer.
      void loadAccounts(connected || connectError ? undefined : early).then((list) => {
        if (list) keepHere(u, list)
        if (connected) showToast(`${connected} connected`)
        else if (connectError) {
          const text = CONNECT_ERRORS[connectError] ?? 'The mailbox could not be connected.'
          // Nothing connected yet: the welcome page says it, and keeps saying it. Otherwise a short notice.
          if (list && !list.length) setConnectProblem({ text, boxes: connectError === 'scope' })
          else showToast(text)
        }
      })
    }
    void fetchSession().then(settle)
  }, [loadAccounts, loadCases, showToast, kept, openBox])


  /** A newer Pivot Mail on the website: reload quietly when nobody is using it, else offer Refresh (see update.ts). */
  const composeOpen = useRef(false)
  /** Which message is open for writing (draftKeep.ts) */
  const composeKeyRef = useRef<string | null>(null)
  /** Set below, where the outbox lives: is a message being built, waiting or on its way? */
  const sendBusy = useRef<() => boolean>(() => false)
  useEffect(() => {
    composeOpen.current = compose !== null
    composeKeyRef.current = compose?.key ?? null
  }, [compose])
  useEffect(() => {
    const w = watchForUpdates({
      busy: () => {
        // A message being built or waiting in the outbox counts as busy: a reload must never cut a send in half.
        if (composeOpen.current || sendBusy.current()) return true
        const a = document.activeElement as HTMLElement | null
        // Typing somewhere (a form, a signature, a note) counts as busy; the search box does not.
        return !!a && !a.closest('.tb-search') && (a.isContentEditable || a.tagName === 'TEXTAREA' || a.tagName === 'INPUT')
      },
      tell: (refresh) => showToast('Pivot Mail was updated. Refresh to use the newest version.', { kind: 'info', sticky: true, action: { label: 'Refresh', onClick: refresh } }),
    })
    return () => w.stop()
  }, [showToast])

  /** Clicking a new-mail alert: that mailbox's Inbox opens, with the message open (several messages: just the Inbox). */
  const openFromAlert = useRef<string | null>(null)
  const [alertTick, setAlertTick] = useState(0)
  const alertOpen = useRef<(m: { accountId: string; id: string; folder?: Message['folder'] }) => void>(() => {})
  /** The mail of a tapped alert is on its way: its page is shown already, with grey shapes for the words */
  const [opening, setOpening] = useState<string | null>(null)
  useEffect(() => {
    alertOpen.current = (m) => {
      setQuery('')
      setSmart([])
      setSel({ accountId: m.accountId, kind: 'folder', id: m.folder && m.folder !== 'scheduled' ? m.folder : 'inbox' })
      openFromAlert.current = m.id || null
      setAlertTick((t) => t + 1)
      if (!m.id) return
      setOpening(m.id)
      setSelectedId(null)
      setView('read')
    }
  })
  // Back pressed before it was there, or nothing came of it: the page is not kept waiting, and the mail does not jump up later.
  useEffect(() => {
    if (!opening) return
    const stop = () => {
      if (openFromAlert.current === opening) openFromAlert.current = null
      setOpening(null)
    }
    if (view !== 'read') return stop()
    const t = window.setTimeout(() => (stop(), setView('list')), 20_000)
    return () => window.clearTimeout(t)
  }, [opening, view])
  /** One mail (with its conversation) straight from Gmail, ahead of everything else. False when it could not be had. */
  const bringOne = useRef<(a: { action: string; accountId: string; messageId: string; threadId?: string }, known: boolean) => Promise<boolean>>(async () => false)
  useEffect(() => {
    bringOne.current = async (a, known) => {
      const gone = (text?: string) => {
        if (openFromAlert.current !== a.messageId) return false
        openFromAlert.current = null
        setOpening(null)
        setView('list')
        if (text) showToast(text)
        return false
      }
      if (known) return true // on this device: the row is there, and select() brings the rest
      try {
        // The folders' names are not waited for: they only matter for a mail with a label of its own.
        const names = Object.fromEntries((labelsRef.current[a.accountId] ?? []).map((l) => [l.id, l.name]))
        const read = (gs: GMessage[]) => gs.map((g) => toMessage(a.accountId, g, names)).filter((x): x is Message => x !== null)
        const got = read(a.threadId ? await getThreadFull(a.accountId, a.threadId) : [await getMessageFull(a.accountId, a.messageId.slice(a.accountId.length + 1))])
        const m = got.find((x) => x.id === a.messageId)
        if (!m) return gone('That mail is no longer here.')
        mergeIn(got)
        if (!a.threadId) void loadThread(m, true, true)
        if (a.action === 'open' && m.folder !== 'inbox') alertOpen.current(m)
        return true
      } catch (e) {
        if (messagesRef.current.some((x) => x.id === a.messageId)) return true // it came with the list meanwhile
        return gone(e instanceof GmailError && e.status === 404 ? 'That mail is no longer here.' : 'Could not open this message. Please try again.')
      }
    }
  })

  /** "Mark as read" on a Windows alert: the same as marking it read in the list (also in Gmail). */
  const alertRead = useRef<(id: string) => void>(() => {})
  useEffect(() => {
    const handle = (a: { action: string; accountId: string; messageId: string; threadId?: string }) => {
      if (a.action === 'inbox') return alertOpen.current({ accountId: a.accountId, id: '' })
      const m = messagesRef.current.find((x) => x.id === a.messageId)
      if (a.action === 'open') {
        // Its page opens now; the mail is fetched by itself, not found by looking through whole mailboxes (that took 12 s, 2026-12-26).
        alertOpen.current({ accountId: a.accountId, id: a.messageId, folder: m?.folder })
        void bringOne.current(a, !!m)
      } else if (a.action === 'read') {
        if (m) alertRead.current(m.id)
        else void bringOne.current(a, false).then((got) => got && window.setTimeout(() => alertRead.current(a.messageId), 50))
      }
    }
    // A newer Windows app has been downloaded: say so, with "Restart now" (otherwise it installs when Pivot Mail is next closed).
    // Registered before the alert clicks, because the app sends this as soon as the page says it is ready.
    desktop()?.onUpdateReady?.((v) =>
      showToast(`Pivot Mail ${v} is ready. It installs when Pivot Mail restarts.`, { kind: 'info', sticky: true, action: { label: 'Restart now', onClick: () => desktop()?.restartToUpdate?.() } }),
    )
    desktop()?.onMailAction?.((a) => handle(a))
    // A tapped alert on a phone: "<mailbox>:<mail>", or only the mailbox. In the address when the tap started Pivot Mail.
    const tapped = (v: string, threadId?: string) => {
      const [acc, mail] = v.split(':')
      if (!acc || !/^[0-9a-f-]{36}$/i.test(acc)) return
      if (!mail) setView('list')
      handle(mail ? { action: 'open', accountId: acc, messageId: v, threadId } : { action: 'inbox', accountId: acc, messageId: '' })
    }
    const q = new URLSearchParams(location.search)
    const start = q.get('open')
    if (start) {
      const thread = q.get('t') ?? undefined
      q.delete('open')
      q.delete('t')
      history.replaceState(history.state, '', `${location.pathname}${q.size > 0 ? `?${q.toString()}` : ''}${location.hash}`)
      tapped(start, thread)
    }
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { pivot?: string; open?: string; thread?: string } | null
      if (d?.pivot === 'open' && typeof d.open === 'string') tapped(d.open, d.thread || undefined)
    }
    navigator.serviceWorker?.addEventListener('message', onMsg)
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg)
  }, [showToast])

  /**
   * New-mail alert. In the Windows app: a real Windows alert like Outlook's (initials picture, sender, subject, first line,
   * mailbox, Open / Mark as read). Elsewhere, or if Windows cannot show it: the browser's simpler alert.
   */
  const notifyNewMail = useCallback(async (accountId: string, fresh: Message[], mailbox: string) => {
    const one = fresh[0]
    if (!one) return
    // Our own chime stands in for the system sound (the alert is then made silent so the two never play together).
    const chime = soundPrefs().mail && playSound('mail')
    const app = desktop()
    if (app?.notifyMail) {
      const shown =
        fresh.length === 1
          ? await app.notifyMail({ kind: 'one', accountId, messageId: one.id, sender: one.from.name || one.from.email, subject: one.subject, preview: (one.body || '').replace(/\s+/g, ' ').slice(0, 200), mailbox, silent: chime }, { name: one.from.name, email: one.from.email })
          : await app.notifyMail({ kind: 'many', accountId, count: fresh.length, mailbox, silent: chime, lines: fresh.slice(0, 3).map((m) => ({ sender: m.from.name || m.from.email, subject: m.subject })) }, { name: mailbox, email: mailbox })
      if (shown) return
    }
    if (alertsOn()) return // this phone gets it from the server, also while the page is closed
    if (fresh.length === 1) platform.notify(one.from.name || one.from.email || 'New mail', one.subject || '(no subject)', () => alertOpen.current(one), chime)
    else platform.notify(`${fresh.length} new messages`, fresh.map((m) => m.from.name || m.from.email).slice(0, 3).join(', '), () => alertOpen.current({ ...one, id: '' }), chime)
  }, [])

  const awaited = useRef(new Awaited())
  const applyChanges = useCallback(
    async (accountId: string, r: Changes) => {
      const labels = await ensureLabels(accountId)
      const names = Object.fromEntries(labels.map((l) => [l.id, l.name]))
      const now = stamp()
      const fresh = (i: string) => now - (recentlyChanged.current.get(`${accountId}:${i}`) ?? 0) < 8000

      if (r.deleted.size > 0) {
        const ids = new Set([...r.deleted].map((i) => `${accountId}:${i}`))
        setMessages((prev) => prev.filter((m) => !ids.has(m.id)))
        void platform.cache.remove([...ids])
      }

      const known = new Map(messagesRef.current.filter((m) => m.accountId === accountId).map((m) => [m.id, m]))
      const updates = new Map<string, string[]>()
      const fetchIds: string[] = []
      for (const [i, v] of r.labels) {
        const id = `${accountId}:${i}`
        if (known.has(id)) {
          if (!fresh(i)) updates.set(id, v.labelIds)
        } else if (r.added.has(i) || v.labelIds.includes('INBOX')) fetchIds.push(i)
      }
      if (updates.size > 0) {
        const next: Message[] = []
        const dropped: string[] = []
        for (const [id, lids] of updates) {
          const m = known.get(id)
          const changed = m ? applyLabelIds(m, lids, names) : null
          if (changed) next.push(changed)
          else dropped.push(id)
        }
        if (dropped.length > 0) {
          for (const id of dropped) goneIds.current.add(id)
          setMessages((prev) => prev.filter((m) => !dropped.includes(m.id)))
        }
        mergeIn(next)
      }

      let added: Message[] = []
      if (fetchIds.length > 0) {
        const got = await getMetadataMany(accountId, fetchIds, fetchIds.length <= 40) // (new mail goes first)
        awaited.current.settle(accountId, fetchIds, new Set(got.map((g) => g.id)), r, stamp())
        added = got.map((g) => toMessage(accountId, g, names)).filter((x): x is Message => x !== null)
        mergeIn(added)
        lastSynced.current.delete(`${accountId}/folder/inbox`)
      }

      // The conversation on screen picks up new replies at once.
      const open = messagesRef.current.find((m) => m.id === selectedIdRef.current)
      if (open && open.accountId === accountId && added.some((m) => m.threadId === open.threadId)) void loadThread(open, true)

      // Alert for new unread mail in the Inbox, not for what we sent ourselves.
      const me = realAccountsRef.current.find((x) => x.id === accountId)?.email
      // Ignored conversations: new mail in them goes straight to Deleted Items, with no alert.
      const ign = loadIgnored()
      const muted = [...new Set(added.filter((m) => m.folder === 'inbox' && ign[`${accountId}/${m.threadId}`]).map((m) => m.threadId))]
      // Blocked senders: new mail from them goes to Junk Email.
      const junked = added.filter((m) => m.folder === 'inbox' && !muted.includes(m.threadId) && isBlockedSender(m.from.email))
      if (junked.length > 0) {
        const jid = new Set(junked.map((m) => m.id))
        setMessages((prev) => prev.map((m) => (jid.has(m.id) ? { ...m, folder: 'junk' } : m)))
        void Promise.all(junked.map((m) => labelsOn(accountId, [m.id.slice(accountId.length + 1)], ['SPAM'], ['INBOX']).catch(() => undefined)))
      }
      if (muted.length > 0) {
        setMessages((prev) => prev.map((m) => (m.accountId === accountId && muted.includes(m.threadId) && m.folder === 'inbox' ? { ...m, folder: 'deleted' } : m)))
        void Promise.all(muted.map((t) => moveThread(accountId, t, 'inbox', 'deleted').catch(() => undefined)))
      }
      const fresh2 = added.filter((m) => m.folder === 'inbox' && m.unread && m.from.email !== me && !known.has(m.id) && !muted.includes(m.threadId) && !isBlockedSender(m.from.email))
      if (fresh2.length > 0) void notifyNewMail(accountId, fresh2, me ?? '')
    },
    [ensureLabels, mergeIn, loadThread, notifyNewMail],
  )

  const pollAccount = useCallback(
    async (a: AuthAccount) => {
      await tracked.current.get(a.id)
      let start = historyIds.current.get(a.id)
      if (!start) {
        start = (await getProfile(a.id)).historyId
        lost.current.add(a.id)
        setHistory(a.id, start)
        return
      }
      const r = await fetchChanges(a.id, start)
      await stored.current.get(a.id) // a change to a mail this device holds must find it
      if (r === 'expired') {
        // Gmail no longer remembers that point: read the open folders again from scratch.
        lost.current.add(a.id)
        setHistory(a.id, (await getProfile(a.id)).historyId)
        lastSynced.current.clear()
        freshened.current.clear() // nothing can be assumed: re-read the newest mail of every folder
        const s = selRef.current
        void syncTarget(s, true)
        return
      }
      const again = awaited.current.join(a.id, r, stamp()) // new mail Gmail could not hand over at the last look
      const changed = again || r.added.size + r.deleted.size + r.labels.size > 0
      // The folders themselves: every five minutes, or at once when a mail carries one that is not known here yet.
      const names = new Set((labelsRef.current[a.id] ?? []).map((l) => l.id))
      const strange = [...r.labels.values()].some((v) => v.labelIds.some((i) => i.startsWith('Label_') && !names.has(i)))
      if (strange) await askLabels(a.id).catch(() => undefined)
      else if (Date.now() - (labelsAt.current[a.id] ?? 0) > 300_000) void askLabels(a.id).catch(() => undefined)
      if (changed) await applyChanges(a.id, r)
      if (r.latestId !== start) setHistory(a.id, r.latestId)
      if (changed || inboxUnreadStale.current) {
        const l = await getLabel(a.id, 'INBOX')
        setInboxUnread((u) => ({ ...u, [a.id]: l.messagesUnread ?? 0 }))
      }
    },
    [applyChanges, askLabels, setHistory, syncTarget],
  )
  const pollAll = useCallback(async () => {
    if (polling.current) return
    polling.current = true
    try {
      const list = realAccountsRef.current.filter((x) => x.status !== 'needs_reconnect')
      const results = await Promise.allSettled(list.map(pollAccount)) // all at once, and one mailbox in trouble does not hold up the others
      const bad = results.find((x) => x.status === 'rejected')
      if (bad) throw bad.reason
      inboxUnreadStale.current = false
      pollCount.current += 1
      // Cases change rarely: refresh about once a minute whatever the mail polling speed is.
      if (Date.now() - casesAt.current >= 60_000) {
        casesAt.current = Date.now()
        void loadCases()
      }
      // The line is back: the folder that failed meanwhile is not left waiting for its next turn.
      if (failStreak.current > 0 && again.current.tries > 0) {
        window.clearTimeout(again.current.timer)
        again.current.run?.()
      }
      failStreak.current = 0
      fellBehind('poll', false)
      if (!again.current.tries) setLastSync(new Date())
    } catch (e) {
      failStreak.current += 1
      if (failStreak.current >= 2) fellBehind('poll', true) // (one lost answer is made good 10 s later)
      if (e instanceof GmailError && e.status === SESSION_ENDED) setSim('expired')
      else if (e instanceof GmailError && e.status === 401) {
        /* the key is refreshed by the next call */
      } else if (failStreak.current >= 3) noteTrouble(e)
    } finally {
      polling.current = false
    }
  }, [pollAccount, loadCases, fellBehind, setLastSync])
  const pollRef = useRef(pollAll)
  useEffect(() => {
    pollRef.current = pollAll
  })

  // Every 5 s while the tab is open, 60 s when it is a hidden browser tab, backing off while Gmail is unreachable; at once on return or
  // reconnect. The Windows app keeps the 5 s pace while hidden in the tray: it is the mail program, and alerts must not wait a minute.
  useEffect(() => {
    if (!realMode || !hasReal) return
    let timer: number | undefined
    let last = 0
    const app = desktop() !== null
    const delay = () => Math.min(120_000, (app || document.visibilityState === 'visible' ? POLL_VISIBLE_MS : 60_000) * 2 ** Math.min(failStreak.current, 3))
    // One loop only, and it ends with this effect (sign-out, last mailbox removed): a check still running when that happens
    // finishes without scheduling another.
    let stopped = false
    let running = false
    const loop = async () => {
      if (stopped || running) return
      running = true
      last = stamp()
      try {
        await pollRef.current()
      } finally {
        running = false
      }
      if (!stopped) timer = window.setTimeout(() => void loop(), delay())
    }
    const wake = () => {
      if (running || stamp() - last < 4000) return
      window.clearTimeout(timer)
      void loop()
    }
    const onVis = () => document.visibilityState === 'visible' && wake()
    timer = window.setTimeout(() => void loop(), 50) // at once: what arrived while the app was closed is one short question away
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('online', wake)
    window.addEventListener('focus', wake)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('online', wake)
      window.removeEventListener('focus', wake)
    }
  }, [realMode, hasReal])

  // Usage figures for the administrator's page: active minutes, and the person's own mail counts measured in Gmail.
  useEffect(() => {
    if (!authUser) return
    return startHeartbeat()
  }, [authUser])
  useEffect(() => {
    if (!realMode || !hasReal) return
    const run = () => {
      const ids = realAccountsRef.current.filter((x) => x.status === 'active').map((x) => x.id)
      if (ids.length > 0) void reportMailStats(ids).catch(() => undefined)
    }
    const first = window.setTimeout(run, 8000)
    const every = window.setInterval(run, 30 * 60_000)
    // How long answers take: well after opening, a little at a time, and only while Pivot Mail is on screen.
    let next = 0
    const answers = async () => {
      const boxes = realAccountsRef.current.filter((x) => x.status === 'active')
      const more = document.visibilityState === 'visible' && navigator.onLine ? await reportAnswers(boxes) : true
      if (next >= 0) next = window.setTimeout(() => void answers(), more ? 45_000 : 20 * 60_000)
    }
    next = window.setTimeout(() => void answers(), 40_000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(every)
      window.clearTimeout(next)
      next = -1
    }
  }, [realMode, hasReal])

  // Real mail: fetch whenever another folder (or mailbox) is opened.
  const selKey = `${sel.accountId}|${sel.kind}|${sel.id}`
  // Where a search looks: starts as the open folder, changed under the search box; a new folder starts over.
  const [scopePick, setScopePick] = useState<{ key: string; v: SearchIn } | null>(null)
  const searchIn: SearchIn = scopePick?.key === selKey ? scopePick.v : defaultSearchIn()
  const setSearchIn = (v: SearchIn) => setScopePick({ key: selKey, v })
  /** Is this message in the place the search looks (the open folder, or the scope chosen under the search box)? */
  const inSearchScope = useCallback(
    (m: Message): boolean => {
      if (searchIn === 'all') return m.folder !== 'deleted'
      if (searchIn !== 'here') return m.folder === searchIn
      if (sel.kind === 'case') return m.folder !== 'deleted' && m.subject.includes(sel.id)
      if (sel.kind === 'label') return inLabel(m) && m.labels.includes(sel.id)
      return m.folder === sel.id
    },
    [searchIn, sel],
  )
  useEffect(() => {
    if (!realMode || !hasReal) return
    const [accountId, kind, id] = selKey.split('|') as [string, FolderSel['kind'], string]
    // A short delay also absorbs rapid folder switching.
    const t = window.setTimeout(() => void syncTarget({ accountId, kind, id } as FolderSel), 120)
    return () => window.clearTimeout(t)
  }, [realMode, hasReal, selKey, syncTarget])

  /**
   * The official signature of each mailbox, from Pivot OS (as its /signature page gives it). Used automatically when the
   * person has not set up a signature of their own on this computer, and always offered in the signature list (kept
   * up to date: a new job title in Pivot OS reaches every mailbox by itself). Remembered for an instant start.
   */
  const [osSigs, setOsSigs] = useStored<Record<string, OsSignaturePerson[]>>('pm.ossigs', {}, isOsSigs)
  const realIds = realAccounts?.map((x) => x.id).join(',') ?? ''
  // Contacts for the To box and @-mentions: the people in this person's own mail first, then their company directory and saved
  // Google contacts. (The sample list stays for the demo only.)
  const [people, setPeople] = useState<Contact[]>([])
  useEffect(() => {
    if (!realMode || !realIds) return
    let live = true
    const ids = realIds.split(',')
    void Promise.all(ids.map((id) => listPeople(id).catch(() => []))).then((lists) => {
      if (live) setPeople(mergeContacts(...lists.map((l) => l.map((p) => ({ name: p.name || p.email.split('@')[0]!, email: p.email, company: p.email.split('@')[1] })))))
    })
    return () => {
      live = false
    }
  }, [realMode, realIds])
  useEffect(() => {
    if (!realMode) {
      setContactPool(null)
      return
    }
    // Signed in: never the sample people, not even for the first moment.
    if (!hasContactPool()) setContactPool(people)
    // A few seconds after mail stops arriving, not on every message (a first sync brings thousands).
    const t = window.setTimeout(() => {
      const mine = (realAccountsRef.current ?? []).map((a) => a.email)
      setContactPool(mergeContacts(contactsFromMail(messagesRef.current, mine), people))
    }, 1500)
    return () => window.clearTimeout(t)
  }, [realMode, messages, people])
  useEffect(() => {
    if (!realMode || !realIds) return
    let live = true
    // Tried again a few times: one failure at start used to mean mail without the official signature all day, unnoticed.
    void (async () => {
      for (const pause of [0, 3000, 15_000, 60_000]) {
        if (pause) await new Promise((r) => window.setTimeout(r, pause))
        if (!live) return
        const got = await fetchOsSignatures()
        if (got === null) continue
        if (live && Object.keys(got).length > 0) setOsSigs(got)
        return
      }
    })()
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realMode, realIds])
  const accounts = useMemo<Account[]>(
    () =>
      accountList.map((a) => {
        const s = sigStore[a.id]
        const people = osSigs[a.id] ?? []
        const official: Signature[] = people.flatMap((p) =>
          p.options.map((o) => ({ id: `os-${p.empId}-${o.key}`, name: people.length > 1 ? `Official · ${p.name} · ${o.label}` : `Official · ${o.label}`, body: SIG_HTML + o.html })),
        )
        const fresh = new Map(official.map((g) => [g.id, g]))
        // Not edited yet: the one signature the mailbox always had (or its default) becomes the only entry.
        const legacy = signatures[a.id] ?? a.signature
        let list: Signature[]
        let newId: string
        let replyId: string
        if (s) {
          // Their own set stays theirs; official entries in it are refreshed (or dropped when Pivot OS no longer has
          // them), and any new official ones are added to choose from.
          list = s.list.flatMap((g) => (g.id.startsWith('os-') && osSigs[a.id] ? (fresh.has(g.id) ? [fresh.get(g.id) as Signature] : []) : [g]))
          for (const g of official) if (!list.some((x) => x.id === g.id)) list.push(g)
          // A chosen official signature that has another number now (Pivot OS gives people new staff numbers) is still the official
          // one: before, the choice quietly became "No signature" (2026-12-30).
          const still = (id: string): string => (list.some((g) => g.id === id) ? id : id.startsWith('os-') ? ((official.find((g) => g.id.split('-').pop() === id.split('-').pop()) ?? official[0])?.id ?? '') : '')
          newId = still(s.newId)
          replyId = still(s.replyId)
        } else if (signatures[a.id] === undefined && official.length > 0) {
          // Nothing set up here (a real mailbox only carries its name as a stand-in): the official signature, on new
          // mail, replies and forwards.
          list = official
          newId = replyId = official[0]?.id ?? ''
        } else if (legacy.trim()) {
          list = [{ id: 'main', name: 'Main', body: legacy }, ...official]
          newId = replyId = 'main'
        } else {
          // Nothing set up here: the official signature, on new mail, replies and forwards.
          list = official
          newId = replyId = official[0]?.id ?? ''
        }
        return { ...a, signature: list.find((g) => g.id === newId)?.body ?? '', signatures: list, sigNew: newId, sigReply: replyId }
      }),
    [accountList, signatures, sigStore, osSigs],
  )
  const [accDlg, setAccDlg] = useState<AccountDialogState | null>(null)
  const addAccount = (n: NewAccount) => {
    const local = n.email.split('@')[0] ?? n.email
    const name = local.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    const co = COMPANIES.find((c) => c.id === n.company)
    const acc: Account = { id: `acc-${Date.now()}`, name, email: n.email, signature: `${name}\n${co?.name ?? ''}` }
    setAddedAccounts([...addedAccounts, acc])
    setAccDlg(null)
    setSel({ accountId: acc.id, kind: 'folder', id: 'inbox' })
    setSelectedId(null)
    showToast(`${n.email} added (preview, empty mailbox)`)
  }
  const removeAccount = (id: string) => {
    if (accountList.length <= 1) {
      setAccDlg(null)
      showToast('Keep at least one account')
      return
    }
    if (addedAccounts.some((x) => x.id === id)) setAddedAccounts(addedAccounts.filter((x) => x.id !== id))
    else setRemovedIds([...removedIds, id])
    setMessages((prev) => prev.filter((m) => m.accountId !== id))
    if (sel.accountId === id) {
      const first = accountList.find((x) => x.id !== id)
      if (first) setSel({ accountId: first.id, kind: 'folder', id: 'inbox' })
      setSelectedId(null)
    }
    setAccDlg(null)
    showToast('Account removed from this device')
  }
  const settingsValue = useMemo(
    () => ({
      colours: coloursOf(filters),
      font: { family: fontFamily, size: fontSize },
      logos,
    }),
    [filters, fontFamily, fontSize, logos],
  )

  /** Enter in the search box: Gmail's search runs at once (no waiting for the typing pause). */
  const [searchNowTick, setSearchNowTick] = useState(0)
  const commitSearch = useCallback(
    (q: string) => {
      setRecent([q, ...recent.filter((x) => x !== q)].slice(0, 8))
      setSearchNowTick((n) => n + 1)
    },
    [setRecent, recent],
  )
  const queryChips = useMemo(() => query.split(/\s+/).filter((t) => /^(from|to|subject|label|has|is):\S+/i.test(t)), [query])
  const removeChip = (tok: string) => setQuery(query.split(/\s+/).filter((t) => t && t !== tok).join(' '))

  const [folders, setFolders] = useStored<Record<string, string[]>>('pm.folders', Object.fromEntries(ACCOUNTS.map((x) => [x.id, [...LABELS]])), isFolderMap)
  /** Cases are found by the reference number in the subject, newest activity first. */
  const cases = useMemo(() => {
    if (realMode) {
      // Real mailboxes: the company's shared case list from the server, newest first.
      return Object.fromEntries(accountList.map((acc) => [acc.id, (casesDb ?? []).filter((c) => c.company === acc.company).map((c) => c.ref)])) as Record<string, string[]>
    }
    const out: Record<string, Map<string, string>> = {}
    for (const m of messages) {
      if (m.folder === 'deleted') continue
      for (const ref of m.subject.match(/\bP[ST]\d{7}\b/g) ?? []) {
        const map = (out[m.accountId] ??= new Map<string, string>())
        if ((map.get(ref) ?? '') < m.date) map.set(ref, m.date)
      }
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v.entries()].sort((x, y) => y[1].localeCompare(x[1])).map(([r]) => r)])) as Record<string, string[]>
  }, [messages, realMode, accountList, casesDb])
  const caseNames = useMemo(() => (realMode ? Object.fromEntries((casesDb ?? []).map((c) => [c.ref, c.client])) : undefined), [realMode, casesDb])
  /** Real mailboxes show their Gmail labels as folders; the preview keeps its own list. */
  const foldersView = useMemo<Record<string, string[]>>(
    () => (realMode ? Object.fromEntries(Object.entries(labelsByAccount).map(([id, ls]) => [id, ls.filter((l) => l.type === 'user' && !isMark(l.name)).map((l) => l.name)])) : folders),
    [realMode, labelsByAccount, folders],
  )
  const [folderDlg, setFolderDlg] = useState<FolderDialogState | null>(null)
  /** `name`: the folder it is about; for a new one, the folder it goes into. */
  const folderAction = (accountId: string, action: 'new' | 'rename' | 'delete', name?: string) =>
    setFolderDlg(action === 'new' ? { mode: 'new', accountId, inside: name } : { mode: action, accountId, name: name ?? '' })
  const lastName = (path: string) => path.slice(path.lastIndexOf('/') + 1)
  /** A folder just made or moved is in sight: the ones it stands in are open. */
  const opened = (acc: string, path: string) => {
    for (let i = path.indexOf('/'); i > 0; i = path.indexOf('/', i + 1)) setFolderOpen(acc, path.slice(0, i), true)
  }
  /** Real mailboxes: folders are Gmail labels. */
  const submitFolderReal = async (value: string) => {
    const dlg = folderDlg
    if (!dlg) return
    setFolderDlg(null)
    const acc = dlg.accountId
    const labels = labelsRef.current[acc] ?? []
    try {
      if (dlg.mode === 'new') {
        const l = await createLabel(acc, value)
        takeLabels(acc, [...(labelsRef.current[acc] ?? labels), { id: l.id, name: l.name ?? value, type: 'user' }])
        opened(acc, value)
        showToast(`Folder “${lastName(value)}” created`)
      } else if (dlg.mode === 'rename') {
        if (value === dlg.name) return
        const many = labels.filter((l) => isInside(l.name, dlg.name)).length
        if (many > 5) showToast(`Renaming ${many + 1} folders…`)
        takeLabels(acc, await renameFolder(acc, labels, dlg.name, value))
        opened(acc, value)
        showToast(lastName(value) === lastName(dlg.name) ? `“${lastName(value)}” moved` : `Renamed to “${lastName(value)}”`)
      } else {
        const left = await deleteFolder(acc, labels, dlg.name)
        const here = sel.kind === 'label' && sel.accountId === acc && movedPath(sel.id, dlg.name, '') !== sel.id
        takeLabels(acc, left)
        if (here) setSelectedId(null)
        showToast(left.some((l) => movedPath(l.name, dlg.name, '') !== l.name) ? 'Gmail did not delete every folder. Please try again.' : `Folder “${lastName(dlg.name)}” deleted. No mail was deleted.`)
      }
    } catch {
      showToast('Gmail did not accept that change. Please try again.')
    }
  }
  const submitFolder = (value: string) => {
    if (realMode) {
      void submitFolderReal(value)
      return
    }
    const dlg = folderDlg
    if (!dlg) return
    const list = folders[dlg.accountId] ?? []
    if (dlg.mode === 'new') {
      setFolders({ ...folders, [dlg.accountId]: [...list, value] })
      opened(dlg.accountId, value)
      showToast(`Folder “${lastName(value)}” created`)
    } else if (dlg.mode === 'rename') {
      if (value !== dlg.name) {
        const to = (x: string) => movedPath(x, dlg.name, value)
        setFolders({ ...folders, [dlg.accountId]: list.map(to) })
        setMessages((prev) => prev.map((m) => (m.accountId === dlg.accountId && m.labels.some((l) => to(l) !== l) ? { ...m, labels: m.labels.map(to) } : m)))
        foldersMoved(dlg.accountId, new Map(list.map((x) => [x, to(x)])))
        opened(dlg.accountId, value)
        if (sel.kind === 'label' && sel.accountId === dlg.accountId) setSel({ ...sel, id: to(sel.id) })
        showToast(lastName(value) === lastName(dlg.name) ? `“${lastName(value)}” moved` : `Renamed to “${lastName(value)}”`)
      }
    } else {
      const stays = (x: string) => x !== dlg.name && !isInside(x, dlg.name)
      setFolders({ ...folders, [dlg.accountId]: list.filter(stays) })
      setMessages((prev) => prev.map((m) => (m.accountId === dlg.accountId && !m.labels.every(stays) ? { ...m, labels: m.labels.filter(stays) } : m)))
      if (sel.kind === 'label' && sel.accountId === dlg.accountId && !stays(sel.id)) {
        setSel({ accountId: dlg.accountId, kind: 'folder', id: 'inbox' })
        setSelectedId(null)
      }
      showToast(`Folder “${lastName(dlg.name)}” deleted. No mail was deleted.`)
    }
    setFolderDlg(null)
  }

  const [now] = useState(() => new Date())
  const liveQuery = query.trim()
  const liveKey = `${liveQuery}\u0000${selKey}\u0000${searchIn}`
  const liveOn = realMode && liveQuery !== '' && liveSearch !== null && liveSearch.key === liveKey
  const liveKeyRef = useRef(liveKey)
  useEffect(() => {
    liveKeyRef.current = liveKey
  }, [liveKey])
  /** Adds results to the current search. A slow answer for words typed earlier arrives too late to count and is ignored. */
  const addLiveHits = useCallback((key: string, ids: Iterable<string>) => {
    if (key !== liveKeyRef.current) return
    setLiveSearch((cur) => ({ key, ids: new Set([...(cur?.key === key ? cur.ids : []), ...ids]) }))
  }, [])
  /**
   * Windows app: everything stored on this computer is searched the moment a word is typed (well under a second, any age the
   * computer holds). Gmail's own search below still runs and adds anything not stored here.
   */
  useEffect(() => {
    if (!realMode || liveQuery === '') return
    let cancelled = false
    const t = window.setTimeout(() => {
      const [, kind] = selKey.split('|')
      const targets = kind === 'all' ? realAccountsRef.current.map((x) => x.id) : [accountId]
      const found = platform.cache.search(targets, liveQuery)
      if (!found) return
      void found.then((hits) => {
        if (cancelled) return
        // The same places Gmail searches (the scope under the search box).
        const inScope = hits.filter(inSearchScope)
        if (inScope.length === 0) return
        addStored(inScope)
        addLiveHits(liveKey, inScope.map((m) => m.id))
      })
    }, 80)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [realMode, liveQuery, liveKey, accountId, inSearchScope, selKey, addLiveHits, addStored])
  /** Real mail: Gmail's own search (any age). Results appear as they arrive; until then the loaded mail is filtered locally. */
  const lastTick = useRef(0)
  useEffect(() => {
    if (!realMode || liveQuery === '') {
      setDeepFor(null)
      return
    }
    setDeepFor(liveKey)
    // A search for words typed earlier stops fetching as soon as the words change (it used to keep fetching up to 100
    // messages' headers, spending Gmail's speed budget, for a search nobody was waiting for — audit 2026-11-23).
    let cancelled = false
    const now = searchNowTick !== lastTick.current
    lastTick.current = searchNowTick
    const t = window.setTimeout(() => {
      const acc = accountId
      const [, kind, id = ''] = selKey.split('|')
      const folderQ: Record<string, string> = { ...GMAIL_SCOPE, deleted: 'in:trash' }
      const scopeQ = searchIn === 'all' ? '' : searchIn !== 'here' ? GMAIL_SCOPE[searchIn] : kind === 'label' ? `label:"${id}"` : kind === 'folder' ? (folderQ[id] ?? '') : ''
      const ids = new Set<string>()
      const targets = selKey.split('|')[1] === 'all' ? realAccountsRef.current.map((x) => x.id) : [acc]
      void Promise.all(
        targets.map(async (accountId2) => {
          const labels = await ensureLabels(accountId2)
          const known = new Map(messagesRef.current.filter((m) => m.accountId === accountId2).map((m) => [m.id, m]))
          await syncQuery({
            accountId: accountId2,
            query: { q: `${liveQuery} ${scopeQ}`.trim() },
            known,
            labelNames: Object.fromEntries(labels.map((l) => [l.id, l.name])),
            cap: 100,
            // Results already on this computer are shown as they are; only mail not seen before is fetched.
            refreshNewest: 0,
            now: true,
            isCancelled: () => cancelled,
            onIds: (all) => {
              for (const id of all) if (known.has(id)) ids.add(id)
              // Nothing known yet: keep the quick local results on screen until Gmail's first matches arrive (no blank list).
              if (ids.size > 0) addLiveHits(liveKey, ids)
            },
            onBatch: (ms) => {
              mergeIn(ms)
              for (const m of ms) ids.add(m.id)
              addLiveHits(liveKey, ids)
            },
          })
        }),
      )
        .then(() => {
          if (!cancelled) addLiveHits(liveKey, ids)
        })
        .catch(() => {
          if (!cancelled) showToast('Gmail search is not available right now. Showing mail already loaded.')
        })
        .finally(() => {
          if (!cancelled) setDeepFor((k) => (k === liveKey ? null : k))
        })
    }, now ? 0 : 300)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [realMode, liveQuery, liveKey, accountId, searchIn, selKey, ensureLabels, mergeIn, showToast, addLiveHits, searchNowTick])

  /**
   * Messages of the open folder or label, before search and smart filters. While typing, the filtering runs a beat behind
   * the keys (useDeferredValue), so the search box never lags on a large mailbox.
   */
  const listQuery = useDeferredValue(query)
  useEffect(() => {
    listQueryRef.current = listQuery
  }, [listQuery])
  const stopWarm = useRef<(() => void) | null>(null)
  const warmSearch = useCallback(() => {
    stopWarm.current?.()
    stopWarm.current = warmSearchText(messagesRef.current)
  }, [])
  useEffect(() => () => stopWarm.current?.(), [])
  // What the last search ruled out, so typing more letters only looks at what matched before (util.ts: narrows).
  const scopeMemo = useRef(newSearchMemo())
  const rowsMemo = useRef(newSearchMemo())
  const scope = useMemo(() => {
    const searching = listQuery.trim() !== ''
    const parsed = searching ? parseQuery(listQuery) : null
    if (parsed) prepareMemo(scopeMemo.current, parsed)
    const windowStart = new Map((realAccounts ?? []).map((a) => [a.id, new Date(now.getTime() - (a.syncWindowDays ?? 90) * 86_400_000).toISOString()]))
    const usual = new Date(now.getTime() - 90 * 86_400_000).toISOString()
    const local = (m: Message): boolean => {
      // Real mail: a folder shows the indexed window only; older mail is reached by search. A search also shows older mail
      // already on this computer (it used to be hidden until Gmail answered).
      if (realMode && !searching && sel.kind !== 'case' && sel.kind !== 'label' && m.folder !== 'drafts') {
        if (m.date < (windowStart.get(m.accountId) ?? usual)) return false
      }
      if (sel.kind === 'all') return searching ? inSearchScope(m) : m.folder === sel.id
      if (m.accountId !== accountId) return false
      if (searching) return inSearchScope(m)
      if (sel.kind === 'case') return m.folder !== 'deleted' && m.subject.includes(sel.id)
      return sel.kind === 'folder' ? m.folder === sel.id : inLabel(m) && m.labels.includes(sel.id)
    }
    return messages.filter((m) => {
      // Gmail's matches, plus what matches here: part of a word ("PS26007") matches here but not in Gmail, and those
      // results used to vanish the moment Gmail answered (audit 2026-11-23).
      if (liveOn) return (liveSearch !== null && liveSearch.ids.has(m.id)) || (parsed !== null && local(m) && matchesMemo(m, parsed, scopeMemo.current))
      return local(m)
    })
  }, [messages, accountId, sel, inSearchScope, listQuery, liveOn, liveSearch, realMode, realAccounts, now])
  /** For the greeting beside the list (a computer, nothing open). Counted when the mail changes, not at every drawing of the screen. */
  const homeCounts = useMemo(() => {
    const ids = new Set(accountList.map((a) => a.id))
    const n = { flagged: 0, drafts: 0 }
    if (wide) for (const m of messages) if ((m.folder === 'drafts' || (m.folder === 'inbox' && m.flagged)) && ids.has(m.accountId)) n[m.folder === 'drafts' ? 'drafts' : 'flagged']++
    return n
  }, [messages, accountList, wide])
  // (the phone has no row of filters with numbers)
  const smartCounts = useMemo(() => {
    const n: Partial<Record<FilterKey, number>> = {}
    if (wide) for (const m of scope) {
      for (const d of SMART) if (d.test(m, now)) n[d.id] = (n[d.id] ?? 0) + 1
      if (m.colour) n[m.colour] = (n[m.colour] ?? 0) + 1
    }
    return n
  }, [scope, now, wide])
  const toggleSmart = (k: FilterKey) => {
    setStay(null)
    setSmart((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]))
  }

  // (only while a filter is on: otherwise opening a mail would sort the whole list again for nothing)
  const keepOn = stay !== null && stay.query === listQuery && (smart.length > 0 || listQuery.trim() !== '')
  const keepRow = keepOn ? stay.id : null
  const keepWas = keepOn ? stay.was : null
  const rows = useMemo<Row[]>(() => {
    const parsed = parseQuery(listQuery)
    prepareMemo(rowsMemo.current, parsed)
    const active = new Set(smart)
    const stays = keepRow ? messages.filter((m) => m.id === keepRow || m.id === keepWas) : []
    const keep = (m: Message) => stays.some((x) => m.accountId === x.accountId && (threaded ? m.threadId === x.threadId : m.id === x.id))
    const blank = listQuery.trim() === ''
    const inScope = scope.filter((m) => ((liveOn || blank || matchesMemo(m, parsed, rowsMemo.current)) && filterMatches(m, active, now)) || keep(m))
    inScope.sort((a, b) => (!!a.pinned === !!b.pinned ? newestFirst(a, b) : a.pinned ? -1 : 1))
    if (!threaded) return inScope.map((msg) => ({ msg, count: 1, unread: msg.unread }))
    // Two steps (mailbox, then conversation) rather than one joined key: joining text for every mail was the slowest part of a change.
    const boxes = new Map<string, Map<string, { row: Row; all: Message[] }>>()
    const out: Row[] = []
    for (const msg of inScope) {
      let box = boxes.get(msg.accountId)
      if (!box) boxes.set(msg.accountId, (box = new Map()))
      const t = box.get(msg.threadId)
      if (!t) {
        const row: Row = { msg, count: 1, unread: msg.unread }
        box.set(msg.threadId, { row, all: [] })
        out.push(row)
      } else {
        t.row.count += 1
        t.row.unread = t.row.unread || msg.unread
      }
    }
    // The whole conversation (Outlook: the arrow on a row lists each mail of it, sent replies too, newest first).
    for (const m of messages) if (m.folder !== 'deleted') boxes.get(m.accountId)?.get(m.threadId)?.all.push(m)
    for (const box of boxes.values()) for (const { row, all } of box.values()) if (all.length > 1) row.kids = all.sort(newestFirst)
    return out
  }, [scope, listQuery, smart, now, threaded, liveOn, messages, keepRow, keepWas])

  // The row's newest message changes when a reply arrives; the conversation stays selected.
  const selectedRow = useMemo(() => {
    const exact = rows.find((r) => r.msg.id === selectedId)
    if (exact || !selectedId || !threaded) return exact
    const was = messages.find((m) => m.id === selectedId)
    return was ? rows.find((r) => r.msg.accountId === was.accountId && r.msg.threadId === was.threadId) : undefined
  }, [rows, selectedId, threaded, messages])
  const pickedRows = useMemo(() => picked.filter((id) => rows.some((r) => r.msg.id === id)), [picked, rows])
  const multi = pickedRows.length > 1
  const thread = useMemo<Message[]>(() => {
    if (!selectedRow) return []
    if (!threaded) return [selectedRow.msg]
    // One mail picked from under its conversation's row: the reading pane shows that mail alone.
    if (single && single === selectedId) {
      const one = messages.find((m) => m.id === single)
      // (An emoji reaction is not a mail of its own: it shows as a chip on the mail it answers, so open the whole conversation.)
      if (one && !one.reaction) return [one]
    }
    return messages
      .filter((m) => m.threadId === selectedRow.msg.threadId && m.accountId === selectedRow.msg.accountId)
      .sort(oldestFirst)
  }, [selectedRow, threaded, messages, single, selectedId])

  // The rows either side of the mail being read are fetched early once the selection has settled (arrow keys, clicks).
  useEffect(() => {
    if (!realMode || !selectedRow) return
    const i = rows.findIndex((r) => r.msg.id === selectedRow.msg.id)
    if (i < 0) return
    const t = window.setTimeout(() => {
      for (const k of [i + 1, i - 1]) {
        const r = rows[k]
        if (r) prefetch(r.msg)
      }
    }, 180)
    return () => window.clearTimeout(t)
  }, [selectedRow, rows, realMode, prefetch])

  // The mails at the top of the list are what a person opens next: once things are quiet they are fetched one after the other, so that a
  // tap shows the words at once (Minhaj, 2026-12-26). Behind everything else, each once in five minutes, and not when the phone saves data.
  const quiet = realMode && online && looked && !syncing && listQuery.trim() === ''
  const topMails = quiet ? rows.slice(0, 8).filter((r) => r.msg.folder !== 'drafts' && !isWhole(r.msg)).map((r) => r.msg.id).join(' ') : ''
  useEffect(() => {
    if (!topMails || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    let live = true
    const t = window.setTimeout(async () => {
      for (const id of topMails.split(' ')) {
        const m = messagesRef.current.find((x) => x.id === id)
        if (!live || document.visibilityState === 'hidden') return
        if (m) await prefetch(m)
      }
    }, 700)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [topMails, prefetch])

  const totalUnread = useMemo(() => (realMode ? Object.values(inboxUnread).reduce((s, n) => s + n, 0) : messages.filter((m) => m.unread && m.folder === 'inbox').length), [messages, realMode, inboxUnread])
  // Only a real inbox (or the #demo sample) counts: on the sign-in screen the sample mail must not put a number on the tab or taskbar.
  const badgeCount = realMode || entered ? totalUnread : 0
  useEffect(() => platform.setBadge(badgeCount), [badgeCount])

  const select = useCallback(
    (id: string) => {
      parkCompose()
      openFromAlert.current = null // something else was picked
      setOpening(null)
      setSelectedId(id)
      setSingle(null)
      setPicked([])
      anchorId.current = id
      setView('read')
      const row = rows.find((r) => r.msg.id === id)
      if (row && realMode) {
        void loadThread(row.msg)
        // Opening a conversation reads it, in Gmail as well.
        const unread = messages.filter((m) => m.unread && (threaded ? m.threadId === row.msg.threadId : m.id === id) && m.accountId === row.msg.accountId)
        if (unread.length > 0) {
          const before = unread.map((m) => ({ ...m }))
          const set = new Set(unread.map((m) => m.id))
          touch([...set])
          // Gmail is told at once; the list (thousands of mails) follows after the page has begun to move.
          afterPaint(() => setMessages((prev) => prev.map((m) => (set.has(m.id) ? { ...m, unread: false } : m))))
          const acc = row.msg.accountId
          const call = threaded ? modifyThread(acc, row.msg.threadId, [], ['UNREAD']) : modifyMessages(acc, [gid(row.msg)], [], ['UNREAD'])
          void call.catch(() => setMessages((prev) => prev.map((m) => before.find((b) => b.id === m.id) ?? m)))
        }
      } else if (row) {
        const ids = messages.filter((m) => m.unread && (threaded ? m.threadId === row.msg.threadId : m.id === id) && m.accountId === row.msg.accountId).map((m) => m.id)
        if (ids.length > 0) patch(ids, { unread: false }, false)
      }
    },
    [rows, messages, threaded, patch, realMode, loadThread, touch],
  )

  /** One mail from the list under a conversation row: shown alone, and read (only that mail). */
  const openOne = useCallback(
    (id: string) => {
      const m = messages.find((x) => x.id === id)
      if (!m) return
      parkCompose()
      setSelectedId(id)
      setSingle(id)
      setPicked([])
      anchorId.current = id
      setView('read')
      if (realMode) void loadThread(m)
      if (m.unread) {
        if (realMode) {
          touch([id])
          setMessages((prev) => prev.map((x) => (x.id === id ? { ...x, unread: false } : x)))
          void modifyMessages(m.accountId, [gid(m)], [], ['UNREAD']).catch(() => setMessages((prev) => prev.map((x) => (x.id === id ? { ...x, unread: true } : x))))
        } else patch([id], { unread: false }, false)
      }
    },
    [messages, realMode, loadThread, touch, patch],
  )

  // A clicked alert waits until its Inbox is on screen, then opens the message like a click on its row (loads it, marks it read).
  useEffect(() => {
    const id = openFromAlert.current
    if (!id) return
    const target = messages.find((m) => m.id === id)
    const row = rows.find((r) => r.msg.id === id || (target && r.msg.accountId === target.accountId && r.msg.threadId === target.threadId))
    if (!row) return
    openFromAlert.current = null
    setOpening(null)
    select(row.msg.id)
  }, [alertTick, rows, messages, select])

  /** A new message opening over one being written: the one being written is kept as a draft (Composer onDisplaced). */
  const displacing = useRef(false)
  /** The message being written fills the reading pane (not the small floating window) */
  const composeDocked = useRef(false)
  /**
   * Another mail or folder clicked while a message is being written in the reading pane: as in Outlook, the message goes to
   * Drafts and the clicked mail shows (Minhaj 2026-12-01: it used to stay over the reading pane and hide what was clicked).
   * A message moved to the small floating window stays open.
   */
  const parkCompose = () => {
    if (!composeOpen.current || !composeDocked.current) return
    displacing.current = true
    composerExit('close')
    setCompose(null)
  }
  const openCompose = useCallback(
    (init?: Partial<ComposeInit>) => {
      displacing.current = composeOpen.current
      setComposeKey((k) => k + 1)
      setCompose({ accountId, to: '', cc: '', bcc: '', subject: '', body: '', attachments: [], ...init, key: init?.key ?? newKey() })
    },
    [accountId],
  )

  /** Messages being prepared (files read, message built) before they reach the outbox */
  const preparing = useRef(0)

  /* ---------- "Open in new window": a mail being written moves to a window of its own (Outlook's pop-out) ---------- */
  const popKey = useMemo(() => (typeof location !== 'undefined' ? (location.hash.match(/^#compose=([\w-]+)$/)?.[1] ?? null) : null), [])
  const popOpened = useRef(false)
  useEffect(() => {
    if (!popKey) return
    document.body.classList.add('compose-only')
    document.title = 'New message'
    return () => document.body.classList.remove('compose-only')
  }, [popKey])
  useEffect(() => {
    if (!popKey || popOpened.current || accountList.length === 0) return
    popOpened.current = true
    let init: ComposeInit | null = null
    try {
      init = JSON.parse(localStorage.getItem(`pm.popout.${popKey}`) ?? 'null') as ComposeInit | null
      localStorage.removeItem(`pm.popout.${popKey}`)
    } catch {
      init = null
    }
    openCompose(init ?? {})
  }, [popKey, accountList.length, openCompose])
  // The mail was sent or closed: the window has done its job.
  useEffect(() => {
    if (!popKey || !popOpened.current || compose !== null) return
    // Only once nothing is left to do: it used to close after 1.5 s whatever happened, so a mail with files still being read was
    // lost, and a send or a save to Drafts was cut off half way (2026-12-22).
    let over = false // the mail was refused and is open again: the window stays
    let quiet = 0
    const look = async () => {
      const busy = preparing.current > 0 || saving() || (await allJobs()).some((j) => j.attempts > 0 && !j.lastError)
      if (over) return
      quiet = busy ? 0 : quiet + 1
      if (quiet > 5) window.close()
      else window.setTimeout(() => void look(), 250)
    }
    void look()
    return () => {
      over = true
    }
  }, [popKey, compose])
  const popOutCompose = (d: ComposeInit) => {
    if (d.attachments.some((a) => a.file instanceof File)) {
      showToast('Open in a new window before adding files from this computer.')
      return
    }
    const key = `p${stamp()}`
    try {
      localStorage.setItem(`pm.popout.${key}`, JSON.stringify(d))
    } catch {
      showToast('This mail is too large to move to a new window.')
      return
    }
    const w = window.open(`${location.pathname}${location.search}#compose=${key}`, '_blank', 'popup=yes,width=980,height=800')
    if (!w) {
      localStorage.removeItem(`pm.popout.${key}`)
      showToast('The browser blocked the new window. Allow pop-ups for this site.')
      return
    }
    // It lives in the other window now: "New mail" here must not bring it back.
    poppedOut.current = d.key ?? null
    composerExit('close')
    setCompose(null)
  }
  const poppedOut = useRef<string | null>(null)

  const [unsub, setUnsub] = useState<Message | null>(null)

  /* ---------- Translate, Read aloud, Immersive reader (ReadTools.tsx) ---------- */
  const [translations, setTranslations] = useState<Record<string, Translation>>({})
  const [reading, setReading] = useState<{ title: string; stop: () => void } | null>(null)
  const [immersive, setImmersive] = useState<Message | null>(null)
  /** What a mail says, without the quoted history below it. */
  const readableText = (m: Message) => (splitQuotedText(m.body).main || m.body).trim()
  const translateMsg = async (m: Message, to?: string) => {
    const text = readableText(m)
    if (!text) return showToast('Nothing to translate in this mail.')
    setTranslations((t) => ({ ...t, [m.id]: 'busy' }))
    const from = guessLang(text)
    const target = to ?? targetFor(from)
    const put = (v: Translation | null) =>
      setTranslations((t) => {
        if (!t[m.id]) return t // closed meanwhile
        const n = { ...t }
        if (v) n[m.id] = v
        else delete n[m.id]
        return n
      })
    let why = `Pivot Mail translates Arabic and English. This mail looks ${langName(from)}.`
    let out: string | null = null
    if (canTranslate(from, target)) {
      let shown = -1
      out = await translateOwn(text, from, target, (mb) => {
        if (Math.round(mb) !== shown) put({ mb: (shown = Math.round(mb)) })
      }).catch(() => null)
      if (out === null) why = online ? "Couldn't translate on this computer." : 'You are offline. The translator is fetched the first time.'
    }
    if (out === null) out = await translateHere(text, from, target)
    if (out !== null) return put({ text: out, from, to: target })
    put(null)
    showToast(why, {
      kind: 'info',
      sticky: true,
      action: { label: 'Open Google Translate', onClick: () => window.open(googleTranslateUrl(text, target), '_blank', 'noopener,noreferrer') },
    })
  }
  const readAloud = (m: Message) => {
    reading?.stop()
    const text = readableText(m)
    if (!text) return
    const lang = guessLang(text)
    let stopFn = () => undefined as void
    stopFn = speak(sentences(`${m.from.name || m.from.email}. ${m.subject}. ${text}`), lang, 1, () => undefined, () => setReading(null))
    setReading({ title: m.subject, stop: stopFn })
  }

  /**
   * Send something small in answer to a mail, straight away (no composer): a Gmail emoji reaction, or a meeting answer.
   * Real mailboxes only; the conversation is reloaded so the answer shows.
   */
  const sendSmall = async (m: Message, build: (acc: AuthAccount) => Parameters<typeof buildMime>[0]): Promise<boolean> => {
    const acc = realAccountsRef.current.find((a) => a.id === m.accountId)
    if (!acc) return false
    if (!online) {
      showToast('You are offline. Try again when you are back online.')
      return false
    }
    try {
      await sendRaw(acc.id, toRaw(buildMime(build(acc))), m.threadId)
      void loadThread(m, true, true)
      return true
    } catch {
      showToast("Couldn't send. Try again.")
      return false
    }
  }
  const replyHeaders = (m: Message) => ({ inReplyTo: m.rfcId || undefined, references: [m.rfcRefs, m.rfcId].filter(Boolean).join(' ') || undefined })
  const reSubject = (s: string) => (/^re:/i.test(s) ? s : `Re: ${s}`)

  const reactTo = async (m: Message, emoji: string): Promise<boolean> => {
    if (!realMode) {
      setMessages((prev) => [...prev, { ...m, id: `react-${stamp()}`, folder: 'sent', from: { name: 'You', email: m.to[0]?.email ?? '' }, to: [m.from], cc: [], reaction: emoji, rfcId: undefined, rfcInReplyTo: m.rfcId, date: new Date().toISOString(), unread: false, attachments: [], calendar: undefined }])
      return true
    }
    return sendSmall(m, (acc) => ({
      from: { name: acc.name, email: acc.email },
      to: [m.from],
      cc: [],
      bcc: [],
      subject: reSubject(m.subject),
      text: `${emoji}\n\n${acc.name || acc.email} reacted to your message.`,
      html: `<p style="font-size:24px;margin:0">${emoji}</p><p>${escapeHtml(acc.name || acc.email)} reacted to your message.</p>`,
      attachments: [],
      reaction: emoji,
      ...replyHeaders(m),
    }))
  }

  const invite = {
    load: async (m: Message): Promise<string | null> => {
      const c = m.calendar
      if (!c) return null
      if (c.text) return c.text
      if (!c.attachmentId || !realMode) return null
      try {
        const bytes = await getAttachmentBytes(m.accountId, m.id.slice(m.accountId.length + 1), c.attachmentId)
        return new TextDecoder().decode(bytes)
      } catch {
        return null
      }
    },
    answer: async (m: Message, inv: Invite, a: Answer): Promise<boolean> => {
      if (!inv.organizer) {
        showToast('This invitation names no organiser to answer.')
        return false
      }
      if (!realMode) {
        showToast(`${ANSWER_WORD[a]} · answer sent`)
        return true
      }
      const org = inv.organizer
      const ok = await sendSmall(m, (acc) => {
        const ics = buildReply(inv, { email: acc.email, name: acc.name }, a)
        const word = ANSWER_WORD[a]
        return {
          from: { name: acc.name, email: acc.email },
          to: [{ name: org.name, email: org.email }],
          cc: [],
          bcc: [],
          subject: `${word}: ${inv.summary}`,
          text: `${acc.name || acc.email} has ${word.toLowerCase()} this meeting${a === 'TENTATIVE' ? ' tentatively' : ''}.`,
          html: `<p>${escapeHtml(acc.name || acc.email)} has ${a === 'TENTATIVE' ? 'tentatively accepted' : word.toLowerCase()} this meeting.</p>`,
          attachments: [],
          calendarReply: ics,
          ...replyHeaders(m),
        }
      })
      if (ok) showToast(`${ANSWER_WORD[a]} · answer sent to ${org.name || org.email}`)
      return ok
    },
    save: (_m: Message, text: string, inv: Invite) => {
      platform.saveBlob(new Blob([text], { type: 'text/calendar' }), `${inv.summary.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'meeting'}.ics`)
      showToast('Saved. Open the file to add it to your calendar.')
    },
  }
  /** For the sender card: the mail held here with a person, and the reference numbers it is about. */
  const personInfo = (email: string): PersonInfo => {
    const e = email.toLowerCase()
    const withThem = messagesRef.current.filter((m) => m.from.email.toLowerCase() === e || m.to.some((p) => p.email.toLowerCase() === e) || (m.cc ?? []).some((p) => p.email.toLowerCase() === e))
    const sorted = [...withThem].sort(newestFirst)
    const refs: string[] = []
    for (const m of sorted) for (const r of m.subject.match(/\bP[ST]\d{7}\b/g) ?? []) if (!refs.includes(r)) refs.push(r)
    return { count: new Set(withThem.map((m) => m.id)).size, last: sorted.find((m) => m.from.email.toLowerCase() === e)?.date, refs }
  }
  const m_name = (m: Message) => m.from.name || m.from.email
  const [when, setWhen] = useState<{ mode: WhenMode; rowIds: string[] } | null>(null)
  /** Messages on their way to Gmail right now ("Sending…" shows while there are any). Sending is instant: no undo wait (Minhaj, 2026-11-22). */
  const [sendingCount, setSendingCount] = useState(0)
  const parseAddrs = (s: string): Person[] =>
    s
      .split(/[;,\n]/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => ({ name: displayName(bareAddress(t)), email: bareAddress(t) }))

  /** A message record from what was typed in the composer. */
  const fromCompose = (d: ComposeInit, id: string, folder: FolderId, extra: Partial<Message> = {}): Message => {
    const acc = accountList.find((x) => x.id === d.accountId) ?? (accountList[0] as Account)
    return {
      id,
      threadId: id,
      accountId: acc.id,
      folder,
      labels: [],
      from: { name: acc.name, email: acc.email },
      to: parseAddrs(d.to),
      cc: parseAddrs(d.cc),
      bcc: parseAddrs(d.bcc),
      subject: d.subject.trim() || '(no subject)',
      body: htmlToPlain(d.body),
      html: d.body,
      date: new Date().toISOString(),
      unread: false,
      flagged: false,
      attachments: d.attachments,
      ...(d.reply ? { rfcInReplyTo: d.reply.messageId, rfcRefs: folder === 'drafts' ? d.reply.references : undefined } : {}),
      ...extra,
    }
  }
  const upsert = (m: Message) => setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev.map((x) => (x.id === m.id ? m : x)) : [m, ...prev]))

  /** Gmail: attachments up to 25 MB together; the whole message as sent up to 35 MB (Gmail API maximum). */
  const MAX_FILES_BYTES = 25 * 1024 * 1024
  const MAX_MESSAGE_BYTES = 35 * 1024 * 1024
  /** Everything the composer holds, as the raw email Gmail sends. */
  const outgoing = async (d: ComposeInit, acc: AuthAccount, lenient = false, messageId?: string, date?: Date, draftKey?: string): Promise<string> => {
    const files: OutAttachment[] = []
    let total = 0
    // Files forwarded from another mail are fetched from Gmail all at once, not one after another.
    await Promise.all(d.attachments.filter((at) => !(at.file instanceof File) && at.source).map((at) => ensureBytes(at).catch(() => undefined)))
    for (const at of d.attachments) {
      let bytes: Uint8Array
      if (at.file instanceof File) bytes = new Uint8Array(await at.file.arrayBuffer())
      else if (at.source) {
        await ensureBytes(at)
        bytes = mockBytes(at)
      } else if (lenient) continue
      else throw new Error(`reattach:${at.name}`)
      total += bytes.length
      files.push({ name: at.name, mime: at.mime, bytes })
    }
    if (total > MAX_FILES_BYTES) throw new Error('toolarge')
    const inlineOut = extractInlineImages(outgoingHtml(withFont(arabicFontOff(d.body), settingsValue.font)))
    return toRaw(
      buildMime({
        from: { name: acc.name, email: acc.email },
        to: parseRecipients(d.to),
        cc: parseRecipients(d.cc),
        bcc: parseRecipients(d.bcc),
        subject: d.subject.trim() || '(no subject)',
        html: inlineOut.html,
        inline: inlineOut.images,
        text: htmlToPlain(d.body, true),
        attachments: files,
        inReplyTo: d.reply?.messageId || undefined,
        references: d.reply?.references || undefined,
        messageId,
        draftKey,
        importance: d.importance,
        date,
        replyTo: d.replyTo?.trim() ? parseRecipients(d.replyTo) : undefined,
        readReceiptTo: d.readReceipt ? { name: acc.name, email: acc.email } : undefined,
      }),
    )
  }
  const sendError = (e: unknown): string => {
    const msg = e instanceof Error ? e.message : ''
    if (msg.startsWith('reattach:')) return `Please attach “${msg.slice(9)}” again, then send.`
    if (msg === 'toolarge') return 'Over Gmail\'s 25 MB limit.'
    if (msg === 'no account') return 'This mailbox is no longer connected.'
    if (msg === SEND_UNCONFIRMED) return 'Gmail did not confirm the send. Check Sent before sending again.'
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'You are offline.'
    // The number tells us why next time (2026-11-22: a bare "could not send" left no way to find the cause).
    if (e instanceof GmailError && e.status > 0) return `Gmail could not send the message (error ${e.status}).`
    return 'Gmail could not send the message.'
  }

  /* ---------- the outbox (src/outbox.ts): every send is stored first, then sent, retried until Gmail has it ---------- */
  const [outbox, setOutbox] = useState<OutJob[]>([])
  const outboxRef = useRef<OutJob[]>([])
  const [outboxActive, setOutboxActive] = useState(false)
  /** Mails with Undo send still being put together (reading large files takes a moment) */
  const [heldBuilding, setHeldBuilding] = useState(0)
  const refreshOutbox = useCallback(async () => {
    const jobs = await allJobs()
    outboxRef.current = jobs
    for (const j of jobs) if (j.d.draftId) sentDrafts.current.set(j.d.draftId, j.d.key ?? '')
    // The copy made for our server, while it is not known to have it yet.
    for (const j of jobs) if (j.away && !awayRef.current.some((x) => x.messageId === j.messageId)) sentDrafts.current.set(`${j.accountId}:${j.away.gmailId}`, j.d.key ?? '')
    setOutbox(jobs)
  }, [])

  /** Tells the server log about a send that was refused or keeps failing (numbers only; best effort, never in the way). */
  const reportSendProblem = (job: OutJob, e: unknown, refused: boolean) => {
    const code = e instanceof GmailError ? e.status : 0
    const why = e instanceof GmailError ? e.reason || e.message : e instanceof Error ? e.name : 'unknown'
    void fetch('/api/activity', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'sendproblem', code, stage: job.stage, attempts: job.attempts + 1, refused, why }), keepalive: true }).catch(() => undefined)
  }

  /** Gmail refused this message for good: only a person can fix it (address, size, content). Busy, offline, a lost answer: not. */
  const refusedForGood = (e: unknown): boolean =>
    e instanceof GmailError && e.status >= 400 && e.status < 500 && ![401, 403, 408, 429, SESSION_ENDED].includes(e.status)

  const sentNow = (job: OutJob, sent: { id: string; threadId: string }) => {
    mergeIn([fromCompose(job.d, `${job.accountId}:${sent.id}`, 'sent', { threadId: sent.threadId, loaded: true })])
    if (job.d.followUpDays) setFollowUps([...followUps(), { accountId: job.accountId, threadId: sent.threadId, subject: job.d.subject || '(no subject)', to: job.d.to, sentAt: Date.now(), dueAt: Date.now() + job.d.followUpDays * 86_400_000 }])
    setMessages((prev) => (prev.some((m) => m.id === `outq:${job.id}`) ? prev.filter((m) => m.id !== `outq:${job.id}`) : prev))
    lastSynced.current.delete(`${job.accountId}/folder/sent`)
    showToast('Message sent')
  }

  /** Did this message ever have a copy in Gmail's Drafts? */
  const mayHaveDraft = (j: OutJob): boolean => Boolean(j.away || j.gmailDraftId || j.d.draftTried || keptDraft(j.d.key) || saving(j.d.key))

  /** A message is on its way: its draft leaves the list at once, and stays away while Gmail is still removing it. */
  const hideDraft = (d: ComposeInit) => {
    const ids = [d.draftId, ((k) => k && `${k.accountId}:${k.messageId}`)(keptDraft(d.key))].filter((x): x is string => Boolean(x))
    for (const id of ids) sentDrafts.current.set(id, d.key ?? '')
    const gone = messagesRef.current.filter((m) => ids.includes(m.id) || (d.gmailDraftId && m.gmailDraftId === d.gmailDraftId)).map((m) => m.id)
    for (const id of gone) sentDrafts.current.set(id, d.key ?? '')
    if (ids.length + gone.length === 0) return
    setMessages((prev) => prev.filter((m) => !sentDrafts.current.has(m.id)))
    void platform.cache.remove([...new Set([...ids, ...gone])])
  }

  /** It did not go: the message opens again exactly as it was, and its draft may be shown again. */
  const reopen = (d: ComposeInit) => {
    for (const [id, key] of sentDrafts.current) if (key === (d.key ?? '')) sentDrafts.current.delete(id)
    openCompose({ ...d, draftId: d.draftId ?? `u-${stamp()}`, unsent: true })
  }

  /** The message is in Sent: every copy of it in Drafts goes (the one it was opened from, and any whose save lost its answer). */
  const removeDrafts = async (job: OutJob) => {
    const { d } = job
    // A save still on its way would put the draft back after it was removed.
    if (!(await settled(d.key))) throw new Error('still saving')
    const k = keptDraft(d.key)
    hideDraft({ ...d, gmailDraftId: k?.id ?? job.gmailDraftId })
    const all = new Map<string, string>()
    if (job.gmailDraftId) all.set(job.gmailDraftId, job.draftAccountId ?? job.accountId)
    if (k) all.set(k.id, k.accountId)
    if (d.key && all.size === 0) for (const a of new Set([job.accountId, job.draftAccountId ?? job.accountId])) for (const x of await findDrafts(a, d.key)) all.set(x.id, a)
    if (job.away && job.stage === 'draft' && !job.offered) all.set(job.away.draftId, job.accountId) // sent from here after all: the copy made for the server goes
    if (job.offered && job.away) all.delete(job.away.draftId) // the scheduled mail itself stays
    for (const [id, a] of all) await deleteDraft(a, id).catch((e: unknown) => {
      if (!(e instanceof GmailError && e.status === 404)) throw e
    })
    if (d.key) setKept(d.key, null)
  }

  /** One job, one step: send it (or confirm Gmail already has it), then remove the draft it came from. */
  const outboxStep = async (first: OutJob): Promise<void> => {
    let job = first
    const acc = realAccountsRef.current.find((x) => x.id === job.accountId)
    if (!acc) {
      if (realAccountsRef.current.length === 0) {
        await putJob({ ...job, nextAt: Date.now() + 10_000 }) // mailboxes not loaded yet
        return
      }
      await removeJob(job.id)
      showToast(`${sendError(new Error('no account'))} Your message is open again.`)
      reopen(job.d)
      return
    }
    if (job.stage === 'draft') {
      try {
        await removeDrafts(job)
      } catch (e) {
        console.warn('[outbox] draft not removed yet', e)
        const attempts = job.attempts + 1
        if (attempts < 12) {
          await putJob({ ...job, attempts, nextAt: Date.now() + retryDelay(attempts) })
          return
        }
        showToast('Sent. The old draft is still in Drafts — delete it.')
      }
      await removeJob(job.id)
      return
    }
    // Our server may have this one: it goes from here only when the server says it will not send it.
    if (job.offered) {
      const s = await withdrawSend({ messageId: job.messageId })
      if (s === null || s === 'sending') {
        await putJob({ ...job, nextAt: Date.now() + 60_000 })
        return
      }
      if (s === 'sent' || s === 'gone' || s === 'failed') {
        // Sent there; or it stayed in Gmail's Drafts, and the person is told by the list from the server.
        await removeJob(job.id)
        void loadAway()
        return
      }
      job = { ...job, offered: undefined, attempts: 1 } // given back: Gmail is asked first, then it is sent from here
    }
    // Counted BEFORE the request: if the page closes while it is on its way, the next try asks Gmail first (never twice).
    const tried = job.attempts > 0
    const attempts = job.attempts + 1
    const started = { ...job, attempts, nextAt: Date.now() + retryDelay(attempts) }
    // (a full device: kept in memory, as putJob does)
    const still = await updateJob(job.id, started).catch(() => putJob(started).then(() => true))
    if (!still) return // taken back this very moment
    try {
      // A large message went through Gmail's upload address, whose answer the browser cannot read: it is looked for longer.
      const sent = (tried ? await findSentByMessageId(acc.id, job.messageId, job.raw.length > 4_000_000 ? 10 : 3, job.raw.length > 4_000_000 ? 3000 : 2000) : null) ?? (await sendRaw(acc.id, job.raw, job.threadId, job.messageId))
      sentNow(job, sent)
      if (mayHaveDraft(job)) await putJob({ ...job, stage: 'draft', sentId: sent.id, sentThreadId: sent.threadId, raw: '', attempts: 0, nextAt: 0 })
      else await removeJob(job.id)
    } catch (e) {
      console.warn('[outbox] send step failed', e)
      if (refusedForGood(e)) {
        reportSendProblem(job, e, true)
        await removeJob(job.id)
        showToast(`${sendError(e)} Your message is open again.`)
        reopen(job.d)
        return
      }
      // The connection dropped or Gmail hiccuped (no answer, or a server error): the message may be in Gmail already. Asked
      // at once (a few seconds), so the person sees "Message sent" now rather than at the next try.
      if (!(e instanceof GmailError) || e.status >= 500) {
        const found = await findSentByMessageId(acc.id, job.messageId, 3, 2000).catch(() => null)
        if (found) {
          sentNow(job, found)
          if (mayHaveDraft(job)) await putJob({ ...job, stage: 'draft', sentId: found.id, sentThreadId: found.threadId, raw: '', attempts: 0, nextAt: 0 })
          else await removeJob(job.id)
          return
        }
      }
      // Busy, offline, a lost answer, the sign-in needs renewing: it stays and goes by itself (the status card says so).
      if ((attempts === 3 || attempts % 20 === 0) && navigator.onLine !== false) reportSendProblem(job, e, false)
      await putJob({ ...job, attempts, nextAt: Date.now() + retryDelay(attempts), lastError: sendError(e) })
      if (e instanceof GmailError && e.status === SESSION_ENDED) setSim('expired')
    }
  }

  const loadAway = async (): Promise<void> => {
    const turn = awayTurn.current
    const list = await fetchAway()
    if (!list) return
    if (turn !== awayTurn.current) return loadAway() // something was scheduled or taken off meanwhile: this answer is old
    for (const x of list.filter((s) => s.status === 'failed' || s.status === 'gone')) {
      seenSend(x.id)
      if (x.status === 'failed') showToast(`A scheduled mail was not sent${x.reason === 'reconnect' ? ' (reconnect the mailbox)' : ''}. It is in Drafts.`, { kind: 'error', sticky: true })
      else showToast('A scheduled mail was not sent: its draft was deleted.', { kind: 'info', sticky: true })
    }
    const live = list.filter((s) => s.status === 'waiting' || s.status === 'sending')
    // Off the list without a word: sent, or cancelled on another device. Gmail knows which; until it has said so the mail stays
    // under Scheduled, so that one already sent never stands in Drafts to be sent again.
    const left = awayRef.current.filter((x) => !list.some((s) => s.id === x.id) && realAccountsRef.current.some((a) => a.id === x.accountId))
    const unsure: AwaySend[] = []
    for (const acc of new Set(left.map((x) => x.accountId))) {
      const mine = left.filter((x) => x.accountId === acc)
      try {
        const got = await getMetadataMany(acc, mine.map((x) => x.gmailId))
        const drafts = new Set(got.filter((g) => g.labelIds?.includes('DRAFT')).map((g) => g.id))
        const gone = mine.filter((x) => !drafts.has(x.gmailId)).map((x) => `${acc}:${x.gmailId}`)
        if (gone.length > 0) dropGone(gone)
      } catch {
        unsure.push(...mine)
      }
    }
    if (turn !== awayTurn.current) return loadAway()
    keepAway([...live, ...unsure])
    // Scheduled on another device: the draft may not be on this one yet.
    const missing = live.filter((x) => realAccountsRef.current.some((a) => a.id === x.accountId) && !messagesRef.current.some((m) => m.id === `${x.accountId}:${x.gmailId}`))
    for (const acc of new Set(missing.map((x) => x.accountId))) {
      const names = Object.fromEntries((labelsRef.current[acc] ?? []).map((l) => [l.id, l.name]))
      const got = await getMetadataMany(acc, missing.filter((x) => x.accountId === acc).map((x) => x.gmailId)).catch(() => [])
      mergeIn(got.map((g) => toMessage(acc, g, names)).filter((x): x is Message => x !== null))
    }
  }
  const loadAwayRef = useRef(loadAway)
  useEffect(() => {
    loadAwayRef.current = loadAway
  })
  useEffect(() => {
    if (!realMode || !realAccounts) return
    const run = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) void loadAwayRef.current()
    }
    run()
    void refreshAlerts()
    const t = window.setInterval(run, 60_000)
    document.addEventListener('visibilitychange', run)
    return () => {
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', run)
    }
  }, [realMode, realAccounts])

  /**
   * Send later: the finished message is saved as a Gmail draft and our server is told when to send it, so it goes with Pivot
   * Mail closed. True: the server has it. Otherwise it stays in the outbox here (and is offered again later).
   */
  const handOver = async (id: string): Promise<boolean> =>
    (await exclusively(async () => {
      let job = (await allJobs()).find((j) => j.id === id)
      const acc = realAccountsRef.current.find((x) => x.id === job?.accountId)
      if (!job || !acc || !job.scheduledFor || job.stage !== 'send' || job.attempts > 0 || !job.raw) return false
      // Too close to its time: it goes from here.
      if (!job.offered && Date.parse(job.scheduledFor) - Date.now() < 90_000) return false
      if (!job.away) {
        const made = await createDraft(acc.id, job.raw, job.threadId).catch(async (e: unknown) => {
          if (e instanceof GmailError && e.status > 0 && e.status < 500) throw e
          return await findDraftByMessageId(acc.id, job?.messageId ?? '') // the answer was lost, perhaps not the draft
        })
        if (!made) return false
        job = { ...job, away: { draftId: made.id, gmailId: made.message.id, threadId: made.message.threadId } }
        await putJob(job)
      }
      const copy = job.away
      if (!copy) return false
      // Until the server has it, it is shown as waiting here; its copy in Gmail is not a draft of the person's.
      const mid = `${acc.id}:${copy.gmailId}`
      sentDrafts.current.set(mid, job.d.key ?? '')
      setMessages((prev) => (prev.some((m) => m.id === mid) ? prev.filter((m) => m.id !== mid) : prev))
      job = { ...job, offered: true }
      await putJob(job) // before asking: if the answer is lost, the server may have it
      const r = await offerSend({ accountId: acc.id, draftId: copy.draftId, gmailId: copy.gmailId, messageId: job.messageId, dueAt: job.scheduledFor ?? '' })
      if (r === null) return false
      if (r === 'refused' || r.status === 'cancelled') {
        // Not taken: the copy goes away again, and the message waits here as before.
        await deleteDraft(acc.id, copy.draftId).catch(() => undefined)
        await putJob({ ...job, offered: undefined, away: undefined })
        return false
      }
      keepAway([...awayRef.current.filter((x) => x.id !== r.id), r])
      if (r.status === 'waiting' || r.status === 'sending') mergeIn([fromCompose(job.d, mid, 'drafts', { threadId: copy.threadId, loaded: true, gmailDraftId: copy.draftId, sendAt: r.dueAt })])
      // What is left here: the draft it was written in goes, as after any send.
      if (job.gmailDraftId || job.d.draftTried || keptDraft(job.d.key) || saving(job.d.key)) await putJob({ ...job, stage: 'draft', raw: '', attempts: 0, nextAt: 0 })
      else await removeJob(job.id)
      return true
    }, `pivot-mail-later-${id}`).catch((e: unknown) => {
      console.warn('[later] not handed over yet', e)
      return null
    })) === true
  const handOverRef = useRef(handOver)
  useEffect(() => {
    handOverRef.current = handOver
  })
  // Scheduled while offline, or before this was possible: offered again every minute while Pivot Mail is open.
  useEffect(() => {
    if (!realMode || !realAccounts) return
    const run = async () => {
      if (navigator.onLine === false || preparing.current > 0) return
      let any = false
      for (const j of await allJobs()) if (j.scheduledFor && j.stage === 'send' && j.attempts === 0) any = (await handOverRef.current(j.id)) || any
      if (any) {
        await refreshOutbox()
        void drainRef.current()
      }
    }
    const first = window.setTimeout(() => void run(), 4000)
    const t = window.setInterval(() => void run(), 60_000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(t)
    }
  }, [realMode, realAccounts, refreshOutbox])

  /** Cancel or edit a mail our server holds. True: it is an ordinary draft again. */
  const takeOffSchedule = async (m: Message): Promise<boolean> => {
    const s = awayOf(m)
    if (!s) return true
    const st = await withdrawSend({ id: s.id })
    if (st === null) {
      showToast('No connection. It is still scheduled.', { kind: 'error' })
      return false
    }
    if (st === 'sent' || st === 'sending') {
      showToast('Already sent.')
      void loadAwayRef.current()
      return false
    }
    keepAway(awayRef.current.filter((x) => x.id !== s.id))
    return true
  }

  // The worker always runs the newest step (a step from an older render still saw the mailboxes before they loaded).
  const stepRef = useRef(outboxStep)
  useEffect(() => {
    stepRef.current = outboxStep
  })
  const draining = useRef(false)
  const drainOutbox = useCallback(async () => {
    if (draining.current || !realMode) return
    draining.current = true
    try {
      await exclusively(async () => {
        // Each step moves its job on (sent, removed, or tried again later), so this ends.
        for (let guard = 0; guard < 200; guard++) {
          const due = (await allJobs()).find((j) => j.nextAt <= Date.now())
          if (!due) break
          setOutboxActive(true)
          await stepRef.current(due)
          await refreshOutbox()
        }
        return null
      })
    } finally {
      draining.current = false
      setOutboxActive(false)
      await refreshOutbox()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realMode, refreshOutbox])
  const drainRef = useRef(drainOutbox)
  useEffect(() => {
    drainRef.current = drainOutbox
  })
  // Messages waiting from before (a closed page, a lost connection) go as soon as the mailboxes are known, then on a timer,
  // when the connection returns and when the window comes back.
  useEffect(() => {
    if (!realMode || !realAccounts) return
    void refreshOutbox().then(() => drainRef.current())
    const tick = window.setInterval(() => {
      if (outboxRef.current.length > 0) void drainRef.current()
    }, 5_000)
    const kick = () => void drainRef.current()
    // A phone puts an app to sleep soon after it is left: a mail still held by Undo send goes then, instead of waiting for the next visit.
    const away = () => {
      if (!document.hidden || matchMedia('(min-width: 900px)').matches) return kick()
      const held = outboxRef.current.filter(canTakeBack)
      void Promise.all(held.map((j) => updateJob(j.id, { nextAt: 0 }, canTakeBack))).then(kick)
    }
    const ping = (e: StorageEvent) => {
      if (e.key !== 'pm.outbox.ping') return
      void refreshOutbox().then(() => drainRef.current())
      void loadAwayRef.current()
    }
    window.addEventListener('storage', ping)
    window.addEventListener('online', kick)
    document.addEventListener('visibilitychange', away)
    return () => {
      window.clearInterval(tick)
      window.removeEventListener('storage', ping)
      window.removeEventListener('online', kick)
      document.removeEventListener('visibilitychange', away)
    }
  }, [realMode, realAccounts, refreshOutbox])
  // Real mailboxes: mail waiting to Send later shows in a Scheduled folder (kept only on this device, never in the cache).
  useEffect(() => {
    if (!realMode) return
    const held = outbox.filter((j) => j.scheduledFor && j.stage === 'send' && j.attempts === 0 && !away.some((x) => x.messageId === j.messageId))
    setMessages((prev) => {
      const others = prev.filter((m) => !m.id.startsWith('outq:'))
      if (held.length === 0 && others.length === prev.length) return prev
      return [...others, ...held.map((j) => fromCompose(j.d, `outq:${j.id}`, 'scheduled', { sendAt: j.scheduledFor }))]
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outbox, away, realMode])

  // Follow-up reminders on sent mail: when the day comes and nobody has replied in that conversation, say so.
  useEffect(() => {
    const check = () => {
      const list = followUps()
      if (list.length === 0) return
      const now = Date.now()
      const keep = list.filter((f) => {
        const replied = messagesRef.current.some((m) => m.threadId === f.threadId && m.folder !== 'sent' && m.folder !== 'drafts' && Date.parse(m.date) > f.sentAt)
        if (replied) return false
        if (f.dueAt > now) return true
        showToast(`No reply yet: “${f.subject}”`, {
          kind: 'info',
          sticky: true,
          action: { label: 'Open', onClick: () => { const m = messagesRef.current.find((x) => x.threadId === f.threadId); if (m) { setSel({ accountId: m.accountId, kind: 'folder', id: m.folder }); setSelectedId(m.id) } } },
        })
        platform.notify('No reply yet', f.subject)
        return false
      })
      if (keep.length !== list.length) setFollowUps(keep)
    }
    check()
    const t = window.setInterval(check, 60_000)
    return () => window.clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showToast])

  useEffect(() => {
    sendBusy.current = () => preparing.current > 0 || draining.current || outboxRef.current.some((j) => !isHeld(j))
  })
  const retryOutboxNow = async () => {
    // Not the ones waiting on purpose: a mail for tomorrow went today (found 2026-12-29).
    for (const j of await allJobs()) if (!isHeld(j)) await updateJob(j.id, { nextAt: 0 })
    await refreshOutbox()
    void drainOutbox()
  }
  // A browser tab closed while a message is still on its way: the browser asks first (the desktop app keeps running in the
  // tray, and its outbox goes on after a restart anyway).
  useEffect(() => {
    if (desktop()) return
    const onLeave = (e: BeforeUnloadEvent) => {
      if (preparing.current > 0 || outboxRef.current.some((j) => j.stage === 'send')) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [])

  /** Keep what was typed as a Gmail draft (created the first time, updated after that). If Gmail cannot keep it, the message opens again: closing never loses text. */
  const saveDraftReal = (dIn: ComposeInit, oldId?: string, openAgain = true): Promise<void> => {
    const key = dIn.key ?? newKey()
    // Noted before anything goes to Gmail: if the page closes now, the message still knows a draft of it may exist.
    markSlot(key, { draftTried: true })
    return inTurn(key, () => saveDraftNow({ ...dIn, key, draftTried: true }, key, oldId, openAgain, Boolean(dIn.draftTried)))
  }
  const saveDraftNow = async (d: ComposeInit, key: string, oldId: string | undefined, openAgain: boolean, triedBefore: boolean) => {
    const acc = realAccountsRef.current.find((x) => x.id === d.accountId)
    if (!acc) {
      showToast(openAgain ? 'Draft not saved. Your message is open again.' : 'Draft not saved.')
      if (openAgain) reopen(d)
      return
    }
    try {
      const raw = await outgoing(d, acc, true, undefined, undefined, key)
      const k = keptDraft(key) ?? (d.gmailDraftId ? { id: d.gmailDraftId, accountId: d.draftAccountId ?? acc.id, messageId: '' } : undefined)
      const create = async () => {
        // An earlier save ended without an answer: the draft it may have made is used, not doubled.
        const earlier = triedBefore ? (await findDrafts(acc.id, key))[0] : undefined
        if (earlier) return await updateDraft(acc.id, earlier.id, raw, d.reply?.threadId)
        try {
          return await createDraft(acc.id, raw, d.reply?.threadId)
        } catch (e) {
          // The answer was lost, not necessarily the draft: Gmail is asked, instead of making a second one.
          if (e instanceof GmailError && e.status > 0 && e.status < 500) throw e
          const have = (await findDrafts(acc.id, key))[0]
          if (!have) throw e
          return have
        }
      }
      // The draft was deleted elsewhere: saved as a new one. From was changed: a draft cannot move, so it is made again there.
      const saved =
        k && k.accountId === acc.id
          ? await updateDraft(acc.id, k.id, raw, d.reply?.threadId).catch((e: unknown) => {
              if (e instanceof GmailError && e.status === 404) return create()
              throw e
            })
          : await create()
      if (k && k.accountId !== acc.id) await deleteDraft(k.accountId, k.id).catch(() => showToast('The first draft is still in the other mailbox. Delete it from Drafts.'))
      setKept(key, { accountId: acc.id, id: saved.id, messageId: saved.message.id })
      // Safe in Gmail: the copy kept on this computer goes, or "New mail" would open the same message a second time.
      if (composeKeyRef.current !== key) clearSlot(key)
      else markSlot(key, { gmailDraftId: saved.id, draftAccountId: acc.id })
      const before = [oldId, k?.messageId ? `${k.accountId}:${k.messageId}` : undefined].filter((x): x is string => Boolean(x) && x !== `${acc.id}:${saved.message.id}`)
      for (const id of before) replaced(id, `${acc.id}:${saved.message.id}`)
      setMessages((prev) => prev.filter((x) => !before.includes(x.id)))
      if (before.length > 0) void platform.cache.remove(before)
      mergeIn([fromCompose(d, `${acc.id}:${saved.message.id}`, 'drafts', { threadId: saved.message.threadId, loaded: true, gmailDraftId: saved.id })])
      showToast('Draft saved in Gmail')
    } catch {
      showToast(openAgain ? 'Draft not saved. Your message is open again.' : 'Draft not saved. Kept on this computer.')
      if (openAgain) reopen(d)
    }
  }

  /**
   * Send: the message is built and stored in the outbox at once, then sent (no undo wait). It is safe from that moment: a
   * reload, a closed page or a lost connection only delays it. If it cannot even be built (a file to attach again, too big),
   * it opens again exactly as it was.
   */
  const sendNow = (dIn: ComposeInit, sendAt?: string) => {
    if (!sendAt) playSound('send')
    let d = dIn
    // Last check: garbled characters ("youâ€™re") never go to a client. Repaired and said (typed into the subject, or in a
    // template or an older draft, they would have gone as they were).
    {
      const b = fixMojibakeHtml(d.body)
      const sj = fixMojibake(d.subject)
      // Written-out black text (from a paste in an older draft or a template) follows the reader's theme instead.
      const inked = dropDefaultInk(b.html)
      if (inked !== d.body) d = { ...d, body: inked }
      if (b.fixed + sj.fixed > 0) {
        d = { ...d, body: inked, subject: sj.text }
        showToast(`Fixed ${b.fixed + sj.fixed} garbled character${b.fixed + sj.fixed === 1 ? '' : 's'} before sending.`)
      }
    }
    if (realMode) hideDraft(d)
    else if (d.draftId) setMessages((prev) => prev.filter((x) => x.id !== d.draftId))
    composerExit('send')
    setCompose(null)
    if (!realMode) {
      platform.storage.remove('pm.draft')
      upsert(fromCompose(d, `s-${stamp()}`, 'sent'))
      showToast('Message sent')
      return
    }
    // Send later waits in the outbox until its time; Undo send (Settings, off by default) holds every send a few seconds.
    const hold = sendAt ? 0 : undoSeconds()
    const mine: HeldSend = { id: '', d, building: true }
    if (hold > 0) {
      realUndo.current.push({ before: [], inverse: async () => undefined, send: mine })
      setHeldBuilding((n) => n + 1)
    }
    preparing.current += 1
    setSendingCount((n) => n + 1)
    void (async () => {
      try {
        const acc = realAccountsRef.current.find((x) => x.id === d.accountId)
        if (!acc) throw new Error('no account')
        // A proper Message-ID: unique, and ending in the sender's own domain (mail systems such as Outlook / Microsoft 365
        // distrust one without a real domain). The same one on every try: Gmail can be asked whether it has the message.
        const mid = `pm-${crypto.randomUUID()}@${acc.email.split('@')[1] ?? 'pivotmail.com'}`
        const raw = await outgoing(d, acc, false, mid, sendAt ? new Date(sendAt) : undefined)
        // Two of Gmail's limits: the files themselves up to 25 MB (checked in outgoing), and the message as sent up to 35 MB
        // (files grow by about a third when a mail is built). This used to compare the built message with 25 MB, so any
        // mail with more than ~18 MB of files was refused (2026-11-26: a 24 MB visa-documents file could not be sent).
        if (Math.floor((raw.length * 3) / 4) > MAX_MESSAGE_BYTES) throw new Error('toolarge')
        // Ctrl+Z while a large mail was still being put together.
        if (mine.cancelled) return void reopen(d)
        mine.id = mid
        const { unsent: _u, ...keep } = d
        const nextAt = sendAt ? Date.parse(sendAt) : hold > 0 ? Date.now() + hold * 1000 : 0
        await putJob({ id: mid, accountId: acc.id, raw, messageId: mid, threadId: d.reply?.threadId, gmailDraftId: d.gmailDraftId, draftAccountId: d.draftAccountId, d: keptDraft(d.key) || saving(d.key) ? { ...keep, draftTried: true } : keep, stage: 'send', attempts: 0, nextAt, createdAt: Date.now(), ...(sendAt ? { scheduledFor: sendAt } : hold > 0 ? { holdUntil: nextAt } : {}) })
        // The copy kept while writing is no longer needed: the outbox holds the message now.
        clearSlot(d.key)
        await refreshOutbox()
        mine.building = false
        if (mine.cancelled) return void (await takeBack(mid, d))
        const taken = sendAt ? await handOver(mid) : false
        if (taken) await refreshOutbox()
        // Another Pivot Mail window (the main one, when this mail was written in its own window) picks it up too.
        try {
          localStorage.setItem('pm.outbox.ping', String(Date.now()))
        } catch {
          /* storage blocked */
        }
        if (sendAt) showToast(taken ? `Scheduled for ${fmtWhen(sendAt)}` : `Scheduled for ${fmtWhen(sendAt)}. Keep Pivot Mail open: it could not be handed to the server yet.`)
        // Sent the moment the Undo seconds are over (the regular check runs only every few seconds).
        if (hold > 0) window.setTimeout(() => void drainRef.current(), hold * 1000 + 150)
        void drainOutbox()
      } catch (e) {
        showToast(`${sendError(e)} Your message is open again.`)
        reopen(d)
      } finally {
        mine.building = false
        if (hold > 0) setHeldBuilding((n) => Math.max(0, n - 1))
        preparing.current -= 1
        setSendingCount((n) => Math.max(0, n - 1))
      }
    })()
  }
  /** Undo send / Cancel send: the message is taken out of the outbox (if it has not gone yet) and opened again. */
  const takeBack = async (id: string, d: ComposeInit) => {
    const job = (await allJobs()).find((j) => j.id === id)
    if (!job || job.attempts > 0 || job.stage !== 'send') {
      showToast('Already sent.')
      return
    }
    if (job.offered) {
      const s = await withdrawSend({ messageId: job.messageId })
      if (s === null) return showToast('No connection. It is still scheduled.', { kind: 'error' })
      if (s === 'sent' || s === 'sending') {
        await removeJob(id)
        await refreshOutbox()
        return showToast('Already sent.')
      }
    }
    if (!(await takeJob(id))) return showToast('Already sent.', { kind: 'info' })
    if (job.away) await deleteDraft(job.accountId, job.away.draftId).catch(() => undefined)
    await refreshOutbox()
    setMessages((prev) => prev.filter((m) => m.id !== `outq:${id}`))
    reopen(d)
  }
  /** The Undo button on "Sending…": always the newest mail, whatever was done after it. */
  const undoSend = () => {
    const building = realUndo.current.filter((x) => x.send?.building && !x.send.cancelled).at(-1)?.send
    if (building) return void (building.cancelled = true)
    const j = outboxRef.current.filter(canTakeBack).at(-1)
    if (!j) return showToast('Already sent.', { kind: 'info' })
    realUndo.current = realUndo.current.filter((x) => x.send?.id !== j.id)
    void takeBack(j.id, j.d)
  }
  const scheduleSend = (d: ComposeInit, iso: string) => {
    if (realMode) {
      sendNow(d, iso)
      return
    }
    if (d.draftId) setMessages((prev) => prev.filter((x) => x.id !== d.draftId))
    upsert(fromCompose(d, `q-${stamp()}`, 'scheduled', { sendAt: iso }))
    composerExit('send')
    setCompose(null)
    showToast(`Scheduled for ${fmtWhen(iso)}`)
  }

  // Scheduled mail is sent and snoozed mail comes back when its time arrives.
  useEffect(() => {
    const tick = () => {
      if (realModeRef.current) return
      const n = stamp()
      const due = messagesRef.current.filter((m) => (m.folder === 'scheduled' && m.sendAt && Date.parse(m.sendAt) <= n) || (m.folder === 'snoozed' && m.snoozedUntil && Date.parse(m.snoozedUntil) <= n))
      if (due.length === 0) return
      setMessages((prev) =>
        prev.map((m) => {
          if (m.folder === 'scheduled' && m.sendAt && Date.parse(m.sendAt) <= n) return { ...m, folder: 'sent', date: m.sendAt, sendAt: undefined }
          if (m.folder === 'snoozed' && m.snoozedUntil && Date.parse(m.snoozedUntil) <= n) return { ...m, folder: 'inbox', unread: true, snoozedUntil: undefined }
          return m
        }),
      )
      const back = due.filter((m) => m.folder === 'snoozed').length
      if (back > 0) showToast(`${back} snoozed message${back === 1 ? '' : 's'} back in the Inbox`)
    }
    const t = window.setInterval(tick, 15_000)
    return () => window.clearInterval(t)
  }, [showToast])

  /** Reopen a draft in the composer. */
  /** A Gmail draft: fetch the whole message and find its draft id, then edit it where it is. */
  const openDraftReal = async (clicked: Message) => {
    let m = clicked
    // Still being saved: the newest words are opened, not the copy that is about to be replaced.
    if (saving()) {
      await settled(undefined, 10_000)
      await new Promise((r) => window.setTimeout(r, 60))
    }
    m = messagesRef.current.find((x) => x.id === newest(clicked.id)) ?? m
    let msgs = await loadThread(m, m.bcc === undefined)
    let draftId = (msgs.find((x) => x.id === m.id) ?? m).gmailDraftId
    if (!draftId) {
      try {
        const all = await listDrafts(m.accountId)
        const same = all.find((d) => d.message.id === gid(m))
        // Changed meanwhile on another device: Gmail gives a draft a new number every time it is saved. The newest words are opened.
        const newer = same ? undefined : all.find((d) => d.message.threadId === m.threadId)
        if (newer) {
          msgs = await loadThread(m, true)
          const now = msgs.find((x) => gid(x) === newer.message.id)
          if (now) {
            m = now
            draftId = newer.id
          }
        } else draftId = same?.id
      } catch {
        return showToast('Gmail did not answer. Try again.', { kind: 'error' })
      }
    }
    if (!draftId) {
      showToast('This draft is no longer in Gmail. It was sent or deleted.')
      return
    }
    const full = msgs.find((x) => x.id === m.id) ?? m
    // The pictures inside it: without this they went out as empty boxes once the draft was opened again (2026-12-22).
    const pictures = await picturesOf(full, 15_000)
    if (Object.keys(full.inline ?? {}).some((c) => full.html?.toLowerCase().includes(`cid:${c}`) && !pictures?.[c])) {
      showToast('A picture in this draft did not load. Try again.')
      return
    }
    openCompose({
      accountId: m.accountId,
      to: full.to.map(addressToken).join(', '),
      cc: (full.cc ?? []).map(addressToken).join(', '),
      // Bcc and the conversation it answers were dropped here: the Bcc people never got the mail (2026-12-22).
      bcc: (full.bcc ?? []).map(addressToken).join(', '),
      reply: full.rfcInReplyTo || msgs.some((x) => x.id !== m.id) ? { threadId: full.threadId, messageId: full.rfcInReplyTo ?? '', references: full.rfcRefs ?? full.rfcInReplyTo ?? '' } : undefined,
      subject: full.subject === '(no subject)' ? '' : full.subject,
      body: full.html ? withPictures(full.html, pictures) : textToHtml(full.body),
      attachments: full.attachments,
      draftId: m.id,
      gmailDraftId: draftId,
      draftAccountId: m.accountId,
    })
  }
  const openDraft = (m: Message) =>
    realMode ? void openDraftReal(m) : openCompose({
      accountId: m.accountId,
      to: m.to.map(addressToken).join(', '),
      cc: (m.cc ?? []).map(addressToken).join(', '),
      subject: m.subject === '(no subject)' ? '' : m.subject,
      body: m.html ?? textToHtml(m.body),
      attachments: m.attachments,
      draftId: m.id,
    })

  const openPerformance = () => setScreen('performance')
  const [confirmEmpty, setConfirmEmpty] = useState(false)
  const [original, setOriginal] = useState<Message | null>(null)
  const threadOf = (m: Message): Message[] =>
    (threaded ? messages.filter((x) => x.accountId === m.accountId && x.threadId === m.threadId) : [m]).sort(newestFirst)
  const printThread = (m: Message) => {
    platform.printHtml(buildMessageDoc(threadOf(m), m.subject))
    showToast('Opening the print dialog. Choose "Save as PDF" to make a PDF.')
  }
  const popOut = (m: Message) => {
    if (!platform.openWindow(buildMessageDoc(threadOf(m), m.subject))) showToast('The browser blocked the new window. Allow pop-ups for this site.')
  }
  const markAllRead = () => {
    const ids = scope.filter((m) => m.unread).map((m) => m.id)
    if (ids.length === 0 && !(realMode && sel.kind !== 'label' && ((sel.kind === 'all' && sel.id === 'inbox') || (sel.kind === 'folder' && sel.id === 'inbox')))) return
    if (realMode) {
      const before = scope.filter((m) => m.unread).map((m) => ({ ...m }))
      const set = new Set(ids)
      touch(ids)
      setMessages((prev) => prev.map((m) => (set.has(m.id) ? { ...m, unread: false } : m)))
      // The Inbox: Gmail may hold more unread mail than this device has loaded, so ask Gmail for all of it (up to 2,000 a mailbox).
      const wholeInbox = (sel.kind === 'all' && sel.id === 'inbox') || (sel.kind === 'folder' && sel.id === 'inbox')
      const accountsAll = [...new Set(before.map((m) => m.accountId))]
      const inboxAccounts = wholeInbox ? (sel.kind === 'all' ? realAccountsRef.current.filter((x) => x.status !== 'needs_reconnect').map((x) => x.id) : [sel.accountId]) : []
      const accounts = [...new Set([...accountsAll, ...inboxAccounts])]
      const extra = new Map<string, string[]>()
      const gather = async () => {
        for (const acc of inboxAccounts) {
          const found: string[] = []
          let token: string | undefined
          do {
            const page = await listMessageIds(acc, { labelIds: ['INBOX', 'UNREAD'], pageToken: token, max: 500 })
            found.push(...page.ids.map((x) => x.id))
            token = page.next
          } while (token && found.length < 2000)
          extra.set(acc, found)
        }
      }
      const gidsFor = (acc: string): string[] => [...new Set([...before.filter((m) => m.accountId === acc).map(gid), ...(extra.get(acc) ?? [])])]
      const call = (add: string[], remove: string[]) => Promise.all(accounts.map((acc) => modifyMessages(acc, gidsFor(acc), add, remove)))
      void gather()
        .then(() => call([], ['UNREAD']))
        .then(
          () => {
            const total = accounts.reduce((n, acc) => n + gidsFor(acc).length, 0)
            realUndo.current.push({ before, inverse: async () => void (await call(['UNREAD'], [])) })
            inboxUnreadStale.current = true
            void pollRef.current()
            doneToast(`${total} message${total === 1 ? '' : 's'} marked as read`)
          },
          () => {
            restoreLocal(before)
            showToast('Gmail did not accept the change, so it was put back.')
          },
        )
      return
    }
    patch(ids, { unread: false })
    doneToast(`${ids.length} message${ids.length === 1 ? '' : 's'} marked as read`)
  }
  const emptyDeleted = () => {
    if (realMode) {
      setConfirmEmpty(false)
      showToast('Gmail empties Deleted Items by itself after 30 days. Permanent deletion from here is not available.')
      return
    }
    const gone = new Set(scope.map((m) => m.id))
    setMessages((prev) => prev.filter((m) => !gone.has(m.id)))
    setSelectedId(null)
    setPicked([])
    setConfirmEmpty(false)
    showToast('Deleted Items emptied')
  }
  /** Open: drafts continue in the composer. */
  const openMessage = (id: string) => {
    const m = messages.find((x) => x.id === id)
    if (!m) return
    if (m.folder === 'drafts') openDraft(m)
    else if (m.folder === 'scheduled') editScheduled(m)
    else popOut(m)
  }

  /** A scheduled mail opened to change it: off the schedule first, so it cannot go while it is being changed. */
  const editScheduled = (m: Message) => {
    const job = m.id.startsWith('outq:') ? outboxRef.current.find((j) => `outq:${j.id}` === m.id) : undefined
    if (job) return void takeBack(job.id, job.d)
    if (!realMode) return openDraft(m)
    void takeOffSchedule(m).then((ok) => {
      if (!ok) return
      showToast('Off the schedule while you edit. Send it, or pick a time again.')
      openDraft(m)
    })
  }

  const sm = selectedRow?.msg
  const readerBanner: { text: string; actions: { label: string; onClick: () => void }[] } | undefined = !sm
    ? undefined
    : sm.folder === 'scheduled' && sm.sendAt
      ? {
          text: `Scheduled to send ${fmtWhen(sm.sendAt)}`,
          actions: [
            { label: 'Edit', onClick: () => editScheduled(sm) },
            {
              label: 'Cancel send',
              onClick: () => {
                if (sm.id.startsWith('outq:')) editScheduled(sm)
                else if (realMode) void takeOffSchedule(sm).then((ok) => ok && showToast('Not scheduled any more. It is in Drafts.'))
                else patch([sm.id], { folder: 'drafts', sendAt: undefined })
              },
            },
          ],
        }
      : sm.folder === 'snoozed' && sm.snoozedUntil
        ? { text: `Snoozed until ${fmtWhen(sm.snoozedUntil)}`, actions: [{ label: 'Unsnooze', onClick: () => patch([sm.id], { folder: 'inbox', snoozedUntil: undefined }) }] }
        : sm.flagged && sm.dueAt
          ? { text: `Follow up ${fmtWhen(sm.dueAt)}`, actions: [{ label: 'Mark complete', onClick: () => patch([sm.id], { flagged: false, dueAt: undefined }) }] }
          : undefined

  /** Open a case on the server (generated or registered number); the sidebar updates at once. */
  const createCase = async (c: NewCase): Promise<{ ok: true; ref: string; subject: string | null } | { ok: false; message: string }> => {
    const r = await openCase(c)
    if (!r.ok) {
      // Pivot OS's own sentence (for example "Client name is required") is shown as it is.
      if (r.error === 'os' && r.message) return { ok: false, message: r.message }
      if (r.error === 'unavailable' && r.ref) return { ok: false, message: `Pivot OS issued ${r.ref}, but it could not be saved here. Use “I already have a number” with ${r.ref}.` }
      return { ok: false, message: CASE_ERRORS[r.error] ?? CASE_ERRORS.unavailable ?? 'Could not open the case.' }
    }
    setCasesDb((list) => [r.data.case, ...(list ?? []).filter((x) => x.ref !== r.data.case.ref)])
    return { ok: true, ref: r.data.case.ref, subject: r.data.subject }
  }
  const saveCase = async (ref: string, change: { notes?: string; status?: 'open' | 'closed' }): Promise<boolean> => {
    const r = await updateCase(ref, change)
    if (r.ok) setCasesDb((list) => (list ?? []).map((x) => (x.ref === ref ? r.data.case : x)))
    return r.ok
  }
  // When linked, ask Pivot OS about the reference numbers in the open conversation (once per number per visit).
  const threadRefs = useMemo(() => [...new Set(thread.flatMap((m) => m.subject.match(/\bP[ST]\d{7}\b/g) ?? []))].slice(0, 10), [thread])
  const askedFacts = useRef(new Set<string>())
  useEffect(() => {
    if (!osLinked) return
    const todo = threadRefs.filter((r) => !askedFacts.current.has(r))
    if (todo.length === 0) return
    todo.forEach((r) => askedFacts.current.add(r))
    void fetchOsFacts(todo).then((rows) => {
      if (rows.length > 0) setOsFacts((p) => ({ ...p, ...Object.fromEntries(rows.map((x) => [x.ref, x])) }))
    })
  }, [osLinked, threadRefs])
  // When linked, ask Pivot OS who the client is for the job numbers in the visible list (once per number, 20 at a time).
  const listRefs = useMemo(() => [...new Set(rows.slice(0, 60).flatMap((r) => r.msg.subject.match(/\bP[ST]\d{7}\b/g) ?? []))], [rows])
  useEffect(() => {
    if (!osLinked) return
    const todo = listRefs.filter((r) => !askedFacts.current.has(r))
    for (let i = 0; i < todo.length; i += 20) {
      const part = todo.slice(i, i + 20)
      part.forEach((r) => askedFacts.current.add(r))
      void fetchOsFacts(part).then((found) => {
        if (found.length > 0) setOsFacts((p) => ({ ...p, ...Object.fromEntries(found.map((x) => [x.ref, x])) }))
      })
    }
  }, [osLinked, listRefs])
  const selCase = realMode && sel.kind === 'case' ? casesDb?.find((c) => c.ref === sel.id) : undefined

  const sentLabel = (m: Message): string => {
    const d = new Date(m.date)
    return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
  }
  /** Puts the pictures that belong inside a message (cid:) into its HTML so they survive in a reply or forward. */
  const withPictures = (html: string, pictures?: Record<string, string>): string =>
    pictures ? html.replace(/(\ssrc\s*=\s*["']?)cid:([^"'\s>]+)/gi, (all, pre: string, cid: string) => (pictures[cid.toLowerCase()] ? `${pre}${pictures[cid.toLowerCase()]}` : all)) : html
  /** The pictures inside a message, by their number (cid), waiting `ms` at most for them. */
  const picturesOf = async (m: Message, ms: number): Promise<Record<string, string> | undefined> => {
    const items = Object.entries(m.inline ?? {})
    if (!m.html || m.loaded === false || items.length === 0) return undefined
    const fetched = Promise.all(items.map(async ([cid, img]) => [cid, await inlineImageUri(img)] as const))
    const got = await Promise.race([fetched, new Promise<null>((res) => window.setTimeout(() => res(null), ms))])
    return got ? Object.fromEntries(got.filter((x): x is readonly [string, string] => x[1] !== null)) : undefined
  }
  /** The quote with its inline pictures, waiting a few seconds at most for them. */
  const quoteFull = async (m: Message): Promise<string> => quote(m, await picturesOf(m, 4000))
  /** Outlook-style quoted message: a rule, a From/Sent/To/Cc/Subject block, then the original text. No side bar. */
  const quote = (m: Message, pictures?: Record<string, string>): string => {
    const who = (p: Person): string => `${escapeHtml(p.name)} &lt;${escapeHtml(p.email)}&gt;`
    const cc = m.cc && m.cc.length > 0 ? `<br><b>Cc:</b> ${m.cc.map(who).join('; ')}` : ''
    return `<div data-quote="1"><hr><div><b>From:</b> ${who(m.from)}<br><b>Sent:</b> ${escapeHtml(sentLabel(m))}<br><b>To:</b> ${m.to.map(who).join('; ')}${cc}<br><b>Subject:</b> ${escapeHtml(m.subject)}</div><br><div>${m.html && m.loaded !== false ? sanitizeEmailHtml(withPictures(m.html, pictures), true).html : textToHtml(m.body)}</div></div>`
  }
  const plainEmail = (m: Message): string => {
    const who = (p: Person): string => `${p.name} <${p.email}>`
    return [`From: ${who(m.from)}`, `Sent: ${sentLabel(m)}`, `To: ${m.to.map(who).join('; ')}`, ...(m.cc && m.cc.length > 0 ? [`Cc: ${m.cc.map(who).join('; ')}`] : []), `Subject: ${m.subject}`, '', m.body].join('\n')
  }
  /** Copy the conversation (or the single message when not grouped) with its header blocks. */
  const copyEmail = async (target?: Message) => {
    const m = target ?? selectedRow?.msg
    if (!m) return
    const msgs = (threaded ? messages.filter((x) => x.accountId === m.accountId && x.threadId === m.threadId) : [m]).sort(newestFirst)
    const html = `<div data-pm-email="1">${msgs.map((x) => quote(x)).join('')}</div>`
    const text = msgs.map(plainEmail).join('\n________________________________\n')
    rememberCopiedEmail(text, html)
    const ok = await platform.copyRich(html, text)
    showToast(ok ? `Email copied. Paste it into a message with ${combo('V')}.` : 'Copy was blocked by the browser')
  }
  // The mail Reply / Forward answer: the newest one that is not an emoji reaction, nor an unfinished answer of one's own.
  const last = [...thread].reverse().find((m) => !m.reaction && m.folder !== 'drafts') ?? thread[thread.length - 1]
  /** Reply to a specific message (default: the last one in the open conversation). Replying to your own message writes to its recipients. */
  const reply = async (all: boolean, target?: Message) => {
    const t = target ?? last
    if (!t) return
    const acc = accountList.find((a) => a.id === t.accountId)
    const mine = t.from.email === acc?.email
    // A reply goes where the sender asked (Reply-To: contact forms, notification systems), otherwise to the sender.
    const toList = mine && t.to.length > 0 ? t.to : t.replyTo && t.replyTo.length > 0 ? t.replyTo : [t.from]
    const taken = new Set([acc?.email, ...toList.map((p) => p.email)])
    const cc = all
      ? [...t.to, ...(t.cc ?? [])]
          .map((p) => p.email)
          .filter((e) => {
            if (taken.has(e)) return false
            taken.add(e)
            return true
          })
          .join(', ')
      : ''
    const body = await quoteFull(t)
    openCompose({
      accountId: t.accountId,
      to: toList.map((p) => p.email).join(', '),
      cc,
      subject: /^re:/i.test(t.subject) ? t.subject : `Re: ${t.subject}`,
      body,
      reply: realMode && t.rfcId ? { threadId: t.threadId, messageId: t.rfcId, references: [t.rfcRefs, t.rfcId].filter(Boolean).join(' ') } : undefined,
    })
  }
  const forward = async (target?: Message) => {
    const first = target ?? last
    if (!first) return
    // The files go along: forward from the whole mail as Gmail has it, never from a list line or a copy whose files are
    // not on this computer (Minhaj 2026-11-30: a sent mail forwarded later arrived without its attachments).
    const t = realMode && !isWhole(first) ? ((await loadThread(first)).find((x) => x.id === first.id) ?? first) : first
    if (realMode && t.attachments.some((a) => !usableFile(a))) showToast('Some attachments could not be fetched. Attach them again.')
    const body = await quoteFull(t)
    openCompose({ accountId: t.accountId, subject: /^fwd?:/i.test(t.subject) ? t.subject : `Fwd: ${t.subject}`, body, attachments: t.attachments })
  }

  /**
   * Forward as attachment (Minhaj 2026-11-22): the original mail itself, exactly as received (headers, layout, attachments),
   * goes along as a .eml file; the person receiving it opens it as a mail.
   */
  /** A mail as a .eml file (its exact original from Gmail), for Forward as attachment and Attach an email. */
  const mailAsFile = async (t: Message): Promise<File | null> => {
    let bytes: Uint8Array
    try {
      if (realMode) bytes = await getRawMessage(t.accountId, gid(t))
      else
        bytes = new TextEncoder().encode(
          buildMime({ from: t.from, to: t.to, cc: t.cc ?? [], bcc: [], subject: t.subject, html: t.html ?? textToHtml(t.body), text: t.body, attachments: [], date: new Date(t.date) }),
        )
    } catch {
      showToast('Could not get this mail from Gmail. Try again.')
      return null
    }
    const name = `${(t.subject || 'Message').replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 80) || 'Message'}.eml`
    return new File([bytes as BlobPart], name, { type: 'message/rfc822' })
  }
  /** Mails to pick from in "Attach an email": newest first, matching the words typed. */
  const mailsToAttach = (q: string): Message[] => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return messagesRef.current
      .filter((m) => m.folder !== 'drafts' && m.folder !== 'scheduled')
      .filter((m) => words.every((w) => `${m.subject} ${m.from.name} ${m.from.email} ${m.body.slice(0, 300)}`.toLowerCase().includes(w)))
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .slice(0, 50)
  }
  const forwardAsAttachment = async (target?: Message) => {
    const t = target ?? last
    if (!t) return
    const file = await mailAsFile(t)
    if (!file) return
    const name = file.name
    openCompose({
      accountId: t.accountId,
      subject: /^fwd?:/i.test(t.subject) ? t.subject : `Fwd: ${t.subject}`,
      body: '',
      attachments: [{ id: `fwd-${stamp()}`, name, size: file.size, mime: 'message/rfc822', file }],
    })
  }

  const retry = () => {
    if (retrying) return
    if (realMode) {
      setRetrying(true)
      void syncTarget(sel, true).finally(() => setRetrying(false))
      return
    }
    setRetrying(true)
    window.setTimeout(() => {
      setRetrying(false)
      setSim((s) => (s === 'listerror' ? null : s))
      setLastSync(new Date())
      showToast('Back in sync')
    }, 1000)
  }

  // Real mailboxes: snoozed mail comes back to the Inbox, unread, when its time arrives (checked every 15 s).
  useEffect(() => {
    if (!realMode) return
    const tick = () => {
      const n = Date.now()
      const due = Object.entries(meta).filter(([, e]) => e.snoozedUntil && e.thread && Date.parse(e.snoozedUntil) <= n)
      if (due.length === 0) return
      const ids = due.map(([id]) => id)
      updateMeta(ids, { snoozedUntil: undefined })
      setMessages((prev) => prev.map((m) => (ids.includes(m.id) ? { ...m, folder: 'inbox', unread: true, snoozedUntil: undefined } : m)))
      // One Gmail call pair per conversation (or per mail, when each has its own row); the id is "<account>:<gmail id>".
      const ts = [...new Map(due.map(([id, e]) => { const at = id.indexOf(':'); return [threaded ? `${id.slice(0, at)}/${e.thread}` : id, { accountId: id.slice(0, at), threadId: e.thread as string, gid: id.slice(at + 1) }] })).values()]
      void Promise.all(
        ts.map(async (t) => {
          if (threaded) await moveThread(t.accountId, t.threadId, 'archive', 'inbox')
          await labelsOn(t.accountId, [t.gid], threaded ? ['UNREAD'] : ['INBOX', 'UNREAD'], [])
        }),
      )
        .catch(() => undefined)
        .then(() => pollAll())
      if (ts.length > 0) showToast(`${ts.length} snoozed ${threaded ? 'conversation' : 'mail'}${ts.length === 1 ? '' : 's'} back in the Inbox`)
    }
    tick()
    const t = window.setInterval(tick, 15_000)
    return () => window.clearInterval(t)
  }, [meta, realMode, threaded, updateMeta, showToast, pollAll])

  const syncNow = () => {
    if (!online || syncing) return
    if (realMode) {
      // Says "Synced" only when it did (the automatic sync waits for 3 failures before it speaks; a button press answers now).
      const before = failStreak.current
      void Promise.allSettled([syncTarget(sel, true), pollAll()]).then(([folder, poll]) =>
        showToast(folder.status === 'rejected' || folder.value === false || poll.status === 'rejected' || failStreak.current > before ? 'Sync failed. Check the connection and try again.' : 'Synced'),
      )
      return
    }
    setSyncing(true)
    window.setTimeout(() => {
      setSyncing(false)
      setLastSync(new Date())
      showToast('Synced')
    }, 900)
  }

  /** Pull to refresh (phone): silent when it worked, one line when it did not. */
  const refresh = async (): Promise<void> => {
    if (!online) return showToast('You are offline.')
    if (!realMode) {
      await new Promise((r) => window.setTimeout(r, 700))
      setLastSync(new Date())
      return
    }
    const before = failStreak.current
    const [folder, poll] = await Promise.allSettled([syncTarget(sel, true), pollAll()])
    if (folder.status === 'rejected' || folder.value === false || poll.status === 'rejected' || failStreak.current > before) showToast('Sync failed. Check the connection and try again.')
  }

  type BulkOp =
    | { kind: 'delete' }
    | { kind: 'archive' }
    | { kind: 'toggleRead' }
    | { kind: 'read'; read: boolean }
    | { kind: 'toggleFlag' }
    | { kind: 'colour'; c: Colour | undefined }
    | { kind: 'move'; target: FolderSel }
    | { kind: 'snooze'; until: string }
    | { kind: 'followup'; due: string | null }
    | { kind: 'pin' }
    | { kind: 'ignore' }

  /** Rows the keyboard and toolbar act on: the whole selection, or the open conversation. */
  const selRows = (): string[] => (multi || (!wide && pickedRows.length > 0) ? pickedRows : selectedId ? [selectedId] : [])
  /** Rows a row-level action (hover bar, right-click, drag) acts on. */
  const rowsFor = (id: string): string[] => (multi && pickedRows.includes(id) ? pickedRows : [id])

  const rowsToMids = (rowIds: string[]): string[] => midsOfRows(messages, rowIds, threaded)
  /** What the list shows: a conversation carries its flag on the mail its row stands for, never on every mail in it. */
  const flagShown = (rowIds: string[]): boolean => {
    const ids = new Set(rowIds)
    const shown = messages.filter((m) => ids.has(m.id))
    return shown.length > 0 && shown.every((m) => m.flagged)
  }
  /** Every message behind the ticked rows, worked out once per render (it was worked out again for every message). */
  const pickedMidSet = multi ? new Set(rowsToMids(pickedRows)) : EMPTY_SET

  /** The row to open after these rows leave the list. */
  const nextRowAfter = (rowIds: string[]): Row | undefined => {
    const gone = new Set(rowIds)
    const first = Math.min(...rowIds.map((id) => rows.findIndex((r) => r.msg.id === id)).filter((i) => i >= 0))
    const remaining = rows.filter((r) => !gone.has(r.msg.id))
    return remaining[Math.min(Number.isFinite(first) ? first : 0, remaining.length - 1)]
  }

  /** One place for every action on one or many conversations, so keyboard, hover bar, menus and the bulk panel agree. */
  /** One entry per real change, so Ctrl+Z can take it back in Gmail as well as on screen. */
  const realUndo = useRef<{ before: Message[]; inverse: () => Promise<void>; send?: HeldSend }[]>([])

  const restoreLocal = (before: Message[]) => {
    const byId = new Map(before.map((m) => [m.id, m]))
    setMessages((prev) => prev.map((m) => byId.get(m.id) ?? m))
  }

  /** Says what was done, with the way back in it (Ctrl+Z does the same). */
  const doneToast = (text: string) => {
    const entry = realMode ? realUndo.current.at(-1) : undoStack.current.at(-1)
    showToast(text, { action: { label: 'Undo', onClick: () => undoRef.current(entry) }, duration: 5000 })
  }
  const undoRef = useRef(undo)
  useEffect(() => {
    undoRef.current = undo
  })

  /** Changes to real mail: shown at once, sent to Gmail, and put back (with a message) if Gmail refuses. */
  const runReal = async (rowIds: string[], op: BulkOp) => {
    if (!online) return showToast('You are offline, so this cannot be done yet. Try again when you are back online.')
    const mids = rowsToMids(rowIds)
    const group = messages.filter((m) => mids.includes(m.id))
    if (group.length === 0) return
    if (op.kind === 'delete' || op.kind === 'archive' || op.kind === 'move' || op.kind === 'ignore') {
      // A scheduled mail that is thrown away must not go out later.
      for (const m of group.filter((x) => x.folder === 'scheduled')) {
        if (m.id.startsWith('outq:')) return showToast('This mail is scheduled. Open it and press Cancel send first.')
        if (!(await takeOffSchedule(m))) return
      }
    }
    touch(mids)
    const many = rowIds.length > 1 ? ` (${rowIds.length} ${threaded ? 'conversations' : 'mails'})` : ''
    // One for every row: the conversation, or the single mail.
    const threads = threaded ? threadsOf(group) : group.flatMap((m) => threadsOf([m]))
    const leave = (label: string) => {
      if (selectedId && rowIds.includes(selectedId)) {
        const next = wide ? nextRowAfter(rowIds) : undefined
        // A phone goes back to the list, as its other mail apps do.
        if (wide) setSelectedId(next ? next.msg.id : null)
        if (!next) setView('list')
      }
      setPicked([])
      doneToast(`${label}${many}`)
    }
    const ids = new Set(mids)
    const patchLocal = (f: (m: Message) => Partial<Message>) => setMessages((prev) => prev.map((m) => (ids.has(m.id) ? { ...m, ...f(m) } : m)))
    const newest = new Set(threads.map((t) => `${t.accountId}:${t.newestGid}`))
    // The mails the rows stand for: they get the flag. (The newest of a conversation can be one's own answer, which the Inbox does not show.)
    const heads = group.filter((m) => rowIds.includes(m.id))
    const headIds = new Set(heads.map((m) => m.id))
    const star = (on: boolean) => byAccount((acc) => labelsOn(acc, heads.filter((m) => m.accountId === acc).map(gid), on ? ['STARRED'] : [], on ? [] : ['STARRED']))
    const byAccount = (fn: (accountId: string, ts: typeof threads) => Promise<unknown>) => Promise.all([...new Set(threads.map((t) => t.accountId))].map((acc) => fn(acc, threads.filter((t) => t.accountId === acc))))

    let label = ''
    let remote: () => Promise<unknown>
    let inverse: () => Promise<void>
    let finish = () => doneToast(`${label}${many}`)

    switch (op.kind) {
      case 'delete':
      case 'archive':
      case 'move': {
        if (op.kind === 'move' && op.target.kind === 'label') {
          const tid = labelsRef.current[op.target.accountId]?.find((l) => l.name === (op.target as { id: string }).id)?.id
          if (!tid) return showToast('That folder is not a Gmail label.')
          const { id: name, accountId: acc } = op.target
          if (group.some((m) => m.accountId !== acc)) return showToast("Mail can't be moved between mailboxes")
          const fromName = sel.kind === 'label' && sel.accountId === acc && sel.id !== name ? sel.id : null
          const fromId = fromName && labelsRef.current[acc]?.find((l) => l.name === fromName)?.id
          const f = filingOf(group, name, fromName && fromId ? { id: fromId, name: fromName } : null)
          if (f.off.length === 0 && f.fresh.length === 0) return showToast(`Already in ${lastName(name)}`)
          label = `${f.off.length > 0 ? 'Moved' : 'Added'} to ${lastName(name)}`
          const mine = accountList.find((x) => x.id === acc)?.email ?? ''
          patchLocal((m) => filed(m, name, fromName, mine))
          // Conversations as one row move whole, with mail not loaded here; single mails move alone, as in Gmail.
          remote = () => (threaded ? forThreads(threads, (t) => modifyThread(acc, t.threadId, [tid], f.off)) : labelsOn(acc, group.map(gid), [tid], f.off))
          inverse = async () => {
            for (const [l, gids] of f.had) await labelsOn(acc, gids, [l], [])
            const whole = threaded ? threads.filter((t) => t.gids.every((g) => f.fresh.includes(g))) : []
            await forThreads(whole, (t) => modifyThread(acc, t.threadId, [], [tid]))
            const done = new Set(whole.flatMap((t) => t.gids))
            await labelsOn(acc, f.fresh.filter((g) => !done.has(g)), [], [tid])
          }
          if (f.off.length > 0) finish = () => leave(label)
          break
        }
        const to: FolderId = op.kind === 'delete' ? 'deleted' : op.kind === 'archive' ? 'archive' : op.target.kind === 'folder' ? op.target.id : 'inbox'
        if (to !== 'inbox' && to !== 'archive' && to !== 'deleted' && to !== 'junk') return showToast('Mail can only be moved to Inbox, Archive, Deleted Items, Junk Email or a label.')
        if (op.kind === 'archive' && threads.some((t) => t.folder === 'sent' || t.folder === 'drafts')) return showToast('Only mail that is in the Inbox (or Deleted Items) can be archived. Sent mail and drafts stay where they are.')
        if (threads.every((t) => t.folder === to)) return
        label = to === 'deleted' ? 'Moved to Deleted Items' : to === 'archive' ? 'Archived' : to === 'junk' ? 'Reported as junk' : threads.some((t) => t.folder === 'junk') ? 'Not junk · moved to Inbox' : 'Moved to Inbox'
        patchLocal(() => ({ folder: to }))
        remote = () => moveRows(threads, threaded, (t) => t.folder, () => to)
        inverse = () => moveRows(threads, threaded, () => to, (t) => t.folder)
        finish = () => leave(label)
        break
      }
      case 'toggleRead':
      case 'read': {
        const markRead = op.kind === 'toggleRead' ? group.some((m) => m.unread) : op.read
        if (markRead) {
          const wasUnread = group.filter((m) => m.unread).map((m) => m.id)
          label = 'Marked as read'
          patchLocal(() => ({ unread: false }))
          remote = () => (threaded ? forThreads(threads, (t) => modifyThread(t.accountId, t.threadId, [], ['UNREAD'])) : byAccount((acc, ts) => labelsOn(acc, ts.flatMap((t) => t.gids), [], ['UNREAD'])))
          inverse = async () => void (await byAccount((acc) => labelsOn(acc, wasUnread.filter((i) => i.startsWith(`${acc}:`)).map((i) => i.slice(acc.length + 1)), ['UNREAD'], [])))
        } else {
          label = 'Marked as unread'
          patchLocal((m) => (newest.has(m.id) ? { unread: true } : {}))
          remote = () => byAccount((acc, ts) => labelsOn(acc, ts.map((t) => t.newestGid), ['UNREAD'], []))
          inverse = async () => void (await byAccount((acc, ts) => labelsOn(acc, ts.map((t) => t.newestGid), [], ['UNREAD'])))
        }
        finish = () => undefined
        break
      }
      case 'toggleFlag': {
        if (flagShown(rowIds)) {
          const was = group.filter((m) => m.flagged).map((m) => m.id)
          label = 'Flag removed'
          updateMeta(mids, { dueAt: undefined })
          patchLocal(() => ({ flagged: false, dueAt: undefined }))
          remote = () => (threaded ? forThreads(threads, (t) => modifyThread(t.accountId, t.threadId, [], ['STARRED'])) : byAccount((acc, ts) => labelsOn(acc, ts.flatMap((t) => t.gids), [], ['STARRED'])))
          inverse = async () => void (await byAccount((acc) => labelsOn(acc, was.filter((i) => i.startsWith(`${acc}:`)).map((i) => i.slice(acc.length + 1)), ['STARRED'], [])))
        } else {
          label = 'Flagged'
          patchLocal((m) => (headIds.has(m.id) ? { flagged: true } : {}))
          remote = () => star(true)
          inverse = async () => void (await star(false))
        }
        finish = () => undefined
        break
      }
      case 'colour': {
        // In Gmail a colour is a label ("Pivot Mail/Client"), so every device shows it. One colour a mail: the one before comes off.
        const list = filtersRef.current
        const name = coloursOf(list).find((c) => c.id === op.c)?.label
        if (op.c && !name) return
        label = name ? `Marked ${name}` : 'Colour taken off'
        const was = group.map((m) => ({ acc: m.accountId, g: gid(m), marks: (m.marks ?? []).filter((x) => coloursOf(list).some((c) => sameName(c.label, x))) }))
        const old = group.filter((m) => meta[m.id]?.colour).map((m) => ({ id: m.id, colour: meta[m.id]?.colour }))
        patchLocal((m) => ({ marks: remark(m.marks, list, name), colour: op.c }))
        const marksOf = (acc: string) => (labelsRef.current[acc] ?? []).filter((l) => coloursOf(list).some((c) => isMarkOf(l.name, c.label)))
        remote = () => byAccount(async (acc, ts) => {
          await ensureLabels(acc)
          const add = name && op.c ? await markIn(acc, op.c, name) : ''
          await labelsOn(acc, ts.flatMap((t) => t.gids), add ? [add] : [], marksOf(acc).map((l) => l.id).filter((i) => i !== add))
          updateMeta(mids.filter((i) => i.startsWith(`${acc}:`)), { colour: undefined })
        })
        inverse = async () => {
          await byAccount((acc, ts) => {
            const off = marksOf(acc).filter((l) => name && isMarkOf(l.name, name)).map((l) => l.id)
            return off.length ? labelsOn(acc, ts.flatMap((t) => t.gids), [], off) : Promise.resolve()
          })
          for (const acc of new Set(was.map((x) => x.acc))) for (const l of marksOf(acc)) await labelsOn(acc, was.filter((x) => x.acc === acc && x.marks.some((n) => isMarkOf(l.name, n))).map((x) => x.g), [l.id], [])
          for (const o of old) updateMeta([o.id], { colour: o.colour })
        }
        break
      }
      case 'pin': {
        const unpin = group.every((m) => m.pinned)
        updateMeta(mids, { pinned: !unpin })
        showToast(unpin ? `Unpinned${many}` : `Pinned to the top${many}`)
        return
      }
      case 'ignore': {
        const next = { ...ignored }
        for (const t of threads) next[`${t.accountId}/${t.threadId}`] = Date.now()
        setIgnored(next)
        saveIgnored(next)
        label = 'Conversation ignored'
        patchLocal(() => ({ folder: 'deleted' }))
        remote = () => forThreads(threadsOf(group), (t) => moveThread(t.accountId, t.threadId, t.folder, 'deleted')) // always the whole conversation
        inverse = async () => {
          const back = { ...loadIgnored() }
          for (const t of threads) delete back[`${t.accountId}/${t.threadId}`]
          setIgnored(back)
          saveIgnored(back)
          await forThreads(threadsOf(group), (t) => moveThread(t.accountId, t.threadId, 'deleted', t.folder))
        }
        finish = () => leave(label)
        break
      }
      case 'followup': {
        // The flag is Gmail's star (seen everywhere); the date stays on this device.
        label = op.due ? `Follow up ${fmtWhen(op.due)}` : 'Flagged'
        updateMeta([...headIds], { dueAt: op.due ?? undefined })
        patchLocal((m) => (headIds.has(m.id) ? { flagged: true, dueAt: op.due ?? undefined } : {}))
        remote = () => star(true)
        inverse = async () => {
          updateMeta(mids, { dueAt: undefined })
          await star(false)
        }
        break
      }
      case 'snooze': {
        // Out of the Inbox in Gmail (archived) until the time comes; then back in the Inbox, unread. Pivot Mail must be open
        // then, or it comes back when Pivot Mail next opens.
        if (threads.some((t) => t.folder !== 'inbox' && t.folder !== 'archive')) return showToast('Only mail in the Inbox can be snoozed.')
        label = `Snoozed until ${fmtWhen(op.until)}`
        for (const t of threads) updateMeta(group.filter((m) => m.accountId === t.accountId && m.threadId === t.threadId).map((m) => m.id), { snoozedUntil: op.until, thread: t.threadId })
        patchLocal(() => ({ folder: 'snoozed', snoozedUntil: op.until }))
        remote = () => moveRows(threads.filter((t) => t.folder === 'inbox'), threaded, () => 'inbox', () => 'archive')
        inverse = async () => {
          updateMeta(mids, { snoozedUntil: undefined })
          await moveRows(threads.filter((t) => t.folder === 'inbox'), threaded, () => 'archive', () => 'inbox')
        }
        finish = () => leave(label)
        break
      }
      default:
        return
    }

    const before = group.map((m) => ({ ...m }))
    try {
      await remote()
      realUndo.current.push({ before, inverse })
      if (realUndo.current.length > 30) realUndo.current.shift()
      finish()
    } catch (e) {
      restoreLocal(before)
      // Some of a many-conversation change may have gone through before one failed. The list is read again from Gmail
      // (and the "just changed" guard lifted), so what is shown is what Gmail has, not everything put back (audit 2026-11-22).
      for (const i of mids) recentlyChanged.current.delete(i)
      if (threads.length > 1) void syncTarget(sel, true).catch(() => undefined)
      if (e instanceof GmailError && e.status === SESSION_ENDED) setSim('expired')
      else showToast(threads.length > 1 ? 'Some changes did not go through. List refreshed from Gmail.' : 'Gmail did not accept the change, so it was put back. Please try again.')
    }
  }

  /* ---------- Filters and colours, one list (filters.ts; Minhaj, 2026-12-31) ---------- */
  const [filterEdit, setFilterEdit] = useState(false)
  /** The little "New filter" window; `rowIds`: the mails that get the new colour at once (made from a mail's own menu). */
  const [newFilter, setNewFilter] = useState<{ rowIds?: string[]; x?: number; y?: number } | null>(null)
  const filterSave = useRef(0)
  /** The list as it is now: here at once, on the server a moment later (kept as "not sent yet" until it has it). */
  const saveList = (next: FilterItem[]) => {
    filtersRef.current = next
    setFilters(next)
    setSmart((cur) => (cur.every((k) => next.some((f) => f.key === k)) ? cur : cur.filter((k) => next.some((f) => f.key === k))))
    keepFilters(next, Boolean(authUser))
    if (!authUser) return
    window.clearTimeout(filterSave.current)
    filterSave.current = window.setTimeout(() => void saveFilters(next).then((ok) => ok && filtersRef.current === next && keepFilters(next, false)), 500)
  }
  const pullFilters = useCallback(async () => {
    const kept = keptFilters()
    if (kept.dirty) {
      if ((await saveFilters(kept.list)) && !(JSON.stringify(keptFilters().list) !== JSON.stringify(kept.list))) keepFilters(kept.list, false)
      return
    }
    const got = await fetchFilters()
    if (!got || keptFilters().dirty || JSON.stringify(got) === JSON.stringify(filtersRef.current)) return
    keepFilters(got, false)
    filtersRef.current = got
    setFilters(got)
    setSmart((cur) => cur.filter((k) => got.some((f) => f.key === k)))
  }, [])
  const signedInAs = authUser?.email
  useEffect(() => {
    if (!signedInAs) return
    let last = Date.now()
    void pullFilters()
    const look = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 60_000) return
      last = Date.now()
      void pullFilters()
    }
    window.addEventListener('focus', look)
    document.addEventListener('visibilitychange', look)
    return () => {
      window.removeEventListener('focus', look)
      document.removeEventListener('visibilitychange', look)
    }
  }, [signedInAs, pullFilters])

  const paintOf = (c: Colour) => {
    const p = PALETTE.find((x) => x.id === c)
    return { backgroundColor: p?.gmail ?? '#999999', textColor: p?.ink ?? '#ffffff' }
  }
  const marking = useRef(new Map<string, Promise<string>>())
  /** The label of a colour in this mailbox, made the first time a mail there gets it. */
  const markIn = (acc: string, c: Colour, name: string): Promise<string> => {
    const have = () => labelsRef.current[acc]?.find((l) => isMarkOf(l.name, name))?.id
    const id = have()
    if (id) return Promise.resolve(id)
    const k = `${acc}/${markLabel(name).toLowerCase()}`
    const running = marking.current.get(k)
    if (running) return running
    const made = createMark(acc, markLabel(name), paintOf(c))
      .then((l) => {
        takeLabels(acc, [...(labelsRef.current[acc] ?? []), { id: l.id, name: l.name ?? markLabel(name), type: 'user' }])
        return l.id
      })
      .catch(async (e: unknown) => {
        await askLabels(acc) // (made on another device a moment ago)
        const there = have()
        if (there) return there
        throw e
      })
      .finally(() => marking.current.delete(k))
    marking.current.set(k, made)
    return made
  }
  const boxesWith = (name: string) => (realAccountsRef.current ?? []).flatMap((a) => (labelsRef.current[a.id] ?? []).filter((l) => isMarkOf(l.name, name)).map((l) => ({ acc: a.id, label: l })))

  /** "Undo" puts back only this one, where it stood: what was changed since stays. */
  const undoGone = (item: FilterItem, at: number) => ({
    action: {
      label: 'Undo',
      onClick: () => {
        const now2 = filtersRef.current
        if (!now2.some((f) => f.key === item.key || (f.name && item.name && sameName(f.name, item.name)))) saveList([...now2.slice(0, at), item, ...now2.slice(at)])
      },
    },
    duration: 6000,
  })
  const addColour = (name: string, key: Colour, rowIds?: string[]) => {
    const was = filtersRef.current
    const item: FilterItem = { key, name: tidyName(name) }
    saveList([...was.slice(0, 1), item, ...was.slice(1)])
    if (rowIds?.length) runOp(rowIds, { kind: 'colour', c: key })
    else showToast(`${item.name} added`)
  }
  const renameColour = async (key: Colour, to: string) => {
    const was = filtersRef.current
    const old = coloursOf(was).find((c) => c.id === key)?.label
    const name = tidyName(to)
    if (!old || !name || name === old) return
    if (realMode && online) for (const a of realAccountsRef.current) await ensureLabels(a.id).catch(() => undefined) // (one that must be signed in again keeps the old name)
    const boxes = realMode ? boxesWith(old) : []
    const call = (from: string, into: string) => {
      for (const acc of new Set(boxes.map((b) => b.acc))) takeLabels(acc, (labelsRef.current[acc] ?? []).map((l) => (isMarkOf(l.name, from) ? { ...l, name: markLabel(into) } : l)))
    }
    if (boxes.length > 0 && !online) return showToast('You are offline, so this cannot be done yet. Try again when you are back online.')
    call(old, name)
    saveList(was.map((f) => (f.key === key ? { ...f, name } : f)))
    const done: typeof boxes = []
    try {
      for (const b of boxes) {
        await renameLabel(b.acc, b.label.id, markLabel(name))
        done.push(b)
      }
    } catch {
      for (const b of done) await renameLabel(b.acc, b.label.id, markLabel(old)).catch(() => undefined)
      call(name, old)
      saveList(filtersRef.current.map((f) => (f.key === key ? { ...f, name: old } : f)))
      showToast('Gmail did not accept that name. Please try again.')
    }
  }
  const recolour = (from: Colour, to: Colour) => {
    const name = coloursOf(filtersRef.current).find((c) => c.id === from)?.label
    if (!name || from === to) return
    setSmart((cur) => cur.map((k) => (k === from ? to : k)))
    const mine = Object.keys(meta).filter((id) => meta[id]?.colour === from)
    if (mine.length > 0) updateMeta(mine, { colour: to })
    if (!realMode) setMessages((prev) => prev.map((m) => (m.colour === from ? { ...m, colour: to } : m)))
    const next = filtersRef.current.map((f) => (f.key === from ? { ...f, key: to } : f))
    filtersRef.current = next
    keepFilters(next, Boolean(authUser))
    saveList(next)
    if (realMode) for (const b of boxesWith(name)) void paintLabel(b.acc, b.label.id, paintOf(to)).catch(() => undefined) // (only how it looks in Gmail)
  }
  const GONE = 'pm.marks.gone'
  const goneMarks = (): { name: string; key: Colour }[] => {
    try {
      const v: unknown = JSON.parse(platform.storage.get(GONE) ?? '[]')
      return Array.isArray(v) ? (v as { name: string; key: Colour }[]).filter((x) => typeof x?.name === 'string') : []
    } catch {
      return []
    }
  }
  /** A deleted colour's label goes from Gmail once "Undo" has passed; should the app be closed before, at the next start. No mail is deleted. */
  const dropMarks = async () => {
    const left: { name: string; key: Colour }[] = []
    for (const g of goneMarks()) {
      if (coloursOf(filtersRef.current).some((c) => sameName(c.label, g.name))) continue // (taken back, or made again)
      try {
        for (const a of realAccountsRef.current ?? []) await ensureLabels(a.id)
        for (const b of boxesWith(g.name)) {
          await deleteLabel(b.acc, b.label.id).catch((e: unknown) => {
            if (!(e instanceof GmailError && e.status === 404)) throw e
          })
          takeLabels(b.acc, (labelsRef.current[b.acc] ?? []).filter((l) => l.id !== b.label.id))
        }
        const now2 = loadMeta()
        const ids = Object.keys(now2).filter((id) => now2[id]?.colour === g.key)
        if (ids.length > 0 && !filtersRef.current.some((f) => f.key === g.key)) updateMeta(ids, { colour: undefined })
      } catch {
        left.push(g)
      }
    }
    if (left.length > 0) platform.storage.set(GONE, JSON.stringify(left))
    else platform.storage.remove(GONE)
  }
  const dropRef = useRef(dropMarks)
  useEffect(() => {
    dropRef.current = dropMarks
  })
  const removeFilter = (key: FilterKey) => {
    const was = filtersRef.current
    const item = was.find((f) => f.key === key)
    if (!item) return
    saveList(was.filter((f) => f.key !== key))
    if (!isColour(key)) return showToast(`${labelOf(item)} taken off`, undoGone(item, was.indexOf(item)))
    if (realMode) {
      platform.storage.set(GONE, JSON.stringify([...goneMarks().filter((g) => !sameName(g.name, labelOf(item))), { name: labelOf(item), key }]))
      window.setTimeout(() => void dropRef.current(), 7000)
    }
    showToast(`${labelOf(item)} deleted`, undoGone(item, was.indexOf(item)))
  }
  /** How many mails have each colour, in all mailboxes (Gmail's own count; mail on this device alone would be too few). */
  const countMarks = async (): Promise<Partial<Record<Colour, number>>> => {
    const out: Partial<Record<Colour, number>> = {}
    if (realMode)
      await Promise.all(coloursOf(filtersRef.current).flatMap((c) => boxesWith(c.label).map(async (b) => {
        const n = await getLabel(b.acc, b.label.id).then((l) => l.messagesTotal ?? 0).catch(() => 0)
        out[c.id] = (out[c.id] ?? 0) + n
      })))
    return out
  }
  const loadedCounts = useMemo(() => {
    const n: Partial<Record<FilterKey, number>> = {}
    if (filterEdit) for (const m of messages) if (m.colour) n[m.colour] = (n[m.colour] ?? 0) + 1
    return n
  }, [filterEdit, messages])

  // Colours given before 31 December 2026 were known to one device only: they move to Gmail once, so the other devices show them too.
  const movedOld = useRef(false)
  const moveOldColours = async () => {
    const list = coloursOf(filtersRef.current)
    const now2 = loadMeta()
    const by = new Map<string, { acc: string; c: { id: Colour; label: string }; ids: string[] }>()
    for (const [id, e] of Object.entries(now2)) {
      const c = list.find((x) => x.id === e.colour)
      const acc = realAccountsRef.current?.find((a) => a.status !== 'needs_reconnect' && id.startsWith(`${a.id}:`))?.id
      if (!c || !acc) continue
      const k = `${acc}/${c.id}`
      by.set(k, { acc, c, ids: [...(by.get(k)?.ids ?? []), id] })
    }
    for (const { acc, c, ids } of by.values()) {
      try {
        await ensureLabels(acc)
        await labelsOn(acc, ids.map((i) => i.slice(acc.length + 1)), [await markIn(acc, c.id, c.label)], [])
        const here = new Set(ids)
        setMessages((prev) => prev.map((m) => (here.has(m.id) ? { ...m, marks: remark(m.marks, filtersRef.current, c.label) } : m)))
        updateMeta(ids, { colour: undefined })
      } catch {
        /* stays on this device; tried again at the next start */
      }
    }
  }
  const moveRef = useRef(moveOldColours)
  useEffect(() => {
    moveRef.current = moveOldColours
  })
  const anyBox = Boolean(realAccounts && realAccounts.length > 0)
  useEffect(() => {
    if (!realMode || !anyBox || !online || movedOld.current) return
    const t = window.setTimeout(() => {
      movedOld.current = true
      void dropRef.current().then(() => moveRef.current())
    }, 8000)
    return () => window.clearTimeout(t)
  }, [realMode, anyBox, online])

  function runOp(rowIds: string[], op: BulkOp) {
    if ((op.kind === 'delete' || (op.kind === 'move' && op.target.kind === 'folder' && op.target.id === 'deleted')) && (online || !realMode)) playSound('delete')
    if (realMode) {
      void runReal(rowIds, op)
      return
    }
    const mids = rowsToMids(rowIds)
    if (mids.length === 0) return
    const group = messages.filter((m) => mids.includes(m.id))
    const many = rowIds.length > 1 ? ` (${rowIds.length} ${threaded ? 'conversations' : 'mails'})` : ''
    const leave = (label: string) => {
      if (selectedId && rowIds.includes(selectedId)) {
        const next = wide ? nextRowAfter(rowIds) : undefined
        // A phone goes back to the list, as its other mail apps do.
        if (wide) setSelectedId(next ? next.msg.id : null)
        if (!next) setView('list')
      }
      setPicked([])
      doneToast(`${label}${many}`)
    }
    switch (op.kind) {
      case 'delete':
        patch(mids, { folder: 'deleted' })
        leave('Moved to Deleted Items')
        break
      case 'archive':
        patch(mids, { folder: 'archive' })
        leave('Archived')
        break
      case 'toggleRead':
        patch(mids, { unread: !group.some((m) => m.unread) })
        break
      case 'read':
        patch(mids, { unread: !op.read })
        break
      case 'toggleFlag':
        patch(mids, flagShown(rowIds) ? { flagged: false, dueAt: undefined } : { flagged: true })
        break
      case 'snooze':
        patch(mids, { folder: 'snoozed', snoozedUntil: op.until })
        leave(`Snoozed until ${fmtWhen(op.until)}`)
        break
      case 'followup':
        patch(mids, { flagged: true, dueAt: op.due ?? undefined })
        showToast(op.due ? `Follow up ${fmtWhen(op.due)}${many}` : `Flagged${many}`)
        break
      case 'pin': {
        const unpin = group.every((m) => m.pinned)
        patch(mids, { pinned: !unpin || undefined })
        showToast(unpin ? `Unpinned${many}` : `Pinned to the top${many}`)
        break
      }
      case 'ignore':
        patch(mids, { folder: 'deleted' })
        leave('Conversation ignored')
        break
      case 'colour': {
        patch(mids, { colour: op.c })
        const label = coloursOf(filtersRef.current).find((c) => c.id === op.c)?.label
        showToast(op.c ? `Marked ${label}${many}` : `Colour taken off${many}`)
        break
      }
      case 'move': {
        const t = op.target
        if (group.some((m) => m.accountId !== t.accountId)) {
          showToast("Mail can't be moved between mailboxes")
          return
        }
        if (t.kind === 'case') {
          showToast('Cases fill by themselves from the reference number in the subject')
          return
        }
        if (t.kind === 'folder') {
          if (group.every((m) => m.folder === t.id)) return
          patch(mids, { folder: t.id })
          leave(`Moved to ${FOLDER_TITLES[t.id] ?? t.id}`)
        } else {
          const fromName = sel.kind === 'label' && sel.id !== t.id ? sel.id : null
          const f = filingOf(group, t.id, fromName ? { id: fromName, name: fromName } : null)
          if (f.off.length === 0 && f.fresh.length === 0) return showToast(`Already in ${lastName(t.id)}`)
          const set = new Set(mids)
          const mine = accountList.find((x) => x.id === t.accountId)?.email ?? ''
          pushUndo(group)
          setMessages((prev) => prev.map((x) => (set.has(x.id) ? { ...x, ...filed(x, t.id, fromName, mine) } : x)))
          if (f.off.length > 0) leave(`Moved to ${lastName(t.id)}`)
          else doneToast(`Added to ${lastName(t.id)}${many}`)
        }
        break
      }
    }
  }
  // "Mark as read" on a Windows alert does exactly what marking it read in the list does.
  useEffect(() => {
    alertRead.current = (id) => runOp([id], { kind: 'read', read: true })
  })

  /** Drag onto a sidebar folder or label. Same mailbox only. */
  const dropMessages = (ids: string[], target: FolderSel) => runOp(ids, { kind: 'move', target })

  /** Hover buttons on a message row. Acts on the whole selection when the row is part of it. */
  const rowAction = (id: string, action: 'delete' | 'archive' | 'flag' | 'unread') => {
    const ids = rowsFor(id)
    if (action === 'delete') runOp(ids, { kind: 'delete' })
    else if (action === 'archive') runOp(ids, { kind: 'archive' })
    else if (action === 'flag') runOp(ids, { kind: 'toggleFlag' })
    else runOp(ids, { kind: 'toggleRead' })
  }

  const rowActionNow = useRef(rowAction)
  useEffect(() => {
    rowActionNow.current = rowAction
  })

  /** Click on a row: plain opens it, Ctrl/Cmd toggles it in the selection, Shift selects a range. */
  const rowClick = (id: string, mods: { ctrl: boolean; shift: boolean }) => {
    if (mods.shift && anchorId.current) {
      const a = rows.findIndex((r) => r.msg.id === anchorId.current)
      const b = rows.findIndex((r) => r.msg.id === id)
      if (a >= 0 && b >= 0) {
        const [lo, hi] = [Math.min(a, b), Math.max(a, b)]
        setPicked(rows.slice(lo, hi + 1).map((r) => r.msg.id))
        setSelectedId(id)
        return
      }
    }
    if (mods.ctrl) {
      toggleRow(id)
      return
    }
    select(id)
  }
  const toggleRow = (id: string) => {
    const base = pickedRows.length > 0 ? pickedRows : selectedId ? [selectedId] : []
    const next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id]
    anchorId.current = id
    setPicked(next)
    if (next.includes(id)) setSelectedId(id)
    else if (next.length > 0) setSelectedId(next[next.length - 1] as string)
  }

  /** Block: this mail and every later one from the sender go to Junk Email (kept on this device). Unblock takes it back. */
  const blockSender = (m: Message, rowIds: string[]) => {
    const e = m.from.email
    if (isBlockedSender(e)) {
      removeBlocked(e)
      showToast(`Unblocked ${e}`)
      return
    }
    addBlocked(e)
    if (m.folder !== 'junk') runOp(rowIds, { kind: 'move', target: { accountId: m.accountId, kind: 'folder', id: 'junk' } })
    showToast(`Blocked ${e}. Their mail goes to Junk Email.`, { action: { label: 'Undo', onClick: () => removeBlocked(e) } })
  }

  const ctxEntries = (): MenuEntry[] => {
    if (!ctx) return []
    const m = messages.find((x) => x.id === ctx.id)
    if (!m) return []
    const rowIds = rowsFor(ctx.id)
    const bulkMode = rowIds.length > 1
    const mids = new Set(rowsToMids(rowIds))
    const group = messages.filter((x) => mids.has(x.id))
    const anyUnread = group.some((x) => x.unread)
    const allFlagged = flagShown(rowIds)
    const targets = (['inbox', 'archive', 'deleted'] as const).filter((f) => f !== m.folder)
    const out: MenuEntry[] = []
    const readItem: MenuEntry = { type: 'item', label: anyUnread ? 'Mark as read' : 'Mark as unread', icon: 'eye', tone: 'blue', onSelect: () => runOp(rowIds, { kind: 'toggleRead' }) }
    const flagItem: MenuEntry = { type: 'item', label: allFlagged ? 'Remove flag' : 'Flag', icon: 'flag', tone: 'orange', onSelect: () => runOp(rowIds, { kind: 'toggleFlag' }) }
    const colourItem: MenuEntry = { type: 'colour', current: bulkMode ? undefined : m.colour, onPick: (c) => runOp(rowIds, { kind: 'colour', c }), onNew: () => setNewFilter({ rowIds, x: ctx.x, y: ctx.y }) }
    const snoozeItem: MenuEntry = { type: 'item', label: 'Snooze…', icon: 'clock', tone: 'orange', onSelect: () => setWhen({ mode: 'snooze', rowIds }), disabled: m.folder === 'drafts' || m.folder === 'sent' || m.folder === 'scheduled' }
    const answers: MenuEntry[] = [
      { type: 'item', label: 'Reply', icon: 'reply', tone: 'blue', hint: 'R', onSelect: () => reply(false, m) },
      { type: 'item', label: 'Reply all', icon: 'replyAll', tone: 'blue', hint: 'A', onSelect: () => reply(true, m) },
      { type: 'item', label: 'Forward', icon: 'forward', tone: 'blue', hint: 'F', onSelect: () => forward(m) },
    ]
    if (ctx.short && wide) {
      const go = (id: 'inbox' | 'archive' | 'deleted', label: string, icon: 'inbox' | 'archive' | 'trash' | 'safe'): MenuEntry => ({ type: 'item', label, icon, danger: id === 'deleted', onSelect: () => runOp(rowIds, { kind: 'move', target: { accountId: m.accountId, kind: 'folder', id } }) })
      return [
        ...(bulkMode ? [{ type: 'head', label: `${rowIds.length} ${threaded ? 'conversations' : 'mails'} selected` } as MenuEntry] : [...answers, { type: 'sep' } as MenuEntry]),
        readItem,
        flagItem,
        colourItem,
        snoozeItem,
        { type: 'sep' },
        ...(m.folder === 'junk' ? [go('inbox', 'Not junk', 'safe')] : m.folder === 'archive' || m.folder === 'deleted' ? [go('inbox', 'Move to Inbox', 'inbox')] : []),
        ...(m.folder !== 'archive' ? [go('archive', 'Archive', 'archive')] : []),
        ...(m.folder !== 'deleted' ? [go('deleted', 'Delete', 'trash')] : []),
      ]
    }
    // The phone's own screen already has Reply and Forward; it has no second window.
    const phoneHas = new Set(['Reply', 'Reply all', 'Forward', 'Open in new window'])
    if (bulkMode) out.push({ type: 'head', label: `${rowIds.length} conversations selected` })
    else
      out.push(
        ...answers,
        { type: 'item', label: 'Forward as attachment', icon: 'clip', tone: 'blue', onSelect: () => void forwardAsAttachment(m) },
        { type: 'item', label: 'Copy email', icon: 'copy', tone: 'purple', onSelect: () => void copyEmail(m) },
        { type: 'item', label: 'Copy subject', icon: 'copy', onSelect: () => void platform.copyText(m.subject).then((ok) => showToast(ok ? 'Subject copied' : 'Copy was blocked by the browser')) },
        { type: 'item', label: 'Print or save as PDF…', icon: 'print', tone: 'teal', onSelect: () => printThread(m) },
        { type: 'item', label: 'Open in new window', icon: 'expand', onSelect: () => popOut(m) },
        { type: 'item', label: 'Show original', icon: 'draft', onSelect: () => setOriginal(m) },
        ...(ctx.id === (selectedRow?.msg.id ?? '') ? [{ type: 'item', label: 'Find in this mail', icon: 'search', hint: 'F4', onSelect: () => window.dispatchEvent(new CustomEvent('pm-reader-find')) } as MenuEntry] : []),
        { type: 'item', label: 'Translate', icon: 'sparkle', tone: 'blue', onSelect: () => void translateMsg(m) },
        ...(canSpeak() ? [{ type: 'item', label: reading ? 'Stop reading aloud' : 'Read aloud', icon: 'speaker', tone: 'teal', onSelect: () => (reading ? reading.stop() : void readAloud(m)) } as MenuEntry] : []),
        { type: 'item', label: 'Immersive reader', icon: 'book', tone: 'purple', onSelect: () => setImmersive(m) },
        { type: 'sep' },
      )
    out.push(
      readItem,
      flagItem,
      colourItem,
      { type: 'item', label: 'Follow up…', icon: 'flag', tone: 'orange', onSelect: () => setWhen({ mode: 'followup', rowIds }) },
      snoozeItem,
      { type: 'item', label: m.pinned ? 'Unpin' : 'Pin to top', icon: 'pin', tone: 'blue', onSelect: () => runOp(rowIds, { kind: 'pin' }) },
      { type: 'item', label: 'Ignore conversation', icon: 'trash', tone: 'red', onSelect: () => runOp(rowIds, { kind: 'ignore' }), disabled: m.folder === 'deleted' || m.folder === 'drafts' },
      m.folder === 'junk'
        ? { type: 'item', label: 'Not junk', icon: 'safe', tone: 'green', onSelect: () => runOp(rowIds, { kind: 'move', target: { accountId: m.accountId, kind: 'folder', id: 'inbox' } }) }
        : { type: 'item', label: 'Report junk', icon: 'junk', tone: 'orange', onSelect: () => runOp(rowIds, { kind: 'move', target: { accountId: m.accountId, kind: 'folder', id: 'junk' } }), disabled: m.folder === 'drafts' || m.folder === 'sent' || m.folder === 'scheduled' },
      ...(bulkMode || !m.from.email || isOwnDomain(m.from.email) || m.folder === 'sent' || m.folder === 'drafts'
        ? []
        : [{ type: 'item', label: isBlockedSender(m.from.email) ? `Unblock ${m.from.email}` : `Block ${m.from.email}`, icon: 'block', tone: 'red', onSelect: () => blockSender(m, rowIds) } as MenuEntry]),
      { type: 'sep' },
      { type: 'head', label: 'Move to' },
      ...targets.map((f): MenuEntry => ({
        type: 'item',
        label: FOLDER_TITLES[f] ?? f,
        icon: f === 'inbox' ? 'inbox' : f === 'archive' ? 'archive' : 'trash',
        tone: f === 'inbox' ? 'blue' : f === 'archive' ? 'purple' : 'red',
        onSelect: () => runOp(rowIds, { kind: 'move', target: { accountId: m.accountId, kind: 'folder', id: f } }),
        danger: f === 'deleted',
      })),
    )
    if (!wide && view === 'read') out.push({ type: 'sep' }, { type: 'size' })
    if (!wide && !bulkMode && view === 'read') return out.filter((e) => e.type !== 'item' || !phoneHas.has(e.label))
    if (!wide) return out.filter((e) => e.type !== 'item' || e.label !== 'Open in new window')
    return out
  }

  const focusSearch = () => {
    searchEl.current?.focus()
    searchEl.current?.select()
  }
  const goTo = (s: FolderSel) => {
    setScreen('mail')
    setQuery('')
    setSel(s)
    setSelectedId(null)
    setView('list')
    // Focus the list, unless a dialog opened in the meantime (fast typists).
    window.setTimeout(() => {
      if (!document.querySelector('[role="dialog"]')) document.querySelector<HTMLElement>('.scroller')?.focus()
    }, 0)
  }

  // Keyboard shortcuts (Outlook style). The full list is in src/shortcuts.ts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(entered || authUser) || screen !== 'mail') return
      const t = e.target as HTMLElement
      const typing = t.matches('input, textarea, select') || t.isContentEditable
      const mod = e.ctrlKey || e.metaKey
      const k = e.key
      const lk = k.length === 1 ? k.toLowerCase() : k
      if (help || jump || refOpen || ctx) return // dialogs and menus own the keyboard
      // ...also menus and previews opened by a part of the screen (a link's menu in a mail, an attachment preview):
      // arrows, Enter and Esc there must not also move or close things in the mail list underneath.
      if (document.querySelector(':is(.ctx, .modal-backdrop):not(.going *)')) return
      // Mac: ⌘Q quits, ⌘H hides, ⌘M minimises, ⌘W closes, as in every Mac app (Pivot Mail uses Control for these letters).
      if (isMac && e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && MAC_SYSTEM_KEYS.includes(lk)) return

      // ---- global: work even while typing ----
      if (mod && !e.altKey && !e.shiftKey && (lk === 'f' || lk === 'e' || (lk === 'k' && !compose))) {
        e.preventDefault()
        focusSearch()
        return
      }
      if (k === 'F3') {
        e.preventDefault()
        focusSearch()
        return
      }
      if ((mod && k === '/') || k === 'F1') {
        e.preventDefault()
        setHelp(true)
        return
      }
      if (mod && k === ',') {
        e.preventDefault()
        setScreen('settings')
        return
      }
      if (mod && !e.altKey && !e.shiftKey && (lk === 'y' || lk === 'g') && (!typing || t.closest('.tb-search'))) {
        e.preventDefault()
        setJump('go')
        return
      }
      if (mod && e.shiftKey && lk === 'i') {
        e.preventDefault()
        goTo({ accountId, kind: 'folder', id: 'inbox' })
        return
      }
      if ((mod && e.shiftKey && lk === 'm') || (mod && !e.shiftKey && !e.altKey && lk === 'n')) {
        e.preventDefault()
        if (!compose) openCompose()
        return
      }
      if (k === 'F9') {
        e.preventDefault()
        syncNow()
        return
      }
      if (compose || typing) return // the composer and text fields keep their own keys
      // Enter and Space press the button that has the focus (Reply, a folder, a name on the mail). They used to jump to the reading pane.
      if ((k === 'Enter' || k === ' ') && !mod && t.closest('button, a, [role="button"], summary')) return

      // ---- message list ----
      const inReader = Boolean(t.closest('.reader-scroll'))
      const idx = rows.findIndex((r) => r.msg.id === (selectedRow?.msg.id ?? selectedId))
      const go = (n: number) => {
        const row = rows[Math.max(0, Math.min(rows.length - 1, n))]
        if (row) select(row.msg.id)
      }
      const colourKey = /^Digit[0-9]$/.test(e.code) ? Number(e.code.slice(5)) : -1

      if (mod && e.altKey && colourKey >= 0) {
        const c = colourKey === 0 ? undefined : settingsValue.colours[colourKey - 1]?.id
        if (selRows().length === 0 || (colourKey > 0 && !c)) return
        e.preventDefault()
        runOp(selRows(), { kind: 'colour', c })
      } else if (mod && !e.altKey && !e.shiftKey && lk === 'a' && !inReader) {
        e.preventDefault()
        setPicked(rows.map((r) => r.msg.id))
        if (!selectedId && rows[0]) setSelectedId(rows[0].msg.id)
      } else if (mod && !e.altKey && !e.shiftKey && lk === 'a' && inReader) {
        // Reading: select this conversation's words, not the whole window.
        const box = t.closest('.reader-scroll')
        if (!box) return
        e.preventDefault()
        document.getSelection()?.selectAllChildren(box)
      } else if (mod && !e.altKey && !e.shiftKey && lk === 'z') {
        e.preventDefault()
        undo()
      } else if (mod && e.shiftKey && lk === 'v') {
        if (selRows().length === 0) return
        e.preventDefault()
        setJump('move')
      } else if (mod && !e.altKey && lk === 'r') {
        if (!last) return
        e.preventDefault()
        reply(e.shiftKey)
      } else if (mod && !e.altKey && !e.shiftKey && lk === 'p') {
        if (!last) return
        e.preventDefault()
        printThread(last)
      } else if (mod && !e.altKey && !e.shiftKey && lk === 'j') {
        if (!last) return
        e.preventDefault()
        forward()
      } else if (mod && !e.altKey && !e.shiftKey && (lk === 'q' || lk === 'u')) {
        if (selRows().length === 0) return
        e.preventDefault()
        runOp(selRows(), { kind: 'read', read: lk === 'q' })
      } else if (mod && !e.altKey && !e.shiftKey && lk === 'd') {
        if (selRows().length === 0) return
        e.preventDefault()
        runOp(selRows(), { kind: 'delete' })
      } else if (mod && !e.altKey && !e.shiftKey && lk === 'c') {
        // Leave normal text copying alone: only copy the email when nothing is highlighted and focus is not on the attachments.
        if (!selectedRow || window.getSelection()?.toString() || t.closest('.attbar')) return
        e.preventDefault()
        void copyEmail()
      } else if (mod || e.altKey) {
        return
      } else if (!e.shiftKey && (lk === 'r' || lk === 'a' || lk === 'f') && last && last.folder !== 'drafts' && pickedRows.length < 2) {
        // The open mail: R reply, A reply all, F forward (single letters, only when nothing is being typed).
        e.preventDefault()
        if (lk === 'f') forward()
        else void reply(lk === 'a')
      } else if (k === 'n') {
        e.preventDefault()
        openCompose()
      } else if (k === '/') {
        e.preventDefault()
        focusSearch()
      } else if (k === '?') {
        e.preventDefault()
        setHelp(true)
      } else if (!inReader && e.shiftKey && (k === 'ArrowDown' || k === 'ArrowUp')) {
        // Shift+arrows extend the selection from the anchor.
        e.preventDefault()
        const from = rows.findIndex((r) => r.msg.id === (anchorId.current ?? selectedId))
        const to = Math.max(0, Math.min(rows.length - 1, (idx < 0 ? 0 : idx) + (k === 'ArrowDown' ? 1 : -1)))
        const start = from < 0 ? to : from
        const [lo, hi] = [Math.min(start, to), Math.max(start, to)]
        setPicked(rows.slice(lo, hi + 1).map((r) => r.msg.id))
        if (!anchorId.current && rows[start]) anchorId.current = rows[start].msg.id
        if (rows[to]) setSelectedId(rows[to].msg.id)
      } else if (k === 'Escape' && pickedRows.length > 0) {
        e.preventDefault()
        setPicked([])
      } else if (k === 'Escape' && query.trim() && !document.querySelector('[role="dialog"], [role="menu"]')) {
        // Esc ends a search from anywhere in the mail, not only from the search box (Minhaj 2026-12-01): the folder shows again.
        e.preventDefault()
        setQuery('')
        setView('list')
        document.querySelector<HTMLElement>('.scroller')?.focus()
      } else if (!inReader && (k === 'ArrowDown' || lk === 'j')) {
        e.preventDefault()
        go(idx + 1)
      } else if (!inReader && (k === 'ArrowUp' || lk === 'k')) {
        e.preventDefault()
        go(idx < 0 ? 0 : idx - 1)
      } else if (!inReader && k === 'Home') {
        e.preventDefault()
        go(0)
      } else if (!inReader && k === 'End') {
        e.preventDefault()
        go(rows.length - 1)
      } else if (!inReader && k === 'PageDown') {
        e.preventDefault()
        go(idx + 10)
      } else if (!inReader && k === 'PageUp') {
        e.preventDefault()
        go(idx - 10)
      } else if ((k === 'ContextMenu' || (e.shiftKey && k === 'F10')) && selectedRow && !typing) {
        e.preventDefault()
        const el = document.querySelector<HTMLElement>('.row.sel')
        const r = el?.getBoundingClientRect()
        setCtx({ id: selectedRow.msg.id, x: (r?.left ?? 240) + 48, y: (r?.bottom ?? 200) - 8, short: true })
      } else if (k === 'Enter' && selectedRow && selectedRow.msg.folder === 'drafts') {
        e.preventDefault()
        openDraft(selectedRow.msg)
      } else if (k === 'Enter' && selectedRow && pane === 'off' && wide) {
        // No reading pane: Enter opens the mail in its own window, as a double-click does.
        e.preventDefault()
        popOut(selectedRow.msg)
      } else if (k === 'Enter' && selectedRow) {
        e.preventDefault()
        setView('read')
        window.setTimeout(() => {
          if (!document.querySelector('[role="dialog"]')) document.querySelector<HTMLElement>('.reader-scroll')?.focus()
        }, 0)
      } else if (k === 'Delete' && selRows().length > 0) {
        e.preventDefault()
        runOp(selRows(), { kind: 'delete' })
      } else if ((k === 'Backspace' || lk === 'e') && selRows().length > 0) {
        e.preventDefault()
        runOp(selRows(), { kind: 'archive' })
      } else if (k === 'Insert' && selRows().length > 0) {
        e.preventDefault()
        runOp(selRows(), { kind: 'toggleFlag' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const labelUp = sel.kind === 'label' ? parentOf(sel.id, new Set(foldersView[sel.accountId] ?? [])) : ''
  const labelTitle = labelUp ? sel.id.slice(labelUp.length + 1) : sel.id
  const title = sel.kind === 'folder' ? (FOLDER_TITLES[sel.id] ?? sel.id) : sel.kind === 'case' ? `Case ${sel.id}` : sel.kind === 'all' ? ({ inbox: 'All inboxes', sent: 'All sent', drafts: 'All drafts' } as const)[sel.id] : labelTitle
  const showReader = pane !== 'off'
  const paneStyle = { '--folders-w': panes.folders ? `${panes.folders}px` : undefined, '--list-w': panes.list ? `${panes.list}px` : undefined, '--list-h': panes.height ? `${panes.height}px` : undefined } as CSSProperties

  // Windows app with nobody signed in: the app's own small sign-in window takes over (see the effect above); show only the splash.
  if ((!sessionChecked || (authUser && !accountsTried) || desktopSignedOut) && !entered) {
    // Somebody is signed in here: the screen itself at once, with grey shapes for the mails (phone and computer).
    const home = desktopSignedOut || (desktop() && !wide) ? null : homeKnown()
    if (home && wide) return <DeskStart many={home === 'many'} folders={foldersOpen} pane={pane} style={paneStyle} />
    if (home) return <PhoneStart many={home === 'many'} />
    return (
      <div className="splash" role="status" aria-live="polite">
        <BrandLogo size="lg" />
        <p>{authUser ? 'Setting up your account' : 'Loading'}</p>
        <div className="splash-bar" aria-hidden="true"><span /></div>
      </div>
    )
  }
  if (!entered && !authUser)
    return installed() || desktop() ? (
      <SignIn config={authConfig} error={authError} />
    ) : (
      <Suspense fallback={<div className="home-wait" />}>
        <Home config={authConfig} error={authError} />
      </Suspense>
    )

  if (sim === 'expired' || sim === 'denied') {
    return (
      <StatusScreen
        kind={sim}
        account={accountList[0]?.email ?? ''}
        onAction={() => {
          setSim(null)
          // A real sign-in that has ended: back to the sign-in page (mail kept on this device is not touched).
          if (realMode && sim === 'expired') {
            forgetHere()
            setAuthUser(null)
            setRealAccounts(null)
            setMessages([])
          }
        }}
      />
    )
  }

  /** Staff performance: a window over the mail as well (his wish 2026-12-30; it was a page of its own). */
  const perfModal = screen === 'performance' && role === 'admin' ? <PerformancePage sample={!authUser} onClose={() => setScreen('mail')} onToast={showToast} /> : null
  /** Settings open as a window over the mail (not a separate screen), so the header and folders stay in view behind it. */
  const settingsModal =
    screen === 'settings' || screen === 'themes' ? (
      <SettingsPage
        at={screen === 'themes' ? 'look' : undefined}
        topic={wide ? undefined : (topic ?? undefined)}
        look={look}
        onLook={setLook}
        dark={shade === 'dark'}
        onDark={onDark}
        shades={shades}
        role={role}
        accounts={accounts}
        onSignatures={(id, list, newId, replyId) => setSigStore({ ...sigStore, [id]: { list, newId, replyId } })}
        onEditFilters={() => setFilterEdit(true)}
        threaded={threaded}
        onThreaded={setThreaded}
        pane={pane}
        onPane={changePane}
        density={density}
        onDensity={changeDensity}
        logos={logos}
        onLogos={setLogos}
        font={{ family: fontFamily, size: fontSize }}
        onFont={(f) => {
          setFontFamily(f.family)
          setFontSize(f.size)
        }}
        showSmart={showSmart}
        onShowSmart={(v) => {
          setShowSmart(v)
          if (!v) setSmart([])
        }}
        notifications={notif}
        onEnableNotifications={() => void platform.requestNotifications().then(setNotif)}
        signedIn={Boolean(authUser)}
        title={authUser ? (authUser.title ?? '') : undefined}
        onTitle={async (t) => {
          const saved = await saveTitle(t)
          if (saved === null) return false
          setAuthUser((u) => (u ? { ...u, title: saved } : u))
          return true
        }}
        city={city}
        onCity={setCity}
        onBack={() => (setScreen('mail'), setTopic(null))}
        onToast={showToast}
      />
    ) : null

  const gi = gmailInfo[accountId]
  const windowDays = realAccounts?.find((x) => x.id === accountId)?.syncWindowDays ?? 90
  const realEmpty =
    realAccounts && realAccounts.length === 0
      ? 'No mailbox connected yet. Choose Add account in the sidebar.'
      : syncing
        ? 'Loading your mail…'
        : sel.kind === 'case'
          ? `No email carries ${sel.id} yet. Put it in the subject and the email joins this case.`
        : realAccounts?.find((x) => x.id === accountId)?.status === 'needs_reconnect'
          ? 'This mailbox needs to be reconnected. Use the ⋯ menu next to its name.'
          : sel.kind === 'label'
          ? 'No mail in this folder.'
          : `Nothing here from the last ${windowDays} days.${gi && gi !== 'error' ? ` Search to look further back: Gmail holds ${gi.total.toLocaleString()} messages in total.` : ''}`
  const searchingDeep = realMode && deepFor !== null && deepFor === liveKey && liveQuery !== ''
  const emptyText = searchingDeep ? 'Searching all your mail…' : realMode && (!query.trim() || syncing) ? realEmpty : query.trim() ? `No results for “${query.trim()}”` : smart.length > 0 ? 'No messages match these filters' : 'Nothing in this folder'

  const emptyKind: EmptyKind = searchingDeep ? 'searching' : realMode && (!query.trim() || syncing) ? 'folder' : query.trim() ? 'search' : smart.length > 0 ? 'filter' : sel.kind === 'folder' && sel.id === 'inbox' ? 'zero' : 'folder'

  /** What the reading area shows while no mail is open. An empty folder is only called empty once its mail has been looked for. */
  const listLoading = realMode && (syncing || !looked) && !query.trim() && Boolean(realAccounts && realAccounts.length > 0)
  const folderId = sel.kind === 'folder' || sel.kind === 'all' ? sel.id : ''
  const scene: { kind: SceneKind; note?: string; onRetry?: () => void } =
    sim === 'listerror'
      ? { kind: 'error', onRetry: retry }
      : rows.length > 0
        ? { kind: 'reader' }
        : listLoading
          ? { kind: 'loading' }
          : !online
            ? { kind: 'offline' }
            : searchingDeep
              ? { kind: 'searching' }
              : query.trim()
                ? { kind: 'search' }
                : smart.length > 0
                  ? { kind: smart.length > 1 ? 'filter' : smart[0] === 'followup' ? 'flagged' : smart[0] === 'attachments' ? 'attachments' : 'filter' }
                  : realAccounts?.find((x) => x.id === accountId)?.status === 'needs_reconnect'
                    ? { kind: 'reconnect' }
                    : {
                        kind: (['inbox', 'sent', 'drafts', 'archive', 'deleted', 'junk', 'snoozed', 'scheduled'] as const).find((x) => x === folderId) ?? 'folder',
                        // Only the last months are kept here: say so rather than claim there never was any mail.
                        note: realMode && !['inbox', 'drafts', 'snoozed', 'scheduled'].includes(folderId) ? `Nothing from the last ${windowDays} days. Search to look further back.` : undefined,
                      }

  /** Signed in, but no mailbox connected yet: the usual screen, with a welcome in place of the mail. */
  const noMailbox = Boolean(authUser) && accountsTried && realAccounts !== null && realAccounts.length === 0

  /** The controls around the mail: one set, shown as the rail and the folder heading on a computer, or as the top bar on a phone. */
  const bar: BarProps = {
    dark: shade === 'dark',
    onDark,
    shades,
    look,
    onLook: setLook,
    onThemes: () => setScreen('themes'),
    query,
    onQuery: setQuery,
    recent,
    saved,
    searchIn,
    onSearchIn: setSearchIn,
    hereLabel: isNamedScope(sel) ? null : title,
    onCommit: commitSearch,
    onWarmSearch: warmSearch,
    onSave: (q) => setSaved([q, ...saved.filter((x) => x !== q)].slice(0, 12)),
    onRemoveSaved: (q) => setSaved(saved.filter((x) => x !== q)),
    threaded,
    pane,
    density,
    notifications: notif,
    onNew: () => openCompose(),
    onThreaded: setThreaded,
    onPane: changePane,
    onDensity: changeDensity,
    onEnableNotifications: () => void platform.requestNotifications().then(setNotif),
    refOpen,
    onRef: (anchor) => {
          if (refOpen && anchor) setRefOpen(false)
          else {
            setRefAnchor(anchor ?? null)
            setRefOpen(true)
          }
        },
    signedInAs: authUser?.email,
    onSignOut: () => {
          if (authUser && outboxRef.current.some((j) => j.stage === 'send')) {
            showToast('A message is still sending. Try again in a moment.')
            return
          }
          if (authUser) void Promise.race([turnAlertsOff(), new Promise((r) => window.setTimeout(r, 4000))]).then(forgetPersonalData).then(() => signOut()).then(() => { setAuthUser(null); setAuthError(null); setMessages([]); setRealAccounts(null); restartClean() })
          setEntered(false)
        },
    role,
    onPerformance: openPerformance,
    onSettings: (t) => {
      setTopic(t ?? null)
      setScreen('settings')
    },
    onHelp: () => setHelp(true),
    registerSearch: setSearchEl,
    weather,
    subtitle: authUser?.title?.trim() || [authUser ? (role === 'admin' ? 'Administrator' : 'Staff') : 'Preview', authUser ? (authUser.company === 'tmc' ? 'Pivot Travel Management' : 'Pivot Shipping') : ''].filter(Boolean).join(' · '),
    userName: authUser?.name?.trim() || (authUser ? authUser.email.split('@')[0] ?? '' : 'Staff'),
    userPicture: myPhoto ?? authUser?.picture,
    history: noticeLog,
    unseen: noticeLog.filter((h) => h.id > seenLog).length,
    onSeen: () => setSeenLog(noticeLog[0]?.id ?? seenLog),
    onClearHistory: () => setNoticeLog([]),
    foldersOpen,
    onToggleFolders: toggleFolders,
  }
  /** A folder picked in the sidebar or the rail shows that folder: a search under way ends (Minhaj 2026-11-22). */
  const pickFolder = (s: FolderSel) => {
    parkCompose()
    setQuery('')
    setSel(s)
    setSelectedId(null)
    setView('list')
  }

  /** Delete or archive the open mail. On a phone the list comes back at once, without waiting for Gmail. */
  const leaveWith = (action: 'delete' | 'archive') => {
    if (!selectedRow) return
    const id = selectedRow.msg.id
    // A phone, when the person chose so: the next mail slides in first, then this one goes.
    const after = wide ? 'list' : afterDelete()
    if (after !== 'list' && turnPage(after === 'next' ? 1 : -1, () => rowActionNow.current(id, action))) return
    if (!wide) setView('list')
    rowAction(id, action)
  }
  const headActions = [
    ...(scope.some((m) => m.unread) ? [{ label: 'Mark all as read', onClick: markAllRead }] : []),
    ...(sel.kind === 'folder' && sel.id === 'deleted' && scope.length > 0 ? [{ label: 'Empty folder', onClick: () => setConfirmEmpty(true), danger: true }] : []),
  ]
  const selIndex = Math.max(0, accountList.findIndex((a) => a.id === accountId))
  const folderPane = (
        <FolderPane
          head={wide ? <SideHead {...bar} /> : undefined}
          accounts={accountList}
          onMoveAccount={moveAccount}
          sample={!realMode}
          unreadOverride={realMode ? inboxUnread : undefined}
          onAddAccount={() => (realMode ? setConnectDlg('new') : setAccDlg({ mode: 'add' }))}
          onReconnect={(id) => {
            const x = realAccounts?.find((y) => y.id === id)
            if (x) setConnectDlg({ company: x.company })
          }}
          onRemoveAccount={(id) => {
            if (realMode) {
              const x = realAccounts?.find((y) => y.id === id)
              if (x) setConfirmRemove(x)
              return
            }
            const x = accountList.find((y) => y.id === id)
            if (x) setAccDlg({ mode: 'remove', id, name: x.name, email: x.email })
          }}
          messages={messages}
          selection={sel}
          folders={foldersView}
          onFolderAction={folderAction}
          onSelect={pickFolder}
          onDropMessage={dropMessages}
          folded={!wide}
        />
  )
  const manyBoxes = accountList.length > 1
  /** From the empty reading area: a view over all mailboxes, with a filter. */
  const openView = (id: 'inbox' | 'drafts', filter: FilterKey[]) => {
    pickFolder(manyBoxes ? { accountId: sel.accountId, kind: 'all', id } : { accountId: sel.accountId, kind: 'folder', id })
    setSmart(filter)
  }
  const deskHome = (
    <DeskHome
      name={bar.userName}
      counts={[
        { label: 'Unread', note: manyBoxes ? `in ${accountList.length} mailboxes` : 'in your inbox', n: totalUnread, onOpen: () => openView('inbox', ['unread']) },
        { label: 'Flagged', note: 'to follow up', n: homeCounts.flagged, onOpen: () => openView('inbox', ['followup']) },
        { label: 'Drafts', note: 'not sent yet', n: homeCounts.drafts, onOpen: () => openView('drafts', []) },
      ]}
    />
  )
  const readingPane = (
          <ReadingPane
            messages={thread}
            empty={scene}
            opening={opening !== null}
            placeholder={selCase ? <CasePanel key={selCase.ref} c={selCase} onSave={(ch) => saveCase(selCase.ref, ch)} onNewMail={(subject) => openCompose({ subject })} onToast={showToast} /> : wide && scene.kind === 'reader' ? deskHome : undefined}
            onReply={() => reply(false)}
            onReplyAll={() => reply(true)}
            onForward={() => forward()}
            onReplyTo={reply}
            onForwardMsg={forward}
            onMoreMsg={(m, x, y) => setCtx({ id: m.id, x, y })}
            onBack={() => setView('list')}
            onToast={showToast}
            onForwardWith={(files: Attachment[]) => openCompose({ attachments: files })}
            onDelete={() => leaveWith('delete')}
            onArchive={() => leaveWith('archive')}
            where={selectedRow ? [accountList.length > 1 ? accountList.find((a) => a.id === selectedRow.msg.accountId)?.name : '', FOLDER_TITLES[selectedRow.msg.folder] ?? ''].filter(Boolean).join(' · ') : undefined}
            phone={!wide}
            onFlag={() => selectedRow && rowAction(selectedRow.msg.id, 'flag')}
            banner={readerBanner}
            onEditDraft={(m) => {
              // In a conversation the row stands for the mail received, not for the draft.
              const d = m ?? [...thread].reverse().find((x) => x.folder === 'drafts')
              if (d) openDraft(d)
            }}
            onMore={(x, y) => selectedRow && setCtx({ id: selectedRow.msg.id, x, y })}
            onNotJunk={(m) => runOp(rowsFor(m.id), { kind: 'move', target: { accountId: m.accountId, kind: 'folder', id: 'inbox' } })}
            onUnsubscribe={(m) => setUnsub(m)}
            personInfo={personInfo}
            mine={accounts.map((a) => a.email)}
            translations={translations}
            onTranslation={(m, act) => (act === 'close' ? setTranslations((t) => { const n = { ...t }; delete n[m.id]; return n }) : void translateMsg(m, act))}
            onReact={reactTo}
            invite={invite}
            onMailTo={(e) => openCompose({ to: e })}
            onSearchFor={(q) => {
              setQuery(q)
              window.setTimeout(() => searchEl.current?.focus(), 0)
            }}
            flagged={Boolean(selectedRow?.msg.flagged)}
          />
  )

  return (
    <SettingsContext.Provider value={settingsValue}>
    <>
    <Tooltips />
    {!noMailbox && wide && (
        <a className="skip-link" href="#message-list" onClick={(e) => { e.preventDefault(); document.getElementById('message-list')?.focus() }}>
      Skip to message list
    </a>
    )}
    <div
      className={`app${!online ? ' has-banner' : ''}`}
      data-density={density}
      style={paneStyle}
    >
      {wide && <DeskArc side live={online && syncing} />}
      {wide ? (
        <Rail
          {...bar}
          accounts={accountList}
          unread={(id) => (realMode ? (inboxUnread[id] ?? 0) : messages.filter((m) => m.accountId === id && m.folder === 'inbox' && m.unread).length)}
          current={sel.kind === 'all' ? 'all' : sel.accountId}
          onAccount={(id) => pickFolder(id === 'all' ? { accountId: sel.accountId, kind: 'all', id: 'inbox' } : { accountId: id, kind: 'folder', id: 'inbox' })}
        />
      ) : (
        noMailbox && <Toolbar {...bar} />
      )}
      {(wide || noMailbox) && !online && <StatusBanner real={realMode} />}
      {!wide && !noMailbox ? (
        <PhoneMail
          bar={bar}
          alertBoxes={realMode ? accountList.map((x) => ({ id: x.id, name: x.name || x.email, email: x.email })) : undefined}
          onToast={(t) => showToast(t)}
          view={view}
          openId={selectedRow?.msg.id ?? null}
          setView={setView}
          title={title}
          mailbox={sel.kind === 'all' ? null : { name: accountList[selIndex]?.name || accountList[selIndex]?.email || '?', colour: accountColour(selIndex) }}
          subtitle={sel.kind === 'all' ? (accountList.length === 1 ? (accountList[0]?.email ?? '') : `${accountList.length} mailboxes`) : (accountList[selIndex]?.email ?? '')}
          sync={{ state: !online ? 'offline' : syncing ? 'syncing' : realMode && (behind.folder || behind.poll) ? 'behind' : 'synced', last: realMode ? lastSync : SAMPLE_SYNC }}
          onRefresh={refresh}
          banner={online ? undefined : <StatusBanner real={realMode} />}
          rows={rows}
          accounts={sel.kind === 'all' || (query.trim() !== '' && accountList.length > 1) ? Object.fromEntries(accountList.map((x, i) => [x.id, { name: x.name, colour: accountColour(i) }])) : undefined}
          showFolder={query.trim() !== '' && searchIn === 'all'}
          identity={`${sel.kind}/${sel.id}/${sel.accountId}|${query.trim()}|${searchIn}|${smart.join(',')}`}
          emptyText={emptyText}
          emptyKind={emptyKind}
          loading={listLoading}
          searchingMore={searchingDeep}
          error={sim === 'listerror' ? { onRetry: retry, busy: retrying } : undefined}
          filters={filters}
          smart={smart}
          showSmart={showSmart}
          onSmart={toggleSmart}
          onAllMail={() => (setStay(null), setSmart([]))}
          onNewFilter={() => setNewFilter({})}
          onEditFilters={() => setFilterEdit(true)}
          picked={pickedRows}
          setPicked={setPicked}
          onOpen={(id) => {
            const m = messages.find((x) => x.id === id)
            if (m?.folder === 'drafts') openDraft(m)
            else select(id)
          }}
          onAction={(ids, a) => runOp(ids, { kind: a === 'flag' ? 'toggleFlag' : a === 'unread' ? 'toggleRead' : a })}
          onMove={() => setJump('move')}
          onPickedMore={() => pickedRows[0] && setCtx({ id: pickedRows[0], x: 0, y: 0 })}
          anyUnread={pickedRows.length > 0 && rows.some((r) => pickedRows.includes(r.msg.id) && r.unread)}
          headActions={headActions}
          folders={folderPane}
          reader={readingPane}
          unread={totalUnread}
          logos={logos}
          onLogos={setLogos}
          font={`${fontFamily} ${fontSize}`}
        />
      ) : (
      <main className="workspace" data-pane={pane} data-view={noMailbox ? 'welcome' : view} data-folders={foldersOpen ? "on" : "off"} data-moving={foldersMoving ? "1" : undefined} data-shift={shifting ?? undefined}>
        {folderPane}
        {noMailbox && authUser ? (
          <Welcome
            name={authUser.name || authUser.email.split('@')[0] || ''}
            email={authUser.email}
            company={authUser.company === 'tmc' ? 'tmc' : 'scl'}
            problem={connectProblem}
            onOther={() => setConnectDlg('new')}
          />
        ) : (
          <>
        <MessageList
          top={wide && (
            <SearchBox
            query={query}
            onQuery={setQuery}
            recent={recent}
            saved={saved}
            searchIn={searchIn}
            onSearchIn={setSearchIn}
            hereLabel={bar.hereLabel}
            onCommit={commitSearch}
            onSave={bar.onSave}
            onRemoveSaved={bar.onRemoveSaved}
            registerSearch={setSearchEl}
            onWarm={warmSearch}
          />
          )}
          chips={queryChips}
          onRemoveChip={removeChip}
          scopeChip={query.trim() !== '' ? (searchIn === 'all' ? 'All folders' : searchIn === 'here' ? title : `In ${SEARCH_SCOPES.find((o) => o.id === searchIn)?.label ?? ''}`) : null}
          showFolder={query.trim() !== '' && searchIn === 'all'}
          rows={rows}
          selectedId={selectedRow?.msg.id ?? selectedId}
          density={density}
          smart={showSmart ? smart : []}
          smartCounts={smartCounts}
          showSmart={showSmart}
          onToggleSmart={toggleSmart}
          filters={filters}
          onNewFilter={(x, y) => setNewFilter({ x, y })}
          onEditFilters={() => setFilterEdit(true)}
          title={query.trim() !== '' ? 'Results' : title}
          subtitle={showSmart && smart.length > 0 ? `${rows.length} ${threaded ? `conversation${rows.length === 1 ? '' : 's'}` : `mail${rows.length === 1 ? '' : 's'}`}, ${filters.filter((f) => smart.includes(f.key)).map(labelOf).join(' and ')}` : sel.kind === 'all' ? (accountList.length === 1 ? (accountList[0]?.email ?? '') : `${accountList.length} mailboxes`) : (accountList.find((a) => a.id === accountId)?.email ?? '')}
          accountNames={sel.kind === 'all' ? Object.fromEntries(accountList.map((x) => [x.id, x.name])) : undefined}
          picked={pickedRows}
          onRowClick={rowClick}
          onKid={openOne}
          kidSelected={single && single === selectedId ? single : null}
          onToggle={toggleRow}
          onBack={() => setView('folders')}
          onContext={(id, x, y, full) => {
            // The menu comes first; opening the mail behind it (it can be a heavy one) waits its turn instead of delaying the menu.
            setCtx({ id, x, y, short: !full })
            if (!(multi && pickedRows.includes(id))) startTransition(() => select(id))
          }}
          onRowAction={rowAction}
          emptyText={emptyText}
          emptyKind={emptyKind}
          searchingMore={searchingDeep}
          onOpen={openMessage}
          sample={!realMode}
          actions={showSmart && smart.length > 0 ? [{ label: 'Show all', onClick: () => (setStay(null), setSmart([])) }] : headActions}
          error={sim === 'listerror' ? { onRetry: retry, busy: retrying } : undefined}
          sync={{ state: !online ? 'offline' : syncing ? 'syncing' : realMode && (behind.folder || behind.poll) ? 'behind' : 'synced', last: realMode ? lastSync : SAMPLE_SYNC }}
          loading={listLoading}
          motionKey={`${sel.kind}/${sel.id}/${sel.accountId}|${query.trim()}|${smart.join(',')}`}
          onRest={(id) => {
            const row = rows.find((r) => r.msg.id === id)
            if (row) prefetch(row.msg)
          }}
          refClient={(ref) => osFacts[ref]?.client ?? caseNames?.[ref]}
          onSync={syncNow}
        />
        {showReader && multi && (
          <BulkPanel
            count={pickedRows.length}
            subjects={pickedRows.map((id) => rows.find((r) => r.msg.id === id)?.msg.subject ?? '')}
            anyUnread={pickedMidSet.size > 0 && messages.some((m) => pickedMidSet.has(m.id) && m.unread)}
            allFlagged={flagShown(pickedRows)}
            onDelete={() => runOp(pickedRows, { kind: 'delete' })}
            onArchive={() => runOp(pickedRows, { kind: 'archive' })}
            onMove={() => setJump('move')}
            onToggleRead={() => runOp(pickedRows, { kind: 'toggleRead' })}
            onToggleFlag={() => runOp(pickedRows, { kind: 'toggleFlag' })}
            onColour={(c) => runOp(pickedRows, { kind: 'colour', c })}
            onClear={() => setPicked([])}
          />
        )}
        {showReader && !multi && readingPane}
          </>
        )}
        {!noMailbox && foldersOpen && <PaneSplitter kind="folders" label="Resize the folder list" value={panes.folders ?? null} onChange={(v) => setPane1('folders', v)} />}
        {!noMailbox && pane === 'right' && <PaneSplitter kind="list" label="Resize the message list" value={panes.list ?? null} onChange={(v) => setPane1('list', v)} />}
        {!noMailbox && pane === 'bottom' && <PaneSplitter kind="height" label="Resize the message list height" value={panes.height ?? null} onChange={(v) => setPane1('height', v)} />}
      </main>
      )}
      {compose && (
        <Composer
          key={composeKey}
          onDocked={(v) => (composeDocked.current = v)}
          init={compose}
          accounts={accounts}
          offline={!online}
          noSchedule={false}
          mailsToAttach={mailsToAttach}
          mailAsFile={mailAsFile}
          onPopOut={popKey ? undefined : popOutCompose}
          agents={authUser ? (authUser.company === 'scl' ? 'live' : undefined) : 'sample'}
          onSend={(d, opts) => (opts?.sendAt ? scheduleSend(d, opts.sendAt) : sendNow(d))}
          onClose={(draft, discarded) => {
            const id = compose?.draftId
            if (realMode) {
              if (discarded) {
                if (id) setMessages((prev) => prev.filter((x) => x.id !== id))
                const x = draft ?? compose
                const gone = { id: '', accountId: x.accountId, raw: '', messageId: '', gmailDraftId: x.gmailDraftId, draftAccountId: x.draftAccountId, d: x, stage: 'draft' as const, attempts: 0, nextAt: 0, createdAt: 0 }
                if (mayHaveDraft(gone)) void removeDrafts(gone).catch(() => showToast('Draft not deleted in Gmail. Delete it from Drafts.'))
              } else if (draft) void saveDraftReal(draft, id)
            } else if (discarded) {
              if (id) setMessages((prev) => prev.filter((x) => x.id !== id))
            } else if (draft) {
              upsert(fromCompose(draft, id ?? `d-${stamp()}`, 'drafts'))
              clearSlot(draft.key)
            }
            composerExit('close')
            setCompose(null)
            if (discarded) {
              const x = draft
              showToast('Draft discarded', x ? { action: { label: 'Undo', onClick: () => openCompose({ ...x, draftId: undefined, gmailDraftId: undefined, draftAccountId: undefined, draftTried: undefined, key: undefined, unsent: true }) } } : undefined)
            }
          }}
          onDisplaced={(x) => {
            if (displacing.current) {
              displacing.current = false
              if (realMode) void saveDraftReal(x, x.draftId, false)
              else upsert(fromCompose(x, x.draftId ?? `d-${stamp()}`, 'drafts'))
              showToast('Saved to Drafts')
              return
            }
            if (x.key && poppedOut.current === x.key) {
              clearSlot(x.key)
              return
            }
            // The window went away for another screen (Settings): it comes back exactly as it was left.
            setCompose((prev) => (prev ? { ...x, draftId: x.draftId ?? `u-${stamp()}`, unsent: true } : prev))
          }}
          onToast={showToast}
        />
      )}
      {/* The entries only read state; the ref the linter sees is the undo stack used inside the actions, called on click. */}
      {/* oxlint-disable-next-line react/refs */}
      {ctx && <ContextMenu x={ctx.x} y={ctx.y} entries={ctxEntries()} onClose={() => setCtx(null)} />}
      {filterEdit && (
        <FiltersWindow
          list={filters}
          here={loadedCounts}
          count={countMarks}
          onNew={() => setNewFilter({})}
          onRename={(k, n) => void renameColour(k, n)}
          onColour={recolour}
          onUp={(i) => saveList([...filters.slice(0, i - 1), ...filters.slice(i, i + 1), ...filters.slice(i - 1, i), ...filters.slice(i + 1)])}
          onRemove={removeFilter}
          onBack={(k) => saveList([...filters, { key: k }])}
          onClose={() => setFilterEdit(false)}
        />
      )}
      {newFilter && <NewFilter list={filters} at={newFilter.x === undefined ? undefined : { x: newFilter.x, y: newFilter.y ?? 0 }} onAdd={(n, c) => (addColour(n, c, newFilter.rowIds), setNewFilter(null))} onClose={() => setNewFilter(null)} />}
      {when && (
        <WhenDialog
          mode={when.mode}
          onClose={() => setWhen(null)}
          onPick={(iso) => {
            const ids = when.rowIds
            if (when.mode === 'snooze' && iso) runOp(ids, { kind: 'snooze', until: iso })
            else if (when.mode === 'followup') runOp(ids, { kind: 'followup', due: iso })
            setWhen(null)
          }}
        />
      )}
      {reading && <ReadAloudBar title={reading.title} onStop={() => reading.stop()} />}
      {immersive && <ImmersiveReader title={immersive.subject} from={`${immersive.from.name} <${immersive.from.email}>`} text={readableText(immersive)} onClose={() => setImmersive(null)} />}
      {unsub && (
        <ConfirmDialog
          title="Unsubscribe"
          confirm="Unsubscribe"
          onConfirm={() => {
            const m = unsub
            setUnsub(null)
            const u = m.unsubscribe
            if (u?.url) {
              window.open(u.url, '_blank', 'noopener,noreferrer')
              showToast(`The unsubscribe page of ${m.from.name || m.from.email} opened in your browser.`, { kind: 'info' })
            } else if (u?.mailto) {
              const [to, qs] = u.mailto.split('?')
              const subject = new URLSearchParams(qs ?? '').get('subject') || 'unsubscribe'
              openCompose({ to: decodeURIComponent(to ?? ''), subject, accountId: m.accountId })
            }
          }}
          onClose={() => setUnsub(null)}
        >
          Stop getting mail from {m_name(unsub)}? {unsub.unsubscribe?.url ? 'Their unsubscribe page opens in your browser.' : 'A short unsubscribe mail is prepared for you to send.'}
        </ConfirmDialog>
      )}
      {original && <OriginalDialog msg={original} onClose={() => setOriginal(null)} />}
      {confirmEmpty && (
        <ConfirmDialog title="Empty Deleted Items" confirm="Empty folder" danger onConfirm={emptyDeleted} onClose={() => setConfirmEmpty(false)}>
          Permanently delete {scope.length} message{scope.length === 1 ? '' : 's'} in {accountList.find((x) => x.id === accountId)?.name}? This cannot be undone.
        </ConfirmDialog>
      )}
      {connectDlg && <ConnectDialog initial={connectDlg === 'new' ? undefined : connectDlg} onClose={() => setConnectDlg(null)} />}
      {confirmRemove && (
        <ConfirmDialog
          title="Remove account"
          confirm="Remove account"
          danger
          onClose={() => setConfirmRemove(null)}
          onConfirm={() => {
            const x = confirmRemove
            setConfirmRemove(null)
            void disconnectAccount(x.id).then((ok) => {
              showToast(ok ? `${x.email} removed` : 'Could not remove the account. You may not have permission.')
              if (ok) {
                void platform.cache.clearAccount(x.id)
                setMessages((prev) => prev.filter((m) => m.accountId !== x.id))
              }
              void loadAccounts()
            })
          }}
        >
          Pivot Mail will stop using {confirmRemove.email} and forget its saved permission. Mail in Gmail is not touched. You can add it again at any time.
        </ConfirmDialog>
      )}
      {accDlg && <AccountDialog state={accDlg} existing={accountList.map((x) => x.email.toLowerCase())} onAdd={addAccount} onRemove={removeAccount} onClose={() => setAccDlg(null)} />}
      {folderDlg && (
        <FolderDialog
          state={folderDlg}
          accountName={accountList.find((x) => x.id === folderDlg.accountId)?.name ?? ''}
          existing={foldersView[folderDlg.accountId] ?? []}
          count={folderDlg.mode === 'delete' ? messages.filter((m) => m.accountId === folderDlg.accountId && m.labels.some((l) => l === folderDlg.name || isInside(l, folderDlg.name))).length : 0}
          gmail={realMode}
          onSubmit={submitFolder}
          onClose={() => setFolderDlg(null)}
        />
      )}
      {help && <ShortcutHelp onClose={() => setHelp(false)} />}
      {settingsModal}
      {perfModal}
      {jump && (
        <FolderJump
          mode={jump}
          accounts={accountList}
          folders={foldersView}
          cases={cases}
          caseNames={caseNames}
          accountId={(jump === 'move' && messages.find((m) => m.id === selRows()[0])?.accountId) || accountId}
          onClose={() => setJump(null)}
          onPick={(s) => {
            if (jump === 'move') {
              if (selRows().length > 0) dropMessages(selRows(), s)
            } else goTo(s)
          }}
        />
      )}
      {refOpen && refGeneratorOn() && (
        <RefGenerator
          anchor={refAnchor}
          onClose={() => setRefOpen(false)}
          onToast={showToast}
          onNewMail={(subject) => openCompose({ subject })}
          real={authUser ? { company: authUser.company === 'tmc' ? 'tmc' : 'scl', companies: caseCompanies.length > 0 ? caseCompanies : undefined, linked: osLinked, onCreate: createCase, picks: fetchPicks } : undefined}
        />
      )}
      <Notices notices={notices} onDismiss={dismissNotice} lead={
            (() => {
              // Undo send: its own card, with the way back in it (Ctrl+Z does the same). Read from the outbox, so it is there after a
              // reload too, and for a mail written in its own window.
              const undoable = outbox.filter(canTakeBack).length + heldBuilding
              if (undoable > 0 && !outboxActive) {
                return (
                  <div className="status-card progress" role="status">
                    <NoticeSign kind="progress" />
                    <span className="status-card-text">{undoable > 1 ? `Sending ${undoable}…` : 'Sending…'}</span>
                    <button type="button" className="status-card-action" title={`Undo (${combo('Z')})`} onClick={() => undoSend()}>
                      Undo
                    </button>
                  </div>
                )
              }
              const waiting = outbox.filter((j) => j.stage === 'send' && !isHeld(j)).length
              const n = waiting + sendingCount
              if (n === 0) return null
              // On its way now, or waiting for its next try (offline, Gmail busy, answer lost): then it says so, with Retry now.
              if (sendingCount > 0 || outboxActive) {
                return (
                  <div className="status-card progress" role="status">
                    <NoticeSign kind="progress" />
                    <span className="status-card-text">{n > 1 ? `Sending ${n}…` : 'Sending…'}</span>
                  </div>
                )
              }
              const why = outbox.find((j) => j.stage === 'send' && j.lastError)?.lastError
              return (
                <div className="status-card progress outbox-wait" role="status">
                  <span className="status-card-icon" aria-hidden="true">
                    <Icon name="clock" size={16} tone="orange" />
                  </span>
                  <span className="status-card-text">
                    {n > 1 ? `${n} messages waiting to send.` : 'Message waiting to send.'} {why === 'You are offline.' ? 'Sends when online.' : 'Retrying.'}
                  </span>
                  <button type="button" className="status-card-action" onClick={() => void retryOutboxNow()}>
                    Retry now
                  </button>
                </div>
              )
            })()
          } />
    </div>
    </>
    </SettingsContext.Provider>
  )
}
