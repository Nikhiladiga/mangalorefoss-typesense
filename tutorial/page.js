// Copy buttons
for (const button of document.querySelectorAll('.code .copy')) {
  button.addEventListener('click', async () => {
    const code = button.closest('.code').querySelector('pre').innerText;
    try {
      await navigator.clipboard.writeText(code);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Press ⌘C / Ctrl+C';
      getSelection().selectAllChildren(button.closest('.code').querySelector('pre'));
    }
    setTimeout(() => (button.textContent = 'Copy'), 1600);
  });
}

// Highlight the step you are reading in the table of contents
const links = new Map([...document.querySelectorAll('.toc a')].map((a) => [a.hash.slice(1), a]));
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const a of links.values()) a.classList.remove('active');
      links.get(entry.target.id)?.classList.add('active');
    }
  },
  { rootMargin: '0px 0px -70% 0px' },
);
for (const id of links.keys()) {
  const heading = document.getElementById(id);
  if (heading) observer.observe(heading);
}
