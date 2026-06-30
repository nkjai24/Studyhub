import axios from 'axios';

const API_URL = 'http://localhost:5000/api/auth/signup';
const payload = {
  displayName: 'TestUser',
  email: `testuser_${Date.now()}@example.com`,
  password: 'Passw0rd!'
};

axios.post(API_URL, payload, { withCredentials: true })
  .then(res => {
    console.log('Status:', res.status);
    console.log('Data:', res.data);
  })
  .catch(err => {
    if (err.response) {
      console.error('Error status:', err.response.status);
      console.error('Error data:', err.response.data);
    } else {
      console.error('Error:', err.message);
    }
  });
