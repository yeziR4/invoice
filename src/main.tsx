import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import PublicProof from './PublicProof';
import './styles.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode>{window.location.pathname==='/proof'?<PublicProof/>:<App/>}</React.StrictMode>);
