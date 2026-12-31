/** A pretend Gmail with labels, for folders.cjs and filters.cjs: it remembers what it was asked in `log`. */
const ME = 'ann@pivotscl.com', ACC = '11111111-1111-4111-8111-111111111111', H = { 'access-control-allow-origin': '*' }
const J = (r, b, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: H, body: JSON.stringify(b) })
const NAMES = ['FLEXY', 'FLEXY/HAFEDH', 'FLEXY/HAFEDH/PVT642-2X40HC', 'FLEXY/HAFEDH/PVT647-SZ25', 'JERAISY', 'JERAISY/PVT675-SHA', 'AHMED NABIL/PVT660']
class Gmail {
  constructor() {
    this.labels = new Map(NAMES.map((n, i) => [`Label_${i + 1}`, n])); this.log = []; this.hist = 1000; this.events = []; this.refuse = () => 0; this.asked = 0; this.colours = new Map()
    const day = 86400000, add = (id, subject, labelIds, age) => [id, { id, threadId: `t${id}`, labelIds, at: Date.now() - age, subject }]
    this.msgs = new Map([add('m1', 'In the inbox', ['INBOX', 'Label_3', 'UNREAD'], 1e6), add('m2', 'Archived one', ['Label_3'], 2 * day), add('m3', 'A year old', ['Label_3'], 370 * day), add('m4', 'Thrown away', ['Label_3', 'TRASH'], day), add('m5', 'Of HAFEDH itself', ['INBOX', 'Label_2'], day), add('m6', 'Unfiled', ['INBOX'], 2e6), add('m7', 'Re: Unfiled earlier', ['INBOX'], 3e6)]); this.msgs.get('m7').threadId = 'tm6'
  }
  full(m) { return { id: m.id, threadId: m.threadId, labelIds: m.labelIds, snippet: 'x', internalDate: String(m.at), historyId: '1', payload: { mimeType: 'text/plain', headers: [{ name: 'From', value: 'Client <c@x.example>' }, { name: 'To', value: ME }, { name: 'Subject', value: m.subject }, { name: 'Date', value: new Date(m.at).toUTCString() }], body: { size: 5, data: 'SGVsbG8' } } } }
  handle(r) {
    const q = r.request(), u = new URL(q.url()), M = q.method(), p = u.pathname.replace('/gmail/v1/users/me', '')
    if (M === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...H, 'access-control-allow-methods': '*', 'access-control-allow-headers': 'authorization,content-type' } })
    if (p.startsWith('/batch')) {
      const ids = [...q.postData().matchAll(/\/messages\/(m\d+)/g)].map((x) => x[1])
      return r.fulfill({ status: 200, headers: { ...H, 'access-control-expose-headers': 'content-type', 'content-type': 'multipart/mixed; boundary=bb' }, body: ids.map((id, i) => `--bb\r\nContent-Type: application/http\r\nContent-ID: <response-item${i}>\r\n\r\nHTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(this.full(this.msgs.get(id)))}\r\n`).join('') + '--bb--' })
    }
    const id = /^\/labels\/(Label_\d+)$/.exec(p)?.[1]
    if (id && M === 'PATCH') { const { name, color } = JSON.parse(q.postData()); if (color) { this.colours.set(id, color.backgroundColor); if (!name) return J(r, { id }) } this.log.push(`${this.labels.get(id)} > ${name}`); const no = this.refuse(name); if (no) return J(r, { error: { code: no } }, no); this.labels.set(id, name); return J(r, { id, name }) }
    if (id && M === 'DELETE') { this.log.push(`x ${this.labels.get(id)}`); this.labels.delete(id); for (const m of this.msgs.values()) m.labelIds = m.labelIds.filter((l) => l !== id); return r.fulfill({ status: 204, headers: H }) }
    if (p === '/labels' && M === 'POST') { const { name, color } = JSON.parse(q.postData()), n = `Label_${50 + this.log.length}`; if (color && this.badColour) return J(r, { error: { code: 400 } }, 400); if (color) this.colours.set(n, color.backgroundColor); this.log.push(`+ ${name}`); this.labels.set(n, name); return J(r, { id: n, name }) }
    if (p === '/labels') { this.asked++; return J(r, { labels: [...['INBOX', 'SENT', 'DRAFT', 'TRASH', 'SPAM', 'UNREAD', 'STARRED'].map((x) => ({ id: x, name: x, type: 'system' })), ...[...this.labels].map(([i, name]) => ({ id: i, name, type: 'user' }))] }) }
    if (p.startsWith('/labels/')) return J(r, { messagesUnread: 1, messagesTotal: [...this.msgs.values()].filter((m) => m.labelIds.includes(p.slice(8))).length })
    if (p === '/profile') return J(r, { emailAddress: ME, messagesTotal: 6, threadsTotal: 6, historyId: String(this.hist) })
    if (p === '/history') return J(r, { historyId: String(this.hist), history: this.events.filter((e) => +e.id > +u.searchParams.get('startHistoryId')) })
    if (p === '/messages') {
      const s = u.searchParams.get('q') || '', L = u.searchParams.getAll('labelIds'), days = +(/newer_than:(\d+)d/.exec(s)?.[1] ?? 1e5)
      const l = [...this.msgs.values()].filter((m) => L.every((a) => m.labelIds.includes(a)) && (L.includes('TRASH') || !m.labelIds.includes('TRASH')) && Date.now() - m.at < days * 86400000 && !/has:attachment/.test(s) && (L.length || !/in:|is:/.test(s)))
      return J(r, { messages: l.map((m) => ({ id: m.id, threadId: m.threadId })) })
    }
    if (p === '/messages/batchModify') { const b = JSON.parse(q.postData()); for (const id of b.ids) { const m = this.msgs.get(id); m.labelIds = [...new Set([...m.labelIds, ...b.addLabelIds])].filter((x) => !b.removeLabelIds.includes(x)) } this.log.push(`one ${b.ids} +${b.addLabelIds.map((x) => this.labels.get(x) ?? x)} -${b.removeLabelIds.map((x) => this.labels.get(x) ?? x)}`); return r.fulfill({ status: 204, headers: H }) }
    const bin = /^\/(threads|messages)\/(\w+)\/(un)?trash$/.exec(p)
    if (bin) { this.log.push(`${bin[3] ?? ''}trash ${bin[1]} ${bin[2]}`); for (const m of this.msgs.values()) if (bin[1] === 'threads' ? m.threadId === bin[2] : m.id === bin[2]) m.labelIds = bin[3] ? m.labelIds.filter((x) => x !== 'TRASH') : [...m.labelIds.filter((x) => x !== 'INBOX'), 'TRASH']; return J(r, { id: bin[2] }) }
    const mod = /^\/threads\/t(m\d+)\/modify$/.exec(p)?.[1]
    if (mod) { const b = JSON.parse(q.postData()); this.log.push(`file ${mod} ${(b.addLabelIds ?? []).map((x) => this.labels.get(x) ?? x)}`); for (const m of this.msgs.values()) if (m.threadId === `t${mod}`) m.labelIds = [...new Set([...m.labelIds, ...(b.addLabelIds ?? [])])].filter((x) => !(b.removeLabelIds ?? []).includes(x)); return J(r, { id: `t${mod}` }) }
    const t = /^\/threads\/t(m\d+)$/.exec(p)?.[1], one = /^\/messages\/(m\d+)$/.exec(p)?.[1]
    if (t) return J(r, { id: `t${t}`, messages: [...this.msgs.values()].filter((m) => m.threadId === `t${t}`).map((m) => this.full(m)) })
    if (one) return J(r, this.full(this.msgs.get(one)))
    return J(r, {})
  }
}
module.exports = { ME, ACC, H, J, NAMES, Gmail }
