import { ask as askAssistant } from '../services/adminAssistantService.js';
import { parse } from '../middleware/validate.js';
import * as s from '../utils/schemas.js';
import { ok } from '../utils/response.js';

export const ask = async (req, res) => ok(res, await askAssistant(parse(s.assistantAskSchema, req.body), req.admin));
