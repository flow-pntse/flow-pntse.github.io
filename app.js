'use strict';

const DEFAULT_CONDITIONS = [
  {
    id: 'Synthetic 3/3',
    label: 'Synthetic 3/3',
    context: 'LibriSpeech + WHAM! · 3 speakers in mixture · 3 in positive enrollment',
    ariaLabel: 'Synthetic 3 mixture speakers, 3 enrollment speakers'
  },
  {
    id: 'AMI 2/2',
    label: 'AMI 2/2',
    context: 'Real meeting (AMI) · 2 speakers in mixture · 2 in positive enrollment',
    ariaLabel: 'AMI real meeting 2 mixture speakers, 2 enrollment speakers'
  },
  {
    id: 'AMI 3/3',
    label: 'AMI 3/3',
    context: 'Real meeting (AMI) · 3 speakers in mixture · 3 in positive enrollment',
    ariaLabel: 'AMI real meeting 3 mixture speakers, 3 enrollment speakers'
  },
  {
    id: 'AMI 4/4',
    label: 'AMI 4/4',
    context: 'Real meeting (AMI) · 4 speakers in mixture · 4 in positive enrollment',
    ariaLabel: 'AMI real meeting 4 mixture speakers, 4 enrollment speakers'
  }
];

const DEFAULT_TRACKS = [
  { id: 'mixture', name: 'Mixture', desc: 'Target + interference', group: 'input' },
  { id: 'positive', name: 'Positive', desc: 'Target present', group: 'input', klass: 'pos' },
  { id: 'negative', name: 'Negative', desc: 'Target absent', group: 'input', klass: 'neg' },
  { id: 'pnenroll', aliases: ['xu'], name: 'PNEnroll (Xu et al.)', desc: 'Discriminative baseline', group: 'output' },
  { id: 'ours', name: 'Ours', desc: 'PN-conditioned flow', group: 'output', klass: 'ours' },
  { id: 'ground_truth', aliases: ['target', 'target_id'], name: 'Target', desc: 'Clean ground truth (6 s)', group: 'output' }
];

const $ = (id) => document.getElementById(id);

let conditions = [...DEFAULT_CONDITIONS];
let tracks = [...DEFAULT_TRACKS];
let samplesByCondition = {};
let demoCondition = DEFAULT_CONDITIONS[0].id;
let sampleId = 'S1';
let rows = new Map();
let active = null;
let sharedTime = 0;

const player = new Audio();
player.preload = 'metadata';

const setStatus = (msg) => {
  $('audio-status').textContent = msg;
};

const formatTime = (sec) =>
  Number.isFinite(sec)
    ? Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0')
    : '—';

const normalizeCondition = (item, metaMap) => {
  if (typeof item === 'string') {
    const meta = metaMap && typeof metaMap[item] === 'object' ? metaMap[item] : null;
    const parts = item.split('/');
    const fallbackContext =
      parts.length === 2
        ? parts[0] + ' speakers in mixture · ' + parts[1] + ' in positive enrollment'
        : item;
    return {
      id: item,
      label: String((meta && meta.label) || item),
      context: String((meta && meta.context) || fallbackContext),
      ariaLabel: String(
        (meta && meta.ariaLabel) || item.replace('/', ' mixture speakers, ') + ' enrollment speakers'
      )
    };
  }
  return {
    id: String(item.id),
    label: String(item.label || item.id),
    context: String(item.context || item.label || item.id),
    ariaLabel: String(item.ariaLabel || item.label || item.id)
  };
};

const getConditionMeta = (id) =>
  conditions.find((c) => c.id === id) || normalizeCondition(id);

const getConditionSamples = (cond) => {
  const entry = samplesByCondition[cond];
  if (entry && typeof entry === 'object' && Object.keys(entry).length > 0) {
    return entry;
  }
  return { '1': {} };
};

const getSampleData = () => {
  const condSamples = getConditionSamples(demoCondition);
  return condSamples[sampleId] || {};
};

