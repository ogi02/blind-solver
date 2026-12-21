// Builds the word list for the letter-pair ideas: src/ideas/words.txt.
// Usage: node scripts/words.mjs <folder with the sources> [output]
//
// Sources, all free to use with credit (shown on the About page):
//   lancaster.csv  Lancaster Sensorimotor Norms, CC BY 4.0, https://osf.io/48wsc
//   cmudict.dict   CMU Pronouncing Dictionary, BSD, https://github.com/cmusphinx/cmudict
//   wn/dict        WordNet 3.0 database files, WordNet license, https://wordnet.princeton.edu
//   freq.csv       1grams_english.csv, CC BY 3.0, https://github.com/orgtre/google-books-ngram-frequency
//   bad.txt        List of Dirty, Naughty, Obscene and Otherwise Bad Words (en), CC BY 4.0, https://github.com/LDNOOBW
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const [folder, output = 'src/ideas/words.txt'] = process.argv.slice(2)
const read = (name) => readFileSync(path.join(folder, name), 'utf8').split(/\r?\n/)

const SIZE = 15_000

// Not in the other lists, or harmless words that make bad pictures to learn with.
const BLOCKED = new Set(
  `adolf aids anus arse bastard bitch bloodbath bondage boob booby bosom bowel breast breasts brothel bugger butt
  buttock cadaver cancer castrate castration circumcise cocaine condom corpse crap crotch cunt damn defecate diarrhea dildo
  dung ejaculate enema erection excrement execution eunuch faeces fag faggot fart feces fetish fetus foreskin gangbang genital
  genitalia genitals gigolo gonorrhea gypsy harlot hell heroin hitler holocaust homicide hooker hymen incest intercourse jap jihad
  kike klansman labia lesbian lynch massacre masturbate masturbation menstruation molest molester morgue mulatto murder nazi
  negro nipple noose nude nudist orgasm orgy ovary paki pedophile pee penis phallus piss poop porn pornography pregnancy
  prostitute pubic pussy rape rapist rectum scrotum semen sewage sex sexual shit slave slut sodomy sperm spic stripper suicide
  swastika syphilis tampon testicle testicles terrorist tit torture tranny turd urinal urinate urine uterus vagina vibrator virgin
  vomit vulva wank wanker whore wop bra bimbo boner breastfeed cleavage climax concubine erotic escort hump kinky lingerie
  nigger nude panties pimp screw sexy strip striptease thong topless prick knob cock cocky ass asshole retard retarded cripple
  midget savage squaw eskimo oriental coon chink dyke queer homo lesbo transvestite tramp bastardly horny moron idiot imbecile
  redneck hillbilly goddamn bullshit dumbass jackass hooters weed marijuana hashish opium meth crack crackhead junkie
  john hoe sissy popsicle jeep sharpie plexiglass xerox frisbee kleenex velcro tupperware jacuzzi rollerblade thermos
  dead death die dying died hearse coffin casket cripple gallows guillotine bleed bleeding gore gory`.split(/\s+/),
)
for (const line of read('bad.txt')) if (line) BLOCKED.add(line.trim().toLowerCase())

/** For phrases such as "black knight". Picked by hand, because these have to be easy to picture. */
const ADJECTIVES = `angry ancient armored awake asleep
  black blue burning broken brown bald big bright
  cold crazy cute curly clean cracked chubby crying
  dirty dead dancing drunk dark dusty deep dizzy
  elegant electric enormous empty evil eastern elderly
  flying frozen fat fast fluffy furry fancy flat
  green golden giant glowing greasy gray gentle
  hot hairy happy huge heavy hungry holy hidden
  icy invisible itchy inflated iron injured
  jumping juicy jolly jealous jagged
  kind kingly kicking knitted knotted
  little loud lazy long lonely leaking laughing
  magic muddy massive mad metal melting messy
  nervous noisy new nasty narrow neon
  orange old open oily oval outdoor
  pink purple poisonous pretty plastic proud
  quiet quick quaking quilted
  red rusty rotten round rich royal rainy running
  silver small sleepy smelly sticky sharp strong sad
  tiny tall tired toxic thick thin tasty torn
  ugly upside-down unlucky undead underwater
  violet violent velvet vintage vain
  white wet wild wooden wise warm winged wrinkled
  x-ray
  yellow young yawning yummy
  zany zigzag zippy zombie zebra-striped`.split(/\s+/)

