(function () {
  const isFileOrOtherPort =
    window.location.protocol === 'file:' ||
    (window.location.hostname === 'localhost' &&
      window.location.port !== '' &&
      window.location.port !== '5000');

  window.UT_API_BASE = isFileOrOtherPort ? 'http://localhost:5000' : '';

  window.utFetch = async function utFetch(path, options = {}) {
    const url = `${window.UT_API_BASE}${path}`;
    const res = await fetch(url, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        data.error ||
        (Array.isArray(data.errors) && data.errors.map((e) => e.msg).join(', ')) ||
        `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return data;
  };
})();
