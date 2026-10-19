import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { DriverAuthProvider } from './context/DriverAuthContext.jsx';
import { SettingsProvider } from './context/SettingsContext.jsx';
import { CompanyProvider } from './context/CompanyContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import '@fontsource-variable/archivo/wdth.css'; // czcionka hostowana u nas (bez Google Fonts)
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <DriverAuthProvider>
            <SettingsProvider>
              <CompanyProvider>
                <App />
              </CompanyProvider>
            </SettingsProvider>
          </DriverAuthProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);
