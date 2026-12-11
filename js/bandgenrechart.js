(() => {
  const container = document.getElementById('band-genre-diagram');
  if (!container) {
    throw new Error('Das Element #band-genre-diagram wurde nicht gefunden.');
  }
  const wrapper = container.closest('.bubble-wrapper');
  if (!wrapper) {
    throw new Error('Der Bubble-Wrapper für das Band-Genre-Diagramm wurde nicht gefunden.');
  }

  container.style.setProperty('--bubble-text', '#ebebeb');

  function parseCsvRow(line) {
    const fields = [];
    let field = '';
    let quoted = false;

    for (let i = 0; i < line.length; i++) {
      const character = line[i];
      if (character === '"') {
        if (quoted && line[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (character === ',' && !quoted) {
        fields.push(field);
        field = '';
      } else {
        field += character;
      }
    }

    if (quoted) {
      throw new Error('Ungültige CSV-Zeile: nicht geschlossene Anführungszeichen.');
    }

    fields.push(field);
    return fields;
  }

  function readBuckets(csvText) {
    const lines = csvText.replace(/^\uFEFF/, '').split(/\r?\n/);
    const headers = parseCsvRow(lines.shift() || '');
    const countIndex = headers.indexOf('anzahl_subgenres');

    if (countIndex === -1) {
      throw new Error('Die CSV-Spalte "anzahl_subgenres" wurde nicht gefunden.');
    }

    const counts = new Map();
    for (const [index, line] of lines.entries()) {
      if (!line.trim()) continue;

      const fields = parseCsvRow(line);
      const genreCount = Number(fields[countIndex]);
      if (!Number.isInteger(genreCount) || genreCount < 1) {
        throw new Error(`Ungültige Genre-Anzahl in CSV-Zeile ${index + 2}.`);
      }

      counts.set(genreCount, (counts.get(genreCount) || 0) + 1);
    }

    if (counts.size === 0) {
      throw new Error('Die CSV enthält keine Band-Datensätze.');
    }

    return Array.from(counts, ([genres, bands]) => ({ genres, bands }))
      .sort((a, b) => a.genres - b.genres);
  }

  function render(buckets) {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;

    const probe = document.createElement('div');
    probe.style.position = 'absolute';
    probe.style.width = 'var(--bubble-size)';
    probe.style.height = 'var(--bubble-size)';
    probe.style.visibility = 'hidden';
    wrapper.appendChild(probe);
    let maxDiameter = probe.offsetWidth;
    probe.remove();

    if (!maxDiameter) return;
    maxDiameter = Math.min(maxDiameter, height * 0.95);
    const minDiameter = Math.min(150, maxDiameter);
    const maxBands = Math.max(...buckets.map((bucket) => bucket.bands));
    const totalBands = buckets.reduce((total, bucket) => total + bucket.bands, 0);
    let diameters = buckets.map((bucket) =>
      Math.max(minDiameter, maxDiameter * Math.sqrt(bucket.bands / maxBands))
    );

    const gap = 12;
    const rightInset = Math.max(32, Math.min(80, width * 0.06));
    const availableWidth = width - rightInset;
    let clusterWidth = diameters.reduce((total, diameter) => total + diameter, 0)
      + gap * (diameters.length - 1);

    if (clusterWidth > availableWidth) {
      const scale = availableWidth / clusterWidth;
      diameters = diameters.map((diameter) =>
        Math.max(44, diameter * scale)
      );
      clusterWidth = diameters.reduce((total, diameter) => total + diameter, 0)
        + gap * (diameters.length - 1);
    }

    const ordered = buckets
      .map((bucket, index) => ({ bucket, index, diameter: diameters[index] }))
      .sort((a, b) => b.diameter - a.diameter);

    const positions = new Map();
    let left = Math.max(16, (availableWidth - clusterWidth) / 2);
    ordered.forEach((item, orderIndex) => {
      const { diameter } = item;
      const verticalOffset = orderIndex === 0
        ? 0
        : orderIndex === 1
          ? diameter * 0.18
          : diameter * 0.42;
      positions.set(item.index, {
        left,
        top: Math.max(0, height - diameter - verticalOffset),
      });
      left += diameter + gap;
    });

    const bubbles = buckets.map((bucket, index) => {
      const diameter = diameters[index];
      const position = positions.get(index);
      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.style.width = `${diameter}px`;
      bubble.style.height = `${diameter}px`;
      bubble.style.left = `${position.left}px`;
      bubble.style.top = `${position.top}px`;
      bubble.style.cursor = 'default';
      bubble.setAttribute(
        'aria-label',
        `${bucket.genres} ${bucket.genres === 1 ? 'Genre' : 'Genres'}: ${bucket.bands} ${bucket.bands === 1 ? 'Band' : 'Bands'}`
      );

      const fill = document.createElement('div');
      fill.className = 'bubble-fill';
      const level = document.createElement('div');
      level.className = 'bubble-fill-level';
      fill.appendChild(level);
      bubble.appendChild(fill);

      const label = document.createElement('span');
      label.className = 'bubble-text';
      label.style.width = '90%';
      label.style.fontSize = `${Math.max(9, Math.min(20, diameter * 0.095))}px`;
      label.style.lineHeight = '1.2';
      label.style.textAlign = 'center';
      label.textContent = `${bucket.genres} ${bucket.genres === 1 ? 'Genre' : 'Genres'}\n${bucket.bands} ${bucket.bands === 1 ? 'Band' : 'Bands'}`;
      bubble.appendChild(label);

      return { bubble, level, percentage: bucket.bands / totalBands * 100 };
    });

    container.replaceChildren(...bubbles.map(({ bubble }) => bubble));
    requestAnimationFrame(() => {
      bubbles.forEach(({ level, percentage }) => {
        level.style.height = `${percentage}%`;
      });
    });
  }

  fetch('./data/band_subgenres.csv')
    .then((response) => {
      if (!response.ok) {
        throw new Error(`CSV konnte nicht geladen werden (HTTP ${response.status}).`);
      }
      return response.text();
    })
    .then(readBuckets)
    .then((buckets) => {
      render(buckets);
      new ResizeObserver(() => render(buckets)).observe(container);
    })
    .catch((error) => {
      console.error('Band-Genre-Diagramm konnte nicht erstellt werden:', error);
      container.textContent = 'Die Band-Genre-Grafik konnte nicht geladen werden.';
      container.setAttribute('role', 'alert');
    });
})();
