// Shared by the screenshot pages: fills the line-number gutter from the textarea,
// marking problem lines the same way the real settings page does.
for (const wrap of document.querySelectorAll('.editor-wrap')) {
  const ed = wrap.querySelector('textarea');
  const marks = JSON.parse(wrap.dataset.marks || '{}');
  const lines = ed.value.split('\n').length;
  const gutter = wrap.querySelector('.gutter');
  for (let i = 1; i <= lines; i++) {
    const d = document.createElement('div');
    d.textContent = i;
    if (marks[i]) d.className = marks[i];
    gutter.append(d);
  }
}
