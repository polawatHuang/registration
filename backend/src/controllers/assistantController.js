import { ask as askAssistant, setEnabled, state as assistantState } from '../services/adminAssistantService.js';
import { parse } from '../middleware/validate.js';
import * as s from '../utils/schemas.js';
import { ok } from '../utils/response.js';

export const ask = async (req, res) => ok(res, await askAssistant(parse(s.assistantAskSchema, req.body), req.admin));
export const state = async (req, res) => ok(res, await assistantState(req.admin));
export async function settings(req, res) { await setEnabled(parse(s.assistantSettingsSchema, req.body).enabled, { adminId: req.admin.id, ip: req.ip }); ok(res, await assistantState(req.admin), { message: 'บันทึกแล้ว' }); }