/** People, apes and body parts. WordNet lists most people as such, but not all. */
const NOT_IN_PHRASES = new Set(
  `male female youth kin kid girl boy mom mommy mum mummy dad daddy son nun baby child infant toddler family people person
  crowd human ape monkey gorilla chimp baboon primate buns bottom butt rear behind groin hip hips thigh crotch lap lip lips
  tongue orangutan womb cervix pelvis nude skin flesh body torso chest belly rump organ kidney bladder bowels gut guts scalp race tribe gang`.split(/\s+/),
)
/** Also every word that contains one of these. */
const BLOCKED_PART =
  /porn|eroti|lesbian|^gay|slave|tortur|vomit|^puke|genital|breasted|buttock|^groin|^privates$|suicid|genocid|bloodshed|murder|racis|racial|sexual|^sex|cybersex|^raping|intercours|menstru|prostitut|incest|castrat|masturb|orgasm|nazi|holocaust|^womani[sz]er|lynch|abortion|miscarr|molest|fuck|shit|bitch|whore|nigg|^damn|^crap|^piss|cocki|^titill|aphrodis|arousal|^arouse|chlamyd|foreplay|fondl|flasher|^lewd|obscen|pedophil|pervert|perversion|promisc|raunch|sleaz|vagina|^urin|urethra|prostate|methadone|morphine|cannabis|narcotic|^stoned|^junky|laxative|bedpan|call girl|flaccid|frigid|seduc|virginal|sadis|voluptuous|^fanny|^puss$|^stool$|^rut$|^dope$|terroris|massacre|^strangl|quadripleg|parapleg|amput|anorexi|bulimi|mutilat|death|crematori|^cremat|stillborn|supremacis|skinhead|decapit|behead|mastectom|cannibal|electrocut|assassin|stabbing|drug deal|overdos|crippl|^spank|carcass|^corps|leper|hangman|enslav|deform|disfigur|retard|tumor|^cancer|execution|bloodsh|bloodstain|hostage|kidnap|abduct|terroris|genocid|^behead/

// --- WordNet: what kind of word it is, and which ones are names or insults
/** Things that can be seen or touched: animal, artifact, body, food, object, person, plant, substance. */
const CONCRETE = new Set(['05', '06', '08', '13', '17', '18', '20', '27'])
const OFFENSIVE = new Set(['06718862', '07124340', '06717170', '04817280'])
const synsets = { noun: new Map(), adj: new Map(), verb: new Map() }
const kinds = { noun: new Map(), adj: new Map(), verb: new Map() }
for (const type of ['noun', 'adj', 'verb']) {
  for (const line of read(`wn/dict/data.${type}`)) {
    if (!/^\d/.test(line)) continue
    const [data] = line.split(' | ')
    const parts = data.split(' ')
    const count = Number.parseInt(parts[3], 16)
    const words = Array.from({ length: count }, (_, i) => parts[4 + i * 2])
    const pointers = data.match(/;u \d{8}/g) ?? []
    synsets[type].set(parts[0], { category: parts[1], words, isOffensive: pointers.some((p) => OFFENSIVE.has(p.slice(3))) })
  }
  for (const line of read(`wn/dict/index.${type}`)) {
    if (line.startsWith(' ') || !line) continue
    const parts = line.trim().split(/\s+/)
    const count = Number(parts[2])
    kinds[type].set(parts[0], { tagged: Number(parts[4 + Number(parts[3]) + 1]), senses: parts.slice(-count) })
  }
}
function describe(word) {
  const key = word.replaceAll(' ', '_')
  const found = {}
  for (const type of ['noun', 'adj', 'verb']) {
    const entry = kinds[type].get(key)
    if (!entry) continue
    const senses = entry.senses.map((offset) => synsets[type].get(offset))
    const spelled = senses.map((s) => s.words.find((w) => w.replace(/\(.*\)/, '').toLowerCase() === key) ?? key)
    found[type] = {
      tagged: entry.tagged,
      isName: spelled.every((w) => /[A-Z]/.test(w)) || (type === 'noun' && /[A-Z]/.test(spelled[0])),
      isConcrete: type === 'noun' && CONCRETE.has(senses[0].category),
      isPerson: type === 'noun' && senses.slice(0, 3).some((s) => s.category === '18'),
      isOffensive: senses.some((s) => s.isOffensive),
    }
  }
  return found
}

// --- CMUdict: the letters that a word sounds like
const SOUNDS = new Map()
for (const line of read('cmudict.dict')) {
  const [word, ...sounds] = line.split('#')[0].trim().split(' ')
  if (word && !SOUNDS.has(word.replace(/\(\d\)$/, ''))) SOUNDS.set(word.replace(/\(\d\)$/, ''), sounds)
}
const CONSONANTS = {
  B: 'B', CH: 'C', D: 'D', DH: 'T', F: 'F', G: 'G', HH: 'H', JH: 'JG', K: 'KCQ', L: 'L', M: 'M', N: 'N', NG: 'N',
  P: 'P', R: 'R', S: 'SC', SH: 'S', T: 'T', TH: 'T', V: 'V', W: 'W', Y: 'Y', Z: 'ZS', ZH: 'JZ',
}
const VOWELS = { AE: 'A', AO: 'O', AW: 'O', AY: 'I', EH: 'E', EY: 'A', IH: 'I', IY: 'E', OW: 'O', OY: 'O', UH: 'U', UW: 'U' }
const isVowelLetter = (letter) => 'aeiou'.includes(letter)
const isVowelSound = (sound) => /\d$/.test(sound ?? '')

/**
 * `heard`: the letter of the next consonant sound after the first letter, and of the first vowel sound.
 * `seen`: the next letter, and the next consonant letter. All in capitals.
 */
