export const gardenRoot = (import.meta.env?.BASE_URL || '/') + 'garden/'

// The module, branches, sky light and colour maps download concurrently.
export function gardenAssets(signal, high) {
  async function transfer(file) {
    const response = await fetch(gardenRoot + file, {signal})
    if (!response.ok) throw new Error('Garden asset unavailable: ' + response.status)
    return response.arrayBuffer()
  }

  async function image(file) {
    const img = new Image()
    const cancel = () => img.removeAttribute('src')
    signal.addEventListener('abort', cancel, {once: true})
    try {
      img.src = gardenRoot + file
      await img.decode()
      return img
    } finally {
      signal.removeEventListener('abort', cancel)
    }
  }

  return {
    tree: transfer('cherry-spring.bin'),
    light: transfer('spruit-sunrise-384.hdr'),
    ground: Promise.all(['grass-ground', 'meadow-earth', 'meadow-normal', 'meadow-tuft']
      .map(name => image(name + '.webp'))),
    bark: image('oak-bark.webp'),
    normal: high ? image('oak-normal.webp') : null
  }
}
