// Deep imports: the kit's index pulls in every part's CSS (phones, chat, charts), about 70 KB the landing never uses.
import { Stage } from './kit/stage'
import type { Act } from './kit/act'
import { Bar, Text, Window } from './kit/window'
import { Collapse } from './kit/motion/Collapse'
import { Stream } from './kit/motion/Stream'
import { Field } from './kit/controls/Field'
import './ask-stage.css'

// The Ask agent, staged (from the stageshow ai-chat gold). Beats: the question is typed and sent; the agent calls
// its graph tool, a step row with the Cypher count and timing; the answer streams in; the cited lessons arrive
// last, one flagged as a silo. Real strings: the question, the step, the answer (from a real run), three lessons.

const Q = 'Which battery problems were learned at several centres but never linked?'
const A =
  'NASA centres documented the same battery failures in isolation: up to 7 centres over three decades, without citing each other. Explosions during ground handling, thermal runaway in lithium-ion strings, and dormant degradation in storage each appear at four or more centres.'
const WORDS = A.split(' ').length
const SOURCES = [
  ['LLIS-100', 'KSC · 1992'],
  ['LLIS-473', 'GRC · 1993'],
  ['LLIS-2046', 'NESC · 2009'],
] as const

type S = { draft: string; sent: boolean; step: 0 | 1 | 2; words: number; sources: boolean }
const initial: S = { draft: '', sent: false, step: 0, words: 0, sources: false }
const poster: S = { draft: '', sent: true, step: 2, words: WORDS, sources: true }

async function script(a: Act<S>) {
  await a.wait(600)
  await a.type('draft', Q, { interval: 26 })
  await a.wait(350)
  a.put({ sent: true, draft: '' })
  await a.wait(500)
  a.put({ step: 1 })
  await a.wait(1300)
  a.put({ step: 2 })
  await a.wait(350)
  for (let i = 1; i <= WORDS; i++) {
    a.put({ words: i })
    await a.wait(34)
  }
  await a.wait(250)
  a.put({ sources: true })
  await a.wait(3200)
}

export function AskStage() {
  return (
    <Stage
      width={640}
      height={460}
      compact={{ below: 600, width: 358, height: 560 }}
      initial={initial}
      poster={poster}
      script={script}
      play="loop"
      theme="dark"
      className="ks-ask"
    >
      {(s) => (
        <Window title="Kessler · Ask" className="ks-ask-win">
          <div className="ks-ask-body">
            <div className="ks-ask-thread">
              {/* The earlier turn is placeholder, so the eye lands on the last exchange */}
              <div className="ks-ask-past">
                <Bar w={210} h={30} r={14} tone={1} className="ks-ask-past-q" />
                <Bar w="84%" h={8} r={4} tone={2} />
                <Bar w="66%" h={8} r={4} tone={2} />
                <Bar w="48%" h={8} r={4} tone={2} />
              </div>
              <Collapse open={s.sent} reveal="drop" from="below">
                <div className="ks-ask-q">
                  <Text>{Q}</Text>
                </div>
              </Collapse>
              <Collapse open={s.step >= 1}>
                <div className="ks-ask-step" data-done={s.step >= 2 || undefined}>
                  <span className="ks-ask-dot" />
                  <Text className="ks-ask-step-name">Looked for silos across centres</Text>
                  <Text className="ks-ask-step-arg">battery</Text>
                  <span className="ks-ask-mono">3 Cypher · 14 ms</span>
                </div>
              </Collapse>
              <Collapse open={s.step >= 2}>
                <div className="ks-ask-a">
                  <Stream className="ks-ask-stream" text={A} count={s.words} />
                  <div className="ks-ask-sources" data-on={s.sources || undefined}>
                    {SOURCES.map(([n, m]) => (
                      <span key={n} className="ks-ask-source">
                        <span className="ks-ask-mono-strong">{n}</span> {m}
                      </span>
                    ))}
                    <span className="ks-ask-silo">Silo</span>
                  </div>
                </div>
              </Collapse>
            </div>
            <Field className="ks-ask-composer" value={s.draft} placeholder="Ask about a component, a mission or a centre" focused={!s.sent} />
          </div>
        </Window>
      )}
    </Stage>
  )
}
