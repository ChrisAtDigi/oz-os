import { describe, expect, it } from 'vitest'
import { buildTokensCss, buildTokensJson } from './exportTokens'

// The token files in docs/design-system are what other projects read.
// If this fails, a token changed: run `npm run tokens` and commit the files.
describe('design token files', () => {
  it('tokens.css matches the code', async () => {
    await expect(buildTokensCss()).toMatchFileSnapshot('../../docs/design-system/tokens.css')
  })
  it('tokens.json matches the code', async () => {
    await expect(buildTokensJson()).toMatchFileSnapshot('../../docs/design-system/tokens.json')
  })
})
