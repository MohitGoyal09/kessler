# Eval: would Hindsight have warned them?

40 held-out real NASA mishaps (2003 or later; 20 other cases were used for tuning). Each system sees only a pre-event plan (written by Gemini from the lesson, 3 of 90 drafts dropped by the leak check) and only lessons dated before the mishap.

| System | Right failure mode in top 3 | in top 5 | An earlier lesson would have warned (top 5) |
|---|---|---|---|
| hindsight | 82% | 90% | 12% |
| vector | 90% | 100% | 18% |
| llm | 98% | 98% | n/a |
| base-rate | 58% | 72% | n/a |

Errors: 0.

## Limits
- The plans are rewritten by Gemini from each lesson. The leak check removes plans that reveal the problem, but some signal about the hardware and activity remains by design: that is what a real plan contains.
- Gold failure modes are the Gemini tags of the mishap lesson itself (the same tagger that built the graph). The systems never see the mishap lesson: it is dated on or after as_of.
- warned@5 uses an LLM judge (Gemini). Every judgment is in `eval/results_test.jsonl` for inspection.
- One run at temperature 0, no confidence intervals.
