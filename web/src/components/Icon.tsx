import * as Mini from '@heroicons/react/20/solid'
import * as Micro from '@heroicons/react/16/solid'
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Archive, ArrowRight, ArrowUp, Ban, Baseline, Bell, BellOff, Boxes, Building2, Calendar, Car, CaseSensitive, Check, ChevronDown, ChevronLeft, CircleAlert, Clock, Cloud, Columns2, Copy, Crop, Download, Ellipsis, LogOut, ExternalLink, File, Flag, FlipHorizontal2, Folder, Forward, Hash, Highlighter, Hotel, IdCard, Image, Inbox, IndentDecrease, IndentIncrease, Layers, Link, List, ListOrdered, Lock, Mail, MailOpen, Maximize2, Menu, MessagesSquare, Minimize2, Minus, Moon, OctagonAlert, Omega, Package, Paintbrush, PanelLeft, Paperclip, PilcrowLeft, PilcrowRight, Pin, Plane, Plus, Printer, Redo2, RemoveFormatting, Reply, ReplyAll, RotateCw, ScanLine, Search, Send, Settings2, ShieldCheck, Ship, Smile, Sparkles, SquarePen, Strikethrough, Subscript, Sun, Superscript, Table, Tag, Trash2, TriangleAlert, Truck, Undo2, User, Users, X, Zap, ZoomIn } from 'lucide-react'
import { Accessibility, BookOpen, Globe, ListFilter, Signature, Volume2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ComponentType, SVGProps } from 'react'

/**
 * The app's icons: Heroicons solid, in the drawing made for the size shown (Minhaj, 2026-12-01: the outline set, drawn for 24 px
 * and shown at 14-18 px, looked thin and soft on screen; he chose the solid "mini" set). Up to 16 px the 16 px "micro" drawing is
 * used, larger the 20 px "mini" one: lines land on whole pixels, so they stay crisp. The names stay the same.
 */
type Hero = ComponentType<SVGProps<SVGSVGElement> & { title?: string }>

