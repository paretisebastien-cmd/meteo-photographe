const MODELS = [
  { id: 'ecmwf_ifs025', name: 'ECMWF' },
  { id: 'gfs_seamless', name: 'GFS' },
  { id: 'icon_seamless', name: 'ICON' }
];

const ICONS = {
  aurora: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18M7 14l4-4 4 4 4-6"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg>',
  cross: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
};

// ===== Thème =====
const htmlEl = document.documentElement;
const themeBtn = document.getElementById('themeBtn');
const themeIcon = document.getElementById('themeIcon');

function applyTheme(theme) {
  htmlEl.setAttribute('data-theme', theme);
  themeIcon.innerHTML = theme === 'dark'
    ? ICONS.sun.replace(/stroke="currentColor"/g, 'stroke="currentColor"')
    : ICONS.moon;
  // Si le graphique existe, le redessiner avec les bonnes couleurs
  if (window._chart) renderChart(window._chartData);
}

themeBtn.addEventListener('click', () => {
  const next = htmlEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  localStorage.setItem('mp-theme', next);
  applyTheme(next);
});

(function initTheme() {
  const saved = localStorage.getItem('mp-theme');
  applyTheme(saved || 'dark');
})();

// ===== Sélecteur de lieu =====
const citySelect = document.getElementById('citySelect');
const customCoords = document.getElementById('customCoords');

citySelect.addEventListener('change', () => {
  const isCustom = citySelect.value === 'custom';
  customCoords.classList.toggle('show', isCustom);
});

function getCoords() {
  if (citySelect.value === 'custom') {
    return {
      lat: parseFloat(document.getElementById('lat').value),
      lon: parseFloat(document.getElementById('lon').value)
    };
  }
  const [lat, lon] = citySelect.value.split(',').map(Number);
  return { lat, lon };
}

