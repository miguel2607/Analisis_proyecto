const fs = require('fs');
const path = require('path');

const DESKTOP = 'C:\\Users\\MIGUEL\\OneDrive\\Desktop';
const backendFile = path.join(DESKTOP, 'eslint-backend.json');
const frontendFile = path.join(DESKTOP, 'eslint-frontend.json');

console.log('='.repeat(70));
console.log('GENERADOR DE REPORTES CONSOLIDADOS - ANALISIS DE SEGURIDAD');
console.log('='.repeat(70));
console.log('');

// Leer reportes
const backendData = JSON.parse(fs.readFileSync(backendFile, 'utf8'));
const frontendData = JSON.parse(fs.readFileSync(frontendFile, 'utf8'));

// Consolidar todos los issues
let allIssues = [];
let fileStats = [];

// Procesar backend
backendData.forEach(file => {
  const relativePath = file.filePath.replace(/.*\\backend\\/, 'backend/');
  if (file.messages.length > 0) {
    fileStats.push({
      file: relativePath,
      component: 'Backend',
      errors: file.errorCount,
      warnings: file.warningCount,
      total: file.messages.length
    });

    file.messages.forEach(msg => {
      allIssues.push({
        component: 'Backend',
        file: relativePath,
        line: msg.line,
        column: msg.column,
        severity: msg.severity === 2 ? 'Error' : 'Warning',
        ruleId: msg.ruleId,
        message: msg.message,
        category: categorizeRule(msg.ruleId)
      });
    });
  }
});

// Procesar frontend
frontendData.forEach(file => {
  const relativePath = file.filePath.replace(/.*\\frontend\\/, 'frontend/');
  if (file.messages.length > 0) {
    fileStats.push({
      file: relativePath,
      component: 'Frontend',
      errors: file.errorCount,
      warnings: file.warningCount,
      total: file.messages.length
    });

    file.messages.forEach(msg => {
      allIssues.push({
        component: 'Frontend',
        file: relativePath,
        line: msg.line,
        column: msg.column,
        severity: msg.severity === 2 ? 'Error' : 'Warning',
        ruleId: msg.ruleId,
        message: msg.message,
        category: categorizeRule(msg.ruleId)
      });
    });
  }
});

// Calcular estadísticas
const stats = {
  totalIssues: allIssues.length,
  totalFiles: fileStats.length,
  errors: allIssues.filter(i => i.severity === 'Error').length,
  warnings: allIssues.filter(i => i.severity === 'Warning').length,
  backend: allIssues.filter(i => i.component === 'Backend').length,
  frontend: allIssues.filter(i => i.component === 'Frontend').length,
  byCategory: {},
  byRule: {},
  bySeverity: {
    'Error': allIssues.filter(i => i.severity === 'Error').length,
    'Warning': allIssues.filter(i => i.severity === 'Warning').length
  }
};

allIssues.forEach(issue => {
  stats.byCategory[issue.category] = (stats.byCategory[issue.category] || 0) + 1;
  stats.byRule[issue.ruleId] = (stats.byRule[issue.ruleId] || 0) + 1;
});

// Mostrar resumen en consola
console.log('RESUMEN DEL ANALISIS:');
console.log('-'.repeat(70));
console.log(`Total de issues encontrados: ${stats.totalIssues}`);
console.log(`Archivos afectados: ${stats.totalFiles}`);
console.log(`Errores: ${stats.errors}`);
console.log(`Warnings: ${stats.warnings}`);
console.log(`Backend: ${stats.backend} issues`);
console.log(`Frontend: ${stats.frontend} issues`);
console.log('');

// Generar JSON consolidado
const jsonReport = {
  meta: {
    generatedAt: new Date().toISOString(),
    project: 'Cartera Lab - Proyecto Educativo Vulnerable',
    analyzer: 'ESLint con plugin de seguridad',
    totalIssues: stats.totalIssues
  },
  statistics: stats,
  fileStats: fileStats.sort((a, b) => b.total - a.total),
  issues: allIssues
};

const jsonPath = path.join(DESKTOP, `analisis_seguridad_${Date.now()}.json`);
fs.writeFileSync(jsonPath, JSON.stringify(jsonReport, null, 2));
console.log(`✓ JSON consolidado guardado: ${jsonPath}`);

// Generar CSV
let csv = 'Componente,Archivo,Línea,Columna,Severidad,Regla,Categoría,Mensaje\n';
allIssues.forEach(issue => {
  csv += `"${issue.component}","${issue.file}",${issue.line},${issue.column},"${issue.severity}","${issue.ruleId}","${issue.category}","${issue.message.replace(/"/g, '""')}"\n`;
});