const HERO = {
  compose: [Mini.PencilSquareIcon, Micro.PencilSquareIcon],
  trash: [Mini.TrashIcon, Micro.TrashIcon],
  archive: [Mini.ArchiveBoxIcon, Micro.ArchiveBoxIcon],
  reply: [Mini.ArrowUturnLeftIcon, Micro.ArrowUturnLeftIcon],
  forward: [Mini.ArrowUturnRightIcon, Micro.ArrowUturnRightIcon],
  tag: [Mini.TagIcon, Micro.TagIcon],
  flag: [Mini.FlagIcon, Micro.FlagIcon],
  clip: [Mini.PaperClipIcon, Micro.PaperClipIcon],
  search: [Mini.MagnifyingGlassIcon, Micro.MagnifyingGlassIcon],
  inbox: [Mini.InboxIcon, Micro.InboxIcon],
  send: [Mini.PaperAirplaneIcon, Micro.PaperAirplaneIcon],
  draft: [Mini.DocumentTextIcon, Micro.DocumentTextIcon],
  chevron: [Mini.ChevronDownIcon, Micro.ChevronDownIcon],
  back: [Mini.ChevronLeftIcon, Micro.ChevronLeftIcon],
  close: [Mini.XMarkIcon, Micro.XMarkIcon],
  check: [Mini.CheckIcon, Micro.CheckIcon],
  users: [Mini.UsersIcon, Micro.UsersIcon],
  eye: [Mini.EyeIcon, Micro.EyeIcon],
  folder: [Mini.FolderIcon, Micro.FolderIcon],
  download: [Mini.ArrowDownTrayIcon, Micro.ArrowDownTrayIcon],
  bell: [Mini.BellIcon, Micro.BellIcon],
  layout: [Mini.ViewColumnsIcon, Micro.ViewColumnsIcon],
  threads: [Mini.ChatBubbleLeftRightIcon, Micro.ChatBubbleLeftRightIcon],
  menu: [Mini.Bars3Icon, Micro.Bars3Icon],
  lock: [Mini.LockClosedIcon, Micro.LockClosedIcon],
  listBullet: [Mini.ListBulletIcon, Micro.ListBulletIcon],
  undo: [Mini.ArrowUturnLeftIcon, Micro.ArrowUturnLeftIcon],
  redo: [Mini.ArrowUturnRightIcon, Micro.ArrowUturnRightIcon],
  strike: [Mini.StrikethroughIcon, Micro.StrikethroughIcon],
  table: [Mini.TableCellsIcon, Micro.TableCellsIcon],
  image: [Mini.PhotoIcon, Micro.PhotoIcon],
  hrule: [Mini.MinusIcon, Micro.MinusIcon],
  emoji: [Mini.FaceSmileIcon, Micro.FaceSmileIcon],
  highlight: [Mini.PaintBrushIcon, Micro.PaintBrushIcon],
  importance: [Mini.ExclamationCircleIcon, Micro.ExclamationCircleIcon],
  listNumber: [Mini.NumberedListIcon, Micro.NumberedListIcon],
  link: [Mini.LinkIcon, Micro.LinkIcon],
  alignLeft: [Mini.Bars3BottomLeftIcon, Micro.Bars3BottomLeftIcon],
  alignRight: [Mini.Bars3BottomRightIcon, Micro.Bars3BottomRightIcon],
  sun: [Mini.SunIcon, Micro.SunIcon],
  moon: [Mini.MoonIcon, Micro.MoonIcon],
  cloud: [Mini.CloudIcon, Micro.CloudIcon],
  storm: [Mini.BoltIcon, Micro.BoltIcon],
  sparkle: [Mini.SparklesIcon, Micro.SparklesIcon],
  arrow: [Mini.ArrowRightIcon, Micro.ArrowRightIcon],
  arrowUp: [Mini.ArrowUpIcon, Micro.ArrowUpIcon],
  building: [Mini.BuildingOffice2Icon, Micro.BuildingOffice2Icon],
  junk: [Mini.ShieldExclamationIcon, Micro.ShieldExclamationIcon],
  signout: [Mini.ArrowRightStartOnRectangleIcon, Micro.ArrowRightStartOnRectangleIcon],
  block: [Mini.NoSymbolIcon, Micro.NoSymbolIcon],
  safe: [Mini.ShieldCheckIcon, Micro.ShieldCheckIcon],
  unsubscribe: [Mini.BellSlashIcon, Micro.BellSlashIcon],
  warn: [Mini.ExclamationTriangleIcon, Micro.ExclamationTriangleIcon],
  pin: [Mini.MapPinIcon, Micro.MapPinIcon],
  print: [Mini.PrinterIcon, Micro.PrinterIcon],
  popout: [Mini.ArrowTopRightOnSquareIcon, Micro.ArrowTopRightOnSquareIcon],
  user: [Mini.UserIcon, Micro.UserIcon],
  more: [Mini.EllipsisHorizontalIcon, Micro.EllipsisHorizontalIcon],
  copy: [Mini.DocumentDuplicateIcon, Micro.DocumentDuplicateIcon],
  settings: [Mini.Cog6ToothIcon, Micro.Cog6ToothIcon],
  important: [Mini.ExclamationCircleIcon, Micro.ExclamationCircleIcon],
  hash: [Mini.HashtagIcon, Micro.HashtagIcon],
  expand: [Mini.ArrowsPointingOutIcon, Micro.ArrowsPointingOutIcon],
  collapse: [Mini.ArrowsPointingInIcon, Micro.ArrowsPointingInIcon],
  clock: [Mini.ClockIcon, Micro.ClockIcon],
  plus: [Mini.PlusIcon, Micro.PlusIcon],
  passport: [Mini.IdentificationIcon, Micro.IdentificationIcon],
  hotel: [Mini.BuildingOfficeIcon, Micro.BuildingOfficeIcon],
  truck: [Mini.TruckIcon, Micro.TruckIcon],
  package: [Mini.CubeIcon, Micro.CubeIcon],
  boxes: [Mini.Square3Stack3DIcon, Micro.Square3Stack3DIcon],
  clearance: [Mini.ShieldCheckIcon, Micro.ShieldCheckIcon],
} satisfies Record<string, [Hero, Hero]>

/**
 * Heroicons has no drawing for these. Each is drawn here on Heroicons' 24 px grid with round ends and a 2 px line, heavy
 * enough to sit with the solid set. Paths are separated by "|".
 */
