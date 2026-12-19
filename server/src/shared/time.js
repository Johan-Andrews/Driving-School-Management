export function utcNowSql() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

export function addSecondsSql(seconds) {
  return new Date(Date.now() + seconds * 1000).toISOString().replace('T', ' ').slice(0, 19);
}

export function formatIST(utcStr) {
  if (!utcStr) return '';
  const iso = utcStr.includes('T') ? utcStr : utcStr.replace(' ', 'T') + 'Z';
  return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
}
