import { CONFIG } from '../config'
import { bombLanded, crateDamaged } from './damage'
import { enemyDamaged, hitLane } from './enemies'
import { currentWeapon, dartCount, fireLevel, hasAbility } from './upgrades'
import type { Crate, Dart, Enemy, GameEvent, GameState, Input, Player, Steer, WeaponKind } from './types'

/** The lane the buddy stands in: beside Sarge, on his right unless Sarge is at the right edge. */
export function buddyLane(player: Player): number {
  return player.lane < CONFIG.lanes - 1 ? player.lane + 1 : player.lane - 1
}

/** Seconds between volleys of `weapon` before rapid fire. */
export function weaponInterval(weapon: WeaponKind): number {
  return weapon === 'dart' ? CONFIG.fireInterval : CONFIG.weapons[weapon].interval
}

/** Seconds between Sarge's volleys with the weapon he holds, at his rapid-fire level. */
export function fireInterval(player: Player): number {
  return weaponInterval(currentWeapon(player)) * CONFIG.rapidFireFactor ** fireLevel(player)
}

/** Metres a second a shot travels up the road. Bombs hop along more slowly than darts. */
export function shotSpeed(weapon: WeaponKind): number {
  return weapon === 'bomb' ? CONFIG.weapons.bomb.speed : CONFIG.dartSpeed
}

function startMove(state: GameState, steer: Steer): void {
  const p = state.player
  const target = p.lane + steer
  if (steer === 0 || target < 0 || target >= CONFIG.lanes) return
  p.fromLane = p.lane
  p.lane = target
  p.slide = 0
  p.moveAge = 0
}

export function steerPlayer(state: GameState, steer: Steer): void {
  const p = state.player
  if (p.slide < 1) {
    if (steer !== 0) p.queued = steer
    p.slide = Math.min(1, p.slide + CONFIG.step / CONFIG.slideTime)
    if (p.slide === 1 && p.queued !== 0) {
      const queued = p.queued
      p.queued = 0
      startMove(state, queued)
    }
    return
  }
  startMove(state, steer)
  if (p.slide < 1) p.slide = Math.min(1, p.slide + CONFIG.step / CONFIG.slideTime)
}

/**
 * Jumps and ducks: short timed moves that start only from running, so a press
 * during one is ignored. The current one is counted down first, so a press on
 * the step it ends starts the next at once.
 */
export function moveSarge(state: GameState, input: Input, events: GameEvent[]): void {
  const p = state.player
  if (p.move !== 'run') {
    p.moveTime = Math.max(0, p.moveTime - CONFIG.step)
    if (p.moveTime === 0) {
      if (p.move === 'jump') events.push({ type: 'landed' })
      p.move = 'run'
    }
  }
  if (p.move !== 'run') return
  if (input.jump) {
    p.move = 'jump'
    p.moveTime = CONFIG.moves.jump
    events.push({ type: 'jumped' })
  } else if (input.duck) {
    p.move = 'duck'
    p.moveTime = CONFIG.moves.duck
    events.push({ type: 'ducked' })
  }
}

/**
 * The dash: Sarge rolls one lane in `dir` at once and is safe for its length.
 * Only with the dash held and recharged, and only onto the road. Returns
 * whether it happened; if not, the step's ordinary steer is used instead.
 * The recharge and the dash itself are counted down here too. With `double`,
 * the second press of a double tap, it turns the first press's move into the roll.
 */
export function dash(state: GameState, dir: Steer, events: GameEvent[], double = false): boolean {
  const p = state.player
  p.dashCooldown = Math.max(0, p.dashCooldown - CONFIG.step)
  p.dashTime = Math.max(0, p.dashTime - CONFIG.step)
  p.moveAge += CONFIG.step
  if (dir === 0 || p.dashCooldown > 0 || !hasAbility(p, 'dash')) return false
  // A double tap's first press already moved him that way: the dash becomes that
  // move, so the double tap crosses one lane. The taps were timed by the shell;
  // the age only rules out an older move, with room for a burst of catch-up steps.
  const converts = double && p.queued !== dir && p.lane - p.fromLane === dir && p.moveAge <= CONFIG.dash.doubleTap * 2
  // Otherwise from where he is heading, so a Shift dash during a slide carries on past it.
  const target = converts ? p.lane : p.lane + dir
  if (target < 0 || target >= CONFIG.lanes) return false
  if (!converts) p.fromLane = p.lane
  p.lane = target
  p.slide = 1
  p.queued = 0
  p.safe = Math.max(p.safe, CONFIG.dash.time)
  p.dashTime = CONFIG.dash.time
  p.dashCooldown = CONFIG.dash.cooldown
  events.push({ type: 'dashed', lane: target })
  return true
}

