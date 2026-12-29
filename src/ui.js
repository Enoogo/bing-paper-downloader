export const $ = selector => document.querySelector(selector);
const about = $('#about');

export function detail(message = '') {
  $('.detail').textContent = message;
  $('.detail').hidden = !message;
  document.querySelectorAll('.info').forEach(button => button.classList.toggle('alert', !!message));
}

export function status(button, state, icon, caption) {
  button.dataset.state = state;
  button.disabled = state === 'busy';
  button.querySelector('i').textContent = icon;
  button.querySelector('span').textContent = caption;
}

export function switchTo(panel, focus) {
  for (const child of $('main').children) child.hidden = child !== panel;
  focus?.focus({ preventScroll: true });
}

let previous;
for (const button of document.querySelectorAll('.info')) {
  button.addEventListener('click', () => {
    previous = button;
    switchTo(about, $('#about .back'));
  });
}
$('#about .back').addEventListener('click', () => switchTo(previous.closest('form, section'), previous));
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.isComposing) return;
  const back = document.querySelector('main > :not([hidden]) .back');
  if (back) {
    event.preventDefault();
    back.click();
  }
});