const getTrackUrl = (track) => {
  const sampleData = getSampleData();
  const trackMap =
    sampleData && typeof sampleData.tracks === 'object' ? sampleData.tracks : sampleData;
  if (!trackMap || typeof trackMap !== 'object') return null;

  const keys = [track.id, ...(track.aliases || [])];
  for (const k of keys) {
    const val = trackMap[k];
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (val && typeof val === 'object' && typeof val.url === 'string' && val.url.trim()) {
      return val.url.trim();
    }
  }
  return null;
};

const getTrackDesc = (track) => {
  const sampleData = getSampleData();
  const overrides = sampleData && sampleData.trackDescriptions;
  if (overrides && typeof overrides[track.id] === 'string' && overrides[track.id].trim()) {
    return overrides[track.id].trim();
  }
  return track.desc;
};

const getSampleLabel = (id, data) => {
  if (data && typeof data.label === 'string' && data.label.trim()) {
    return data.label.trim();
  }
  const numeric = Number(id);
  if (Number.isFinite(numeric)) {
    return 'Sample ' + String(numeric).padStart(2, '0');
  }
  return String(id);
};

const sampleFolderHint = () => {
  const sampleData = getSampleData();
  if (sampleData && typeof sampleData.folder === 'string' && sampleData.folder.trim()) {
    return sampleData.folder.trim();
  }
  return '';
};

function renderConditionTabs() {
  const container = $('demo-tabs');
  container.replaceChildren(
    ...conditions.map((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = c.label;
      btn.setAttribute('aria-pressed', String(c.id === demoCondition));
      btn.setAttribute('aria-label', c.ariaLabel);
      btn.addEventListener('click', () => {
        if (demoCondition === c.id) return;
        demoCondition = c.id;
        const ids = sortedSampleIds(demoCondition);
        sampleId = ids[0] || '1';
        sharedTime = 0;
        refreshSamples();
        renderConditionTabs();
        renderTracks();
      });
      return btn;
    })
  );
}

function sortedSampleIds(cond) {
  const keys = Object.keys(getConditionSamples(cond));
  return keys.sort((a, b) => {
    const na = Number(a);
    const nb = Number(b);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    return a.localeCompare(b, undefined, { numeric: true });
  });
}

function refreshSamples() {
  const condSamples = getConditionSamples(demoCondition);
  const ids = sortedSampleIds(demoCondition);
  if (!ids.includes(sampleId)) {
    sampleId = ids[0] || '1';
  }
  const select = $('sample-select');
  select.replaceChildren(
    ...ids.map((id) => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = getSampleLabel(id, condSamples[id]);
      return opt;
    })
  );
  select.value = sampleId;
}

function stop(reset = true) {
  player.pause();
  if (active && rows.has(active)) {
    const row = rows.get(active);
    row.element.classList.remove('active');
    row.play.innerHTML = '<span class="play-icon" aria-hidden="true"></span>';
    row.play.setAttribute('aria-label', 'Play ' + row.track.name);
    if (reset) {
      row.seek.value = 0;
      row.seek.style.setProperty('--progress', '0%');
      row.time.textContent = formatTime(row.duration);
    }
  }
  active = null;
  player.removeAttribute('src');
  player.load();
}

function updateLoadedSummary() {
  const availableCount = Array.from(rows.values()).filter((r) => r.url && !r.failed).length;
  $('loaded-count').textContent = availableCount + ' / ' + tracks.length + ' audio files';
  if (!active) {
    if (availableCount > 0) {
      setStatus('Select any track to listen, or toggle sync playback to compare outputs.');
    } else {
      setStatus('Audio files have not been added for this sample yet.');
    }
  }
}

