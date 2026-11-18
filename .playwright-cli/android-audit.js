/* Ejecutar el contenido con `orca eval --expression` en la pestaña de Pathnode.
 * Auditoría de la web, 2026-11-17: no acredita TalkBack, permisos ni integración Android.
 * Conserva los resultados en la pestaña; no cambia cuentas ni eventos por sí sola.
 */
(async function () {
  if (!window.axe) await new Promise(function (resolve, reject) {
    var script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.3/axe.min.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  window.pnAudit = {
    results: [],
    click: function (action, value) {
      var button = Array.from(document.querySelectorAll('[data-a]')).find(function (el) {
        return el.dataset.a === action && (value === undefined || el.dataset.v === String(value));
      });
      if (!button) throw Error('No existe la acción: ' + action + ' ' + value);
      button.click();
    },
    fill: function (selector, value) {
      var field = document.querySelector(selector);
      if (!field) throw Error('No existe el campo: ' + selector);
      field.value = value;
      field.dispatchEvent(new Event('input', {bubbles: true}));
      field.dispatchEvent(new Event('change', {bubbles: true}));
    },
    check: async function (name) {
      // Esperar a que termine la animación evita medir controles mientras se trasladan.
      await Promise.all(document.getAnimations().filter(function (animation) {
        return animation.effect.getTiming().iterations !== Infinity;
      }).map(function (animation) {return animation.finished.catch(function () {});}));
      var result = await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']}});
      var screen = document.querySelector('.screen');
      var small = Array.from(document.querySelectorAll('button, input, select, summary')).filter(function (el) {
        var rect = el.getBoundingClientRect();
        return !el.closest('[inert]') && rect.width && rect.height && (rect.width < 48 || rect.height < 48);
      }).map(function (el) {return el.outerHTML.slice(0, 180);});
      var overflow = [screen].concat(Array.from(document.querySelectorAll('.list,.body,.form,.perm,.sheet,.tabs,.topbar,.hd,.card,.li'))).filter(function (el) {
        return el.scrollWidth > el.clientWidth + 1;
      }).map(function (el) {return el.className;});
      var entry = {name: name, size: [innerWidth, innerHeight], overflow: overflow.length > 0, overflowingRegions: overflow,
        small: small, violations: result.violations.map(function (v) {return {id: v.id, impact: v.impact, nodes: v.nodes.map(function (n) {return {target: n.target, summary: n.failureSummary};})};}),
        incomplete: result.incomplete.map(function (v) {return v.id;})};
      this.results.push(entry);
      return entry;
    }
  };
  return 'Auditoría preparada; axe ' + axe.version;
})()
