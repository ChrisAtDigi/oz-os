import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useMotion } from '../../motion'
import { useWindowFrame } from '../../os/WindowManager/WindowContext'
import { usePauseRequest } from '../../os/WindowManager/usePauseRequest'
import type { PrototypeProps } from '../manifest'
import { BANNER_MS, BOARD_PAD_PX, CHROME_PX, PENS, type FarmerColour, type Size } from './config'
import { gapKey, isOver, openGaps, winner, type Gap, type Player } from './core/board'
import type { Move } from './core/computer'
import { fits, layoutFor, nearestPost, postWalkMs, walkMs } from './core/geometry'
import { canUndo, isComputerTurn, newMatch, nextStarter, reduce, type Match, type Mode } from './core/match'
import { addResult, clearMatch, loadMatch, loadRecord, saveMatch } from './core/save'
import { computerMayMove, homePost, idleSpot, lockMs, moveFocus, resultFor, walksHome } from './shell'
import { useBoardInput } from './useBoardInput'
import { useComputerTurn } from './useComputerTurn'
import { ActionBar } from './view/ActionBar'
import { End } from './view/End'
import { Farmer } from './view/Farmer'
import { Paddock } from './view/Paddock'
import { Scoreboard } from './view/Scoreboard'
import { Title } from './view/Title'
import styles from './gates.module.css'

type Screen = 'title' | 'playing' | 'paused' | 'end'
type Post = { r: number; c: number }
type Pair<T> = [T, T]
interface Settings {
  mode: Mode
  size: Size
  colours: Pair<FarmerColour>
}

const NAMES: Pair<string> = ['Pip', 'Moss']
/** Drawing order for each turn: the farmer whose turn it is comes last, on top. */
const AWAY_FIRST: Pair<Player[]> = [
  [1, 0],
  [0, 1],
]
const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

const newSeed = () => Math.floor(Math.random() * 0x7fffffff)
const setAt = <T,>(pair: Pair<T>, i: Player, v: T): Pair<T> => (i === 0 ? [v, pair[1]] : [pair[0], v])
const bump = (pair: Pair<number>, i: Player): Pair<number> => setAt(pair, i, pair[i] + 1)

/** A saved game that can really be played on. */
const playable = (m: Match | null): m is Match => m !== null && !isOver(m.game) && PENS[m.size] === m.game.n

