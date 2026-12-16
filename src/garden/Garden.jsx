import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Play, RotateCcw } from 'lucide-react'
import { gardenRoot } from './assets.mjs'
import { mountWalk } from './playback.mjs'
import './garden.css'

const copy = {
  zh: {
    path: '花径与拱门', rings: '一双婚戒', ready: '看婚戒', playing: '暂停', paused: '继续播放',
    finished: '重看', return: '看花径', skip: '继续', next: '下滑继续',
    tip: '下滑加速，左右拖动可前后移动。到达婚戒后，左右拖动可转动视角。',
    walk: '下滑加速', orbit: '左右拖动，转动视角'
  },
  en: {
    path: 'The garden path', rings: 'The wedding bands', ready: 'See the rings', playing: 'Pause',
    paused: 'Resume', finished: 'Replay', return: 'Back to the garden', skip: 'Continue', next: 'Scroll to continue',
    tip: 'Scroll down to speed up. Drag sideways to travel or turn the rings.',
    walk: 'Scroll to speed up', orbit: 'Drag to turn the rings'
  }
}

export default function Garden({ lang = 'zh', next = '#gallery' }) {
  const frame = useRef(null)
  const [{ phase, engine }, setView] = useState({ phase: 'ready', engine: 'poster' })
  useEffect(() => mountWalk(frame.current, (phase, engine) => setView({ phase, engine })), [])

  const text = copy[lang] || copy.zh
  const live = engine !== 'poster'
  const end = phase === 'finished'
  const photo = end ? 'rings' : 'path'
  const action = !live && end ? text.return : text[phase]

  return (
    <section className="dw-garden" id="garden" aria-label={text.path}>
      <button className="dw-garden__frame" ref={frame} type="button"
        data-phase={phase} data-engine={engine}
        aria-label={text[photo] + ' · ' + action}
        aria-describedby={live ? 'garden-actions' : undefined}>
        <picture aria-hidden="true">
          <source media="(min-aspect-ratio: 9/10)" srcSet={gardenRoot + 'wide-' + photo + '.webp'} />
          <img loading="lazy" decoding="async" alt="" src={gardenRoot + 'portrait-' + photo + '.webp'} />
        </picture>
        <span className="dw-garden__surface" aria-hidden="true" />
        {phase === 'paused' && <span className="dw-garden__play" aria-hidden="true"><Play size={18} fill="currentColor" /></span>}
      </button>
      <div className="dw-garden__bar">
        {!live || phase === 'paused' ? (
          <button type="button" onClick={() => frame.current?.click()}>
            {end && <RotateCcw aria-hidden="true" size={14} strokeWidth={1.5} />}
            {action}
          </button>
        ) : (
          <span aria-hidden="true">{end ? text.orbit : text.walk}</span>
        )}
        <a href={next}>{end ? text.next : text.skip}<ChevronDown size={17} strokeWidth={1.4} aria-hidden="true" /></a>
      </div>
      <span id="garden-actions" hidden>{text.tip}</span>
    </section>
  )
}
