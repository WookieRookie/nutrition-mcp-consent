// Runs the page's own script against a stub of supabase-js, once per response shape
// that getAuthorizationDetails can return.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const html = readFileSync(new URL('../oauth/consent/index.html', import.meta.url), 'utf8')
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1]
const body = script.replace(/^import .*$/m, '')
assert.notEqual(body, script, 'the supabase-js import line was not found')
const AsyncFunction = (async () => {}).constructor

async function open(details) {
  const calls = []
  const elements = {}
  const element = (id) => (elements[id] ??= {
    innerHTML: '', textContent: '', value: '', on: {},
    addEventListener(type, fn) { this.on[type] = fn },
  })
  const location = { search: '?authorization_id=req1', href: '' }
  const answer = (name, result) => async (id) => { calls.push([name, id]); return result }
  const createClient = () => ({
    auth: {
      getSession: async () => ({ data: { session: {} } }),
      oauth: {
        getAuthorizationDetails: answer('details', details),
        approveAuthorization: answer('approve', { data: { redirect_url: 'https://client.example/cb?code=new' }, error: null }),
        denyAuthorization: answer('deny', { data: { redirect_url: 'https://client.example/cb?error=access_denied' }, error: null }),
      },
    },
  })
  await new AsyncFunction('createClient', 'document', 'location', body)(createClient, { getElementById: element }, location)
  return { calls, location, card: element('card'), click: (id) => element(id).on.click() }
}

const pending = {
  data: {
    authorization_id: 'req1',
    redirect_uri: 'https://client.example/cb',
    client: { id: 'c1', name: 'Claude <b>' },
    user: { id: 'u1', email: 'user@example.com' },
    scope: 'openid email',
  },
  error: null,
}

test('an earlier approval: goes back to the client without asking or approving again', async () => {
  const page = await open({ data: { redirect_url: 'https://client.example/cb?code=abc&state=s' }, error: null })
  assert.equal(page.location.href, 'https://client.example/cb?code=abc&state=s')
  assert.deepEqual(page.calls, [['details', 'req1']])
  assert.doesNotMatch(page.card.innerHTML, /id="approve"/)
})

test('a pending request: shows the client and scopes, and waits for a click', async () => {
  const page = await open(pending)
  assert.equal(page.location.href, '')
  assert.match(page.card.innerHTML, /Claude &#60;b&#62; wants to access/)
  assert.match(page.card.innerHTML, /<li>openid<\/li><li>email<\/li>/)
  assert.deepEqual(page.calls, [['details', 'req1']])
  await page.click('approve')
  assert.deepEqual(page.calls.at(-1), ['approve', 'req1'])
  assert.equal(page.location.href, 'https://client.example/cb?code=new')
})

test('deny returns to the client with the error', async () => {
  const page = await open(pending)
  await page.click('deny')
  assert.equal(page.location.href, 'https://client.example/cb?error=access_denied')
})

test('a failed lookup shows the error', async () => {
  const page = await open({ data: null, error: { message: 'gone' } })
  assert.match(page.card.innerHTML, /Could not load authorization details: gone/)
  assert.equal(page.location.href, '')
})