const csvPath = path.join(DESKTOP, `analisis_seguridad_${Date.now()}.csv`);
fs.writeFileSync(csvPath, csv);
console.log(`✓ CSV generado: ${csvPath}`);

// Generar HTML
const html = generateHTMLReport(jsonReport, stats, fileStats, allIssues);
const htmlPath = path.join(DESKTOP, `analisis_seguridad_${Date.now()}.html`);
fs.writeFileSync(htmlPath, html);
console.log(`✓ HTML interactivo generado: ${htmlPath}`);

console.log('');
console.log('='.repeat(70));
console.log('✓ REPORTES GENERADOS EXITOSAMENTE');
console.log('='.repeat(70));
console.log(`Ubicación: ${DESKTOP}`);
console.log('');
console.log('Archivos generados:');
console.log(`  1. ${path.basename(jsonPath)} - Datos completos en JSON`);
console.log(`  2. ${path.basename(csvPath)} - Tabla CSV para Excel`);
console.log(`  3. ${path.basename(htmlPath)} - Reporte visual interactivo`);
console.log('');

function categorizeRule(ruleId) {
  if (!ruleId) return 'Otros';

  if (ruleId.startsWith('security/')) {
    return 'Seguridad';
  } else if (ruleId.includes('eval')) {
    return 'Código Peligroso';
  } else if (ruleId.includes('console')) {
    return 'Calidad de Código';
  } else if (ruleId.includes('unused')) {
    return 'Código No Usado';
  } else if (ruleId.includes('react/')) {
    return 'React Best Practices';
  } else if (ruleId.includes('no-')) {
    return 'Malas Prácticas';
  }

  return 'Otros';
}

