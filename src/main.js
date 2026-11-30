import '@fontsource/great-vibes/latin-400.css';
import '@fontsource/cinzel/latin-500.css';
// Locally bundled Latin-subset editorial & interface typography (zero external CDN requests)
import '@fontsource/cormorant-garamond/latin-300.css';
import '@fontsource/cormorant-garamond/latin-300-italic.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';

import '@fontsource/inter/latin-300.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';

// Luxury Editorial Design System
import './styles/tokens.css';
import './styles/base.css';
import './styles/landing.css';
import './styles/booth.css';
import './styles/preview.css';

import { initPhotoboothApp } from './js/app.js';

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPhotoboothApp);
} else {
  initPhotoboothApp();
}
