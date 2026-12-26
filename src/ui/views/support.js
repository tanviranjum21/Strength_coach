/** Who to talk to on a day that is too heavy for an app. UK services only. */
import { html } from '../html.js';

/** Checked against nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health. */
const CONTACTS = [
  {
    title: 'You or somebody else is in danger now',
    body: html`Call <a href="tel:999">999</a> or go to A&E.`,
  },
  {
    title: 'You need help today',
    body: html`Call <a href="tel:111">111</a> and choose the mental health option. It is open day and night.`,
  },
  {
    title: 'You want to talk, about anything',
    body: html`Call Samaritans on <a href="tel:116123">116 123</a>. It is free, day and night.`,
  },
  {
    title: 'You would rather text',
    body: html`Text SHOUT to <a href="sms:85258">85258</a>.`,
  },
  {
    title: 'It has been going on for a while',
    body: html`Talk to your GP. In England you can also
      <a
        href="https://www.nhs.uk/nhs-services/mental-health-services/find-nhs-talking-therapies-for-anxiety-and-depression/"
        >refer yourself to NHS Talking Therapies</a
      >, without seeing a GP first.`,
  },
];

export const supportView = {
  tab: 'today',
  render: () => html`
    <section class="container container--narrow section">
      <a href="#today">Back to today</a>
      <h1 class="heading-large log__title">You can talk to somebody</h1>
      <p class="lead">Feeling low or anxious is common, and it can get better with help.</p>
      <ul class="list">
        ${CONTACTS.map(
          ({ title, body }) => html`
            <li>
              <h2 class="support__title">${title}</h2>
              <p>${body}</p>
            </li>
          `,
        )}
      </ul>
      <p class="small muted">Nobody is told how you feel unless you tell them yourself.</p>
    </section>
  `,
};