function lettersOf(word) {
  const sounds = SOUNDS.get(word) ?? SOUNDS.get(word.replace('-', ''))
  const rest = word.slice(1)
  const seen = new Set([rest[0], [...rest].find((l) => !isVowelLetter(l) && l !== word[0])].filter(Boolean).map((l) => l.toUpperCase()))
  if (!sounds) return null
  const first = word[0].toUpperCase()
  let at = 0
  let isSilent = false
  if (isVowelLetter(word[0])) {
    if (sounds[0] === 'Y' || sounds[0] === 'W') at++
    at++
  } else if (first === 'X') at++
  else if (CONSONANTS[sounds[0]]?.includes(first) || (first === 'C' && sounds[0] === 'S') || (first === 'P' && sounds[0] === 'F') || (first === 'S' && sounds[0] === 'SH')) {
    at++
    if (first === 'Q' && sounds[1] === 'W') at++
  } else isSilent = true

  const heard = new Set()
  const later = sounds.slice(at)
  const c = later.findIndex((s) => !isVowelSound(s))
  if (c >= 0) {
    const [sound, next] = [later[c], later[c + 1]]
    const isX = rest.includes('x') && ((sound === 'K' && next === 'S') || (sound === 'G' && next === 'Z'))
    if (isX) heard.add('X')
    else if (sound === 'K' && next === 'W') heard.add('Q')
    // A K sound can be written C, K or Q, and so on: what is written counts.
    const options = CONSONANTS[sound] ?? ''
    if (!isX) for (const letter of options) if (rest.toUpperCase().includes(letter)) heard.add(letter)
    if (!isX && !heard.size && options) heard.add(options[0])
  }
  const v = later.find(isVowelSound)
  if (v) {
    const written = [...rest].find(isVowelLetter)?.toUpperCase()
    const letter = VOWELS[v.slice(0, 2)] ?? written
    if (letter) heard.add(letter)
  }
  for (const letter of heard) seen.delete(letter)
  // "book" is B, K and nothing else, so it cannot be mistaken for another pair.
  const isExact = later.length === 2 && isVowelSound(later[0])
  return { heard: [...heard].join(''), seen: [...seen].join(''), isSilent, isExact }
}

// --- how easy a word is to picture, and how common it is
const rank = new Map(read('freq.csv').slice(1).map((line, i) => [line.split(',')[0].toLowerCase(), i]))
const [header, ...norms] = read('lancaster.csv').filter(Boolean).map((line) => line.split(','))
const column = (name) => header.indexOf(name)
const [WORD, STRENGTH, KNOWN, VISUAL] = ['Word', 'Max_strength.perceptual', 'Percent_known.perceptual', 'Visual.mean'].map(column)

const words = []
for (const row of norms) {
  const word = row[WORD].toLowerCase()
  if (!/^([a-z]{3,12}( [a-z]{3,10})?|x-ray|ox)$/.test(word) || word.split(' ').some((part) => BLOCKED.has(part)) || BLOCKED.has(word)) continue
  if (BLOCKED_PART.test(word)) continue
  const kind = describe(word)
  const all = Object.values(kind)
  if (!all.length || all.every((k) => k.isName) || all.some((k) => k.isOffensive) || kind.noun?.isName) continue
  if (Number(row[KNOWN]) < 0.9) continue
  const strength = Number(row[STRENGTH])
  const visual = Number(row[VISUAL])
  const position = rank.get(word)
  const isFrequent = position === undefined ? 0 : 1 - position / 12_000
  const isMainlyNoun = kind.noun && kind.noun.tagged >= (kind.verb?.tagged ?? 0) && kind.noun.tagged >= (kind.adj?.tagged ?? 0)
  const score =
    0.6 * visual + 0.4 * strength + (kind.noun?.isConcrete ? (isMainlyNoun ? 1.6 : 0.9) : 0) - (kind.noun?.isPerson ? 0.5 : 0) +
    1.3 * isFrequent - 0.12 * Math.max(0, word.length - 5)
  if (word.includes(' ')) {
    if (kind.noun?.isConcrete) words.push({ word, score: score - 0.5, letters: null, isNoun: false })
    continue
  }
  const letters = lettersOf(word)
  if (!letters) continue
  const isNoun = Boolean(kind.noun?.isConcrete && isMainlyNoun)
  // "Yellow" and "ugly" are fine for a hat, but not for a person or an ape.
  const canEndPhrase = isNoun && !Object.values(kind).some((k) => k.isPerson) && !NOT_IN_PHRASES.has(word)
  words.push({ word, score: score - (letters.isSilent ? 0.8 : 0) + (letters.isExact ? 1.2 : 0), letters, isNoun: canEndPhrase && word.length <= 9 })
}
words.sort((a, b) => b.score - a.score || (a.word < b.word ? -1 : 1))
const kept = words.slice(0, SIZE)

// One line per word, best first: word, letters heard, letters seen, "n" if it can end a phrase.
const lines = kept.map(({ word, letters, isNoun }) =>
  letters ? `${word},${letters.heard},${letters.seen}${isNoun ? ',n' : ''}` : word,
)
writeFileSync(output, `${ADJECTIVES.join(' ')}\n${lines.join('\n')}\n`)
console.log(`${kept.length} words, ${ADJECTIVES.length} adjectives`)