/** Gates and Fences: build fences in turn; close a pen and its animal is yours. */
export function GatesAndFences(_: PrototypeProps) {
  const frame = useWindowFrame()
  const { reduced } = useMotion()
  const root = useRef<HTMLDivElement>(null)
  const board = useRef<HTMLDivElement>(null)

  const [screen, setScreen] = useState<Screen>('title')
  const [match, setMatch] = useState<Match | null>(null)
  /** The settings of the last game started, for Play again. */
  const [settings, setSettings] = useState<Settings | null>(null)
  const [starter, setStarter] = useState<Player>(0)
  /** Goes up with each game started or carried on. */
  const [gameNo, setGameNo] = useState(0)
  const [pageHidden, setPageHidden] = useState(() => document.hidden)
  /** Input waits while a fence goes up. */
  const [locked, setLocked] = useState(false)
  /** Where each farmer stands: a post, or null for their waiting spot off the board. */
  const [posts, setPosts] = useState<Pair<Post | null>>([null, null])
  /** Where each farmer's last walk started (null: their spot off the board). */
  const [from, setFrom] = useState<Pair<Post | null>>([null, null])
  const [walk, setWalk] = useState<Pair<number>>([0, 0])
  const [hammer, setHammer] = useState<Pair<number>>([0, 0])
  /** Goes up with each walk (to a gap, or home); the farmer walks only when it changes. */
  const [walks, setWalks] = useState<Pair<number>>([0, 0])
  const [wave, setWave] = useState<Pair<number>>([0, 0])
  const [banner, setBanner] = useState(false)
  const [focus, setFocus] = useState<Gap | null>(null)
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  /** Bumped to re-read the title's saves (Carry on, records) and reset its steps. */
  const [titleNo, setTitleNo] = useState(0)

  /** The latest match, for timers and the computer's move. */
  const latest = useRef<Match | null>(match)
  latest.current = match
  const timers = useRef<{ lock?: ReturnType<typeof setTimeout>; banner?: ReturnType<typeof setTimeout> }>({})
  const clearTimers = () => {
    clearTimeout(timers.current.lock)
    clearTimeout(timers.current.banner)
  }
  useEffect(() => clearTimers, [])

  // The page in the background counts as hidden.
  useEffect(() => {
    const onVisibility = () => setPageHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // The tablet nav bar's Pause button.
  usePauseRequest(() => setScreen((s) => (s === 'playing' ? 'paused' : s)))

  // Take the keyboard when the window comes into focus during play.
  useEffect(() => {
    if (frame.focused && screen === 'playing') root.current?.focus({ preventScroll: true })
  }, [frame.focused, screen])

  // The paddock fills whatever room the scoreboard and action bar leave.
  const showGame = match !== null && (screen === 'playing' || screen === 'paused')
  useLayoutEffect(() => {
    const el = board.current
    if (!showGame || !el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      setBox((b) => (b && b.w === r.width && b.h === r.height ? b : { w: r.width, h: r.height }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [showGame])

  const estimate = { w: frame.width, h: Math.max(0, frame.height - CHROME_PX) }
  const largeFits = fits(PENS.large, estimate.w, estimate.h, BOARD_PAD_PX)
  const area = box ?? estimate
  const n = match?.game.n ?? PENS.medium
  // A Large game carries on at a smaller size if the window shrinks: only the title greys Large out.
  const layout = useMemo(() => layoutFor(n, area.w, area.h, BOARD_PAD_PX), [n, area.w, area.h])

  const computerTurn = match !== null && isComputerTurn(match)
  const over = match !== null && isOver(match.game)
  const canPlay = screen === 'playing' && match !== null && !locked && !computerTurn && !over

  /** Show a new match; after a build, walk, hammer, lock input, save, and finish the game if it's over. */
  const commit = (prev: Match, next: Match, built: Gap | null) => {
    if (next === prev) return
    latest.current = next
    setMatch(next)
    const done = isOver(next.game)
    if (done) {
      clearMatch()
      const r = resultFor(next)
      if (r && next.mode.kind === 'computer') addResult(next.mode.level, r)
    } else saveMatch(next)
    if (!built) return

    const who = prev.game.turn
    const ms = walkMs(posts[who] ?? homePost(who, prev.game.n), built)
    setFrom((f) => setAt(f, who, posts[who]))
    setPosts((p) => setAt(p, who, nearestPost(built)))
    setWalk((w) => setAt(w, who, ms))
    setHammer((h) => bump(h, who))
    setWalks((k) => bump(k, who))
    setLocked(true)
    clearTimeout(timers.current.lock)
    timers.current.lock = setTimeout(() => {
      setLocked(false)
      // Once the turn passes (or the game ends), the builder walks back to their spot off the board,
      // so nobody stands over the animals. While they keep building they stay on the board.
      const now = latest.current
      if (now && walksHome(who, now.game.turn, done)) {
        const post = nearestPost(built)
        setFrom((f) => setAt(f, who, post))
        setPosts((p) => setAt(p, who, null))
        setWalk((w) => setAt(w, who, postWalkMs(post, homePost(who, now.game.n))))
        setWalks((k) => bump(k, who))
      }
      // A game that ends while paused shows its end after Carry on.
      if (done) setScreen((s) => (s === 'paused' ? s : 'end'))
    }, lockMs(ms, reduced))
  }

  const build = (gap: Gap) => {
    const m = latest.current
    if (!canPlay || !m || gapKey(gap) in m.game.fences) return
    commit(m, reduce(m, { type: 'build', gap }), gap)
  }
  const toggleGate = () => {
    const m = latest.current
    if (canPlay && m) commit(m, reduce(m, { type: 'toggleGate' }), null)
  }
  const undo = () => {
    const m = latest.current
    if (!canPlay || !m || !canUndo(m)) return
    commit(m, reduce(m, { type: 'undo' }), null)
    setPosts([null, null])
    setFrom([null, null])
  }

  const input = useBoardInput({ game: match?.game ?? null, layout, canPlay, onBuild: build })

  // The computer's fence: a fresh 700 ms wait whenever nothing blocks it.
  const mayMove = computerMayMove({
    computerTurn,
    paused: screen !== 'playing',
    visible: frame.visible,
    pageHidden,
    locked,
  })
  useComputerTurn(match, mayMove, (m: Match, move: Move | null) => {
    if (latest.current !== m) return
    let next = move ? reduce(m, { type: 'computer', move }) : m
    let gap = move ? move.gap : { dir: 'h' as const, r: 0, c: 0 }
    if (next === m) {
      // Should never happen; never stall: build in any open gap instead.
      const open = openGaps(m.game)
      if (open.length === 0) return
      gap = open[Math.floor(Math.random() * open.length)]
      next = reduce(m, { type: 'computer', move: { gap, gate: false } })
    }
    commit(m, next, gap)
  })

  // At the start of each turn the farmer waves; in Two players a banner names them for a second.
  const turn = match?.game.turn
  const lastTurn = useRef<{ game: number; turn: Player } | null>(null)
  useEffect(() => {
    const m = latest.current
    if (!m || turn === undefined) return
    const prev = lastTurn.current
    lastTurn.current = { game: gameNo, turn }
    if (prev && prev.game === gameNo && prev.turn === turn) return
    setWave((w) => bump(w, turn))
    if (m.mode.kind === 'two' && prev?.game === gameNo) {
      setBanner(true)
      clearTimeout(timers.current.banner)
      timers.current.banner = setTimeout(() => setBanner(false), BANNER_MS)
    }
  }, [gameNo, turn])

  const begin = (m: Match) => {
    clearTimers()
    latest.current = m
    setMatch(m)
    setLocked(false)
    setPosts([null, null])
    setFrom([null, null])
    setBanner(false)
    setFocus(null)
    setGameNo((g) => g + 1)
    setScreen('playing')
  }

  const start = (s: Settings, who: Player) => {
    const size = s.size === 'large' && !largeFits ? 'medium' : s.size
    const m = newMatch({ mode: s.mode, size, seed: newSeed(), colours: s.colours, starter: s.mode.kind === 'two' ? who : 0 })
    setSettings(s)
    setStarter(who)
    saveMatch(m)
    begin(m)
  }

  const resume = () => {
    try {
      const m = loadMatch()
      if (!playable(m)) throw new Error('This save cannot be carried on')
      setSettings({ mode: m.mode, size: m.size, colours: m.colours })
      // Who started isn't saved: before the first fence it is whoever's turn it is.
      setStarter(Object.keys(m.game.fences).length === 0 ? m.game.turn : 0)
      begin(m)
    } catch {
      clearMatch()
      setTitleNo((t) => t + 1)
    }
  }

  const playAgain = () => {
    if (!settings) return toMenu()
    start(settings, settings.mode.kind === 'two' ? nextStarter(starter) : 0)
  }

  /** Leave the pause card: back to the game, or to the end if it finished meanwhile. */
  const carryOn = () => setScreen(latest.current && isOver(latest.current.game) ? 'end' : 'playing')

  const toMenu = () => {
    clearTimers()
    latest.current = null
    setMatch(null)
    setLocked(false)
    setBox(null)
    setTitleNo((t) => t + 1)
    setScreen('title')
  }

  const title = useMemo(() => {
    let resumable = false
    try {
      resumable = playable(loadMatch())
    } catch {
      clearMatch()
    }
    return { resumable, record: loadRecord() }
    // Re-read each time the title shows.
  }, [titleNo]) // eslint-disable-line react-hooks/exhaustive-deps

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const m = latest.current
    if (screen !== 'playing' || !m) return
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const k = e.key
    if (ARROW_KEYS.has(k)) setFocus((f) => moveFocus(m.game.n, f, k))
    else if (k === 'Enter' || k === ' ') {
      // A focused button keeps its own Enter and Space.
      if (e.target instanceof HTMLButtonElement) return
      if (focus) build(focus)
    } else if (k === 'g' || k === 'G') toggleGate()
    else if (k === 'u' || k === 'U') undo()
    else return
    e.preventDefault()
  }

  /** A farmer's feet in px: on a post, or at their spot off the board. */
  const farmerAt = (who: Player, post: Post | null) => {
    if (post) return { x: layout.x0 + post.c * layout.cell, y: layout.y0 + post.r * layout.cell }
    return idleSpot(who, n, layout, area)
  }

  return (
    <div ref={root} className={styles.root} tabIndex={0} onKeyDown={onKeyDown}>
      {screen === 'title' && (
        <div className={styles.screenScroll}>
          <Title
            key={titleNo}
            resumable={title.resumable}
            largeFits={largeFits}
            record={title.record}
            onStart={(o) => start(o, 0)}
            onResume={resume}
          />
        </div>
      )}

      {showGame && match && (
        <div className={styles.game}>
          <div className={styles.scoreArea}>
            <Scoreboard
              names={NAMES}
              colours={match.colours}
              scores={match.game.scores}
              turn={match.game.turn}
              banner={banner && match.mode.kind === 'two'}
              reduced={reduced}
            />
          </div>
          <div ref={board} className={styles.boardArea} {...input.handlers}>
            {layout.cell > 0 && (
              <Paddock
                game={match.game}
                layout={layout}
                colours={match.colours}
                ghost={canPlay ? input.ghost : null}
                ghostBy={match.game.turn}
                focus={screen === 'playing' ? focus : null}
                lastClosed={match.lastClosed}
                reduced={reduced}
                animate={frame.visible && !pageHidden && screen === 'playing'}
              >
                {(match.game.turn === 0 ? AWAY_FIRST[0] : AWAY_FIRST[1]).map((who) => (
                    <Farmer
                      key={who}
                      colour={match.colours[who]}
                      at={farmerAt(who, posts[who])}
                      from={farmerAt(who, from[who])}
                      cell={layout.cell}
                      walkMs={walk[who]}
                      hammer={hammer[who]}
                      walks={walks[who]}
                      wave={wave[who]}
                      reduced={reduced}
                    />
                  ))}
              </Paddock>
            )}
          </div>
          <ActionBar
            gateLeft={canPlay && match.game.gates[match.game.turn] && !computerTurn && !over}
            gateArmed={match.gateArmed}
            canUndo={canPlay && canUndo(match)}
            showUndo={match.mode.kind === 'computer'}
            onGate={toggleGate}
            onUndo={undo}
          />
        </div>
      )}

      {screen === 'paused' && (
        <div className={styles.pauseLayer}>
          <div className={styles.pauseCard} role="dialog" aria-label="Paused">
            <h2 className={styles.titleHeading}>Paused</h2>
            <div className={styles.choices}>
              <button type="button" className={styles.choice} data-primary="true" onClick={carryOn}>
                Carry on
              </button>
              <button type="button" className={styles.choice} onClick={toMenu}>
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'end' && match && (
        <div className={styles.screenScroll}>
          <End
            key={gameNo}
            names={NAMES}
            colours={match.colours}
            scores={match.game.scores}
            result={winner(match.game)}
            reduced={reduced}
            onAgain={playAgain}
            onMenu={toMenu}
          />
        </div>
      )}
    </div>
  )
}
