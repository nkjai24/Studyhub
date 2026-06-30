const axios = require('axios');
(async () => {
  try {
    const res = await axios.post('http://localhost:5001/api/auth/login', {
      email: 'test@example.com',
      password: 'Password123!'
    });
    console.log('Login response:', res.data);
  } catch (err) {
    console.error('Error:', err.response ? err.response.data : err.message);
  }
})();
