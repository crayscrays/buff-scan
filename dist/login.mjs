const actions = document.querySelector('#actions');
const demo = document.querySelector('#demo');
const title = document.querySelector('#demoTitle');
const message = document.querySelector('#demoText');
const copy = {
  email: ['Email sign-in', 'In the real app, you would receive a secure email link. Nothing is sent in this prototype.'],
  google: ['Google sign-in', 'The real app would open Google sign-in here. No account is connected in this prototype.'],
  apple: ['Apple sign-in', 'The real app would open Apple sign-in here. No account is connected in this prototype.']
};
let previous;
for (const button of actions.querySelectorAll('[data-method]')) {
  button.addEventListener('click', () => {
    previous = button;
    const [heading, description] = copy[button.dataset.method];
    title.textContent = heading;
    message.textContent = description;
    actions.hidden = true;
    demo.hidden = false;
    title.focus();
  });
}
demo.querySelector('.back').addEventListener('click', () => {
  demo.hidden = true;
  actions.hidden = false;
  previous?.focus();
});
