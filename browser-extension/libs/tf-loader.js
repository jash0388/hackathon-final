// TF Loader — local bootstrapper that injects official TF.js into the page
(function () {
  if (window.tf) return;
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.10.0/dist/tf.min.js';
  s.async = true;
  s.onload = () => console.log('TensorFlow.js loaded');
  s.onerror = (e) => console.error('Failed to load TensorFlow.js', e);
  document.head.appendChild(s);
})();
