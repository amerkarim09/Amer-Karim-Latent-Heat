# Amer Karim — Latent Heat

The energy that changes the state of a substance without changing its temperature, priced stage by stage:
the whole heating curve of water from ice below zero to steam at a hundred, ice dropped into warm water and
where the mixture settles, and the latent heat an experiment implies whether it used a heater or a mixture.
Written for Thanawiya Amma physics, where the flat parts of the curve are where most marks are lost.

Live page: <https://amerkarim09.github.io/Amer-Karim-Latent-Heat/>

Repo: <https://github.com/amerkarim09/Amer-Karim-Latent-Heat>

Every number on the page comes from `lib.js`, the same file the test suite runs, so the page and the tests
cannot drift apart.

## What it does

- **The heating curve.** A mass and a starting temperature give each stage separately, the ice warming to
  zero, the melting, the water warming to a hundred, and the boiling, with the total. Each flat part is
  priced at its own latent heat instead of being folded into one number, because that is the part of the
  question students get wrong.
- **Ice in water.** Four numbers and the answer says whether all the ice melted. When it does, the page gives
  the final temperature. When it does not, the page gives the final temperature as zero and how much ice is
  left, which is the honest answer rather than a negative temperature that looks like a result.
- **The latent heat from a heater.** Power, time and the mass melted give the latent heat, with an optional
  power loss taken off first, so a real experiment with a known loss is not treated as perfect.
- **The latent heat from a mixture.** Warm water, ice at zero and the final temperature give the latent heat,
  with the heat the melt water took to warm up subtracted rather than forgotten.

## The physics, written down so the code can be checked against it

| Quantity | Relation |
| --- | --- |
| melting or boiling | Q = m L |
| warming | Q = m c ΔT |
| mixture of ice and water | m_w c (T_w − T_f) = m_i L + m_i c T_f |
| heater experiment | L = (P − loss) t / m |

Constants used, and the only ones in the library: latent heat of fusion of ice 334000 J/kg, of vaporisation
of water 2260000 J/kg, specific heat of ice 2100 J/(kg K), of water 4186 J/(kg K).

## A worked case the tests pin down

0.2 kg of ice at −10 °C taken all the way to steam at 100 °C costs 4200 J to warm the ice, 66800 J to melt it,
83720 J to warm the water and 452000 J to boil it: 606720 J in total, and the boiling is three quarters of it.
That ratio is the reason the page shows the stages rather than the total alone.

0.05 kg of ice at 0 °C dropped into 0.2 kg of water at 80 °C: the water can give up 66976 J cooling to zero,
the ice needs 16700 J to melt, and the 50276 J left over warms the 0.25 kg of mixture to 48.04 °C.

## Tests

```bash
npm test
```

Eight groups, no dependencies:

1. melting, boiling and plain warming, including a fall in temperature giving out heat
2. the whole curve from ice to steam, stage by stage, and the shorter curve when it starts at zero
3. ice in water where all of it melts
4. ice in water where it does not all melt, and where nothing melts at all
5. the latent heat a heater implies, with and without a power loss
6. the latent heat a mixture implies, with the melt water's warming taken off
7. what the tool refuses instead of guessing: zero masses, a start above a hundred, ice above zero, a water
   temperature below zero, a loss bigger than the heater, a final temperature that makes the arithmetic
   meaningless
8. the library on its own in a bare context with no module around it, and the page wired to the functions it
   actually calls

CI runs the suite on Node 18, 20 and 22, syntax-checks the library, and checks that the page still loads
`lib.js` and still calls the library.

## Files

- `lib.js` — the constants, the stage pricing, the mixture balance and the two experiment routes. No DOM,
  usable from Node.
- `index.html` — the page. Arabic right to left, with every Latin and numeric value isolated in its own
  left-to-right span so a number and its unit never get reordered on screen.
- `test/latent-heat.test.mjs` — the suite.

## Licence

MIT, Amer Karim, 2026.