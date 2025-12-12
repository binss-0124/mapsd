// src/App.tsx

import React from 'react';
import GameManager from './ui/GameManager';
import './index.css';

/**
 * 메인 App 컴포넌트
 */
const App: React.FC = () => {
  const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN || '';
  const characterModelPath = import.meta.env.VITE_CHARACTER_MODEL || './models/character.gltf';

  if (!mapboxToken) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        backgroundColor: '#f0f0f0',
        flexDirection: 'column',
        gap: '20px'
      }}>
        <h1>⚠️ Mapbox Token 필요</h1>
        <p>
          <strong>.env</strong> 파일에 <code>VITE_MAPBOX_TOKEN</code>을 설정해주세요.
        </p>
        <p>
          <a 
            href="https://www.mapbox.com/account/tokens" 
            target="_blank"
            rel="noreferrer"
            style={{
              color: '#007bff',
              textDecoration: 'none',
              padding: '10px 20px',
              border: '1px solid #007bff',
              borderRadius: '4px'
            }}
          >
            Mapbox Token 받기
          </a>
        </p>
      </div>
    );
  }

  return (
    <GameManager
      mapboxToken={mapboxToken}
      characterModelPath={characterModelPath}
      startPosition={[127.1086, 37.4050]}
      endPosition={[127.1100, 37.4040]}
    />
  );
};

export default App;
