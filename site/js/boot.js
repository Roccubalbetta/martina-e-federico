// Switches to the app layout before first paint. If the modules never run,
// the class is removed again and the four pages stay readable, stacked.
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  window.addEventListener('load', function () {
    if (!root.hasAttribute('data-ready')) root.classList.remove('js');
  });
})();
