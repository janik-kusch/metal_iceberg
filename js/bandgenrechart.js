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

    const slotWidth = width / buckets.length;
    const maxDiameter = Math.min(height * 0.9, slotWidth * 0.9);
    wrapper.style.setProperty('--bubble-size', `${maxDiameter}px`);
    const minDiameter = Math.min(68, maxDiameter);
    const maxBands = Math.max(...buckets.map((bucket) => bucket.bands));
    const totalBands = buckets.reduce((total, bucket) => total + bucket.bands, 0);
    const diameters = buckets.map((bucket) =>
      Math.max(minDiameter, maxDiameter * Math.sqrt(bucket.bands / maxBands))
    );
    const totalDiameter = diameters.reduce((total, diameter) => total + diameter, 0);
    const gap = buckets.length > 1
      ? Math.min(20, (width - totalDiameter) / (buckets.length - 1))
      : 0;
    let left = (width - totalDiameter - gap * (buckets.length - 1)) / 2;
    const bubbles = buckets.map((bucket, index) => {
      const diameter = diameters[index];
      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.style.width = `${diameter}px`;
      bubble.style.height = `${diameter}px`;
      bubble.style.left = `${left}px`;
      bubble.style.top = `${height - diameter}px`;
      bubble.style.cursor = 'default';
      left += diameter + gap;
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
