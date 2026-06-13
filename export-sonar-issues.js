const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Configuración de SonarQube
const SONAR_URL = 'http://localhost:9000';
const SONAR_TOKEN = 'sqp_51d6938a8e1668dee272c828763b548c25997995';
const PROJECT_KEY = 'qa_app';
const OUTPUT_DIR = 'C:\\Users\\MIGUEL\\OneDrive\\Desktop';
const PAGE_SIZE = 500;

// Función para hacer peticiones a la API de SonarQube
function makeRequest(url) {
  return new Promise((resolve, reject) => {
    const auth = Buffer.from(`${SONAR_TOKEN}:`).toString('base64');
    const urlObj = new URL(url);

    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port,
      path: urlObj.pathname + urlObj.search,
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json'
      }
    };

    const protocol = urlObj.protocol === 'https:' ? https : http;

    const req = protocol.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Error parsing JSON: ${e.message}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.end();
  });
}

// Función para obtener todos los issues con paginación
async function getAllIssues() {
  console.log('Conectando a SonarQube...');

  let allIssues = [];
  let page = 1;
  let totalIssues = 0;

  do {
    console.log(`Obteniendo página ${page}...`);
    const url = `${SONAR_URL}/api/issues/search?componentKeys=${PROJECT_KEY}&ps=${PAGE_SIZE}&p=${page}&additionalFields=comments,transitions`;

    try {
      const response = await makeRequest(url);

      if (page === 1) {
        totalIssues = response.total;
        console.log(`Total de issues a exportar: ${totalIssues}`);
      }

      allIssues = allIssues.concat(response.issues);
      console.log(`Progreso: ${allIssues.length}/${totalIssues} issues`);

      if (allIssues.length >= response.total) {
        break;
      }

      page++;
    } catch (error) {
      console.error(`Error en página ${page}:`, error.message);
      throw error;
    }
  } while (true);

  return { issues: allIssues, total: totalIssues };
}

// Función para convertir issues a CSV
function issuesToCSV(issues) {
  const headers = [
    'Key',
    'Type',
    'Severity',
    'Status',
    'Rule',
    'Component',
    'Line',
    'Message',
    'Author',
    'Creation Date',
    'Update Date',
    'Effort',
    'Tags'
  ];

  let csv = headers.join(',') + '\n';

  issues.forEach(issue => {
    const row = [
      `"${issue.key || ''}"`,
      `"${issue.type || ''}"`,
      `"${issue.severity || ''}"`,
      `"${issue.status || ''}"`,
      `"${issue.rule || ''}"`,
      `"${issue.component || ''}"`,
      `"${issue.line || ''}"`,
      `"${(issue.message || '').replace(/"/g, '""')}"`,
      `"${issue.author || ''}"`,
      `"${issue.creationDate || ''}"`,
      `"${issue.updateDate || ''}"`,
      `"${issue.effort || ''}"`,
      `"${(issue.tags || []).join('; ')}"`
    ];
    csv += row.join(',') + '\n';
  });

  return csv;
}