/** Add a shot of `weapon` in `lane`, `dx` from its centre, if the dart limit allows. */
function shoot(state: GameState, lane: number, weapon: WeaponKind, dx = 0): boolean {
  if (state.darts.length >= CONFIG.maxDarts) return false
  state.darts.push({ id: state.nextId++, lane, z: 0, dx, weapon, pierced: [] })
  return true
}

/** One volley of `weapon` from `lane`: side-by-side darts, a band up each lane near by, or one drop or bomb. */
function volley(state: GameState, lane: number, weapon: WeaponKind, count: number): boolean {
  let fired = false
  if (weapon === 'dart') {
    for (let i = 0; i < count; i++) fired = shoot(state, lane, 'dart', (i - (count - 1) / 2) * CONFIG.dartSpread) || fired
  } else if (weapon === 'spread') {
    for (const l of [lane - 1, lane, lane + 1]) if (l >= 0 && l < CONFIG.lanes) fired = shoot(state, l, 'spread') || fired
  } else {
    fired = shoot(state, lane, weapon)
  }
  return fired
}

export function fire(state: GameState, events: GameEvent[]): void {
  const p = state.player
  if (p.fireCooldown <= 0) {
    if (volley(state, p.lane, currentWeapon(p), dartCount(p))) events.push({ type: 'dartFired', lane: p.lane, by: 'sarge' })
    p.fireCooldown += fireInterval(p)
  }
  p.fireCooldown -= CONFIG.step

  if (p.buddyTime <= 0) return
  if (p.buddyCooldown <= 0) {
    // The buddy has only the basic dart.
    const lane = buddyLane(p)
    if (volley(state, lane, 'dart', 1)) events.push({ type: 'dartFired', lane, by: 'buddy' })
    p.buddyCooldown += CONFIG.buddyFireInterval
  }
  p.buddyCooldown -= CONFIG.step
  p.buddyTime = Math.max(0, p.buddyTime - CONFIG.step)
  if (p.buddyTime === 0) p.buddyCooldown = 0
}

/**
 * The water stream: it passes through, wetting every appliance and crate it
 * crosses once. Returns nothing; the drop flies on.
 */
function soak(state: GameState, dart: Dart, from: number, to: number, events: GameEvent[]): void {
  const damage = CONFIG.weapons.water.damage
  for (const e of state.enemies) {
    if (e.hp <= 0 || hitLane(e) !== dart.lane || e.z < from || e.z > to || dart.pierced.includes(e.id)) continue
    dart.pierced.push(e.id)
    enemyDamaged(state, e, damage, events, 'water')
  }
  for (const c of state.crates) {
    if (c.hits <= 0 || c.lane !== dart.lane || c.z < from || c.z > to || dart.pierced.includes(c.id)) continue
    dart.pierced.push(c.id)
    crateDamaged(state, c, damage, events, 'water')
  }
}

export function moveDarts(state: GameState, events: GameEvent[]): void {
  const kept = []
  for (const dart of state.darts) {
    const travel = shotSpeed(dart.weapon) * CONFIG.step
    const from = dart.z - CONFIG.dartReach
    const to = dart.z + travel + CONFIG.dartReach
    // The whole stretch covered this step is checked, so a fast dart cannot skip anything.
    if (dart.weapon === 'water') {
      soak(state, dart, from, to, events)
    } else {
      // Whatever is nearest to Sarge in the lane takes the hit, enemy or crate.
      let enemy: Enemy | null = null
      for (const e of state.enemies) {
        if (e.hp <= 0 || hitLane(e) !== dart.lane || e.z < from || e.z > to) continue
        if (!enemy || e.z < enemy.z) enemy = e
      }
      let crate: Crate | null = null
      for (const c of state.crates) {
        if (c.hits <= 0 || c.lane !== dart.lane || c.z < from || c.z > to) continue
        if (!crate || c.z < crate.z) crate = c
      }
      const target = crate && (!enemy || crate.z < enemy.z) ? crate : enemy
      if (target) {
        // A bomb goes off where it meets something; a dart or band just hits it.
        if (dart.weapon === 'bomb') bombLanded(state, dart.lane, target.z, events)
        else if (target === crate) crateDamaged(state, crate, 1, events, dart.weapon)
        else enemyDamaged(state, enemy!, 1, events, dart.weapon)
        continue
      }
    }
    dart.z += travel
    if (dart.z <= CONFIG.roadLength) kept.push(dart)
  }
  state.darts = kept
  state.enemies = state.enemies.filter((e) => e.hp > 0)
  state.crates = state.crates.filter((c) => c.hits > 0)
}
