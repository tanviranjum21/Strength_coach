# Design system

## The idea

A lifter knows a week is going well when plates go on the bar. So the app has one signature image, a barbell that
gains a plate for each workout done, and everything around it stays quiet. It appears on the landing page, during
setup, on Today and after each workout, and always counts something real.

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
5. **Movement means something.** A plate slides on when you earn it. Nothing else moves by itself, and nothing moves
   for people who ask for less motion.
6. **Plain words.** Buttons say what happens, and errors say what to do next.