function generateHTMLReport(report, stats, fileStats, issues) {
  const topFiles = fileStats.slice(0, 15);
  const topRules = Object.entries(stats.byRule)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15);
  const categoryData = Object.entries(stats.byCategory)
    .sort((a, b) => b[1] - a[1]);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Análisis de Seguridad - Cartera Lab</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 20px;
      line-height: 1.6;
    }
    .container {
      max-width: 1400px;
      margin: 0 auto;
      background: white;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      overflow: hidden;
    }
    header {
      background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%);
      color: white;
      padding: 40px;
      text-align: center;
    }
    header h1 {
      font-size: 36px;
      margin-bottom: 10px;
      font-weight: 700;
    }
    header p {
      font-size: 16px;
      opacity: 0.9;
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      padding: 30px;
      background: #f8f9fa;
    }
    .stat-card {
      background: white;
      padding: 25px;
      border-radius: 12px;
      text-align: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      border-left: 4px solid #667eea;
    }
    .stat-card.error {
      border-left-color: #dc2626;
    }
    .stat-card.warning {
      border-left-color: #f59e0b;
    }
    .stat-card.success {
      border-left-color: #10b981;
    }
    .stat-number {
      font-size: 42px;
      font-weight: 700;
      color: #1e293b;
      margin: 10px 0;
    }
    .stat-label {
      font-size: 14px;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .content {
      padding: 40px;
    }
    h2 {
      color: #1e293b;
      margin: 30px 0 20px;
      font-size: 24px;
      border-bottom: 3px solid #667eea;
      padding-bottom: 10px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
      background: white;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    th {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 15px;
      text-align: left;
      font-weight: 600;
      text-transform: uppercase;
      font-size: 12px;
      letter-spacing: 0.5px;
    }
    td {
      padding: 12px 15px;
      border-bottom: 1px solid #e2e8f0;
    }
    tr:hover {
      background: #f8fafc;
    }
    .severity-badge {
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
    }
    .severity-Error {
      background: #fee2e2;
      color: #991b1b;
    }
    .severity-Warning {
      background: #fef3c7;
      color: #92400e;
    }
    .category-badge {
      background: #e0e7ff;
      color: #3730a3;
      padding: 4px 10px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 500;
    }
    .component-badge {
      padding: 4px 10px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 600;
    }
    .component-Backend {
      background: #dbeafe;
      color: #1e40af;
    }
    .component-Frontend {
      background: #dcfce7;
      color: #166534;
    }
    code {
      background: #f1f5f9;
      padding: 2px 6px;
      border-radius: 4px;
      font-family: 'Courier New', monospace;
      font-size: 12px;
      color: #475569;
    }
    .chart-container {
      background: white;
      padding: 20px;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      margin: 20px 0;
    }
    .bar-chart {
      margin: 20px 0;
    }
    .bar-item {
      margin: 15px 0;
    }
    .bar-label {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
      font-size: 14px;
      color: #475569;
    }
    .bar-track {
      background: #e2e8f0;
      height: 30px;
      border-radius: 15px;
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
      display: flex;
      align-items: center;
      justify-content: flex-end;
      padding-right: 12px;
      color: white;
      font-weight: 600;
      font-size: 13px;
      transition: width 0.3s ease;
    }
    footer {
      background: #1e293b;
      color: white;
      text-align: center;
      padding: 25px;
      font-size: 14px;
    }
    .filter-controls {
      margin: 20px 0;
      display: flex;
      gap: 15px;
      flex-wrap: wrap;
    }
    .filter-btn {
      padding: 8px 16px;
      border: 2px solid #667eea;
      background: white;
      color: #667eea;
      border-radius: 20px;
      cursor: pointer;
      font-weight: 600;
      transition: all 0.2s;
    }
    .filter-btn:hover, .filter-btn.active {
      background: #667eea;
      color: white;
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>📊 Análisis de Seguridad y Calidad de Código</h1>
      <p>Proyecto: Cartera Lab - Sistema Educativo Vulnerable</p>
      <p>Generado: ${new Date().toLocaleString('es-ES')}</p>
    </header>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-label">Total Issues</div>
        <div class="stat-number">${stats.totalIssues}</div>
      </div>
      <div class="stat-card error">
        <div class="stat-label">Errores</div>
        <div class="stat-number">${stats.errors}</div>
      </div>
      <div class="stat-card warning">
        <div class="stat-label">Warnings</div>
        <div class="stat-number">${stats.warnings}</div>
      </div>
      <div class="stat-card success">
        <div class="stat-label">Archivos Analizados</div>
        <div class="stat-number">${stats.totalFiles}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Backend</div>
        <div class="stat-number">${stats.backend}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Frontend</div>
        <div class="stat-number">${stats.frontend}</div>
      </div>
    </div>

    <div class="content">
      <h2>📈 Distribución por Categoría</h2>
      <div class="chart-container">
        <div class="bar-chart">
          ${categoryData.map(([category, count]) => {
            const percentage = (count / stats.totalIssues * 100).toFixed(1);
            return `
              <div class="bar-item">
                <div class="bar-label">
                  <span><strong>${category}</strong></span>
                  <span>${count} issues (${percentage}%)</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width: ${percentage}%">${count}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <h2>🔥 Top 15 Reglas Más Frecuentes</h2>
      <table>
        <thead>
          <tr>
            <th>Regla</th>
            <th>Categoría</th>
            <th>Cantidad</th>
            <th>Porcentaje</th>
          </tr>
        </thead>
        <tbody>
          ${topRules.map(([rule, count]) => `
            <tr>
              <td><code>${rule}</code></td>
              <td><span class="category-badge">${categorizeRule(rule)}</span></td>
              <td><strong>${count}</strong></td>
              <td>${((count / stats.totalIssues) * 100).toFixed(2)}%</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h2>📁 Top 15 Archivos con Más Issues</h2>
      <table>
        <thead>
          <tr>
            <th>Archivo</th>
            <th>Componente</th>
            <th>Errores</th>
            <th>Warnings</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          ${topFiles.map(file => `
            <tr>
              <td><code>${file.file}</code></td>
              <td><span class="component-badge component-${file.component}">${file.component}</span></td>
              <td><span class="severity-badge severity-Error">${file.errors}</span></td>
              <td><span class="severity-badge severity-Warning">${file.warnings}</span></td>
              <td><strong>${file.total}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h2>📋 Listado Completo de Issues (Top 200)</h2>
      <table id="issuesTable">
        <thead>
          <tr>
            <th>Componente</th>
            <th>Archivo</th>
            <th>Línea</th>
            <th>Severidad</th>
            <th>Regla</th>
            <th>Categoría</th>
            <th>Mensaje</th>
          </tr>
        </thead>
        <tbody>
          ${issues.slice(0, 200).map(issue => `
            <tr>
              <td><span class="component-badge component-${issue.component}">${issue.component}</span></td>
              <td><code>${issue.file.split('/').pop()}</code></td>
              <td>${issue.line}:${issue.column}</td>
              <td><span class="severity-badge severity-${issue.severity}">${issue.severity}</span></td>
              <td><code>${issue.ruleId}</code></td>
              <td><span class="category-badge">${issue.category}</span></td>
              <td>${issue.message}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      ${issues.length > 200 ? `<p style="text-align: center; color: #64748b; margin: 20px 0;"><em>Mostrando los primeros 200 de ${issues.length} issues. Ver archivo JSON o CSV para el listado completo.</em></p>` : ''}
    </div>

    <footer>
      <p><strong>Generado automáticamente con ESLint + Plugin de Seguridad</strong></p>
      <p>Proyecto Educativo - Cartera Lab</p>
    </footer>
  </div>
</body>
</html>`;
}
