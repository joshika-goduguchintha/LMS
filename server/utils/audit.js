import { supabaseAdmin } from '../services/supabase.js';

export async function createAuditLog(userId, action, entityType, entityId, details, ipAddress) {
  try {
    await supabaseAdmin.from('audit_logs').insert({
      user_id: userId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
      ip_address: ipAddress,
    });
  } catch (err) {
    console.error('Audit log error:', err);
  }
}
