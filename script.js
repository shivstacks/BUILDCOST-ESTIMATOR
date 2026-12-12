/**
 * ==========================================================================
 * BuildCost — Construction Cost Estimator
 * Master JavaScript Application
 * Vanilla ES6+
 * ==========================================================================
 */

// Global Chart Instances
let doughnutChart = null;
let barChart = null;

// Standard Unit Factor
const SQFT_TO_SQM = 10.7639104;

// Sample Project Default Values (Exact Match with Reference Screenshots)
const SAMPLE_PROJECT = {
  name: 'Residential House — Pune',
  plotLength: 40,
  plotWidth: 30,
  floors: 2,
  constructionType: 'residential',
  areaMode: 'auto',
  manualAreaPerFloor: 1200,
  rateCement: 420,
  rateSteel: 65,
  rateSand: 55,
  rateAggregate: 50,
  rateBricks: 10,
  labourMode: 'sqft',
  rateLabour: 250,
  normCement: 0.4,
  normSteel: 4.0,
  normSand: 1.5,
  normAggregate: 1.0,
  normBricks: 8,
  normWastage: 5
};

// ==========================================================================
// INITIALIZATION
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initEventListeners();
  updateLiveAreaBox();
  // Perform initial calculation on load so the dashboard is immediately populated
  calculateEstimate();
});

// ==========================================================================
// THEME (LIGHT / DARK MODE)
// ==========================================================================
function initTheme() {
  const savedTheme = localStorage.getItem('buildcost_theme') || 'dark';
  if (savedTheme === 'dark') {
    document.body.classList.remove('light-theme');
    document.body.classList.add('dark-theme');
  } else {
    document.body.classList.remove('dark-theme');
    document.body.classList.add('light-theme');
  }
}

function toggleTheme() {
  const isDark = document.body.classList.contains('dark-theme');
  if (isDark) {
    document.body.classList.remove('dark-theme');
    document.body.classList.add('light-theme');
    localStorage.setItem('buildcost_theme', 'light');
  } else {
    document.body.classList.remove('light-theme');
    document.body.classList.add('dark-theme');
    localStorage.setItem('buildcost_theme', 'dark');
  }

  // Refresh charts for theme font/color contrast
  if (doughnutChart && barChart) {
    calculateEstimate(false);
  }
}

