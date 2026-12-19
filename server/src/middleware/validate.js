import { badRequest } from '../shared/errors.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      return next(
        badRequest('Validation failed', 'VALIDATION_ERROR', {
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        })
      );
    }
    req[source] = parsed.data;
    next();
  };
}
