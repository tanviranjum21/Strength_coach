import { account } from '../services/account.js';
import { isInstalled } from '../services/install.js';
import { doesLift } from '../domain/training.js';
import { getName, getProfile } from '../services/selectors.js';
import { userId } from '../services/store.js';
import { onActions } from './events.js';
import { $, html } from './html.js';

/** What is not needed every day opens on a tap. One at a time, so the menu stays short. */
const group = (title, links) => html`
  <details class="menu__group" name="menu">
    <summary>${title}</summary>
    ${links}
  </details>
`;

const menuContent = () => {
  const name = getName();
  const email = userId && account ? account.getEmail() : '';
  return html`
    <div class="menu__person">
      <span class="avatar" aria-hidden="true">${(name || 'Y')[0].toUpperCase()}</span>
      <p><b>${name || 'Your profile'}</b>${email && html`<br /><span class="small muted">${email}</span>`}</p>
    </div>
    <a href="#journey">Streak, rewards and badges</a>
    <a href="#habits">My habits</a>
    <a href="#week">My week</a>
    <a href="#log">Log and extras</a>
    <a href="#support">Talk to somebody</a>
    ${group(
      'Training',
      html`
        <a href="#lean">My programme</a>
        <a href="#yoga">Yoga</a>
        <a href="#kegels">Kegels (pelvic floor)</a>
        ${doesLift(getProfile()) && html`<a href="#exercises">All exercises</a>`}
        <a href="#why">Why this works</a>
      `,
    )}
    ${group(
      'About me',
      html`
        <a href="#profile">Profile and next steps</a>
        <a href="#known">What I have learned about you</a>
        <a href="#pattern">What gets in my way</a>
        <a href="#letter">Sunday letter</a>
        <a href="#body">My height and weight</a>
        <a href="#health">Health readings</a>
        <a href="#report">Report for my GP</a>
      `,
    )}
    ${group(
      'Settings',
      html`
        <a href="#reminders">Days and reminders</a>
        <a href="#setup">Change my setup</a>
        ${account && html`<a href="#account">${userId ? 'Account' : 'Sign in or create account'}</a>`}
        <a href="#install">${isInstalled() ? 'App and updates' : 'Get the phone app'}</a>
        <a href="privacy.html">Privacy notice</a>
      `,
    )}
    ${userId && html`<button type="button" data-action="account:sign-out-from-menu">Sign out</button>`}
  `;
};

function openMenu() {
  const menu = $('#menu');
  menu.innerHTML = menuContent();
  menu.hidden = false;
  $('#menu-button').setAttribute('aria-expanded', 'true');
  $('a', menu).focus({ preventScroll: true });
}

/** @returns {boolean} Whether it was open. */
export function closeMenu() {
  const menu = $('#menu');
  const wasOpen = !menu.hidden;
  menu.hidden = true;
  $('#menu-button').setAttribute('aria-expanded', 'false');
  return wasOpen;
}

onActions({ 'menu:toggle': () => ($('#menu').hidden ? openMenu() : closeMenu()) });

export function setUpMenu() {
  document.addEventListener('click', (event) => {
    if (!event.target.closest('#menu-button, #menu summary')) closeMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && closeMenu()) $('#menu-button').focus();
  });
}
