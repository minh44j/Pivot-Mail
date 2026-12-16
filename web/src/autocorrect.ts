// Fixes the commonest typing slips as you type (like Outlook / Word): "teh" → "the", "i" → "I", sentence starts.
// Runs only when a word is finished (space, Enter or punctuation), never while it is being typed.
const FIXES: Record<string, string> = {
  teh: 'the', adn: 'and', taht: 'that', thier: 'their', recieve: 'receive', recieved: 'received', wich: 'which', whcih: 'which',
  becuase: 'because', beacuse: 'because', definately: 'definitely', seperate: 'separate', occured: 'occurred', untill: 'until',
  wiht: 'with', yuo: 'you', youre: "you're", dont: "don't", cant: "can't", wont: "won't", didnt: "didn't",
  doesnt: "doesn't", isnt: "isn't", wasnt: "wasn't", couldnt: "couldn't", shouldnt: "shouldn't", wouldnt: "wouldn't", im: "I'm",
  ive: "I've", thanks: 'thanks', thankyou: 'thank you', alot: 'a lot', tommorow: 'tomorrow', tomorow: 'tomorrow', accomodate: 'accommodate',
  adress: 'address', addres: 'address', agian: 'again', arrangment: 'arrangement', attachement: 'attachment', calender: 'calendar',
  comming: 'coming', commited: 'committed', completly: 'completely', consistant: 'consistent', delivary: 'delivery', diferent: 'different',
  enviroment: 'environment', finaly: 'finally', fowarded: 'forwarded', foward: 'forward', freind: 'friend', goverment: 'government',
  happend: 'happened', immediatly: 'immediately', independant: 'independent', informtion: 'information', knowlege: 'knowledge',
  liase: 'liaise', maintainance: 'maintenance', neccessary: 'necessary', necesary: 'necessary', noticable: 'noticeable', pls: 'please',
  occurence: 'occurrence', paymnt: 'payment', persue: 'pursue', posible: 'possible', prefered: 'preferred', priviledge: 'privilege',
  probaly: 'probably', realy: 'really', refered: 'referred', relevent: 'relevant', reciept: 'receipt', recomend: 'recommend',
  shipement: 'shipment', sucess: 'success', sucessful: 'successful', suprise: 'surprise', tomorrw: 'tomorrow', truely: 'truly',
  unfortunatly: 'unfortunately', wether: 'whether', writting: 'writing', yestarday: 'yesterday',
}
delete FIXES.thanks
delete FIXES.pls

export function fixWord(word: string): string | null {
  if (word === 'i') return 'I'
  const fix = FIXES[word.toLowerCase()]
  if (!fix) return null
  if (word === word.toUpperCase() && word.length > 1) return fix.toUpperCase()
  if (word[0] !== word[0].toLowerCase()) return fix[0].toUpperCase() + fix.slice(1)
  return fix
}

/** Called after a space / Enter / punctuation was typed in the editor. Replaces the finished word before it. */
export function autoCorrectAtCaret(): void {
  const sel = window.getSelection()
  if (!sel || !sel.isCollapsed || !sel.anchorNode || sel.anchorNode.nodeType !== Node.TEXT_NODE) return
  const node = sel.anchorNode as Text
  const text = node.data
  const end = sel.anchorOffset - 1 // the typed separator sits just before the caret
  if (end <= 0 || !/[\s.,;:!?)]/.test(text[end])) return
  let start = end
  while (start > 0 && /[A-Za-z']/.test(text[start - 1])) start--
  const word = text.slice(start, end)
  if (!word) return
  if (word === 'i' && text[end] === '.') return // i.e.
  const fixed = fixWord(word)
  const sentenceStart = /(^|[.!?]\s+|\n)$/.test(text.slice(0, start)) && /^[a-z]/.test(word)
  const next = fixed ?? (sentenceStart ? word[0].toUpperCase() + word.slice(1) : null)
  if (!next || next === word) return
  // One undoable edit: Ctrl+Z puts the typed word back.
  const r = document.createRange()
  r.setStart(node, start)
  r.setEnd(node, end)
  sel.removeAllRanges()
  sel.addRange(r)
  document.execCommand('insertText', false, next)
  // Put the caret back after the separator that was typed.
  try {
    window.getSelection()?.modify('move', 'forward', 'character')
  } catch {
    /* caret stays just after the corrected word */
  }
}
