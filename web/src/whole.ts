import type { Attachment, Message } from './types'
import { looksArabicGarbled, looksTwiceRead } from './arabicFix'

/** An attachment whose bytes can be had: from Gmail (source) or a file picked on this computer that is still in memory. */
export const usableFile = (a: Attachment): boolean => Boolean(a.source) || (typeof File !== 'undefined' && a.file instanceof File)

/**
 * The whole message is here: its full text, and every attachment can actually be fetched.
 *
 * A copy made on this computer when a mail was sent lists the files that were attached, but only while the app stays open: the
 * Windows and Mac apps keep their copy of the mailbox in a database that stores the file's name, not the file. After a restart
 * that copy still said "complete", so the real message was never fetched from Gmail and Forward went out without the
 * attachments (Minhaj 2026-11-30). Such a copy now counts as incomplete and is fetched from Gmail, where every file has its source.
 */
export const isWhole = (m: Message): boolean => Boolean(m.loaded) && m.attachments.every(usableFile) && !looksArabicGarbled(m.body) && !looksTwiceRead(m.body) // a copy with garbled Arabic or Chinese is read again from Gmail
