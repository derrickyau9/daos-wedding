import { gardenAssets } from './assets.mjs'
import { forwardMotion } from './forward-motion.mjs'

const duration = 12.9
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

// Leave the garden as two tappable stills until the first frame succeeds.
// An interrupted GPU session never disables the Continue link or page scroll.
export function mountWalk(frame, update) {
  const surface = frame.querySelector('.dw-garden__surface')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const connection = navigator.connection
  const preference = new URLSearchParams(location.search).get('garden')
  const canGL = typeof WebGL2RenderingContext !== 'undefined'
  const stills = () => reduce.matches || connection?.saveData || preference === 'still' ||
    /2g|3g/.test(connection?.effectiveType || '') || (navigator.deviceMemory ?? 8) <= 2 ||
    (!navigator.gpu && !canGL) || !window.IntersectionObserver
  const high = (navigator.deviceMemory ?? 8) >= 6 && (navigator.hardwareConcurrency ?? 8) >= 6
  let closed = false, failed = false, visible = false, near = false, paused = false, finished = false
  let engine, controller, watchdog, retire, raf, drag, slow = 0, suppress = false
  let at = 0, clock = 0, angle = 0, pitch = 0, rest = 0, last = 0, due = 0
  let phase = 'ready'

  const showing = () => !closed && visible && !document.hidden
  const running = () => engine && !paused && !finished && !drag?.locked && showing()
  const forward = forwardMotion(frame.parentElement, duration, running, () => !failed && !finished && !paused && !stills())

  function paint() {
    if (closed) return
    phase = finished ? 'finished' : !engine ? 'ready' : paused ? 'paused' : 'playing'
    update(phase, engine?.backend || 'poster')
  }
  function stop() {
    forward.reset()
    cancelAnimationFrame(raf)
    last = due = 0
  }
  function release() {
    stop()
    clearTimeout(watchdog)
    controller?.abort()
    controller = engine = drag = null
    delete frame.dataset.dragging
    surface.replaceChildren()
  }
  function fallback() {
    release()
    failed = true
    paused = false
    finished = at > duration / 2
    paint()
  }
  function schedule() {
    cancelAnimationFrame(raf)
    if (engine && showing()) raf = requestAnimationFrame(tick)
  }
  function tick(now) {
    if (!engine || !showing()) return
    const dt = last ? (now - last) / 1000 : 0
    if (!drag && !paused && last && now + .8 < due) { schedule(); return }
    const cadence = 1000 / (finished ? 24 : 60)
    due = (last && now - due < cadence ? due : now) + cadence
    last = now
    const delta = Math.min(.09, dt)
    if (!paused && !drag) {
      clock += delta
      at = Math.min(duration, at + forward.advance(delta))
      if (at >= duration && !finished) {
        forward.reset()
        finished = true
        rest = 0
        paint()
      }
    }
    try { engine.draw(at, clock, angle, pitch) } catch { fallback(); return }
    if (!paused && !finished && dt > .09 && dt < .8) slow++
    else slow = Math.max(0, slow - 1)
    if (slow > 36) { fallback(); return }
    if (finished) rest += delta
    if (!paused && !drag && (!finished || rest < 5)) schedule()
  }

  async function boot(forceGL = preference === 'webgl2' || !navigator.gpu) {
    if (controller || closed || failed || stills() || document.hidden) return
    controller = new AbortController()
    const { signal } = controller
    const canvas = document.createElement('canvas')
    surface.replaceChildren(canvas)
    const detailed = high && (!forceGL || (innerWidth >= 900 && !matchMedia('(pointer: coarse)').matches))
    watchdog = setTimeout(fallback, 13500)

    try {
      const assets = gardenAssets(signal, detailed)
      const [module] = await Promise.all([import('./index.mjs'), ...Object.values(assets)])
      if (signal.aborted) return
      const result = await module.createGarden({
        canvas, signal, assets, forceGL, high: detailed,
        onLost: () => { if (!signal.aborted) fallback() }
      })
      if (signal.aborted) return
      result.draw(at, clock, angle, pitch)
      if (signal.aborted) return
      engine = result
      clearTimeout(watchdog)
      paint()
      schedule()
    } catch {
      if (signal.aborted) return
      if (!forceGL && canGL) {
        // A canvas already bound to WebGPU cannot be rebound to WebGL.
        release()
        void boot(true)
      } else fallback()
    }
  }
  function sync() {
    clearTimeout(retire)
    if (closed) return
    if (stills()) {
      if (controller) { release(); paint() }
      return
    }
    if (!showing()) {
      stop()
      if (controller && (!near || document.hidden)) {
        retire = setTimeout(() => { release(); paint() }, 12000)
      }
    }
    if (near && !controller && !finished) void boot()
    if (showing() && engine) schedule()
  }

  function activate(event) {
    if (event.detail && (suppress || (event.pointerType !== 'mouse' && forward.wasSwipe()))) {
      suppress = false
      return
    }
    if (!engine) {
      finished = !finished
      at = finished ? duration : 0
      angle = pitch = 0
      paused = false
      paint()
      sync()
      return
    }
    if (finished) {
      at = angle = pitch = rest = 0
      paused = finished = false
    } else paused = !paused
    stop()
    paint()
    if (!paused) schedule()
  }

  function pointerDown(e) {
    suppress = false
    if (!engine || !e.isPrimary || e.button !== 0) return
    if (e.pointerType === 'mouse') frame.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at, angle, pitch, orbit: at > 11.65, locked: false }
  }
  function move(e) {
    if (!drag || drag.id !== e.pointerId || !engine) return
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    if (!drag.locked) {
      if (Math.hypot(dx, dy) < 7) return
      if (Math.abs(dy) * 1.25 >= Math.abs(dx)) { drag = null; schedule(); return }
      forward.reset()
      drag.locked = suppress = true
      frame.setPointerCapture(e.pointerId)
      frame.dataset.dragging = 'true'
    }
    if (drag.orbit) {
      angle = clamp(drag.angle - dx / frame.clientWidth * 2.45, -1.08, 1.08)
      pitch = clamp(drag.pitch + dy / frame.clientHeight * .42, -.09, .155)
    } else {
      at = clamp(drag.at - dx / frame.clientWidth * duration, 0, duration)
      angle = clamp(drag.angle + dx / frame.clientWidth * .22, -.18, .18)
      pitch = clamp(drag.pitch + dy / frame.clientHeight * .6, -.15, .15)
      finished = at === duration
    }
    rest = 0
    schedule()
  }
  function finishDrag(e) {
    if (!drag || drag.id !== e.pointerId) return
    drag = null
    if (frame.hasPointerCapture(e.pointerId)) frame.releasePointerCapture(e.pointerId)
    delete frame.dataset.dragging
    if (finished && phase !== 'finished') paint()
    last = 0
    schedule()
  }
  function keys(e) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    forward.reset()
    const right = e.key === 'ArrowRight'
    if (e.key === 'Home') { at = angle = pitch = 0; finished = false }
    else if (e.key === 'End') { at = duration; finished = true }
    else if (!engine) { finished = right; at = finished ? duration : 0 }
    else if (finished) angle = clamp(angle + (right ? .16 : -.16), -1.08, 1.08)
    else {
      at = clamp(at + (right ? 1 : -1), 0, duration)
      finished = at === duration
    }
    rest = 0
    paint()
    sync()
  }
  const listeners = [
    [frame, 'click', activate], [frame, 'keydown', keys], [frame, 'pointerdown', pointerDown],
    [frame, 'pointermove', move], [frame, 'pointerup', finishDrag], [frame, 'pointercancel', finishDrag],
    [frame, 'lostpointercapture', finishDrag], [document, 'visibilitychange', sync],
    [window, 'pagehide', stop], [window, 'pageshow', sync],
    [reduce, 'change', sync], [connection, 'change', sync]
  ]
  for (const [el, type, fn] of listeners) el?.addEventListener?.(type, fn)
  const watch = !window.IntersectionObserver ? null : new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1]
    if (entry.intersectionRatio >= .42) visible = true
    else if (!entry.isIntersecting || entry.intersectionRatio < .08) visible = false
    near = entry.isIntersecting
    sync()
  }, { threshold: [0, .08, .42] })
  watch?.observe(frame)
  const resize = !window.ResizeObserver ? null : new ResizeObserver(schedule)
  resize?.observe(frame)
  return () => {
    closed = true
    forward.dispose()
    watch?.disconnect()
    resize?.disconnect()
    for (const [el, type, fn] of listeners) el?.removeEventListener?.(type, fn)
    clearTimeout(retire)
    release()
  }
}
