import React from 'react';
import ReactDOM from 'react-dom/client';
import { installMetalSkin } from './components/common/metalSkin';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

installMetalSkin();
const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);