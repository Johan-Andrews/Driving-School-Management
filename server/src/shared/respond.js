export function ok(res, data, meta) {
  if (meta) {
    return res.json({ data, meta });
  }
  return res.json({ data });
}

export function created(res, data) {
  return res.status(201).json({ data });
}
