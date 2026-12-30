(() => {
  const panel = document.getElementById('mechanics')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const videos = [...panel.querySelectorAll('video')]
  function update() {
    const open = panel.classList.contains('current') && !document.hidden
    const box = panel.getBoundingClientRect()
    for (const v of videos) {
      const r = v.getBoundingClientRect()
      const near = open && r.bottom > box.top - 160 && r.top < box.bottom + 160
      const visible = near && r.bottom > box.top && r.top < box.bottom && r.height > 0
      const base = './assets/' + v.dataset.demo
      if (open && !v.poster) v.poster = base + '.jpg'
      if (near && !reduced.matches && !v.children.length) {
        v.muted = true
        for (const [ext,type] of [['webm','video/webm'],['mp4','video/mp4']]) {
          const source = document.createElement('source')
          source.src = base + '.' + ext
          source.type = type
          v.append(source)
        }
        v.preload = 'auto'
        v.load()
      }
      if (!visible || reduced.matches) {
        v.pause()
        if (v.children.length) v.preload = near && !reduced.matches ? 'auto' : 'none'
      } else if (v.paused && !v.dataset.blocked) {
        v.play().catch(error => {
          if (error.name === 'AbortError') return
          v.dataset.blocked = '1'
          v.preload = 'none'
          v.load()
        })
      }
    }
  }
  new MutationObserver(update).observe(panel,{attributes:true, attributeFilter:['class']})
  new ResizeObserver(update).observe(panel)
  panel.addEventListener('scroll',update,{passive:true})
  reduced.addEventListener('change',update)
  document.addEventListener('visibilitychange',update)
  update()
})()