function createTrack(track) {
  const element = document.createElement('div');
  element.className = 'track' + (track.klass ? ' ' + track.klass : '');

  const play = document.createElement('button');
  play.className = 'track-play';
  play.type = 'button';
  play.innerHTML = '<span class="play-icon" aria-hidden="true"></span>';
  play.setAttribute('aria-label', 'Play ' + track.name);

  const name = document.createElement('div');
  name.className = 'track-name';
  const title = document.createElement('b');
  title.textContent = track.name;
  const desc = document.createElement('small');
  desc.textContent = getTrackDesc(track);
  name.append(title, desc);

  const seek = document.createElement('input');
  seek.type = 'range';
  seek.min = 0;
  seek.max = 1000;
  seek.step = 1;
  seek.value = 0;
  seek.className = 'seek';
  seek.setAttribute('aria-label', 'Seek ' + track.name);

  const time = document.createElement('span');
  time.className = 'duration';
  time.textContent = '—';

  element.append(play, name, seek, time);

  const url = getTrackUrl(track);
  const row = {
    track,
    url,
    element,
    play,
    seek,
    time,
    desc,
    duration: NaN,
    failed: false
  };
  rows.set(track.id, row);

  play.addEventListener('click', () => togglePlay(track.id));
  seek.addEventListener('input', () => {
    if (!Number.isFinite(row.duration)) return;
    const pos = (row.duration * Number(seek.value)) / 1000;
    if (active === track.id) {
      player.currentTime = pos;
      sharedTime = pos;
    } else {
      row.pendingSeek = pos;
      sharedTime = pos;
    }
    seek.style.setProperty('--progress', Number(seek.value) / 10 + '%');
    time.textContent = formatTime(pos) + ' / ' + formatTime(row.duration);
  });

  play.disabled = !url;
  seek.disabled = true;

  if (url) {
    desc.title = url;
    const meta = new Audio();
    meta.preload = 'metadata';
    meta.addEventListener(
      'loadedmetadata',
      () => {
        if (rows.get(track.id) !== row) return;
        row.duration = meta.duration;
        row.failed = false;
        play.disabled = false;
        seek.disabled = !Number.isFinite(meta.duration);
        time.textContent = formatTime(meta.duration);
        updateLoadedSummary();
      },
      { once: true }
    );
    meta.addEventListener(
      'error',
      () => {
        if (rows.get(track.id) !== row) return;
        row.failed = true;
        play.disabled = true;
        seek.disabled = true;
        time.textContent = '—';
        updateLoadedSummary();
      },
      { once: true }
    );
    meta.src = url;
  }

  return element;
}

function renderTracks() {
  stop();
  rows = new Map();

  $('input-tracks').replaceChildren(
    ...tracks.filter((t) => t.group === 'input').map(createTrack)
  );
  $('output-tracks').replaceChildren(
    ...tracks.filter((t) => t.group === 'output').map(createTrack)
  );

  const meta = getConditionMeta(demoCondition);
  $('condition-label').textContent = meta.context;
  $('sample-path').textContent = sampleFolderHint();

  const configured = tracks.filter((t) => getTrackUrl(t)).length;
  $('loaded-count').textContent = configured + ' / ' + tracks.length + ' audio files';
  setStatus(
    configured
      ? 'Select any track to listen, or toggle sync playback to compare outputs.'
      : 'Audio files have not been added for this sample yet.'
  );
}

async function togglePlay(id) {
  const row = rows.get(id);
  if (!row || !row.url) return;

  if (active === id && !player.paused) {
    player.pause();
    return;
  }
  if (active === id && player.paused) {
    try {
      await player.play();
    } catch (_) {
      setStatus('Could not play ' + row.track.name + '.');
    }
    return;
  }

  const prior = active ? player.currentTime : (row.pendingSeek ?? sharedTime);
  const explicitSeek = row.pendingSeek;
  const seekTo = explicitSeek ?? ($('sync-position').checked ? prior : 0);
  row.pendingSeek = undefined;

  stop(false);
  active = id;
  player.src = row.url;

  try {
    if (player.readyState < 1) {
      await new Promise((resolve, reject) => {
        const done = () => {
          cleanup();
          resolve();
        };
        const fail = () => {
          cleanup();
          reject(new Error('Audio unavailable'));
        };
        const cleanup = () => {
          player.removeEventListener('loadedmetadata', done);
          player.removeEventListener('error', fail);
        };
        player.addEventListener('loadedmetadata', done, { once: true });
        player.addEventListener('error', fail, { once: true });
      });
    }
    if (active !== id) return;
    if (Number.isFinite(player.duration)) {
      if (explicitSeek === undefined && seekTo >= player.duration - 0.1) {
        player.currentTime = 0;
      } else {
        player.currentTime = Math.min(
          Math.max(0, seekTo),
          Math.max(0, player.duration - 0.02)
        );
      }
    }
    await player.play();
  } catch (_) {
    if (active === id) {
      setStatus('Unable to play ' + row.track.name + '.');
      stop();
    }
  }
}

