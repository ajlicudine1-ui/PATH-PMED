import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../lib/requireAuth.js';

const roles = new Set(['admin', 'office_head', 'section_editor']);
const editorRoles = new Set(['office_head', 'section_editor']);
const fail = (res, status, error) => res.status(status).json({ error });

async function validateFields(body, res) {
  const full_name = String(body?.full_name || '').trim();
  const role = String(body?.role || '').trim().toLowerCase();
  const team_id = editorRoles.has(role) ? Number(body?.team_id) : null;
  if (!full_name || full_name.length > 150 || !roles.has(role)) {
    fail(res, 400, 'Provide a full name and valid role.'); return null;
  }
  if (editorRoles.has(role)) {
    if (!Number.isSafeInteger(team_id) || team_id <= 0) {
      fail(res, 400, 'Select a section for the Section Editor.'); return null;
    }
    const { data: team, error } = await supabaseAdmin.from('teams').select('id').eq('id', team_id).maybeSingle();
    if (error) throw error;
    if (!team) { fail(res, 400, 'Selected office does not exist.'); return null; }
  }
  return { full_name, role, team_id };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return fail(res, 405, 'Method not allowed.');
  }
  try {
    const auth = await requireAuth(req);
    if (auth.error) return fail(res, 401, auth.error);
    if (String(auth.profile?.role || '').toLowerCase() !== 'admin') return fail(res, 403, 'Administrator access required.');

    if (req.method === 'GET') {
      const { data: profiles, error } = await supabaseAdmin.from('profiles')
        .select('id, full_name, role, team_id').order('full_name', { ascending: true });
      if (error) throw error;
      // Email is stored in Supabase Auth, not assumed to exist in public.profiles.
      const { data: authUsers, error: listError } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000, page: 1 });
      if (listError) throw listError;
      const emailById = new Map((authUsers?.users || []).map(u => [u.id, u.email || '']));
      return res.status(200).json((profiles || []).map(p => ({ ...p, email: emailById.get(p.id) || '' })));
    }

    if (req.method === 'DELETE') {
      const id = String(req.body?.id || '').trim();
      if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(id)) return fail(res, 400, 'Invalid user ID.');
      if (id === auth.user?.id) return fail(res, 403, 'You cannot delete your own account.');
      const { data: target, error: lookupError } = await supabaseAdmin.from('profiles')
        .select('id, role').eq('id', id).maybeSingle();
      if (lookupError) throw lookupError;
      if (!target) return fail(res, 404, 'User not found.');
      if (!editorRoles.has(target.role)) return fail(res, 403, 'Only Section Editor or legacy Office Head accounts can be deleted here.');
      // Delete the Supabase Auth account. With an ON DELETE CASCADE profiles FK,
      // the profile is deleted automatically. Do not delete office or assignment data.
      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(id);
      if (deleteError) throw deleteError;
      // Support schemas without a cascading profile FK (the auth account is gone).
      const { error: profileDeleteError } = await supabaseAdmin.from('profiles')
        .delete().eq('id', id);
      if (profileDeleteError) {
        console.error('Auth user deleted but profile cleanup failed:', { id, message: profileDeleteError.message, code: profileDeleteError.code });
        return fail(res, 500, 'Authentication account deleted, but profile cleanup failed. Check server logs.');
      }
      return res.status(200).json({ message: 'Section Editor account deleted successfully.' });
    }

    const fields = await validateFields(req.body, res);
    if (!fields) return;
    if (req.method === 'POST') {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
        return fail(res, 400, 'Enter a valid email and a temporary password of at least 8 characters.');
      }
      const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { full_name: fields.full_name }
      });
      if (createError) return fail(res, 400, createError.message);
      const id = created?.user?.id;
      if (!id) return fail(res, 500, 'User account could not be created.');
      // Handles both databases with a profile trigger and databases without one.
      const { error: profileError } = await supabaseAdmin.from('profiles')
        .upsert({ id, ...fields }, { onConflict: 'id' });
      if (profileError) {
        await supabaseAdmin.auth.admin.deleteUser(id).catch(() => {});
        throw profileError;
      }
      return res.status(201).json({ message: 'User created.', id });
    }

    const id = String(req.body?.id || '').trim();
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(id)) return fail(res, 400, 'Invalid user ID.');
    if (id === auth.user?.id && fields.role !== 'admin') return fail(res, 400, 'You cannot remove your own administrator access.');
    const { data, error } = await supabaseAdmin.from('profiles').update(fields)
      .eq('id', id).select('id, full_name, role, team_id').maybeSingle();
    if (error) throw error;
    if (!data) return fail(res, 404, 'User not found.');
    return res.status(200).json(data);
  } catch (error) {
    console.error('Manage users API error:', { message: error?.message, code: error?.code, details: error?.details, hint: error?.hint });
    // Include a safe diagnostic code so the exact database failure can be identified.
    const code = typeof error?.code === 'string' && /^[A-Z0-9_]{3,12}$/i.test(error.code) ? ` (code: ${error.code})` : '';
    return fail(res, 500, `Unable to save user account${code}. Check Vercel terminal logs.`);
  }
}
