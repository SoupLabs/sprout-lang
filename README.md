# Sprout

A tiny programming language that grows plants. You write a few lines, and they grow into a fern, a tree or a whole meadow.

**Try it:** https://souplabs.github.io/sprout-lang/

| Fern | Blossom | Meadow | Tomato |
| --- | --- | --- | --- |
| <img src="docs/fern.svg" height="180" alt="Fern grown by Sprout"> | <img src="docs/blossom.svg" height="180" alt="Blossom tree grown by Sprout"> | <img src="docs/meadow.svg" width="220" alt="Row of flowers grown by Sprout"> | <img src="docs/tomato.svg" height="180" alt="Tomato vine grown by Sprout"> |

This is the whole program for the fern:

```
plant frond(size, lean) {
  if size < 3 { stop }
  width size / 14
  grow size * 0.3
  branch { turn 52   frond(size * 0.42, lean) }
  branch { turn -52  frond(size * 0.42, -lean) }
  turn lean
  frond(size * 0.86, lean)
}

color '#2f7d4f'
frond(70, random(2, 5))
```

## How it works

Text becomes a picture in four steps. Each step is one small file with no dependencies.

1. [`src/lexer.js`](src/lexer.js) splits the text into tokens and remembers the line and column of each one.
2. [`src/parser.js`](src/parser.js) turns tokens into a syntax tree. Statements use recursive descent, and math uses precedence climbing so that `1 + 2 * 3` is 7.
3. [`src/interpreter.js`](src/interpreter.js) walks the tree, moving a pen around and recording shapes.
4. [`src/canvas.js`](src/canvas.js) animates the shapes, and [`src/svg.js`](src/svg.js) saves them as a file.

## Design choices

**Errors teach.** Every token knows where it came from, so a mistake points at the exact spot and suggests a fix:

```
Line 2: I don't know "sise"

2 | grow sise
         ^
Did you mean "size"?
```

**Bad programs can't freeze the page.** The interpreter counts steps, shapes and nested calls, and stops with a clear message if a plant would grow forever.

**Randomness is repeatable.** `random` uses a seeded generator, so seed 7 is always the same plant. That makes plants shareable and tests reliable.

**Sharing needs no server.** The Copy link button puts the whole program in the link.

## Run it yourself

You need Node 20 or newer. There is nothing to install.

```sh
npm test                                         # run the tests
npm start                                        # playground at http://localhost:8000 (uses Python)
node cli.js examples/fern.sprout --out fern.svg  # draw a plant from the terminal
```

## Limits

Variables only hold numbers, and plants can't return a value. Both would be good next steps.

Built with help from an AI coding assistant (Claude). MIT licensed.