// ===== API =====
async function fetchWeather(lat, lon) {
  const results = {};
  await Promise.all(MODELS.map(async (m) => {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&hourly=temperature_2m,cloud_cover,cloud_cover_low,cloud_cover_mid,wind_speed_10m,precipitation,relative_humidity_2m,dew_point_2m` +
      `&models=${m.id}&forecast_days=3&timezone=auto`;
    try {
      const res = await fetch(url);
      results[m.name] = (await res.json()).hourly;
    } catch (e) { results[m.name] = { error: e.message }; }
  }));
  return results;
}

async function fetchAurora(lat, lon) {
  try {
    const res = await fetch('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json');
    const data = await res.json();
    let best = 0, bestDist = Infinity;
    for (const [plon, plat, prob] of data.coordinates) {
      const d = Math.hypot(plat - lat, plon - lon);
      if (d < bestDist) { bestDist = d; best = prob; }
    }
    return best;
  } catch { return null; }
}

// ===== Utilitaires =====
function currentIndex(wx) {
  const now = new Date();
  const i = wx.time ? wx.time.findIndex(t => new Date(t) >= now) : 0;
  return i >= 0 ? i : 0;
}

function judge(wx, aurora) {
  const i = currentIndex(wx);
  const cloud = wx.cloud_cover?.[i] ?? 0;
  const cloudLow = wx.cloud_cover_low?.[i] ?? 0;
  const wind = wx.wind_speed_10m?.[i] ?? 0;
  const precip = wx.precipitation?.[i] ?? 0;
  const hum = wx.relative_humidity_2m?.[i] ?? 0;
  const dew = wx.dew_point_2m?.[i] ?? 0;
  const temp = wx.temperature_2m?.[i] ?? 0;
  const t = [];
  if (cloudLow > 30 && cloudLow < 90 && wind < 15 && hum > 70) t.push({ l: 'Mer de nuages possible', ok: true });
  if (cloud > 20 && cloud < 80 && precip < 0.5) t.push({ l: 'Ciel embrasé possible', ok: true });
  if (cloud < 20 && wind < 10) t.push({ l: 'Nuit étoilée favorable', ok: true });
  if (temp < 3 && temp - dew < 3 && wind < 10) t.push({ l: 'Risque condensation objectif', ok: true });
  if (aurora !== null && aurora >= 10) {
    t.push(cloud < 50 ? { l: `Aurore possible (${aurora}%)`, ok: true }
                      : { l: `Aurore prévue mais ciel couvert`, ok: false });
  }
  return t;
}

function getCSSVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// ===== Graphique =====
function renderChart(payload) {
  if (!payload) return;
  if (window._chart) { window._chart.destroy(); window._chart = null; }
  const canvas = document.getElementById('cloudChart');
  if (!canvas) return;

  const isDark = htmlEl.getAttribute('data-theme') === 'dark';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const textColor = isDark ? '#7c8aa0' : '#5b6b82';

  window._chart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: payload.labels,
      datasets: [
        { label: 'ECMWF', data: payload.ecmwf, borderColor: '#6ee7b7', backgroundColor: 'rgba(110,231,183,0.1)', tension: 0.35, borderWidth: 2, pointRadius: 0, fill: true },
        { label: 'GFS',   data: payload.gfs,   borderColor: '#818cf8', backgroundColor: 'rgba(129,140,248,0.1)', tension: 0.35, borderWidth: 2, pointRadius: 0, fill: true },
        { label: 'ICON',  data: payload.icon,  borderColor: '#fbbf24', backgroundColor: 'rgba(251,191,36,0.1)', tension: 0.35, borderWidth: 2, pointRadius: 0, fill: true }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { color: textColor, font: { size: 11 } } }
      },
      scales: {
        x: { ticks: { color: textColor, maxTicksLimit: 8, font: { size: 10 } }, grid: { color: gridColor } },
        y: {
          min: 0, max: 100,
          ticks: { color: textColor, callback: v => v + '%', font: { size: 10 } },
          grid: { color: gridColor }
        }
      }
    }
  });
}

// ===== Rendu principal =====
function render(weather, aurora) {
  const out = document.getElementById('output');
  const names = Object.keys(weather).filter(n => !weather[n].error);
  if (names.length === 0) {
    out.innerHTML = `<div class="card"><p class="empty">Aucune donnée reçue.</p></div>`;
    return;
  }
  const first = weather[names[0]];
  const tags = judge(first, aurora);

  const aClass = aurora === null ? 'low' : aurora >= 30 ? 'high' : aurora >= 10 ? 'mid' : 'low';
  const aLabel = aurora === null ? 'N/A' : `${aurora}%`;
  const aWidth = aurora === null ? 0 : Math.min(100, aurora * 2);

  const rows = names.map(n => {
    const w = weather[n];
    const i = currentIndex(w);
    return `<tr>
      <td><span class="m-name"><span class="dot"></span>${n}</span></td>
      <td>${w.temperature_2m?.[i]?.toFixed(1) ?? '—'}°C</td>
      <td>${w.cloud_cover?.[i]?.toFixed(0) ?? '—'}%</td>
      <td>${w.wind_speed_10m?.[i]?.toFixed(0) ?? '—'} km/h</td>
      <td>${w.precipitation?.[i]?.toFixed(1) ?? '—'} mm</td>
    </tr>`;
  }).join('');

  const tagHtml = tags.length
    ? tags.map(t => `<div class="tag ${t.ok ? '' : 'no'}">${t.ok ? ICONS.check : ICONS.cross}${t.l}</div>`).join('')
    : `<p class="empty">Aucune occasion évidente détectée.</p>`;

  // Payload du graphique (3 modèles, couverture nuageuse)
  const firstW = weather[names[0]];
  const labels = firstW.time.map(t => {
    const d = new Date(t);
    return `${d.getDate().toString().padStart(2,'0')}/${(d.getMonth()+1).toString().padStart(2,'0')} ${d.getHours().toString().padStart(2,'0')}h`;
  });
  const payload = {
    labels,
    ecmwf: weather.ECMWF?.cloud_cover ?? [],
    gfs: weather.GFS?.cloud_cover ?? [],
    icon: weather.ICON?.cloud_cover ?? []
  };
  window._chartData = payload;

  out.innerHTML = `
    <div class="grid">
      <div class="card aurora">
        <div>
          <div class="card-title">${ICONS.aurora} Probabilité d'aurore · NOAA OVATION</div>
          <div class="aurora-value ${aClass}">${aLabel}</div>
        </div>
        <div class="aurora-meta">
          <p>Probabilité de visibilité au zénith à ce point. Une aurore peut apparaître à l'horizon nord même avec une valeur faible.</p>
          <div class="bar"><div class="bar-fill" style="width:${aWidth}%"></div></div>
        </div>
      </div>

      <div class="card models">
        <div class="card-title">${ICONS.chart} Comparaison multi-modèles</div>
        <table>
          <tr><th>Modèle</th><th>Temp</th><th>Nuages</th><th>Vent</th><th>Pluie</th></tr>
          ${rows}
        </table>
        <p class="note">La concordance entre modèles renforce la confiance ; une forte divergence indique une prévision incertaine.</p>
      </div>

      <div class="card opps">
        <div class="card-title">${ICONS.camera} Occasions photographiques</div>
        <div class="tags">${tagHtml}</div>
        <p class="note">Heuristique basée sur ${names[0]} + probabilité d'aurore. À vérifier sur le terrain.</p>
      </div>

      <div class="card chart-card">
        <div class="card-title">${ICONS.chart} Couverture nuageuse sur 3 jours</div>
        <div class="chart-wrap"><canvas id="cloudChart"></canvas></div>
        <p class="note">Superposition des prévisions de couverture nuageuse totale des trois modèles.</p>
      </div>
    </div>`;

  out.querySelectorAll('.card').forEach((c, i) => c.style.animationDelay = `${i * 80}ms`);
  renderChart(payload);
}

// ===== Point d'entrée =====
document.getElementById('go').addEventListener('click', async () => {
  const { lat, lon } = getCoords();
  if (isNaN(lat) || isNaN(lon)) { alert('Coordonnées invalides'); return; }

  const status = document.getElementById('status');
  const btn = document.getElementById('go');
  btn.disabled = true;
  status.textContent = 'Chargement des données…';
  status.className = 'status';

  try {
    const [w, a] = await Promise.all([fetchWeather(lat, lon), fetchAurora(lat, lon)]);
    render(w, a);
    status.textContent = `Mis à jour à ${new Date().toLocaleTimeString('fr-FR')}`;
  } catch (e) {
    status.textContent = `Erreur : ${e.message}`;
    status.className = 'status error';
  } finally { btn.disabled = false; }
});