const CLOUD = 'M2.25 13.5a4.5 4.5 0 0 0 4.5 4.5H18a3.75 3.75 0 0 0 1.332-7.257 3 3 0 0 0-3.758-3.848 5.25 5.25 0 0 0-10.233 2.33A4.502 4.502 0 0 0 2.25 13.5Z'
const DRAWN = {
  justify: 'M3.75 6.75h16.5|M3.75 12h16.5|M3.75 17.25h16.5',
  superscript: 'M4.5 9l7.5 9|M12 9l-7.5 9|M15.5 5.2a1.6 1.6 0 1 1 2.8 1L15.5 9.75h3.25',
  subscript: 'M4.5 6l7.5 9|M12 6l-7.5 9|M15.5 15.7a1.6 1.6 0 1 1 2.8 1L15.5 20.25h3.25',
  lineSpacing: 'M10.5 6.75h9.75|M10.5 12h9.75|M10.5 17.25h9.75|M5.25 4.5v15|M3 6.75l2.25-2.25L7.5 6.75|M3 17.25l2.25 2.25 2.25-2.25',
  painter: 'M4.5 4.5h12v4.5h-12z|M16.5 6.75h2.25v4.5H10.5v3|M9 14.25h3v6h-3z',
  textCase: 'M3 18l4.5-12L12 18|M4.7 13.5h5.6|M19.1 15a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 1 1 5.2 0|M19.1 12.4V18',
  findReplace: 'M10.5 15.75a5.25 5.25 0 1 0 0-10.5a5.25 5.25 0 0 0 0 10.5z|M14.25 14.25l5.25 5.25',
  symbol: 'M5.25 19.5h4.5v-1.9a6.75 6.75 0 1 1 4.5 0v1.9h4.5',
  calendar: 'M4.5 6.75h15v12.75h-15z|M4.5 10.5h15|M8.25 4.5v4.5|M15.75 4.5v4.5',
  rotate: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3|M19.5 3.75v4.5H15',
  flip: 'M12 3.75v16.5|M9.75 6.75 4.5 17.25h5.25z|M14.25 6.75l5.25 10.5h-5.25z',
  crop: 'M6.75 3v14.25h14.25|M3 6.75h14.25V21',
  screenshot: 'M4.5 8.25V5.25h3|M16.5 5.25h3v3|M19.5 15.75v3h-3|M7.5 18.75h-3v-3|M9.75 12a2.25 2.25 0 1 0 4.5 0a2.25 2.25 0 1 0-4.5 0',
  zoom: 'M10.5 15.75a5.25 5.25 0 1 0 0-10.5a5.25 5.25 0 0 0 0 10.5z|M14.25 14.25l5.25 5.25|M8.25 10.5h4.5|M10.5 8.25v4.5',
  replyAll: 'M7.5 15 1.5 9l6-6|M12 15 6 9l6-6|M6 9h9a6 6 0 0 1 0 12h-3',
  indent: 'M3.75 6.75h16.5|M11.25 12h9|M3.75 17.25h16.5|M3.75 9.75 6.75 12l-3 2.25',
  outdent: 'M3.75 6.75h16.5|M11.25 12h9|M3.75 17.25h16.5|M6.75 9.75 3.75 12l3 2.25',
  ltr: 'M9.75 3.75v9|M13.5 3.75v9|M8.25 3.75h7.5|M9.75 8.25a2.25 2.25 0 0 1 0-4.5|M3.75 18.75h15.75|M17.25 16.5l2.25 2.25-2.25 2.25',
  rtl: 'M9.75 3.75v9|M13.5 3.75v9|M8.25 3.75h7.5|M9.75 8.25a2.25 2.25 0 0 1 0-4.5|M20.25 18.75H4.5|M6.75 16.5 4.5 18.75 6.75 21',
  alignCenter: 'M3.75 6.75h16.5|M3.75 12h16.5|M8.25 17.25h7.5',
  textColor: 'M6.75 15.75 12 3.75l5.25 12|M8.4 12h7.2|M4.5 20.25h15',
  clearFormat: 'M6.75 4.5h10.5|M12 4.5 9 16.5|M4.5 4.5l15 15',
  rain: `${CLOUD}|M8.25 20.25 7.5 21.75|M12.75 20.25 12 21.75|M17.25 20.25l-.75 1.5`,
  fog: 'M3.75 8.25h16.5|M3 12h18|M3.75 15.75h16.5|M6.75 19.5h10.5',
  car: 'M4.5 13.5l1.5-4.5a1.5 1.5 0 0 1 1.42-1.03h9.16a1.5 1.5 0 0 1 1.42 1.03l1.5 4.5|M3.75 13.5h16.5v3.75H3.75z|M6.75 17.25v1.5|M17.25 17.25v1.5|M7.5 15.375h.008|M16.5 15.375h.008',
  ship: 'M3 15l1.6 4.2a2 2 0 0 0 1.9 1.3h11a2 2 0 0 0 1.9-1.3L21 15H3z|M5.25 15V9h13.5v6|M9 9V5.25h6V9|M12 5.25V3',
  plane: 'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z',
} as const

type SolidName = keyof typeof HERO | keyof typeof DRAWN

/**
 * The line icons used everywhere outside the message list (Minhaj, 2026-12-22: the Hyperbox look, with the list as it was).
 * Lucide, 1.5 line. A name that is not here keeps its solid drawing.
 */
