// Using global fetch (Node 22)
(async () => {
  const random = Date.now();
  const email = `test${random}@example.com`;
  const body = JSON.stringify({ displayName: 'Test User', email, password: 'Passw0rd!' });
  try {
    const res = await fetch('http://localhost:5000/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    const data = await res.json();
    console.log('Status:', res.status);
    console.log('Response:', data);
  } catch (err) {
    console.error('Error:', err);
  }
})();
