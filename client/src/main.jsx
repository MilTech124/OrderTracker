import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { DriverAuthProvider } from './context/DriverAuthContext.jsx';
import { SettingsProvider } from './context/SettingsContext.jsx';
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <DriverAuthProvider>
          <SettingsProvider>
            <App />
          </SettingsProvider>
        </DriverAuthProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
