import { Play } from 'lucide-react'
import { useRef, useState } from 'react'
import { Reveal } from './Reveal'

const SRC = 'film/kessler-film.mp4'
const POSTER = 'film/poster.webp'
const CAPTIONS = 'film/kessler-film.en.vtt'

/** The 78 s documentary film. Poster with one play button; native controls once it plays (nothing loads before the click). */
export function FilmSection() {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const play = () => {
    setPlaying(true)
    video.current?.play().catch(() => setPlaying(false))
  }
  return (
    <section id="film" aria-labelledby="film-h" className="bg-[#050608]">
      <div className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
        <Reveal>
          <p className="font-mono text-[13px] tracking-[0.14em] text-[#4cc9e4] uppercase">The film · 1:18</p>
          <h2 id="film-h" className="mt-4 text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]">
            One plan, checked live. <span className="text-white/45">Against 2,117 lessons.</span>
          </h2>
        </Reveal>
        <Reveal delay={0.1} className="mt-12">
          <div className="relative aspect-video overflow-hidden rounded-[22px] bg-black shadow-[0_0_0_1px_rgba(255,255,255,.1),0_0_0_10px_rgba(76,201,228,.06),0_50px_140px_-30px_rgba(0,0,0,.9)]">
            <video
              ref={video}
              className="absolute inset-0 size-full"
              src={SRC}
              poster={POSTER}
              preload="none"
              playsInline
              controls={playing}
              onEnded={() => setPlaying(false)}
            >
              <track kind="captions" src={CAPTIONS} srcLang="en" label="English" />
            </video>
            {!playing && (
              <button
                type="button"
                onClick={play}
                aria-label="Play the Kessler film, 1 minute 18 seconds"
                className="group absolute inset-0 flex items-center justify-center bg-[radial-gradient(60%_60%_at_50%_50%,rgba(5,6,8,.15),rgba(5,6,8,.55))] focus-visible:outline-none"
              >
                <span className="press inline-flex h-16 items-center gap-3 rounded-full bg-white pr-7 pl-5 text-[17px] font-semibold text-black shadow-[0_0_0_10px_rgba(76,201,228,.18),0_20px_60px_rgba(0,0,0,.6)] transition-transform duration-300 group-hover:scale-[1.04] group-focus-visible:ring-4 group-focus-visible:ring-[#4cc9e4] sm:h-20 sm:text-[19px]">
                  <span className="flex size-10 items-center justify-center rounded-full bg-black text-white sm:size-12">
                    <Play className="size-5 translate-x-[1px] fill-current" aria-hidden />
                  </span>
                  Watch the film
                </span>
              </button>
            )}
          </div>
          <p className="mt-4 text-[13px] text-white/45">Narration: synthetic voice (ElevenLabs). Archive photos: NASA.</p>
        </Reveal>
      </div>
    </section>
  )
}
