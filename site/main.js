(function () {
  const config = window.VOTERA_CONFIG || {};
  const apkButton = document.getElementById('apk-button');
  const webButton = document.getElementById('web-button');
  const meta = document.getElementById('release-meta');

  function setup(button, url, readyLabel, fallbackLabel) {
    if (!button) return false;
    if (url) {
      button.href = url;
      button.textContent = readyLabel;
      button.removeAttribute('aria-disabled');
      if (/^https?:/i.test(url)) {
        button.target = '_blank';
        button.rel = 'noopener';
      }
      return true;
    }
    button.textContent = fallbackLabel;
    button.setAttribute('aria-disabled', 'true');
    button.addEventListener('click', (event) => event.preventDefault());
    return false;
  }

  const hasApk = setup(apkButton, config.apkUrl, 'Download APK', 'APK segera tersedia');
  setup(webButton, config.webUrl, 'Coba versi web', 'Versi web segera tersedia');

  const parts = [];
  if (config.version) parts.push(`Versi ${config.version}`);
  if (hasApk && config.apkSize) parts.push(config.apkSize);
  if (hasApk && config.sha256) parts.push(`SHA-256 ${config.sha256}`);
  if (!hasApk) parts.push('Android · APK sedang disiapkan');
  if (meta) meta.textContent = parts.join(' · ');
})();
