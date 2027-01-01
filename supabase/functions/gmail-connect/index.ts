// The caller's Supabase session is checked below, so gateway JWT checking is off.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

// Both addresses the site is served from. Each needs its redirect URI in the Google client.
const APPS: Record<string, string> = {
  'https://agico.duapharma.com': 'https://agico.duapharma.com/connect.html',
  'https://sysalmanyasin.github.io': 'https://sysalmanyasin.github.io/AGICO/connect.html',
};
const SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
const enc = new TextEncoder();
const b64 = (a: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(a)));

Deno.serve(async (req) => {
  const asked = req.headers.get('origin') ?? '';
  const origin = Object.hasOwn(APPS, asked) ? asked : 'https://agico.duapharma.com';
  const APP = APPS[origin];
  const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', Vary: 'Origin' };
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const id = Deno.env.get('GOOGLE_CLIENT_ID'), secret = Deno.env.get('GOOGLE_CLIENT_SECRET'), key = Deno.env.get('TOKEN_KEY');
  if (!id || !secret || !key || key.length < 32) return reply({ error: 'Gmail connection is not set up yet.' }, 500);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const jwt = req.headers.get('authorization')?.replace('Bearer ', '') ?? '';
  const { data: { user } } = await db.auth.getUser(jwt);
  if (!user) return reply({ error: 'Sign in first.' }, 401);
  const { data: me } = await db.from('members').select('branch_id').eq('user_id', user.id).eq('approved', true).maybeSingle();
  if (!me?.branch_id) return reply({ error: 'Your account has no approved branch.' }, 403);

  const hmac = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sign = async (s: string) => b64(await crypto.subtle.sign('HMAC', hmac, enc.encode(s)));
  const { code, state } = await req.json().catch(() => ({}));

  if (!code) {
    const data = `${user.id}.${Date.now() + 600000}`;
    const q = new URLSearchParams({ client_id: id, redirect_uri: APP, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', hd: 'fdpp.pk', state: `${data}.${await sign(data)}` });
    return reply({ url: `https://accounts.google.com/o/oauth2/v2/auth?${q}` });
  }

  const [uid, expires, mac] = String(state).split('.');
  if (uid !== user.id || Number(expires) < Date.now() || mac !== await sign(`${uid}.${expires}`)) return reply({ error: 'This connection request expired. Try again.' }, 400);
  const token = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: APP, grant_type: 'authorization_code' }) })).json();
  if (!token.refresh_token || !String(token.scope).includes(SCOPE)) return reply({ error: 'Google did not give mail access. Try again and allow it.' }, 400);
  const profile = await (await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', { headers: { Authorization: `Bearer ${token.access_token}` } })).json();
  const email = String(profile.emailAddress ?? '').toLowerCase();
  if (!email.endsWith('@fdpp.pk')) return reply({ error: 'Connect an @fdpp.pk mailbox.' }, 400);
  const { data: other } = await db.from('mailboxes').select('branch_id').eq('email', email).neq('branch_id', me.branch_id);
  if (other?.length) return reply({ error: 'This mailbox is already connected to another branch.' }, 409);

  const aes = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode(key)), 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, enc.encode(token.refresh_token));
  const { error } = await db.from('mailboxes').upsert({ branch_id: me.branch_id, email, token_enc: `${b64(iv)}.${b64(sealed)}`, error: null });
  return error ? reply({ error: 'Could not save the connection.' }, 500) : reply({ email });
});
