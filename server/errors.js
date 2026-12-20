import { fieldErrors } from '../shared/validation.js';

export class Problem extends Error {
  constructor(status, message, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) throw new Problem(400, 'Check the highlighted fields.', fieldErrors(result.error));
  return result.data;
}

export function handleError(error, _req, res, _next) {
  if (error.code === 11000) {
    error = error.keyPattern?.email
      ? new Problem(409, 'Email already registered.', { email: 'Try signing in.' })
      : new Problem(409, 'This asset tag is already in use.', { tag: 'Choose a different tag.' });
  }
  if (error.type === 'entity.parse.failed') error = new Problem(400, 'Invalid JSON.');
  if (error.type === 'entity.too.large') error = new Problem(413, 'Request too large.');
  if (!(error instanceof Problem)) {
    console.error('Unexpected API error:', error.name);
    error = new Problem(500, 'The desk could not complete this request. Please retry.');
  }
  res.status(error.status).json({ error: { message: error.message, fields: error.fields } });
}
