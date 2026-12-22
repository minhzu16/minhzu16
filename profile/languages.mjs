// Byte share per language, from a list of { path, size } files.
const EXT = {
  java: 'Java', kt: 'Kotlin', kts: 'Kotlin', ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript',
  js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', dart: 'Dart', html: 'HTML', css: 'CSS', scss: 'CSS',
  sql: 'SQL', py: 'Python', sh: 'Shell', ps1: 'Shell',
};
export function addFiles(totals, files, exclude) {
  for (const { path, size } of files) {
    if (exclude.some((x) => ('/' + path).includes(x))) continue;
    const lang = EXT[path.split('.').pop().toLowerCase()];
    if (lang) totals[lang] = (totals[lang] || 0) + (Number(size) || 0);
  }
  return totals;
}
