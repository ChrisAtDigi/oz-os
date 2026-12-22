# Chomp Run Armour and Weapons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Spiked Pauldrons (permanent two-hit hearts) and auto-hitting weapons (stick, sword, each upgradable) in Chomp Run's shop.

**Architecture:** Pure rules in `src/prototypes/chomp-run/arsenal.ts` (tested); models in `render/armour.ts` and `render/weapons.ts`; engine wires hits, strikes, shop rows and HUD.

**Tech Stack:** three.js, React 19, Vitest.

**Spec:** docs/superpowers/specs/2026-12-22-chomp-armour-weapons-design.md

## Global Constraints

- Values exactly as the spec table. Owner's text verbatim for the two stick descriptions.
- Nothing from `_scratch/` shipped. Reduced-motion fallback for every animation.
- Never rebuild `dist/` without the owner's say. Commit by path; never push.

## Review Focus

- Shield, then armour crack, then a life: order of absorption.
- Buying a different weapon swaps it; upgrade only for the held weapon.
- Weapon breaks on its last hit and the HUD clears.
- Strike never fires while paused, on a card, or at a dead mob.
- New run resets armour and weapon.

### Task 1: arsenal rules (TDD)
`arsenal.ts` + `arsenal.test.ts`: `WEAPONS`, `absorbHit`, `weaponOffer`, `buyWeapon`, `spendHit`, `nearestInReach`. Commit `feat(chomp-run): armour and weapon rules`.

### Task 2: models
`render/armour.ts` (pauldrons), `render/weapons.ts` (four models, hover, strike lunge, break). Commit `feat(chomp-run): pauldron and weapon models`.

### Task 3: engine, shop and HUD
Run state, mob contact via `absorbHit`, strikes, shop rows ('Weapons' section), cracked heart and weapon tag in the HUD, dev-only `__chomp` hook. Browser check. Commit `feat(chomp-run): armour and weapons in the shop`.
