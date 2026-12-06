export function startMotion() {
  try {
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Prepare SVG stroke paths for drawing animation
    function prepSvg(svg) {
      var shapes = svg.querySelectorAll('path, circle:not(.doodle-dot), polygon, ellipse');
      shapes.forEach(function (el) {
        if (typeof el.getTotalLength === 'function') {
          var len = el.getTotalLength();
          el.style.strokeDasharray = len;
          el.style.strokeDashoffset = reducedMotion ? '0' : String(len);
        }
      });
      return shapes;
    }

    function drawSvg(svg, duration, stagger) {
      if (reducedMotion) return;
      var shapes = svg.querySelectorAll('path, circle:not(.doodle-dot), polygon, ellipse');
      shapes.forEach(function (el, idx) {
        var delay = stagger ? idx * stagger : 0;
        el.style.transition = 'stroke-dashoffset ' + duration + 'ms cubic-bezier(0.22, 1, 0.36, 1) ' + delay + 'ms';
        el.style.strokeDashoffset = '0';
      });
    }

    // Prep all doodles
    var allDoodles = document.querySelectorAll('.doodle');
    allDoodles.forEach(prepSvg);

    // Hero on-load sequence
    var heroTitle = document.getElementById('heroTitle');
    var subscribeBtn = document.getElementById('subscribeBtn');

    if (reducedMotion) {
      if (heroTitle) heroTitle.classList.add('is-revealed');
      if (subscribeBtn) subscribeBtn.classList.add('is-revealed');
      document.querySelectorAll('.ledger-row').forEach(function (r) { r.classList.add('is-ruled'); });
      var robot = document.getElementById('robotCutout');
      if (robot) robot.classList.add('is-settled');
      var wm = document.getElementById('footerWordmark');
      if (wm) wm.classList.add('is-revealed');
      return;
    }

    requestAnimationFrame(function () {
      if (heroTitle) heroTitle.classList.add('is-revealed');

      document.querySelectorAll('[data-draw="load-0"]').forEach(function (svg) {
        drawSvg(svg, 700, 0);
      });

      setTimeout(function () {
        document.querySelectorAll('[data-draw="load-1"]').forEach(function (svg) {
          drawSvg(svg, 700, 0);
        });
      }, 300);

      setTimeout(function () {
        document.querySelectorAll('[data-draw="load-2"]').forEach(function (svg) {
          drawSvg(svg, 700, 0);
        });
      }, 650);

      setTimeout(function () {
        document.querySelectorAll('[data-draw="load-3"]').forEach(function (svg) {
          drawSvg(svg, 600, 120);
        });
      }, 1000);

      setTimeout(function () {
        if (subscribeBtn) subscribeBtn.classList.add('is-revealed');
      }, 1450);
    });

    // Scroll-triggered reveals
    var bands = document.querySelectorAll('[data-scroll-band]');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var band = entry.target;

          // Draw doodles in this band
          band.querySelectorAll('[data-draw="scroll"]').forEach(function (svg) {
            drawSvg(svg, 650, 0);
          });
          band.querySelectorAll('[data-draw="scroll-stagger"]').forEach(function (svg) {
            drawSvg(svg, 500, 150);
          });

          // Rule in ledger rows 60ms apart
          var rows = band.querySelectorAll('.ledger-row');
          rows.forEach(function (row, i) {
            setTimeout(function () {
              row.classList.add('is-ruled');
            }, i * 60);
          });

          // Musing robot settle
          var robot = band.querySelector('#robotCutout');
          if (robot) robot.classList.add('is-settled');

          // Footer wordmark reveal
          var wm = band.querySelector('#footerWordmark');
          if (wm) wm.classList.add('is-revealed');

          io.unobserve(band);
        });
      }, { threshold: 0.15 });

      bands.forEach(function (b) { io.observe(b); });
    } else {
      // Fallback if no IntersectionObserver
      allDoodles.forEach(function (svg) { drawSvg(svg, 1, 0); });
      document.querySelectorAll('.ledger-row').forEach(function (r) { r.classList.add('is-ruled'); });
      var robotEl = document.getElementById('robotCutout');
      if (robotEl) robotEl.classList.add('is-settled');
      var wmEl = document.getElementById('footerWordmark');
      if (wmEl) wmEl.classList.add('is-revealed');
    }
  } catch (e) {
    // Ensure everything is visible if script fails
    document.querySelectorAll('.hero-title, .subscribe-btn, .footer-wordmark-svg').forEach(function (el) {
      el.classList.add('is-revealed');
    });
    document.querySelectorAll('.ledger-row').forEach(function (el) {
      el.classList.add('is-ruled');
    });
  }
}
