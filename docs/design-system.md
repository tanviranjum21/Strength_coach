# Design system

## The idea

A lifter knows a week is going well when plates go on the bar. So the app has one signature image, a barbell that
gains a plate for each step done, and everything around it stays quiet. It appears on the landing page, on Today, in
and after each workout, and always counts something real.

The same plates carry the daily habits and the milestones. Five habits fill five plates in competition colours, and
each milestone passed is a plate to keep. Milestones are counted from the log, so they are never taken back by a rest.

The second image is the moving figure. It is drawn from a few joint positions in `content/movements.js`, not filmed, so
it loads at once, works offline, and matches the page. The muscle that works most is red and the weight is blue.

## Tokens

All values live in `src/styles/tokens.css`. Components use the role (`--color-primary`), never the raw colour.

| Role              | Light                  | Used for                                                |
| ----------------- | ---------------------- | ------------------------------------------------------- |
| `--color-hero`    | `#c4122f` plate red    | The top of a screen                                     |
| `--color-primary` | `#c4122f`              | The main button on a page, selected options, bars       |
| `--color-accent`  | `#ffd21f` plate yellow | The main button on red, focus rings, messages to act on |
| `--color-ink`     | `#17110f` iron         | Text                                                    |
| `--color-surface` | `#f5f1ef` chalk        | Panels                                                  |
| `--color-success` | `#17703a`              | A finished set                                          |

Dark mode has its own values, set beside the light ones with `light-dark()`.

**Type.** Barlow Condensed for headings and numbers, because it is narrow enough to set weights large on a phone.
Barlow for reading. Sizes grow by about 1.25 each step.

**Space.** Multiples of 4px, from `--space-1` to `--space-8`. Related things sit 8 to 12px apart, and sections 32px
or more.

## Principles

1. **One main action on a screen.** Yellow on red, or red on white. Everything else is an outline or a link.
2. **Numbers lead.** The weight to lift is the largest text near it, and the reason comes second.
3. **Reachable with a thumb.** On phones the tabs sit at the bottom. Controls are at least 44px tall, and 48px while
   training.
4. **Never colour alone.** A finished set also says "Done", and charts have labels and a table.
5. **Movement means something.** A plate slides on when you earn it, and a demo shows how to move. Nothing else moves
   by itself. For people who ask for less motion, demos wait until Play is pressed.
6. **A finished set stays finished.** Undoing real work always asks why first, and keeping it is the default.
7. **Plain words.** Buttons say what happens, and errors say what to do next.

## Keeping screens short

- One job for each screen, and the next thing to do at the top. On Today that is a single white card (`next-step`) on the
  red, with one question or one step in it.
- An easier way out is always beside the main button, such as "Something lighter", and it counts too.
- Everything else is a closed row (`fold`) with a note that answers the question without opening it: "30 of 75 min this
  week". Rows stay as the reader left them.
- Screens with several subjects use tabs (`segmented` with `isTabs`), never one long page.
- One request at a time on Today, and only after a step was done: notifications, one more habit, the phone app, a name.
