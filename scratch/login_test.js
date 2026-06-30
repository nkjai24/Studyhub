const axios = require('axios');
(async () => {
  try {
    const res = await axios.post('http://localhost:5001/api/auth/login', {
      email: 'test@example.com',
      password: 'Password123!'
    });
    console.log('Login response', res.status, res.data);
  } catch (err) {
    if (err.response) console.error('Login error', err.response.status, err.response.data);
    else console.error('Login error', err.message);
  }
})();
