import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import Login from './Login.jsx';
import Shell from './Shell.jsx';
import { setupSofaFlow } from './api.js';

const app = document.getElementById('react-app');
const login = document.getElementById('react-login');
if (document.getElementById('react-shell')) {
  if (!setupSofaFlow()) location.replace('/login/');
  else createRoot(document.getElementById('react-shell')).render(<Shell />);
}
if (app) createRoot(app).render(<App />);
if (login) createRoot(login).render(<Login />);
