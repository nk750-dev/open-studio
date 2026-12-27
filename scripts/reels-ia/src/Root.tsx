// Registra a composição "Reel" (1080x1920, 30 fps). A duração vem do áudio de cada vídeo.
import React from 'react';
import { Composition } from 'remotion';
import { Reel, Props } from './Reel';

export const Root: React.FC = () => (
  <Composition
    id="Reel"
    component={Reel as any}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={300}
    defaultProps={{ dia: 1, titulo: '', cor: '#7CFF6B', duracao: 10, cenas: [], palavras: [] } as Props}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props as Props).duracao * 30) })}
  />
);
