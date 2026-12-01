(function () {
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  window.escapeHtml = escapeHtml;

  window.renderSimpleMarkdown = function renderSimpleMarkdown(mdText) {
    const safe = escapeHtml(mdText);
    const lines = safe.split('\n');
    const out = [];
    let listType = null;

    const inlineFormat = (line) => {
      // Convert [label](https://...) markdown links safely first
      let formatted = line.replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
      );
      // Auto-link bare URLs not already inside href="..."
      formatted = formatted.replace(
        /(^|[\s(])(https?:\/\/[^\s<)]+)/g,
        '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>'
      );
      return formatted
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>');
    };

    const closeList = () => {
      if (listType) {
        out.push(`</${listType}>`);
        listType = null;
      }
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (/^[-*•]\s+/.test(line)) {
        if (listType !== 'ul') {
          closeList();
          out.push('<ul>');
          listType = 'ul';
        }
        out.push(`<li>${inlineFormat(line.replace(/^[-*•]\s+/, ''))}</li>`);
        continue;
      }
      if (/^\d+\.\s+/.test(line)) {
        if (listType !== 'ol') {
          closeList();
          out.push('<ol>');
          listType = 'ol';
        }
        out.push(`<li>${inlineFormat(line.replace(/^\d+\.\s+/, ''))}</li>`);
        continue;
      }

      closeList();

      if (!line) {
        out.push('');
      } else if (line.startsWith('### ')) {
        out.push(`<h4>${inlineFormat(line.slice(4))}</h4>`);
      } else if (line.startsWith('## ')) {
        out.push(`<h3>${inlineFormat(line.slice(3))}</h3>`);
      } else if (line.startsWith('# ')) {
        out.push(`<h2>${inlineFormat(line.slice(2))}</h2>`);
      } else if (line.startsWith('&gt; ')) {
        out.push(`<blockquote>${inlineFormat(line.slice(5))}</blockquote>`);
      } else {
        out.push(`<p>${inlineFormat(line)}</p>`);
      }
    }
    closeList();
    return out.join('\n');
  };
})();
