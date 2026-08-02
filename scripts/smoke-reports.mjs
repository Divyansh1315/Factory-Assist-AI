const baseUrl = 'http://localhost:5174/api';

const loginResponse = await fetch(`${baseUrl}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'admin@unominda.com',
    password: 'admin123'
  })
});

if (!loginResponse.ok) {
  throw new Error(`Login failed: ${loginResponse.status} ${await loginResponse.text()}`);
}

const { token } = await loginResponse.json();
const headers = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token}`
};

const optionsResponse = await fetch(`${baseUrl}/reports/options`, { headers });
if (!optionsResponse.ok) {
  throw new Error(`Report options failed: ${optionsResponse.status} ${await optionsResponse.text()}`);
}

const options = await optionsResponse.json();
console.log(`OPTIONS_STATUS=${optionsResponse.status} RANGE=${options.minDate}..${options.maxDate}`);

const generateResponse = await fetch(`${baseUrl}/reports/generate`, {
  method: 'POST',
  headers,
  body: JSON.stringify({
    reportType: 'weekly',
    startDate: options.minDate,
    endDate: options.maxDate
  })
});

if (!generateResponse.ok) {
  throw new Error(`Report generation failed: ${generateResponse.status} ${await generateResponse.text()}`);
}

const report = await generateResponse.json();
console.log(`GENERATE_STATUS=${generateResponse.status} TYPE=${report.type} METRICS=${report.metrics.length}`);