// ==========================================================================
// EVENT LISTENERS
// ==========================================================================
function initEventListeners() {
  // Theme Toggle Button
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

  // Buttons Row
  document.getElementById('btn-calculate').addEventListener('click', () => {
    calculateEstimate(true);
  });
  document.getElementById('btn-header-calc').addEventListener('click', (e) => {
    e.preventDefault();
    calculateEstimate(true);
  });
  document.getElementById('btn-sample').addEventListener('click', loadSampleProject);
  document.getElementById('btn-reset').addEventListener('click', resetEstimate);
  document.getElementById('btn-hero-demo').addEventListener('click', loadSampleProject);
  document.getElementById('btn-generate-report').addEventListener('click', () => window.print());

  // Mobile Navigation Drawer Toggle
  const mobileToggle = document.getElementById('mobile-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = mobileDrawer.classList.contains('open');
      mobileDrawer.classList.toggle('open', !isOpen);
      mobileToggle.setAttribute('aria-expanded', !isOpen);
    });

    document.querySelectorAll('.mobile-nav-item').forEach(item => {
      item.addEventListener('click', () => {
        mobileDrawer.classList.remove('open');
        mobileToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Dynamic live area updates on dimension changes
  ['plot-length', 'plot-width', 'num-floors', 'manual-area-input'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', updateLiveAreaBox);
    }
  });

  // Area Mode Toggle Cards (Automatic vs Manual)
  const radioAuto = document.getElementById('area-mode-auto');
  const radioManual = document.getElementById('area-mode-manual');
  const labelAuto = document.getElementById('label-auto-area');
  const labelManual = document.getElementById('label-manual-area');
  const manualAreaWrap = document.getElementById('manual-area-wrap');

  if (radioAuto && radioManual) {
    radioAuto.addEventListener('change', () => {
      labelAuto.classList.add('active');
      labelManual.classList.remove('active');
      manualAreaWrap.classList.add('hidden');
      updateLiveAreaBox();
    });

    radioManual.addEventListener('change', () => {
      labelManual.classList.add('active');
      labelAuto.classList.remove('active');
      manualAreaWrap.classList.remove('hidden');
      updateLiveAreaBox();
    });
  }

  // Labour Mode Toggle Cards (Per Unit Area vs Percentage Rule)
  const radioSqft = document.getElementById('labour-mode-sqft');
  const radioPct = document.getElementById('labour-mode-pct');
  const labelSqft = document.getElementById('label-labour-sqft');
  const labelPct = document.getElementById('label-labour-pct');
  const labourPrefix = document.getElementById('labour-prefix');
  const labourSuffix = document.getElementById('labour-suffix');
  const rateLabourInput = document.getElementById('rate-labour');

  if (radioSqft && radioPct) {
    radioSqft.addEventListener('change', () => {
      labelSqft.classList.add('active');
      labelPct.classList.remove('active');
      labourPrefix.textContent = '₹';
      labourSuffix.textContent = '/ sq.ft';
      rateLabourInput.value = '250';
    });

    radioPct.addEventListener('change', () => {
      labelPct.classList.add('active');
      labelSqft.classList.remove('active');
      labourPrefix.textContent = '%';
      labourSuffix.textContent = 'of materials';
      rateLabourInput.value = '25';
    });
  }

  // Advanced Norms Accordion Toggle
  const accTrigger = document.getElementById('accordion-trigger');
  const accContent = document.getElementById('accordion-content');
  if (accTrigger && accContent) {
    accTrigger.addEventListener('click', () => {
      const isExpanded = accTrigger.getAttribute('aria-expanded') === 'true';
      accTrigger.setAttribute('aria-expanded', !isExpanded);
      accContent.classList.toggle('hidden', isExpanded);
    });
  }
}

// ==========================================================================
// CORE COMPUTATION ENGINE
// ==========================================================================

/**
 * Computes plot footprint and total built-up area
 */
function getGeometry() {
  const plotLength = parseFloat(document.getElementById('plot-length').value) || 0;
  const plotWidth = parseFloat(document.getElementById('plot-width').value) || 0;
  const floors = parseInt(document.getElementById('num-floors').value, 10) || 1;

  const footprintSqft = plotLength * plotWidth;
  const footprintSqm = footprintSqft / SQFT_TO_SQM;

  const isAuto = document.getElementById('area-mode-auto').checked;
  const areaPerFloor = isAuto 
    ? footprintSqft 
    : (parseFloat(document.getElementById('manual-area-input').value) || 0);

  const totalBuiltUpSqft = areaPerFloor * floors;
  const totalBuiltUpSqm = totalBuiltUpSqft / SQFT_TO_SQM;

  return {
    plotLength,
    plotWidth,
    floors,
    footprintSqft,
    footprintSqm,
    areaPerFloor,
    totalBuiltUpSqft,
    totalBuiltUpSqm
  };
}

/**
 * Updates the blue dashed box dynamically
 */
function updateLiveAreaBox() {
  const g = getGeometry();

  const elFootprint = document.getElementById('calc-plot-footprint');
  const elTotalArea = document.getElementById('calc-total-builtup');

  if (elFootprint) {
    elFootprint.textContent = `${formatNumber(g.footprintSqft)} sq.ft (${g.footprintSqm.toFixed(1)} sq.m)`;
  }
  if (elTotalArea) {
    elTotalArea.textContent = `${formatNumber(g.totalBuiltUpSqft)} sq.ft`;
  }
}

/**
 * Main Estimate Calculation Function
 */
function calculateEstimate(shouldScroll = false) {
  const geom = getGeometry();
  const projectName = document.getElementById('project-name').value || 'Residential Construction';

  // Rates
  const rateCement = parseFloat(document.getElementById('rate-cement').value) || 0;
  const rateSteel = parseFloat(document.getElementById('rate-steel').value) || 0;
  const rateSand = parseFloat(document.getElementById('rate-sand').value) || 0;
  const rateAggregate = parseFloat(document.getElementById('rate-aggregate').value) || 0;
  const rateBricks = parseFloat(document.getElementById('rate-bricks').value) || 0;
  const rateLabour = parseFloat(document.getElementById('rate-labour').value) || 0;

  // Consumption Norms
  const normCement = parseFloat(document.getElementById('norm-cement').value) || 0.4;
  const normSteel = parseFloat(document.getElementById('norm-steel').value) || 4.0;
  const normSand = parseFloat(document.getElementById('norm-sand').value) || 1.5;
  const normAggregate = parseFloat(document.getElementById('norm-aggregate').value) || 1.0;
  const normBricks = parseFloat(document.getElementById('norm-bricks').value) || 8;
  const normWastagePct = parseFloat(document.getElementById('norm-wastage').value) || 5;

  const wastageFactor = 1 + (normWastagePct / 100);

  // 1. Quantities (Base and Wastage-Adjusted)
  const baseCement = geom.totalBuiltUpSqft * normCement;
  const qtyCement = Math.round(baseCement * wastageFactor);

  const baseSteel = geom.totalBuiltUpSqft * normSteel;
  const qtySteel = Math.round(baseSteel * wastageFactor);

  const baseSand = geom.totalBuiltUpSqft * normSand;
  const qtySand = Math.round(baseSand * wastageFactor);

  const baseAggregate = geom.totalBuiltUpSqft * normAggregate;
  const qtyAggregate = Math.round(baseAggregate * wastageFactor);

  const baseBricks = geom.totalBuiltUpSqft * normBricks;
  const qtyBricks = Math.round(baseBricks * wastageFactor);

  // 2. Costs
  const costCement = qtyCement * rateCement;
  const costSteel = qtySteel * rateSteel;
  const costSand = qtySand * rateSand;
  const costAggregate = qtyAggregate * rateAggregate;
  const costBricks = qtyBricks * rateBricks;

  const totalMaterialCost = costCement + costSteel + costSand + costAggregate + costBricks;

  // Labour Cost
  const isLabourSqft = document.getElementById('labour-mode-sqft').checked;
  const totalLabourCost = isLabourSqft
    ? Math.round(geom.totalBuiltUpSqft * rateLabour)
    : Math.round(totalMaterialCost * (rateLabour / 100));

  // Grand Total & Unit Rates
  const grandTotalCost = totalMaterialCost + totalLabourCost;
  const costPerSqft = geom.totalBuiltUpSqft > 0 ? (grandTotalCost / geom.totalBuiltUpSqft) : 0;
  const costPerSqm = costPerSqft * SQFT_TO_SQM;

  // Prepare full data state
  const data = {
    projectName,
    geom,
    rates: { cement: rateCement, steel: rateSteel, sand: rateSand, aggregate: rateAggregate, bricks: rateBricks, labour: rateLabour },
    norms: { cement: normCement, steel: normSteel, sand: normSand, aggregate: normAggregate, bricks: normBricks, wastage: normWastagePct },
    quantities: {
      cement: { base: baseCement, final: qtyCement },
      steel: { base: baseSteel, final: qtySteel },
      sand: { base: baseSand, final: qtySand },
      aggregate: { base: baseAggregate, final: qtyAggregate },
      bricks: { base: baseBricks, final: qtyBricks }
    },
    costs: {
      cement: costCement,
      steel: costSteel,
      sand: costSand,
      aggregate: costAggregate,
      bricks: costBricks,
      totalMaterial: totalMaterialCost,
      labour: totalLabourCost,
      grandTotal: grandTotalCost,
      costPerSqft: Math.round(costPerSqft),
      costPerSqm: Math.round(costPerSqm)
    },
    isLabourSqft
  };

  // Update UI Sections
  updateSummaryCards(data);
  updateTakeoffTable(data);
  updateCharts(data);
  updateProjectCostSummary(data);
  updateFormulaCards(data);

  if (shouldScroll) {
    document.getElementById('results-dashboard').scrollIntoView({ behavior: 'smooth' });
  }
}

// ==========================================================================
// UI UPDATE METHODS
// ==========================================================================

function updateSummaryCards(d) {
  document.getElementById('res-val-builtup').textContent = formatNumber(d.geom.totalBuiltUpSqft);
  document.getElementById('res-sub-builtup').textContent = `(${d.geom.totalBuiltUpSqm.toFixed(1)} sq.m across ${d.geom.floors} floors)`;

  document.getElementById('res-val-material').textContent = formatCurrency(d.costs.totalMaterial);
  document.getElementById('res-val-labour').textContent = formatCurrency(d.costs.labour);
  document.getElementById('res-val-total').textContent = formatCurrency(d.costs.grandTotal);

  document.getElementById('res-val-cost-sqft').textContent = `₹${formatNumber(d.costs.costPerSqft)}`;
  document.getElementById('res-sub-cost-sqm').textContent = `₹${formatNumber(d.costs.costPerSqm)} / sq.m`;
}

function updateTakeoffTable(d) {
  // Cement
  document.getElementById('t-qty-cement').textContent = formatNumber(d.quantities.cement.final);
  document.getElementById('t-rate-cement').textContent = `₹${d.rates.cement}`;
  document.getElementById('t-waste-cement').textContent = `+${d.norms.wastage}%`;
  document.getElementById('t-cost-cement').textContent = formatCurrency(d.costs.cement);

  // Steel
  document.getElementById('t-qty-steel').textContent = formatNumber(d.quantities.steel.final);
  document.getElementById('t-rate-steel').textContent = `₹${d.rates.steel}`;
  document.getElementById('t-waste-steel').textContent = `+${d.norms.wastage}%`;
  document.getElementById('t-cost-steel').textContent = formatCurrency(d.costs.steel);

  // Sand
  document.getElementById('t-qty-sand').textContent = formatNumber(d.quantities.sand.final);
  document.getElementById('t-rate-sand').textContent = `₹${d.rates.sand}`;
  document.getElementById('t-waste-sand').textContent = `+${d.norms.wastage}%`;
  document.getElementById('t-cost-sand').textContent = formatCurrency(d.costs.sand);

  // Aggregate
  document.getElementById('t-qty-aggregate').textContent = formatNumber(d.quantities.aggregate.final);
  document.getElementById('t-rate-aggregate').textContent = `₹${d.rates.aggregate}`;
  document.getElementById('t-waste-aggregate').textContent = `+${d.norms.wastage}%`;
  document.getElementById('t-cost-aggregate').textContent = formatCurrency(d.costs.aggregate);

  // Bricks
  document.getElementById('t-qty-bricks').textContent = formatNumber(d.quantities.bricks.final);
  document.getElementById('t-rate-bricks').textContent = `₹${d.rates.bricks}`;
  document.getElementById('t-waste-bricks').textContent = `+${d.norms.wastage}%`;
  document.getElementById('t-cost-bricks').textContent = formatCurrency(d.costs.bricks);

  // Total Material Row
  document.getElementById('t-grand-material-cost').textContent = formatCurrency(d.costs.totalMaterial);
}

function updateProjectCostSummary(d) {
  document.getElementById('sum-project-title').textContent = d.projectName;
  document.getElementById('sum-plot-footprint').textContent = `${formatNumber(d.geom.footprintSqft)} sq.ft (${d.geom.footprintSqm.toFixed(1)} sq.m)`;
  document.getElementById('sum-total-builtup').textContent = `${formatNumber(d.geom.totalBuiltUpSqft)} sq.ft (${d.geom.totalBuiltUpSqm.toFixed(1)} sq.m)`;
  document.getElementById('sum-material-exp').textContent = formatCurrency(d.costs.totalMaterial);
  document.getElementById('sum-labour-exp').textContent = d.isLabourSqft 
    ? `${formatCurrency(d.costs.labour)} (₹${d.rates.labour}/sq.ft)`
    : `${formatCurrency(d.costs.labour)} (${d.rates.labour}% of materials)`;
  document.getElementById('sum-cost-sqft').textContent = `₹${formatNumber(d.costs.costPerSqft)} / sq.ft`;
  document.getElementById('sum-cost-sqm').textContent = `₹${formatNumber(d.costs.costPerSqm)} / sq.m`;
  document.getElementById('sum-grand-budget').textContent = formatCurrency(d.costs.grandTotal);
}

function updateFormulaCards(d) {
  // 1. Geometry
  document.getElementById('form-calc-area').textContent = 
    `${formatNumber(d.geom.areaPerFloor)} sq.ft/floor × ${d.geom.floors} floors = ${formatNumber(d.geom.totalBuiltUpSqft)} sq.ft (${d.geom.totalBuiltUpSqm.toFixed(1)} m²)`;

  // 2. Cement
  document.getElementById('form-eq-cement').textContent = 
    `Built-up Area (${formatNumber(d.geom.totalBuiltUpSqft)} sq.ft) × ${d.norms.cement} bags/sq.ft × (1 + ${d.norms.wastage}% wastage)`;
  document.getElementById('form-calc-cement').textContent = 
    `Base: ${formatNumber(d.quantities.cement.base)} bags → Wastage-Adjusted: ${formatNumber(d.quantities.cement.final)} bags × ₹${d.rates.cement}/bag = ${formatCurrency(d.costs.cement)}`;

  // 3. Steel
  document.getElementById('form-eq-steel').textContent = 
    `Built-up Area (${formatNumber(d.geom.totalBuiltUpSqft)} sq.ft) × ${d.norms.steel} kg/sq.ft × (1 + ${d.norms.wastage}% wastage)`;
  document.getElementById('form-calc-steel').textContent = 
    `Base: ${formatNumber(d.quantities.steel.base)} kg → Wastage-Adjusted: ${formatNumber(d.quantities.steel.final)} kg × ₹${d.rates.steel}/kg = ${formatCurrency(d.costs.steel)}`;

  // 4. Labour
  if (d.isLabourSqft) {
    document.getElementById('form-eq-labour').textContent = 
      `Rate Rule: Built-up Area (${formatNumber(d.geom.totalBuiltUpSqft)} sq.ft) × ₹${d.rates.labour}/sq.ft`;
    document.getElementById('form-calc-labour').textContent = 
      `${formatNumber(d.geom.totalBuiltUpSqft)} sq.ft × ₹${d.rates.labour} = ${formatCurrency(d.costs.labour)}`;
  } else {
    document.getElementById('form-eq-labour').textContent = 
      `Percentage Rule: Total Material Cost (${formatCurrency(d.costs.totalMaterial)}) × ${d.rates.labour}%`;
    document.getElementById('form-calc-labour').textContent = 
      `${formatCurrency(d.costs.totalMaterial)} × ${d.rates.labour}% = ${formatCurrency(d.costs.labour)}`;
  }

  // 5. Total BOQ
  const elTotal = document.getElementById('form-calc-total');
  elTotal.innerHTML = `
    <div>${formatCurrency(d.costs.totalMaterial)} + ${formatCurrency(d.costs.labour)} = ${formatCurrency(d.costs.grandTotal)}</div>
    <div>Cost / sq.ft = ₹${formatNumber(d.costs.costPerSqft)} | Cost / m² = ₹${formatNumber(d.costs.costPerSqm)}</div>
  `;
}

// ==========================================================================
// CHART.JS ENGINE
// ==========================================================================
function updateCharts(d) {
  const isDark = document.body.classList.contains('dark-theme');
  const textColor = isDark ? '#cbd5e1' : '#475569';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(148, 163, 184, 0.18)';

  // Exact Colors matching reference screenshots
  const categories = [
    { label: 'Cement', cost: d.costs.cement, color: '#64748b' },      // Slate Grey
    { label: 'Steel', cost: d.costs.steel, color: '#0284c7' },        // Blue
    { label: 'Sand', cost: d.costs.sand, color: '#f59e0b' },          // Amber
    { label: 'Aggregate', cost: d.costs.aggregate, color: '#334155' }, // Dark Slate
    { label: 'Bricks', cost: d.costs.bricks, color: '#ef4444' },      // Red
    { label: 'Labour', cost: d.costs.labour, color: '#2f8f77' }       // Orange
  ];

  const labels = categories.map(c => c.label);
  const dataValues = categories.map(c => c.cost);
  const bgColors = categories.map(c => c.color);

  // 1. Doughnut Chart
  const doughnutCtx = document.getElementById('costDoughnutChart').getContext('2d');
  if (doughnutChart) doughnutChart.destroy();

  doughnutChart = new Chart(doughnutCtx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: dataValues,
        backgroundColor: bgColors,
        borderColor: isDark ? '#1e293b' : '#ffffff',
        borderWidth: 2,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const val = ctx.raw;
              const total = d.costs.grandTotal || 1;
              const pct = ((val / total) * 100).toFixed(1);
              return ` ${ctx.label}: ${formatCurrency(val)} (${pct}%)`;
            }
          }
        }
      },
      cutout: '62%'
    }
  });

  // Render Custom Doughnut Legend
  const legendContainer = document.getElementById('doughnut-legend');
  legendContainer.innerHTML = categories.map(c => `
    <div class="legend-item">
      <span class="legend-box" style="background-color: ${c.color};"></span>
      <span>${c.label}</span>
    </div>
  `).join('');

  // 2. Bar Chart
  const barCtx = document.getElementById('costBarChart').getContext('2d');
  if (barChart) barChart.destroy();

  barChart = new Chart(barCtx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        data: dataValues,
        backgroundColor: bgColors,
        borderRadius: 6,
        borderWidth: 0,
        maxBarThickness: 46
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` Cost: ${formatCurrency(ctx.raw)}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: textColor,
            font: { family: "'Inter', sans-serif", size: 11, weight: '500' }
          }
        },
        y: {
          grid: { color: gridColor },
          ticks: {
            color: textColor,
            font: { family: "'JetBrains Mono', monospace", size: 10 },
            callback: (val) => {
              if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
              if (val === 0) return '₹0k';
              return `₹${val}`;
            }
          }
        }
      }
    }
  });
}

// ==========================================================================
// SAMPLE PROJECT & RESET HANDLERS
// ==========================================================================

function loadSampleProject() {
  document.getElementById('project-name').value = SAMPLE_PROJECT.name;
  document.getElementById('plot-length').value = SAMPLE_PROJECT.plotLength;
  document.getElementById('plot-width').value = SAMPLE_PROJECT.plotWidth;
  document.getElementById('num-floors').value = SAMPLE_PROJECT.floors;
  document.getElementById('construction-type').value = SAMPLE_PROJECT.constructionType;

  // Area Mode
  document.getElementById('area-mode-auto').checked = true;
  document.getElementById('label-auto-area').classList.add('active');
  document.getElementById('label-manual-area').classList.remove('active');
  document.getElementById('manual-area-wrap').classList.add('hidden');
  document.getElementById('manual-area-input').value = SAMPLE_PROJECT.manualAreaPerFloor;

  // Material Rates
  document.getElementById('rate-cement').value = SAMPLE_PROJECT.rateCement;
  document.getElementById('rate-steel').value = SAMPLE_PROJECT.rateSteel;
  document.getElementById('rate-sand').value = SAMPLE_PROJECT.rateSand;
  document.getElementById('rate-aggregate').value = SAMPLE_PROJECT.rateAggregate;
  document.getElementById('rate-bricks').value = SAMPLE_PROJECT.rateBricks;

  // Labour Mode
  document.getElementById('labour-mode-sqft').checked = true;
  document.getElementById('label-labour-sqft').classList.add('active');
  document.getElementById('label-labour-pct').classList.remove('active');
  document.getElementById('labour-prefix').textContent = '₹';
  document.getElementById('labour-suffix').textContent = '/ sq.ft';
  document.getElementById('rate-labour').value = SAMPLE_PROJECT.rateLabour;

  // Norms
  document.getElementById('norm-cement').value = SAMPLE_PROJECT.normCement;
  document.getElementById('norm-steel').value = SAMPLE_PROJECT.normSteel;
  document.getElementById('norm-sand').value = SAMPLE_PROJECT.normSand;
  document.getElementById('norm-aggregate').value = SAMPLE_PROJECT.normAggregate;
  document.getElementById('norm-bricks').value = SAMPLE_PROJECT.normBricks;
  document.getElementById('norm-wastage').value = SAMPLE_PROJECT.normWastage;

  updateLiveAreaBox();
  calculateEstimate(true);
}

function resetEstimate() {
  document.getElementById('project-name').value = '';
  document.getElementById('plot-length').value = '';
  document.getElementById('plot-width').value = '';
  document.getElementById('num-floors').value = 1;

  document.getElementById('rate-cement').value = 0;
  document.getElementById('rate-steel').value = 0;
  document.getElementById('rate-sand').value = 0;
  document.getElementById('rate-aggregate').value = 0;
  document.getElementById('rate-bricks').value = 0;
  document.getElementById('rate-labour').value = 0;

  updateLiveAreaBox();
  calculateEstimate(false);

  document.getElementById('inputs-section').scrollIntoView({ behavior: 'smooth' });
}

// ==========================================================================
// CURRENCY & NUMBER FORMATTING (INDIAN RUPEE SYSTEM)
// ==========================================================================

function formatCurrency(amount) {
  const rounded = Math.round(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(rounded);
}

function formatNumber(val) {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 1
  }).format(val || 0);
}


// ==========================================================================
// FRONT-END DEMO LOGIN — no server-side authentication is configured.
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  const loginScreen = document.getElementById('login-screen');
  const loginForm = document.getElementById('login-form');
  const emailInput = document.getElementById('login-email');
  const passwordInput = document.getElementById('login-password');
  const note = document.getElementById('login-note');
  const toggle = document.getElementById('toggle-password');
  if (!loginScreen || !loginForm) return;

  if (sessionStorage.getItem('buildcost_demo_session') === 'active') {
    loginScreen.classList.add('login-hidden');
    loginScreen.style.display = 'none';
  }
  toggle?.addEventListener('click', () => {
    const show = passwordInput.type === 'password';
    passwordInput.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'HIDE' : 'SHOW';
  });
  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!emailInput.value.trim() || passwordInput.value.length < 1) {
      note.textContent = 'Please enter both your email and password.';
      return;
    }
    sessionStorage.setItem('buildcost_demo_session', 'active');
    loginScreen.classList.add('login-hidden');
    loginScreen.style.opacity = '0';
    loginScreen.style.transition = 'opacity .45s ease';
    setTimeout(() => { loginScreen.style.display = 'none'; }, 460);
  });
});