const LINE: Partial<Record<IconName, LucideIcon>> = {
  compose: SquarePen,
  trash: Trash2,
  archive: Archive,
  reply: Reply,
  forward: Forward,
  tag: Tag,
  flag: Flag,
  clip: Paperclip,
  search: Search,
  inbox: Inbox,
  send: Send,
  draft: File,
  chevron: ChevronDown,
  back: ChevronLeft,
  close: X,
  check: Check,
  users: Users,
  eye: MailOpen,
  folder: Folder,
  download: Download,
  bell: Bell,
  layout: Columns2,
  threads: MessagesSquare,
  menu: Menu,
  lock: Lock,
  listBullet: List,
  undo: Undo2,
  redo: Redo2,
  strike: Strikethrough,
  table: Table,
  image: Image,
  hrule: Minus,
  emoji: Smile,
  highlight: Highlighter,
  importance: CircleAlert,
  listNumber: ListOrdered,
  link: Link,
  alignLeft: AlignLeft,
  alignRight: AlignRight,
  sun: Sun,
  moon: Moon,
  cloud: Cloud,
  storm: Zap,
  sparkle: Sparkles,
  arrow: ArrowRight,
  arrowUp: ArrowUp,
  building: Building2,
  junk: OctagonAlert,
  signout: LogOut,
  block: Ban,
  safe: ShieldCheck,
  unsubscribe: BellOff,
  warn: TriangleAlert,
  pin: Pin,
  print: Printer,
  popout: ExternalLink,
  user: User,
  more: Ellipsis,
  copy: Copy,
  settings: Settings2,
  important: CircleAlert,
  hash: Hash,
  expand: Maximize2,
  collapse: Minimize2,
  clock: Clock,
  plus: Plus,
  passport: IdCard,
  hotel: Hotel,
  truck: Truck,
  package: Package,
  boxes: Boxes,
  clearance: ShieldCheck,
  replyAll: ReplyAll,
  findReplace: Search,
  calendar: Calendar,
  screenshot: ScanLine,
  textColor: Baseline,
  symbol: Omega,
  sidebar: PanelLeft,
  signature: Signature,
  book: BookOpen,
  speaker: Volume2,
  access: Accessibility,
  globe: Globe,
  layers: Layers,
  filter: ListFilter,
  minus: Minus,
  mail: Mail,
  alignCenter: AlignCenter,
  justify: AlignJustify,
  ltr: PilcrowRight,
  rtl: PilcrowLeft,
  indent: IndentIncrease,
  outdent: IndentDecrease,
  superscript: Superscript,
  subscript: Subscript,
  painter: Paintbrush,
  textCase: CaseSensitive,
  clearFormat: RemoveFormatting,
  zoom: ZoomIn,
  crop: Crop,
  rotate: RotateCw,
  flip: FlipHorizontal2,
  car: Car,
  ship: Ship,
  plane: Plane,
}

export type IconName = SolidName | 'sidebar' | 'layers' | 'filter' | 'minus' | 'mail' | 'signature' | 'book' | 'speaker' | 'access' | 'globe'

export type Tone = 'red' | 'orange' | 'blue' | 'purple' | 'green' | 'teal' | 'gray'

type IconProps = { size?: number; tone?: Tone; className?: string }

/** The five sizes: 14 small, 16 standard, 18 medium, 20 large, 24 feature. Anything asked for is drawn at the nearest one. */
const fit = (n: number) => (n <= 14 ? 14 : n <= 16 ? 16 : n <= 18 ? 18 : n <= 20 ? 20 : 24)

export function Icon({ name, ...p }: IconProps & { name: IconName }) {
  const Line = LINE[name]
  if (!Line) return <SolidIcon name={name as SolidName} {...p} />
  const cls = [p.tone ? `ic ic-${p.tone}` : '', p.className ?? ''].filter(Boolean).join(' ') || undefined
  return <Line size={fit(p.size ?? 18)} strokeWidth={1.35} absoluteStrokeWidth className={cls} aria-hidden="true" focusable="false" />
}

/** The solid drawing: the message list only. */
export function SolidIcon({ name, size = 18, tone, className: extra }: { name: SolidName; size?: number; tone?: Tone; className?: string }) {
  const className = [tone ? `ic ic-${tone}` : '', extra ?? ''].filter(Boolean).join(' ') || undefined
  if (name in HERO) {
    const [mini, micro] = HERO[name as keyof typeof HERO] as [Hero, Hero]
    const C = size <= 16 ? micro : mini
    return <C width={size} height={size} className={className} aria-hidden="true" focusable="false" />
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {DRAWN[name as keyof typeof DRAWN].split('|').map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
