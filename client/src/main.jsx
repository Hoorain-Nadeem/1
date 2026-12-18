import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <App />
          <Toaster
            position="top-right"
            gutter={8}
            containerStyle={{ top: 12, right: 12, left: 12 }}
            toastOptions={{
              duration: 4000,
              style: { fontSize: '14px', color: '#16282d', border: '1px solid #d9e2e1', maxWidth: '26rem' },
              success: { iconTheme: { primary: '#0a7d5a', secondary: '#fff' } },
              error: { duration: 6000, iconTheme: { primary: '#b83227', secondary: '#fff' } },
            }}
          />
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
