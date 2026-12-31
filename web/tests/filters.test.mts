import { NAME_MAX, PALETTE, cleanFilters, coloursOf, filterMatches, firstFilters, isMark, isMarkOf, markIndex, markLabel, missing, remark, sameName, splitLabels } from '../src/filters.js'
import type { FilterItem, FilterKey } from '../src/filters.js'
import type { Message } from '../src/types.js'

let pass = 0, fail = 0
const ok = (n: string, c: boolean) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + n) }
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const first = firstFilters()
ok('everybody starts with five filters and the six colours there were', first.length === 11 && missing(first).length === 0 && coloursOf(first).length === 6)
ok('names given before the two lists became one are kept', coloursOf(firstFilters({ blue: 'Key client' }))[0]?.label === 'Key client')
ok('a list comes back from the server as it was', same(cleanFilters(JSON.parse(JSON.stringify(first))), first))
ok('not a list = null; unknown and double ones left out', cleanFilters({}) === null && same(cleanFilters([{ key: 'nope' }, { key: 'today' }, { key: 'today' }]), [{ key: 'today' }]))
ok('two colours never share a name', same(coloursOf(cleanFilters([{ key: 'red', name: 'Client' }, { key: 'blue', name: 'client' }, { key: 'pink', name: 'CLIENT' }]) ?? []).map((c) => c.label), ['Client', 'client 2', 'CLIENT 3']))
ok('names are tidied and cut', (cleanFilters([{ key: 'red', name: `  a   b ${'x'.repeat(40)}` }])?.[0]?.name?.length ?? 99) <= NAME_MAX)
ok('twelve colours, each one Gmail knows', PALETTE.length === 12 && new Set(PALETTE.map((p) => p.gmail)).size === 12)

ok('a colour is the label "Pivot Mail/<name>", never a folder', markLabel('Client') === 'Pivot Mail/Client' && markLabel('A/B') === 'Pivot Mail/A-B' && isMark('pivot mail/x') && !isMark('Pivot Mail') && !isMark('Clients'))
ok('told apart from folders', same(splitLabels(['Clients', 'Pivot Mail/Client']), { labels: ['Clients'], marks: ['Client'] }))
ok('names compared as Gmail compares them', sameName('Client', ' client ') && sameName('A/B', 'a-b') && isMarkOf('Pivot Mail/client', 'Client') && !isMarkOf('Pivot Mail/Clients', 'Client'))
const colour = markIndex(first)
ok('a mail shows the colour of its label', colour(['client']) === 'blue' && colour(['Someone else']) === undefined && colour(undefined) === undefined)
ok('a new colour replaces the old one; another person\u2019s mark stays', same(remark(['Client', 'Theirs'], first, 'Urgent'), ['Theirs', 'Urgent']) && same(remark(['Client'], first, undefined), []))

const m = (over: Partial<Message>) => ({ unread: false, flagged: false, importance: 'normal', attachments: [], date: new Date().toISOString(), ...over }) as unknown as Message
const on = (...k: FilterKey[]) => new Set<FilterKey>(k)
const now = new Date()
ok('Client shows only Client', filterMatches(m({ colour: 'blue' }), on('blue'), now) && !filterMatches(m({ colour: 'red' }), on('blue'), now) && !filterMatches(m({}), on('blue'), now))
ok('Client and Urgent: either', filterMatches(m({ colour: 'red' }), on('blue', 'red'), now))
ok('Unread and Client: both', filterMatches(m({ colour: 'blue', unread: true }), on('blue', 'unread'), now) && !filterMatches(m({ colour: 'blue' }), on('blue', 'unread'), now))
ok('nothing on: everything', filterMatches(m({}), on(), now))
const list: FilterItem[] = [{ key: 'teal', name: 'Customs' }]
ok('taken off ones can come back', missing(list).length === 5)

console.log(`${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