player.addEventListener('play', () => {
  if (!active || !rows.has(active)) return;
  const r = rows.get(active);
  r.element.classList.add('active');
  r.play.innerHTML = '<span class="pause-icon" aria-hidden="true"></span>';
  r.play.setAttribute('aria-label', 'Pause ' + r.track.name);
  setStatus('Playing ' + r.track.name);
});

player.addEventListener('pause', () => {
  if (!active || !rows.has(active)) return;
  const r = rows.get(active);
  r.play.innerHTML = '<span class="play-icon" aria-hidden="true"></span>';
  r.play.setAttribute('aria-label', 'Play ' + r.track.name);
});

player.addEventListener('timeupdate', () => {
  if (!active || !rows.has(active)) return;
  const r = rows.get(active);
  if (!Number.isFinite(player.duration)) return;
  sharedTime = player.currentTime;
  const pct = (player.currentTime / player.duration) * 100;
  r.seek.value = pct * 10;
  r.seek.style.setProperty('--progress', pct + '%');
  r.time.textContent = formatTime(player.currentTime);
});

player.addEventListener('ended', () => {
  sharedTime = 0;
  stop();
  setStatus('Playback finished.');
});

$('sample-select').addEventListener('change', (e) => {
  sampleId = e.target.value;
  sharedTime = 0;
  renderTracks();
});

const copyBibBtn = $('copy-bib');
const bibtexEl = $('bibtex');
if (copyBibBtn && bibtexEl) {
  const hasBibtex = bibtexEl.textContent.trim().length > 0;
  copyBibBtn.disabled = !hasBibtex;
  copyBibBtn.addEventListener('click', async () => {
    const text = bibtexEl.textContent.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      copyBibBtn.textContent = 'Copied';
      setTimeout(() => {
        copyBibBtn.textContent = 'Copy citation';
      }, 1800);
    } catch (_) {
      const range = document.createRange();
      range.selectNodeContents(bibtexEl);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      copyBibBtn.textContent = 'Text selected';
      setTimeout(() => {
        copyBibBtn.textContent = 'Copy citation';
      }, 1800);
    }
  });
}

function applyManifest(raw) {
  if (!raw || typeof raw !== 'object') return;

  if (Array.isArray(raw.conditions) && raw.conditions.length > 0) {
    conditions = raw.conditions.map((item) => normalizeCondition(item, raw.conditionMeta));
  }
  const conditionIds = conditions.map((c) => c.id);
  if (typeof raw.defaultCondition === 'string' && conditionIds.includes(raw.defaultCondition)) {
    demoCondition = raw.defaultCondition;
  } else if (!conditionIds.includes(demoCondition)) {
    demoCondition = conditionIds[0];
  }
  if (Array.isArray(raw.tracks) && raw.tracks.length > 0) {
    tracks = raw.tracks;
  }

  if (raw.samples && typeof raw.samples === 'object') {
    samplesByCondition = raw.samples;
  } else {
    samplesByCondition = {};
    for (const c of conditionIds) {
      if (raw[c] && typeof raw[c] === 'object') {
        samplesByCondition[c] = raw[c];
      }
    }
  }
}

async function init() {
  try {
    const res = await fetch('audio-manifest.json', { cache: 'no-cache' });
    if (res.ok) {
      applyManifest(await res.json());
    }
  } catch (_) {
    /* Render with default layout when manifest is unavailable. */
  }

  const ids = sortedSampleIds(demoCondition);
  sampleId = ids[0] || '1';
  refreshSamples();
  renderConditionTabs();
  renderTracks();
}

init();