// Función para generar reporte HTML
function generateHTMLReport(issues, total) {
  const severityCount = {};
  const typeCount = {};
  const statusCount = {};
  const ruleCount = {};

  issues.forEach(issue => {
    severityCount[issue.severity] = (severityCount[issue.severity] || 0) + 1;
    typeCount[issue.type] = (typeCount[issue.type] || 0) + 1;
    statusCount[issue.status] = (statusCount[issue.status] || 0) + 1;
    ruleCount[issue.rule] = (ruleCount[issue.rule] || 0) + 1;
  });

  const topRules = Object.entries(ruleCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reporte SonarQube - ${PROJECT_KEY}</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      margin: 20px;
      background-color: #f5f5f5;
    }
    .container {
      max-width: 1200px;
      margin: 0 auto;
      background-color: white;
      padding: 30px;
      border-radius: 8px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    h1 {
      color: #333;
      border-bottom: 3px solid #4CAF50;
      padding-bottom: 10px;
    }
    h2 {
      color: #555;
      margin-top: 30px;
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin: 20px 0;
    }
    .stat-box {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      border-radius: 8px;
      text-align: center;
    }
    .stat-number {
      font-size: 36px;
      font-weight: bold;
      margin: 10px 0;
    }
    .stat-label {
      font-size: 14px;
      opacity: 0.9;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
    }
    th {
      background-color: #4CAF50;
      color: white;
      padding: 12px;
      text-align: left;
    }
    td {
      padding: 10px;
      border-bottom: 1px solid #ddd;
    }
    tr:hover {
      background-color: #f5f5f5;
    }
    .severity-BLOCKER { color: #d32f2f; font-weight: bold; }
    .severity-CRITICAL { color: #f57c00; font-weight: bold; }
    .severity-MAJOR { color: #fbc02d; font-weight: bold; }
    .severity-MINOR { color: #388e3c; }
    .severity-INFO { color: #0288d1; }
    .type-BUG { background-color: #ffebee; }
    .type-VULNERABILITY { background-color: #fff3e0; }
    .type-CODE_SMELL { background-color: #e8f5e9; }
    .chart {
      margin: 20px 0;
    }
    .bar {
      background-color: #4CAF50;
      color: white;
      padding: 5px;
      margin: 5px 0;
      border-radius: 3px;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>📊 Reporte de Análisis SonarQube</h1>
    <p><strong>Proyecto:</strong> ${PROJECT_KEY}</p>
    <p><strong>Fecha de exportación:</strong> ${new Date().toLocaleString('es-ES')}</p>
    <p><strong>URL SonarQube:</strong> <a href="${SONAR_URL}/dashboard?id=${PROJECT_KEY}">${SONAR_URL}/dashboard?id=${PROJECT_KEY}</a></p>

    <div class="summary">
      <div class="stat-box">
        <div class="stat-label">Total Issues</div>
        <div class="stat-number">${total}</div>
      </div>
      <div class="stat-box" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);">
        <div class="stat-label">Bugs</div>
        <div class="stat-number">${typeCount['BUG'] || 0}</div>
      </div>
      <div class="stat-box" style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%);">
        <div class="stat-label">Vulnerabilidades</div>
        <div class="stat-number">${typeCount['VULNERABILITY'] || 0}</div>
      </div>
      <div class="stat-box" style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%);">
        <div class="stat-label">Code Smells</div>
        <div class="stat-number">${typeCount['CODE_SMELL'] || 0}</div>
      </div>
    </div>

    <h2>📈 Distribución por Severidad</h2>
    <table>
      <tr>
        <th>Severidad</th>
        <th>Cantidad</th>
        <th>Porcentaje</th>
      </tr>
      ${Object.entries(severityCount)
        .sort((a, b) => b[1] - a[1])
        .map(([severity, count]) => `
        <tr>
          <td class="severity-${severity}">${severity}</td>
          <td>${count}</td>
          <td>${((count / total) * 100).toFixed(2)}%</td>
        </tr>
      `).join('')}
    </table>

    <h2>🔍 Top 20 Reglas Más Frecuentes</h2>
    <table>
      <tr>
        <th>Regla</th>
        <th>Cantidad</th>
        <th>Porcentaje</th>
      </tr>
      ${topRules.map(([rule, count]) => `
        <tr>
          <td><code>${rule}</code></td>
          <td>${count}</td>
          <td>${((count / total) * 100).toFixed(2)}%</td>
        </tr>
      `).join('')}
    </table>

    <h2>📋 Distribución por Estado</h2>
    <table>
      <tr>
        <th>Estado</th>
        <th>Cantidad</th>
      </tr>
      ${Object.entries(statusCount)
        .sort((a, b) => b[1] - a[1])
        .map(([status, count]) => `
        <tr>
          <td>${status}</td>
          <td>${count}</td>
        </tr>
      `).join('')}
    </table>

    <h2>📝 Listado Completo de Issues</h2>
    <table>
      <tr>
        <th>Severidad</th>
        <th>Tipo</th>
        <th>Regla</th>
        <th>Componente</th>
        <th>Línea</th>
        <th>Mensaje</th>
      </tr>
      ${issues.slice(0, 1000).map(issue => `
        <tr class="type-${issue.type}">
          <td class="severity-${issue.severity}">${issue.severity}</td>
          <td>${issue.type}</td>
          <td><code>${issue.rule}</code></td>
          <td><small>${issue.component.replace(PROJECT_KEY + ':', '')}</small></td>
          <td>${issue.line || '-'}</td>
          <td>${issue.message}</td>
        </tr>
      `).join('')}
    </table>
    ${issues.length > 1000 ? `<p><em>Mostrando los primeros 1000 issues de ${total}. Ver archivo JSON o CSV para el listado completo.</em></p>` : ''}

    <footer style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; text-align: center; color: #666;">
      <p>Generado automáticamente desde SonarQube</p>
    </footer>
  </div>
</body>
</html>`;
}

// Función principal
async function main() {
  try {
    console.log('='.repeat(60));
    console.log('EXPORTADOR DE ISSUES DE SONARQUBE');
    console.log('='.repeat(60));
    console.log('');

    // Obtener todos los issues
    const { issues, total } = await getAllIssues();

    console.log('');
    console.log('Generando archivos de exportación...');

    // Guardar JSON completo
    const jsonPath = path.join(OUTPUT_DIR, `sonarqube_issues_${PROJECT_KEY}_${Date.now()}.json`);
    fs.writeFileSync(jsonPath, JSON.stringify({
      project: PROJECT_KEY,
      exportDate: new Date().toISOString(),
      total: total,
      issues: issues
    }, null, 2));
    console.log(`✓ JSON exportado: ${jsonPath}`);

    // Guardar CSV
    const csvPath = path.join(OUTPUT_DIR, `sonarqube_issues_${PROJECT_KEY}_${Date.now()}.csv`);
    fs.writeFileSync(csvPath, issuesToCSV(issues));
    console.log(`✓ CSV exportado: ${csvPath}`);

    // Guardar HTML
    const htmlPath = path.join(OUTPUT_DIR, `sonarqube_report_${PROJECT_KEY}_${Date.now()}.html`);
    fs.writeFileSync(htmlPath, generateHTMLReport(issues, total));
    console.log(`✓ HTML exportado: ${htmlPath}`);

    console.log('');
    console.log('='.repeat(60));
    console.log('✓ EXPORTACIÓN COMPLETADA EXITOSAMENTE');
    console.log('='.repeat(60));
    console.log(`Total de issues exportados: ${total}`);
    console.log(`Archivos guardados en: ${OUTPUT_DIR}`);

  } catch (error) {
    console.error('');
    console.error('❌ ERROR:', error.message);
    console.error('');
    console.error('Asegúrate de que:');
    console.error('1. SonarQube esté corriendo en http://localhost:9000');
    console.error('2. El proyecto "qa_app" exista en SonarQube');
    console.error('3. El token de acceso sea válido');
    process.exit(1);
  }
}

// Ejecutar
main();
